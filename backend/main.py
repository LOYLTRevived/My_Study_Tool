from annotated_types import doc as annotated_doc
from fastapi import FastAPI, UploadFile, File, Query, Body, HTTPException
from typing import List, Optional
import numpy as np
import faiss
import json
from sentence_transformers import SentenceTransformer
from models import Chunk, Highlight, VectorsMeta, Document, Note, Bookmark, Progress, Link
from db import SessionLocal
import os
from dotenv import load_dotenv
from sqlalchemy.orm import Session
from db import SessionLocal
from models import Document, Chunk, Note, Bookmark, Highlight
from extract_and_chunk import extract_text, chunk_text, export_chunks_to_json
from embedding import embed_all_for_document
import string
from numpy.linalg import norm
from pydantic import BaseModel
from models import Progress
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from PyPDF2 import PdfReader
from crud import create_note, create_bookmark
from datetime import datetime
import re
import shutil
import logging


# ------- CONFIG ----------

LIBRARY_PATH = os.getenv("LIBRARY_PATH")


MODEL_NAME = "all-MiniLM-L6-v2"
model = SentenceTransformer(MODEL_NAME)
VECTORS_DIR = os.path.join(LIBRARY_PATH, "vectors")


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger(__name__)



load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)



def preprocess(text):
    return text.lower().translate(str.maketrans('', '', string.punctuation)).strip()

def cosine_sim(a, b):
    return np.dot(a, b) / (norm(a) * norm(b) + 1e-8)

class LastReadUpdate(BaseModel):
    document_id: int

class BoundingBox(BaseModel):
    x: float
    y: float
    width: float
    height: float

class Position(BaseModel):
    page: int
    bounding_boxes: List[BoundingBox]

class HighlightCreate(BaseModel):
    document_id: int
    start_char: int
    end_char: int
    color: str = "FFFF00"
    note: str = ""
    tags: str = ""
    position: Position
    highlight_context: Optional[str] = None

class NoteCreate(BaseModel):
    document_id: int
    content: str
    page_number: Optional[int] = None
    highlight_id: Optional[int] = None
    tags: str = ""

class LinkCreate(BaseModel):
    target_type: str
    target_id: int
    name: str = ""                # <-- Add this
    document_id: int = None 
    target_document_id: int = None
    position: dict = None


class BookmarkCreate(BaseModel):
    document_id: int
    page_number: int
    label: Optional[str] = None


class ProgressUpdate(BaseModel):
    document_id: int
    last_read_page: int

class DeleteHighlightRequest(BaseModel):
    highlight_id: int


class DeleteNotesRequest(BaseModel):
    note_ids: list[int]

@app.post("/delete_notes")
def delete_notes(request: DeleteNotesRequest):
    db = SessionLocal()
    for note_id in request.note_ids:
        note = db.query(Note).filter(Note.id == note_id).first()
        if note:
            db.delete(note)
    db.commit()
    db.close()
    return {"status": "ok", "deleted": request.note_ids}


class DeleteLinkRequest(BaseModel):
    link_id: int

@app.post("/delete_link")
def delete_link(request: DeleteLinkRequest):
    db = SessionLocal()
    link = db.query(Link).filter(Link.id == request.link_id).first()
    if not link:
        db.close()
        raise HTTPException(status_code=404, detail=f"Link with ID {request.link_id} not found.")
    db.delete(link)
    db.commit()
    db.close()
    return {"status": "ok", "message": f"Link {request.link_id} deleted successfully."}


@app.get("/links/{document_id}")
def get_links(document_id: int):
    db = SessionLocal()
    links = db.query(Link).filter(Link.document_id == document_id).all()
    db.close()
    return [
        {
            "id": l.id,
            "target_type": l.target_type,
            "target_id": l.target_id,
            "name": l.name,
            "document_id": l.document_id,
            "created_at": l.created_at.isoformat() if l.created_at else None,
            "position": l.position,
            "target_document_id": l.target_document_id 
        }
        for l in links
    ]



