using RestaurantService.Api.Domain.Enums;

namespace RestaurantService.Api.DTOs;

public record LoginRequest(string Username, string Password);
public record AuthUserDto(Guid Id, string Username, string FullName, string Role);
public record LoginResponse(string Token, DateTime ExpiresAt, AuthUserDto User);

public record CreateReservationRequest(
    Guid RestaurantTableId,
    string CustomerName,
    string CustomerPhone,
    string? CustomerEmail,
    int PartySize,
    DateTime StartTime,
    int DurationMinutes = 120,
    string? Notes = null
);

public record OpenTableRequest(Guid RestaurantTableId, Guid? ReservationId = null);
public record AddOrderLineRequest(Guid DishId, int Quantity, string? Note = null);
public record UpdateKitchenStatusRequest(KitchenTicketStatus NewStatus, string? Reason = null);

public record ApplyDiscountRequest(string DiscountCode);
public record PayBillRequest(PaymentMethod Method, decimal Amount, string? ReferenceCode = null);
public record ReopenBillRequest(string Reason);

public record BillSummaryDto(
    Guid Id,
    string BillCode,
    Guid OrderId,
    string OrderNumber,
    Guid TableId,
    string TableCode,
    BillStatus Status,
    decimal SubTotal,
    decimal DiscountAmount,
    decimal ServiceCharge,
    decimal TaxAmount,
    decimal GrandTotal,
    DateTime CreatedAt,
    DateTime? PaidAt
);

public record BillListResponseDto(IReadOnlyList<BillSummaryDto> Items, int TotalCount, int Page, int PageSize);

public record XmlValidationErrorItem(int LineNumber, int LinePosition, string Severity, string Message);
public record XmlImportResultDto(bool IsValid, int ImportedBillsCount, List<XmlValidationErrorItem> Errors);

public record DashboardSummaryDto(
    decimal TotalNetRevenue,
    int ActiveTables,
    int TotalTables,
    int PaidOrdersCount,
    decimal AverageBill,
    double AveragePrepTimeMinutes,
    int TotalCancellations
);
