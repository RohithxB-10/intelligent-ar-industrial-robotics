
from rag import ABBDocumentRetriever

retriever = ABBDocumentRetriever()

for axis_number in range(1, 7):

    component_id = f"AXIS_{axis_number:02d}"

    question = f"What technical information is available about Axis {axis_number}?"

    print("\n" + "=" * 65)
    print("TESTING:", component_id)
    print("=" * 65)

    results = retriever.retrieve(
        question=question,
        robot_id="ROBOT_001",
        controller=None,
        component_id=component_id,
        top_k=5
    )

    if not results:
        print("No relevant passages found.")
        continue

    for result in results:

        print("\nDocument:", result["document_name"])
        print("PDF Page:", result["pdf_page_number"])
        print("Component Match:", result["component_match"])
        print("Text:", result["text"][:350])
