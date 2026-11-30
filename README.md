# LumenTreasury

**Enterprise Treasury, Liquidity & Working Capital Intelligence Platform**

*See every balance. Anticipate every risk. Make smarter financial decisions.*

LumenTreasury is a multi-tenant treasury workspace for organizations that manage multiple legal entities, banks, bank accounts and imported cash transactions. Its current merged foundation focuses on secure organization access, treasury master data, controlled CSV statement ingestion and an operator transaction-review workflow.

> **Current status:** Milestones 1–5 are merged into `main`. Milestones 6–7 (cash forecasting and its workspace) are proposed in [open PR #7](https://github.com/matiur25580/LumenTreasury/pull/7) and are **not part of main yet**. The current application is an early portfolio MVP, not a production treasury or banking system.

## Who it is for

- Treasury managers coordinating entity and bank-account records.
- Finance operations teams importing and reviewing bank statement activity.
- Analysts classifying transactions and tracking reconciliation status.
- Organization owners and administrators governing member access.

## Dashboard gallery

The following 12 original SVGs are **illustrative interface concepts**, not screenshots of a deployed product. All figures, account references, records and chart values are synthetic. Some panels depict proposed or roadmap experiences and must not be read as proof those features are implemented on `main`.

<figure>
  <img src="docs/readme-dashboard/01-treasury-command-center.svg" alt="LumenTreasury Treasury command center dashboard illustration" width="1440" />
  <figcaption><strong>01. Treasury command center</strong> — Conceptual executive overview of entities, accounts, imported transactions and review queues.</figcaption>
</figure>

<figure>
  <img src="docs/readme-dashboard/02-legal-entity-hierarchy.svg" alt="LumenTreasury Legal entity hierarchy dashboard illustration" width="1440" />
  <figcaption><strong>02. Legal entity hierarchy</strong> — Organization-scoped entity registry, parent relationships and functional currencies.</figcaption>
</figure>

<figure>
  <img src="docs/readme-dashboard/03-bank-account-registry.svg" alt="LumenTreasury Bank account registry dashboard illustration" width="1440" />
  <figcaption><strong>03. Bank account registry</strong> — Bank and account metadata with safe internal references and optional last-four digits only.</figcaption>
</figure>

<figure>
  <img src="docs/readme-dashboard/04-statement-import-control.svg" alt="LumenTreasury Statement import control dashboard illustration" width="1440" />
  <figcaption><strong>04. Statement import control</strong> — CSV validation, row-level errors, import batches and duplicate handling.</figcaption>
</figure>

<figure>
  <img src="docs/readme-dashboard/05-transaction-intelligence.svg" alt="LumenTreasury Transaction intelligence dashboard illustration" width="1440" />
  <figcaption><strong>05. Transaction intelligence</strong> — Imported transaction register with category, direction and reconciliation filters.</figcaption>
</figure>

<figure>
  <img src="docs/readme-dashboard/06-reconciliation-workbench.svg" alt="LumenTreasury Reconciliation workbench dashboard illustration" width="1440" />
  <figcaption><strong>06. Reconciliation workbench</strong> — Operator review and manual references to an external ledger.</figcaption>
</figure>

<figure>
  <img src="docs/readme-dashboard/07-cash-position-snapshots.svg" alt="LumenTreasury Cash position snapshots dashboard illustration" width="1440" />
  <figcaption><strong>07. Cash position snapshots</strong> — Illustrative manual cash balance snapshots by account and currency.</figcaption>
</figure>

<figure>
  <img src="docs/readme-dashboard/08-cash-flow-forecast-scenarios.svg" alt="LumenTreasury Cash-flow forecast scenarios dashboard illustration" width="1440" />
  <figcaption><strong>08. Cash-flow forecast scenarios</strong> — Proposed forecast scenario experience; forecast implementation is in open PR #7, not main.</figcaption>
</figure>

<figure>
  <img src="docs/readme-dashboard/09-liquidity-risk-analysis.svg" alt="LumenTreasury Liquidity risk analysis dashboard illustration" width="1440" />
  <figcaption><strong>09. Liquidity risk analysis</strong> — Future concept for liquidity thresholds and scenario sensitivity; no live risk engine implied.</figcaption>
</figure>

<figure>
  <img src="docs/readme-dashboard/10-working-capital-insights.svg" alt="LumenTreasury Working-capital insights dashboard illustration" width="1440" />
  <figcaption><strong>10. Working-capital insights</strong> — Roadmap concept for receivables, payables and cash-conversion analysis.</figcaption>
</figure>

<figure>
  <img src="docs/readme-dashboard/11-audit-and-governance.svg" alt="LumenTreasury Audit and governance dashboard illustration" width="1440" />
  <figcaption><strong>11. Audit and governance</strong> — Illustrative tenant-scoped change attribution and sensitive-data boundaries.</figcaption>
</figure>

<figure>
  <img src="docs/readme-dashboard/12-treasury-platform-roadmap.svg" alt="LumenTreasury Treasury platform roadmap dashboard illustration" width="1440" />
  <figcaption><strong>12. Treasury platform roadmap</strong> — Current merged foundation and future delivery boundaries at a glance.</figcaption>
</figure>

## Implemented capabilities on main

### Enterprise identity and tenancy
- Email/password registration and login with bcrypt password hashing.
- Short-lived JWT access tokens and opaque refresh tokens stored as SHA-256 hashes and rotated through HttpOnly cookies.
- Organization provisioning, active memberships and role-based access (`owner`, `admin`, `treasury_manager`, `analyst`, `viewer`).
- Organization context is selected by request header, then independently validated against the caller's active membership; it is not trusted as proof of access.
- Append-only identity and organization audit events.

### Treasury master data
- Organization-scoped legal entities with parent-child hierarchy and functional currency.
- Bank registry with country and SWIFT/BIC metadata.
- Bank-account registry linked to an active legal entity and bank.
- Pagination, active/inactive filters, role-aware create/update/deactivate operations and audit attribution.
- Soft deactivation preserves references used by future transaction records.

### Statement imports and transaction intelligence
- CSV-only statement import, parsed in memory with a 2 MiB file limit and a maximum of 5,000 data rows.
- Required headers: `bookingDate`, `description`, `amount`; optional fields include `valueDate`, `currency`, `reference`, and `counterparty`.
- Row-level validation feedback and organization-scoped import batches.
- Deterministic SHA-256 deduplication and a unique organization/account/key index for imported transactions.
- Decimal128 amount storage, category classification, paginated transaction search and manual reconciliation references.
- Audit events for import validation/commit and operator changes.

### Browser workspace and API foundation
- React 18 + TypeScript + Vite web application for authentication, organization selection, account context, CSV import and transaction review.
- Express 4 + TypeScript API, Mongoose persistence, Zod validation, Helmet, credentialed CORS and versioned routes.
- MongoDB and Redis development services through Docker Compose.
- GitHub Actions CI for API tests, API/web typecheck and production builds.

## Delivery status

| Milestone | Scope | Status |
| --- | --- | --- |
| 1 | MERN monorepo foundation, API/web shells, configuration, Docker and CI | Merged |
| 2 | Authentication, organizations, membership, RBAC and tenant isolation | Merged |
| 3 | Legal entity, bank and bank-account master data | Merged |
| 4 | CSV statement ingestion, normalized transactions and deduplication | Merged |
| 5 | Transaction register, filters, categorization and manual reconciliation workspace | Merged |
| 6 | Cash snapshots, planned cash flows, versioned forecast scenarios and deterministic calculation engine | Open PR #7; not merged |
| 7 | Forecast APIs and responsive cash forecast workspace | Open PR #7; not merged |
| 8+ | Liquidity/working-capital intelligence, FX exposure, debt/investments, payment governance, advanced decision intelligence and production integrations | Roadmap |

PR #7 depends on the M4–M5 transaction foundation and contains the proposed M6–M7 forecast implementation. Its own description limits forecasts to deterministic what-if scenarios using manual/synthetic data; it does not add bank connectivity, FX conversion or payment execution.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, TypeScript, Vite |
| Backend | Node.js 20.11+, Express 4, TypeScript |
| Database | MongoDB, Mongoose 8 |
| Cache / local service | Redis 7 (provided in Compose; not described as a live banking integration) |
| Validation | Zod |
| Authentication | bcryptjs, JSON Web Tokens, opaque refresh sessions, HttpOnly cookies |
| Statement processing | csv-parse, Multer |
| Money representation | MongoDB Decimal128 |
| Quality | TypeScript, Node.js test runner, GitHub Actions |
| Local infrastructure | Docker Compose |

## Repository structure

```text
LumenTreasury/
├── apps/
│   ├── api/                 # Express API, models, middleware and domain routes
│   └── web/                 # React + Vite treasury workspace
├── docs/                    # Identity, master data and transaction API guides
├── .github/workflows/       # CI workflow
├── docker-compose.yml       # MongoDB and Redis development services
├── .env.example
└── package.json             # npm workspaces and root scripts
```

## Local development

### Prerequisites
- Node.js 20.11 or newer
- npm 10.2 or newer
- Docker Engine and Docker Compose

### 1. Configure environment

```bash
git clone https://github.com/matiur25580/LumenTreasury.git
cd LumenTreasury
cp .env.example .env
```

Set `JWT_ACCESS_SECRET` to a unique cryptographically random value of at least 32 characters. Keep secrets out of source control.

### 2. Start local services and install dependencies

```bash
docker compose up -d
npm install
```

Docker Compose starts MongoDB and Redis. The current API uses MongoDB for the implemented treasury workflows; Redis is provisioned as a local service but should not be mistaken for a configured bank connector.

### 3. Start API and web

```bash
npm run dev
```

The root script starts both workspace development servers concurrently.

- Web: http://localhost:5173
- API health: http://localhost:4000/api/v1/health

### Useful scripts

```bash
npm run typecheck
npm run build
npm test --workspace @lumentreasury/api
```

The API workspace also exposes `dev`, `build`, `typecheck` and `test` scripts. The web workspace exposes `dev`, `build` and `typecheck`.

## Environment variables

| Variable | Purpose | Development value |
| --- | --- | --- |
| `NODE_ENV` | Runtime mode | `development` |
| `API_PORT` | API port | `4000` |
| `WEB_ORIGIN` | Allowed browser origin | `http://localhost:5173` |
| `MONGODB_URI` | MongoDB connection | `mongodb://localhost:27017/lumentreasury` |
| `REDIS_URL` | Redis connection | `redis://localhost:6379` |
| `JWT_ACCESS_SECRET` | Access-token signing secret | Replace placeholder with 32+ random characters |
| `ACCESS_TOKEN_TTL` | Access-token lifetime | `15m` |
| `REFRESH_TOKEN_DAYS` | Refresh-session lifetime | `7` |
| `COOKIE_SECURE` | Secure-cookie flag | `false` locally; `true` behind HTTPS |

## API overview

Base path: `/api/v1`. Successful responses use a `data` property; errors use an `error` object.

| Domain | Endpoints |
| --- | --- |
| Health | `GET /health` |
| Authentication | `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/me` |
| Organizations | `GET /organizations`, `GET /organizations/current`, `PATCH /organizations/current` |
| Legal entities | `/treasury/entities` |
| Banks | `/treasury/banks` |
| Bank accounts | `/treasury/accounts` |
| Statement imports | `/treasury/imports` |
| Transactions | `/treasury/transactions` |

Organization-scoped routes require an access token and `X-Organization-Id`. The API checks active membership on each request and scopes data access to that organization. See the domain documentation for role requirements, request schemas and response details.

## Security and financial safety boundaries

- Tenant IDs in request headers select a workspace; server-side membership checks determine access.
- Passwords are bcrypt-hashed. Refresh tokens are opaque, hashed at rest and rotated; never put refresh tokens in browser local storage.
- Bank-account records contain an internal reference and optional last four digits only. Full account numbers, IBANs, banking credentials and card data are not accepted by this milestone.
- CSV uploads are parsed in API memory; raw CSV files are not retained as durable objects. Production use needs malware scanning, durable object storage, streaming/queued processing, retry controls and monitoring.
- Manual reconciliation stores an operator-supplied external ledger reference; it is not an automatic general-ledger reconciliation.
- No live bank connectivity, bank credential vault, FX conversion, payment initiation or fund movement is implemented.
- Cash forecast concepts in the gallery are not merged to `main`; the open forecast PR describes deterministic what-if scenarios, not predictions or financial advice.
- Use synthetic data and sandbox-only integrations. This repository is an engineering portfolio MVP, not a regulated financial service or production treasury system.

## CI and validation

The GitHub Actions workflow installs dependencies, runs API unit tests, typechecks API and web workspaces, and builds both applications. CI configuration is not a claim that every branch or deployment has passed validation; check the PR's own Actions status for current results.

## Documentation

- [Cash forecasting and scenario planning](docs/cash-forecast.md) — proposed in open PR #7; not yet integrated into `main`.

- [Identity and tenancy](docs/identity-and-tenancy.md)
- [Treasury master data API](docs/treasury-master-data.md)
- [Transaction intelligence](docs/transaction-intelligence.md)

## Roadmap

- Complete review and integration of cash forecasting (currently proposed in PR #7).
- Expand liquidity and working-capital analysis with explicit, traceable source data.
- Add FX exposure, debt and investment visibility only with appropriate currency/rate provenance.
- Design governed payment requests and maker-checker approval separately from any execution provider.
- Harden ingestion with durable storage, asynchronous processing, security scanning, observability and operational controls.
- Evaluate bank/ERP integrations through sandboxed, permissioned adapters and documented data contracts.

## Contributing

Changes should preserve tenant isolation, decimal-safe money handling, idempotent imports, explicit currency codes and auditable operator actions. Add tests and update the relevant API documentation when changing financial workflows.

## License

No license file is currently included. Until a license is added, the repository has no explicit open-source reuse grant.
