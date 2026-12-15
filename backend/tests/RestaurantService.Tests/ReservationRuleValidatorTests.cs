using RestaurantService.Api.Domain.Entities;
using RestaurantService.Api.Domain.Enums;
using RestaurantService.Api.Services;

namespace RestaurantService.Tests;

public class ReservationRuleValidatorTests
{
    private static readonly DateTime BaseDate = new(2026, 12, 15, 0, 0, 0, DateTimeKind.Utc);

    private static DateTime At(int hour, int minute) =>
        BaseDate.AddHours(hour).AddMinutes(minute);

    private static Reservation MakeReservation(
        int startHour,
        int startMinute,
        int durationMinutes = 120,
        ReservationStatus status = ReservationStatus.Confirmed,
        Guid? id = null)
    {
        var start = At(startHour, startMinute);
        return new Reservation
        {
            Id = id ?? Guid.NewGuid(),
            Code = "RES-TEST-01",
            StartTime = start,
            EndTime = start.AddMinutes(durationMinutes),
            Status = status,
            PartySize = 4
        };
    }

    // -------------------------------------------------------------------------
    // 5 Boundary Cases for 120-Minute Half-Open Interval [StartTime, EndTime)
    // Existing benchmark slot: 18:00 - 20:00 (Confirmed)
    // -------------------------------------------------------------------------

    [Fact]
    public void HasReservationConflict_Case1_AdjacentPrecedingSlotEndingAtExistingStart_ReturnsFalse()
    {
        // Existing: [18:00, 20:00). New: [16:00, 18:00) -> touches at 18:00, no overlap.
        var existing = new[] { MakeReservation(18, 0, 120, ReservationStatus.Confirmed) };

        var conflict = ReservationRuleValidator.HasReservationConflict(
            At(16, 0),
            At(18, 0),
            existing);

        Assert.False(conflict);
    }

    [Fact]
    public void HasReservationConflict_Case2_AdjacentFollowingSlotStartingAtExistingEnd_ReturnsFalse()
    {
        // Existing: [18:00, 20:00). New: [20:00, 22:00) -> touches at 20:00, no overlap.
        var existing = new[] { MakeReservation(18, 0, 120, ReservationStatus.Confirmed) };

        var conflict = ReservationRuleValidator.HasReservationConflict(
            At(20, 0),
            At(22, 0),
            existing);

        Assert.False(conflict);
    }

    [Theory]
    [InlineData(17, 0, 18, 1)]   // Overlaps start boundary by 1 minute
    [InlineData(19, 30, 21, 30)] // Manual verification case: 19:30 - 21:30 overlaps [18:00, 20:00)
    [InlineData(19, 59, 21, 59)] // Overlaps end boundary by 1 minute
    public void HasReservationConflict_Case3_PartialOverlapAcrossBoundaries_ReturnsTrue(
        int newStartH, int newStartM, int newEndH, int newEndM)
    {
        var existing = new[] { MakeReservation(18, 0, 120, ReservationStatus.Confirmed) };

        var conflict = ReservationRuleValidator.HasReservationConflict(
            At(newStartH, newStartM),
            At(newEndH, newEndM),
            existing);

        Assert.True(conflict);
    }

    [Theory]
    [InlineData(18, 0, 20, 0, ReservationStatus.Pending)]
    [InlineData(18, 30, 19, 30, ReservationStatus.Confirmed)] // Enclosed inside existing slot
    [InlineData(17, 30, 20, 30, ReservationStatus.CheckedIn)] // Encloses existing slot
    public void HasReservationConflict_Case4_ExactEnclosedOrEnclosingOnActiveStatuses_ReturnsTrue(
        int newStartH, int newStartM, int newEndH, int newEndM, ReservationStatus activeStatus)
    {
        var existing = new[] { MakeReservation(18, 0, 120, activeStatus) };

        var conflict = ReservationRuleValidator.HasReservationConflict(
            At(newStartH, newStartM),
            At(newEndH, newEndM),
            existing);

        Assert.True(conflict);
    }

    [Theory]
    [InlineData(ReservationStatus.Cancelled)]
    [InlineData(ReservationStatus.NoShow)]
    [InlineData(ReservationStatus.Completed)]
    public void HasReservationConflict_Case5_IgnoresCancelledNoShowCompletedAndExcludedSelfId(
        ReservationStatus nonBlockingStatus)
    {
        var selfId = Guid.NewGuid();
        var reservations = new[]
        {
            MakeReservation(18, 0, 120, nonBlockingStatus),
            MakeReservation(18, 0, 120, ReservationStatus.Confirmed, selfId)
        };

        var conflict = ReservationRuleValidator.HasReservationConflict(
            At(18, 0),
            At(20, 0),
            reservations,
            excludeReservationId: selfId);

        Assert.False(conflict);
    }

    // -------------------------------------------------------------------------
    // Walk-in 90-Minute Lookahead Rule (IsBlockedForWalkIn)
    // Existing benchmark slot: 18:00 - 20:00
    // -------------------------------------------------------------------------

    [Fact]
    public void IsBlockedForWalkIn_MoreThan90MinutesBeforeStart_ReturnsFalse()
    {
        // Now = 16:29 (91 minutes before 18:00) -> lookahead is 17:59 < 18:00 => allowed
        var existing = new[] { MakeReservation(18, 0, 120, ReservationStatus.Confirmed) };

        var blocked = ReservationRuleValidator.IsBlockedForWalkIn(At(16, 29), existing);

        Assert.False(blocked);
    }

    [Theory]
    [InlineData(16, 30)] // Exact 90-minute boundary (16:30 + 90m == 18:00)
    [InlineData(16, 45)] // Manual verification case: 75 minutes before 18:00
    [InlineData(18, 0)]  // Exact start time
    [InlineData(19, 15)] // During reservation window before EndTime
    public void IsBlockedForWalkIn_Within90MinutesOrDuringPendingConfirmedSlot_ReturnsTrue(
        int nowHour, int nowMinute)
    {
        var existing = new[] { MakeReservation(18, 0, 120, ReservationStatus.Pending) };

        var blocked = ReservationRuleValidator.IsBlockedForWalkIn(At(nowHour, nowMinute), existing);

        Assert.True(blocked);
    }

    [Fact]
    public void IsBlockedForWalkIn_AtOrAfterReservationEndTime_ReturnsFalse()
    {
        // Half-open end boundary: at 20:00 (nowUtc < EndTime is false), table is no longer blocked
        var existing = new[] { MakeReservation(18, 0, 120, ReservationStatus.Confirmed) };

        Assert.False(ReservationRuleValidator.IsBlockedForWalkIn(At(20, 0), existing));
        Assert.False(ReservationRuleValidator.IsBlockedForWalkIn(At(20, 15), existing));
    }

    [Theory]
    [InlineData(ReservationStatus.Cancelled)]
    [InlineData(ReservationStatus.NoShow)]
    [InlineData(ReservationStatus.Completed)]
    public void IsBlockedForWalkIn_CancelledNoShowOrCompletedWithin90Minutes_ReturnsFalse(
        ReservationStatus status)
    {
        var existing = new[] { MakeReservation(18, 0, 120, status) };

        var blocked = ReservationRuleValidator.IsBlockedForWalkIn(At(16, 45), existing);

        Assert.False(blocked);
    }
}
