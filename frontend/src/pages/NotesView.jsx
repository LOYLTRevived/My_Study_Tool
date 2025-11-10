import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";

export default function NotesView() {
  const [docs, setDocs] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState(null);
  const [notes, setNotes] = useState({});
  const [highlights, setHighlights] = useState({});
  const [bookmarks, setBookmarks] = useState({});
  const [links, setLinks] = useState({});
  const navigate = useNavigate();
  const [hoveredLinkId, setHoveredLinkId] = useState(null);
  const [hoveredHighlightId, setHoveredHighlightId] = useState(null);
  const [isButtonHovered, setIsButtonHovered] = useState(false);

  useEffect(() => {
    api.get("/documents").then(res => {
      setDocs(res.data.documents || []);
      if (res.data.documents.length > 0) setSelectedDocId(res.data.documents[0].id);
      res.data.documents.forEach(doc => {
        api.get(`/bookmarks/${doc.id}`).then(bRes => {
          setBookmarks(prev => ({ ...prev, [doc.id]: bRes.data.length }));
        }).catch(() => {
          setBookmarks(prev => ({ ...prev, [doc.id]: 0 }));
        });
        api.get(`/notes/${doc.id}`).then(nRes => {
          setNotes(prev => ({ ...prev, [doc.id]: nRes.data }));
        }).catch(() => {
          setNotes(prev => ({ ...prev, [doc.id]: [] }));
        });
        api.get(`/highlights/${doc.id}`).then(hRes => {
          setHighlights(prev => ({ ...prev, [doc.id]: hRes.data }));
        }).catch(() => {
          setHighlights(prev => ({ ...prev, [doc.id]: [] }));
        });
        api.get(`/links/${doc.id}`).then(lRes => {
          setLinks(prev => ({ ...prev, [doc.id]: lRes.data }));
        }).catch(() => {
          setLinks(prev => ({ ...prev, [doc.id]: [] }));
        });
      });
    });
  }, []);

  return (
    <div style={{
      display: "flex",
      height: "100vh",
      background: "#000000ff",
      paddingTop: 0,
    }}>
      {/* Left sidebar: Book list */}
      <div style={{
        width: 260,
        background: "#000000ff",
        borderRight: "1px solid #e5e7eb",
        overflowY: "auto",
        padding: "24px 0"
      }}>
        <button
          style={{
            background: "#2563eb",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
            padding: "8px 16px",
            fontWeight: 600,
            marginLeft: 40,
            marginBottom: "1.5rem",
            marginTop: 20,
            cursor: "pointer",
            fontSize: "1rem",
            zIndex: 23,
            boxShadow: isButtonHovered
              ? "0 0 32px rgba(85, 178, 255, 0.65)"
              : "0 0 32px rgba(85, 178, 255, 0.35)",
            transform: isButtonHovered ? "scale(1.05)" : "scale(1)",
            transition: "transform 0.2s, box-shadow 0.2s"
          }}
          onClick={() => navigate("/")}
          onMouseEnter={() => setIsButtonHovered(true)}
          onMouseLeave={() => setIsButtonHovered(false)}
        >
          ← Back to Library
        </button>
        <h2 style={{
          fontSize: 22,
          fontWeight: 700,
          color: "#ffffffff",
          marginLeft: 24,
          marginBottom: 16,
        }}>Books</h2>
        {docs.map(doc => (
          <div
            key={doc.id}
            onClick={() => setSelectedDocId(doc.id)}
            style={{
              cursor: "pointer",
              background: selectedDocId === doc.id ? "#222" : "#fff",
              borderLeft: selectedDocId === doc.id ? "4px solid #2563eb" : "4px solid transparent",
              padding: "12px 24px",
              marginBottom: 6,
              fontWeight: 600,
              color: "#1f2937",
              borderRadius: "0 8px 8px 0",
              boxShadow: selectedDocId === doc.id ? "0 0 16px rgba(37, 100, 235, 0.67)" : "none"
            }}
          >
            <div style={{ fontSize: 15, marginBottom: 2, color: "#fff" }}>{doc.title}</div>
            <div style={{ fontSize: 12, color: "#c3c3c3ff" }}>
              Progress: {Math.round(doc.progress_percent)}%<br />
              Bookmarks: {bookmarks[doc.id] || 0}
            </div>
          </div>
        ))}
      </div>

      {/* Right main: Highlights grid */}
      <div style={{
        flex: 1,
        padding: "32px 32px 32px 24px",
        overflowY: "auto"
      }}>
        <h2 style={{
          fontSize: 24,
          fontWeight: 700,
          color: "#ffffffff",
          marginBottom: 24
        }}>
          {docs.find(d => d.id === selectedDocId)?.title || "Select a book"}
        </h2>

        {/* Links not tied to highlights */}
        {Array.isArray(links[selectedDocId]) && links[selectedDocId].filter(l => !l.highlight_id).length > 0 && (
          <>
            <h3 style={{ fontSize: 18, color: "#a78bfa", marginBottom: 12 }}></h3>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                gap: 24,
                alignItems: "stretch",
                marginBottom: 24
              }}
            >
              {links[selectedDocId]
                .filter(l => !l.highlight_id)
                .map(l => (
                  <div key={l.id} 
                  onMouseEnter={() => setHoveredLinkId(l.id)}
                  onMouseLeave={() => setHoveredLinkId(null)}
                  style={{
                    background: "#222",
                    color: "#ffffffff",
                    borderRadius: ".75rem",
                    border: "1px solid #333",
                    paddingTop: "16px",
                    paddingBottom: "16px",
                    fontWeight: "bold",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    alignItems: "center",
                    wordBreak: "break-word",
                    textAlign: "center",
                    boxShadow: hoveredLinkId === l.id 
                      ? "0 0 48px rgba(255, 255, 255, 0.55)" 
                      : "none",
                    transform: hoveredLinkId === l.id ? "scale(1.05)" : "scale(1)",
                    transition: "box-shadow 0.2s, transform 0.2s",
                  }}>
                    🔗 {l.name || l.link || "Link"}
                    <div style={{ fontSize: "0.95em", marginTop: 4 }}>
                      <span>
                        Created on page {l.position?.page ?? "?"}
                      </span>
                      {l.target_document_id && (
                        <span>
                          {" | Linked to "}
                          {docs.find(d => d.id === l.target_document_id)?.title || `Book ${l.target_document_id}`}, Page {l.target_id}
                        </span>
                      )}
                    </div>
                    <div style={{ marginTop: 6 }}>
                      {l.position?.page && (
                        <button
                          style={{
                            background: "#2563eb",
                            color: "#fff",
                            border: "none",
                            borderRadius: "4px",
                            padding: "2px 8px",
                            marginRight: "8px",
                            cursor: "pointer"
                          }}
                          onClick={() => navigate(`/reader/${selectedDocId}?page=${l.position.page}`)}
                        >
                          Go to source
                        </button>
                      )}
                      {l.target_document_id && l.target_id && (
                        <button
                          style={{
                            background: "#60a5fa",
                            color: "#fff",
                            border: "none",
                            borderRadius: "4px",
                            padding: "2px 8px",
                            cursor: "pointer"
                          }}
                          onClick={() => navigate(`/reader/${l.target_document_id}?page=${l.target_id}`)}
                        >
                          Go to target
                        </button>
                      )}
                    </div>
                    {l.link && (
                      <div style={{ marginTop: 6 }}>
                        <a href={l.link} target="_blank" rel="noopener noreferrer" style={{ color: "#fff", textDecoration: "underline" }}>
                          {l.link}
                        </a>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: 24,
            alignItems: "stretch",
          }}
        >
          {(highlights[selectedDocId] || []).map(hl => {
            const notesArr = Array.isArray(notes[selectedDocId]) ? notes[selectedDocId] : [];
            const noteObj = notesArr.find(
              n => String(n.highlight_id) === String(hl.id) && n.content && n.content.trim()
            );

            return (
              <div
                key={hl.id}
                onMouseEnter={() => setHoveredHighlightId(hl.id)}
                onMouseLeave={() => setHoveredHighlightId(null)}
                style={{
                  background: "#222",
                  color: "#fff",
                  border: "1px solid #333",
                  borderRadius: "0.75rem",
                  boxShadow: hoveredHighlightId === hl.id
                      ? "0 0 48px rgba(255, 255, 255, 0.55)" 
                      : "none",
                  transform: hoveredHighlightId === hl.id ? "scale(1.05)" : "scale(1)",
                  transition: "box-shadow 0.2s, transform 0.2s",
                  padding: "1.2rem",
                  marginBottom: "1.5rem",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "flex-start",
                  alignItems: "stretch",
                  wordBreak: "break-word",
                  cursor: "pointer",
                }}
                onClick={() => {
                  if (hl.position?.page) {
                    navigate(`/reader/${selectedDocId}?page=${hl.position.page}`);
                  }
                }}
                title="Go to highlight in reader"
              >
                {/* Notes on top */}
                {noteObj && noteObj.content && noteObj.content.trim() && (
                  <div style={{ fontWeight: "bold", marginBottom: "0.5rem", color: "#ffffffff" }}>
                    📝 {noteObj.content}
                  </div>
                )}

                {/* Tags next */}
                {hl.tags && hl.tags.trim() && (
                  <div style={{ marginBottom: "0.5rem" }}>
                    {hl.tags.split(",").filter(tag => tag.trim()).map(tag => (
                      <span key={tag} style={{
                        background: "#2563eb",
                        color: "#fff",
                        borderRadius: "4px",
                        padding: "2px 6px",
                        marginRight: "4px",
                        fontSize: "0.85rem",
                        fontWeight: "bold"
                      }}>
                        🏷️ {tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Links tied to this highlight */}
                {Array.isArray(links[selectedDocId]) &&
                  links[selectedDocId]
                    .filter(l => String(l.highlight_id) === String(hl.id))
                    .map(l => (
                      <div key={l.id} style={{ marginBottom: "0.5rem" }}>
                        <span style={{
                          background: "#a78bfa",
                          color: "#fff",
                          borderRadius: "4px",
                          padding: "2px 6px",
                          marginRight: "4px",
                          fontSize: "0.85rem",
                          fontWeight: "bold"
                        }}>
                          🔗 {l.name || l.link || "Link"}
                        </span>
                        {l.link && (
                          <a href={l.link} target="_blank" rel="noopener noreferrer" style={{ color: "#a78bfa", textDecoration: "underline", marginLeft: 8 }}>
                            {l.link}
                          </a>
                        )}
                      </div>
                    ))
                }

                {/* Highlight text at the bottom */}
                {hl.highlight_context && hl.highlight_context.trim() && (
                  <div style={{ fontSize: "0.95rem", color: "#eee", marginBottom: "0.5rem" }}>
                    <span style={{ fontWeight: "bold", color: "#60a5fa" }}>Highlight:</span>{" "}
                    {hl.highlight_context}
                  </div>
                )}

                {/* Page info */}
                {hl.position?.page && (
                  <div style={{ fontSize: "0.8rem", color: "#bbb", marginTop: "0.5rem" }}>
                    Page: {hl.position.page}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {(highlights[selectedDocId]?.length === 0) && (
          <div style={{ color: "#888", fontSize: 16, marginTop: 32 }}>
            No highlights for this book yet.
          </div>
        )}
      </div>
    </div>
  );
}