using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Data;
using RestaurantService.Api.Domain.Enums;

namespace RestaurantService.Api.Controllers;

[Authorize]
[ApiController]
[Route("api")]
public class TablesController(AppDbContext db) : ControllerBase
{
    [HttpGet("areas")]
    public async Task<IActionResult> GetAreas()
    {
        var areas = await db.DiningAreas
            .Include(a => a.Tables)
            .OrderBy(a => a.Code)
            .ToListAsync();
        return Ok(areas);
    }

    [HttpGet("tables")]
    public async Task<IActionResult> GetTables([FromQuery] Guid? areaId, [FromQuery] TableStatus? status)
    {
        var query = db.RestaurantTables
            .Include(t => t.DiningArea)
            .AsQueryable();

        if (areaId.HasValue) query = query.Where(t => t.DiningAreaId == areaId.Value);
        if (status.HasValue) query = query.Where(t => t.Status == status.Value);

        var tables = await query.OrderBy(t => t.Code).ToListAsync();
        return Ok(tables);
    }
}
