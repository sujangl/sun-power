from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.consultation import ExpertProfile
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
