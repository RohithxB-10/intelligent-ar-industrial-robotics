
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.rag import ABBDocumentRetriever
from app.evidence_validator import validate_evidence


TEST_CASES = [
    {
        "name": "Axis 3 gearbox location",
        "question": "Where is the Axis 3 gearbox located?",
        "component_id": "AXIS_03",
        "expected": {
            "fact_type": "gearbox_location",
            "axis_number": 3,
            "location_contains": "upper arm rotational center",
            "document_id": "3HAC035504-001",
            "revision": "AL",
            "pdf_page_number": 133,
        },
    },
    {
        "name": "Robot payload capacity",
        "question": "What is the maximum payload capacity of ABB IRB 2600-20/1.65?",
        "component_id": None,
        "expected": {
            "fact_type": "payload",
            "payload_kg": 20.0,
            "document_id": "3HAC085909-001",
            "revision": "K",
            "pdf_page_number": 74,
        },
    },
    {
        "name": "Robot reach",
        "question": "What is the reach of ABB IRB 2600-20/1.65?",
        "component_id": None,
        "expected": {
            "fact_type": "reach",
            "reach_m": 1.65,
            "document_id": "3HAC085909-001",
            "revision": "K",
            "pdf_page_number": 74,
        },
    },
]


def check_evidence(evidence, expected):
    errors = []

    for field, expected_value in expected.items():
        if field == "location_contains":
            actual_value = evidence.get("location")

            if expected_value.lower() not in str(actual_value).lower():
                errors.append(
                    f"Location mismatch: expected text containing "
                    f"'{expected_value}', got '{actual_value}'"
                )
        else:
            actual_value = evidence.get(field)

            if isinstance(expected_value, (int, float)) and not isinstance(expected_value, bool):
                try:
                    if float(actual_value) != float(expected_value):
                        errors.append(
                            f"{field}: expected {expected_value}, got {actual_value}"
                        )
                except (TypeError, ValueError):
                    errors.append(
                        f"{field}: expected {expected_value}, got {actual_value}"
                    )
            elif actual_value != expected_value:
                errors.append(
                    f"{field}: expected {expected_value}, got {actual_value}"
                )

    return errors


def main():
    print("\nInitializing ABB Robot Specification Tests...")

    retriever = ABBDocumentRetriever()

    passed = 0
    failed = 0

    for test in TEST_CASES:
        print("\n" + "=" * 70)
        print("TEST:", test["name"])
        print("QUESTION:", test["question"])
        print("=" * 70)

        results = retriever.retrieve(
            question=test["question"],
            robot_id="ROBOT_001",
            controller="OmniCore",
            component_id=test["component_id"],
            top_k=10,
        )

        validation = validate_evidence(test["question"], results)
        print("STATUS:", validation["status"])

        if validation["status"] != "VERIFIED_DOCUMENTARY_EVIDENCE":
            print("FAIL: No verified documentary evidence.")
            failed += 1
            continue

        verified_evidence = validation.get("verified_evidence", [])
        expected = test["expected"]

        matching_evidence = [
            item for item in verified_evidence
            if item.get("fact_type") == expected["fact_type"]
        ]

        if not matching_evidence:
            print("FAIL: Expected evidence type not found.")
            failed += 1
            continue

        errors = check_evidence(matching_evidence[0], expected)

        if errors:
            print("FAIL: Evidence assertions failed.")
            for error in errors:
                print(" -", error)
            failed += 1
        else:
            print("PASS: Expected values and source details verified.")
            passed += 1

    print("\n" + "=" * 70)
    print("ABB ROBOT SPECIFICATION TEST SUMMARY")
    print("=" * 70)
    print("TOTAL TESTS:", len(TEST_CASES))
    print("PASSED:", passed)
    print("FAILED:", failed)

    if failed == 0:
        print("\nALL TESTS PASSED!")
    else:
        print("\nSOME TESTS FAILED.")

    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
