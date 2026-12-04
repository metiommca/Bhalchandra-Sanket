# Database Design (MongoDB)

## Collections & Ownership

### Platform Collections
1. **stores (`Store`)**
   - Fields: `id` (unique string `TENANT-XX`), `name`, `shortName`, `city`, `address`, `distanceKm`, `phone`, `ownerName`, `licenceNo`, `gstin`, `status` (`pending`|`active`|`suspended`), `correctionNote`, `verifiedAt`, `verifiedBy`, `lastStockUpdatedAt`.
   - Indexes: `{ id: 1 }` (unique), `{ status: 1, city: 1 }`.
2. **users (`User`)**
   - Fields: `id` (unique), `name`, `initials`, `email` (unique lowercase), `passwordHash` (`scrypt`), `role` (`owner`|`pharmacist`|`admin`), `storeId` (nullable), `shiftLabel`, `status` (`invited`|`active`|`disabled`), `permissions` (`canViewExpenses`, `canApproveReturns`, `canAdjustStock`).
   - Indexes: `{ id: 1 }` (unique), `{ email: 1 }` (unique), `{ storeId: 1, role: 1 }`.
3. **refreshsessions (`RefreshSession`)**
   - Fields: `sessionId`, `userId`, `tokenHash`, `expiresAt`, `revokedAt`, `userAgent`, `createdAt`.
   - Indexes: `{ tokenHash: 1 }` (unique), `{ userId: 1 }`, TTL `{ expiresAt: 1 }`.
4. **medicines (`Medicine`)** — Shared active catalogue
   - Fields: `id` (unique), `name`, `strength`, `form`, `packSize`, `barcode`, `mrp`, `gstRate`, `reorderThreshold`, `requiresPrescription`, `status` (`active`|`archived`).
   - Indexes: `{ id: 1 }` (unique), `{ status: 1, name: 1 }`, `{ barcode: 1 }`.
5. **patientalertsubscriptions (`PatientAlertSubscription`)**
   - Fields: `id` (unique), `medicineId`, `medicineName`, `city`, `email`, `active`, `createdAt`.
   - Indexes: `{ medicineId: 1, email: 1 }` (unique), `{ medicineId: 1, active: 1 }`.
6. **backupsnapshots (`BackupSnapshot`)**
   - Fields: `id` (unique), `createdAt`, `operatorName`, `storeCount`, `batchCount`, `invoiceCount`, `reconciledStatus`, `lastRestoreTestedAt`, `checksum`.
   - Indexes: `{ id: 1 }` (unique), `{ createdAt: -1 }`.
7. **licences (`Licence`)**
   - Fields: `id` (unique), `storeId` (unique), `planName`, `status` (`pending`|`active`|`revoked`), `activatedAt`, `activatedBy`.
   - Indexes: `{ storeId: 1 }` (unique).
8. **counters (`Counter`)**
   - Fields: `_id` (`invoice` | `po` | `store`), `seq` (monotonic atomic integer sequence).

### Tenant-Scoped Collections (Mandatory `storeId`)
8. **batches (`Batch`)**
   - Fields: `id`, `storeId`, `medicineId`, `medicineName`, `form`, `batchCode`, `expiryDate` (`YYYY-MM-DD`), `costPrice`, `sellingPrice`, `quantity` (>= 0), `initialQuantity`, `status` (`available`|`depleted`|`expired`|`quarantined`|`disposed`), `quarantineReason`, `receivedAt`.
   - Indexes: `{ id: 1 }` (unique), `{ storeId: 1, medicineId: 1, status: 1, expiryDate: 1 }` (FEFO + patient availability), `{ storeId: 1, status: 1 }`.
9. **stockmovements (`StockMovement`)** — Append-only ledger
   - Fields: `id`, `storeId`, `batchId`, `batchCode`, `medicineId`, `medicineName`, `type` (`RECEIPT`|`SALE`|`ADJUSTMENT`|`QUARANTINE`|`DISPOSAL`|`RETURN_QUARANTINE`), `delta`, `beforeQty`, `afterQty`, `reason`, `referenceId`, `actorName`, `createdAt`.
   - Indexes: `{ storeId: 1, createdAt: -1 }`, `{ storeId: 1, batchId: 1 }`.
10. **suppliers (`Supplier`)**
    - Fields: `id`, `storeId`, `name`, `gstin`, `leadDays`, `phone`, `status` (`active`|`archived`).
    - Indexes: `{ id: 1 }` (unique), `{ storeId: 1, status: 1 }`.
11. **purchaseorders (`PurchaseOrder`)**
    - Fields: `id`, `storeId`, `supplierId`, `supplierName`, `orderDate`, `status` (`draft`|`sent`|`partial`|`received`|`cancelled`), `items` (`medicineId`, `medicineName`, `orderedQty`, `receivedQty`, `unitCost`), `totalAmount`, `processedReceiptKeys` (string[] for idempotent receipts).
    - Indexes: `{ id: 1 }` (unique), `{ storeId: 1, orderDate: -1 }`, `{ storeId: 1, status: 1 }`.
12. **saleinvoices (`SaleInvoice`)**
    - Fields: `id`, `storeId`, `idempotencyKey`, `customerName`, `prescriptionVerified`, `items`, `subtotal`, `gstAmount`, `totalAmount`, `cogsTotal`, `paymentMethod` (`UPI`|`Cash`), `paymentConfirmed`, `status` (`draft`|`completed`|`returned_quarantined`|`partially_returned`), `returnedItems`, `createdBy`, `createdAt`.
    - Indexes: `{ id: 1 }` (unique), `{ storeId: 1, idempotencyKey: 1 }` (unique partial/scoped for non-draft or draft uniqueness), `{ storeId: 1, createdAt: -1 }`.
13. **expenses (`Expense`)**
    - Fields: `id`, `storeId`, `date`, `category`, `description`, `amount`, `status` (`recorded`|`corrected`), `corrections`, `createdBy`, `createdAt`.
    - Indexes: `{ id: 1 }` (unique), `{ storeId: 1, date: -1 }`.
14. **dailycloses (`DailyClose`)**
    - Fields: `id`, `storeId`, `date`, `shiftLabel`, `expectedCash`, `countedCash`, `confirmedUpi`, `paidExpenses`, `variance`, `closedBy`, `closedAt`.
    - Indexes: `{ storeId: 1, date: 1 }` (unique).
15. **auditevents (`AuditEvent`)** — Append-only
    - Fields: `id`, `storeId` (nullable for platform actions), `actorName`, `actorRole`, `action`, `entity`, `details`, `beforeValue`, `afterValue`, `reason`, `requestId`, `createdAt`.
    - Indexes: `{ createdAt: -1 }`, `{ storeId: 1, createdAt: -1 }`.
16. **outboxevents (`OutboxEvent`)** — Transactional outbox
    - Fields: `id`, `storeId` (nullable), `eventType`, `payload`, `status` (`pending`|`processing`|`completed`|`failed`), `attempts`, `maxAttempts`, `nextRunAt`, `lockedUntil`, `lastError`, `createdAt`, `processedAt`.
    - Indexes: `{ status: 1, nextRunAt: 1 }`, `{ storeId: 1, createdAt: -1 }`.

## Soft Deletion & Immutability
- `Medicine` and `Supplier` use `status: 'archived'` instead of hard delete.
- `Batch` uses `status: 'disposed'` (qty zeroed) rather than deletion to preserve ledger traceability.
- `StockMovement` and `AuditEvent` are append-only; no update or delete repository methods exist.
