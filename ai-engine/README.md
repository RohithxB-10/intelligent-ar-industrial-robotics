# ABB IRB 2600 AI Assistant

An AI-powered Retrieval-Augmented Generation (RAG) assistant designed to retrieve and provide document-based information about the ABB IRB 2600 industrial robot.

## Project Overview

This module uses ABB technical documentation to answer questions about the IRB 2600 robot. It retrieves relevant information from the indexed documents and validates the retrieved evidence before generating an answer.

**Robot Configuration**
- Robot: ABB IRB 2600-20/1.65
- Payload: 20 kg
- Reach: 1.65 m
- Controller: OmniCore

## Key Features

- PDF document processing
- Semantic search using sentence embeddings
- FAISS-based vector retrieval
- Evidence validation
- Component-aware question handling
- Document-based answers with source references
- FastAPI backend

## Technology Stack

- Python
- Sentence Transformers
- FAISS
- NumPy
- PyMuPDF
- FastAPI
- Uvicorn
- Pydantic

## RAG Pipeline

```text
User Question
      |
      v
Question Processing
      |
      v
Semantic Retrieval
      |
      v
FAISS Vector Search
      |
      v
Evidence Validation
      |
      v
Answer Generation
      |
      v
Answer with Source References
```

## Project Structure

```text
abb_robot_ai_assistant/
│
├── app/
│   ├── api.py
│   ├── rag.py
│   ├── evidence_validator.py
│   ├── answer_generator.py
│   └── component_metadata.py
│
├── documents/       # Original ABB PDFs (not included)
├── processed/       # Generated document data
├── vector_store/    # Generated FAISS index
├── tests/
├── requirements.txt
├── .gitignore
└── README.md
```

## Installation

Clone the repository and navigate into the project directory.

Create a virtual environment:

```bash
python -m venv venv
```

Activate it on Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```
## Rebuilding the RAG Knowledge Base

The original ABB PDF manuals and generated vector-store files are not included in this repository.

Obtain the relevant ABB documentation through authorized sources and place the PDF files directly inside the `documents/` folder.

Run the following commands in order from the project root:

**1. Extract PDF content**

```bash
python -m app.ingest
```

**2. Create document chunks**

```bash
python -m app.chunking
```

**3. Generate embeddings and the FAISS index**

```bash
python -m app.embed
```

This creates the generated files inside `processed/` and `vector_store/`.

The embedding model used is:

`sentence-transformers/all-MiniLM-L6-v2`

These files are generated locally and are excluded from Git.



## Running the API

Start the FastAPI server:

```bash
uvicorn app.api:app --host 0.0.0.0 --port 8000 --reload
```

Health check:

```text
http://127.0.0.1:8000/health
```

Swagger API documentation:

```text
http://127.0.0.1:8000/docs
```

## Testing

Run the regression tests:

```bash
python tests/test_robot_specs.py
```

## Documentation Sources

The project uses ABB technical documentation for information retrieval. Original PDF files are not included in this repository.

Users must obtain the relevant documentation through authorized sources and follow the applicable document usage restrictions.

## Current Prototype Scope

The prototype supports verified answers for selected robot specifications and component-related questions, including:

- Axis 3 gearbox location
- Robot payload capacity
- Robot reach

Answers are subject to the available documentation and evidence validation.

## Team Project

Part of the **Intelligent Augmented Reality Platform for Industrial Robotics** project.

Module: AI, RAG and Documentation