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

        var calc = BillingCalculator.Calculate(order.Lines, order.Bill?.Discount);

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

        var calc = BillingCalculator.Calculate(bill.Order!.Lines, discount);
        bill.DiscountId = discount.Id;
        bill.SubTotal = calc.SubTotal;
        bill.DiscountAmount = calc.DiscountAmount;
        bill.ServiceCharge = calc.ServiceCharge;
        bill.TaxAmount = calc.TaxAmount;
        bill.GrandTotal = calc.GrandTotal;

        await db.SaveChangesAsync();
        return Ok(bill);
    }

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