@app.post("/note")
def create_note(payload: NoteCreate):
    print("Received note payload", payload.dict())
    db = SessionLocal()
    note = Note(
        document_id=payload.document_id,
        content=payload.content,
        page_number=payload.page_number,
        highlight_id=payload.highlight_id,
        tags=payload.tags,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    db.close()
    return {"status": "ok", "note_id": note.id}

@app.get("/notes/{document_id}")
def get_notes(document_id: int):
    db = SessionLocal()
    notes = db.query(Note).filter(Note.document_id == document_id).all()
    db.close()
    return [
        {
            "id": n.id,
            "content": n.content,
            "page_number": n.page_number,
            "tags": n.tags,
            "highlight_id": n.highlight_id,
            "created_at": n.created_at.isoformat() if n.created_at else None,
        }
        for n in notes
    ]

@app.post("/bookmarks")
def create_bookmark(payload: create_bookmark):
    db = SessionLocal()
    bookmark = Bookmark(
        document_id=payload.document_id,
        page_number=payload.page_number,
        label=payload.label,
    )
    db.add(bookmark)
    db.commit()
    db.refresh(bookmark)
    db.close()
    return {"status": "ok", "bookmark_id": bookmark.id}


@app.get("/bookmarks/{document_id}")
def get_bookmarks(document_id: int):
    db = SessionLocal()
    bookmarks = db.query(Bookmark).filter(Bookmark.document_id == document_id).all()
    db.close()
    return [
        {
            "id": b.id,
            "page_number": b.page_number,
            "label": b.label,
            "created_at": b.created_at.isoformat() if b.created_at else None,
        }
        for b in bookmarks
    ]


@app.post("/update_last_read")
def update_last_read(payload: LastReadUpdate):
    db = SessionLocal()
    progress = db.query(Progress).filter(Progress.document_id == payload.document_id).first()
    if not progress:
        progress = Progress(document_id=payload.document_id, page_number=0, percent=0, updated_at=datetime.utcnow())
        db.add(progress)
    else:
        progress.updated_at = datetime.utcnow()
    db.commit()
    db.close()
    return {"status": "ok", "document_id": payload.document_id}


@app.get("/document/{document_id}/file")
def get_document_file(document_id: int):
    db = SessionLocal()
    doc = db.query(Document).filter(Document.id == document_id).first()
    db.close()
    if not doc or not doc.path or not os.path.exists(doc.path):
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(doc.path, media_type="application/pdf")

@app.post("/edit_highlight")
def edit_highlight(
    highlight_id: int = Body(...), 
    note: str = Body(""), 
    note_id: int = Body(None),
    tags: str = Body(""),
    link: str = Body(""),
    color: str = Body("#FFFF00"),
    position: Optional[dict] = Body(None)
):
    db = SessionLocal()
    hl = db.query(Highlight).filter(Highlight.id == highlight_id).first()
    if not hl:
        db.close()
        raise HTTPException(status_code=404, detail=f"Highlight with ID {highlight_id} not found")

    if note_id:
        hl.note_id = note_id

    hl.tags = tags
    hl.color = color
    if position:
        hl.position = position
    
    if note:
        if note and hl.note_id:
            note_obj = db.query(Note).filter(Note.id == hl.note_id).first()
            if note_obj:
                note_obj.content = note
        else:
            new_note = Note(
                document_id=hl.document_id,
                content=note,
                page_number=hl.position["page"] if hl.position else None,
                highlight_id=hl.id,
                tags=tags,
            )
            db.add(new_note)
            db.commit()
            db.refresh(new_note)
            hl.note_id = new_note.id
            

    db.commit()
    db.close()
    return {"status": "ok"}

@app.post("/delete_highlight")
def delete_highlight(request: DeleteHighlightRequest):
    highlight_id = request.highlight_id
    print(f"Received highlight_id: {highlight_id}")  # Debugging log
    db = SessionLocal()
    hl = db.query(Highlight).filter(Highlight.id == highlight_id).first()
    if not hl:
        db.close()
        raise HTTPException(status_code=404, detail=f"Highlight with ID {highlight_id} not found.")

    db.delete(hl)
    db.commit()
    db.close()
    return {"status": "ok", "message": f"Highlight {highlight_id} deleted successfully."}

@app.get("/documents")
def list_documents():
    db = SessionLocal()
    docs = db.query(Document).all()
    results = []
    for doc in docs:
        progress = db.query(Progress).filter(Progress.document_id == doc.id).first()
        results.append({
            "id": doc.id,
            "title": doc.title,
            "path": doc.path,
            "progress_percent": progress.percent if progress else 0,
            "last_read_date": progress.updated_at.isoformat() if progress and progress.updated_at else None,
            "last_read_page": progress.page_number if progress else 1,
        })
    db.close()
    return {"documents": results}


@app.post("/progress")
def update_progress(payload: ProgressUpdate):
    db = SessionLocal()
    doc = db.query(Document).filter(Document.id == payload.document_id).first()
    if not doc or not os.path.exists(doc.path):
        db.close()
        return {"status": "error", "detail": "Document not found"}
    num_pages = len(PdfReader(doc.path).pages)
    percent = 0
    if num_pages > 1:
        percent = min(100, 100 * (payload.last_read_page - 1) / (num_pages - 1))
    elif num_pages == 1 and payload.last_read_page == 1:
        percent = 100

    # Upsert progress
    progress = db.query(Progress).filter(Progress.document_id == payload.document_id).first()
    if not progress:
        progress = Progress(
            document_id=payload.document_id,
            page_number=payload.last_read_page,
            percent=percent,
            updated_at=datetime.utcnow(),
        )
        db.add(progress)
    else:
        progress.page_number = payload.last_read_page
        progress.percent = percent
        progress.updated_at = datetime.utcnow()
    db.commit()
    db.close()
    return {"status": "ok", "document_id": payload.document_id, "last_read_page": payload.last_read_page, "percent": percent}



@app.post("/link")
def create_link(payload: LinkCreate):
    db = SessionLocal()
    link = Link(
        target_type=payload.target_type,
        target_id=payload.target_id,
        name=payload.name,                # <-- Add this
        document_id=payload.document_id,
        target_document_id=payload.target_document_id,
        position=payload.position, 
    )
    db.add(link)
    db.commit()
    db.refresh(link)
    link_id = link.id
    db.close()
    return {"status": "ok", "link_id": link_id}


@app.get("/highlights/{document_id}")
def get_highlights(document_id: int):
    db = SessionLocal()
    highlights = db.query(Highlight).filter(Highlight.document_id == document_id).all()
    doc = db.query(Document).filter(Document.id == document_id).first()
    results = []
    for h in highlights:
        note_content = ""
        if h.note_id:
            note_obj = db.query(Note).filter(Note.id == h.note_id).first()
            if note_obj:
                note_content = note_obj.content
        results.append({
            "id": h.id,
            "note": note_content,
            "tags": h.tags,
            "position": h.position,
            "highlight_context": h.highlight_context,
            "color": h.color,
            "start_char": h.start_char,
            "end_char": h.end_char,
            "created_at": h.created_at.isoformat() if h.created_at else None,
            "document_path": doc.path if doc else None,
            "page": h.position["page"] if h.position else None,
        })
    db.close()
    return results


@app.post("/highlight")
def create_highlight(payload: HighlightCreate):
    print("Received payload:", payload.dict())
    db = SessionLocal()

    position_dict = payload.position.dict() if payload.position else None
    
    # Store highlight in DB
    highlight = Highlight(
        document_id=payload.document_id,
        start_char=payload.start_char,
        end_char=payload.end_char,
        color=payload.color,
        tags=payload.tags,
        position=position_dict,
        highlight_context=payload.highlight_context,
        text=payload.highlight_context or "",
    )

    db.add(highlight)
    db.commit()
    db.refresh(highlight)

    highlight_text = payload.highlight_context or payload.note or ""
    if highlight_text:
        highlight_vec = model.encode([preprocess(highlight_text)], convert_to_numpy=True)
        faiss_path = os.path.join(VECTORS_DIR, f"faiss_index_{payload.document_id}.bin")
        meta_path = os.path.join(VECTORS_DIR, f"vectors_meta_{payload.document_id}.json")
        if os.path.exists(faiss_path):
            index = faiss.read_index(faiss_path)
            index.add(highlight_vec)
            with open(meta_path, "r", encoding="utf-8") as f:
                vectors_meta = json.load(f)
            new_meta = {
                "highlight_id": highlight.id,
                "vector_index": len(vectors_meta),
                "type": "highlight"
            }
            vectors_meta.append(new_meta)
            with open(meta_path, "w", encoding="utf-8") as f:
                json.dump(vectors_meta, f, ensure_ascii=False, indent=2)
    db.close()

    return {"status": "ok", "highlight_id": highlight.id}


def find_best_match_span_embedding(chunk_text, query, model, window_size=60, step=20):
    """
    Returns (start, end) indices of the window in chunk_text most semantically similar to the query.
    """
    if not chunk_text or not query:
        return 0, min(30, len(chunk_text))
    query_vec = model.encode([query], convert_to_numpy=True)[0]
    best_score = -1
    best_span = (0, min(window_size, len(chunk_text)))
    for i in range(0, len(chunk_text) - window_size + 1, step):
        window = chunk_text[i:i+window_size]
        window_vec = model.encode([window], convert_to_numpy=True)[0]
        score = cosine_sim(query_vec, window_vec)
        if score > best_score:
            best_score = score
            best_span = (i, i+window_size)
    # Also check the last window if text is not a multiple of window_size
    if len(chunk_text) > window_size:
        window = chunk_text[-window_size:]
        window_vec = model.encode([window], convert_to_numpy=True)[0]
        score = cosine_sim(query_vec, window_vec)
        if score > best_score:
            best_score = score
            best_span = (len(chunk_text)-window_size, len(chunk_text))
    return best_span

@app.post("/search")
def search(
    query: str = Query(..., description="Search query"),
    document_id: Optional[int] = Query(None, description="Document ID"),
    top_k: int = Query(7, description="Number of results")
):
    preprocessed_query = preprocess(query)
    query_vec = model.encode([preprocessed_query], convert_to_numpy=True)

    db = SessionLocal()
    results = []

    # If document_id is provided, search only that document
    if document_id is not None:
        faiss_path = os.path.join(VECTORS_DIR, f"faiss_index_{document_id}.bin")
        meta_path = os.path.join(VECTORS_DIR, f"vectors_meta_{document_id}.json")
        if not os.path.exists(faiss_path):
            db.close()
            return {"status": "error", "detail": "FAISS index not found"}
        index = faiss.read_index(faiss_path)
        D, I = index.search(query_vec, top_k)
        with open(meta_path, "r", encoding="utf-8") as f:
            vectors_meta = json.load(f)
        doc = db.query(Document).filter(Document.id == document_id).first()
        for idx in I[0]:
            meta = next((m for m in vectors_meta if m["vector_index"] == idx), None)
            if not meta:
                continue
            chunk = db.query(Chunk).filter(Chunk.id == meta.get("chunk_id")).first()
            highlight = db.query(Highlight).filter(
                Highlight.document_id == document_id,
                Highlight.start_char <= chunk.start_char,
                Highlight.end_char >= chunk.end_char
            ).first() if chunk else None
            score = float(D[0][list(I[0]).index(idx)])
            match_start, match_end = find_best_match_span_embedding(chunk.text, query, model) if chunk else (0, 0)
            results.append({
                "id": chunk.id if chunk else None,
                "type": "chunk",
                "chunk_id": chunk.id if chunk else None,
                "chunk_index": chunk.chunk_index if chunk else None,
                "text": chunk.text if chunk else "",
                "score": score,
                "document_id": document_id,
                "document_title": doc.title if doc else "",
                "page": highlight.position["page"] if highlight and highlight.position else None,
                "match_start": match_start,
                "match_end": match_end,
                "highlight": {
                    "id": highlight.id if highlight else None,
                    "note": highlight.note if highlight else None,
                    "tags": highlight.tags if highlight else None
                }
            })
    else:
        # Search across all documents
        docs = db.query(Document).all()
        for doc in docs:
            faiss_path = os.path.join(VECTORS_DIR, f"faiss_index_{doc.id}.bin")
            meta_path = os.path.join(VECTORS_DIR, f"vectors_meta_{doc.id}.json")
            if not os.path.exists(faiss_path):
                continue
            index = faiss.read_index(faiss_path)
            D, I = index.search(query_vec, top_k)
            with open(meta_path, "r", encoding="utf-8") as f:
                vectors_meta = json.load(f)
            for idx in I[0]:
                meta = next((m for m in vectors_meta if m["vector_index"] == idx), None)
                if not meta:
                    continue
                chunk = db.query(Chunk).filter(Chunk.id == meta.get("chunk_id")).first()
                highlight = db.query(Highlight).filter(
                    Highlight.document_id == doc.id,
                    Highlight.start_char <= chunk.start_char,
                    Highlight.end_char >= chunk.end_char
                ).first() if chunk else None
                score = float(D[0][list(I[0]).index(idx)])
                match_start, match_end = find_best_match_span_embedding(chunk.text, query, model) if chunk else (0, 0)
                results.append({
                    "id": chunk.id if chunk else None,
                    "type": "chunk",
                    "chunk_id": chunk.id if chunk else None,
                    "chunk_index": chunk.chunk_index if chunk else None,
                    "text": chunk.text if chunk else "",
                    "score": score,
                    "document_id": doc.id,
                    "document_title": doc.title,
                    "page": chunk.page_number if chunk else None,
                    "match_start": match_start,
                    "match_end": match_end,
                    "highlight": {
                        "id": highlight.id if highlight else None,
                        "note": highlight.note if highlight else None,
                        "tags": highlight.tags if highlight else None
                    }
                })
        # Sort and keep top_k results globally
        results = sorted(results, key=lambda x: x["score"])[:top_k]
    db.close()
    results = sorted(results, key=lambda x: x["score"])
    return {"results": results}


@app.post("/reindex/{document_id}")
def reindex(document_id: int):
    try:
        result = embed_all_for_document(document_id)
        return {
            "status": "ok",
            "faiss_index": result["faiss_index"],
            "vectors_meta": result["vectors_meta"],
            "vectors_count": result["vectors_count"]
        }
    except Exception as e:
        return {"status": "error", "detail": str(e)}
    

@app.delete("/document/{document_id}")
def delete_document(document_id: int):
    db = SessionLocal()
    doc = db.query(Document).filter(Document.id == document_id).first()

    if not doc:
        db.close()
        raise HTTPException(status_code=404, detail="Document not found")

    # Delete associated data
    db.query(Chunk).filter(Chunk.document_id == document_id).delete()
    db.query(Highlight).filter(Highlight.document_id == document_id).delete()
    db.query(Progress).filter(Progress.document_id == document_id).delete()
    db.query(Bookmark).filter(Bookmark.document_id == document_id).delete()
    db.query(Note).filter(Note.document_id == document_id).delete()

    # Delete FAISS index and metadata files
    faiss_path = os.path.join(VECTORS_DIR, f"faiss_index_{document_id}.bin")
    meta_path = os.path.join(VECTORS_DIR, f"vectors_meta_{document_id}.json")
    if os.path.exists(faiss_path):
        os.remove(faiss_path)
    if os.path.exists(meta_path):
        os.remove(meta_path)

    # Delete document file and directory
    if os.path.exists(doc.path):
        os.remove(doc.path)
    doc_folder = os.path.dirname(doc.path)
    if os.path.exists(doc_folder):
        shutil.rmtree(doc_folder)  # <-- Use this instead of os.rmdir

    # Delete the document record
    db.delete(doc)
    db.commit()
    db.close()

    return {"status": "ok", "message": f"Document {document_id} and all associated data deleted successfully."}


@app.get("/status")
def status():
    return {"status": "API is running"}

@app.post("/embed/document/{document_id}")
def embed(document_id: int):
    try:
        result = embed_all_for_document(document_id)
        return {
            "status": "ok",
            "faiss_index": result["faiss_index"],
            "vectors_meta": result["vectors_meta"],
            "vectors_count": result["vectors_count"]
        }
    except Exception as e:
        return {"status": "error", "detail": str(e)}


@app.post("/upload")
async def upload(file: UploadFile = File(...)):
    db: Session = SessionLocal()
    logger.info(f"--- Upload started for file: {file.filename} ---")

    ext = os.path.splitext(file.filename)[1].lower().replace('.', '')
    logger.info(f"Detected file extension: {ext}")

    # 1. Create Document entry
    doc = Document(title=file.filename, path="", filetype=ext)
    db.add(doc)
    db.commit()
    db.refresh(doc)
    logger.info(f"Created document record ID: {doc.id}")

    # 2. Save file
    doc_folder = os.path.join(LIBRARY_PATH, "documents", str(doc.id))
    os.makedirs(doc_folder, exist_ok=True)
    save_path = os.path.join(doc_folder, file.filename)

    logger.info(f"Saving uploaded file to: {save_path}")
    content = await file.read()
    with open(save_path, "wb") as f:
        f.write(content)
    doc.path = save_path
    db.commit()
    logger.info(f"File saved successfully ({len(content)} bytes)")

    # ----------------------------------------------------------------------
    # <<< CHANGED: Stream PDF text instead of extract_text()
    # ----------------------------------------------------------------------
    def stream_chunks_from_pdf(pdf_path, chunk_size=800):
        """Yield chunks of text per page for huge PDFs."""
        reader = PdfReader(pdf_path)
        char_count = 0
        chunk_index = 0
        for page_idx, page in enumerate(reader.pages):
            page_text = page.extract_text() or ""
            for i in range(0, len(page_text), chunk_size):
                text_slice = page_text[i:i+chunk_size]
                yield {
                    "page_number": page_idx + 1,
                    "text": text_slice,
                    "chunk_index": chunk_index,
                    "start_char": char_count + i,
                    "end_char": char_count + i + len(text_slice) - 1
                }
                chunk_index += 1
            char_count += len(page_text)

    logger.info("Streaming chunks and storing in DB...")
    total_chunks = 0
    for c in stream_chunks_from_pdf(save_path):
        chunk = Chunk(
            document_id=doc.id,
            text=c["text"],
            chunk_index=c["chunk_index"],
            start_char=c["start_char"],
            end_char=c["end_char"],
            page_number=c["page_number"],
        )
        db.add(chunk)
        total_chunks += 1

        # Commit in batches to prevent session/ram issues  <<< ADDED
        if total_chunks % 500 == 0:
            db.commit()
            logger.info(f"Committed {total_chunks} chunks so far...")

    db.commit()
    logger.info(f"All {total_chunks} chunks committed to database.")

    # 7. Export to JSON (you can still use your original function)
    logger.info("Exporting chunks.json...")
    export_chunks_to_json(total_chunks, doc_folder)  # Adjust if your function expects a list
    logger.info("Export complete.")

    # 8. Embeddings
    logger.info("Starting embedding...")
    try:
        embed_result = embed_all_for_document(doc.id)
        logger.info(f"Embedding completed for document {doc.id}: {embed_result}")
    except Exception as e:
        logger.error(f"Embedding failed: {e}", exc_info=True)
        return {"status": "error", "detail": f"Embedding failed: {str(e)}"}

    db.close()
    logger.info(f"--- Upload completed for document ID {doc.id} ---")

    return {"status": "ok", "document_id": doc.id, "chunks": total_chunks}


