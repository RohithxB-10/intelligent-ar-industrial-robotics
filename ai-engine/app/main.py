
from rag import ABBDocumentRetriever
from evidence_validator import validate_evidence
from answer_generator import generate_answer


def main():

    print("=" * 60)
    print("       ABB IRB 2600 - AI TECHNICAL ASSISTANT")
    print("=" * 60)

    # Initialize the retrieval system once.
    print("\nInitializing RAG system...")

    retriever = ABBDocumentRetriever()

    print("\nAssistant is ready!")
    print("Ask questions about the ABB IRB 2600-20/1.65.")
    print("Type 'exit' to close the assistant.")

    while True:

        print("\n" + "-" * 60)

        question = input("\nEnter your question: ").strip()

        if question.lower() in ["exit", "quit"]:
            print("\nThank you for using ABB AI Technical Assistant!")
            break

        if not question:
            print("Please enter a valid question.")
            continue

        try:
            # Stage 1: Retrieve relevant document passages.
            print("\n[1/3] Retrieving ABB document evidence...")

            results = retriever.retrieve(
                question,
                robot_id="ROBOT_001",
                controller=None,
                top_k=10
            )

            print("\nDEBUG: Retrieved passages")

            for item in results:
                print("\nDocument:", item.get("document_name"))
                print("PDF page:", item.get("pdf_page_number"))
                print("Text:", item.get("text", "")[:500])

            # Stage 2: Validate the retrieved evidence.
            print("[2/3] Validating retrieved evidence...")

            validation = validate_evidence(
                question,
                results
            )

            print("Validation status:", validation["status"])

            # Stage 3: Generate the answer.
            print("[3/3] Generating response...")

            answer = generate_answer(validation)

            print("\n" + "=" * 60)
            print("                 AI RESPONSE")
            print("=" * 60)

            print("\n" + answer)

            print("\n" + "=" * 60)

        except Exception as error:
            print("\nAn error occurred while processing your question.")
            print("Error:", error)


if __name__ == "__main__":
    main()
