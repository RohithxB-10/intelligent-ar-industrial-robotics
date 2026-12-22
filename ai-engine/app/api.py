
import re

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.rag import ABBDocumentRetriever
from app.evidence_validator import validate_evidence
from app.answer_generator import generate_answer


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

ROBOT_ID = "ROBOT_001"
ROBOT_VARIANT = "IRB 2600-20/1.65"
CONTROLLER = "OmniCore"

app = FastAPI(
    title="ABB IRB 2600 AI Technical Assistant",
    description="RAG-based technical documentation assistant",
    version="1.0.0"
)

# Allow Android application to communicate with the API.
# For development only; restrict origins before production.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

retriever = None


# --------------------------------------------------
# REQUEST MODEL
# --------------------------------------------------

class QuestionRequest(BaseModel):
    question: str = Field(min_length=3)
    component_id: str | None = None


# --------------------------------------------------
# HELPER FUNCTIONS
# --------------------------------------------------

def get_retriever():

    global retriever

    if retriever is None:
        retriever = ABBDocumentRetriever()

    return retriever


def extract_component_id(question):

    match = re.search(
        r"\baxis\s*([1-6])\b",
        question,
        re.IGNORECASE
    )

    if match:
        axis_number = int(match.group(1))
        return f"AXIS_0{axis_number}"

    return None


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.get("/health")
def health_check():

    return {
        "status": "online",
        "robot": ROBOT_VARIANT,
        "controller": CONTROLLER,
        "retriever_initialized": retriever is not None
    }


# --------------------------------------------------
# ASK QUESTION
# --------------------------------------------------

@app.post("/ask")
def ask_question(request: QuestionRequest):

    question = request.question.strip()

    if not question:
        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty."
        )

    try:

        component_id = (
            request.component_id
            or extract_component_id(question)
        )

        rag = get_retriever()

        # Retrieve OmniCore documentary evidence.
        results = rag.retrieve(
            question,
            robot_id=ROBOT_ID,
            controller=CONTROLLER,
            component_id=component_id,
            top_k=10
        )

        # Validate retrieved evidence.
        validation = validate_evidence(
            question,
            results
        )

        # Generate the final answer.
        answer = generate_answer(validation)

        return {
            "robot": ROBOT_VARIANT,
            "controller": CONTROLLER,
            "question": question,
            "component_id": component_id,
            "status": validation.get("status"),
            "answer": answer,
            "sources": validation.get(
                "verified_evidence", []
            )
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Error processing question: {str(error)}"
        )
