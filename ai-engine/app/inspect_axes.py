import pymupdf
from pathlib import Path

pdf_path = Path(
    "documents/3HAC035504 PM IRB 2600-en (2)(new).pdf"
)

doc = pymupdf.open(pdf_path)

terms = [
    "Calibration movement directions for all axes",
    "Synchronization marks and axis movement directions",
    "positive direction",
    "negative direction",
]

for term in terms:
    print("\n" + "=" * 70)
    print("SEARCH:", term)
    print("=" * 70)

    count = 0

    for page_no, page in enumerate(doc):
        text = page.get_text("text")

        if term.lower() in text.lower():
            print(f"\nPDF PAGE: {page_no + 1}")
            print(text[:4000])

            count += 1

            if count >= 5:
                break

    if count == 0:
        print("No matches found.")

doc.close()