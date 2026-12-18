import logging
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.core.security import verify_ai_service_key
from app.rag.pipeline import ingest_document

logger = logging.getLogger(__name__)
router = APIRouter()


class IngestRequest(BaseModel):
    file_url: str = Field(..., min_length=1)
    document_id: str = Field(..., min_length=1)
    filename: str = Field(..., min_length=1)


@router.post("/ingest", dependencies=[Depends(verify_ai_service_key)])
async def ingest(request: IngestRequest):
    try:
        result = await ingest_document(
            file_url=request.file_url,
            document_id=request.document_id,
            filename=request.filename,
        )
        return result
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception:
        logger.exception("Document ingestion failed for document_id=%s", request.document_id)
        raise HTTPException(
            status_code=500,
            detail="Document ingestion failed",
        )
