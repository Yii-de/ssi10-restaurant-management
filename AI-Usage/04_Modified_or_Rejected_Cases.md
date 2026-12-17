# Three Modified / Rejected AI Suggestions & Manual Verification Record (SSI-10)

> Satisfies the mandatory requirement in Section III (*"at least three cases where an AI suggestion was modified or rejected"*) and the **SSI-10**-specific requirement (*"verify one bill and time rule"*).

---

## Case 1 (Modified): Reservation Time Boundary & Walk-in Open-Table Rule (*Manual Verification of Time Rule*)
- **Common initial AI suggestion:** Check time conflicts using `newStart <= existingEnd && newEnd >= existingStart` across all `Reservations` of the table.
- **Issues identified by the team:**
  1. Using `<=` and `>=` causes two back-to-back slots (Slot 1: `18:00–20:00`, Slot 2: `20:00–22:00`) to falsely conflict at exactly `20:00`.
  2. Failing to exclude `Cancelled` or `NoShow` reservations leaves the table virtually blocked even after cancellation.
- **Modification decision (`ReservationRuleValidator.cs`):** Switched to half-open intervals `[StartTime, EndTime)` with `newStart < existing.EndTime && newEnd > existing.StartTime` and filtered to active statuses `Status IN (Pending, Confirmed, CheckedIn)`.
- **Manual Time Rule Verification Table:**
  - Suppose Table `T-M02` has an existing `Confirmed` reservation `RES-01` from **18:00** to **20:00**:
    - Attempt `17:00 – 18:00`: `17:00 < 20:00` (True) AND `18:00 > 18:00` (**False**) $\Rightarrow$ **Valid (Allowed)**.
    - Attempt `20:00 – 22:00`: `20:00 < 20:00` (**False**) AND `22:00 > 18:00` (True) $\Rightarrow$ **Valid (Allowed)**.
    - Attempt `19:30 – 21:30`: `19:30 < 20:00` (True) AND `21:30 > 18:00` (True) $\Rightarrow$ **Conflict `409 Conflict` (Blocked as expected)**.
    - Walk-in guest arrives at `16:45` (75 minutes before reservation $\le 90$ minutes): `16:45 < 20:00` AND `18:00 <= 18:15` $\Rightarrow$ **Block Walk-in Open Table `409 Conflict` (Blocked as expected)**.

---

## Case 2 (Modified): Post-Discount Tax/Charge Formula & `decimal` Precision (*Manual Verification of Bill*)
- **Common initial AI suggestion:** Compute `ServiceCharge = SubTotal * 0.05` on the gross subtotal before deducting discounts, or use `double` in calculation/reporting layers.
- **Issues identified by the team:** Computing service charge and VAT on the discounted-away amount overcharges customers and creates inconsistencies for large discounts; `double` introduces binary floating-point rounding drift (e.g., `.000000001`), breaking total reconciliation during XML Import.
- **Modification decision (`BillingCalculator.cs`):** Standardized all monetary math on `decimal` with `MidpointRounding.AwayFromZero` to 2 decimal places using `TaxableBase = SubTotal - DiscountAmount`.
- **Manual Verification Table for Bill `BILL-XML-0001`:**
  - Item 1: `DISH-001` $\times 2 \times 65,000.00 = 130,000.00$
  - Item 2: `DISH-003` $\times 1 \times 245,000.00 = 245,000.00$
  - Item 3: `DISH-006` $\times 2 \times 45,000.00 = 90,000.00$
  - **`SubTotal`** $= 130,000 + 245,000 + 90,000 = \mathbf{465,000.00}$
  - **`DiscountAmount`** (Code `WELCOME10`, 10% off) $= 465,000.00 \times 10\% = \mathbf{46,500.00}$
  - **`TaxableBase`** $= 465,000.00 - 46,500.00 = \mathbf{418,500.00}$
  - **`ServiceCharge` (5%)** $= 418,500.00 \times 5\% = \mathbf{20,925.00}$
  - **`TaxAmount` (VAT 8%)** $= (418,500.00 + 20,925.00) \times 8\% = 439,425.00 \times 8\% = \mathbf{35,154.00}$
  - **`GrandTotal`** $= 418,500.00 + 20,925.00 + 35,154.00 = \mathbf{474,579.00\text{ VND}}$ (Matches Backend API & `sample_valid_bills.xml` 100%).

---

## Case 3 (Rejected & Replaced): Rejecting Per-Record `SaveChangesAsync()` Without a Transaction in XML Import
- **Common initial AI suggestion:** Loop `foreach` over each `<Bill>` element in the XML file and call `await db.SaveChangesAsync()` per bill.
- **Issues identified by the team:** Directly violates Section II (*"reject invalid XML without partial updates"*). If Bill 1 is valid and Bill 2 has an invalid total, Bill 1 would still be permanently committed to the database.
- **Rejection & replacement decision (`XmlExchangeController.cs`):**
  1. Step 1: Run `XmlSchemaSet` to validate the entire XML document against `BillBatchExchange.xsd` before opening any DB write transaction.
  2. Step 2: Open `await db.Database.BeginTransactionAsync()`, validate all business rules (duplicate BillCode, Table/Dish existence, monetary formula match). On any error in any bill $\Rightarrow$ immediately call `RollbackAsync()` and return `400 Bad Request` with detailed error diagnostics.
