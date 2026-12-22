
import json
from pathlib import Path

metadata_path = Path("vector_store/chunks_metadata.json")

with open(metadata_path, "r", encoding="utf-8") as file:
    metadata = json.load(file)

records = metadata if isinstance(metadata, list) else metadata.get("chunks", [])

keywords = [
    "axis 3 gearbox",
    "upper arm rotational center",
    "underneath the motor attachment",
    "motor attachment",
]

print("\nSearching metadata for Axis 3 gearbox information...\n")

for i, record in enumerate(records):
    content = str(record.get("text", "")).lower()

    if any(keyword in content for keyword in keywords):
        print("=" * 70)
        print("Record:", i)
        print("Document:", record.get("document_name"))
        print("Document ID:", record.get("document_id"))
        print("PDF page:", record.get("pdf_page_number"))
        print("Controller scope:", record.get("controller_scope"))
        print("Text:\n", record.get("text"))
        print("=" * 70)
