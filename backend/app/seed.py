from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.consultation import ExpertProfile
from app.models.ecosystem import InstallationProject, SolarCollective, VendorProfile
from app.models.ev import ChargerBooking, EVCharger
from app.models.rescue import EVServiceCategory, ServiceAgentDocument, ServiceAgentProfile
from app.models.user import User, UserRole

DEMO_ACCOUNTS = [
    {
        "full_name": "Aarav Sharma",
        "email": "customer@solarconnect.demo",
        "password": "SolarDemo@123",
        "phone": "+91-98450-11001",
        "city": "Bengaluru",
        "state": "Karnataka",
        "primary_role": UserRole.CUSTOMER.value,
        "roles": [UserRole.CUSTOMER.value],
        "is_verified": True,
    },
    {
        "full_name": "Meera Nair",
        "email": "evhost@solarconnect.demo",
        "password": "SolarDemo@123",
        "phone": "+91-98450-11002",
        "city": "Bengaluru",
        "state": "Karnataka",
        "primary_role": UserRole.EV_HOST.value,
        "roles": [UserRole.EV_HOST.value, UserRole.CUSTOMER.value],
        "is_verified": True,
    },
    {
        "full_name": "Dr. Vikram Rao",
        "email": "expert@solarconnect.demo",
        "password": "SolarDemo@123",
        "phone": "+91-98450-11003",
        "city": "Mysuru",
        "state": "Karnataka",
        "primary_role": UserRole.EXPERT.value,
        "roles": [UserRole.EXPERT.value, UserRole.CUSTOMER.value],
        "is_verified": True,
    },
    {
        "full_name": "Ananya Hegde",
        "email": "expert.ananya@solarconnect.demo",
        "password": "SolarDemo@123",
        "phone": "+91-98450-11005",
        "city": "Bengaluru",
        "state": "Karnataka",
        "primary_role": UserRole.EXPERT.value,
        "roles": [UserRole.EXPERT.value],
        "is_verified": True,
    },
    {
        "full_name": "Rohan Deshmukh",
        "email": "expert.rohan@solarconnect.demo",
        "password": "SolarDemo@123",
        "phone": "+91-98450-11006",
        "city": "Pune",
        "state": "Maharashtra",
        "primary_role": UserRole.EXPERT.value,
        "roles": [UserRole.EXPERT.value],
        "is_verified": True,
    },
    {
        "full_name": "Kaveri Solar Systems",
        "email": "vendor@solarconnect.demo",
        "password": "SolarDemo@123",
        "phone": "+91-98450-11004",
        "city": "Bengaluru",
        "state": "Karnataka",
        "primary_role": UserRole.VENDOR.value,
        "roles": [UserRole.VENDOR.value],
        "is_verified": True,
    },
    {
        "full_name": "Karthik Gowda",
        "email": "rescue.agent@solarconnect.demo",
        "password": "SolarDemo@123",
        "phone": "+91-98450-11007",
        "city": "Bengaluru",
        "state": "Karnataka",
        "primary_role": UserRole.RESCUE_AGENT.value,
        "roles": [UserRole.RESCUE_AGENT.value, UserRole.CUSTOMER.value],
        "is_verified": True,
    },
    {
        "full_name": "Suresh Kumar",
        "email": "rescue.pending@solarconnect.demo",
        "password": "SolarDemo@123",
        "phone": "+91-98450-11008",
        "city": "Bengaluru",
        "state": "Karnataka",
        "primary_role": UserRole.RESCUE_AGENT.value,
        "roles": [UserRole.RESCUE_AGENT.value],
        "is_verified": False,
    },
    {
        "full_name": "SolarConnect Operations Admin",
        "email": "admin@solarconnect.demo",
        "password": "AdminDemo@123",
        "phone": "+91-98450-11000",
        "city": "Bengaluru",
        "state": "Karnataka",
        "primary_role": UserRole.ADMIN.value,
        "roles": [UserRole.ADMIN.value, UserRole.CUSTOMER.value],
        "is_verified": True,
    },
]

