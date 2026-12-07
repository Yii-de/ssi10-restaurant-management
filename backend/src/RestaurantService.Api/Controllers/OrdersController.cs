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
[Route("api/orders")]
public class OrdersController(AppDbContext db) : ControllerBase
{
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetOrder(Guid id)
    {
        var order = await db.Orders
            .Include(o => o.RestaurantTable)
            .Include(o => o.Lines).ThenInclude(l => l.Dish)
            .Include(o => o.KitchenTickets)
            .Include(o => o.Bill)
            .FirstOrDefaultAsync(o => o.Id == id);

        return order is null ? NotFound() : Ok(order);
    }

    [Authorize(Roles = $"{UserRoles.Waiter},{UserRoles.Host},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("open-table")]
    public async Task<IActionResult> OpenTable([FromBody] OpenTableRequest request)
    {
        var table = await db.RestaurantTables
            .Include(t => t.Reservations)
            .FirstOrDefaultAsync(t => t.Id == request.RestaurantTableId);

        if (table is null) return NotFound(new { message = "Table not found." });
        if (table.Status is TableStatus.Occupied or TableStatus.Billing)
            return Conflict(new { message = "Table is already occupied." });

        if (!request.ReservationId.HasValue &&
            ReservationRuleValidator.IsBlockedForWalkIn(DateTime.UtcNow, table.Reservations))
        {
            return Conflict(new { message = "Table has an upcoming reservation within 90 minutes." });
        }

        var userId = Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ? uid : Guid.Empty;

        var order = new Order
        {
            OrderNumber = $"ORD-{DateTime.UtcNow:yyyyMMddHHmmss}",
            RestaurantTableId = table.Id,
            ReservationId = request.ReservationId,
            OpenedByUserId = userId,
            Status = OrderStatus.Open
        };

        table.Status = TableStatus.Occupied;
        db.Orders.Add(order);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetOrder), new { id = order.Id }, order);
    }

    [Authorize(Roles = $"{UserRoles.Waiter},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("{id:guid}/lines")]
    public async Task<IActionResult> AddOrderLine(Guid id, [FromBody] AddOrderLineRequest request)
    {
        if (request.Quantity <= 0)
            return BadRequest(new { message = "Quantity must be strictly positive." });

        var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == id);
        if (order is null) return NotFound(new { message = "Order not found." });
        if (order.Status != OrderStatus.Open)
            return Conflict(new { message = "Cannot add items to a closed or billing order." });

        var dish = await db.Dishes.FirstOrDefaultAsync(d => d.Id == request.DishId);
        if (dish is null || !dish.IsAvailable)
            return BadRequest(new { message = "Dish does not exist or is currently unavailable." });

        var line = new OrderLine
        {
            OrderId = order.Id,
            DishId = dish.Id,
            Quantity = request.Quantity,
            UnitPrice = dish.CurrentPrice,
            Note = request.Note,
            Status = OrderLineStatus.Draft
        };

        db.OrderLines.Add(line);
        await db.SaveChangesAsync();
        return Ok(line);
    }

    [Authorize(Roles = $"{UserRoles.Waiter},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("{id:guid}/send-to-kitchen")]
    public async Task<IActionResult> SendToKitchen(Guid id)
    {
        var draftLines = await db.OrderLines
            .Where(l => l.OrderId == id && l.Status == OrderLineStatus.Draft)
            .ToListAsync();

        if (draftLines.Count == 0)
            return BadRequest(new { message = "No draft order lines to send to kitchen." });

        var ticket = new KitchenTicket
        {
            TicketNumber = $"KT-{DateTime.UtcNow:HHmmss}-{Random.Shared.Next(100, 999)}",
            OrderId = id,
            Status = KitchenTicketStatus.Queued,
            SentAt = DateTime.UtcNow
        };

        db.KitchenTickets.Add(ticket);
        foreach (var line in draftLines)
        {
            line.KitchenTicketId = ticket.Id;
            line.Status = OrderLineStatus.SentToKitchen;
        }

        db.StatusHistories.Add(new StatusHistory
        {
            EntityType = nameof(KitchenTicket),
            EntityId = ticket.Id,
            OldStatus = "Draft",
            NewStatus = KitchenTicketStatus.Queued.ToString(),
            Reason = "Dispatched to kitchen"
        });

        await db.SaveChangesAsync();
        return Ok(ticket);
    }
}
