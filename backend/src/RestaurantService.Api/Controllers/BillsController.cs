using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Data;
using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.Domain.Enums;
using RestaurantService.Api.DTOs;
using RestaurantService.Api.Services;

namespace RestaurantService.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/bills")]
public class BillsController(AppDbContext db) : ControllerBase
{
    private const string BillReadRoles = $"{UserRoles.Cashier},{UserRoles.Waiter},{UserRoles.RestaurantManager},{UserRoles.Administrator}";

    private static readonly string[] BillDateFormats =
        ["yyyy-MM-dd", "yyyy-MM-dd'T'HH:mmK", "yyyy-MM-dd'T'HH:mm:ss.FFFFFFFK"];

    [Authorize(Roles = BillReadRoles)]
    [HttpGet]
    [EndpointDescription("Lists bill summaries by creation time (newest first). Status values are Draft, Paid, Reopened, and Voided. " +
        "For CreatedAt, fromDate is inclusive and toDate is exclusive. ISO dates are midnight UTC, offsetless timestamps are UTC, " +
        "and timestamps with explicit offsets are converted to UTC. Fractional seconds support up to seven digits. " +
        "Sub-microsecond cutoffs round up for PostgreSQL comparisons to preserve the requested interval.")]
    public async Task<ActionResult<BillListResponseDto>> GetBills(
        [FromQuery] string? status,
        [FromQuery] string? fromDate,
        [FromQuery] string? toDate,
        [FromQuery] string? search,
        [FromQuery, Range(1, int.MaxValue)] int page = 1,
        [FromQuery, Range(1, 100)] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        if (!TryParseBillDate(fromDate, out var fromUtc) || !TryParseBillDate(toDate, out var toUtc))
            return BadRequest(new { message = "fromDate and toDate must be ISO 8601 dates or timestamps." });

        // Validate the original instants: a valid interval can contain no whole microseconds.
        if (fromUtc >= toUtc)
            return BadRequest(new { message = "fromDate must be before toDate." });

        var offset = (page - 1L) * pageSize;
        if (offset > int.MaxValue)
            return BadRequest(new { message = "page is too large for the requested pageSize." });

        if (search?.Contains('\0') == true)
            return BadRequest(new { message = "search cannot contain a null character." });

        var query = db.Bills.AsNoTracking();

        if (status is not null)
        {
            if (!Enum.TryParse<BillStatus>(status, ignoreCase: true, out var billStatus) ||
                !string.Equals(status, Enum.GetName(billStatus), StringComparison.OrdinalIgnoreCase))
                return BadRequest(new { message = "status must be Draft, Paid, Reopened, or Voided." });

            query = query.Where(b => b.Status == billStatus);
        }
        if (fromUtc is { } start)
        {
            var (cutoff, beyondLastMicrosecond) = GetBillDateCutoff(start);
            query = beyondLastMicrosecond
                ? query.Where(b => b.CreatedAt > cutoff)
                : query.Where(b => b.CreatedAt >= cutoff);
        }
        if (toUtc is { } end)
        {
            var (cutoff, beyondLastMicrosecond) = GetBillDateCutoff(end);
            query = beyondLastMicrosecond
                ? query.Where(b => b.CreatedAt <= cutoff)
                : query.Where(b => b.CreatedAt < cutoff);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().Replace(@"\", @"\\").Replace("%", @"\%").Replace("_", @"\_");
            var pattern = $"%{term}%";
            query = query.Where(b =>
                EF.Functions.ILike(b.BillCode, pattern, @"\") ||
                EF.Functions.ILike(b.Order!.OrderNumber, pattern, @"\") ||
                EF.Functions.ILike(b.Order!.RestaurantTable!.Code, pattern, @"\"));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(b => b.CreatedAt)
            .ThenByDescending(b => b.Id)
            .Skip((int)offset)
            .Take(pageSize)
            .Select(b => new BillSummaryDto(
                b.Id,
                b.BillCode,
                b.OrderId,
                b.Order!.OrderNumber,
                b.Order.RestaurantTableId,
                b.Order.RestaurantTable!.Code,
                b.Status,
                b.SubTotal,
                b.DiscountAmount,
                b.ServiceCharge,
                b.TaxAmount,
                b.GrandTotal,
                b.CreatedAt,
                b.PaidAt))
            .ToListAsync(cancellationToken);

        return new BillListResponseDto(items, totalCount, page, pageSize);
    }

    [Authorize(Roles = BillReadRoles)]
    [HttpGet("{id:guid}")]
    [EndpointDescription("Returns the stored bill totals and order line prices, with the associated discount and payment history.")]
    [ProducesResponseType<BillDetailDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<BillDetailDto>> GetBill(Guid id, CancellationToken cancellationToken)
    {
        var bill = await db.Bills
            .AsNoTracking()
            .AsSingleQuery()
            .Where(b => b.Id == id)
            .Select(b => new BillDetailDto(
                b.Id,
                b.BillCode,
                b.Status,
                b.SubTotal,
                b.DiscountAmount,
                b.ServiceCharge,
                b.TaxAmount,
                b.GrandTotal,
                b.CreatedAt,
                b.PaidAt,
                new BillOrderDto(
                    b.OrderId,
                    b.Order!.OrderNumber,
                    b.Order.RestaurantTableId,
                    b.Order.RestaurantTable!.Code,
                    b.Order.Status,
                    b.Order.OpenedAt,
                    b.Order.ClosedAt,
                    b.Order.Lines
                        .OrderBy(l => l.Id)
                        .Select(l => new BillLineDto(
                            l.Id, l.DishId, l.Dish!.Code, l.Dish.Name,
                            l.Quantity, l.UnitPrice, l.Note, l.Status))
                        .ToList()),
                b.Discount == null ? null : new BillDiscountDto(b.Discount.Id, b.Discount.Code, b.Discount.Name),
                b.Payments
                    .OrderBy(p => p.PaidAt)
                    .ThenBy(p => p.Id)
                    .Select(p => new BillPaymentDto(p.Id, p.Amount, p.Method, p.Status, p.ReferenceCode, p.PaidAt))
                    .ToList()))
            .SingleOrDefaultAsync(cancellationToken);

        if (bill is null)
            return NotFound(new { message = "Bill not found." });

        return bill;
    }

    private static bool TryParseBillDate(string? value, out DateTime? utc)
    {
        utc = null;
        if (value is null)
            return true;

        if (!DateTimeOffset.TryParseExact(value, BillDateFormats, CultureInfo.InvariantCulture,
                DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out var parsed))
            return false;

        utc = parsed.UtcDateTime;
        return true;
    }

    private static (DateTime Cutoff, bool BeyondLastMicrosecond) GetBillDateCutoff(DateTime utc)
    {
        // On PostgreSQL's whole-microsecond grid, both >= and < keep their meaning when the cutoff rounds up.
        var remainder = utc.Ticks % TimeSpan.TicksPerMicrosecond;
        if (remainder == 0)
            return (utc, false);

        var ticksToNextMicrosecond = TimeSpan.TicksPerMicrosecond - remainder;
        // If that ceiling exceeds DateTime's range, switch comparison operators at the last microsecond instead.
        if (utc.Ticks > DateTime.MaxValue.Ticks - ticksToNextMicrosecond)
            return (utc.AddTicks(-remainder), true);

        return (utc.AddTicks(ticksToNextMicrosecond), false);
    }

    [Authorize(Roles = $"{UserRoles.Cashier},{UserRoles.Waiter},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("generate/{orderId:guid}")]
    public async Task<IActionResult> GenerateOrRefreshBill(Guid orderId)
    {
        var order = await db.Orders
            .Include(o => o.Lines)
            .Include(o => o.RestaurantTable)
            .Include(o => o.Bill).ThenInclude(b => b!.Discount)
            .FirstOrDefaultAsync(o => o.Id == orderId);

        if (order is null) return NotFound(new { message = "Order not found." });
        if (order.Bill is { Status: BillStatus.Paid })
            return Conflict(new { message = "Paid bills cannot be recalculated without Manager authorization." });

        var linkedDiscount = order.Bill?.Discount;
        var discountForCalculation = linkedDiscount is { IsActive: true } &&
            IsDiscountInValidityPeriod(linkedDiscount, DateTime.UtcNow) ? linkedDiscount : null;
        var calc = BillingCalculator.Calculate(order.Lines, discountForCalculation);

        if (order.Bill is null)
        {
            order.Bill = new Bill
            {
                BillCode = $"BILL-{DateTime.UtcNow:yyyyMMddHHmmss}",
                OrderId = order.Id,
                SubTotal = calc.SubTotal,
                DiscountAmount = calc.DiscountAmount,
                ServiceCharge = calc.ServiceCharge,
                TaxAmount = calc.TaxAmount,
                GrandTotal = calc.GrandTotal,
                Status = BillStatus.Draft
            };
            db.Bills.Add(order.Bill);
        }
        else
        {
            if (linkedDiscount is not null &&
                (discountForCalculation is null || calc.SubTotal < linkedDiscount.MinOrderAmount))
                order.Bill.Discount = null;

            order.Bill.SubTotal = calc.SubTotal;
            order.Bill.DiscountAmount = calc.DiscountAmount;
            order.Bill.ServiceCharge = calc.ServiceCharge;
            order.Bill.TaxAmount = calc.TaxAmount;
            order.Bill.GrandTotal = calc.GrandTotal;
        }

        order.Status = OrderStatus.Billing;
        if (order.RestaurantTable is not null)
            order.RestaurantTable.Status = TableStatus.Billing;

        await db.SaveChangesAsync();
        return Ok(order.Bill);
    }

    [Authorize(Roles = $"{UserRoles.Cashier},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPut("{id:guid}/apply-discount")]
    public async Task<IActionResult> ApplyDiscount(Guid id, [FromBody] ApplyDiscountRequest request)
    {
        var bill = await db.Bills
            .Include(b => b.Order).ThenInclude(o => o!.Lines)
            .FirstOrDefaultAsync(b => b.Id == id);

        if (bill is null) return NotFound(new { message = "Bill not found." });
        if (bill.Status == BillStatus.Paid)
            return StatusCode(StatusCodes.Status403Forbidden,
                new { message = "Paid bills are locked. Manager authorization required to reopen." });

        var discount = await db.Discounts.FirstOrDefaultAsync(d =>
            d.Code == request.DiscountCode && d.IsActive);

        if (discount is null)
            return BadRequest(new { message = "Invalid or inactive discount code." });

        if (!IsDiscountInValidityPeriod(discount, DateTime.UtcNow))
            return BadRequest(new { message = "Discount code is outside its validity period." });

        var calc = BillingCalculator.Calculate(bill.Order!.Lines, discount);
        if (calc.SubTotal < discount.MinOrderAmount)
            return BadRequest(new { message = "Order subtotal does not meet the discount's minimum order amount." });

        bill.DiscountId = discount.Id;
        bill.SubTotal = calc.SubTotal;
        bill.DiscountAmount = calc.DiscountAmount;
        bill.ServiceCharge = calc.ServiceCharge;
        bill.TaxAmount = calc.TaxAmount;
        bill.GrandTotal = calc.GrandTotal;

        await db.SaveChangesAsync();
        return Ok(bill);
    }

    private static bool IsDiscountInValidityPeriod(Discount discount, DateTime utcNow) =>
        discount.ValidFrom <= utcNow && utcNow < discount.ValidTo;

    [Authorize(Roles = $"{UserRoles.Cashier},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("{id:guid}/pay")]
    public async Task<IActionResult> PayBill(Guid id, [FromBody] PayBillRequest request)
    {
        var bill = await db.Bills
            .Include(b => b.Payments)
            .Include(b => b.Order).ThenInclude(o => o!.RestaurantTable)
            .FirstOrDefaultAsync(b => b.Id == id);

        if (bill is null) return NotFound(new { message = "Bill not found." });
        if (bill.Status == BillStatus.Paid)
            return Conflict(new { message = "Bill is already paid." });

        if (request.Amount < bill.GrandTotal)
            return BadRequest(new { message = $"Payment amount ({request.Amount}) must cover GrandTotal ({bill.GrandTotal})." });

        var userId = Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ? uid : Guid.Empty;
        var oldStatus = bill.Status.ToString();

        var payment = new Payment
        {
            BillId = bill.Id,
            Amount = bill.GrandTotal,
            Method = request.Method,
            Status = PaymentStatus.Completed,
            ReferenceCode = request.ReferenceCode,
            ProcessedByUserId = userId,
            PaidAt = DateTime.UtcNow
        };

        db.Payments.Add(payment);
        bill.Status = BillStatus.Paid;
        bill.PaidAt = DateTime.UtcNow;

        if (bill.Order is not null)
        {
            bill.Order.Status = OrderStatus.Closed;
            bill.Order.ClosedAt = DateTime.UtcNow;
            if (bill.Order.RestaurantTable is not null)
                bill.Order.RestaurantTable.Status = TableStatus.Available;
        }

        db.StatusHistories.Add(new StatusHistory
        {
            EntityType = nameof(Bill),
            EntityId = bill.Id,
            OldStatus = oldStatus,
            NewStatus = BillStatus.Paid.ToString(),
            Reason = $"Settled via {request.Method}",
            ChangedByUserId = userId
        });

        await db.SaveChangesAsync();
        return Ok(bill);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("{id:guid}/reopen")]
    public async Task<IActionResult> AuthorisedReopen(Guid id, [FromBody] ReopenBillRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length < 10)
            return BadRequest(new { message = "Authorised bill correction requires a detailed reason (at least 10 characters)." });

        var bill = await db.Bills
            .Include(b => b.Payments)
            .FirstOrDefaultAsync(b => b.Id == id);

        if (bill is null) return NotFound(new { message = "Bill not found." });
        if (bill.Status != BillStatus.Paid)
            return Conflict(new { message = "Only paid bills can be reopened for authorised correction." });

        foreach (var payment in bill.Payments.Where(p => p.Status == PaymentStatus.Completed))
        {
            payment.Status = PaymentStatus.Voided;
        }

        var userId = Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ? uid : (Guid?)null;
        bill.Status = BillStatus.Reopened;

        db.StatusHistories.Add(new StatusHistory
        {
            EntityType = nameof(Bill),
            EntityId = bill.Id,
            OldStatus = BillStatus.Paid.ToString(),
            NewStatus = BillStatus.Reopened.ToString(),
            Reason = request.Reason.Trim(),
            ChangedByUserId = userId
        });

        await db.SaveChangesAsync();
        return Ok(bill);
    }
}
