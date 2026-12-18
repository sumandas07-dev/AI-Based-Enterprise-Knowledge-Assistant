from app.graph.state import RAGState
from app.rag.retriever import retrieve_documents
from app.config.rag import (
    MIN_RELEVANCE_SCORE,
    MIN_RELEVANT_CHUNKS,
    MAX_REWRITE_ATTEMPTS,
)
from app.utils.formatting import format_chat_history, format_context
from app.llm.prompts import QUERY_REWRITE_PROMPT, RAG_PROMPT
from app.llm.model import get_rewrite_llm, get_llm


# Retrieve Node
async def retrieve_node(state: RAGState) -> dict:
    """
    Retrieve relevant document chunks from Pinecone.
    """
    question = state["question"]
    rewritten_ques = state.get("rewritten_ques")
    document_id = state.get("document_id")

    search_query = rewritten_ques or question

    result_documents = await retrieve_documents(
        query=search_query,
        document_id=document_id,
    )

    documents = []
    scores = []
    for doc, score in result_documents:
        documents.append(doc)
        scores.append(float(score))

    return {
        "documents": documents,
        "retrieval_scores": scores,
    }


# Grade Documents Node
async def grade_documents_node(state: RAGState) -> dict:
    """
    Determine whether enough relevant document chunks
    were retrieved to answer the question.
    """
    documents = state.get("documents", [])
    scores = state.get("retrieval_scores", [])

    if not documents or not scores:
        return {
            "is_relevant": False,
            "documents": [],
            "retrieval_scores": [],
        }

    relevant_documents = []
    relevant_scores = []

    for document, score in zip(documents, scores):
        if score >= MIN_RELEVANCE_SCORE:
            relevant_documents.append(document)
            relevant_scores.append(score)

    is_relevant = len(relevant_documents) >= MIN_RELEVANT_CHUNKS

    return {
        "documents": relevant_documents,
        "retrieval_scores": relevant_scores,
        "is_relevant": is_relevant,
    }


# Query Rewrite Node
async def rewrite_query_node(state: RAGState) -> dict:
    """
    Rewrite a context-dependent question into a standalone
    search query using recent conversation history.
    """
    question = state["question"]
    chat_history = state.get("chat_history", [])
    rewrite_attempts = state.get("rewrite_attempts", 0)

    if rewrite_attempts >= MAX_REWRITE_ATTEMPTS:
        return {}

    if not chat_history:
        return {
            "rewrite_attempts": rewrite_attempts + 1,
        }

    formatted_history = format_chat_history(chat_history)

    prompt = QUERY_REWRITE_PROMPT.invoke({
        "chat_history": formatted_history,
        "question": question,
    })

    llm = get_rewrite_llm()
    response = await llm.ainvoke(prompt)
    rewritten_ques = response.content.strip()

    if not rewritten_ques:
        return {
            "rewrite_attempts": rewrite_attempts + 1,
        }

    return {
        "rewritten_ques": rewritten_ques,
        "rewrite_attempts": rewrite_attempts + 1,
    }


# Answer Generation Node
async def generate_answer_node(state: RAGState) -> dict:
    """
    Generate the final answer using the retrieved documents.
    """
    question = state["question"]
    rewrite_ques = state.get("rewritten_ques")
    documents = state.get("documents", [])

    answer_question = rewrite_ques or question
    context = format_context(documents)

    prompt = RAG_PROMPT.invoke({
        "context": context,
        "question": answer_question,
    })

    llm = get_llm()
    response = await llm.ainvoke(prompt)

    return {
        "answer": response.content,
    }


# Build Sources Node
async def build_sources_node(state: RAGState) -> dict:
    """
    Build unique source citations with actual relevance scores and excerpts
    from the retrieved documents used to generate the answer.
    """
    documents = state.get("documents", [])
    scores = state.get("retrieval_scores", [])

    sources_by_key: dict[tuple, dict] = {}

    for index, document in enumerate(documents):
        document_id = document.metadata.get("document_id")
        filename = document.metadata.get("filename")
        raw_page = document.metadata.get("page")
        page = int(raw_page) if isinstance(raw_page, (int, float)) else raw_page
        score = scores[index] if index < len(scores) else None

        excerpt = (document.page_content or "").strip()
        if len(excerpt) > 350:
            excerpt = excerpt[:347].rstrip() + "..."

        source_key = (document_id, page)
        existing = sources_by_key.get(source_key)

        if existing is None or (
            score is not None
            and (existing.get("relevanceScore") is None or score > existing["relevanceScore"])
        ):
            sources_by_key[source_key] = {
                "document_id": document_id,
                "filename": filename,
                "page": page if page is not None else None,
                "relevanceScore": round(float(score), 4) if score is not None else None,
                "preview": excerpt,
            }

    return {
        "sources": list(sources_by_key.values()),
    }


# Fallback Node
async def fallback_node(state: RAGState) -> dict:
    """
    Return a safe fallback response when no relevant
    information is found in the knowledge base.
    """
    return {
        "answer": (
            "I couldn't find enough relevant information "
            "in the available documents to answer this question."
        ),
        "sources": [],
    }
