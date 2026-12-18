import hmac
import os
from fastapi import Header, HTTPException


def verify_ai_service_key(
    x_ai_service_key: str | None = Header(default=None, alias="X-AI-Service-Key"),
) -> None:
    """
    Verify internal service-to-service API key for protected AI endpoints.
    """
    expected_key = os.getenv("AI_SERVICE_API_KEY", "").strip()
    app_env = os.getenv("APP_ENV", "development").strip().lower()

    if not expected_key:
        if app_env == "production":
            raise HTTPException(
                status_code=500,
                detail="AI_SERVICE_API_KEY is not configured in production",
            )
        return

    if not x_ai_service_key or not hmac.compare_digest(x_ai_service_key, expected_key):
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: invalid or missing AI service key",
        )
