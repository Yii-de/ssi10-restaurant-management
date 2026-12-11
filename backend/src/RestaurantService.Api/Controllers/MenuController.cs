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
[Route("api/menu")]
public class MenuController(AppDbContext db, ILogger<MenuController> logger) : ControllerBase
{
    private const int MaxPageSize = 100;

    [HttpGet("categories")]
    public async Task<IActionResult> GetCategories()
    {
        var categories = await db.MenuCategories
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Code)
            .ToListAsync();
        return Ok(categories);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("categories")]
    public async Task<IActionResult> CreateCategory([FromBody] CreateMenuCategoryRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Code) || string.IsNullOrWhiteSpace(request.Name) || request.DisplayOrder < 0)
            return BadRequest(new { message = "Category code and name are required, and display order cannot be negative." });

        var code = request.Code.Trim();
        var name = request.Name.Trim();
        if (await db.MenuCategories.AnyAsync(c => c.Code == code))
            return Conflict(new { message = "A menu category with this code already exists." });

        var category = new MenuCategory
        {
            Code = code,
            Name = name,
            DisplayOrder = request.DisplayOrder
        };

        db.MenuCategories.Add(category);
        await db.SaveChangesAsync();
        return StatusCode(StatusCodes.Status201Created, category);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPut("categories/{categoryId:guid}")]
    public async Task<IActionResult> UpdateCategory(Guid categoryId, [FromBody] UpdateMenuCategoryRequest request)
    {
        var category = await db.MenuCategories.FindAsync(categoryId);
        if (category is null)
            return NotFound(new { message = "Menu category not found." });

        if (string.IsNullOrWhiteSpace(request.Code) || string.IsNullOrWhiteSpace(request.Name) || request.DisplayOrder < 0)
            return BadRequest(new { message = "Category code and name are required, and display order cannot be negative." });

        var code = request.Code.Trim();
        var name = request.Name.Trim();
        if (await db.MenuCategories.AnyAsync(c => c.Id != categoryId && c.Code == code))
            return Conflict(new { message = "A menu category with this code already exists." });

        category.Code = code;
        category.Name = name;
        category.DisplayOrder = request.DisplayOrder;
        category.IsActive = request.IsActive;
        await db.SaveChangesAsync();
        return Ok(category);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpDelete("categories/{categoryId:guid}")]
    public async Task<IActionResult> DeleteCategory(Guid categoryId)
    {
        var category = await db.MenuCategories.FindAsync(categoryId);
        if (category is null)
            return NotFound(new { message = "Menu category not found." });

        if (await db.Dishes.AnyAsync(d => d.MenuCategoryId == categoryId))
            return Conflict(new { message = "Delete or move the category's dishes before deleting this category." });

        db.MenuCategories.Remove(category);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("dishes")]
    public async Task<IActionResult> GetDishes(
        [FromQuery] Guid? categoryId,
        [FromQuery] string? search,
        [FromQuery] bool? availableOnly,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? sortBy = "code",
        [FromQuery] string? sortDir = "asc")
    {
        if (page < 1)
            return BadRequest(new { message = "Page must be greater than or equal to 1." });
        if (pageSize is < 1 or > MaxPageSize)
            return BadRequest(new { message = $"Page size must be between 1 and {MaxPageSize}." });

        sortBy = (sortBy ?? string.Empty).Trim().ToLowerInvariant();
        sortDir = (sortDir ?? string.Empty).Trim().ToLowerInvariant();
        if (sortBy is not ("name" or "code" or "price"))
            return BadRequest(new { message = "sortBy must be one of: name, code, price." });
        if (sortDir is not ("asc" or "desc"))
            return BadRequest(new { message = "sortDir must be either asc or desc." });

        IQueryable<Dish> query = db.Dishes.Include(d => d.MenuCategory);

        if (categoryId.HasValue)
            query = query.Where(d => d.MenuCategoryId == categoryId.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(d => d.Name.ToLower().Contains(term) || d.Code.ToLower().Contains(term));
        }

        if (availableOnly == true)
            query = query.Where(d => d.IsAvailable);

        var totalCount = await query.CountAsync();
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)pageSize);
        var skip = (long)(page - 1) * pageSize;
        if (skip > int.MaxValue)
            return Ok(new PagedResultDto<Dish>(Array.Empty<Dish>(), totalCount, page, pageSize, totalPages));

        IOrderedQueryable<Dish> orderedQuery = (sortBy, sortDir) switch
        {
            ("name", "asc") => query.OrderBy(d => d.Name),
            ("name", "desc") => query.OrderByDescending(d => d.Name),
            ("price", "asc") => query.OrderBy(d => d.CurrentPrice),
            ("price", "desc") => query.OrderByDescending(d => d.CurrentPrice),
            ("code", "desc") => query.OrderByDescending(d => d.Code),
            _ => query.OrderBy(d => d.Code)
        };

        var dishes = await orderedQuery
            .ThenBy(d => d.Code)
            .Skip((int)skip)
            .Take(pageSize)
            .ToListAsync();

        return Ok(new PagedResultDto<Dish>(dishes, totalCount, page, pageSize, totalPages));
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost("dishes")]
    public async Task<IActionResult> CreateDish([FromBody] CreateDishRequest request)
    {
        var validation = await ValidateDishRequest(request.MenuCategoryId, request.Code, request.Name, request.CurrentPrice);
        if (validation is not null)
            return validation;

        var now = DateTime.UtcNow;
        var dish = new Dish
        {
            MenuCategoryId = request.MenuCategoryId,
            Code = request.Code.Trim(),
            Name = request.Name.Trim(),
            Description = request.Description?.Trim(),
            CurrentPrice = request.CurrentPrice
        };
        dish.PriceHistory.Add(new DishPrice
        {
            DishId = dish.Id,
            Price = dish.CurrentPrice,
            EffectiveFrom = now
        });

        db.Dishes.Add(dish);
        await db.SaveChangesAsync();
        return StatusCode(StatusCodes.Status201Created, dish);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPut("dishes/{dishId:guid}")]
    public async Task<IActionResult> UpdateDish(Guid dishId, [FromBody] UpdateDishRequest request)
    {
        var dish = await db.Dishes
            .Include(d => d.PriceHistory)
            .FirstOrDefaultAsync(d => d.Id == dishId);
        if (dish is null)
            return NotFound(new { message = "Dish not found." });

        var validation = await ValidateDishRequest(request.MenuCategoryId, request.Code, request.Name, request.CurrentPrice, dishId);
        if (validation is not null)
            return validation;

        dish.MenuCategoryId = request.MenuCategoryId;
        dish.Code = request.Code.Trim();
        dish.Name = request.Name.Trim();
        dish.Description = request.Description?.Trim();

        if (dish.CurrentPrice != request.CurrentPrice)
        {
            var now = DateTime.UtcNow;
            foreach (var activePrice in dish.PriceHistory.Where(p => p.EffectiveTo is null))
                activePrice.EffectiveTo = now;

            db.DishPrices.Add(new DishPrice
            {
                DishId = dish.Id,
                Price = request.CurrentPrice,
                EffectiveFrom = now
            });
            dish.CurrentPrice = request.CurrentPrice;
        }

        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException exception)
        {
            logger.LogWarning(exception, "Concurrent update detected for dish {DishId}.", dishId);
            return Conflict(new { message = "The dish was changed by another request. Reload it and try again." });
        }

        return Ok(dish);
    }

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpDelete("dishes/{dishId:guid}")]
    public async Task<IActionResult> DeleteDish(Guid dishId)
    {
        var dish = await db.Dishes.FindAsync(dishId);
        if (dish is null)
            return NotFound(new { message = "Dish not found." });

        if (await db.OrderLines.AnyAsync(line => line.DishId == dishId))
            return Conflict(new { message = "This dish is referenced by order history and cannot be deleted." });

        db.Dishes.Remove(dish);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [Authorize(Roles = $"{UserRoles.KitchenStaff},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPatch("dishes/{dishId:guid}/availability")]
    public async Task<IActionResult> UpdateDishAvailability(Guid dishId, [FromBody] UpdateDishAvailabilityRequest request)
    {
        var dish = await db.Dishes.FindAsync(dishId);
        if (dish is null)
            return NotFound(new { message = "Dish not found." });

        dish.IsAvailable = request.IsAvailable;
        await db.SaveChangesAsync();
        return Ok(dish);
    }

    [HttpGet("dishes/{dishId:guid}/prices")]
    public async Task<IActionResult> GetDishPriceHistory(Guid dishId)
    {
        if (!await db.Dishes.AnyAsync(d => d.Id == dishId))
            return NotFound(new { message = "Dish not found." });

        var prices = await db.DishPrices
            .Where(price => price.DishId == dishId)
            .OrderByDescending(price => price.EffectiveFrom)
            .ThenByDescending(price => price.Id)
            .ToListAsync();
        return Ok(prices);
    }

    private async Task<IActionResult?> ValidateDishRequest(
        Guid categoryId,
        string code,
        string name,
        decimal price,
        Guid? excludedDishId = null)
    {
        if (categoryId == Guid.Empty || string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(name) || price < 0)
            return BadRequest(new { message = "A category, dish code, dish name, and a non-negative price are required." });

        if (!await db.MenuCategories.AnyAsync(category => category.Id == categoryId && category.IsActive))
            return BadRequest(new { message = "The selected menu category does not exist or is inactive." });

        var normalizedCode = code.Trim();
        if (await db.Dishes.AnyAsync(dish => dish.Code == normalizedCode && dish.Id != excludedDishId))
            return Conflict(new { message = "A dish with this code already exists." });

        return null;
    }
}
