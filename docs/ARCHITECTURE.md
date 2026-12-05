# SolarConnect — Proposed Folder Structure & Technology Stack

## Technology Stack

### Backend
- **Framework**: Python 3.11 + FastAPI (`0.115.x`) + Uvicorn
- **ORM & Validation**: SQLAlchemy 2.0 + Pydantic v2 (`pydantic-settings`)
- **Database**: SQLite for zero-config local development / PostgreSQL 16 (with PostGIS readiness) for production
- **Authentication & RBAC**: JWT access tokens (`PyJWT`), SHA-256 hashed rotating refresh tokens, `bcrypt` password hashing, and role-based route dependencies (`customer`, `ev_host`, `expert`, `vendor`, `admin`)
- **Testing**: `pytest` + FastAPI `TestClient` with isolated in-memory SQLite fixtures

### Frontend
- **Framework**: React 18 + TypeScript 5 + Vite 5
- **Styling**: Tailwind CSS 3 (`Plus Jakarta Sans` & `Inter`, forest-emerald & solar-lime clean-tech design system)
- **State & Data Fetching**: TanStack Query v5 + React Router v6 + Context API (`AuthContext`)
- **3D Rooftop Engine**: Three.js + React Three Fiber (`@react-three/fiber`) + Drei (`@react-three/drei`)
- **Maps & Charts**: Leaflet (OpenStreetMap) + Recharts + `qrcode.react`
- **Testing**: Vitest + Testing Library (`jsdom`)

## Folder Structure

```text
SolarConnect/
├── .env.example
├── .gitignore
├── README.md
├── docker-compose.yml
├── docs/
│   └── ARCHITECTURE.md
├── backend/
│   ├── Dockerfile
│   ├── pytest.ini
│   ├── requirements.txt
│   └── app/
│       ├── main.py
│       ├── seed.py
│       ├── core/           # Settings, DB engine/session, bcrypt & JWT security
│       ├── models/         # SQLAlchemy ORM models (User, SolarDesign, Expert, EVCharger, Booking, Payment)
│       ├── schemas/        # Pydantic v2 request/response contracts
│       ├── services/       # Solar ROI engine, payment HMAC verification, business logic
│       ├── api/v1/         # Versioned FastAPI routers + RBAC dependencies
│       └── tests/          # Pytest integration & calculation suites
└── frontend/
    ├── Dockerfile
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── main.tsx
        ├── contexts/       # AuthContext (JWT + refresh + role activation)
        ├── services/       # Typed API client & domain API modules
        ├── types/          # Shared TypeScript interfaces
        ├── components/     # UI primitives, Navbar, Footer, DashboardLayout, Map & QR modals
        ├── three/          # React Three Fiber 3D rooftop & panel placement scene
        ├── pages/          # Public feature pages & separate role dashboards
        └── tests/          # Vitest component & route tests
```
