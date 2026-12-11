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
    [HttpGet]
    public async Task<IActionResult> GetOrders(
        [FromQuery] OrderStatus? status,
        [FromQuery] Guid? tableId,
        [FromQuery] bool? activeOnly,
        [FromQuery] string? search)
    {
        var query = db.Orders
            .Include(o => o.RestaurantTable)
                .ThenInclude(t => t!.DiningArea)
            .Include(o => o.Reservation)
                .ThenInclude(r => r!.Customer)
            .Include(o => o.Lines)
                .ThenInclude(l => l.Dish)
            .Include(o => o.KitchenTickets)
            .Include(o => o.Bill)
                .ThenInclude(b => b!.Discount)
            .AsQueryable();

        if (status.HasValue)
        {
            query = query.Where(o => o.Status == status.Value);
        }
        else if (activeOnly == true)
        {
            query = query.Where(o => o.Status == OrderStatus.Open || o.Status == OrderStatus.Billing);
        }

        if (tableId.HasValue)
        {
            query = query.Where(o => o.RestaurantTableId == tableId.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(o =>
                o.OrderNumber.ToLower().Contains(term) ||
                (o.RestaurantTable != null && o.RestaurantTable.Code.ToLower().Contains(term)));
        }

        var orders = await query
            .OrderByDescending(o => o.OpenedAt)
            .ToListAsync();

        return Ok(orders);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetOrder(Guid id)
    {
        var order = await db.Orders
            .Include(o => o.RestaurantTable)
                .ThenInclude(t => t!.DiningArea)
            .Include(o => o.Reservation)
                .ThenInclude(r => r!.Customer)
            .Include(o => o.Lines)
                .ThenInclude(l => l.Dish)
            .Include(o => o.KitchenTickets)
            .Include(o => o.Bill)
                .ThenInclude(b => b!.Discount)
            .Include(o => o.Bill)
                .ThenInclude(b => b!.Payments)
            .FirstOrDefaultAsync(o => o.Id == id);

        return order is null
            ? NotFound(new { message = "Order not found." })
            : Ok(order);
    }

    [Authorize(Roles = $"{UserRoles.Waiter},{UserRoles.Host},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("open-table")]
    public async Task<IActionResult> OpenTable([FromBody] OpenTableRequest request)
    {
        var table = await db.RestaurantTables
            .Include(t => t.DiningArea)
            .Include(t => t.Reservations)
            .Include(t => t.Orders)
            .FirstOrDefaultAsync(t => t.Id == request.RestaurantTableId);

        if (table is null)
            return NotFound(new { message = "Table not found." });

        if (table.Status == TableStatus.Inactive)
            return Conflict(new { message = $"Table {table.Code} is inactive and cannot be opened." });

        if (table.Status is TableStatus.Occupied or TableStatus.Billing ||
            table.Orders.Any(o => o.Status is OrderStatus.Open or OrderStatus.Billing))
        {
            return Conflict(new { message = "Table is already occupied." });
        }

        var now = DateTime.UtcNow;
        var currentUserId = GetCurrentUserId();
        Reservation? reservation = null;

        if (request.ReservationId.HasValue)
        {
            reservation = await db.Reservations
                .Include(r => r.Customer)
                .FirstOrDefaultAsync(r => r.Id == request.ReservationId.Value);

            if (reservation is null)
                return NotFound(new { message = "Reservation not found." });

            if (reservation.RestaurantTableId != table.Id)
                return BadRequest(new { message = $"Reservation {reservation.Code} is assigned to a different table." });

            if (reservation.Status is ReservationStatus.Cancelled or ReservationStatus.NoShow or ReservationStatus.Completed)
                return Conflict(new { message = $"Cannot open table with reservation in status '{reservation.Status}'." });

            var alreadyLinked = await db.Orders
                .AnyAsync(o => o.ReservationId == reservation.Id && o.Status != OrderStatus.Cancelled);

            if (alreadyLinked)
                return Conflict(new { message = $"An order has already been opened for reservation {reservation.Code}." });

            if (reservation.Status != ReservationStatus.CheckedIn)
            {
                var oldReservationStatus = reservation.Status;
                reservation.Status = ReservationStatus.CheckedIn;
                AddStatusHistory(
                    nameof(Reservation),
                    reservation.Id,
                    oldReservationStatus.ToString(),
                    ReservationStatus.CheckedIn.ToString(),
                    "Checked in when opening table",
                    currentUserId,
                    now);
            }
        }
        else if (ReservationRuleValidator.IsBlockedForWalkIn(now, table.Reservations))
        {
            return Conflict(new { message = "Table has an upcoming reservation within 90 minutes." });
        }

        var order = new Order
        {
            OrderNumber = $"ORD-{now:yyyyMMddHHmmss}-{Random.Shared.Next(100, 999)}",
            RestaurantTableId = table.Id,
            ReservationId = reservation?.Id,
            OpenedByUserId = currentUserId ?? Guid.Empty,
            Status = OrderStatus.Open,
            OpenedAt = now
        };

        var oldTableStatus = table.Status;
        table.Status = TableStatus.Occupied;

        db.Orders.Add(order);

        AddStatusHistory(
            nameof(RestaurantTable),
            table.Id,
            oldTableStatus.ToString(),
            TableStatus.Occupied.ToString(),
            reservation is not null ? $"Opened for reservation {reservation.Code}" : $"Opened for walk-in ({order.OrderNumber})",
            currentUserId,
            now);

        AddStatusHistory(
            nameof(Order),
            order.Id,
            "None",
            OrderStatus.Open.ToString(),
            reservation is not null ? $"Opened from reservation {reservation.Code}" : "Walk-in table opened",
            currentUserId,
            now);

        await db.SaveChangesAsync();

        order.RestaurantTable = table;
        order.Reservation = reservation;
        return CreatedAtAction(nameof(GetOrder), new { id = order.Id }, order);
    }

    [Authorize(Roles = $"{UserRoles.Waiter},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("{id:guid}/lines")]
    public async Task<IActionResult> AddOrderLine(Guid id, [FromBody] AddOrderLineRequest request)
    {
        if (request.Quantity <= 0)
            return BadRequest(new { message = "Quantity must be strictly positive." });

        var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == id);
        if (order is null)
            return NotFound(new { message = "Order not found." });

        if (order.Status != OrderStatus.Open)
            return Conflict(new { message = "Cannot add items to a closed, cancelled, or billing order." });

        var dish = await db.Dishes.FirstOrDefaultAsync(d => d.Id == request.DishId);
        if (dish is null || !dish.IsAvailable)
            return BadRequest(new { message = "Dish does not exist or is currently unavailable." });

        var line = new OrderLine
        {
            OrderId = order.Id,
            DishId = dish.Id,
            Quantity = request.Quantity,
            UnitPrice = dish.CurrentPrice,
            Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim(),
            Status = OrderLineStatus.Draft
        };

        db.OrderLines.Add(line);
        await db.SaveChangesAsync();

        line.Dish = dish;
        return Ok(line);
    }

    [Authorize(Roles = $"{UserRoles.Waiter},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPatch("{orderId:guid}/lines/{lineId:guid}")]
    public async Task<IActionResult> UpdateOrderLine(
        Guid orderId,
        Guid lineId,
        [FromBody] UpdateOrderLineRequest request)
    {
        if (request.Quantity is null && request.Note is null)
            return BadRequest(new { message = "At least quantity or note must be provided." });

        if (request.Quantity is <= 0)
            return BadRequest(new { message = "Quantity must be strictly positive." });

        var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == orderId);
        if (order is null)
            return NotFound(new { message = "Order not found." });

        if (order.Status != OrderStatus.Open)
            return Conflict(new { message = "Cannot modify items on a closed, cancelled, or billing order." });

        var line = await db.OrderLines
            .Include(l => l.Dish)
            .FirstOrDefaultAsync(l => l.Id == lineId && l.OrderId == orderId);

        if (line is null)
            return NotFound(new { message = "Order line not found on this order." });

        if (line.Status != OrderLineStatus.Draft)
            return Conflict(new { message = $"Only draft order lines can be modified (current status: {line.Status})." });

        if (request.Quantity.HasValue)
        {
            line.Quantity = request.Quantity.Value;
        }

        if (request.Note is not null)
        {
            line.Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
        }

        await db.SaveChangesAsync();
        return Ok(line);
    }

    [Authorize(Roles = $"{UserRoles.Waiter},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpDelete("{orderId:guid}/lines/{lineId:guid}")]
    public async Task<IActionResult> DeleteOrderLine(Guid orderId, Guid lineId)
    {
        var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == orderId);
        if (order is null)
            return NotFound(new { message = "Order not found." });

        if (order.Status != OrderStatus.Open)
            return Conflict(new { message = "Cannot delete items from a closed, cancelled, or billing order." });

        var line = await db.OrderLines
            .FirstOrDefaultAsync(l => l.Id == lineId && l.OrderId == orderId);

        if (line is null)
            return NotFound(new { message = "Order line not found on this order." });

        if (line.Status != OrderLineStatus.Draft)
            return Conflict(new { message = $"Only draft order lines can be deleted (current status: {line.Status})." });

        db.OrderLines.Remove(line);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [Authorize(Roles = $"{UserRoles.Waiter},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("{id:guid}/send-to-kitchen")]
    public async Task<IActionResult> SendToKitchen(Guid id)
    {
        var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == id);
        if (order is null)
            return NotFound(new { message = "Order not found." });

        if (order.Status != OrderStatus.Open)
            return Conflict(new { message = $"Cannot send items to kitchen when order is in status '{order.Status}'." });

        var draftLines = await db.OrderLines
            .Include(l => l.Dish)
            .Where(l => l.OrderId == id && l.Status == OrderLineStatus.Draft)
            .ToListAsync();

        if (draftLines.Count == 0)
            return BadRequest(new { message = "No draft order lines to send to kitchen." });

        var now = DateTime.UtcNow;
        var currentUserId = GetCurrentUserId();

        var ticket = new KitchenTicket
        {
            TicketNumber = $"KT-{now:HHmmss}-{Random.Shared.Next(100, 999)}",
            OrderId = id,
            Status = KitchenTicketStatus.Queued,
            SentAt = now
        };

        db.KitchenTickets.Add(ticket);
        foreach (var line in draftLines)
        {
            line.KitchenTicketId = ticket.Id;
            line.Status = OrderLineStatus.SentToKitchen;
        }

        AddStatusHistory(
            nameof(KitchenTicket),
            ticket.Id,
            "Draft",
            KitchenTicketStatus.Queued.ToString(),
            "Dispatched to kitchen",
            currentUserId,
            now);

        await db.SaveChangesAsync();
        return Ok(ticket);
    }

    private Guid? GetCurrentUserId() =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ? uid : null;

    private void AddStatusHistory(
        string entityType,
        Guid entityId,
        string oldStatus,
        string newStatus,
        string? reason,
        Guid? changedByUserId,
        DateTime changedAt)
    {
        db.StatusHistories.Add(new StatusHistory
        {
            EntityType = entityType,
            EntityId = entityId,
            OldStatus = oldStatus,
            NewStatus = newStatus,
            Reason = reason,
            ChangedByUserId = changedByUserId,
            ChangedAt = changedAt
        });
    }
}
