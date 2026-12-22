
import json
import faiss
import numpy as np

from pathlib import Path
from sentence_transformers import SentenceTransformer

# Project paths
BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_FILE = BASE_DIR / "processed" / "chunks.json"
VECTOR_DIR = BASE_DIR / "vector_store"

VECTOR_DIR.mkdir(exist_ok=True)

INDEX_FILE = VECTOR_DIR / "abb_irb2600.index"
METADATA_FILE = VECTOR_DIR / "chunks_metadata.json"

# Embedding model
MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"


def generate_embeddings():

    print("Loading document chunks...")

    with open(INPUT_FILE, "r", encoding="utf-8") as file:
        chunks = json.load(file)

    if not chunks:
        raise ValueError("No chunks found!")

    texts = [chunk["text"] for chunk in chunks]

    print(f"Total chunks: {len(texts)}")

    print("\nLoading embedding model...")
    model = SentenceTransformer(MODEL_NAME)

    print("\nGenerating embeddings...")

    embeddings = model.encode(
        texts,
        batch_size=32,
        show_progress_bar=True,
        convert_to_numpy=True,
        normalize_embeddings=True
    )

    embeddings = np.asarray(
        embeddings,
        dtype=np.float32
    )

    print("\nEmbedding shape:", embeddings.shape)

    # Create FAISS similarity index
    dimension = embeddings.shape[1]

    index = faiss.IndexFlatIP(dimension)

    index.add(embeddings)

    # Save vector index
    faiss.write_index(index, str(INDEX_FILE))

    # Save corresponding metadata
    with open(METADATA_FILE, "w", encoding="utf-8") as file:
        json.dump(chunks, file, indent=2, ensure_ascii=False)

    print("\n========== EMBEDDING COMPLETE ==========")
    print("Total vectors:", index.ntotal)
    print("Vector dimensions:", dimension)
    print("Index saved:", INDEX_FILE)
    print("Metadata saved:", METADATA_FILE)


if __name__ == "__main__":
    generate_embeddings()
