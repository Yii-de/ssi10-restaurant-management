using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Data;
using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.DTOs;

namespace RestaurantService.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/status-history")]
public class StatusHistoryController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetStatusHistory(
        [FromQuery] string? entityType,
        [FromQuery] Guid? entityId,
        [FromQuery] bool includeRelated = false,
        [FromQuery] int limit = 100)
    {
        limit = Math.Clamp(limit, 1, 500);

        var query = db.StatusHistories.AsNoTracking();

        if (includeRelated &&
            entityId.HasValue &&
            string.Equals(entityType?.Trim(), nameof(Order), StringComparison.OrdinalIgnoreCase))
        {
            var orderSnapshot = await db.Orders
                .AsNoTracking()
                .Where(o => o.Id == entityId.Value)
                .Select(o => new
                {
                    o.Id,
                    o.ReservationId,
                    BillId = o.Bill != null ? (Guid?)o.Bill.Id : null,
                    TicketIds = o.KitchenTickets.Select(t => t.Id).ToList()
                })
                .FirstOrDefaultAsync();

            if (orderSnapshot is null)
            {
                return NotFound(new { message = "Order not found." });
            }

            var relatedIds = new List<Guid> { orderSnapshot.Id };
            if (orderSnapshot.ReservationId.HasValue) relatedIds.Add(orderSnapshot.ReservationId.Value);
            if (orderSnapshot.BillId.HasValue) relatedIds.Add(orderSnapshot.BillId.Value);
            relatedIds.AddRange(orderSnapshot.TicketIds);

            query = query.Where(h => relatedIds.Contains(h.EntityId));
        }
        else
        {
            if (!string.IsNullOrWhiteSpace(entityType))
            {
                var normalizedType = entityType.Trim().ToLower();
                query = query.Where(h => h.EntityType.ToLower() == normalizedType);
            }

            if (entityId.HasValue)
            {
                query = query.Where(h => h.EntityId == entityId.Value);
            }
        }

        var items = await (
            from h in query
            join u in db.Users.AsNoTracking() on h.ChangedByUserId equals u.Id into usersGroup
            from u in usersGroup.DefaultIfEmpty()
            orderby h.ChangedAt descending, h.Id descending
            select new StatusHistoryDto(
                h.Id,
                h.EntityType,
                h.EntityId,
                h.OldStatus,
                h.NewStatus,
                h.Reason,
                h.ChangedByUserId,
                u != null ? u.Username : null,
                u != null ? u.FullName : null,
                u != null ? u.Role : null,
                h.ChangedAt
            )
        ).Take(limit).ToListAsync();

        return Ok(items);
    }
}
