namespace RestaurantService.Api.Domain.Enums;

public static class UserRoles
{
    public const string Administrator = "Administrator";
    public const string RestaurantManager = "RestaurantManager";
    public const string Host = "Host";
    public const string Waiter = "Waiter";
    public const string KitchenStaff = "KitchenStaff";
    public const string Cashier = "Cashier";

    public static readonly string[] All =
    [
        Administrator,
        RestaurantManager,
        Host,
        Waiter,
        KitchenStaff,
        Cashier
    ];
}

public enum TableStatus
{
    Available = 0,
    Reserved = 1,
    Occupied = 2,
    Billing = 3,
    Inactive = 4
}

public enum ReservationStatus
{
    Pending = 0,
    Confirmed = 1,
    CheckedIn = 2,
    Completed = 3,
    Cancelled = 4,
    NoShow = 5
}

public enum OrderStatus
{
    Open = 0,
    Billing = 1,
    Closed = 2,
    Cancelled = 3
}

public enum OrderLineStatus
{
    Draft = 0,
    SentToKitchen = 1,
    Served = 2,
    Cancelled = 3
}

public enum KitchenTicketStatus
{
    Queued = 0,
    Preparing = 1,
    Ready = 2,
    Served = 3,
    Cancelled = 4
}

public enum DiscountType
{
    Percentage = 0,
    FixedAmount = 1
}

public enum BillStatus
{
    Draft = 0,
    Paid = 1,
    Reopened = 2,
    Voided = 3
}

public enum PaymentMethod
{
    Cash = 0,
    Card = 1,
    Transfer = 2
}

public enum PaymentStatus
{
    Completed = 0,
    Voided = 1
}
