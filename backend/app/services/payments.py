import hashlib
import hmac
import secrets

from app.core.config import get_settings


def create_sandbox_order_id() -> str:
    return f"order_sc_{secrets.token_hex(8)}"


def create_sandbox_payment_id() -> str:
    return f"pay_sc_{secrets.token_hex(8)}"


def compute_hmac_signature(order_id: str, payment_id: str) -> str:
    """Compute HMAC-SHA256 payment verification signature."""
    secret = get_settings().payment_webhook_secret.encode("utf-8")
    payload = f"{order_id}|{payment_id}".encode("utf-8")
    return hmac.new(secret, payload, hashlib.sha256).hexdigest()


def verify_hmac_signature(order_id: str, payment_id: str, provided_signature: str) -> bool:
    """Constant-time verification of payment signature."""
    expected = compute_hmac_signature(order_id, payment_id)
    return hmac.compare_digest(expected, provided_signature)
