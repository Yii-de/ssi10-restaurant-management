using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using RestaurantService.Api.Data;
using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.Domain.Enums;
using RestaurantService.Api.DTOs;

namespace RestaurantService.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/discounts")]
public class DiscountsController(AppDbContext db) : ControllerBase
{
    private const decimal MaxStoredAmount = 9_999_999_999_999_999.99m;
    private const string DuplicateCodeMessage = "A discount with this code already exists.";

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

    [Authorize(Roles = $"{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
    [HttpPost]
    [EndpointDescription("Creates a discount. Codes are trimmed and stored in uppercase. Validity timestamps are stored in UTC.")]
    [ProducesResponseType<DiscountDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<DiscountDto>> CreateDiscount(
        [FromBody] CreateDiscountRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Code) || request.Code.Contains('\0'))
            return BadRequest(new { message = "code is required and cannot contain a null character." });

        if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Contains('\0'))
            return BadRequest(new { message = "name is required and cannot contain a null character." });

        if (!Enum.TryParse<DiscountType>(request.Type, ignoreCase: true, out var type) ||
            !string.Equals(request.Type, Enum.GetName(type), StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { message = "type must be Percentage or FixedAmount." });

        if (request.Value <= 0 || !FitsStoredAmount(request.Value) ||
            (type == DiscountType.Percentage && request.Value > 100))
            return BadRequest(new { message = "value must be positive, fit decimal(18,2), and be at most 100 for Percentage." });

        if (!FitsStoredAmount(request.MinOrderAmount))
            return BadRequest(new { message = "minOrderAmount must be non-negative and fit decimal(18,2)." });

        if (request.MaxDiscountAmount is { } maximum && (maximum <= 0 || !FitsStoredAmount(maximum)))
            return BadRequest(new { message = "maxDiscountAmount must be positive and fit decimal(18,2) when specified." });

        if (request.ValidFrom is not { } from || request.ValidTo is not { } to)
            return BadRequest(new { message = "validFrom and validTo are required." });

        var validFrom = ToStoredUtc(from);
        var validTo = ToStoredUtc(to);
        if (validFrom >= validTo)
            return BadRequest(new { message = "validFrom must be before validTo at microsecond precision." });

        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.Discounts.AnyAsync(d => d.Code.ToUpper() == code, cancellationToken))
            return Conflict(new { message = DuplicateCodeMessage });

        var discount = new Discount
        {
            Code = code,
            Name = request.Name.Trim(),
            Type = type,
            Value = request.Value,
            MinOrderAmount = request.MinOrderAmount,
            MaxDiscountAmount = request.MaxDiscountAmount,
            IsActive = request.IsActive,
            ValidFrom = validFrom,
            ValidTo = validTo
        };

        db.Discounts.Add(discount);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            {
                SqlState: PostgresErrorCodes.UniqueViolation,
                ConstraintName: "IX_Discounts_Code"
            })
        {
            return Conflict(new { message = DuplicateCodeMessage });
        }

        return StatusCode(StatusCodes.Status201Created, new DiscountDto(
            discount.Id,
            discount.Code,
            discount.Name,
            discount.Type,
            discount.Value,
            discount.MinOrderAmount,
            discount.MaxDiscountAmount,
            discount.IsActive,
            discount.ValidFrom,
            discount.ValidTo));
    }

    private static bool FitsStoredAmount(decimal value) =>
        value >= 0 && value <= MaxStoredAmount && decimal.Round(value, 2) == value;

    private static DateTime ToStoredUtc(DateTime value)
    {
        var utc = value.Kind == DateTimeKind.Unspecified
            ? DateTime.SpecifyKind(value, DateTimeKind.Utc)
            : value.ToUniversalTime();

        // PostgreSQL timestamps store microseconds, so validate the bounds at that precision.
        return utc.AddTicks(-(utc.Ticks % TimeSpan.TicksPerMicrosecond));
    }
}
