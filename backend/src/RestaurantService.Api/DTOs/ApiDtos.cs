using RestaurantService.Api.Domain.Enums;

namespace RestaurantService.Api.DTOs;

public record LoginRequest(string Username, string Password);
public record AuthUserDto(Guid Id, string Username, string FullName, string Role);
public record LoginResponse(string Token, DateTime ExpiresAt, AuthUserDto User);

public record PagedResultDto<T>(
    IReadOnlyList<T> Items,
    int TotalCount,
    int Page,
    int PageSize,
    int TotalPages
);

public record SaveDiningAreaRequest(
    string Code,
    string Name,
    string? Description = null,
    bool IsActive = true
);

public record SaveRestaurantTableRequest(
    Guid DiningAreaId,
    string Code,
    int Capacity,
    TableStatus? Status = null
);

public record UpdateTableStatusRequest(
    TableStatus Status,
    string? Reason = null
);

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

public record UpdateReservationRequest(
    Guid RestaurantTableId,
    string CustomerName,
    string CustomerPhone,
    string? CustomerEmail,
    int PartySize,
    DateTime StartTime,
    int DurationMinutes = 120,
    string? Notes = null
);

public record ReservationActionRequest(string? Reason = null);

public record OpenTableRequest(Guid RestaurantTableId, Guid? ReservationId = null);
public record AddOrderLineRequest(Guid DishId, int Quantity, string? Note = null);
public record UpdateOrderLineRequest(int? Quantity = null, string? Note = null);
public record UpdateKitchenStatusRequest(KitchenTicketStatus NewStatus, string? Reason = null);

public record StatusHistoryDto(
    Guid Id,
    string EntityType,
    Guid EntityId,
    string OldStatus,
    string NewStatus,
    string? Reason,
    Guid? ChangedByUserId,
    string? ChangedByUsername,
    string? ChangedByFullName,
    string? ChangedByRole,
    DateTime ChangedAt
);

public record CreateMenuCategoryRequest(string Code, string Name, int DisplayOrder = 0);
public record UpdateMenuCategoryRequest(string Code, string Name, int DisplayOrder, bool IsActive);
public record CreateDishRequest(Guid MenuCategoryId, string Code, string Name, string? Description, decimal CurrentPrice);
public record UpdateDishRequest(Guid MenuCategoryId, string Code, string Name, string? Description, decimal CurrentPrice);
public record UpdateDishAvailabilityRequest(bool IsAvailable);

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

public record BillDetailDto(
    Guid Id,
    string BillCode,
    BillStatus Status,
    decimal SubTotal,
    decimal DiscountAmount,
    decimal ServiceCharge,
    decimal TaxAmount,
    decimal GrandTotal,
    DateTime CreatedAt,
    DateTime? PaidAt,
    BillOrderDto Order,
    BillDiscountDto? Discount,
    IReadOnlyList<BillPaymentDto> Payments
);

public record BillOrderDto(
    Guid Id,
    string OrderNumber,
    Guid TableId,
    string TableCode,
    OrderStatus Status,
    DateTime OpenedAt,
    DateTime? ClosedAt,
    IReadOnlyList<BillLineDto> Lines
);

public record BillLineDto(
    Guid Id,
    Guid DishId,
    string DishCode,
    string DishName,
    int Quantity,
    decimal UnitPrice,
    string? Note,
    OrderLineStatus Status
);

public record BillDiscountDto(Guid Id, string Code, string Name);

public record BillPaymentDto(
    Guid Id,
    decimal Amount,
    PaymentMethod Method,
    PaymentStatus Status,
    string? ReferenceCode,
    DateTime PaidAt
);

public record DiscountDto(
    Guid Id,
    string Code,
    string Name,
    DiscountType Type,
    decimal Value,
    decimal MinOrderAmount,
    decimal? MaxDiscountAmount,
    bool IsActive,
    DateTime ValidFrom,
    DateTime ValidTo
);

public record CreateDiscountRequest(
    string Code,
    string Name,
    string Type,
    decimal Value,
    DateTime? ValidFrom,
    DateTime? ValidTo,
    decimal MinOrderAmount = 0m,
    decimal? MaxDiscountAmount = null,
    bool IsActive = true
);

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