DEMO_EXPERT_PROFILES = {
    "expert@solarconnect.demo": {
        "headline": "Senior Grid-Tie & Net-Metering Engineer (11 yrs)",
        "bio": "Specialized in BESCOM/CESC net-metering approvals, PM Surya Ghar subsidy compliance, and shadow-free 3D array design.",
        "specialty": "Residential Net-Metering & 3D Design",
        "experience_years": 11,
        "languages": ["English", "Kannada", "Hindi"],
        "consultation_fee_inr": 499.0,
        "rating_avg": 4.9,
        "review_count": 24,
        "availability_slots": [
            {"day": "Mon-Fri", "start_time": "10:00", "end_time": "13:00"},
            {"day": "Sat", "start_time": "11:00", "end_time": "16:00"},
        ],
    },
    "expert.ananya@solarconnect.demo": {
        "headline": "Hybrid Inverter & EV Solar Integration Specialist",
        "bio": "Designs solar + lithium battery + home EV charger systems for urban villas and apartments.",
        "specialty": "Hybrid Solar + EV Charger Sizing",
        "experience_years": 8,
        "languages": ["English", "Kannada", "Tamil"],
        "consultation_fee_inr": 599.0,
        "rating_avg": 4.8,
        "review_count": 18,
        "availability_slots": [
            {"day": "Tue-Sat", "start_time": "14:00", "end_time": "18:30"},
        ],
    },
    "expert.rohan@solarconnect.demo": {
        "headline": "Commercial Rooftop & Quotation Auditor",
        "bio": "Helps homeowners and housing societies audit EPC vendor quotations, inverter warranties, and mounting structures.",
        "specialty": "Quotation Audit & Commercial Solar",
        "experience_years": 9,
        "languages": ["English", "Marathi", "Hindi"],
        "consultation_fee_inr": 650.0,
        "rating_avg": 4.7,
        "review_count": 15,
        "availability_slots": [
            {"day": "Mon-Fri", "start_time": "16:00", "end_time": "19:30"},
        ],
    },
}


