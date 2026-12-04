# Input Validation Strategy

All untrusted request inputs (`body`, `query`, `params`) are validated via Zod schemas in `backend/validators/` using `validateRequest` middleware before entering controllers.

## Validation Rules by Domain
- **Auth & Onboarding:**
  - `email`: valid trimmed lowercase email (max 254 chars).
  - `password`: non-empty on login; min 8 chars on store registration.
  - `portalRole`: optional enum `owner | pharmacist | admin`.
  - `storeName`, `address`, `phone`, `licenceNo`, `gstin`, `ownerName`: trimmed non-empty strings with reasonable length bounds.
- **Medicines & Batches:**
  - `name`, `strength`, `form`, `batchCode`: trimmed non-empty strings (max 120 chars).
  - `expiryDate`: strict `YYYY-MM-DD` regex and valid calendar date.
  - `mrp`, `costPrice`, `sellingPrice`: finite numbers `> 0`.
  - `quantity`, `reorderThreshold`: finite integers `>= 0` (positive `> 0` on direct batch receive).
  - `adjust`: non-zero finite integer `delta`, trimmed non-empty `reason`.
- **Sales & Returns:**
  - `idempotencyKey`: non-empty trimmed string (max 128 chars).
  - `items`: non-empty array of `{ batchId: string, qty: positive int }`.
  - `paymentMethod`: enum `UPI | Cash`.
  - `paymentConfirmed`: boolean (`true` required to finalize sale).
  - `return`: `batchId` non-empty, `qty` positive integer, `reason` non-empty trimmed string.
- **Purchasing:**
  - `supplier`: non-empty `name`, `gstin` (15-char format or trimmed upper), positive integer `leadDays`.
  - `purchaseOrder`: `supplierId`, non-empty `items[]` with positive `orderedQty` and positive `unitCost`.
  - `receive`: `medicineId`, `batchCode`, `YYYY-MM-DD` `expiryDate`, positive `receiveQty`, optional positive `unitCost`, optional `idempotencyKey`.
- **Finance:**
  - `expense`: `YYYY-MM-DD` `date`, trimmed `category` & `description`, positive `amount`.
  - `correctExpense`: positive `newAmount`, non-empty `reason`.
  - `dailyClose`: finite `countedCash >= 0`.
- **Admin & Public Alerts:**
  - `requestCorrection`: non-empty `note`.
  - `subscribe` / `unsubscribe`: `medicineId`, valid `email`.
