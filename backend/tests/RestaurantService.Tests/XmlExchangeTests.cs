using System.Text;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using RestaurantService.Api.Controllers;
using RestaurantService.Api.Data;
using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.DTOs;
using RestaurantService.Api.Services;

namespace RestaurantService.Tests;

public class XmlExchangeTests
{
    private static string FindRepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            if (Directory.Exists(Path.Combine(dir.FullName, "xml-samples")) &&
                File.Exists(Path.Combine(dir.FullName, "backend", "RestaurantService.sln")))
            {
                return dir.FullName;
            }
            dir = dir.Parent;
        }

        throw new DirectoryNotFoundException("Could not locate repository root containing xml-samples/ and backend/RestaurantService.sln.");
    }

    private static string ApiContentRoot =>
        Path.Combine(FindRepoRoot(), "backend", "src", "RestaurantService.Api");

    private static string SamplePath(string fileName) =>
        Path.Combine(FindRepoRoot(), "xml-samples", fileName);

    private static XmlExchangeService CreateXmlService(string? contentRootOverride = null) =>
        new(new FakeWebHostEnvironment(contentRootOverride ?? ApiContentRoot));

    private static async Task<(AppDbContext Db, SqliteConnection Connection)> CreateSeededSqliteDbAsync()
    {
        var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(connection)
            .Options;

        var db = new AppDbContext(options);
        await db.Database.EnsureCreatedAsync();

        var mainHall = new DiningArea { Code = "AREA-MAIN", Name = "Main Hall" };
        var garden = new DiningArea { Code = "AREA-GARDEN", Name = "Garden Terrace" };
        db.DiningAreas.AddRange(mainHall, garden);

        db.RestaurantTables.AddRange(
            new RestaurantTable { Code = "T-M01", DiningAreaId = mainHall.Id, Capacity = 2 },
            new RestaurantTable { Code = "T-M02", DiningAreaId = mainHall.Id, Capacity = 4 },
            new RestaurantTable { Code = "T-M03", DiningAreaId = mainHall.Id, Capacity = 4 },
            new RestaurantTable { Code = "T-G01", DiningAreaId = garden.Id, Capacity = 4 }
        );

        var starters = new MenuCategory { Code = "CAT-01", Name = "Starters", DisplayOrder = 1 };
        var mains = new MenuCategory { Code = "CAT-02", Name = "Mains", DisplayOrder = 2 };
        var drinks = new MenuCategory { Code = "CAT-03", Name = "Beverages", DisplayOrder = 3 };
        var desserts = new MenuCategory { Code = "CAT-04", Name = "Desserts", DisplayOrder = 4 };
        db.MenuCategories.AddRange(starters, mains, drinks, desserts);

        db.Dishes.AddRange(
            new Dish { Code = "DISH-001", MenuCategoryId = starters.Id, Name = "Crispy Spring Rolls", CurrentPrice = 65_000m },
            new Dish { Code = "DISH-003", MenuCategoryId = mains.Id, Name = "Pan-Seared Salmon", CurrentPrice = 245_000m },
            new Dish { Code = "DISH-004", MenuCategoryId = mains.Id, Name = "Ribeye Steak 250g", CurrentPrice = 350_000m },
            new Dish { Code = "DISH-005", MenuCategoryId = mains.Id, Name = "Seafood Fried Rice", CurrentPrice = 135_000m },
            new Dish { Code = "DISH-006", MenuCategoryId = drinks.Id, Name = "Peach Lemongrass Tea", CurrentPrice = 45_000m },
            new Dish { Code = "DISH-008", MenuCategoryId = desserts.Id, Name = "Caramel Flan", CurrentPrice = 35_000m }
        );

        await db.SaveChangesAsync();
        return (db, connection);
    }

    private static IFormFile CreateFormFileFromPath(string path)
    {
        var bytes = File.ReadAllBytes(path);
        var stream = new MemoryStream(bytes);
        return new FormFile(stream, 0, bytes.Length, "file", Path.GetFileName(path))
        {
            Headers = new HeaderDictionary(),
            ContentType = "application/xml"
        };
    }

    [Fact]
    public void XsdSchemas_XmlSamplesAndBackendSchemas_AreIdentical()
    {
        var sampleXsd = File.ReadAllText(SamplePath("BillBatchExchange.xsd")).Replace("\r\n", "\n");
        var backendXsd = File.ReadAllText(Path.Combine(ApiContentRoot, "Schemas", "BillBatchExchange.xsd")).Replace("\r\n", "\n");

        Assert.Equal(sampleXsd, backendXsd);
    }

    [Fact]
    public void ValidateAgainstXsd_Sample1_ValidBillsXml_PassesWithZeroErrors()
    {
        var service = CreateXmlService();
        using var stream = File.OpenRead(SamplePath("sample_valid_bills.xml"));

        var (doc, errors) = service.ValidateAgainstXsd(stream);

        Assert.NotNull(doc);
        Assert.Empty(errors);
        Assert.Equal(2, doc!.Root!.Element("Bills")!.Elements("Bill").Count());
    }

    [Fact]
    public void ValidateAgainstXsd_Sample2_InvalidSchemaXml_ReturnsDetailedXsdErrors()
    {
        var service = CreateXmlService();
        using var stream = File.OpenRead(SamplePath("sample_invalid_schema.xml"));

        var (doc, errors) = service.ValidateAgainstXsd(stream);

        Assert.Null(doc);
        Assert.True(errors.Count >= 3, $"Expected >= 3 XSD violations (batchId, negative Quantity, Crypto PaymentMethod), got {errors.Count}.");
        Assert.Contains(errors, e => e.Message.Contains("batchId", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(errors, e => e.Message.Contains("Quantity", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(errors, e => e.Message.Contains("PaymentMethod", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void ValidateAgainstXsd_Sample3_InvalidBusinessRollbackXml_PassesXsdSyntaxLayer()
    {
        // sample_invalid_business_rollback.xml is structurally valid per XSD, failing only on business total verification
        var service = CreateXmlService();
        using var stream = File.OpenRead(SamplePath("sample_invalid_business_rollback.xml"));

        var (doc, errors) = service.ValidateAgainstXsd(stream);

        Assert.NotNull(doc);
        Assert.Empty(errors);
    }

    [Fact]
    public void ValidateAgainstXsd_MalformedXmlAndMissingXsd_ReportAppropriateErrors()
    {
        var service = CreateXmlService();
        using var malformedStream = new MemoryStream(Encoding.UTF8.GetBytes("<RestaurantBillBatch><Bills></RestaurantBillBatch>"));

        var (malformedDoc, malformedErrors) = service.ValidateAgainstXsd(malformedStream);
        Assert.Null(malformedDoc);
        Assert.Contains(malformedErrors, e => e.Severity == "XmlSyntaxError" && e.LineNumber > 0);

        var missingSchemaService = CreateXmlService(Path.Combine(Path.GetTempPath(), $"missing-xsd-{Guid.NewGuid():N}"));
        using var validStream = File.OpenRead(SamplePath("sample_valid_bills.xml"));
        var (missingDoc, missingErrors) = missingSchemaService.ValidateAgainstXsd(validStream);
        Assert.Null(missingDoc);
        Assert.Contains(missingErrors, e => e.Severity == "Fatal");
    }

    [Fact]
    public async Task ImportBills_Sample1_ValidBillsXml_CommitsTwoBillsAndExportsValidXsdXml()
    {
        var (db, conn) = await CreateSeededSqliteDbAsync();
        await using var _ = conn;
        await using var __ = db;

        var xmlService = CreateXmlService();
        var controller = new XmlExchangeController(db, xmlService);

        var importAction = await controller.ImportBills(CreateFormFileFromPath(SamplePath("sample_valid_bills.xml")));
        var okResult = Assert.IsType<OkObjectResult>(importAction.Result);
        var dto = Assert.IsType<XmlImportResultDto>(okResult.Value);

        Assert.True(dto.IsValid);
        Assert.Equal(2, dto.ImportedBillsCount);
        Assert.Empty(dto.Errors);

        var bill1 = await db.Bills.SingleAsync(b => b.BillCode == "BILL-XML-0001");
        var bill2 = await db.Bills.SingleAsync(b => b.BillCode == "BILL-XML-0002");
        Assert.Equal(474_579.00m, bill1.GrandTotal);
        Assert.Equal(816_480.00m, bill2.GrandTotal);
        Assert.Equal(2, await db.Payments.CountAsync());

        // Verify exported XML also conforms strictly to BillBatchExchange.xsd
        var exportAction = await controller.ExportPaidBills();
        var fileResult = Assert.IsType<FileContentResult>(exportAction);
        using var exportedStream = new MemoryStream(fileResult.FileContents);
        var (exportedDoc, exportXsdErrors) = xmlService.ValidateAgainstXsd(exportedStream);

        Assert.NotNull(exportedDoc);
        Assert.Empty(exportXsdErrors);
    }

    [Fact]
    public async Task ImportBills_Sample2_InvalidSchemaXml_RejectsBeforeDbWithZeroWrites()
    {
        var (db, conn) = await CreateSeededSqliteDbAsync();
        await using var _ = conn;
        await using var __ = db;

        var controller = new XmlExchangeController(db, CreateXmlService());

        var action = await controller.ImportBills(CreateFormFileFromPath(SamplePath("sample_invalid_schema.xml")));
        var badRequest = Assert.IsType<BadRequestObjectResult>(action.Result);
        var dto = Assert.IsType<XmlImportResultDto>(badRequest.Value);

        Assert.False(dto.IsValid);
        Assert.Equal(0, dto.ImportedBillsCount);
        Assert.NotEmpty(dto.Errors);
        Assert.Equal(0, await db.Bills.CountAsync());
        Assert.Equal(0, await db.Orders.CountAsync());
    }

    [Fact]
    public async Task ImportBills_Sample3_InvalidBusinessRollbackXml_RollsBackEntireBatchWithZeroPartialWrites()
    {
        // Bill #1 (BILL-RBK-9001) is completely valid; Bill #2 (BILL-RBK-9002) has tampered GrandTotal 999999.00.
        // Atomic transaction invariant: 0 bills, 0 orders, 0 order lines, and 0 payments persisted.
        var (db, conn) = await CreateSeededSqliteDbAsync();
        await using var _ = conn;
        await using var __ = db;

        var controller = new XmlExchangeController(db, CreateXmlService());

        var action = await controller.ImportBills(CreateFormFileFromPath(SamplePath("sample_invalid_business_rollback.xml")));
        var badRequest = Assert.IsType<BadRequestObjectResult>(action.Result);
        var dto = Assert.IsType<XmlImportResultDto>(badRequest.Value);

        Assert.False(dto.IsValid);
        Assert.Equal(0, dto.ImportedBillsCount);
        var error = Assert.Single(dto.Errors);
        Assert.Equal("BusinessRule", error.Severity);
        Assert.Contains("BILL-RBK-9002", error.Message);

        Assert.Equal(0, await db.Bills.CountAsync());
        Assert.Equal(0, await db.Orders.CountAsync());
        Assert.Equal(0, await db.OrderLines.CountAsync());
        Assert.Equal(0, await db.Payments.CountAsync());
    }

    private sealed class FakeWebHostEnvironment(string contentRootPath) : IWebHostEnvironment
    {
        public string WebRootPath { get; set; } = contentRootPath;
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
        public string ApplicationName { get; set; } = "RestaurantService.Api.Tests";
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public string ContentRootPath { get; set; } = contentRootPath;
        public string EnvironmentName { get; set; } = "Development";
    }
}
