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
[Route("api/reservations")]
public class ReservationsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetReservations([FromQuery] DateTime? date)
    {
        var query = db.Reservations
            .Include(r => r.RestaurantTable)
            .Include(r => r.Customer)
            .AsQueryable();

        if (date.HasValue)
        {
            var start = date.Value.Date;
            var end = start.AddDays(1);
            query = query.Where(r => r.StartTime >= start && r.StartTime < end);
        }

        var list = await query.OrderBy(r => r.StartTime).ToListAsync();
        return Ok(list);
    }

    [Authorize(Roles = $"{UserRoles.Host},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost]
    public async Task<IActionResult> CreateReservation([FromBody] CreateReservationRequest request)
    {
        if (request.DurationMinutes is < 30 or > 300)
            return BadRequest(new { message = "Duration must be between 30 and 300 minutes." });

        var table = await db.RestaurantTables
            .Include(t => t.Reservations)
            .FirstOrDefaultAsync(t => t.Id == request.RestaurantTableId);

        if (table is null)
            return NotFound(new { message = "Table not found." });

        if (request.PartySize <= 0 || request.PartySize > table.Capacity)
            return BadRequest(new { message = $"Party size must be between 1 and {table.Capacity} for table {table.Code}." });

        var endTime = request.StartTime.AddMinutes(request.DurationMinutes);
        if (ReservationRuleValidator.HasReservationConflict(request.StartTime, endTime, table.Reservations))
        {
            return Conflict(new { message = "Reservation time slot conflicts with an existing reservation on this table." });
        }

        var customer = await db.Customers.FirstOrDefaultAsync(c => c.Phone == request.CustomerPhone)
                       ?? new Customer
                       {
                           FullName = request.CustomerName,
                           Phone = request.CustomerPhone,
                           Email = request.CustomerEmail
                       };

        if (customer.Id == Guid.Empty || !await db.Customers.AnyAsync(c => c.Id == customer.Id))
        {
            db.Customers.Add(customer);
        }

        var reservation = new Reservation
        {
            Code = $"RES-{DateTime.UtcNow:yyyyMMddHHmmss}",
            RestaurantTableId = table.Id,
            CustomerId = customer.Id,
            PartySize = request.PartySize,
            StartTime = request.StartTime,
            EndTime = endTime,
            Status = ReservationStatus.Confirmed,
            Notes = request.Notes
        };

        db.Reservations.Add(reservation);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(GetReservations), new { id = reservation.Id }, reservation);
    }
}
