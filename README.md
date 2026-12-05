# SolarConnect — Rooftop Solar Intelligence & EV Charging Marketplace

**SolarConnect** is a clean-energy platform connecting homeowners, verified solar experts, certified installation vendors, private EV charger hosts, EV drivers, and platform administrators.

## Core Modules

1. **Interactive 3D Rooftop Visualization & Panel Placement (`/3d-design`, `/rooftop-analysis`)**
   - Customizable terrace/roof geometry (flat or sloped, parapet, obstructions), interactive click-to-place & auto-layout solar panels, tilt/azimuth controls, sun-angle obstruction shading simulation, and electrical installation view (inverter, ACDB/DCDB, DC conduits).
2. **Solar Energy Generation, Cost, Savings & 25-Year ROI Calculator (`/calculator`)**
   - Regional DISCOM tariff defaults, PM Surya Ghar subsidy slab logic, net-metering export credits, 25-year panel degradation & tariff escalation curves, and interactive net-metering bill preview.
3. **One-on-One Solar Expert Consultation & Appointment Booking (`/experts`, `/dashboard/expert`)**
   - Verified specialist directory, availability windows, online appointment booking with meeting links, consultation notes, and post-session reviews.
4. **EV Charging Marketplace (`/ev-charging`)**
   - Map & list discovery with connector, kW capacity, and radius filters, exact address privacy until booking confirmation, QR code check-in/verification, and HMAC-SHA256 verified sandbox payment checkout.
5. **EV Host Dashboard (`/dashboard/ev-host`)**
   - Charger management, printable QR codes, incoming booking approval & session lifecycle controls, earnings ledger, and payout requests.
6. **EV Rescue — On-Demand EV Roadside Assistance (`/ev-rescue`, `/dashboard/rescue-agent`)**
   - 4-step SOS request flow (vehicle info, 11 problem categories + media upload + high-voltage hazard alert, GPS consent + interactive Leaflet pin, atomic verified-agent dispatch), real-time WebSocket tracking, protected in-app chat, diagnosis quote approval, HMAC-verified payments & receipts, and mobile-first Service Agent console.
7. **Authentication, RBAC & Separate Role Dashboards (`/auth`, `/dashboard/*`)**
   - JWT access/refresh token rotation, multi-role activation, and tailored dashboards for Customers, EV Hosts, EV Rescue Technicians, Solar Experts, Vendors, and Admins.
8. **Solar Ecosystem Modules (`/vendors`, `/installation-guide`, `/schemes`, `/community`, `/dashboard/admin`)**
   - Installer directory & quote comparison, 13-stage installation tracker, government scheme eligibility checker, neighbourhood solar collectives, and admin verification & EV Rescue governance console.

## Seeded Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| Customer / EV Owner | `customer@solarconnect.demo` | `SolarDemo@123` |
| Private EV Charger Host | `evhost@solarconnect.demo` | `SolarDemo@123` |
| EV Rescue Technician (Verified) | `rescue.agent@solarconnect.demo` | `SolarDemo@123` |
| EV Rescue Technician (Pending) | `rescue.pending@solarconnect.demo` | `SolarDemo@123` |
| Solar Energy Expert | `expert@solarconnect.demo` | `SolarDemo@123` |
| Solar Vendor | `vendor@solarconnect.demo` | `SolarDemo@123` |
| Platform Admin | `admin@solarconnect.demo` | `AdminDemo@123` |

## Quick Start (Local Development)

### Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` (API docs at `http://localhost:8000/docs`).
