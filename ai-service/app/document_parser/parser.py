import os
from pathlib import Path
from pypdf import PdfReader
from unstructured.documents.elements import Image, Table
from langchain_core.documents import Document

from app.document_parser.unstructured_parser import extract_pdf_elements, get_figure_caption
from app.document_parser.image_filter import should_describe_image
from app.document_parser.vision import describe_image


def _parse_pdf_with_pypdf_fallback(file_path: Path) -> list[Document]:
    """
    Page-by-page text extraction fallback using pypdf when unstructured hi_res
    cannot run (e.g., missing Poppler/Tesseract binaries or layout model cache).
    """
    reader = PdfReader(str(file_path))
    documents: list[Document] = []

    for page_index, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if not text:
            continue

        documents.append(
            Document(
                page_content=text,
                metadata={
                    "source": file_path.name,
                    "page": page_index,
                    "element_type": "NarrativeText",
                    "chunk_type": "text",
                    "element_index": page_index - 1,
                    "parser": "pypdf_fallback",
                },
            )
        )

    return documents


async def parse_pdf(file_path: str | Path) -> list[Document]:
    """
    Parse a PDF into LangChain Documents.
    Uses unstructured hi_res layout + VLM extraction when available,
    falling back gracefully to pypdf page extraction if hi_res fails or returns empty.
    """
    path = Path(file_path)
    strategy = os.getenv("PDF_PARSE_STRATEGY", "auto").strip().lower()

    if strategy == "pypdf":
        return _parse_pdf_with_pypdf_fallback(path)

    try:
        elements = extract_pdf_elements(path)
    except Exception as exc:
        print(f"Unstructured hi_res parsing unavailable ({exc}); falling back to pypdf.")
        return _parse_pdf_with_pypdf_fallback(path)

    documents: list[Document] = []

    for i, element in enumerate(elements):
        metadata = {
            "source": path.name,
            "page": element.metadata.page_number,
            "element_type": type(element).__name__,
            "chunk_type": "text",
            "element_index": i,
        }

        if isinstance(element, Image):
            metadata["chunk_type"] = "image"
            image_base64 = getattr(element.metadata, "image_base64", None)
            if not image_base64:
                continue

            caption = get_figure_caption(elements=elements, image_index=i)
            metadata["figure_caption"] = caption
            ocr_text = str(element).strip()

            if not should_describe_image(image=element, caption=caption):
                content = ocr_text
            else:
                try:
                    content = await describe_image(
                        image=element,
                        caption=caption,
                        image_text=ocr_text,
                    )
                except Exception as e:
                    print(f"Failed to describe image: {e}")
                    content = ocr_text

        elif isinstance(element, Table):
            metadata["chunk_type"] = "table"
            content = getattr(element.metadata, "text_as_html", str(element))

        else:
            content = str(element)

        content = content.strip()
        if not content or content.strip("_-• ") == "":
            continue

        documents.append(
            Document(
                page_content=content,
                metadata=metadata,
            )
        )

    if not documents:
        print("Unstructured returned 0 text elements; falling back to pypdf.")
        return _parse_pdf_with_pypdf_fallback(path)

    return documents
