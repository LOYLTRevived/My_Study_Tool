from models import Document, Chunk, Highlight, Note, Link, Bookmark, VectorsMeta, Progress
from db import SessionLocal

# Document
def create_document(title, path, filetype):
    db = SessionLocal()
    doc = Document(title=title, path=path, filetype=filetype)
    db.add(doc)
    db.commit()
    db.refresh(doc)
    db.close()
    return doc

def get_document(doc_id):
    db = SessionLocal()
    doc = db.query(Document).filter(Document.id == doc_id).first()
    db.close()
    return doc

def delete_document(doc_id):
    db = SessionLocal()
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if doc:
        db.delete(doc)
        db.commit()
    db.close()

# Chunk
def create_chunk(document_id, text, chunk_index, embedding_id=None, start_char=None, end_char=None, page_number=None):
    db = SessionLocal()
    chunk = Chunk(
        document_id=document_id,
        text=text,
        chunk_index=chunk_index,
        embedding_id=embedding_id,
        start_char=start_char,
        end_char=end_char,
        page_number=page_number  # <-- Add this
    )
    db.add(chunk)
    db.commit()
    db.refresh(chunk)
    db.close()
    return chunk

def get_chunk(chunk_id):
    db = SessionLocal()
    chunk = db.query(Chunk).filter(Chunk.id == chunk_id).first()
    db.close()
    return chunk

def delete_chunk(chunk_id):
    db = SessionLocal()
    chunk = db.query(Chunk).filter(Chunk.id == chunk_id).first()
    if chunk:
        db.delete(chunk)
        db.commit()
    db.close()

# Highlight
def create_highlight(document_id, start_char, end_char, color, note_id=None, tags="", text=""):
    db = SessionLocal()
    hl = Highlight(
        document_id=document_id,
        start_char=start_char,
        end_char=end_char,
        color=color,
        note_id=note_id,
        tags=tags,
        text=text
    )
    db.add(hl)
    db.commit()
    db.refresh(hl)
    db.close()
    return hl

def get_highlight(hl_id):
    db = SessionLocal()
    hl = db.query(Highlight).filter(Highlight.id == hl_id).first()
    db.close()
    return hl

def delete_highlight(hl_id):
    db = SessionLocal()
    hl = db.query(Highlight).filter(Highlight.id == hl_id).first()
    if hl:
        db.delete(hl)
        db.commit()
    db.close()

# Note
def create_note(document_id, content, page_number=None, highlight_id=None, tags=""):
    db = SessionLocal()
    note = Note(
        document_id=document_id,
        content=content,
        page_number=page_number,
        highlight_id=highlight_id,
        tags=tags
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    db.close()
    return note

def get_note(note_id):
    db = SessionLocal()
    note = db.query(Note).filter(Note.id == note_id).first()
    db.close()
    return note

def delete_note(note_id):
    db = SessionLocal()
    note = db.query(Note).filter(Note.id == note_id).first()
    if note:
        db.delete(note)
        db.commit()
    db.close()

# Link
def create_link(source_type, source_id, target_type, target_id):
    db = SessionLocal()
    link = Link(
        source_type=source_type,
        source_id=source_id,
        target_type=target_type,
        target_id=target_id
    )
    db.add(link)
    db.commit()
    db.refresh(link)
    db.close()
    return link

def get_link(link_id):
    db = SessionLocal()
    link = db.query(Link).filter(Link.id == link_id).first()
    db.close()
    return link

def delete_link(link_id):
    db = SessionLocal()
    link = db.query(Link).filter(Link.id == link_id).first()
    if link:
        db.delete(link)
        db.commit()
    db.close()

# Bookmark
def create_bookmark(document_id, page_number, label=None):
    db = SessionLocal()
    bookmark = Bookmark(
        document_id=document_id,
        page_number=page_number,
        label=label
    )
    db.add(bookmark)
    db.commit()
    db.refresh(bookmark)
    db.close()
    return bookmark

def get_bookmark(bookmark_id):
    db = SessionLocal()
    bookmark = db.query(Bookmark).filter(Bookmark.id == bookmark_id).first()
    db.close()
    return bookmark

def delete_bookmark(bookmark_id):
    db = SessionLocal()
    bookmark = db.query(Bookmark).filter(Bookmark.id == bookmark_id).first()
    if bookmark:
        db.delete(bookmark)
        db.commit()
    db.close()

# VectorsMeta
def create_vectors_meta(embedding_id, source_table, source_id):
    db = SessionLocal()
    meta = VectorsMeta(
        embedding_id=embedding_id,
        source_table=source_table,
        source_id=source_id
    )
    db.add(meta)
    db.commit()
    db.refresh(meta)
    db.close()
    return meta

def get_vectors_meta(meta_id):
    db = SessionLocal()
    meta = db.query(VectorsMeta).filter(VectorsMeta.id == meta_id).first()
    db.close()
    return meta

def delete_vectors_meta(meta_id):
    db = SessionLocal()
    meta = db.query(VectorsMeta).filter(VectorsMeta.id == meta_id).first()
    if meta:
        db.delete(meta)
        db.commit()
    db.close()

# Progress
def create_progress(document_id, page_number=None, percent=0.0):
    db = SessionLocal()
    progress = Progress(
        document_id=document_id,
        page_number=page_number,
        percent=percent
    )
    db.add(progress)
    db.commit()
    db.refresh(progress)
    db.close()
    return progress

def get_progress(progress_id):
    db = SessionLocal()
    progress = db.query(Progress).filter(Progress.id == progress_id).first()
    db.close()
    return progress

def delete_progress(progress_id):
    db = SessionLocal()
    progress = db.query(Progress).filter(Progress.id == progress_id).first()
    if progress:
        db.delete(progress)
        db.commit()
    db.close()