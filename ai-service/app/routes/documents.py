import logging
from fastapi import APIRouter, Depends, HTTPException

from app.core.security import verify_ai_service_key
from app.rag.pipeline import delete_document

logger = logging.getLogger(__name__)
router = APIRouter()


@router.delete("/documents/{document_id}", dependencies=[Depends(verify_ai_service_key)])
async def delete_document_route(document_id: str):
    try:
        result = await delete_document(document_id)
        return result
    except Exception:
        logger.exception("Failed to delete vectors for document_id=%s", document_id)
        raise HTTPException(
            status_code=500,
            detail="Failed to delete document vectors",
        )
