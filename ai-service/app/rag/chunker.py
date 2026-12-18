from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter


def split_documents(documents: list[Document]) -> list[Document]:
    """
    Consolidate and Contextualize document splitting (Zero Data Loss):

    1. Structural Merging: Accumulate contiguous text elements into running section
       buffers while tracking exact character offsets per element so each produced
       chunk retains the accurate page number of the text it actually starts in.
    2. Context-Aware Grouping: Track active Title/Header elements and prepend
       'Header: <title>\\n\\n' to subsequent consolidated text chunks.
    3. Smart Chunking: RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200).
    4. Preserve Image/Table Chunks: Keep Image (VLM descriptions) and Table chunks intact.
    """

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=200,
        separators=["\n\n", "\n", ". ", " ", ""],
    )

    chunks: list[Document] = []
    active_header: str | None = None
    current_group_docs: list[Document] = []

    def resolve_page_for_offset(spans: list[tuple[int, int, dict]], start_offset: int, end_offset: int):
        """Return (primary_page, pages_list, primary_source) for a character span."""
        overlapping_pages = []
        primary_page = None
        primary_source = None

        for span_start, span_end, meta in spans:
            if span_end <= start_offset:
                continue
            if span_start >= end_offset:
                break
            page = meta.get("page")
            if primary_page is None and page is not None:
                primary_page = page
            if primary_source is None and meta.get("source") is not None:
                primary_source = meta.get("source")
            if page is not None and page not in overlapping_pages:
                overlapping_pages.append(page)

        if primary_page is None and spans:
            primary_page = spans[0][2].get("page")
        if primary_source is None and spans:
            primary_source = spans[0][2].get("source")

        return primary_page, overlapping_pages, primary_source

    def flush_current_group():
        nonlocal current_group_docs, active_header, chunks

        if not current_group_docs:
            return

        parts: list[str] = []
        spans: list[tuple[int, int, dict]] = []
        cursor = 0

        for doc in current_group_docs:
            text = (doc.page_content or "").strip()
            if not text:
                continue
            if parts:
                cursor += 2  # account for "\n\n" separator
            start_idx = cursor
            end_idx = start_idx + len(text)
            parts.append(text)
            spans.append((start_idx, end_idx, doc.metadata))
            cursor = end_idx

        if not parts:
            current_group_docs = []
            return

        combined_text = "\n\n".join(parts)
        split_texts = splitter.split_text(combined_text)

        search_cursor = 0
        for text_segment in split_texts:
            idx = combined_text.find(text_segment, max(0, search_cursor - 200))
            if idx == -1:
                idx = combined_text.find(text_segment)
            if idx == -1:
                idx = search_cursor

            seg_end = idx + len(text_segment)
            search_cursor = idx + 1

            page, pages, source = resolve_page_for_offset(spans, idx, seg_end)

            chunk_meta = dict(spans[0][2])
            if source is not None:
                chunk_meta["source"] = source
            if page is not None:
                chunk_meta["page"] = page
            if pages:
                chunk_meta["pages"] = [str(p) for p in pages]
            chunk_meta["element_type"] = "Text"
            chunk_meta["chunk_type"] = "text"
            if active_header:
                chunk_meta["header"] = active_header

            if active_header:
                content = f"Header: {active_header}\n\n{text_segment}"
            else:
                content = text_segment

            chunks.append(
                Document(
                    page_content=content,
                    metadata=chunk_meta,
                )
            )

        current_group_docs = []

    for doc in documents:
        element_type = doc.metadata.get("element_type", "")

        if element_type == "Table":
            flush_current_group()
            chunks.append(doc)
            continue

        if element_type == "Image":
            flush_current_group()
            chunks.append(doc)
            continue

        if element_type in ("Title", "Header", "Headline"):
            flush_current_group()
            header_text = (doc.page_content or "").strip()
            if header_text:
                active_header = header_text
            continue

        current_group_docs.append(doc)

    flush_current_group()

    # If a trailing header had no following body text, preserve it so zero data is lost
    if active_header and not any(active_header in c.page_content for c in chunks):
        chunks.append(
            Document(
                page_content=f"Header: {active_header}",
                metadata={"element_type": "Text", "chunk_type": "text", "header": active_header},
            )
        )

    return chunks
