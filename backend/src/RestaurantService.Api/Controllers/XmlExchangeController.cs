using System.Globalization;
using System.Text;
using System.Xml.Linq;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Data;
using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.Domain.Enums;
using RestaurantService.Api.DTOs;
using RestaurantService.Api.Services;

namespace RestaurantService.Api.Controllers;

[Authorize(Roles = $"{UserRoles.Cashier},{UserRoles.RestaurantManager},{UserRoles.Administrator}")]
[ApiController]
[Route("api/xml/bills")]
public class XmlExchangeController(AppDbContext db, XmlExchangeService xmlService) : ControllerBase
{
    [HttpGet("export")]
    public async Task<IActionResult> ExportPaidBills()
    {
        var bills = await db.Bills
            .Include(b => b.Order).ThenInclude(o => o!.RestaurantTable)
            .Include(b => b.Order).ThenInclude(o => o!.Lines).ThenInclude(l => l.Dish)
            .Include(b => b.Payments)
            .Where(b => b.Status == BillStatus.Paid)
            .OrderByDescending(b => b.PaidAt)
            .Take(50)
            .ToListAsync();

        var batchId = $"BATCH-{DateTime.UtcNow:yyyyMMdd}-001";
        var doc = new XDocument(
            new XDeclaration("1.0", "utf-8", null),
            new XElement("RestaurantBillBatch",
                new XAttribute("batchId", batchId),
                new XAttribute("exportedAt", DateTime.UtcNow.ToString("o")),
                new XElement("Bills",
                    bills.Select(b => new XElement("Bill",
                        new XElement("BillCode", b.BillCode),
                        new XElement("TableCode", b.Order?.RestaurantTable?.Code ?? "T-M01"),
                        new XElement("IssuedAt", (b.PaidAt ?? b.CreatedAt).ToString("o")),
                        new XElement("Lines",
                            (b.Order?.Lines ?? []).Where(l => l.Status != OrderLineStatus.Cancelled).Select(l =>
                                new XElement("Line",
                                    new XElement("DishCode", l.Dish?.Code ?? "DISH-001"),
                                    new XElement("Quantity", l.Quantity),
                                    new XElement("UnitPrice", l.UnitPrice.ToString("0.00", CultureInfo.InvariantCulture))
                                ))
                        ),
                        new XElement("SubTotal", b.SubTotal.ToString("0.00", CultureInfo.InvariantCulture)),
                        new XElement("DiscountAmount", b.DiscountAmount.ToString("0.00", CultureInfo.InvariantCulture)),
                        new XElement("ServiceCharge", b.ServiceCharge.ToString("0.00", CultureInfo.InvariantCulture)),
                        new XElement("TaxAmount", b.TaxAmount.ToString("0.00", CultureInfo.InvariantCulture)),
                        new XElement("GrandTotal", b.GrandTotal.ToString("0.00", CultureInfo.InvariantCulture)),
                        new XElement("PaymentMethod", b.Payments.FirstOrDefault()?.Method.ToString() ?? "Cash")
                    ))
                )
            )
        );

        var bytes = Encoding.UTF8.GetBytes(doc.ToString());
        return File(bytes, "application/xml", $"{batchId}.xml");
    }

