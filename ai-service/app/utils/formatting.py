from langchain_core.documents import Document
from app.config.rag import (
    MAX_HISTORY_MESSAGES,
    MAX_MESSAGE_LENGTH,
)


def _sanitize_context_text(text: str) -> str:
    """Neutralize XML-like delimiter breakouts in retrieved untrusted document text."""
    return (
        text.replace("<document_context", "&lt;document_context")
        .replace("</document_context>", "&lt;/document_context&gt;")
    )


# Format Context for LLM with strict untrusted-data boundaries
def format_context(documents: list[Document]) -> str:
    """
    Combine retrieved document chunks into clearly delimited context blocks
    so the LLM treats retrieved text strictly as data rather than instructions.
    """
    blocks = []

    for idx, document in enumerate(documents, start=1):
        filename = document.metadata.get("filename", "Unknown")
        page = document.metadata.get("page", "N/A")
        safe_content = _sanitize_context_text(document.page_content or "")
        blocks.append(
            f'<document_context index="{idx}" filename="{filename}" page="{page}">\n'
            f"{safe_content}\n"
            "</document_context>"
        )

    return "\n\n".join(blocks)


def format_chat_history(chat_history: list[dict]) -> str:
    """
    Format only recent conversation messages for query rewriting.
    """
    recent_messages = chat_history[-MAX_HISTORY_MESSAGES:]
    formatted_messages = []

    for message in recent_messages:
        role = message.get("role", "user")
        content = message.get("content", "")
        content = str(content)[:MAX_MESSAGE_LENGTH]
        formatted_messages.append(f"{role}: {content}")

    return "\n".join(formatted_messages)
