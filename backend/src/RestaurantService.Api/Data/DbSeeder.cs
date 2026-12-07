using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.Domain.Enums;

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
    }
}
