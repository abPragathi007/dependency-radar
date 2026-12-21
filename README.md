# Dependency Radar

**Organizational Dependency & Failure Impact Intelligence Platform**

Dependency Radar helps engineering and DevOps teams map their software infrastructure, visualize directed service dependencies, simulate cascading outages with Breadth-First Search (BFS), identify potential single points of failure (SPOFs), calculate explainable risk scores, and track mitigation tasks.

> **MVP Scope Note:** Dependency Radar does not automatically discover live cloud infrastructure. Teams manually register their components and dependencies inside isolated organization workspaces.

---

## Problem Statement

Modern software systems depend on interconnected applications, microservices, APIs, databases, cloud infrastructure, and third-party providers. When a single critical dependency becomes unavailable, unexpected cascading failures can disrupt customer-facing workflows. Teams often lack a clear, shared map of what depends on what, which components carry the highest exposure, and which resilience improvements should be prioritized first.

## Proposed Solution

Dependency Radar provides a centralized MERN application where organizations register components, link directed dependencies (`A → B` meaning *A depends on B*), inspect an interactive dependency graph, run non-destructive failure simulations, inspect transparent heuristic risk scores, and manage mitigation tasks.

---

## Key Features

- **Workspace Authentication & Isolation**: Registration, login, logout, bcrypt password hashing, JWT authentication (`HttpOnly` cookie + Bearer support), and strict organization-level data isolation enforced on the server.
- **Overview Dashboard**: Live KPIs, health distribution donut chart, risk tier bar chart, top critical components, high-priority mitigations, recent simulations, and workspace activity.
- **Component Inventory**: Full CRUD, search, type/status/criticality filters, sorting, pagination, detailed dependency drawer, duplicate slug prevention, and safe deletion cleanup.
- **Dependency Management**: Create, edit, and delete `Source → Target` relationships with required/optional and fallback metadata. Rejects self-dependencies, duplicates, cross-org references, and circular dependencies.
- **Interactive Dependency Graph**: Built with React Flow (`@xyflow/react`) featuring zoom/pan, fit-to-view, mini-map, search highlighting, environment/type/status filters, directed arrows, and a node details panel.
- **Failure Simulation (Reverse BFS)**: Computes direct and indirect impact in reverse dependency order, distinguishes confirmed failures from degraded components (optional or fallback-covered), calculates recovery priority, visualizes blast radius, and stores simulation history without altering live component health.
- **Explainable Risk Analysis & SPOF Detection**: Transparent project-defined heuristic formula plus structural detection of potential single points of failure with suggested mitigations.
- **Mitigation Task Management**: Track resilience tasks linked to risky components with priorities, statuses, assignees, due dates, and overdue filters.
- **Reports & Safe CSV Export**: Live workspace snapshot plus downloadable Components CSV and Dependencies CSV exports.

---

## Technology Stack

- **Frontend**: React 19, Vite, TypeScript/JavaScript, React Router DOM, Tailwind CSS v4, React Flow (`@xyflow/react`), Axios, Recharts, Lucide React.
- **Backend**: Node.js, Express.js, Mongoose ODM, JWT (`jsonwebtoken`), `bcryptjs`, Zod, Helmet, CORS, `express-rate-limit`.
- **Database**: MongoDB / MongoDB Atlas compatible (with Mongoose schemas, references, and compound indexes).
- **Testing**: Vitest + Supertest.

---

## Architecture Overview

```text
React Frontend (Vite + React Router + React Flow + Recharts)
        |
        | Axios HTTP requests (/api/*)
        v
Express REST API (JWT Auth + Org Isolation + Zod Validation)
        |
        | Controllers & Middleware
        v
Business Logic Services
  ├── server/src/services/graphEngine.js
  ├── server/src/services/simulationEngine.js
  └── server/src/services/riskEngine.js
        |
        v
Mongoose Models (Organization, User, Component, Dependency, Simulation, Mitigation)
        |
        v
MongoDB Database (configured via MONGODB_URI)
```

---

## Project Folder Structure

```text
dependency-radar/
├── server.ts                          # Express + Vite full-stack entry point (port 3000)
├── server/
│   ├── src/
│   │   ├── app.js                     # Express app factory
│   │   ├── config/
│   │   │   ├── env.js                 # Environment variable loader
│   │   │   └── db.js                  # Mongoose connection + repository adapter
│   │   ├── models/                    # Organization, User, Component, Dependency, Simulation, Mitigation
│   │   ├── routes/index.js            # REST API routes
│   │   ├── controllers/               # Auth, Components, Dependencies, Graph, Simulations, Risks, Mitigations, Dashboard, Reports
│   │   ├── middleware/                # JWT auth, CSRF checks, centralized error handler
│   │   ├── services/                  # graphEngine.js, simulationEngine.js, riskEngine.js, demoData.js
│   │   ├── validators/schemas.js      # Zod input validation schemas
│   │   ├── utils/errors.js            # AppError, ObjectId check, slugify, CSV escaping
│   │   └── scripts/seed.js            # Repeatable MongoDB seed script
│   └── tests/
│       ├── engines.test.js            # Graph, simulation, risk & SPOF tests
│       └── api.test.js                # Supertest REST API integration tests
├── src/
│   ├── components/                    # Shared UI primitives & custom React Flow node
│   ├── context/AuthContext.tsx        # Auth & workspace state
│   ├── layouts/AppLayout.tsx          # Responsive sidebar & top bar shell
│   ├── pages/                         # Login, Register, Dashboard, Components, Dependencies, Graph, Simulations, Risks, Mitigations, History, Reports, Settings
│   ├── services/api.ts                # Axios client
│   ├── types.ts                       # Shared TypeScript interfaces
│   ├── index.css                      # Tailwind v4 theme & React Flow styles
│   └── App.tsx                        # Router configuration
├── .env.example
├── package.json
└── README.md
```

