
from rag import ABBDocumentRetriever

retriever = ABBDocumentRetriever()

questions = [
    "What is the function of Joint 1 in ABB IRB 2600?",
    "What is the function of Joint 2 in ABB IRB 2600?",
    "What is the function of Joint 3 in ABB IRB 2600?",
    "What is the function of Joint 4 in ABB IRB 2600?",
    "What is the function of Joint 5 in ABB IRB 2600?",
    "What is the function of Joint 6 in ABB IRB 2600?",
    "What is the function of the robot base?",
    "What is the function of the robot wrist?"
]

for question in questions:

    print("\n" + "=" * 65)
    print("QUESTION:", question)

    results = retriever.retrieve(
        question=question,
        robot_id="ROBOT_001",
        controller=None,
        top_k=3
    )

    if not results:
        print("No passages retrieved.")
        continue

    for index, result in enumerate(results, start=1):

        print(f"\nRESULT {index}")
        print("Document:", result["document_name"])
        print("PDF page:", result["pdf_page_number"])
        print("Similarity:", round(result["similarity_score"], 4))
        print("Evidence:")
        print(result["text"][:700])
