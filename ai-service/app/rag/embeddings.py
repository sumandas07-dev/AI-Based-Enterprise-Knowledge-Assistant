from functools import lru_cache
import os
from langchain_huggingface import HuggingFaceEmbeddings


EMBEDDING_MODEL_NAME = os.getenv(
    "EMBEDDING_MODEL_NAME",
    "sentence-transformers/all-MiniLM-L6-v2",
)


@lru_cache(maxsize=1)
def get_embedding_model() -> HuggingFaceEmbeddings:
    """
    Create and cache the HuggingFace embedding model used by the RAG system.
    Falls back to local_files_only=True if HuggingFace Hub is unreachable.
    """
    try:
        return HuggingFaceEmbeddings(
            model_name=EMBEDDING_MODEL_NAME,
            model_kwargs={"local_files_only": True},
        )
    except Exception:
        return HuggingFaceEmbeddings(
            model_name=EMBEDDING_MODEL_NAME,
        )
