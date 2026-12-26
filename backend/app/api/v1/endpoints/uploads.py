from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.core.security import validate_upload_metadata
from app.schemas.contracts import UploadValidationRequest, UploadValidationResponse

router = APIRouter(prefix="/uploads", tags=["Uploads"])


@router.post("/validate", response_model=UploadValidationResponse, summary="Validate upload file metadata")
async def validate_upload(
    payload: UploadValidationRequest,
    settings: Settings = Depends(get_settings),
) -> UploadValidationResponse:
    """Validate filename, extension, and size limits safely without writing files to disk."""
    safe_name, ext = validate_upload_metadata(
        filename=payload.filename,
        size_bytes=payload.size_bytes,
        max_size_bytes=settings.max_upload_size_bytes,
        allowed_extensions=settings.upload_extensions,
    )
    return UploadValidationResponse(
        valid=True,
        filename=safe_name,
        extension=ext,
        size_bytes=payload.size_bytes,
        max_size_bytes=settings.max_upload_size_bytes,
    )
