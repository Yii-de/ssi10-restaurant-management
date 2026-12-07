using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Data;
using RestaurantService.Api.Domain.Enums;
using RestaurantService.Api.DTOs;

namespace RestaurantService.Api.Controllers;

[Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator},{UserRoles.Cashier}")]
[ApiController]
[Route("api/reports")]
public class ReportsController(AppDbContext db) : ControllerBase
{
    [HttpGet("dashboard")]
    public async Task<IActionResult> GetDashboard(
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        [FromQuery] Guid? areaId,
        [FromQuery] Guid? categoryId)
    {
        var start = fromDate?.ToUniversalTime() ?? DateTime.UtcNow.AddDays(-30);
        var end = toDate?.ToUniversalTime() ?? DateTime.UtcNow.AddDays(1);

        var paidBillsQuery = db.Bills
            .Include(b => b.Order).ThenInclude(o => o!.RestaurantTable)
            .Where(b => b.Status == BillStatus.Paid && b.PaidAt >= start && b.PaidAt <= end);

        if (areaId.HasValue)
            paidBillsQuery = paidBillsQuery.Where(b => b.Order!.RestaurantTable!.DiningAreaId == areaId.Value);

        var paidBills = await paidBillsQuery.ToListAsync();
        var totalRevenue = paidBills.Sum(b => b.GrandTotal);
        var paidCount = paidBills.Count;
        var avgBill = paidCount > 0 ? Math.Round(totalRevenue / paidCount, 2) : 0m;

        var totalTables = await db.RestaurantTables.CountAsync();
        var activeTables = await db.RestaurantTables.CountAsync(t =>
            t.Status == TableStatus.Occupied || t.Status == TableStatus.Billing);

        var completedTickets = await db.KitchenTickets
            .Where(t => t.ReadyAt.HasValue && t.SentAt >= start && t.SentAt <= end)
            .ToListAsync();

        var avgPrepMinutes = completedTickets.Count > 0
            ? Math.Round(completedTickets.Average(t => (t.ReadyAt!.Value - t.SentAt).TotalMinutes), 1)
            : 0.0;

        var cancelledReservations = await db.Reservations.CountAsync(r =>
            (r.Status == ReservationStatus.Cancelled || r.Status == ReservationStatus.NoShow) &&
            r.StartTime >= start && r.StartTime <= end);

        var cancelledTickets = await db.KitchenTickets.CountAsync(t =>
            t.Status == KitchenTicketStatus.Cancelled && t.SentAt >= start && t.SentAt <= end);

        var summary = new DashboardSummaryDto(
            totalRevenue,
            activeTables,
            totalTables,
            paidCount,
            avgBill,
            avgPrepMinutes,
            cancelledReservations + cancelledTickets
        );

        var linesQuery = db.OrderLines
            .Include(l => l.Dish).ThenInclude(d => d!.MenuCategory)
            .Include(l => l.Order).ThenInclude(o => o!.Bill)
            .Where(l => l.Status != OrderLineStatus.Cancelled &&
                        l.Order!.Bill != null &&
                        l.Order.Bill.Status == BillStatus.Paid &&
                        l.Order.Bill.PaidAt >= start &&
                        l.Order.Bill.PaidAt <= end);

        if (categoryId.HasValue)
            linesQuery = linesQuery.Where(l => l.Dish!.MenuCategoryId == categoryId.Value);

        var paidLines = await linesQuery.ToListAsync();

        var categoryRevenue = paidLines
            .GroupBy(l => new { l.Dish!.MenuCategoryId, CategoryName = l.Dish.MenuCategory!.Name })
            .Select(g => new
            {
                g.Key.MenuCategoryId,
                g.Key.CategoryName,
                QuantitySold = g.Sum(x => x.Quantity),
                GrossItemRevenue = g.Sum(x => x.Quantity * x.UnitPrice)
            })
            .OrderByDescending(x => x.GrossItemRevenue)
            .ToList();

        var dishSummary = paidLines
            .GroupBy(l => new
            {
                l.DishId,
                DishCode = l.Dish!.Code,
                DishName = l.Dish.Name,
                CategoryName = l.Dish.MenuCategory!.Name
            })
            .Select(g => new
            {
                g.Key.DishId,
                g.Key.DishCode,
                g.Key.DishName,
                g.Key.CategoryName,
                QuantitySold = g.Sum(x => x.Quantity),
                GrossRevenue = g.Sum(x => x.Quantity * x.UnitPrice)
            })
            .OrderByDescending(x => x.GrossRevenue)
            .ToList();

        var peakHours = paidBills
            .GroupBy(b => (b.PaidAt ?? b.CreatedAt).Hour)
            .Select(g => new
            {
                Hour = $"{g.Key:00}:00",
                OrderCount = g.Count(),
                Revenue = g.Sum(x => x.GrandTotal)
            })
            .OrderBy(x => x.Hour)
            .ToList();

        return Ok(new
        {
            kpis = summary,
            categoryRevenue,
            peakHours,
            dishSummary
        });
    }

    [HttpGet("drilldown")]
    public async Task<IActionResult> GetDrilldown(
        [FromQuery] Guid? dishId,
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate)
    {
        var start = fromDate?.ToUniversalTime() ?? DateTime.UtcNow.AddDays(-30);
        var end = toDate?.ToUniversalTime() ?? DateTime.UtcNow.AddDays(1);

        var query = db.OrderLines
            .Include(l => l.Dish)
            .Include(l => l.Order).ThenInclude(o => o!.RestaurantTable)
            .Include(l => l.Order).ThenInclude(o => o!.Bill)
            .Where(l => l.Status != OrderLineStatus.Cancelled &&
                        l.Order!.Bill != null &&
                        l.Order.Bill.Status == BillStatus.Paid &&
                        l.Order.Bill.PaidAt >= start &&
                        l.Order.Bill.PaidAt <= end);

        if (dishId.HasValue)
            query = query.Where(l => l.DishId == dishId.Value);

        var details = await query
            .OrderByDescending(l => l.Order!.Bill!.PaidAt)
            .Select(l => new
            {
                BillCode = l.Order!.Bill!.BillCode,
                PaidAt = l.Order.Bill.PaidAt,
                TableCode = l.Order.RestaurantTable!.Code,
                DishCode = l.Dish!.Code,
                DishName = l.Dish.Name,
                l.Quantity,
                l.UnitPrice,
                LineTotal = l.Quantity * l.UnitPrice
            })
            .ToListAsync();

        return Ok(details);
    }
}
