import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import api from "../api/axios";

export default function LinkModal({
  open,
  onClose,
  sourceType,
  sourceId,
  onLinkCreated,
  position,
}) {
  const location = useLocation();
  


  // Debug: Log route info on every render
  console.log("LinkModal Rendered");
  console.log("location.pathname:", location.pathname);
  console.log("location.search:", location.search);

  // Get current docId and page from route
  const match = location.pathname.match(/^\/reader\/(\d+)/);
  const docId = match ? match[1] : undefined;
  const query = new URLSearchParams(location.search);
  const page = parseInt(query.get("page")) || 1;
  const [documents, setDocuments] = useState({});

  // Debug: Log docId and page
  console.log("docId:", docId, "page:", page);

  const [linkName, setLinkName] = useState("");
  const canSetLink = !!docId && !!page && !!linkName.trim();

    useEffect(() => {
      async function fetchDocuments() {
        const res = await api.get("/documents");
        const docMap = {};
        (res.data.documents || res.data).forEach(doc => {
          docMap[doc.id] = doc.title;
        });
        setDocuments(docMap);
      }
      fetchDocuments();
    }, []);

  if (!open) {
    console.log("LinkModal not open");
    return null;
  }

  // Handler for setting the link
  const handleSetLink = async () => {
    console.log("Set Link clicked");
    console.log("linkName:", linkName, "docId:", docId, "page:", page, "canSetLink:", canSetLink);

    if (!linkName.trim() || !docId || !page) {
      alert("Select a book and page, and enter a link name.");
      console.warn("Missing linkName, docId, or page");
      return;
    }
    try {
      const payload = {
        target_type: "page",
        target_id: page,
        name: linkName,
        document_id: docId ? Number(docId) : null,
        target_document_id: targetDocId ? Number(targetDocId) : Number(docId),
        position: position
      };
      console.log("LinkModal position prop:", position);
      console.log("Sending payload to /link:", payload);
      const response = await api.post("/link", payload);
      console.log("API response:", response);
      if (onLinkCreated) {
        console.log("Calling onLinkCreated with:", { docId, page, linkName });
        onLinkCreated({ docId, page, linkName });
      }
      onClose();
    } catch (error) {
      console.error("Error setting link:", error);
      alert("Failed to set link. See console for details.");
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        left: 0,
        bottom: 0,
        height: "57px",
        width: "100vw",
        zIndex: 9999,
        background: "rgba(0,0,0,0.15)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        pointerEvents: "auto",
        marginBottom: 12,
      }}
    >
      <div style={{
        width: "100vw",
        background: "#000000ff",
        borderTop: "2px solid #ffffffff",
        boxShadow: "0 -2px 16px rgba(0,0,0,0.08)",
        padding: "16px 32px",
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: 12,
      }}>
        <span style={{ fontWeight: 600, color: "#ffffffff", marginRight: 16 }}>
          {documents[docId] ? documents[docId] : `Book ${docId}`} Page {page}
        </span>
        <input
          type="text"
          value={linkName}
          onChange={e => {
            setLinkName(e.target.value);
            console.log("linkName changed:", e.target.value);
          }}
          placeholder="Link name"
          style={{
            padding: "8px 12px",
            borderRadius: 6,
            border: "1px solid #ccc",
            fontSize: 16,
            marginRight: 8,
            color: "#fff",
            background: "#222"
          }}
        />
        <button
          style={{
            background: "#2563eb",
            color: "#fff",
            borderRadius: 6,
            border: "none",
            padding: "8px 20px",
            fontWeight: 600,
            fontSize: 16,
            cursor: canSetLink ? "pointer" : "not-allowed"
          }}
          onClick={handleSetLink}
          disabled={!canSetLink}
        >
          Set Link
        </button>
        <button
          style={{
            background: "#f0f0f0ff",
            color: "#000000ff",
            borderRadius: 6,
            border: "none",
            padding: "8px 20px",
            fontWeight: 600,
            fontSize: 16,
            cursor: "pointer"
          }}
          onClick={() => {
            console.log("Cancel clicked");
            onClose();
          }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}