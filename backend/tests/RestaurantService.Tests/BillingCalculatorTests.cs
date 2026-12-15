using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.Domain.Enums;
using RestaurantService.Api.Services;

namespace RestaurantService.Tests;

public class BillingCalculatorTests
{
    [Fact]
    public void Calculate_CanonicalBillXml0001_WithWelcome10Discount_Returns474579()
    {
        // Manual verification benchmark: BILL-XML-0001 from sample_valid_bills.xml
        // DISH-001: 2 x 65,000 = 130,000
        // DISH-003: 1 x 245,000 = 245,000
        // DISH-006: 2 x 45,000 = 90,000
        // SubTotal = 465,000.00 | WELCOME10 (10%) = 46,500.00 | TaxableBase = 418,500.00
        // ServiceCharge (5%) = 20,925.00 | TaxAmount (8% of 439,425.00) = 35,154.00
        // GrandTotal = 474,579.00
        var lines = new List<OrderLine>
        {
            new() { Quantity = 2, UnitPrice = 65_000.00m, Status = OrderLineStatus.Served },
            new() { Quantity = 1, UnitPrice = 245_000.00m, Status = OrderLineStatus.Served },
            new() { Quantity = 2, UnitPrice = 45_000.00m, Status = OrderLineStatus.Served }
        };

        var welcome10 = new Discount
        {
            Code = "WELCOME10",
            Type = DiscountType.Percentage,
            Value = 10m,
            MinOrderAmount = 200_000m,
            MaxDiscountAmount = 150_000m,
            IsActive = true
        };

        var result = BillingCalculator.Calculate(lines, welcome10);

        Assert.Equal(465_000.00m, result.SubTotal);
        Assert.Equal(46_500.00m, result.DiscountAmount);
        Assert.Equal(20_925.00m, result.ServiceCharge);
        Assert.Equal(35_154.00m, result.TaxAmount);
        Assert.Equal(474_579.00m, result.GrandTotal);
    }

    [Fact]
    public void Calculate_CanonicalBillXml0002_WithVip50kFixedDiscount_Returns816480()
    {
        // BILL-XML-0002 from sample_valid_bills.xml
        // DISH-004: 2 x 350,000 = 700,000 | DISH-008: 2 x 35,000 = 70,000 => SubTotal = 770,000.00
        // VIP50K = 50,000.00 => TaxableBase = 720,000.00 | SC = 36,000.00 | VAT = 60,480.00 | GrandTotal = 816,480.00
        var lines = new List<OrderLine>
        {
            new() { Quantity = 2, UnitPrice = 350_000.00m, Status = OrderLineStatus.Served },
            new() { Quantity = 2, UnitPrice = 35_000.00m, Status = OrderLineStatus.Served }
        };

        var vip50k = new Discount
        {
            Code = "VIP50K",
            Type = DiscountType.FixedAmount,
            Value = 50_000m,
            MinOrderAmount = 500_000m,
            IsActive = true
        };

        var result = BillingCalculator.Calculate(lines, vip50k);

        Assert.Equal(770_000.00m, result.SubTotal);
        Assert.Equal(50_000.00m, result.DiscountAmount);
        Assert.Equal(36_000.00m, result.ServiceCharge);
        Assert.Equal(60_480.00m, result.TaxAmount);
        Assert.Equal(816_480.00m, result.GrandTotal);
    }

    [Fact]
    public void Calculate_ExcludesCancelledOrderLines_IncludesDraftSentAndServed()
    {
        var lines = new List<OrderLine>
        {
            new() { Quantity = 1, UnitPrice = 100_000m, Status = OrderLineStatus.Draft },
            new() { Quantity = 2, UnitPrice = 50_000m, Status = OrderLineStatus.SentToKitchen },
            new() { Quantity = 1, UnitPrice = 100_000m, Status = OrderLineStatus.Served },
            new() { Quantity = 3, UnitPrice = 350_000m, Status = OrderLineStatus.Cancelled }
        };

        var result = BillingCalculator.Calculate(lines);

        Assert.Equal(300_000.00m, result.SubTotal);
        Assert.Equal(0.00m, result.DiscountAmount);
        Assert.Equal(15_000.00m, result.ServiceCharge);
        Assert.Equal(25_200.00m, result.TaxAmount);
        Assert.Equal(340_200.00m, result.GrandTotal);
    }

