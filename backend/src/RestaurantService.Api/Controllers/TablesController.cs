using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Data;
using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.Domain.Enums;
using RestaurantService.Api.DTOs;

namespace RestaurantService.Api.Controllers;

[Authorize]
[ApiController]
[Route("api")]
public class TablesController(AppDbContext db) : ControllerBase
{
    [HttpGet("areas")]
    public async Task<IActionResult> GetAreas([FromQuery] bool? includeInactive)
    {
        var query = db.DiningAreas
            .Include(a => a.Tables.OrderBy(t => t.Code))
            .AsQueryable();

        if (includeInactive == false)
        {
            query = query.Where(a => a.IsActive);
        }

        var areas = await query.OrderBy(a => a.Code).ToListAsync();
        return Ok(areas);
    }

    [HttpGet("areas/{id:guid}")]
    public async Task<IActionResult> GetAreaById(Guid id)
    {
        var area = await db.DiningAreas
            .Include(a => a.Tables.OrderBy(t => t.Code))
            .FirstOrDefaultAsync(a => a.Id == id);

        return area is null
            ? NotFound(new { message = "Dining area not found." })
            : Ok(area);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("areas")]
    public async Task<IActionResult> CreateArea([FromBody] SaveDiningAreaRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Code) || string.IsNullOrWhiteSpace(request.Name))
            return BadRequest(new { message = "Area code and name are required." });

        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        var duplicateExists = await db.DiningAreas
            .AnyAsync(a => a.Code.ToLower() == normalizedCode.ToLower());

        if (duplicateExists)
            return Conflict(new { message = $"Dining area code '{normalizedCode}' already exists." });

        var area = new DiningArea
        {
            Code = normalizedCode,
            Name = request.Name.Trim(),
            Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
            IsActive = request.IsActive
        };

        db.DiningAreas.Add(area);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetAreaById), new { id = area.Id }, area);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPut("areas/{id:guid}")]
    public async Task<IActionResult> UpdateArea(Guid id, [FromBody] SaveDiningAreaRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Code) || string.IsNullOrWhiteSpace(request.Name))
            return BadRequest(new { message = "Area code and name are required." });

        var area = await db.DiningAreas
            .Include(a => a.Tables)
            .FirstOrDefaultAsync(a => a.Id == id);

        if (area is null)
            return NotFound(new { message = "Dining area not found." });

        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        var duplicateExists = await db.DiningAreas
            .AnyAsync(a => a.Id != id && a.Code.ToLower() == normalizedCode.ToLower());

        if (duplicateExists)
            return Conflict(new { message = $"Dining area code '{normalizedCode}' already exists." });

        if (!request.IsActive && area.Tables.Any(t => t.Status is TableStatus.Occupied or TableStatus.Billing))
            return Conflict(new { message = "Cannot deactivate a dining area while one or more tables are occupied or billing." });

        area.Code = normalizedCode;
        area.Name = request.Name.Trim();
        area.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        area.IsActive = request.IsActive;

        await db.SaveChangesAsync();
        return Ok(area);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpDelete("areas/{id:guid}")]
    public async Task<IActionResult> DeleteArea(Guid id)
    {
        var area = await db.DiningAreas
            .Include(a => a.Tables)
            .FirstOrDefaultAsync(a => a.Id == id);

        if (area is null)
            return NotFound(new { message = "Dining area not found." });

        if (area.Tables.Count > 0)
            return Conflict(new { message = "Cannot delete a dining area that still contains tables. Move or remove its tables first." });

        db.DiningAreas.Remove(area);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("tables")]
    public async Task<IActionResult> GetTables(
        [FromQuery] Guid? areaId,
        [FromQuery] TableStatus? status,
        [FromQuery] string? search)
    {
        var query = db.RestaurantTables
            .Include(t => t.DiningArea)
            .AsQueryable();

        if (areaId.HasValue)
            query = query.Where(t => t.DiningAreaId == areaId.Value);

        if (status.HasValue)
            query = query.Where(t => t.Status == status.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(t =>
                t.Code.ToLower().Contains(term) ||
                (t.DiningArea != null && t.DiningArea.Name.ToLower().Contains(term)));
        }

        var tables = await query.OrderBy(t => t.Code).ToListAsync();
        return Ok(tables);
    }

    [HttpGet("tables/{id:guid}")]
    public async Task<IActionResult> GetTableById(Guid id)
    {
        var table = await db.RestaurantTables
            .Include(t => t.DiningArea)
            .FirstOrDefaultAsync(t => t.Id == id);

        return table is null
            ? NotFound(new { message = "Table not found." })
            : Ok(table);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("tables")]
    public async Task<IActionResult> CreateTable([FromBody] SaveRestaurantTableRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Code))
            return BadRequest(new { message = "Table code is required." });

        if (request.Capacity is < 1 or > 50)
            return BadRequest(new { message = "Table capacity must be between 1 and 50." });

        var area = await db.DiningAreas.FirstOrDefaultAsync(a => a.Id == request.DiningAreaId);
        if (area is null)
            return NotFound(new { message = "Dining area not found." });

        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        var duplicateExists = await db.RestaurantTables
            .AnyAsync(t => t.Code.ToLower() == normalizedCode.ToLower());

        if (duplicateExists)
            return Conflict(new { message = $"Table code '{normalizedCode}' already exists." });

        var table = new RestaurantTable
        {
            DiningAreaId = area.Id,
            Code = normalizedCode,
            Capacity = request.Capacity,
            Status = request.Status ?? TableStatus.Available
        };

        db.RestaurantTables.Add(table);
        await db.SaveChangesAsync();

        table.DiningArea = area;
        return CreatedAtAction(nameof(GetTableById), new { id = table.Id }, table);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPut("tables/{id:guid}")]
    public async Task<IActionResult> UpdateTable(Guid id, [FromBody] SaveRestaurantTableRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Code))
            return BadRequest(new { message = "Table code is required." });

        if (request.Capacity is < 1 or > 50)
            return BadRequest(new { message = "Table capacity must be between 1 and 50." });

        var table = await db.RestaurantTables
            .Include(t => t.Reservations)
            .Include(t => t.Orders)
            .FirstOrDefaultAsync(t => t.Id == id);

        if (table is null)
            return NotFound(new { message = "Table not found." });

        var area = await db.DiningAreas.FirstOrDefaultAsync(a => a.Id == request.DiningAreaId);
        if (area is null)
            return NotFound(new { message = "Dining area not found." });

        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        var duplicateExists = await db.RestaurantTables
            .AnyAsync(t => t.Id != id && t.Code.ToLower() == normalizedCode.ToLower());

        if (duplicateExists)
            return Conflict(new { message = $"Table code '{normalizedCode}' already exists." });

        var hasOversizedActiveReservation = table.Reservations.Any(r =>
            r.Status is ReservationStatus.Pending or ReservationStatus.Confirmed or ReservationStatus.CheckedIn &&
            r.PartySize > request.Capacity);

        if (hasOversizedActiveReservation)
            return Conflict(new { message = "Cannot reduce table capacity below an active reservation's party size." });

        if (request.Status.HasValue && request.Status.Value != table.Status)
        {
            var hasActiveOrder = table.Orders.Any(o => o.Status is OrderStatus.Open or OrderStatus.Billing);
            if (hasActiveOrder && request.Status.Value is TableStatus.Available or TableStatus.Inactive or TableStatus.Reserved)
                return Conflict(new { message = "Cannot change status while table has an open or billing order." });

            var oldStatus = table.Status;
            table.Status = request.Status.Value;
            AddStatusHistory(table.Id, oldStatus.ToString(), table.Status.ToString(), "Updated via table PUT");
        }

        table.DiningAreaId = area.Id;
        table.Code = normalizedCode;
        table.Capacity = request.Capacity;

        await db.SaveChangesAsync();

        table.DiningArea = area;
        return Ok(table);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPatch("tables/{id:guid}/status")]
    public async Task<IActionResult> UpdateTableStatus(Guid id, [FromBody] UpdateTableStatusRequest request)
    {
        var table = await db.RestaurantTables
            .Include(t => t.DiningArea)
            .Include(t => t.Orders)
            .FirstOrDefaultAsync(t => t.Id == id);

        if (table is null)
            return NotFound(new { message = "Table not found." });

        var hasActiveOrder = table.Orders.Any(o => o.Status is OrderStatus.Open or OrderStatus.Billing);
        if (hasActiveOrder && request.Status is TableStatus.Available or TableStatus.Inactive or TableStatus.Reserved)
            return Conflict(new { message = "Cannot release or deactivate table while it has an open or billing order." });

        var oldStatus = table.Status;
        if (oldStatus != request.Status)
        {
            table.Status = request.Status;
            AddStatusHistory(table.Id, oldStatus.ToString(), request.Status.ToString(), request.Reason);
            await db.SaveChangesAsync();
        }

        return Ok(table);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpDelete("tables/{id:guid}")]
    public async Task<IActionResult> DeleteTable(Guid id)
    {
        var table = await db.RestaurantTables
            .Include(t => t.Orders)
            .Include(t => t.Reservations)
            .FirstOrDefaultAsync(t => t.Id == id);

        if (table is null)
            return NotFound(new { message = "Table not found." });

        if (table.Orders.Count > 0 || table.Reservations.Count > 0)
            return Conflict(new { message = "Cannot delete a table with existing orders or reservations. Set its status to Inactive instead." });

        db.RestaurantTables.Remove(table);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private void AddStatusHistory(Guid entityId, string oldStatus, string newStatus, string? reason)
    {
        var userId = Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ? uid : (Guid?)null;
        db.StatusHistories.Add(new StatusHistory
        {
            EntityType = nameof(RestaurantTable),
            EntityId = entityId,
            OldStatus = oldStatus,
            NewStatus = newStatus,
            Reason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim(),
            ChangedByUserId = userId
        });
    }
}
