import os

from google import genai
from dotenv import load_dotenv
from langchain_groq import ChatGroq


load_dotenv()

DEFAULT_GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
DEFAULT_GROQ_REWRITE_MODEL = os.getenv("GROQ_REWRITE_MODEL", "openai/gpt-oss-20b")


def _get_groq_api_key() -> str:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise ValueError("GROQ_API_KEY is not configured")
    return api_key


def get_llm() -> ChatGroq:
    return ChatGroq(
        api_key=_get_groq_api_key(),
        model=DEFAULT_GROQ_MODEL,
        temperature=0,
    )


def get_rewrite_llm() -> ChatGroq:
    """
    Return the lightweight LLM used for query rewriting.
    """
    return ChatGroq(
        api_key=_get_groq_api_key(),
        model=DEFAULT_GROQ_REWRITE_MODEL,
        temperature=0,
        max_tokens=300,
    )


def get_gemini_client() -> genai.Client:
    """
    Return a Gemini client lazily.
    """
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("GEMINI_API_KEY is not configured")
    return genai.Client(api_key=api_key)
