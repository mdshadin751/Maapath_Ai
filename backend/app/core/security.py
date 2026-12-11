"""JWT authentication, OTP helpers, and BD phone normalization."""

from datetime import datetime, timedelta, timezone
import re
import secrets
from typing import Any, Dict, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt

from app.core.config import settings

_BN_DIGITS_MAP = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
_BD_PHONE_RE = re.compile(r"^01[3-9]\d{8}$")

bearer_scheme = HTTPBearer(auto_error=False)

# In-memory OTP store for dev/pilot; swap with Redis in multi-worker production
_OTP_STORE: Dict[str, Dict[str, Any]] = {}


def normalize_digits(value: str) -> str:
    """Convert Bangla numerals (০-৯) to ASCII and strip non-digits."""
    translated = str(value).translate(_BN_DIGITS_MAP)
    return re.sub(r"\D", "", translated)


def normalize_bd_phone(phone: str) -> str:
    """Validate and normalize an 11-digit Bangladeshi mobile number."""
    digits = normalize_digits(phone)
    if digits.startswith("8801") and len(digits) == 13:
        digits = digits[2:]
    if not _BD_PHONE_RE.match(digits):
        raise ValueError(
            "Invalid Bangladesh mobile number. Provide an 11-digit number starting with 01 (e.g. 01711000412)."
        )
    return digits


def issue_otp(phone: str, ttl_seconds: int = 300) -> str:
    """Generate and store a 4-digit OTP code for a normalized BD phone."""
    normalized = normalize_bd_phone(phone)
    code = f"{secrets.randbelow(9000) + 1000}"
    _OTP_STORE[normalized] = {
        "code": code,
        "expires_at": datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds),
    }
    return code


def verify_otp_code(phone: str, otp_code: str) -> bool:
    """Verify 4-digit OTP; always accepts DEMO_OTP_CODE when ALLOW_DEMO_OTP is True."""
    normalized_phone = normalize_bd_phone(phone)
    normalized_otp = normalize_digits(otp_code)
    if len(normalized_otp) != 4:
        return False

    if settings.ALLOW_DEMO_OTP and normalized_otp == settings.DEMO_OTP_CODE:
        _OTP_STORE.pop(normalized_phone, None)
        return True

    entry = _OTP_STORE.get(normalized_phone)
    if not entry:
        return False

    if datetime.now(timezone.utc) > entry["expires_at"]:
        _OTP_STORE.pop(normalized_phone, None)
        return False

    if secrets.compare_digest(normalized_otp, entry["code"]):
        _OTP_STORE.pop(normalized_phone, None)
        return True

    return False


def create_access_token(
    *,
    subject: str,
    role: str = "mother",
    mother_id: Optional[str] = None,
    phone: Optional[str] = None,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Create a signed JWT token carrying mother_id and role claims."""
    now = datetime.now(timezone.utc)
    expire = now + (
        expires_delta
        if expires_delta is not None
        else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    payload: Dict[str, Any] = {
        "sub": subject,
        "role": role,
        "mother_id": mother_id,
        "phone": phone,
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> Dict[str, Any]:
    """Decode and validate a JWT access token."""
    try:
        return jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session token has expired.",
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        ) from exc


def get_current_claims(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Dict[str, Any]:
    """FastAPI dependency returning verified JWT claims for protected endpoints."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Bearer authorization token.",
        )
    return decode_access_token(credentials.credentials)
