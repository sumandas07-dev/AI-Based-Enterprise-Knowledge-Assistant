import logging
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.core.security import verify_ai_service_key
from app.rag.pipeline import answer_question

logger = logging.getLogger(__name__)
router = APIRouter()


class QueryRequest(BaseModel):
    question: str = Field(..., min_length=1)
    document_id: str | None = None
    chat_history: list[dict] = []


@router.post("/query", dependencies=[Depends(verify_ai_service_key)])
async def query(request: QueryRequest):
    try:
        result = await answer_question(
            question=request.question,
            document_id=request.document_id,
            chat_history=request.chat_history,
        )
        return result
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception:
        logger.exception("Query processing failed")
        raise HTTPException(
            status_code=500,
            detail="Failed to process AI query",
        )
