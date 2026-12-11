using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.Domain.Enums;
using RestaurantService.Api.Services;

namespace RestaurantService.Api.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        if (!await db.Users.AnyAsync())
        {
            var passwordHash = BCrypt.Net.BCrypt.HashPassword("Demo@123");
            db.Users.AddRange(
                new User { Username = "admin", FullName = "System Administrator", Role = UserRoles.Administrator, PasswordHash = passwordHash },
                new User { Username = "manager", FullName = "Restaurant Manager", Role = UserRoles.RestaurantManager, PasswordHash = passwordHash },
                new User { Username = "host", FullName = "Front Desk Host", Role = UserRoles.Host, PasswordHash = passwordHash },
                new User { Username = "waiter", FullName = "Floor Waiter", Role = UserRoles.Waiter, PasswordHash = passwordHash },
                new User { Username = "kitchen", FullName = "Head Kitchen Staff", Role = UserRoles.KitchenStaff, PasswordHash = passwordHash },
                new User { Username = "cashier", FullName = "Front Cashier", Role = UserRoles.Cashier, PasswordHash = passwordHash }
            );
        }

        if (!await db.DiningAreas.AnyAsync())
        {
            var mainHall = new DiningArea { Code = "AREA-MAIN", Name = "Main Hall", Description = "Indoor ground-floor dining" };
            var garden = new DiningArea { Code = "AREA-GARDEN", Name = "Garden Terrace", Description = "Outdoor open-air tables" };
            var vip = new DiningArea { Code = "AREA-VIP", Name = "VIP Rooms", Description = "Private dining rooms" };

            db.DiningAreas.AddRange(mainHall, garden, vip);

            db.RestaurantTables.AddRange(
                new RestaurantTable { Code = "T-M01", DiningAreaId = mainHall.Id, Capacity = 2 },
                new RestaurantTable { Code = "T-M02", DiningAreaId = mainHall.Id, Capacity = 4 },
                new RestaurantTable { Code = "T-M03", DiningAreaId = mainHall.Id, Capacity = 4 },
                new RestaurantTable { Code = "T-M04", DiningAreaId = mainHall.Id, Capacity = 6 },
                new RestaurantTable { Code = "T-G01", DiningAreaId = garden.Id, Capacity = 4 },
                new RestaurantTable { Code = "T-G02", DiningAreaId = garden.Id, Capacity = 6 },
                new RestaurantTable { Code = "T-V01", DiningAreaId = vip.Id, Capacity = 8 },
                new RestaurantTable { Code = "T-V02", DiningAreaId = vip.Id, Capacity = 12 }
            );
        }

        if (!await db.MenuCategories.AnyAsync())
        {
            var starters = new MenuCategory { Code = "CAT-01", Name = "Starters & Salads", DisplayOrder = 1 };
            var mains = new MenuCategory { Code = "CAT-02", Name = "Main Courses", DisplayOrder = 2 };
            var drinks = new MenuCategory { Code = "CAT-03", Name = "Beverages", DisplayOrder = 3 };
            var desserts = new MenuCategory { Code = "CAT-04", Name = "Desserts", DisplayOrder = 4 };

            db.MenuCategories.AddRange(starters, mains, drinks, desserts);

            var dishes = new[]
            {
                new Dish { Code = "DISH-001", MenuCategoryId = starters.Id, Name = "Crispy Spring Rolls", CurrentPrice = 65000m },
                new Dish { Code = "DISH-002", MenuCategoryId = starters.Id, Name = "Grilled Beef Salad", CurrentPrice = 95000m },
                new Dish { Code = "DISH-003", MenuCategoryId = mains.Id, Name = "Pan-Seared Salmon", CurrentPrice = 245000m },
                new Dish { Code = "DISH-004", MenuCategoryId = mains.Id, Name = "Ribeye Steak 250g", CurrentPrice = 350000m },
                new Dish { Code = "DISH-005", MenuCategoryId = mains.Id, Name = "Seafood Fried Rice", CurrentPrice = 135000m },
                new Dish { Code = "DISH-006", MenuCategoryId = drinks.Id, Name = "Peach Lemongrass Tea", CurrentPrice = 45000m },
                new Dish { Code = "DISH-007", MenuCategoryId = drinks.Id, Name = "Fresh Passion Fruit Juice", CurrentPrice = 40000m },
                new Dish { Code = "DISH-008", MenuCategoryId = desserts.Id, Name = "Caramel Flan", CurrentPrice = 35000m }
            };

            db.Dishes.AddRange(dishes);
            foreach (var dish in dishes)
            {
                db.DishPrices.Add(new DishPrice
                {
                    DishId = dish.Id,
                    Price = dish.CurrentPrice,
                    EffectiveFrom = DateTime.UtcNow.AddDays(-30)
                });
            }
        }

        if (!await db.Discounts.AnyAsync())
        {
            db.Discounts.AddRange(
                new Discount
                {
                    Code = "WELCOME10",
                    Name = "10% Welcome Discount",
                    Type = DiscountType.Percentage,
                    Value = 10m,
                    MinOrderAmount = 200000m,
                    MaxDiscountAmount = 150000m
                },
                new Discount
                {
                    Code = "VIP50K",
                    Name = "50,000 VND Off Orders Over 500k",
                    Type = DiscountType.FixedAmount,
                    Value = 50000m,
                    MinOrderAmount = 500000m
                }
            );
        }

        await db.SaveChangesAsync();

        await SeedHistoricalDataAsync(db);
    }

    // ---------------------------------------------------------------------------------------
    // Historical dashboard data (issue #16)
    // ---------------------------------------------------------------------------------------

    private const int HistoryDays = 14;
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    // Orders per day for the randomly generated part (day -1 ... day -14). 4 scripted orders are added on top => 40 bills.
    private static readonly int[] RandomOrdersPerDay = [3, 3, 2, 3, 2, 3, 3, 3, 2, 3, 2, 3, 3, 1];

    private sealed record Item(string Dish, int Qty);

    private enum ExtraKind { QueuedCancelled, PreparingCancelled }

    private sealed record ExtraTicket(ExtraKind Kind, Item Item, string Reason);

    private sealed class OrderPlan
    {
        public int Day { get; init; }
        public int PaidMinuteOfDay { get; init; }          // local Vietnam time
        public string? TableCode { get; init; }            // null => pick any free table
        public int? Party { get; init; }
        public List<Item>? Round1 { get; init; }
        public List<Item>? Round2 { get; init; }
        public ExtraTicket? Extra { get; init; }
        public string? ForcedDiscount { get; init; }
        public bool NoDiscount { get; init; }
        public bool LinkCheckedInReservation { get; init; }
    }

    // Convert a Vietnam local date + time to UTC (Npgsql timestamptz requires Kind=Utc).
    private static DateTime VnToUtc(DateTime vnDate, int minuteOfDay, int second) =>
        new DateTimeOffset(vnDate.Year, vnDate.Month, vnDate.Day, minuteOfDay / 60, minuteOfDay % 60, second, VietnamOffset).UtcDateTime;

    private static async Task SeedHistoricalDataAsync(AppDbContext db)
    {
        // Idempotent: only seed history into a database that has no orders and no bills yet.
        if (await db.Bills.AnyAsync() || await db.Orders.AnyAsync()) return;

        // Re-query base data: the base seed blocks above are skipped when the data already exists.
        var users = await db.Users.ToDictionaryAsync(u => u.Username, u => u.Id);
        var tables = await db.RestaurantTables.OrderBy(t => t.Code).ToListAsync();
        var dishes = await db.Dishes.ToDictionaryAsync(d => d.Code);
        var discounts = await db.Discounts.ToDictionaryAsync(d => d.Code);

        string[] requiredUsers = ["waiter", "kitchen", "cashier", "manager"];
        string[] requiredDishes = ["DISH-001", "DISH-002", "DISH-003", "DISH-004", "DISH-005", "DISH-006", "DISH-007", "DISH-008"];
        if (requiredUsers.Any(u => !users.ContainsKey(u)) || requiredDishes.Any(d => !dishes.ContainsKey(d)) ||
            tables.Count < 8 || !discounts.ContainsKey("WELCOME10") || !discounts.ContainsKey("VIP50K"))
        {
            return; // base data was customised; skip rather than fail startup
        }

        var waiterId = users["waiter"];
        var kitchenId = users["kitchen"];
        var cashierId = users["cashier"];
        var managerId = users["manager"];

        var rnd = new Random(16); // fixed seed => same mix of dishes/hours on every fresh database
        var todayVn = DateTime.UtcNow.Add(VietnamOffset).Date;

        var plans = BuildOrderPlans(rnd);

        var usedOrderNumbers = new HashSet<string>();
        var usedTicketNumbers = new HashSet<string>();
        var usedBillCodes = new HashSet<string>();
        var busy = tables.ToDictionary(t => t.Code, _ => new List<(DateTime From, DateTime To)>());
        var methods = new[] { PaymentMethod.Cash, PaymentMethod.Card, PaymentMethod.Transfer };
        var paymentSeq = 0;

        string Unique(HashSet<string> used, Func<int, string> make)
        {
            for (var i = 0; ; i++)
            {
                var code = make(i);
                if (used.Add(code)) return code;
            }
        }

        Order? checkedInOrder = null;

        // Scripted plans come first in the list, so they claim their tables before random plans pick one.
        foreach (var plan in plans)
        {
            var second = rnd.Next(0, 60);
            var paidAt = VnToUtc(todayVn.AddDays(-plan.Day), plan.PaidMinuteOfDay, second);

            // Pick a table that is free for a conservative [paidAt - 150min, paidAt + 10min] window.
            var window = (From: paidAt.AddMinutes(-150), To: paidAt.AddMinutes(10));
            RestaurantTable table;
            if (plan.TableCode is not null)
            {
                table = tables.First(t => t.Code == plan.TableCode);
            }
            else
            {
                var shuffled = tables.OrderBy(_ => rnd.Next()).ToList();
                table = shuffled.FirstOrDefault(t => !busy[t.Code].Any(w => w.From < window.To && w.To > window.From))
                        ?? shuffled[0];
            }
            busy[table.Code].Add(window);

            var party = plan.Party ?? rnd.Next(Math.Max(1, table.Capacity / 2), table.Capacity + 1);
            var round1 = plan.Round1 ?? BuildFirstRound(rnd, party);
            var round2 = plan.Round1 is not null ? plan.Round2 : BuildSecondRound(rnd, party);

            // ---- timeline, built backwards from the payment time ----
            var billCreatedAt = paidAt.AddMinutes(-rnd.Next(1, 4));
            var lastServedAt = billCreatedAt.AddMinutes(-(plan.Extra is not null ? 15 : rnd.Next(10, 26)));

            DateTime sent1, prep1, ready1, served1;
            DateTime sent2 = default, prep2 = default, ready2 = default, served2 = default;
            if (round2 is not null)
            {
                served2 = lastServedAt;
                ready2 = served2.AddMinutes(-rnd.Next(1, 4));
                sent2 = ready2.AddMinutes(-rnd.Next(8, 19));
                prep2 = sent2.AddMinutes(rnd.Next(1, 4));
                served1 = sent2.AddMinutes(-rnd.Next(8, 16));
            }
            else
            {
                served1 = lastServedAt;
            }
            ready1 = served1.AddMinutes(-rnd.Next(1, 4));
            sent1 = ready1.AddMinutes(-rnd.Next(8, 36));
            prep1 = sent1.AddMinutes(rnd.Next(1, 4));
            var openedAt = sent1.AddMinutes(-rnd.Next(3, 9));

            // ---- order, lines, tickets ----
            var order = new Order
            {
                OrderNumber = Unique(usedOrderNumbers, i => $"ORD-{openedAt.AddSeconds(i):yyyyMMddHHmmss}"),
                RestaurantTableId = table.Id,
                OpenedByUserId = waiterId,
                Status = OrderStatus.Closed,
                OpenedAt = openedAt,
                ClosedAt = paidAt
            };
            db.Orders.Add(order);

            var orderLines = new List<OrderLine>();

            KitchenTicket AddServedTicket(IEnumerable<Item> items, DateTime sent, DateTime preparing, DateTime ready, DateTime served)
            {
                var ticket = NewTicket(db, order, sent, usedTicketNumbers, rnd);
                ticket.Status = KitchenTicketStatus.Served;
                ticket.PreparingAt = preparing;
                ticket.ReadyAt = ready;
                ticket.ServedAt = served;
                AddLines(db, order, ticket, items, dishes, OrderLineStatus.Served, orderLines);

                AddHistory(db, ticket, "Draft", nameof(KitchenTicketStatus.Queued), "Dispatched to kitchen", null, sent);
                AddHistory(db, ticket, nameof(KitchenTicketStatus.Queued), nameof(KitchenTicketStatus.Preparing), null, kitchenId, preparing);
                AddHistory(db, ticket, nameof(KitchenTicketStatus.Preparing), nameof(KitchenTicketStatus.Ready), null, kitchenId, ready);
                AddHistory(db, ticket, nameof(KitchenTicketStatus.Ready), nameof(KitchenTicketStatus.Served), null, waiterId, served);
                return ticket;
            }

            AddServedTicket(round1, sent1, prep1, ready1, served1);
            if (round2 is not null) AddServedTicket(round2, sent2, prep2, ready2, served2);

            if (plan.Extra is { } extra)
            {
                // Extra round that is cancelled: its lines become Cancelled and are excluded from SubTotal.
                var sentX = lastServedAt.AddMinutes(3);
                var ticket = NewTicket(db, order, sentX, usedTicketNumbers, rnd);
                ticket.Status = KitchenTicketStatus.Cancelled;
                AddLines(db, order, ticket, [extra.Item], dishes, OrderLineStatus.Cancelled, orderLines);
                AddHistory(db, ticket, "Draft", nameof(KitchenTicketStatus.Queued), "Dispatched to kitchen", null, sentX);

                if (extra.Kind == ExtraKind.QueuedCancelled)
                {
                    AddHistory(db, ticket, nameof(KitchenTicketStatus.Queued), nameof(KitchenTicketStatus.Cancelled),
                        extra.Reason, waiterId, sentX.AddMinutes(2));
                }
                else
                {
                    // Cancelling a Preparing ticket is a Manager/Administrator-only transition in KitchenTicketsController.
                    ticket.PreparingAt = sentX.AddMinutes(2);
                    AddHistory(db, ticket, nameof(KitchenTicketStatus.Queued), nameof(KitchenTicketStatus.Preparing),
                        null, kitchenId, ticket.PreparingAt.Value);
                    AddHistory(db, ticket, nameof(KitchenTicketStatus.Preparing), nameof(KitchenTicketStatus.Cancelled),
                        extra.Reason, managerId, sentX.AddMinutes(6));
                }
            }

            // ---- discount: only when the bill was paid inside the discount's validity window ----
            var subTotal = BillingCalculator.Calculate(orderLines).SubTotal;
            Discount? discount = null;
            if (!plan.NoDiscount)
            {
                var candidate = plan.ForcedDiscount is not null
                    ? discounts[plan.ForcedDiscount]
                    : (rnd.NextDouble() < 0.4 ? discounts[subTotal >= 500000m && rnd.Next(2) == 0 ? "VIP50K" : "WELCOME10"] : null);

                if (candidate is { IsActive: true } &&
                    paidAt >= candidate.ValidFrom && paidAt <= candidate.ValidTo &&
                    subTotal >= candidate.MinOrderAmount)
                {
                    discount = candidate;
                }
            }

            var calc = BillingCalculator.Calculate(orderLines, discount);
            var bill = new Bill
            {
                BillCode = Unique(usedBillCodes, i => $"BILL-{billCreatedAt.AddSeconds(i):yyyyMMddHHmmss}"),
                OrderId = order.Id,
                DiscountId = discount?.Id,
                SubTotal = calc.SubTotal,
                DiscountAmount = calc.DiscountAmount,
                ServiceCharge = calc.ServiceCharge,
                TaxAmount = calc.TaxAmount,
                GrandTotal = calc.GrandTotal,
                Status = BillStatus.Paid,
                CreatedAt = billCreatedAt,
                PaidAt = paidAt
            };
            db.Bills.Add(bill);

            var method = methods[rnd.Next(100) switch { < 40 => 0, < 75 => 1, _ => 2 }];
            paymentSeq++;
            db.Payments.Add(new Payment
            {
                BillId = bill.Id,
                Amount = bill.GrandTotal,
                Method = method,
                Status = PaymentStatus.Completed,
                ReferenceCode = method switch
                {
                    PaymentMethod.Card => $"POS-{paymentSeq:D6}",
                    PaymentMethod.Transfer => $"BANK-{paymentSeq:D6}",
                    _ => null
                },
                ProcessedByUserId = cashierId,
                PaidAt = paidAt
            });

            db.StatusHistories.Add(new StatusHistory
            {
                EntityType = nameof(Bill),
                EntityId = bill.Id,
                OldStatus = nameof(BillStatus.Draft),
                NewStatus = nameof(BillStatus.Paid),
                Reason = $"Settled via {method}",
                ChangedByUserId = cashierId,
                ChangedAt = paidAt
            });

            if (plan.LinkCheckedInReservation) checkedInOrder = order;
        }

        // ---- reservations (half-open [Start, Start + 120min), different tables => no overlaps) ----
        var customers = new[]
        {
            new Customer { FullName = "Nguyen Van An", Phone = "0901000001", Email = "an.nguyen@example.com" },
            new Customer { FullName = "Tran Thi Binh", Phone = "0901000002" },
            new Customer { FullName = "Le Hoang Cuong", Phone = "0901000003", Email = "cuong.le@example.com" },
            new Customer { FullName = "Pham Minh Duc", Phone = "0901000004" },
            new Customer { FullName = "Vo Thu Ha", Phone = "0901000005", Email = "ha.vo@example.com" }
        };
        db.Customers.AddRange(customers);

        RestaurantTable T(string code) => tables.First(t => t.Code == code);

        Reservation NewReservation(int dayOffset, int minuteOfDay, string tableCode, int party, Customer customer,
            ReservationStatus status, string? notes)
        {
            var start = VnToUtc(todayVn.AddDays(dayOffset), minuteOfDay, 0);
            var created = start.AddDays(-2);
            var res = new Reservation
            {
                Code = $"RES-{created:yyyyMMddHHmmss}",
                RestaurantTableId = T(tableCode).Id,
                CustomerId = customer.Id,
                PartySize = party,
                StartTime = start,
                EndTime = start.AddMinutes(120),
                Status = status,
                Notes = notes,
                CreatedAt = created
            };
            db.Reservations.Add(res);
            return res;
        }

        // CheckedIn: the guest of scripted order A (same table, same day).
        var checkedIn = NewReservation(-3, 11 * 60 + 15, "T-M01", 2, customers[0], ReservationStatus.CheckedIn, "Window seat");
        NewReservation(-4, 19 * 60, "T-G01", 3, customers[1], ReservationStatus.Cancelled, "Cancelled by phone the same day");
        NewReservation(-6, 18 * 60 + 30, "T-M03", 4, customers[2], ReservationStatus.NoShow, "Guest did not arrive");
        // Future bookings start >= 18h from now, so they never trigger the 90-minute walk-in lock.
        NewReservation(1, 19 * 60, "T-G02", 5, customers[3], ReservationStatus.Confirmed, "Birthday dinner");
        NewReservation(2, 12 * 60, "T-V01", 8, customers[4], ReservationStatus.Confirmed, "Company lunch");

        if (checkedInOrder is not null) checkedInOrder.ReservationId = checkedIn.Id;

        await db.SaveChangesAsync(); // single transaction: all history is written, or none of it
    }

    private static List<OrderPlan> BuildOrderPlans(Random rnd)
    {
        // Scripted orders (hand-checkable). Paid-minute is local Vietnam time.
        var plans = new List<OrderPlan>
        {
            // A: 2 x salmon + 1 tea, WELCOME10 => 535,000 / 53,500 / 24,075 / 40,446 / 546,021. Guest has a CheckedIn reservation.
            new()
            {
                Day = 3, PaidMinuteOfDay = 12 * 60 + 40, TableCode = "T-M01", Party = 2,
                Round1 = [new("DISH-003", 2), new("DISH-006", 1)], ForcedDiscount = "WELCOME10",
                LinkCheckedInReservation = true
            },
            // B: large VIP table; 10% of 3,605,000 exceeds the 150,000 cap of WELCOME10.
            new()
            {
                Day = 2, PaidMinuteOfDay = 20 * 60 + 10, TableCode = "T-V02", Party = 12,
                Round1 = [new("DISH-001", 6), new("DISH-004", 5), new("DISH-003", 3), new("DISH-006", 8)],
                Round2 = [new("DISH-008", 6), new("DISH-007", 4)], ForcedDiscount = "WELCOME10"
            },
            // C: no discount; a dessert round cancelled while still Queued (excluded from SubTotal).
            new()
            {
                Day = 5, PaidMinuteOfDay = 19 * 60 + 5, TableCode = "T-G01", Party = 4,
                Round1 = [new("DISH-002", 2), new("DISH-005", 2), new("DISH-007", 2)], NoDiscount = true,
                Extra = new ExtraTicket(ExtraKind.QueuedCancelled, new("DISH-008", 2), "Customer changed their mind")
            },
            // D: no discount; a steak round cancelled by the Manager while Preparing.
            new()
            {
                Day = 9, PaidMinuteOfDay = 12 * 60 + 20, TableCode = "T-M04", Party = 6,
                Round1 = [new("DISH-001", 3), new("DISH-003", 2), new("DISH-004", 1), new("DISH-006", 4)], NoDiscount = true,
                Extra = new ExtraTicket(ExtraKind.PreparingCancelled, new("DISH-004", 2), "Out of stock: ribeye sold out")
            }
        };

        for (var day = 1; day <= HistoryDays; day++)
        {
            for (var i = 0; i < RandomOrdersPerDay[day - 1]; i++)
            {
                // ~40% lunch (11:15-13:45), ~60% dinner (18:15-21:15)
                var minute = rnd.NextDouble() < 0.4
                    ? rnd.Next(11 * 60 + 15, 13 * 60 + 46)
                    : rnd.Next(18 * 60 + 15, 21 * 60 + 16);
                plans.Add(new OrderPlan { Day = day, PaidMinuteOfDay = minute });
            }
        }

        return plans;
    }

    private static List<Item> BuildFirstRound(Random rnd, int party)
    {
        var mainCount = party >= 4 ? 2 : 1;
        var items = new List<Item>
        {
            new(rnd.Next(2) == 0 ? "DISH-001" : "DISH-002", rnd.Next(1, Math.Max(2, party / 2 + 1)))
        };
        foreach (var main in new[] { "DISH-003", "DISH-004", "DISH-005" }.OrderBy(_ => rnd.Next()).Take(mainCount))
            items.Add(new Item(main, rnd.Next(1, Math.Max(2, party / mainCount + 1))));
        items.Add(new Item(rnd.Next(2) == 0 ? "DISH-006" : "DISH-007", rnd.Next(1, party + 1)));
        return items;
    }

    private static List<Item>? BuildSecondRound(Random rnd, int party)
    {
        if (rnd.NextDouble() >= 0.5) return null; // half of the tables order only once
        var items = new List<Item> { new("DISH-008", rnd.Next(1, party + 1)) };
        if (rnd.Next(2) == 0) items.Add(new Item(rnd.Next(2) == 0 ? "DISH-006" : "DISH-007", rnd.Next(1, party + 1)));
        return items;
    }

    private static KitchenTicket NewTicket(AppDbContext db, Order order, DateTime sentAt, HashSet<string> used, Random rnd)
    {
        string number;
        do { number = $"KT-{sentAt:HHmmss}-{rnd.Next(100, 1000)}"; } while (!used.Add(number));

        var ticket = new KitchenTicket { TicketNumber = number, OrderId = order.Id, SentAt = sentAt };
        db.KitchenTickets.Add(ticket);
        return ticket;
    }

    private static void AddLines(AppDbContext db, Order order, KitchenTicket ticket, IEnumerable<Item> items,
        Dictionary<string, Dish> dishes, OrderLineStatus status, List<OrderLine> collect)
    {
        foreach (var item in items)
        {
            var dish = dishes[item.Dish];
            var line = new OrderLine
            {
                OrderId = order.Id,
                KitchenTicketId = ticket.Id,
                DishId = dish.Id,
                Quantity = item.Qty,
                UnitPrice = dish.CurrentPrice, // price snapshot at order time
                Status = status
            };
            db.OrderLines.Add(line);
            collect.Add(line);
        }
    }

    private static void AddHistory(AppDbContext db, KitchenTicket ticket, string oldStatus, string newStatus,
        string? reason, Guid? userId, DateTime at)
    {
        db.StatusHistories.Add(new StatusHistory
        {
            EntityType = nameof(KitchenTicket),
            EntityId = ticket.Id,
            OldStatus = oldStatus,
            NewStatus = newStatus,
            Reason = reason,
            ChangedByUserId = userId,
            ChangedAt = at
        });
    }
}
