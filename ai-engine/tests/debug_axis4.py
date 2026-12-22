
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.rag import ABBDocumentRetriever

retriever = ABBDocumentRetriever()

questions = [
    ("Where is the Axis 3 gearbox located?", "AXIS_03"),
    ("What is the reach of ABB IRB 2600-20/1.65?", None),
]

for question, component_id in questions:
    print("\n" + "#" * 80)
    print("QUESTION:", question)
    print("#" * 80)

    results = retriever.retrieve(
        question,
        robot_id="ROBOT_001",
        controller="OmniCore",
        component_id=component_id,
        top_k=20
    )

    for i, passage in enumerate(results, start=1):
        print("\n" + "=" * 70)
        print("PASSAGE:", i)
        print("DOCUMENT:", passage.get("document_id"))
        print("PAGE:", passage.get("pdf_page_number"))
        print("CONTROLLER:", passage.get("controller_scope"))
        print("\nRETRIEVED TEXT:\n")
        print(passage.get("text", "NO TEXT FOUND"))
