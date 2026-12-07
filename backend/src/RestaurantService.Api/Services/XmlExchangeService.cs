using System.Xml;
using System.Xml.Linq;
using System.Xml.Schema;
using RestaurantService.Api.DTOs;

namespace RestaurantService.Api.Services;

public class XmlExchangeService(IWebHostEnvironment env)
{
    private string GetXsdPath() =>
        Path.Combine(env.ContentRootPath, "Schemas", "BillBatchExchange.xsd");

    public (XDocument? Document, List<XmlValidationErrorItem> Errors) ValidateAgainstXsd(Stream xmlStream)
    {
        var errors = new List<XmlValidationErrorItem>();
        var xsdPath = GetXsdPath();

        if (!File.Exists(xsdPath))
        {
            errors.Add(new XmlValidationErrorItem(0, 0, "Fatal", $"XSD schema not found at {xsdPath}"));
            return (null, errors);
        }

        var schemas = new XmlSchemaSet();
        schemas.Add(string.Empty, xsdPath);

        var settings = new XmlReaderSettings
        {
            ValidationType = ValidationType.Schema,
            Schemas = schemas,
            ValidationFlags = XmlSchemaValidationFlags.ReportValidationWarnings |
                              XmlSchemaValidationFlags.ProcessIdentityConstraints
        };

        settings.ValidationEventHandler += (_, args) =>
        {
            errors.Add(new XmlValidationErrorItem(
                args.Exception?.LineNumber ?? 0,
                args.Exception?.LinePosition ?? 0,
                args.Severity.ToString(),
                args.Message
            ));
        };

        try
        {
            using var reader = XmlReader.Create(xmlStream, settings);
            var doc = XDocument.Load(reader, LoadOptions.SetLineInfo);
            return (errors.Count == 0 ? doc : null, errors);
        }
        catch (XmlException ex)
        {
            errors.Add(new XmlValidationErrorItem(ex.LineNumber, ex.LinePosition, "XmlSyntaxError", ex.Message));
            return (null, errors);
        }
    }
}
