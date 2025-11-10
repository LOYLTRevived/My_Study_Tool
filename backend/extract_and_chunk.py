import os
import json
from pdfminer.high_level import extract_text as pdf_extract_text

def extract_text(file_path):
    ext = os.path.splitext(file_path)[1].lower()
    if ext == ".pdf":
        return pdf_extract_text(file_path)
    elif ext == ".txt":
        with open(file_path, 'r', encoding="utf-8") as f:
            return f.read()
    else:
        raise ValueError("Unsupported file type")

def get_page_for_char(start_char, page_boundaries):
    for pb in page_boundaries:
        if pb["start_char"] <= start_char <= pb["end_char"]:
            return pb["page"]
    return 1
    
def chunk_text(text, chunk_size=250, overlap=200):
    words = text.split()
    chunks = []
    start = 0
    while start < len(words):
        end = min(start + chunk_size, len(words))
        chunk_words = words[start:end]
        chunk_text = " ".join(chunk_words)
        char_start = len(" ".join(words[:start]))
        char_end = char_start + len(chunk_text)
        chunks.append({
            "text": chunk_text,
            "chunk_index": len(chunks),
            "start_char": char_start,
            "end_char": char_end
        })
        if end == len(words):
            break
        start += chunk_size - (overlap // (len(chunk_words) // chunk_size or 1))
    return chunks

def export_chunks_to_json(chunks, folder):
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, "chunks.json"), "w", encoding="utf-8") as f:
        json.dump(chunks, f, ensure_ascii=False, indent=2)