    [Fact]
    public void Calculate_PercentageDiscountExceedingCap_CapsAtMaxDiscountAmount()
    {
        // Large VIP order: SubTotal = 3,605,000.00; 10% = 360,500.00 > MaxDiscountAmount 150,000.00
        var lines = new List<OrderLine>
        {
            new() { Quantity = 1, UnitPrice = 3_605_000m, Status = OrderLineStatus.Served }
        };

        var cappedDiscount = new Discount
        {
            Code = "WELCOME10",
            Type = DiscountType.Percentage,
            Value = 10m,
            MinOrderAmount = 200_000m,
            MaxDiscountAmount = 150_000m,
            IsActive = true
        };

        var result = BillingCalculator.Calculate(lines, cappedDiscount);

        // TaxableBase = 3,455,000.00 | SC (5%) = 172,750.00 | VAT (8% of 3,627,750.00) = 290,220.00
        Assert.Equal(3_605_000.00m, result.SubTotal);
        Assert.Equal(150_000.00m, result.DiscountAmount);
        Assert.Equal(172_750.00m, result.ServiceCharge);
        Assert.Equal(290_220.00m, result.TaxAmount);
        Assert.Equal(3_917_970.00m, result.GrandTotal);
    }

    [Fact]
    public void Calculate_DiscountBelowMinOrderOrInactive_AppliesZeroDiscount()
    {
        var lines = new List<OrderLine>
        {
            new() { Quantity = 2, UnitPrice = 65_000m, Status = OrderLineStatus.Served } // 130,000 < 200,000
        };

        var belowMinDiscount = new Discount
        {
            Code = "WELCOME10",
            Type = DiscountType.Percentage,
            Value = 10m,
            MinOrderAmount = 200_000m,
            IsActive = true
        };

        var inactiveDiscount = new Discount
        {
            Code = "INACTIVE50",
            Type = DiscountType.FixedAmount,
            Value = 50_000m,
            MinOrderAmount = 0m,
            IsActive = false
        };

        var resultBelowMin = BillingCalculator.Calculate(lines, belowMinDiscount);
        var resultInactive = BillingCalculator.Calculate(lines, inactiveDiscount);

        Assert.Equal(0m, resultBelowMin.DiscountAmount);
        Assert.Equal(147_420.00m, resultBelowMin.GrandTotal);
        Assert.Equal(0m, resultInactive.DiscountAmount);
        Assert.Equal(147_420.00m, resultInactive.GrandTotal);
    }

    [Fact]
    public void Calculate_FixedDiscountExceedingSubTotal_CapsDiscountAtSubTotalWithoutNegativeTotals()
    {
        var lines = new List<OrderLine>
        {
            new() { Quantity = 1, UnitPrice = 45_000m, Status = OrderLineStatus.Served }
        };

        var hugeVoucher = new Discount
        {
            Code = "GIFT100K",
            Type = DiscountType.FixedAmount,
            Value = 100_000m,
            MinOrderAmount = 0m,
            IsActive = true
        };

        var result = BillingCalculator.Calculate(lines, hugeVoucher);

        Assert.Equal(45_000.00m, result.SubTotal);
        Assert.Equal(45_000.00m, result.DiscountAmount);
        Assert.Equal(0.00m, result.ServiceCharge);
        Assert.Equal(0.00m, result.TaxAmount);
        Assert.Equal(0.00m, result.GrandTotal);
    }

    [Fact]
    public void Calculate_MidpointDecimalValues_UsesAwayFromZeroRoundingToTwoDecimals()
    {
        // SubTotal = 1.10 => SC = 1.10 * 0.05 = 0.055 -> AwayFromZero => 0.06 (ToEven would give 0.06, let's test 0.30 * 0.05 = 0.015 -> AwayFromZero = 0.02 vs ToEven = 0.02, and 0.50 * 0.05 = 0.025 -> AwayFromZero = 0.03 vs ToEven = 0.02!)
        var lines = new List<OrderLine>
        {
            new() { Quantity = 1, UnitPrice = 0.50m, Status = OrderLineStatus.Served }
        };

        var result = BillingCalculator.Calculate(lines);

        // 0.50 * 0.05 = 0.025 => AwayFromZero rounds to 0.03 (banker's ToEven would round to 0.02)
        // (0.50 + 0.03) * 0.08 = 0.0424 => 0.04
        Assert.Equal(0.50m, result.SubTotal);
        Assert.Equal(0.03m, result.ServiceCharge);
        Assert.Equal(0.04m, result.TaxAmount);
        Assert.Equal(0.57m, result.GrandTotal);
    }
}
