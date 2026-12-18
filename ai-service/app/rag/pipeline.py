from pathlib import Path

from app.service.file_service import download_pdf, delete_pdf_temp_file
from app.rag.loader import load_document
from app.rag.chunker import split_documents
from app.rag.vector_store import add_documents, delete_document_vectors
from app.graph.graph import rag_graph


# Upload (Ingest) a Document
async def ingest_document(file_url: str, document_id: str, filename: str) -> dict:
    """
    Load, chunk, embed, and store a document in Pinecone.
    """
    temp_file_path: Path | None = None

    try:
        temp_file_path = await download_pdf(file_url)
        documents = await load_document(temp_file_path)
        chunks = split_documents(documents)

        ids = await add_documents(
            chunks=chunks,
            document_id=document_id,
            filename=filename,
        )

        return {
            "status": "ingested",
            "document_id": document_id,
            "filename": filename,
            "ingested_chunks": len(ids),
            "ids": ids,
        }

    except Exception as error:
        print(f"Error ingest_document: {error}")
        raise

    finally:
        if temp_file_path is not None:
            delete_pdf_temp_file(temp_file_path)


async def delete_document(document_id: str) -> dict:
    try:
        await delete_document_vectors(document_id)
        return {
            "status": "deleted",
            "document_id": document_id,
        }
    except Exception as error:
        print(f"Error delete_document: {error}")
        raise


async def answer_question(
    question: str,
    document_id: str | None = None,
    chat_history: list[dict] | None = None,
) -> dict:
    try:
        initial_state = {
            "question": question,
            "rewritten_ques": None,
            "chat_history": chat_history or [],
            "document_id": document_id,
            "documents": [],
            "is_relevant": False,
            "rewrite_attempts": 0,
            "retrieval_scores": [],
            "answer": "",
            "sources": [],
        }

        result = await rag_graph.ainvoke(initial_state)

        return {
            "answer": result["answer"],
            "sources": result["sources"],
        }

    except Exception as error:
        print(f"Error answer_question: {error}")
        raise
