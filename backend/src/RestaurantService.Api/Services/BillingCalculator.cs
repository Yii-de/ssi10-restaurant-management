using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.Domain.Enums;

namespace RestaurantService.Api.Services;

public record BillCalculationResult(
    decimal SubTotal,
    decimal DiscountAmount,
    decimal ServiceCharge,
    decimal TaxAmount,
    decimal GrandTotal
);

public static class BillingCalculator
{
    public const decimal ServiceChargeRate = 0.05m; // 5%
    public const decimal VatRate = 0.08m;           // 8%

    /// <summary>
    /// Canonical SSI-10 formula:
    /// SubTotal = SUM(Active OrderLines: Quantity * UnitPrice)
    /// DiscountAmount = capped at SubTotal
    /// TaxableBase = SubTotal - DiscountAmount
    /// ServiceCharge = ROUND(TaxableBase * 5%, 2)
    /// TaxAmount = ROUND((TaxableBase + ServiceCharge) * 8%, 2)
    /// GrandTotal = TaxableBase + ServiceCharge + TaxAmount
    /// </summary>
    public static BillCalculationResult Calculate(IEnumerable<OrderLine> lines, Discount? discount = null)
    {
        var subTotal = lines
            .Where(l => l.Status != OrderLineStatus.Cancelled)
            .Sum(l => l.Quantity * l.UnitPrice);

        subTotal = Math.Round(subTotal, 2, MidpointRounding.AwayFromZero);

        decimal discountAmount = 0m;
        if (discount is { IsActive: true } && subTotal >= discount.MinOrderAmount)
        {
            discountAmount = discount.Type == DiscountType.Percentage
                ? Math.Round(subTotal * (discount.Value / 100m), 2, MidpointRounding.AwayFromZero)
                : discount.Value;

            if (discount.MaxDiscountAmount.HasValue && discountAmount > discount.MaxDiscountAmount.Value)
            {
                discountAmount = discount.MaxDiscountAmount.Value;
            }

            discountAmount = Math.Min(discountAmount, subTotal);
        }

        var taxableBase = subTotal - discountAmount;
        var serviceCharge = Math.Round(taxableBase * ServiceChargeRate, 2, MidpointRounding.AwayFromZero);
        var taxAmount = Math.Round((taxableBase + serviceCharge) * VatRate, 2, MidpointRounding.AwayFromZero);
        var grandTotal = taxableBase + serviceCharge + taxAmount;

        return new BillCalculationResult(subTotal, discountAmount, serviceCharge, taxAmount, grandTotal);
    }
}
