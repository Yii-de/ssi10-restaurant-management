using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.Domain.Enums;

namespace RestaurantService.Api.Services;

public static class ReservationRuleValidator
{
    public const int WalkInLookaheadMinutes = 90;

    /// <summary>
    /// Checks interval overlap [newStart, newEnd) against active reservations [existing.StartTime, existing.EndTime).
    /// Boundary rule: Back-to-back slots (e.g. 18:00-20:00 and 20:00-22:00) DO NOT conflict.
    /// </summary>
    public static bool HasReservationConflict(
        DateTime newStart,
        DateTime newEnd,
        IEnumerable<Reservation> tableReservations,
        Guid? excludeReservationId = null)
    {
        return tableReservations
            .Where(r => r.Id != excludeReservationId)
            .Where(r => r.Status is ReservationStatus.Pending
                or ReservationStatus.Confirmed
                or ReservationStatus.CheckedIn)
            .Any(existing => newStart < existing.EndTime && newEnd > existing.StartTime);
    }

    /// <summary>
    /// Blocks walk-in table opening if an active reservation starts within the next 90 minutes (or is currently active).
    /// </summary>
    public static bool IsBlockedForWalkIn(DateTime nowUtc, IEnumerable<Reservation> tableReservations)
    {
        var lookaheadLimit = nowUtc.AddMinutes(WalkInLookaheadMinutes);
        return tableReservations
            .Where(r => r.Status is ReservationStatus.Pending or ReservationStatus.Confirmed)
            .Any(r => nowUtc < r.EndTime && r.StartTime <= lookaheadLimit);
    }
}
