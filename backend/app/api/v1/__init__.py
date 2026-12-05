from fastapi import APIRouter

from app.api.v1 import auth, solar_calculator

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(solar_calculator.router)
