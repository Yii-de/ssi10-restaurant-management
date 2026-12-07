using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Data;

namespace RestaurantService.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/menu")]
public class MenuController(AppDbContext db) : ControllerBase
{
    [HttpGet("categories")]
    public async Task<IActionResult> GetCategories()
    {
        var categories = await db.MenuCategories
            .OrderBy(c => c.DisplayOrder)
            .ToListAsync();
        return Ok(categories);
    }

    [HttpGet("dishes")]
    public async Task<IActionResult> GetDishes(
        [FromQuery] Guid? categoryId,
        [FromQuery] string? search,
        [FromQuery] bool? availableOnly)
    {
        var query = db.Dishes.Include(d => d.MenuCategory).AsQueryable();

        if (categoryId.HasValue)
            query = query.Where(d => d.MenuCategoryId == categoryId.Value);

        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(d => d.Name.ToLower().Contains(search.ToLower()) ||
                                     d.Code.ToLower().Contains(search.ToLower()));

        if (availableOnly == true)
            query = query.Where(d => d.IsAvailable);

        var dishes = await query.OrderBy(d => d.Code).ToListAsync();
        return Ok(dishes);
    }
}
