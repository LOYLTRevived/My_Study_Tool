# test_db.py

from crud import create_document, get_document, delete_document, create_highlight, delete_highlight

if __name__ == "__main__":
    # Add a document
    doc = create_document("Test Doc", "/some/path/test.pdf")
    print("Created document:", doc.id, doc.title)

    # Add a highlight
    hl = create_highlight(doc.id, 0, 10, "Test note", "tag1,tag2")
    print("Created highlight:", hl.id, hl.note)

    # Remove highlight
    delete_highlight(hl.id)
    print("Deleted highlight:", hl.id)

    # Remove document
    delete_document(doc.id)
    print("Deleted document:", doc.id)