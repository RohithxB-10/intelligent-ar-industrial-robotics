
import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_FILE = BASE_DIR / "processed" / "extracted_pages.json"
OUTPUT_DIR = BASE_DIR / "processed"

CHUNK_SIZE = 1000
CHUNK_OVERLAP = 200


def create_chunks(text):

    chunks = []
    start = 0

    while start < len(text):

        end = min(start + CHUNK_SIZE, len(text))

        # Avoid cutting a word in the middle
        if end < len(text):
            split_position = text.rfind(" ", start, end)

            if split_position > start:
                end = split_position

        chunk = text[start:end].strip()

        if chunk:
            chunks.append(chunk)

        if end >= len(text):
            break

        start = max(start + 1, end - CHUNK_OVERLAP)

    return chunks


def process_documents():

    with open(INPUT_FILE, "r", encoding="utf-8") as file:
        pages = json.load(file)

    all_chunks = []

    for page in pages:

        if not page["text"].strip():
            continue

        page_chunks = create_chunks(page["text"])

        for index, chunk_text in enumerate(page_chunks):

            chunk_record = {
                "chunk_id": f"{page['document_id']}_P{page['pdf_page_number']}_C{index + 1}",
                "robot_id": page["robot_id"],
                "robot_variant": page["robot_variant"],
                "document_id": page["document_id"],
                "document_name": page["document_name"],
                "revision": page["revision"],
                "controller_scope": page["controller_scope"],
                "pdf_page_number": page["pdf_page_number"],
                "chunk_index": index + 1,
                "text": chunk_text
            }

            all_chunks.append(chunk_record)

    output_file = OUTPUT_DIR / "chunks.json"

    with open(output_file, "w", encoding="utf-8") as file:
        json.dump(all_chunks, file, indent=2, ensure_ascii=False)

    print("\n========== CHUNKING COMPLETE ==========")
    print(f"Total pages processed: {len(pages)}")
    print(f"Total chunks created: {len(all_chunks)}")
    print(f"Output saved to: {output_file}")


if __name__ == "__main__":
    process_documents()
