from fastapi import APIRouter

from app.api.v1 import (
    auth,
    consultations,
    dashboards,
    ecosystem,
    ev_marketplace,
    rescue,
    rescue_admin,
    rooftop,
    solar_calculator,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(dashboards.router)
api_router.include_router(solar_calculator.router)
api_router.include_router(rooftop.router)
api_router.include_router(consultations.router)
api_router.include_router(ev_marketplace.router)
api_router.include_router(ecosystem.router)
api_router.include_router(rescue.router)
api_router.include_router(rescue_admin.router)
