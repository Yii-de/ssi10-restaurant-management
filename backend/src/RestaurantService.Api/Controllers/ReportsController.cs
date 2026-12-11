using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Xml.Linq;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Data;
using RestaurantService.Api.Domain.Entities;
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

        var paidLines = await GetPaidLinesQuery(start, end, areaId, categoryId)
            .ToListAsync();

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
        [FromQuery] DateTime? toDate,
        [FromQuery] Guid? areaId,
        [FromQuery] Guid? categoryId)
    {
        var start = fromDate?.ToUniversalTime() ?? DateTime.UtcNow.AddDays(-30);
        var end = toDate?.ToUniversalTime() ?? DateTime.UtcNow.AddDays(1);
        var query = GetPaidLinesQuery(start, end, areaId, categoryId);

        if (dishId.HasValue)
            query = query.Where(line => line.DishId == dishId.Value);

        var details = await query
            .OrderByDescending(line => line.Order!.Bill!.PaidAt)
            .Select(line => new ReportLineDto(
                line.Order!.Bill!.BillCode,
                line.Order.Bill.PaidAt!.Value,
                line.Order.RestaurantTable!.DiningArea!.Code,
                line.Order.RestaurantTable.Code,
                line.Dish!.MenuCategory!.Name,
                line.Dish.Code,
                line.Dish.Name,
                line.Quantity,
                line.UnitPrice,
                line.Quantity * line.UnitPrice))
            .ToListAsync();

        return Ok(details);
    }

    [HttpGet("export")]
    public async Task<IActionResult> ExportReport(
        [FromQuery] string format,
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        [FromQuery] Guid? areaId,
        [FromQuery] Guid? categoryId)
    {
        format = format.Trim().ToLowerInvariant();
        if (format is not ("csv" or "json" or "xml"))
            return BadRequest(new { message = "format must be one of: csv, json, xml." });

        var start = fromDate?.ToUniversalTime() ?? DateTime.UtcNow.AddDays(-30);
        var end = toDate?.ToUniversalTime() ?? DateTime.UtcNow.AddDays(1);
        if (start > end)
            return BadRequest(new { message = "fromDate must be earlier than or equal to toDate." });

        var reportLines = await GetPaidLinesQuery(start, end, areaId, categoryId)
            .OrderByDescending(line => line.Order!.Bill!.PaidAt)
            .Select(line => new ReportLineDto(
                line.Order!.Bill!.BillCode,
                line.Order.Bill.PaidAt!.Value,
                line.Order.RestaurantTable!.DiningArea!.Code,
                line.Order.RestaurantTable.Code,
                line.Dish!.MenuCategory!.Name,
                line.Dish.Code,
                line.Dish.Name,
                line.Quantity,
                line.UnitPrice,
                line.Quantity * line.UnitPrice))
            .ToListAsync();

        var (content, contentType, extension) = format switch
        {
            "csv" => (Encoding.UTF8.GetBytes(ToCsv(reportLines)), "text/csv; charset=utf-8", "csv"),
            "json" => (JsonSerializer.SerializeToUtf8Bytes(reportLines, new JsonSerializerOptions(JsonSerializerDefaults.Web)), "application/json; charset=utf-8", "json"),
            _ => (Encoding.UTF8.GetBytes(ToXml(reportLines)), "application/xml; charset=utf-8", "xml")
        };

        var fileName = $"restaurant-report-{DateTime.UtcNow:yyyyMMddHHmmss}.{extension}";
        return File(content, contentType, fileName);
    }

    private IQueryable<OrderLine> GetPaidLinesQuery(
        DateTime start,
        DateTime end,
        Guid? areaId,
        Guid? categoryId)
    {
        var query = db.OrderLines
            .AsNoTracking()
            .Include(line => line.Dish).ThenInclude(dish => dish!.MenuCategory)
            .Include(line => line.Order).ThenInclude(order => order!.RestaurantTable).ThenInclude(table => table!.DiningArea)
            .Include(line => line.Order).ThenInclude(order => order!.Bill)
            .Where(line => line.Status != OrderLineStatus.Cancelled &&
                           line.Order!.Bill != null &&
                           line.Order.Bill.Status == BillStatus.Paid &&
                           line.Order.Bill.PaidAt >= start &&
                           line.Order.Bill.PaidAt <= end);

        if (areaId.HasValue)
            query = query.Where(line => line.Order!.RestaurantTable!.DiningAreaId == areaId.Value);
        if (categoryId.HasValue)
            query = query.Where(line => line.Dish!.MenuCategoryId == categoryId.Value);

        return query;
    }

    private static string ToCsv(IEnumerable<ReportLineDto> lines)
    {
        static string Escape(string value) => $"\"{value.Replace("\"", "\"\"", StringComparison.Ordinal)}\"";

        var builder = new StringBuilder();
        builder.AppendLine("BillCode,PaidAt,AreaCode,TableCode,CategoryName,DishCode,DishName,Quantity,UnitPrice,LineTotal");
        foreach (var line in lines)
        {
            builder.AppendLine(string.Join(',',
                Escape(line.BillCode),
                Escape(line.PaidAt.ToString("O", CultureInfo.InvariantCulture)),
                Escape(line.AreaCode),
                Escape(line.TableCode),
                Escape(line.CategoryName),
                Escape(line.DishCode),
                Escape(line.DishName),
                line.Quantity.ToString(CultureInfo.InvariantCulture),
                line.UnitPrice.ToString(CultureInfo.InvariantCulture),
                line.LineTotal.ToString(CultureInfo.InvariantCulture)));
        }

        return builder.ToString();
    }

    private static string ToXml(IEnumerable<ReportLineDto> lines) => new XDocument(
        new XElement("Report",
            lines.Select(line => new XElement("BillLine",
                new XElement("BillCode", line.BillCode),
                new XElement("PaidAt", line.PaidAt.ToString("O", CultureInfo.InvariantCulture)),
                new XElement("AreaCode", line.AreaCode),
                new XElement("TableCode", line.TableCode),
                new XElement("CategoryName", line.CategoryName),
                new XElement("DishCode", line.DishCode),
                new XElement("DishName", line.DishName),
                new XElement("Quantity", line.Quantity),
                new XElement("UnitPrice", line.UnitPrice),
                new XElement("LineTotal", line.LineTotal)))))
        .ToString(SaveOptions.DisableFormatting);

    private sealed record ReportLineDto(
        string BillCode,
        DateTime PaidAt,
        string AreaCode,
        string TableCode,
        string CategoryName,
        string DishCode,
        string DishName,
        int Quantity,
        decimal UnitPrice,
        decimal LineTotal);
}
