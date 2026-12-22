
import pymupdf
import os
import re

DOCUMENTS_DIR = "documents"

KEYWORDS = [
    "axis 1",
    "axis-1",
    "axis 2",
    "axis-2",
    "movement of axis",
    "rotation",
    "rotational"
]

for filename in os.listdir(DOCUMENTS_DIR):
    if not filename.lower().endswith(".pdf"):
        continue

    path = os.path.join(DOCUMENTS_DIR, filename)
    doc = pymupdf.open(path)

    print("\n" + "=" * 80)
    print("DOCUMENT:", filename)
    print("=" * 80)

    for page_number, page in enumerate(doc, start=1):
        page_text = page.get_text("text")
        lines = page_text.splitlines()

        for i, line in enumerate(lines):
            if any(keyword in line.lower() for keyword in KEYWORDS):
                start = max(0, i - 3)
                end = min(len(lines), i + 5)

                print(f"\nPDF PAGE: {page_number}")
                print("\n".join(lines[start:end]))
                print("-" * 50)

    doc.close()