def seed_demo_data(db: Session) -> None:
    """Idempotently seed demo accounts and expert profiles for local exploration and testing."""
    for account in DEMO_ACCOUNTS:
        user = db.scalar(select(User).where(User.email == account["email"]))
        if not user:
            user = User(
                full_name=account["full_name"],
                email=account["email"],
                phone=account["phone"],
                password_hash=hash_password(account["password"]),
                city=account["city"],
                state=account["state"],
                primary_role=account["primary_role"],
                roles=account["roles"],
                is_verified=account["is_verified"],
            )
            db.add(user)
            db.flush()

        expert_meta = DEMO_EXPERT_PROFILES.get(account["email"])
        if expert_meta:
            existing_prof = db.scalar(
                select(ExpertProfile).where(ExpertProfile.user_id == user.id)
            )
            if not existing_prof:
                db.add(
                    ExpertProfile(
                        user_id=user.id,
                        headline=expert_meta["headline"],
                        bio=expert_meta["bio"],
                        specialty=expert_meta["specialty"],
                        experience_years=expert_meta["experience_years"],
                        languages=expert_meta["languages"],
                        city=user.city,
                        state=user.state,
                        consultation_fee_inr=expert_meta["consultation_fee_inr"],
                        availability_slots=expert_meta["availability_slots"],
                        rating_avg=expert_meta["rating_avg"],
                        review_count=expert_meta["review_count"],
                        is_verified=True,
                    )
                )
    db.commit()

    # Seed demo EV chargers for Meera Nair (evhost@solarconnect.demo)
    host = db.scalar(select(User).where(User.email == "evhost@solarconnect.demo"))
    customer = db.scalar(select(User).where(User.email == "customer@solarconnect.demo"))
    if host and not db.scalar(select(EVCharger).where(EVCharger.host_id == host.id)):
        ch1 = EVCharger(
            host_id=host.id,
            title="Solar Carport Type-2 Fast AC",
            connector_type="Type 2",
            power_kw=7.4,
            price_per_kwh_inr=14.0,
            price_per_hour_inr=20.0,
            city="Bengaluru",
            locality="Indiranagar 100ft Rd",
            full_address="42, 12th Main, HAL 2nd Stage, Indiranagar, Bengaluru",
            latitude=12.9784,
            longitude=77.6408,
            amenities=["Solar Powered", "Covered Parking", "CCTV"],
            availability_hours="07:00 - 22:00",
            qr_token="SC-EV-IND001",
            is_available=True,
            is_verified=True,
        )
        ch2 = EVCharger(
            host_id=host.id,
            title="Koramangala Solar Villa CCS2 Hub",
            connector_type="CCS2",
            power_kw=22.0,
            price_per_kwh_inr=18.5,
            price_per_hour_inr=40.0,
            city="Bengaluru",
            locality="Koramangala 4th Block",
            full_address="19, 80 Feet Road, Koramangala 4th Block, Bengaluru",
            latitude=12.9352,
            longitude=77.6245,
            amenities=["Solar Powered", "Lounge Wi-Fi", "24/7 Access"],
            availability_hours="06:00 - 23:30",
            qr_token="SC-EV-KOR002",
            is_available=True,
            is_verified=True,
        )
        ch3 = EVCharger(
            host_id=host.id,
            title="HSR Rooftop Bharat AC Point",
            connector_type="Bharat AC-001",
            power_kw=3.3,
            price_per_kwh_inr=11.0,
            price_per_hour_inr=10.0,
            city="Bengaluru",
            locality="HSR Layout Sector 2",
            full_address="108, 27th Main, HSR Sector 2, Bengaluru",
            latitude=12.9121,
            longitude=77.6446,
            amenities=["Solar Powered", "Two-Wheeler Friendly"],
            availability_hours="08:00 - 21:00",
            qr_token="SC-EV-HSR003",
            is_available=True,
            is_verified=True,
        )
        db.add_all([ch1, ch2, ch3])
        db.flush()

        if customer:
            db.add(
                ChargerBooking(
                    charger_id=ch1.id,
                    driver_id=customer.id,
                    host_id=host.id,
                    booking_date="2026-12-02",
                    time_slot="14:00 - 16:00",
                    duration_hours=2.0,
                    estimated_kwh=14.0,
                    gross_amount_inr=236.0,
                    platform_fee_inr=23.6,
                    host_net_inr=212.4,
                    payment_status="paid",
                    status="completed",
                    actual_kwh_delivered=14.0,
                )
            )
        db.commit()

    # Seed verified solar EPC vendor & sample 13-stage installation project
    vendor_user = db.scalar(select(User).where(User.email == "vendor@solarconnect.demo"))
    if vendor_user and not db.scalar(select(VendorProfile).where(VendorProfile.user_id == vendor_user.id)):
        vp = VendorProfile(
            user_id=vendor_user.id,
            company_name="Kaveri Solar Systems Pvt. Ltd.",
            city="Bengaluru",
            state="Karnataka",
            mnre_empanelled=True,
            warranty_years=25,
            price_per_kw_inr=53500.0,
            panel_brands=["Waaree Mono-PERC", "Tata Power Solar", "Adani TOPCon"],
            rating_avg=4.8,
            is_verified=True,
        )
        db.add(vp)
        db.flush()
        if customer:
            db.add(
                InstallationProject(
                    customer_id=customer.id,
                    vendor_id=vp.id,
                    title="Indiranagar 3.24 kW Rooftop Array",
                    system_kw=3.24,
                    current_stage=6,
                    stage_notes="Elevated GI mounting structure fabrication scheduled.",
                )
            )

    if not db.scalar(select(SolarCollective)):
        db.add_all(
            [
                SolarCollective(
                    name="Indiranagar 100ft Rd Solar Collective",
                    locality="Indiranagar",
                    city="Bengaluru",
                    member_count=8,
                    aggregate_kw=28.5,
                    estimated_discount_pct=15,
                    member_user_ids=[],
                ),
                SolarCollective(
                    name="HSR Sector 2 Villa Bulk Group",
                    locality="HSR Layout",
                    city="Bengaluru",
                    member_count=12,
                    aggregate_kw=44.0,
                    estimated_discount_pct=18,
                    member_user_ids=[],
                ),
            ]
        )

    # Seed 7 EV Rescue Service Categories
    if not db.scalar(select(EVServiceCategory)):
        db.add_all(
            [
                EVServiceCategory(
                    slug="battery-assistance",
                    title="Battery Assistance",
                    description="Portable top-up charging support, 12V auxiliary jump-start, and safe towing triage for drained EVs.",
                    expected_procedure="Inspect BMS fault indicators, verify auxiliary 12V battery, deliver portable range top-up or arrange flatbed transport.",
                    required_expertise="EV BMS & Portable DC/AC Top-Up",
                    safety_notes="Do NOT open high-voltage lithium packs on the roadside. If battery swelling, smoke, or thermal smell is present, evacuate and call emergency fire services.",
                    base_inspection_fee_inr=100.0,
                    travel_fee_per_km_inr=12.0,
                    labour_fee_inr=200.0,
                    emergency_surcharge_inr=50.0,
                    commission_pct=15.0,
                    min_charge_inr=300.0,
                ),
                EVServiceCategory(
                    slug="tyre-assistance",
                    title="Tyre Assistance",
                    description="Tubeless puncture repair, valve replacement, and portable air inflation for EV scooters, bikes, and cars.",
                    expected_procedure="Immobilize hub motor safely, inspect rim/tyre puncture, plug or replace valve, and inflate to OEM PSI.",
                    required_expertise="EV Hub-Motor Safe Tyre Service",
                    safety_notes="Always disconnect ignition and isolate rear hub motor cables before loosening axle bolts.",
                    base_inspection_fee_inr=80.0,
                    travel_fee_per_km_inr=10.0,
                    labour_fee_inr=150.0,
                    emergency_surcharge_inr=40.0,
                    commission_pct=15.0,
                    min_charge_inr=250.0,
                ),
                EVServiceCategory(
                    slug="charging-assistance",
                    title="Charging Assistance",
                    description="Diagnosis for charger port lockouts, Type-2/CCS2 handshake faults, and portable EVSE adapter issues.",
                    expected_procedure="Inspect charge port pins, test pilot signal continuity, reset onboard charger interlock.",
                    required_expertise="EVSE & On-Board Charger Diagnostics",
                    safety_notes="Never force a locked Type-2 or CCS2 gun; use manual emergency release cable.",
                    base_inspection_fee_inr=100.0,
                    travel_fee_per_km_inr=12.0,
                    labour_fee_inr=220.0,
                    emergency_surcharge_inr=50.0,
                    commission_pct=15.0,
                    min_charge_inr=320.0,
                ),
                EVServiceCategory(
                    slug="starting-problem",
                    title="Vehicle Starting Problem",
                    description="Troubleshooting kill-switch, side-stand sensor, key fob/immobilizer, and 12V auxiliary wake-up faults.",
                    expected_procedure="Check 12V rail voltage, side-stand/brake interlocks, fuses, and MCU wake-up signals.",
                    required_expertise="EV Low-Voltage & Interlock Diagnostics",
                    safety_notes="Ensure vehicle is on center stand or wheel chocks before testing throttle response.",
                    base_inspection_fee_inr=100.0,
                    travel_fee_per_km_inr=12.0,
                    labour_fee_inr=180.0,
                    emergency_surcharge_inr=40.0,
                    commission_pct=15.0,
                    min_charge_inr=280.0,
                ),
                EVServiceCategory(
                    slug="electrical-diagnosis",
                    title="Electrical Diagnosis",
                    description="Inspection for controller faults, DC-DC converter drops, blown main fuses, and wiring harness shorts.",
                    expected_procedure="Run OBD/CAN diagnostic scan, inspect DC-DC converter output and harness continuity.",
                    required_expertise="CAN Bus & Controller Diagnostics",
                    safety_notes="Use insulated CAT-III 1000V gloves and lockout-tagout before touching orange HV cables.",
                    base_inspection_fee_inr=120.0,
                    travel_fee_per_km_inr=12.0,
                    labour_fee_inr=280.0,
                    emergency_surcharge_inr=60.0,
                    commission_pct=15.0,
                    min_charge_inr=380.0,
                ),
                EVServiceCategory(
                    slug="emergency-breakdown",
                    title="Emergency Breakdown",
                    description="Rapid roadside mechanical/brake/motor immobilization response and hazard securing.",
                    expected_procedure="Secure roadside perimeter, diagnose brake caliper/belt/motor lockup, restore mobility or prep towing.",
                    required_expertise="Multi-System EV Roadside Triage",
                    safety_notes="If accident impact, smoke, or sparks occurred, move occupants 30m away and alert emergency responders immediately.",
                    base_inspection_fee_inr=120.0,
                    travel_fee_per_km_inr=14.0,
                    labour_fee_inr=250.0,
                    emergency_surcharge_inr=80.0,
                    commission_pct=15.0,
                    min_charge_inr=350.0,
                ),
                EVServiceCategory(
                    slug="towing-assistance",
                    title="Towing Assistance",
                    description="EV-safe flatbed or wheel-lift recovery to nearest authorized service center or charging hub.",
                    expected_procedure="Place EV in tow/neutral mode, load onto flatbed without spinning drive wheels to avoid regen back-EMF.",
                    required_expertise="Flatbed EV Recovery & Transport",
                    safety_notes="Never rope-tow a permanently excited EV drive axle at speed; use flatbed or wheel dollies.",
                    base_inspection_fee_inr=150.0,
                    travel_fee_per_km_inr=25.0,
                    labour_fee_inr=450.0,
                    emergency_surcharge_inr=100.0,
                    commission_pct=15.0,
                    min_charge_inr=650.0,
                ),
            ]
        )

    # Seed verified online rescue agent & pending verification rescue agent
    verified_agent_user = db.scalar(select(User).where(User.email == "rescue.agent@solarconnect.demo"))
    if verified_agent_user and not db.scalar(
        select(ServiceAgentProfile).where(ServiceAgentProfile.user_id == verified_agent_user.id)
    ):
        ag = ServiceAgentProfile(
            user_id=verified_agent_user.id,
            headline="Certified EV Roadside Technician • 6 yrs (2W/4W)",
            experience_years=6,
            supported_vehicles=["Electric Scooter", "Electric Bike", "Electric Car", "Other"],
            specializations=[
                "battery-assistance",
                "tyre-assistance",
                "charging-assistance",
                "starting-problem",
                "electrical-diagnosis",
                "emergency-breakdown",
            ],
            supported_brands=["Ather", "Ola", "TVS iQube", "Tata Nexon EV", "MG ZS EV"],
            service_city="Bengaluru",
            service_radius_km=20.0,
            working_hours="07:00 - 23:00",
            verification_status="approved",
            is_online=True,
            current_lat=12.976,
            current_lng=77.638,
            location_updated_at=datetime.now(timezone.utc),
            rating_avg=4.9,
            review_count=31,
            total_jobs=34,
        )
        db.add(ag)
        db.flush()
        db.add(
            ServiceAgentDocument(
                agent_id=ag.id,
                doc_type="certification",
                doc_number="EV-TECH-KA-2024-881",
                file_url="/api/v1/rescue/media/verified-cert.pdf",
                status="approved",
                reviewer_notes="Verified high-voltage safety certificate.",
            )
        )

    pending_agent_user = db.scalar(select(User).where(User.email == "rescue.pending@solarconnect.demo"))
    if pending_agent_user and not db.scalar(
        select(ServiceAgentProfile).where(ServiceAgentProfile.user_id == pending_agent_user.id)
    ):
        pag = ServiceAgentProfile(
            user_id=pending_agent_user.id,
            headline="Independent EV Scooter Mechanic (Pending Review)",
            experience_years=3,
            supported_vehicles=["Electric Scooter", "Electric Bike"],
            specializations=["tyre-assistance", "starting-problem"],
            supported_brands=["Ather", "Ola", "Bajaj Chetak"],
            service_city="Bengaluru",
            service_radius_km=12.0,
            working_hours="09:00 - 20:00",
            verification_status="pending",
            is_online=False,
            current_lat=12.935,
            current_lng=77.624,
        )
        db.add(pag)
        db.flush()
        db.add(
            ServiceAgentDocument(
                agent_id=pag.id,
                doc_type="gov_id",
                doc_number="DL-KA01-2021-4490",
                file_url="/api/v1/rescue/media/pending-id.png",
                status="pending",
            )
        )

    db.commit()
