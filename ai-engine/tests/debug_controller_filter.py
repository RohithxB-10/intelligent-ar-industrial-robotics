
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.rag import ABBDocumentRetriever

retriever = ABBDocumentRetriever()

question = "Where is the Axis 3 gearbox located?"

for top_k in [10, 100]:

    print("\n" + "=" * 60)
    print("TOP_K:", top_k)
    print("=" * 60)

    results = retriever.retrieve(
        question=question,
        robot_id="ROBOT_001",
        controller="OmniCore",
        component_id="AXIS_03",
        top_k=top_k
    )

    for rank, item in enumerate(results, start=1):
        text = item.get("text", "")

        if "upper arm rotational center" in text.lower():
            print("\nEXACT PASSAGE FOUND!")
            print("RANK:", rank)
            print("PAGE:", item.get("pdf_page_number"))
            print("TEXT:", text)
