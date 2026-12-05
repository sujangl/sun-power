from fastapi import APIRouter

from app.api.v1 import auth, consultations, rooftop, solar_calculator

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(solar_calculator.router)
api_router.include_router(rooftop.router)
api_router.include_router(consultations.router)