---

## Database Models & Indexes

- **Organization**: `name`, `isDemo`, timestamps.
- **User**: `name`, `email` *(unique index)*, `passwordHash` *(excluded from API responses)*, `organizationId`, `role`, timestamps.
- **Component**: `name`, `slug`, `description`, `type`, `environment`, `criticality`, `failureLikelihood`, `status`, `owner`, `tags`, `organizationId` *(unique compound index `{ organizationId, slug }`)*, timestamps.
- **Dependency**: `sourceId`, `targetId`, `relationshipType`, `required`, `fallbackAvailable`, `description`, `organizationId` *(unique compound index `{ organizationId, sourceId, targetId }`)*, timestamps.
- **Simulation**: `failedComponentId`, `failedComponentName`, `affectedComponents`, `degradedComponents`, `affectedPaths`, `summary`, `organizationId` *(index `{ organizationId, createdAt: -1 }`)*, `createdBy`.
- **Mitigation**: `title`, `description`, `componentId`, `priority`, `assignedTo`, `status`, `dueDate`, `organizationId` *(index `{ organizationId, status }`)*, `createdBy`, timestamps.

---

## Graph Direction & Simulation Algorithm

### Dependency Direction
An edge `A → B` means **A depends on B**.

Example:
```text
Customer Web App → Order Service → Payment Service → Payment Gateway
```

### Reverse BFS Failure Simulation
When **B** fails, the backend traverses **incoming edges** (`reverseAdj[B]`) using Breadth-First Search:
1. Selected component is marked as the root failure (stored health statuses are never modified).
2. Required dependency without a fallback propagates **confirmed failure (`failed`)**.
3. Optional dependency or dependency with a configured fallback propagates **degradation (`degraded`)**.
4. Diamond paths allow a previously `degraded` node to upgrade to `failed` if a required non-fallback path reaches it.
5. Each run persists affected nodes, causal paths, recovery priority order, severity summary, and explanation.

---

## Risk Formula & Limitations

```text
Risk Score =
  0.35 × Criticality
+ 0.25 × Impact
+ 0.20 × Failure Likelihood
+ 0.20 × (100 - Alternative Availability Score)
```

- All factors are normalized to `0–100`.
- Categories: `0–24` Low, `25–49` Moderate, `50–74` High, `75–100` Critical.
- **Limitation**: This is a transparent, project-designed heuristic for prioritization, not a probabilistic reliability model derived from historical outage telemetry.

---

## API Documentation

| Area | Endpoints |
| --- | --- |
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/demo`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/auth/workspace` |
| Components | `GET/POST /api/components`, `GET/PUT/DELETE /api/components/:id` |
| Dependencies | `GET/POST /api/dependencies`, `PUT/DELETE /api/dependencies/:id` |
| Graph | `GET /api/graph` |
| Simulations | `GET/POST /api/simulations`, `GET /api/simulations/:id` |
| Risks & SPOF | `GET /api/risks`, `GET /api/risks/single-points-of-failure` |
| Mitigations | `GET/POST /api/mitigations`, `PUT/DELETE /api/mitigations/:id` |
| Dashboard | `GET /api/dashboard/summary`, `GET /api/dashboard/activity` |
| Reports | `GET /api/reports/summary`, `GET /api/reports/components.csv`, `GET /api/reports/dependencies.csv` |

---

## Environment Variables

Copy `.env.example` to `.env`:

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/dependency-radar
PORT=3000
CORS_ORIGIN=http://localhost:3000,http://localhost:5173
```

Optional for persistent sessions across server restarts:
- `JWT_SECRET` (if unset, an ephemeral random signing key is generated in memory on boot).

> **Note:** When `MONGODB_URI` is not set, the server boots with a temporary server-side in-memory store so previews can run immediately. Configure `MONGODB_URI` for persistent MongoDB storage.

---

## Installation & Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm start
```

Seed demonstration data into MongoDB:

```bash
MONGODB_URI="your_uri" DEMO_USER_PASSWORD="choose_a_strong_password" npm run seed
```

Run automated tests:

```bash
npm test
```

---

## Screenshots

*(Add screenshots of the Overview Dashboard, Interactive Dependency Graph, Failure Simulation results, and Risk Analysis pages after final review.)*

---

## AI-ASSISTED DEVELOPMENT — CODE0

*(Document actual Code0 prompts, usage notes, and development reflections here.)*

---

## Known Limitations & Future Improvements

- Manual registry only (no automated AWS/Kubernetes/GCP discovery).
- Cyclic dependencies are rejected in the MVP rather than resolved iteratively.
- Future improvements: scheduled health probes, webhook/Slack incident alerts, multi-user RBAC invitations, historical uptime ingestion, and automated topology import (OpenTelemetry / Terraform).
