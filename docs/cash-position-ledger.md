# Cash position ledger

## Purpose
The cash position ledger records operator-entered balance snapshots for active bank accounts. It provides a traceable baseline for liquidity visibility without implying a live bank connection.

## API
Base path: /api/v1/treasury. Every route requires a valid bearer access token and an X-Organization-Id selector that is checked against the authenticated user's active membership. All database operations are scoped to the verified organization.

- GET /positions?page=1&limit=50 — paginated snapshot history.
- GET /positions/summary — latest recorded snapshot per account, grouped by currency.
- POST /positions — record a manual snapshot. Requires an Idempotency-Key header.

Example POST body:
{
  "bankAccountId": "65a000000000000000000001",
  "amount": "1250000.4500",
  "asOf": "2026-11-28T10:30:00.000Z",
  "note": "Opening balance snapshot"
}

The account and currency are resolved from an active bank account in the authenticated organization. Client-supplied tenant IDs and currency values are not accepted. Amounts are stored as MongoDB Decimal128; they are never summed across different currencies. The summary selects the newest snapshot for each account and then groups those balances by currency.

The Idempotency-Key is unique within the organization. A retry with the same key and same validated payload returns the original snapshot. Reuse with a different payload returns HTTP 409.

## Controls and provenance
- Only owner, admin and treasury_manager roles can create snapshots.
- Reads are available to active organization members.
- Each snapshot records its actor, account, legal entity, currency, value date, source and note.
- A matching append-only AuditEvent is created for each new snapshot.
- Snapshots are immutable; corrections are new dated records rather than edits to historical values.

## Limitations
Only manual synthetic/demo balances are supported. There is no bank feed, statement import, reconciliation engine, payment initiation, FX conversion or real-time liquidity guarantee. Different currencies remain separate; the application does not infer FX rates or present a misleading single-currency total. This is not regulated financial advice or a production treasury system.
