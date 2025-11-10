import os
import json
import faiss
import numpy as np
from sentence_transformers import SentenceTransformer
from db import SessionLocal
import dotenv
from models import Chunk, VectorsMeta, Highlight, Note

dotenv.load_dotenv()


VECTORS_DIR = os.path.join(os.getenv("LIBRARY_PATH"), "vectors")
os.makedirs(VECTORS_DIR, exist_ok=True)


MODEL_NAME = "all-MiniLM-L6-v2"
model = SentenceTransformer(MODEL_NAME)


def embed_all_for_document(document_id):
    db = SessionLocal()
    # 1. Chunks
    chunks = db.query(Chunk).filter(Chunk.document_id == document_id).order_by(Chunk.chunk_index).all()
    chunk_texts = [c.text for c in chunks]
    chunk_embeddings = model.encode(chunk_texts, show_progress_bar=True, convert_to_numpy=True) if chunk_texts else np.zeros((0, model.get_sentence_embedding_dimension()))
    
    # 2. Highlights
    highlights = db.query(Highlight).filter(Highlight.document_id == document_id).all()
    highlight_texts = [h.text or h.note or "" for h in highlights]
    highlight_embeddings = model.encode(highlight_texts, show_progress_bar=True, convert_to_numpy=True) if highlight_texts else np.zeros((0, model.get_sentence_embedding_dimension()))
    
    # 3. Notes
    notes = db.query(Note).filter(Note.document_id == document_id).all()
    note_texts = [n.content for n in notes]
    note_embeddings = model.encode(note_texts, show_progress_bar=True, convert_to_numpy=True) if note_texts else np.zeros((0, model.get_sentence_embedding_dimension()))
    
    # 4. Combine all
    all_embeddings = np.concatenate([chunk_embeddings, highlight_embeddings, note_embeddings], axis=0)
    dim = model.get_sentence_embedding_dimension()
    index = faiss.IndexFlatL2(dim)
    if all_embeddings.shape[0] > 0:
        index.add(all_embeddings)
    
    # 5. Save FAISS index
    faiss_path = os.path.join(VECTORS_DIR, f"faiss_index_{document_id}.bin")
    faiss.write_index(index, faiss_path)
    
    # 6. Save vectors_meta
    vectors_meta = []
    idx = 0
    for c in chunks:
        vectors_meta.append({"type": "chunk", "chunk_id": c.id, "vector_index": idx})
        idx += 1
    for h in highlights:
        vectors_meta.append({"type": "highlight", "highlight_id": h.id, "vector_index": idx})
        idx += 1
    for n in notes:
        vectors_meta.append({"type": "note", "note_id": n.id, "vector_index": idx})
        idx += 1
    
    meta_path = os.path.join(VECTORS_DIR, f"vectors_meta_{document_id}.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(vectors_meta, f, ensure_ascii=False, indent=2)
    db.close()
    return {
        "faiss_index": faiss_path,
        "vectors_meta": meta_path,
        "vectors_count": len(vectors_meta)
    }