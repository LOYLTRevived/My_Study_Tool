from sqlalchemy import (
    Column, Integer, String, DateTime, ForeignKey, Text, Float, JSON
)
from sqlalchemy.orm import relationship, declarative_base
from datetime import datetime

Base = declarative_base()

class Document(Base):
    __tablename__ = "documents"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    path = Column(String, nullable=False)
    filetype = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    chunks = relationship("Chunk", back_populates="document")
    highlights = relationship("Highlight", back_populates="document")
    notes = relationship("Note", back_populates="document")
    bookmarks = relationship("Bookmark", back_populates="document")
    progress = relationship("Progress", back_populates="document", uselist=False)

class Chunk(Base):
    __tablename__ = "chunks"
    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=False)
    text = Column(Text, nullable=False)
    chunk_index = Column(Integer, nullable=False)
    embedding_id = Column(Integer, nullable=True)
    start_char = Column(Integer, nullable=True)
    end_char = Column(Integer, nullable=True)
    page_number = Column(Integer, nullable=True)

    document = relationship("Document", back_populates="chunks")

class Highlight(Base):
    __tablename__ = "highlights"
    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=False)
    start_char = Column(Integer, nullable=False)
    end_char = Column(Integer, nullable=False)
    color = Column(String, default="#FFFF00")
    note_id = Column(Integer, ForeignKey("notes.id"), nullable=True)
    tags = Column(String, default="")
    text = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    position = Column(JSON, nullable=True)  # <-- Add this line
    highlight_context = Column(Text, nullable=True)

    document = relationship("Document", back_populates="highlights")
    note = relationship("Note", foreign_keys=[note_id])

class Note(Base):
    __tablename__ = "notes"
    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=False)
    content = Column(Text, nullable=False)
    highlight_id = Column(Integer, ForeignKey("highlights.id"), nullable=True)
    page_number = Column(Integer, nullable=True)
    tags = Column(String, default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="notes")
    highlight = relationship("Highlight", foreign_keys=[highlight_id])

class Link(Base):
    __tablename__ = "links"
    id = Column(Integer, primary_key=True, index=True)
    source_type = Column(String, nullable=True)
    source_id = Column(Integer, nullable=True)
    target_type = Column(String, nullable=False)
    target_id = Column(Integer, nullable=False)
    name = Column(String, nullable=True)           # <-- Add this
    document_id = Column(Integer, nullable=True)
    target_document_id = Column(Integer, nullable=True)  # <-- Add this
    created_at = Column(DateTime, default=datetime.utcnow)
    position = Column(JSON, nullable=True)  # <-- Add this line

class Bookmark(Base):
    __tablename__ = "bookmarks"
    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=False)
    page_number = Column(Integer, nullable=False)
    label = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="bookmarks")

class VectorsMeta(Base):
    __tablename__ = "vectors_meta"
    id = Column(Integer, primary_key=True, index=True)
    embedding_id = Column(Integer, nullable=False)
    source_table = Column(String, nullable=False)
    source_id = Column(Integer, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

class Progress(Base):
    __tablename__ = "progress"
    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=False)
    page_number = Column(Integer, nullable=True)
    percent = Column(Float, default=0.0)
    updated_at = Column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="progress")