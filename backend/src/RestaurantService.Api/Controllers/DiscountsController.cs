using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Data;
using RestaurantService.Api.Domain.Enums;
using RestaurantService.Api.DTOs;

namespace RestaurantService.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/discounts")]
public class DiscountsController(AppDbContext db) : ControllerBase
{
    [Authorize(Roles = $"{UserRoles.Cashier},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<DiscountDto>>> GetDiscounts(CancellationToken cancellationToken)
    {
        var discounts = await db.Discounts
            .AsNoTracking()
            .OrderBy(d => d.Code)
            .Select(d => new DiscountDto(
                d.Id,
                d.Code,
                d.Name,
                d.Type,
                d.Value,
                d.MinOrderAmount,
                d.MaxDiscountAmount,
                d.IsActive,
                d.ValidFrom,
                d.ValidTo))
            .ToListAsync(cancellationToken);

        return Ok(discounts);
    }
}
