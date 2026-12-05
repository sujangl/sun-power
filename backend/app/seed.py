from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.consultation import ExpertProfile
from app.models.ecosystem import InstallationProject, SolarCollective, VendorProfile
from app.models.ev import ChargerBooking, EVCharger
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
    db.commit()
