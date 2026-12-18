from functools import lru_cache
from langchain_core.documents import Document
from langchain_pinecone import PineconeVectorStore
from pinecone import Pinecone

from app.rag.embeddings import get_embedding_model
from app.config.pinecone import (
    PINECONE_API_KEY,
    PINECONE_INDEX_NAME,
)


@lru_cache(maxsize=1)
def _get_pinecone_index():
    pc = Pinecone(api_key=PINECONE_API_KEY)
    return pc.Index(PINECONE_INDEX_NAME)


def get_vector_store() -> PineconeVectorStore:
    embedding_model = get_embedding_model()
    return PineconeVectorStore(
        index_name=PINECONE_INDEX_NAME,
        embedding=embedding_model,
        pinecone_api_key=PINECONE_API_KEY,
    )


def _sanitize_metadata_for_pinecone(metadata: dict) -> dict:
    """Ensure metadata values conform to Pinecone supported scalar/list-of-str types."""
    clean = {}
    for k, v in metadata.items():
        if v is None:
            continue
        if isinstance(v, (str, int, float, bool)):
            clean[k] = v
        elif isinstance(v, list):
            clean[k] = [str(item) for item in v if item is not None]
        else:
            clean[k] = str(v)
    return clean


# Add Documents to Pinecone Vector Store
async def add_documents(chunks: list[Document], document_id: str, filename: str) -> list[str]:
    if not chunks:
        raise ValueError("No text chunks extracted from document")

    # Prevent stale chunks if the same document_id is re-ingested
    await delete_document_vectors(document_id, ignore_not_found=True)

    ids: list[str] = []
    sanitized_chunks: list[Document] = []

    for index, chunk in enumerate(chunks):
        meta = dict(chunk.metadata or {})
        meta["document_id"] = document_id
        meta["filename"] = filename
        meta["chunk_index"] = index

        chunk_id = f"{document_id}_chunk_{index}"
        ids.append(chunk_id)

        sanitized_chunks.append(
            Document(
                page_content=chunk.page_content,
                metadata=_sanitize_metadata_for_pinecone(meta),
            )
        )

    vector_store = get_vector_store()
    await vector_store.aadd_documents(
        documents=sanitized_chunks,
        ids=ids,
    )

    return ids


# Delete Documents from Pinecone Vector Store
async def delete_document_vectors(document_id: str, ignore_not_found: bool = False) -> None:
    index = _get_pinecone_index()

    # 1. Try ID-prefix listing + batch deletion (works on Serverless & avoids metadata-filter limits)
    deleted_by_prefix = False
    try:
        prefix = f"{document_id}_chunk_"
        for id_batch in index.list(prefix=prefix):
            batch_list = list(id_batch) if not isinstance(id_batch, list) else id_batch
            if batch_list:
                index.delete(ids=batch_list)
                deleted_by_prefix = True
    except Exception as list_err:
        # Some index types (e.g., pod-based) do not support list(prefix=...)
        print(f"Pinecone list(prefix) fallback to metadata filter: {list_err}")

    if deleted_by_prefix:
        return

    # 2. Try metadata-filter deletion (pod-based / supported serverless tiers)
    try:
        vector_store = get_vector_store()
        await vector_store.adelete(
            filter={"document_id": document_id},
        )
    except Exception as filter_err:
        err_str = str(filter_err).lower()
        if ignore_not_found and ("not found" in err_str or "404" in err_str):
            return
        if "not found" in err_str or "404" in err_str:
            return
        raise
