
import sys
from pathlib import Path

# Add project root to Python import path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.rag import ABBDocumentRetriever
from app.evidence_validator import validate_evidence


def main():
    retriever = ABBDocumentRetriever()

    questions = [
        "What type of motion does Axis 1 perform?",
        "What type of motion does Axis 2 perform?",
        "What type of motion does Axis 3 perform?",
        "What type of motion does Axis 4 perform?",
        "What type of motion does Axis 5 perform?",
        "What type of motion does Axis 6 perform?"
    ]

    for i, question in enumerate(questions, start=1):
        print(f"\n{'=' * 55}")
        print(f"QUESTION: {question}")

        results = retriever.retrieve(
            question,
            robot_id="ROBOT_001",
            controller="OmniCore",
            component_id=f"AXIS_0{i}",
            top_k=10
        )

        validation = validate_evidence(question, results)

        print("STATUS:", validation["status"])

        for evidence in validation["verified_evidence"]:
            print("AXIS:", evidence.get("axis_number"))
            print("MOTION:", evidence.get("motion_type"))
            print("RANGE:", evidence.get("working_range"))
            print("PAGE:", evidence.get("pdf_page_number"))

            # Print complete source details for Axis 4
            if i == 4:
                print("\nFULL EVIDENCE RECORD:")
                print(evidence)

    print(f"\n{'=' * 55}")
    print("AXIS VALIDATION TEST COMPLETED.")


if __name__ == "__main__":
    main()
