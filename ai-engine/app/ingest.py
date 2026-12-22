
import pymupdf
import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DOCUMENTS_DIR = BASE_DIR / "documents"
OUTPUT_DIR = BASE_DIR / "processed"

OUTPUT_DIR.mkdir(exist_ok=True)

DOCUMENT_METADATA = {
    "3HAC035504": {
        "document_id": "3HAC035504-001",
        "revision": "AL",
        "controller_scope": ["IRC5", "OmniCore"]
    },
    "3HAC035959": {
        "document_id": "3HAC035959-001",
        "revision": "AG",
        "controller_scope": ["IRC5"]
    },
    "3HAC085909": {
        "document_id": "3HAC085909-001",
        "revision": "K",
        "controller_scope": ["OmniCore"]
    }
}


def extract_all_pdfs():

    pdf_files = list(DOCUMENTS_DIR.glob("*.pdf"))

    extracted_pages = []

    for pdf_path in pdf_files:

        print(f"\nProcessing: {pdf_path.name}")

        metadata = next(
            (
                value for key, value in DOCUMENT_METADATA.items()
                if key in pdf_path.name
            ),
            None
        )

        if metadata is None:
            print("Unknown document. Skipping.")
            continue

        try:
            with pymupdf.open(pdf_path) as document:

                extracted_count = 0

                for index, page in enumerate(document):

                    text = page.get_text("text").strip()

                    extracted_pages.append({
                        "robot_id": "ROBOT_001",
                        "robot_variant": "IRB 2600-20/1.65",
                        "document_id": metadata["document_id"],
                        "document_name": pdf_path.name,
                        "revision": metadata["revision"],
                        "controller_scope": metadata["controller_scope"],
                        "pdf_page_number": index + 1,
                        "text": text
                    })

                    if text:
                        extracted_count += 1

                print(f"Total PDF pages: {len(document)}")
                print(f"Pages with extracted text: {extracted_count}")

        except Exception as error:
            print(f"Error: {error}")

    output_file = OUTPUT_DIR / "extracted_pages.json"

    with open(output_file, "w", encoding="utf-8") as file:
        json.dump(extracted_pages, file, indent=2, ensure_ascii=False)

    print("\n========== EXTRACTION COMPLETE ==========")
    print(f"Total page records: {len(extracted_pages)}")
    print(f"Saved to: {output_file}")


if __name__ == "__main__":
    extract_all_pdfs()
