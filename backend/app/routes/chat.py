from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from app.services.retrieval import retrieve_context
from app.services.rag import answer_question
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/chat", tags=["Chat"])


class SearchRequest(BaseModel):
    question: str
    top_k: int = 3
class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    top_k: int = Field(default=3, ge=1, le=10)

@router.post("/search")
def search(request: SearchRequest):

    results = retrieve_context(
        query=request.question,
        top_k=request.top_k
    )

    return {
        "question": request.question,
        "results": results
    }

@router.post("/ask")
def ask_question(request: AskRequest):

    try:
        result = answer_question(
            question=request.question,
            top_k=request.top_k
        )

        return result

    except Exception:
        logger.exception("RAG answer generation failed")
        raise HTTPException(
            status_code=500,
            detail="Failed to generate answer"
        )