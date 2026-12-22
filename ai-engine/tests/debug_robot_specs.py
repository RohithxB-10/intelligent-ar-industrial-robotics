
import sys
from pathlib import Path

# Add project root to Python path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.rag import ABBDocumentRetriever


def main():

    print("\nInitializing ABB Document Retriever...")

    retriever = ABBDocumentRetriever()

    # Questions to debug
    questions = [
        ("Where is the Axis 3 gearbox located?", "AXIS_03"),
        ("What is the reach of ABB IRB 2600-20/1.65?", None),
    ]

    # Run normal retrieval tests
    for question, component_id in questions:

        print("\n" + "=" * 80)
        print("QUESTION:", question)
        print("=" * 80)

        results = retriever.retrieve(
            question,
            robot_id="ROBOT_001",
            controller="OmniCore",
            component_id=component_id,
            top_k=100
        )

        if not results:
            print("No passages retrieved.")
            continue

        for i, result in enumerate(results, 1):

            print(f"\n--- Passage {i} ---")
            print("Document:", result.get("document_name", "N/A"))
            print("PDF Page:", result.get("pdf_page_number", "N/A"))
            print("Text:", result.get("text", "N/A"))

    # Specifically check Axis 3 gearbox location
    print("\n" + "=" * 80)
    print("CHECKING AXIS 3 GEARBOX LOCATION")
    print("=" * 80)

    gearbox_results = retriever.retrieve(
        "Where is the Axis 3 gearbox located?",
        robot_id="ROBOT_001",
        controller="OmniCore",
        component_id="AXIS_03",
        top_k=100
    )

    found = False

    for result in gearbox_results:

        text = result.get("text", "")

        if "upper arm rotational center" in text.lower():

            found = True

            print("\nEXACT PASSAGE FOUND!")
            print("Document:", result.get("document_name"))
            print("PDF Page:", result.get("pdf_page_number"))
            print("Text:", text)

    if not found:

        print("\nEXACT PASSAGE NOT FOUND IN TOP 100 RESULTS.")

    print("\n" + "=" * 80)
    print("DEBUGGING COMPLETED")
    print("=" * 80)


if __name__ == "__main__":
    main()
