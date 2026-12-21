# Dependency Radar

### Organizational Dependency & Failure Impact Intelligence Platform

Dependency Radar is a full-stack MERN application designed to help software engineering and DevOps teams understand their infrastructure dependencies, simulate cascading failures, identify potential single points of failure (SPOFs), evaluate component risks, and prioritize resilience improvements.

It provides a centralized workspace for managing software components and their relationships through an interactive dependency graph and backend-powered failure impact analysis.

> **MVP Scope:** Dependency Radar uses manually registered infrastructure components and dependencies. It does not automatically discover live cloud infrastructure or monitor real-time production outages.

---

## Table of Contents

- [Problem Statement](#problem-statement)
- [Proposed Solution](#proposed-solution)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Database Models](#database-models)
- [Dependency Graph and Algorithms](#dependency-graph-and-algorithms)
- [Risk Analysis](#risk-analysis)
- [API Documentation](#api-documentation)
- [Environment Configuration](#environment-configuration)
- [Installation and Setup](#installation-and-setup)
- [Testing and Verification](#testing-and-verification)
- [Security Implementation](#security-implementation)
- [AI-Assisted Development Using Code0](#ai-assisted-development-using-code0)
- [Screenshots](#screenshots)
- [Known Limitations and Future Improvements](#known-limitations-and-future-improvements)

---

## Problem Statement

Modern software applications rely on interconnected services, APIs, databases, cloud infrastructure, and third-party providers.

A failure in one critical dependency can affect multiple downstream services and disrupt important business operations.

Engineering teams may struggle to answer questions such as:

- Which services depend on a particular database or API?
- What happens if a critical infrastructure component becomes unavailable?
- Which components could cause cascading failures?
- Where are potential single points of failure?
- Which components should be prioritized for resilience improvements?
- What mitigation tasks should engineering teams address first?

Without a clear dependency map and structured impact analysis, understanding the potential consequences of infrastructure failures becomes difficult.

## Proposed Solution

Dependency Radar provides an interactive dependency intelligence platform where engineering teams can:

1. Register and organize infrastructure components.
2. Define directed dependencies between components.
3. Visualize the complete dependency topology.
4. Simulate component failures using graph traversal algorithms.
5. Understand direct and indirect failure impact.
6. Identify potential single points of failure.
7. Calculate transparent, explainable risk scores.
8. Create and manage mitigation tasks.

The application uses backend graph algorithms to perform dependency analysis and React-based visualizations to present the results.

---

## Key Features

### 1. Workspace Authentication and Isolation

- User registration and login.
- Logout and authentication state management.
- Password hashing using bcrypt.
- JWT authentication through HttpOnly cookies and Bearer token support.
- Organization-level data isolation enforced on the backend.
- Organization-specific component and dependency management.

### 2. Overview Dashboard

- Infrastructure overview and key performance indicators.
- Component health distribution.
- Risk category visualization.
- Critical component summaries.
- High-priority mitigation tasks.
- Recent failure simulations.
- Workspace activity information.

### 3. Component Inventory

- Create, read, update, and delete infrastructure components.
- Search and filtering functionality.
- Component type, environment, status, and criticality information.
- Component ownership and tags.
- Dependency details.
- Duplicate slug prevention.
- Safe dependency cleanup when components are deleted.

Supported component categories include services, APIs, databases, infrastructure, and external providers.

### 4. Dependency Management

- Create, edit, and delete dependency relationships.
- Directed dependency representation.
- Required and optional dependency classification.
- Fallback availability configuration.
- Duplicate dependency prevention.
- Self-dependency validation.
- Cross-organization reference validation.
- Circular dependency prevention.

**Dependency direction:**

`A → B` means component A depends on component B.

### 5. Interactive Dependency Graph

Built using React Flow (`@xyflow/react`).

Features include:

- Interactive node and edge visualization.
- Zooming and panning.
- Fit-to-view controls.
- Mini-map navigation.
- Search-based node highlighting.
- Component type, environment, and status filters.
- Directed dependency arrows.
- Component details panel.

### 6. Failure Simulation

The backend uses Reverse Breadth-First Search (BFS) to calculate the impact of a selected component failure.

Capabilities include:

- Direct and indirect dependent identification.
- Failure and degradation classification.
- Required versus optional dependency handling.
- Fallback-aware failure propagation.
- Affected dependency paths.
- Recovery priority ordering.
- Simulation history.
- Non-destructive simulations that do not modify stored component health.

### 7. Risk Analysis and SPOF Detection

- Explainable component risk scoring.
- Risk category classification.
- Potential single points of failure detection.
- Identification of critical dependency relationships.
- Suggested resilience improvements.

### 8. Mitigation Management

- Create and manage mitigation tasks.
- Link tasks to infrastructure components.
- Set priority and status.
- Assign task owners.
- Configure due dates.
- Filter overdue tasks and task statuses.

### 9. Reports and CSV Export

- Workspace report summary.
- Component CSV export.
- Dependency CSV export.
- CSV formula-injection protection.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite |
| Routing | React Router DOM |
| Styling | Tailwind CSS v4 |
| Graph Visualization | React Flow (`@xyflow/react`) |
| Charts | Recharts |
| Icons | Lucide React |
| API Communication | Axios |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| Validation | Zod |
| Security | Helmet, CORS, express-rate-limit |
| Testing | Vitest, Supertest |
| Version Control | Git, GitHub |
| AI Development Assistant | Code0 by Frigga Labs |

---

## System Architecture

Dependency Radar follows a layered full-stack architecture.

```text
                  USER
                   |
                   v
        React Frontend Application
       (React + TypeScript + Vite)
                   |
                   | Axios HTTP Requests
                   v
             Express REST API
                   |
          Authentication Middleware
          Validation and Error Handling
                   |
                   v
              Controllers
                   |
                   v
             Service Layer
                   |
        +----------+----------+
        |          |          |
        v          v          v
     Graph     Simulation    Risk
     Engine      Engine     Engine
        |          |          |
        +----------+----------+
                   |
                   v
             Mongoose Models
                   |
                   v
              MongoDB
```

### Backend Responsibilities

- Authentication and authorization context.
- Organization-scoped database operations.
- Request validation.
- Dependency relationship management.
- Graph construction and analysis.
- Failure simulation.
- Risk calculation.
- Mitigation management.
- Centralized error handling.

### Frontend Responsibilities

- User interface and navigation.
- Component and dependency management.
- Interactive graph rendering.
- Simulation result visualization.
- Risk and mitigation dashboards.
- API communication and application state.

Graph and risk calculations are performed in backend services rather than relying on frontend-only calculations.

---

## Project Structure

```text
dependency-radar/
│
├── server.ts
│
├── server/
│   ├── src/
│   │   ├── app.js
│   │   ├── config/
│   │   │   ├── env.js
│   │   │   └── db.js
│   │   │
│   │   ├── models/
│   │   ├── routes/
│   │   │   └── index.js
│   │   │
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── services/
│   │   │   ├── graphEngine.js
│   │   │   ├── simulationEngine.js
│   │   │   ├── riskEngine.js
│   │   │   └── demoData.js
│   │   │
│   │   ├── validators/
│   │   │   └── schemas.js
│   │   │
│   │   ├── utils/
│   │   └── scripts/
│   │       └── seed.js
│   │
│   └── tests/
│       ├── engines.test.js
│       ├── api.test.js
│       └── securityConfig.test.js
│
├── src/
│   ├── components/
│   ├── context/
│   │   └── AuthContext.tsx
│   ├── layouts/
│   │   └── AppLayout.tsx
│   ├── pages/
│   ├── services/
│   │   └── api.ts
│   ├── types.ts
│   ├── index.css
│   └── App.tsx
│
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── vite.config.ts
```

---

## Database Models

The application uses MongoDB with Mongoose schemas and indexes.

| Model | Main Responsibilities |
|---|---|
| Organization | Workspace information and demo workspace identification |
| User | User identity, authentication information, organization reference and role |
| Component | Infrastructure component details, criticality, health and ownership |
| Dependency | Directed dependency relationships and fallback configuration |
| Simulation | Failure simulation results and affected component information |
| Mitigation | Resilience improvement tasks and their status |

### Important Database Constraints

- Unique user email index.
- Unique organization-scoped component slug index.
- Unique organization-scoped dependency relationship index.
- Organization and creation-time simulation index.
- Organization and status mitigation index.
- Password hashes excluded from normal API responses.

Organization-scoped queries are enforced in backend repository operations to prevent cross-workspace data access.

---

## Dependency Graph and Algorithms

### 1. Directed Graph Representation

A directed edge:

```text
A → B
```

means A depends on B.

Example:

```text
Customer Web App
       |
       v
 Order Service
       |
       v
Payment Service
       |
       v
Payment Gateway
```

The graph engine maintains adjacency information for both forward and reverse traversal.

### 2. Breadth-First Search (BFS)

BFS is used to identify components affected by the failure of a selected dependency.

When component B fails, the algorithm traverses reverse dependency relationships to identify components that depend on B.

**Failure propagation rules:**

- The selected component is marked as the root failure.
- Required dependencies without fallbacks propagate a confirmed failure.
- Optional dependencies or dependencies with configured fallbacks propagate degradation.
- A component initially classified as degraded can be upgraded to failed if another required, non-fallback dependency path establishes a hard failure.
- Simulation results are stored independently of live component health.

### 3. Depth-First Search (DFS)

DFS is used for dependency graph cycle detection and traversal.

The application checks whether a proposed dependency relationship would create a circular dependency before accepting it.

### 4. Single Point of Failure Detection

Dependency Radar uses a structural heuristic to identify potential single points of failure.

A component is considered a potential SPOF candidate when:

- It has at least one required incoming dependency relationship without a configured fallback.
- Its direct dependent is sufficiently critical, or its dependency impact extends to multiple downstream components.

This is a project-defined heuristic, not a complete infrastructure redundancy or availability assessment.

---

## Risk Analysis

Dependency Radar calculates transparent risk scores to help prioritize components requiring further attention.

### Risk Formula

```text
Risk Score =

  0.35 × Criticality
+ 0.25 × Impact
+ 0.20 × Failure Likelihood
+ 0.20 × Redundancy Gap
```

Where:

```text
Redundancy Gap = 100 - Alternative Availability Score
```

All factors are normalized to a range of 0–100.

### Risk Categories

| Score | Risk Category |
|---|---|
| 0–24 | Low |
| 25–49 | Moderate |
| 50–74 | High |
| 75–100 | Critical |

**Important limitation:** This is a transparent, project-designed prioritization heuristic. It is not a probabilistic reliability model and does not predict actual outages from historical production telemetry.

---

## API Documentation

The application exposes REST API endpoints for authentication, infrastructure management, graph analysis, and reporting.

| Area | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Authentication | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/demo`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/auth/workspace` |
| Components | `GET/POST /api/components`, `GET/PUT/DELETE /api/components/:id` |
| Dependencies | `GET/POST /api/dependencies`, `PUT/DELETE /api/dependencies/:id` |
| Graph | `GET /api/graph` |
| Simulations | `GET/POST /api/simulations`, `GET /api/simulations/:id` |
| Risk Analysis | `GET /api/risks`, `GET /api/risks/single-points-of-failure` |
| Mitigations | `GET/POST /api/mitigations`, `PUT/DELETE /api/mitigations/:id` |
| Dashboard | `GET /api/dashboard/summary`, `GET /api/dashboard/activity` |
| Reports | `GET /api/reports/summary`, `GET /api/reports/components.csv`, `GET /api/reports/dependencies.csv` |

---

## Environment Configuration

Create a local `.env` file using `.env.example` as a reference.

Example development configuration:

```env
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/dependency-radar
JWT_SECRET=replace_with_a_secure_random_secret_of_at_least_32_characters
CORS_ORIGIN=http://localhost:3000,http://localhost:5173
```

### Environment Variables

| Variable | Description |
|---|---|
| `PORT` | Express server port |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing secret |
| `CORS_ORIGIN` | Explicit allowlist of permitted frontend origins |

### Production Security Requirements

- Production requires a valid MongoDB connection.
- If the production database configuration is missing or the database connection fails, the application fails closed instead of silently switching to in-memory storage.
- Production requires a `JWT_SECRET` containing at least 32 characters.
- Credentialed CORS requests are restricted to explicitly configured origins.
- Cookie-authenticated state-changing requests require a valid same-origin or explicitly trusted `Origin`.
- The `X-Requested-With` header alone is not treated as CSRF protection.
- Development and testing environments retain an in-memory fallback for situations where MongoDB is unavailable.

Never commit real database credentials, authentication secrets, or your local `.env` file to GitHub.

---

## Installation and Setup

### Prerequisites

Install the following:

- Node.js
- npm
- MongoDB locally or a MongoDB Atlas account
- Git
- Visual Studio Code (recommended)

### Step 1: Clone the Repository

```bash
git clone https://github.com/abPragathi007/dependency-radar.git
cd dependency-radar
```

### Step 2: Install Dependencies

```bash
npm install
```

If npm reports a dependency peer-resolution conflict, investigate the package versions and project lockfile before using any alternative installation flags.

### Step 3: Configure Environment Variables

Create a `.env` file in the project root and configure the required environment variables using `.env.example` as a reference.

Ensure MongoDB is running or configure a valid MongoDB Atlas connection string.

### Step 4: Start the Application

```bash
npm run dev
```

Open the local application at:

```text
http://localhost:3000
```

Use the port reported by the terminal if your local configuration differs.

### Step 5: Build the Application

```bash
npm run build
```

### Step 6: Run the Production Server

```bash
npm start
```

### Step 7: Seed Demonstration Data

Configure MongoDB and a strong demo user password before running:

```bash
npm run seed
```

The seed script uses the configured environment variables, including `MONGODB_URI` and `DEMO_USER_PASSWORD`.

---

## Testing and Verification

Dependency Radar uses Vitest and Supertest for automated testing.

### Run Automated Tests

```bash
npm test -- --reporter=dot
```

### Verified Local Test Results

| Test Metric | Result |
|---|---:|
| Test files passed | 3 |
| Tests passed | 23 |
| Tests failed | 0 |

The verified test execution covered the existing engine and API suites along with the added security configuration tests.

### TypeScript Verification

```bash
npm run lint
```

This runs:

```bash
tsc --noEmit
```

**Verified result:** Passed.

### Additional Validation

```bash
git diff --check
```

Used to check for whitespace errors in Git changes.

**Verified result:** No whitespace errors reported.

### Areas Covered by Tests

- Dependency graph algorithms.
- Failure simulation behaviour.
- Risk and SPOF analysis.
- REST API integration.
- Production JWT configuration.
- MongoDB production failure handling.
- CORS origin allowlisting.
- Cookie-based CSRF validation.

> These results describe the local test and TypeScript checks performed during development. They do not represent a completed production deployment or browser end-to-end test suite.

---

## Security Implementation

Security improvements were implemented following a review of the application's authentication, configuration, middleware, and database connection handling.

### Implemented Security Improvements

1. **CORS restrictions:** Credentialed cross-origin requests are limited to explicitly configured trusted origins.
2. **CSRF protection:** Cookie-authenticated state-changing requests require a valid same-origin or configured trusted `Origin`.
3. **Production JWT configuration:** Production requires a JWT secret of at least 32 characters.
4. **Database fail-closed behaviour:** Production does not silently fall back to temporary in-memory storage when MongoDB is unavailable.
5. **Configuration documentation:** `.env.example` documents the production environment requirements.
6. **Automated security tests:** Added tests for production configuration, database failure handling, CORS, and CSRF behaviour.

### Existing Security Controls Reviewed

- bcrypt password hashing.
- Password hash exclusion from normal API responses.
- Organization-scoped database operations.
- Input validation using Zod.
- Centralized error handling.
- CSV formula-injection protection.
- Authentication rate limiting.

Some security areas, including comprehensive role-based authorization and token revocation, remain future improvements.

---

## AI-Assisted Development Using Code0

**Development tool:** Code0 / CodeZero VS Code Extension by Frigga Labs.

Code0 was used during development for codebase understanding, algorithm review, security analysis, and selected security improvements.

### Activity 1: Full Project Architecture Review

**Objective:** Understand the complete application architecture.

**Work performed:**

- Reviewed the React frontend and Express backend.
- Examined database models, routes, controllers, and services.
- Analysed authentication and organization-level data isolation.
- Identified missing functionality and areas requiring additional validation.

**Outcome:** Developed a structured understanding of the application architecture and documented areas for further review.

### Activity 2: Graph and Simulation Algorithm Review

**Objective:** Evaluate the dependency graph and failure simulation logic.

**Work performed:**

- Reviewed reverse BFS traversal.
- Examined DFS cycle detection.
- Analysed required and optional dependency relationships.
- Evaluated fallback-aware failure propagation.
- Investigated edge cases involving diamond-shaped paths, state promotion, circular dependencies, and disconnected components.
- Identified additional test scenarios.

**Outcome:** Documented algorithmic edge cases and testing opportunities. This review was performed without changing the implementation.

### Activity 3: Application Security Audit

**Objective:** Identify security weaknesses in the existing implementation.

**Work performed:**

- Reviewed CORS and cookie-based CSRF protection.
- Examined MongoDB production connection failure handling.
- Reviewed JWT secret configuration.
- Investigated authentication, role enforcement, rate limiting, and error handling.
- Classified identified issues by severity.

**Outcome:** Identified security improvements across application configuration, authentication middleware, and database connection handling.

### Activity 4: Security Hardening and Testing

**Objective:** Address selected high-priority security findings.

**Work performed with Code0 assistance:**

- Restricted credentialed CORS requests to configured origins.
- Strengthened CSRF checks for cookie-authenticated state-changing requests.
- Enforced a minimum 32-character production JWT secret.
- Implemented fail-closed production database handling.
- Added automated security configuration tests.
- Updated environment configuration documentation.

**Independent verification:**

- Executed the automated test suite.
- Verified 23 passing tests across 3 test files.
- Executed the TypeScript check using `npm run lint`.
- Checked Git changes using `git diff --check`.
- Reviewed and committed the resulting changes.

**Outcome:** Implemented and verified selected security improvements.

**Security commit:** `93900cb` — `Harden production security configuration`

### Development Reflection

Code0 assisted with code inspection, reasoning, and implementation. Its recommendations and generated changes were reviewed and validated through local testing.

The developer remained responsible for reviewing the implementation, understanding the changes, and verifying the final results.

---

## Screenshots

Screenshots of the application can be added here after capturing the final working interface.

Recommended screenshots:

1. Overview Dashboard.
2. Component Inventory.
3. Interactive Dependency Graph.
4. Failure Simulation Results.
5. Risk Analysis.
6. Mitigation Management.

---

## Known Limitations and Future Improvements

### Current Limitations

- Infrastructure components and dependencies must be registered manually.
- No automated AWS, Azure, GCP, or Kubernetes infrastructure discovery.
- No real-time production health monitoring or alerting.
- Circular dependency relationships are rejected rather than resolved iteratively.
- SPOF identification uses a structural heuristic and does not verify actual physical or cloud redundancy.
- Risk scores are prioritization heuristics rather than statistically calibrated outage probabilities.
- Comprehensive role-based authorization and user invitation workflows require further development.
- No comprehensive browser-based end-to-end testing suite is currently documented.

### Future Improvements

- Automated infrastructure topology discovery.
- AWS, Azure, GCP, and Kubernetes integrations.
- OpenTelemetry-based dependency ingestion.
- Scheduled health checks.
- Real-time incident notifications.
- Slack and webhook integrations.
- Advanced multi-component failure simulation.
- Alternative dependency path analysis.
- Historical uptime and incident data integration.
- Expanded role-based access control.
- Automated browser and end-to-end testing.
- Improved observability and audit logging.

---

## Repository

**GitHub:** https://github.com/abPragathi007/dependency-radar

**Development Branch:** `security-hardening`

**Security Commit:** `93900cb`

**Pull Request:** https://github.com/abPragathi007/dependency-radar/pull/1

---

## Author

**Pragathi A B**

B.Tech — Computer Science and Technology

Dayananda Sagar University

GitHub: [@abPragathi007](https://github.com/abPragathi007)

---

*Dependency Radar — Understand dependencies. Simulate failures. Build resilient systems.*