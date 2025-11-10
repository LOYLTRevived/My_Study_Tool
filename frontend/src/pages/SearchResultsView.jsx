//SearchResultView

import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../api/axios";

export default function SearchResultsView() {
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const query = params.get("q") || "";
  const tagFilter = params.get("tag") || "";
  const colorFilter = params.get("color") || "";
  const docFilter = params.get("doc") || "";
  const currentDocOnly = params.get("currentDocOnly") === "true";

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hoveredResultId, setHoveredResultId] = useState(null);
  const [hoveredOpenId, setHoveredOpenId] = useState(null);

  useEffect(() => {
    if (!query) return;
    setLoading(true);

    // Build query params, only add document_id if set
    const params = {
      query,
      top_k: 7,
    };
    if (docFilter && docFilter !== "all") {
      params.document_id = docFilter;
    }

    if (tagFilter) params.tag = tagFilter;
    if (colorFilter) params.color = colorFilter;
    if (currentDocOnly) params.currentDocOnly = true;

    api.post("/search", null, { params })
      .then(res => {
        setResults(res.data.results || []);
      })
      .finally(() => setLoading(false));
  }, [query, tagFilter, colorFilter, docFilter, currentDocOnly]);

  // Group results by type
  const grouped = {
    chunk: [],
    highlight: [],
    note: [],
  };

  if (results.length && !results[0].type) {
    grouped.chunk = results;
  } else {
    results.forEach(r => {
      if (r.type === "chunk") grouped.chunk.push(r);
      else if (r.type === "highlight") grouped.highlight.push(r);
      else if (r.type === "note") grouped.note.push(r);
    });
  }

  return (
    <div style={{ padding: "32px", background: "#000000ff" }}>
      <h2 style={{ fontSize: 28, fontWeight: 700, marginBottom: 24 }}>
        Search Results for "{query}"
      </h2>
      {loading && <div>Loading...</div>}
      {!loading && (
        <>
          {["chunk", "highlight", "note"].map(type => (
            <div key={type} style={{ marginBottom: 32 }}>
              <h3 style={{ fontSize: 22, color: "#a6a6a6ff", marginBottom: 12 }}>
                {type.charAt(0).toUpperCase() + type.slice(1)}s
              </h3>
              {grouped[type].length === 0 && <div style={{ color: "#888" }}>No {type}s found.</div>}
              {grouped[type].map(result => {
                let chunkDisplay = result.text || result.snippet || result.content || "";
                if (
                  type === "chunk" &&
                  typeof result.match_start === "number" &&
                  typeof result.match_end === "number" &&
                  result.match_start >= 0 &&
                  result.match_end > result.match_start
                ) {
                  chunkDisplay = (
                    <>
                      {result.text.slice(0, result.match_start)}
                      <span style={{
                        background: "#fde047",
                        color: "#222",
                        fontWeight: 700,
                        borderRadius: 3,
                        padding: "0 2px"
                      }}>
                        {result.text.slice(result.match_start, result.match_end)}
                      </span>
                      {result.text.slice(result.match_end)}
                    </>
                  );
                }

                return (
                  <div
                    key={result.id}
                    onMouseEnter={() => setHoveredResultId(result.id)}
                    onMouseLeave={() => setHoveredResultId(null)}
                    style={{
                      background: "#fff",
                      borderRadius: 8,
                      boxShadow: hoveredResultId === result.id
                        ? "0 0 48px 0 rgba(255,255,255,0.85)"
                        : "0 2px 8px rgba(0,0,0,0.08)",
                      transform: hoveredResultId === result.id ? "scale(1.0)" : "scale(.95)",
                      transition: "box-shadow 0.2s, transform 0.2s",
                      padding: "18px 24px",
                      marginBottom: 16,
                      display: "flex",
                      flexDirection: "column",
                      paddingTop: 56,
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 18, marginBottom: 6 }}>
                      {result.document_title || "Untitled Document"}
                    </div>
                    <div style={{ fontSize: 15, color: "#222", marginBottom: 8, whiteSpace: "pre-wrap" }}>
                      {chunkDisplay}
                    </div>
                    <div style={{ display: "flex", gap: 12 }}>
                      <button
                        style={{
                          background: "#2563eb",
                          color: "#fff",
                          borderRadius: 6,
                          border: "none",
                          padding: "6px 16px",
                          fontWeight: 600,
                          cursor: "pointer",
                          boxShadow: hoveredOpenId === result.id
                            ? "0 4px 16px rgba(0, 0, 0, 0.25)"
                            : "0 2px 8px rgba(85,178,255,0.15)",
                          transform: hoveredOpenId === result.id ? "scale(1.07)" : "scale(1)",
                          transition: "box-shadow 0.2s, transform 0.2s",
                        }}
                        onMouseEnter={() => setHoveredOpenId(result.id)}
                        onMouseLeave={() => setHoveredOpenId(null)}
                        onClick={() => {
                          // Open document at source position
                          if (result.document_id && result.page) {
                            navigate(`/reader/${result.document_id}?page=${result.page}`);
                          }
                        }}
                      >
                        Open in Document
                      </button>
                      {/* Show tags, color, etc */}
                      {result.tags && (
                        <span style={{
                          background: "#e0e7ff",
                          color: "#2563eb",
                          borderRadius: 4,
                          padding: "2px 8px",
                          fontWeight: 500,
                          fontSize: 13
                        }}>
                          {result.tags}
                        </span>
                      )}
                      {result.color && (
                        <span style={{
                          background: result.color,
                          color: "#fff",
                          borderRadius: 4,
                          padding: "2px 8px",
                          fontWeight: 500,
                          fontSize: 13
                        }}>
                          {result.color}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </>
      )}
    </div>
  );
}