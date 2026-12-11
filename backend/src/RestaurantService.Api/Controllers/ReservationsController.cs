using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Data;
using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.Domain.Enums;
using RestaurantService.Api.DTOs;
using RestaurantService.Api.Services;

namespace RestaurantService.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/reservations")]
public class ReservationsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetReservations(
        [FromQuery] DateTime? date,
        [FromQuery] ReservationStatus? status,
        [FromQuery] Guid? tableId,
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = db.Reservations
            .Include(r => r.RestaurantTable)
                .ThenInclude(t => t!.DiningArea)
            .Include(r => r.Customer)
            .AsQueryable();

        if (date.HasValue)
        {
            var start = DateTime.SpecifyKind(date.Value.Date, DateTimeKind.Utc);
            var end = start.AddDays(1);
            query = query.Where(r => r.StartTime >= start && r.StartTime < end);
        }

        if (status.HasValue)
        {
            query = query.Where(r => r.Status == status.Value);
        }

        if (tableId.HasValue)
        {
            query = query.Where(r => r.RestaurantTableId == tableId.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(r =>
                r.Code.ToLower().Contains(term) ||
                (r.Customer != null && (
                    r.Customer.FullName.ToLower().Contains(term) ||
                    r.Customer.Phone.ToLower().Contains(term))));
        }

        var totalCount = await query.CountAsync();
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)pageSize);

        var items = await query
            .OrderBy(r => r.StartTime)
            .ThenBy(r => r.Code)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return Ok(new PagedResultDto<Reservation>(items, totalCount, page, pageSize, totalPages));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetReservationById(Guid id)
    {
        var reservation = await db.Reservations
            .Include(r => r.RestaurantTable)
                .ThenInclude(t => t!.DiningArea)
            .Include(r => r.Customer)
            .FirstOrDefaultAsync(r => r.Id == id);

        return reservation is null
            ? NotFound(new { message = "Reservation not found." })
            : Ok(reservation);
    }

    [Authorize(Roles = $"{UserRoles.Host},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost]
    public async Task<IActionResult> CreateReservation([FromBody] CreateReservationRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.CustomerName) || string.IsNullOrWhiteSpace(request.CustomerPhone))
            return BadRequest(new { message = "Customer name and phone are required." });

        if (request.DurationMinutes is < 30 or > 300)
            return BadRequest(new { message = "Duration must be between 30 and 300 minutes." });

        var table = await db.RestaurantTables
            .Include(t => t.DiningArea)
            .Include(t => t.Reservations)
            .FirstOrDefaultAsync(t => t.Id == request.RestaurantTableId);

        if (table is null)
            return NotFound(new { message = "Table not found." });

        if (table.Status == TableStatus.Inactive)
            return Conflict(new { message = $"Table {table.Code} is currently inactive and cannot accept reservations." });

        if (request.PartySize <= 0 || request.PartySize > table.Capacity)
            return BadRequest(new { message = $"Party size must be between 1 and {table.Capacity} for table {table.Code}." });

        var startTime = NormalizeUtc(request.StartTime);
        var endTime = startTime.AddMinutes(request.DurationMinutes);

        if (ReservationRuleValidator.HasReservationConflict(startTime, endTime, table.Reservations))
        {
            return Conflict(new { message = "Reservation time slot conflicts with an existing reservation on this table." });
        }

        var customer = await ResolveOrCreateCustomerAsync(
            request.CustomerName,
            request.CustomerPhone,
            request.CustomerEmail);

        var reservation = new Reservation
        {
            Code = $"RES-{DateTime.UtcNow:yyyyMMddHHmmss}-{Random.Shared.Next(100, 999)}",
            RestaurantTableId = table.Id,
            CustomerId = customer.Id,
            PartySize = request.PartySize,
            StartTime = startTime,
            EndTime = endTime,
            Status = ReservationStatus.Confirmed,
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim()
        };

        db.Reservations.Add(reservation);

        if (table.Status == TableStatus.Available &&
            ReservationRuleValidator.IsBlockedForWalkIn(DateTime.UtcNow, table.Reservations))
        {
            var oldTableStatus = table.Status;
            table.Status = TableStatus.Reserved;
            AddStatusHistory(nameof(RestaurantTable), table.Id, oldTableStatus.ToString(), table.Status.ToString(),
                $"Reserved for upcoming reservation {reservation.Code}");
        }

        AddStatusHistory(nameof(Reservation), reservation.Id, "None", reservation.Status.ToString(),
            "Reservation created");

        await db.SaveChangesAsync();

        reservation.Customer = customer;
        reservation.RestaurantTable = table;
        return CreatedAtAction(nameof(GetReservationById), new { id = reservation.Id }, reservation);
    }

    [Authorize(Roles = $"{UserRoles.Host},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> UpdateReservation(Guid id, [FromBody] UpdateReservationRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.CustomerName) || string.IsNullOrWhiteSpace(request.CustomerPhone))
            return BadRequest(new { message = "Customer name and phone are required." });

        if (request.DurationMinutes is < 30 or > 300)
            return BadRequest(new { message = "Duration must be between 30 and 300 minutes." });

        var reservation = await db.Reservations
            .Include(r => r.Customer)
            .Include(r => r.RestaurantTable)
                .ThenInclude(t => t!.Reservations)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (reservation is null)
            return NotFound(new { message = "Reservation not found." });

        if (reservation.Status is not (ReservationStatus.Pending or ReservationStatus.Confirmed))
            return Conflict(new { message = $"Cannot update reservation in status '{reservation.Status}'." });

        var targetTable = reservation.RestaurantTableId == request.RestaurantTableId
            ? reservation.RestaurantTable!
            : await db.RestaurantTables
                .Include(t => t.DiningArea)
                .Include(t => t.Reservations)
                .FirstOrDefaultAsync(t => t.Id == request.RestaurantTableId);

        if (targetTable is null)
            return NotFound(new { message = "Target table not found." });

        if (targetTable.Status == TableStatus.Inactive)
            return Conflict(new { message = $"Table {targetTable.Code} is currently inactive." });

        if (request.PartySize <= 0 || request.PartySize > targetTable.Capacity)
            return BadRequest(new { message = $"Party size must be between 1 and {targetTable.Capacity} for table {targetTable.Code}." });

        var startTime = NormalizeUtc(request.StartTime);
        var endTime = startTime.AddMinutes(request.DurationMinutes);

        if (ReservationRuleValidator.HasReservationConflict(startTime, endTime, targetTable.Reservations, reservation.Id))
        {
            return Conflict(new { message = "Updated time slot conflicts with an existing reservation on this table." });
        }

        var oldTable = reservation.RestaurantTable;
        var customer = await ResolveOrCreateCustomerAsync(
            request.CustomerName,
            request.CustomerPhone,
            request.CustomerEmail);

        reservation.RestaurantTableId = targetTable.Id;
        reservation.RestaurantTable = targetTable;
        reservation.CustomerId = customer.Id;
        reservation.Customer = customer;
        reservation.PartySize = request.PartySize;
        reservation.StartTime = startTime;
        reservation.EndTime = endTime;
        reservation.Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim();

        db.ChangeTracker.DetectChanges();

        if (oldTable is not null && oldTable.Id != targetTable.Id)
        {
            ReconcileReservedTableStatus(oldTable, $"Reservation {reservation.Code} moved to table {targetTable.Code}");
        }

        ReconcileReservedTableStatus(targetTable, $"Updated reservation {reservation.Code}");
        AddStatusHistory(nameof(Reservation), reservation.Id, reservation.Status.ToString(), reservation.Status.ToString(),
            "Reservation details updated");

        await db.SaveChangesAsync();
        return Ok(reservation);
    }

    [Authorize(Roles = $"{UserRoles.Host},{UserRoles.Waiter},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPatch("{id:guid}/check-in")]
    public async Task<IActionResult> CheckInReservation(
        Guid id,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] ReservationActionRequest? request = null)
    {
        var reservation = await db.Reservations
            .Include(r => r.Customer)
            .Include(r => r.RestaurantTable)
                .ThenInclude(t => t!.Orders)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (reservation is null)
            return NotFound(new { message = "Reservation not found." });

        if (reservation.Status is not (ReservationStatus.Pending or ReservationStatus.Confirmed))
            return Conflict(new { message = $"Only pending or confirmed reservations can be checked in (current: {reservation.Status})." });

        var table = reservation.RestaurantTable;
        if (table is null)
            return NotFound(new { message = "Assigned table not found." });

        if (table.Status == TableStatus.Inactive)
            return Conflict(new { message = $"Table {table.Code} is inactive and cannot be opened." });

        var activeOrder = table.Orders.FirstOrDefault(o => o.Status is OrderStatus.Open or OrderStatus.Billing);
        if (activeOrder is not null && activeOrder.ReservationId != reservation.Id)
            return Conflict(new { message = $"Table {table.Code} is currently occupied by another active order." });

        if (table.Status is TableStatus.Occupied or TableStatus.Billing && activeOrder is null)
            return Conflict(new { message = $"Table {table.Code} is already occupied." });

        var currentUserId = GetCurrentUserId();
        Order order;

        if (activeOrder is not null)
        {
            order = activeOrder;
        }
        else
        {
            order = new Order
            {
                OrderNumber = $"ORD-{DateTime.UtcNow:yyyyMMddHHmmss}-{Random.Shared.Next(100, 999)}",
                RestaurantTableId = table.Id,
                ReservationId = reservation.Id,
                OpenedByUserId = currentUserId ?? Guid.Empty,
                Status = OrderStatus.Open
            };
            db.Orders.Add(order);
            AddStatusHistory(nameof(Order), order.Id, "None", OrderStatus.Open.ToString(),
                $"Opened via reservation {reservation.Code} check-in");
        }

        if (table.Status != TableStatus.Occupied)
        {
            var oldTableStatus = table.Status;
            table.Status = TableStatus.Occupied;
            AddStatusHistory(nameof(RestaurantTable), table.Id, oldTableStatus.ToString(), TableStatus.Occupied.ToString(),
                $"Checked in reservation {reservation.Code}");
        }

        var oldStatus = reservation.Status;
        reservation.Status = ReservationStatus.CheckedIn;

        var reason = string.IsNullOrWhiteSpace(request?.Reason)
            ? $"Guest checked in; linked to order {order.OrderNumber}"
            : request.Reason.Trim();
        AddStatusHistory(nameof(Reservation), reservation.Id, oldStatus.ToString(), ReservationStatus.CheckedIn.ToString(), reason);

        await db.SaveChangesAsync();

        return Ok(new
        {
            reservation,
            orderId = order.Id,
            orderNumber = order.OrderNumber
        });
    }

    [Authorize(Roles = $"{UserRoles.Host},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPatch("{id:guid}/cancel")]
    public async Task<IActionResult> CancelReservation(
        Guid id,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] ReservationActionRequest? request = null)
    {
        return await TransitionReservationTerminalStatusAsync(
            id,
            ReservationStatus.Cancelled,
            request?.Reason ?? "Cancelled by staff");
    }

    [Authorize(Roles = $"{UserRoles.Host},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPatch("{id:guid}/no-show")]
    public async Task<IActionResult> MarkNoShow(
        Guid id,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] ReservationActionRequest? request = null)
    {
        return await TransitionReservationTerminalStatusAsync(
            id,
            ReservationStatus.NoShow,
            request?.Reason ?? "Marked as no-show");
    }

    private async Task<IActionResult> TransitionReservationTerminalStatusAsync(
        Guid id,
        ReservationStatus targetStatus,
        string reason)
    {
        var reservation = await db.Reservations
            .Include(r => r.Customer)
            .Include(r => r.RestaurantTable)
                .ThenInclude(t => t!.Reservations)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (reservation is null)
            return NotFound(new { message = "Reservation not found." });

        if (reservation.Status is not (ReservationStatus.Pending or ReservationStatus.Confirmed))
        {
            return Conflict(new
            {
                message = $"Cannot transition reservation from '{reservation.Status}' to '{targetStatus}'."
            });
        }

        var oldStatus = reservation.Status;
        reservation.Status = targetStatus;

        if (reservation.RestaurantTable is not null)
        {
            ReconcileReservedTableStatus(
                reservation.RestaurantTable,
                $"Reservation {reservation.Code} changed to {targetStatus}");
        }

        AddStatusHistory(
            nameof(Reservation),
            reservation.Id,
            oldStatus.ToString(),
            targetStatus.ToString(),
            string.IsNullOrWhiteSpace(reason) ? null : reason.Trim());

        await db.SaveChangesAsync();
        return Ok(reservation);
    }

    private async Task<Customer> ResolveOrCreateCustomerAsync(string fullName, string phone, string? email)
    {
        var trimmedPhone = phone.Trim();
        var trimmedName = fullName.Trim();
        var trimmedEmail = string.IsNullOrWhiteSpace(email) ? null : email.Trim();

        var existing = await db.Customers.FirstOrDefaultAsync(c => c.Phone == trimmedPhone);
        if (existing is not null)
        {
            existing.FullName = trimmedName;
            if (trimmedEmail is not null)
            {
                existing.Email = trimmedEmail;
            }
            return existing;
        }

        var customer = new Customer
        {
            FullName = trimmedName,
            Phone = trimmedPhone,
            Email = trimmedEmail
        };

        db.Customers.Add(customer);
        return customer;
    }

    private void ReconcileReservedTableStatus(RestaurantTable table, string reason)
    {
        var blockedForWalkIn = ReservationRuleValidator.IsBlockedForWalkIn(DateTime.UtcNow, table.Reservations);

        if (table.Status == TableStatus.Available && blockedForWalkIn)
        {
            table.Status = TableStatus.Reserved;
            AddStatusHistory(nameof(RestaurantTable), table.Id, TableStatus.Available.ToString(),
                TableStatus.Reserved.ToString(), reason);
        }
        else if (table.Status == TableStatus.Reserved && !blockedForWalkIn)
        {
            table.Status = TableStatus.Available;
            AddStatusHistory(nameof(RestaurantTable), table.Id, TableStatus.Reserved.ToString(),
                TableStatus.Available.ToString(), reason);
        }
    }

    private Guid? GetCurrentUserId() =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ? uid : null;

    private void AddStatusHistory(string entityType, Guid entityId, string oldStatus, string newStatus, string? reason)
    {
        db.StatusHistories.Add(new StatusHistory
        {
            EntityType = entityType,
            EntityId = entityId,
            OldStatus = oldStatus,
            NewStatus = newStatus,
            Reason = reason,
            ChangedByUserId = GetCurrentUserId()
        });
    }

    private static DateTime NormalizeUtc(DateTime value) =>
        value.Kind switch
        {
            DateTimeKind.Utc => value,
            DateTimeKind.Local => value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
        };
}