    [HttpPost("import")]
    public async Task<ActionResult<XmlImportResultDto>> ImportBills(IFormFile? file)
    {
        if (file is null || file.Length == 0)
            return BadRequest(new XmlImportResultDto(false, 0,
                [new XmlValidationErrorItem(0, 0, "Error", "XML file is required.")]));

        await using var stream = file.OpenReadStream();
        var (doc, xsdErrors) = xmlService.ValidateAgainstXsd(stream);

        if (xsdErrors.Count > 0 || doc?.Root is null)
        {
            return BadRequest(new XmlImportResultDto(false, 0, xsdErrors));
        }

        // Atomic DB Transaction: All-or-nothing import (no partial updates)
        await using var tx = await db.Database.BeginTransactionAsync();
        var businessErrors = new List<XmlValidationErrorItem>();
        var importedCount = 0;

        foreach (var billEl in doc.Root.Element("Bills")!.Elements("Bill"))
        {
            var billCode = billEl.Element("BillCode")!.Value;
            var tableCode = billEl.Element("TableCode")!.Value;
            var issuedAt = DateTime.Parse(billEl.Element("IssuedAt")!.Value, null, DateTimeStyles.AdjustToUniversal);

            if (await db.Bills.AnyAsync(b => b.BillCode == billCode))
            {
                businessErrors.Add(new XmlValidationErrorItem(0, 0, "BusinessRule", $"Duplicate BillCode '{billCode}'."));
                break;
            }

            var table = await db.RestaurantTables.FirstOrDefaultAsync(t => t.Code == tableCode);
            if (table is null)
            {
                businessErrors.Add(new XmlValidationErrorItem(0, 0, "BusinessRule", $"Unknown TableCode '{tableCode}' in bill '{billCode}'."));
                break;
            }

            var order = new Order
            {
                OrderNumber = $"ORD-XML-{billCode}",
                RestaurantTableId = table.Id,
                Status = OrderStatus.Closed,
                OpenedAt = issuedAt,
                ClosedAt = issuedAt
            };
            db.Orders.Add(order);

            var orderLines = new List<OrderLine>();
            foreach (var lineEl in billEl.Element("Lines")!.Elements("Line"))
            {
                var dishCode = lineEl.Element("DishCode")!.Value;
                var qty = int.Parse(lineEl.Element("Quantity")!.Value, CultureInfo.InvariantCulture);
                var unitPrice = decimal.Parse(lineEl.Element("UnitPrice")!.Value, CultureInfo.InvariantCulture);

                var dish = await db.Dishes.FirstOrDefaultAsync(d => d.Code == dishCode);
                if (dish is null)
                {
                    businessErrors.Add(new XmlValidationErrorItem(0, 0, "BusinessRule",
                        $"Unknown DishCode '{dishCode}' in bill '{billCode}'."));
                    break;
                }

                var line = new OrderLine
                {
                    OrderId = order.Id,
                    DishId = dish.Id,
                    Quantity = qty,
                    UnitPrice = unitPrice,
                    Status = OrderLineStatus.Served
                };
                orderLines.Add(line);
                db.OrderLines.Add(line);
            }

            if (businessErrors.Count > 0) break;

            var xmlSubTotal = decimal.Parse(billEl.Element("SubTotal")!.Value, CultureInfo.InvariantCulture);
            var xmlDiscount = decimal.Parse(billEl.Element("DiscountAmount")!.Value, CultureInfo.InvariantCulture);
            var xmlServiceCharge = decimal.Parse(billEl.Element("ServiceCharge")!.Value, CultureInfo.InvariantCulture);
            var xmlTax = decimal.Parse(billEl.Element("TaxAmount")!.Value, CultureInfo.InvariantCulture);
            var xmlGrandTotal = decimal.Parse(billEl.Element("GrandTotal")!.Value, CultureInfo.InvariantCulture);
            var methodStr = billEl.Element("PaymentMethod")!.Value;

            var expectedSubTotal = Math.Round(orderLines.Sum(l => l.Quantity * l.UnitPrice), 2, MidpointRounding.AwayFromZero);
            var taxableBase = expectedSubTotal - xmlDiscount;
            var expectedServiceCharge = Math.Round(taxableBase * BillingCalculator.ServiceChargeRate, 2, MidpointRounding.AwayFromZero);
            var expectedTax = Math.Round((taxableBase + expectedServiceCharge) * BillingCalculator.VatRate, 2, MidpointRounding.AwayFromZero);
            var expectedGrandTotal = taxableBase + expectedServiceCharge + expectedTax;

            if (xmlSubTotal != expectedSubTotal ||
                xmlServiceCharge != expectedServiceCharge ||
                xmlTax != expectedTax ||
                xmlGrandTotal != expectedGrandTotal)
            {
                businessErrors.Add(new XmlValidationErrorItem(0, 0, "BusinessRule",
                    $"Total mismatch in bill '{billCode}': expected GrandTotal={expectedGrandTotal:0.00} (SubTotal={expectedSubTotal:0.00}, SC={expectedServiceCharge:0.00}, Tax={expectedTax:0.00}), got {xmlGrandTotal:0.00}."));
                break;
            }

            var bill = new Bill
            {
                BillCode = billCode,
                OrderId = order.Id,
                SubTotal = xmlSubTotal,
                DiscountAmount = xmlDiscount,
                ServiceCharge = xmlServiceCharge,
                TaxAmount = xmlTax,
                GrandTotal = xmlGrandTotal,
                Status = BillStatus.Paid,
                CreatedAt = issuedAt,
                PaidAt = issuedAt
            };
            db.Bills.Add(bill);

            db.Payments.Add(new Payment
            {
                BillId = bill.Id,
                Amount = xmlGrandTotal,
                Method = Enum.Parse<PaymentMethod>(methodStr),
                Status = PaymentStatus.Completed,
                ReferenceCode = "XML-BATCH-IMPORT",
                PaidAt = issuedAt
            });

            importedCount++;
        }

        if (businessErrors.Count > 0)
        {
            await tx.RollbackAsync();
            return BadRequest(new XmlImportResultDto(false, 0, businessErrors));
        }

        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return Ok(new XmlImportResultDto(true, importedCount, []));
    }
}
