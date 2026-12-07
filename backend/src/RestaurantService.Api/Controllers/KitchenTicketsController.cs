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
[Route("api/kitchen-tickets")]
public class KitchenTicketsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetTickets([FromQuery] KitchenTicketStatus? status)
    {
        var query = db.KitchenTickets
            .Include(t => t.Order).ThenInclude(o => o!.RestaurantTable)
            .Include(t => t.Lines).ThenInclude(l => l.Dish)
            .AsQueryable();

        if (status.HasValue)
            query = query.Where(t => t.Status == status.Value);

        var tickets = await query.OrderBy(t => t.SentAt).ToListAsync();
        return Ok(tickets);
    }

    [Authorize(Roles = $"{UserRoles.KitchenStaff},{UserRoles.Waiter},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPatch("{id:guid}/status")]
    public async Task<IActionResult> UpdateStatus(Guid id, [FromBody] UpdateKitchenStatusRequest request)
    {
        var ticket = await db.KitchenTickets
            .Include(t => t.Lines)
            .FirstOrDefaultAsync(t => t.Id == id);

        if (ticket is null) return NotFound(new { message = "Kitchen ticket not found." });

        var oldStatus = ticket.Status;
        var isValidTransition = (oldStatus, request.NewStatus) switch
        {
            (KitchenTicketStatus.Queued, KitchenTicketStatus.Preparing) => true,
            (KitchenTicketStatus.Queued, KitchenTicketStatus.Cancelled) => true,
            (KitchenTicketStatus.Preparing, KitchenTicketStatus.Ready) => true,
            (KitchenTicketStatus.Preparing, KitchenTicketStatus.Cancelled) =>
                User.IsInRole(UserRoles.RestaurantManager) || User.IsInRole(UserRoles.Administrator),
            (KitchenTicketStatus.Ready, KitchenTicketStatus.Served) => true,
            _ => false
        };

        if (!isValidTransition)
        {
            return Conflict(new
            {
                message = $"Invalid or unauthorized transition from {oldStatus} to {request.NewStatus}."
            });
        }

        var now = DateTime.UtcNow;
        ticket.Status = request.NewStatus;

        if (request.NewStatus == KitchenTicketStatus.Preparing) ticket.PreparingAt = now;
        if (request.NewStatus == KitchenTicketStatus.Ready) ticket.ReadyAt = now;
        if (request.NewStatus == KitchenTicketStatus.Served)
        {
            ticket.ServedAt = now;
            foreach (var line in ticket.Lines) line.Status = OrderLineStatus.Served;
        }
        if (request.NewStatus == KitchenTicketStatus.Cancelled)
        {
            foreach (var line in ticket.Lines) line.Status = OrderLineStatus.Cancelled;
        }

        var userId = Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ? uid : (Guid?)null;
        db.StatusHistories.Add(new StatusHistory
        {
            EntityType = nameof(KitchenTicket),
            EntityId = ticket.Id,
            OldStatus = oldStatus.ToString(),
            NewStatus = request.NewStatus.ToString(),
            Reason = request.Reason,
            ChangedByUserId = userId,
            ChangedAt = now
        });

        await db.SaveChangesAsync();
        return Ok(ticket);
    }
}
