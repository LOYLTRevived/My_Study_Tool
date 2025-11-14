// Readerview

import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import api from "../api/axios";
import { Document, Page, pdfjs } from "react-pdf";
import workerSrc from "pdfjs-dist/build/pdf.worker?url";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import HighlightModal from "../components/HighlightModal";
import EditableHighlight from "../components/EditableHighlight";
import React from "react";

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

export default function ReaderView({ openLinkModal }) {
  const { docId } = useParams();
  const [fileUrl, setFileUrl] = useState("");
  const [highlights, setHighlights] = useState([]);
  const [showHighlightModal, setShowHighlightModal] = useState(false);
  const [pendingHighlight, setPendingHighlight] = useState(null);
  const [numPages, setNumPages] = useState(1);
  const [progress, setProgress] = useState(0);
  const [editingHighlight, setEditingHighlight] = useState(null);
  const [textLayerElement, setTextLayerElement] = useState(null);
  const [hoveredHighlight, setHoveredHighlight] = useState(null);
  const pageContainerRef = useRef();
  const [pdfHeight, setPdfHeight] = useState(0);
  const [color, setColor] = useState("#FFFF00"); // CHANGED: color state for new highlight
  const [showToolbar, setShowToolbar] = useState(false); // CHANGED: floating toolbar
  const [toolbarPosition, setToolbarPosition] = useState({x: 0, y: 0}); // CHANGED

  const navigate = useNavigate();
  const location = useLocation();
  const query = new URLSearchParams(location.search);
  const initialPage = parseInt(query.get("page")) || 1;
  const [pageNumber, setPageNumber] = useState(initialPage);
  const [highlightModalType, setHighlightModalType] = useState(null); // "note", "tag", "link", etc.
  const [notesById, setNotesById] = useState({});
  const [links, setLinks] = useState([]);
  const [documents, setDocuments] = useState({});
  const [hoveredBackBtn, setHoveredBackBtn] = useState(false);
  const [hoveredHighlight2, setHoveredHighlight2] = useState(null);
  const [pageInput, setPageInput] = useState(initialPage.toString());
  
  const backlinks = links.filter(
    link => link.target_type === "page" && link.target_id === pageNumber
  );

  useEffect(() => {
    navigate(`/reader/${docId}?page=${pageNumber}`, { replace: true });
    setPageInput(pageNumber.toString());
  }, [pageNumber, docId, navigate]);

  useEffect(() => {
    async function fetchDocuments() {
      const res = await api.get("/documents");
      const docMap = {};
      // Use res.data.documents if that's your response shape
      (res.data.documents || res.data).forEach(doc => {
        docMap[doc.id] = { name: doc.title }; // No filename, use title
      });
      setDocuments(docMap);
    }
    fetchDocuments();
  }, []);


  // When pageNumber changes, update the route
  useEffect(() => {
    navigate(`/reader/${docId}?page=${pageNumber}`, { replace: true });
  }, [pageNumber, docId, navigate]);


  const goToNextMatch = () => {
    setCurrentMatchIndex((prev) => Math.min(prev + 1, pageHighlights.length - 1));
  };


  const goToPrevMatch = () => {
    setCurrentMatchIndex((prev) => Math.max(prev - 1, 0));
  };

  const mergeOverlappingBoxes = (boxes) => {
    if (boxes.length === 0) return [];

    console.log("Starting merge process...");
    console.log("Sorted boxes:", boxes);

    boxes.sort((a,b) => a.y - b.y || a.x - b.x);

    const merged = [boxes[0]];

    for (let i = 1; i < boxes.length; i++) {
      const last = merged[merged.length -1];
      const current = boxes[i];

      if (
        current.y < last.y + last.height &&
        current.y + current.height > last.y &&
        current.x < last.x + last.width &&
        current.x + current.width > last.x
      ) {
        last.x = Math.min(last.x, current.x);
        last.y = Math.min(last.y, current.y);
        last.width = Math.max(last.x + last.width, current.x + current.width) - last.x;
        last.height = Math.max(last.y + last.height, current.y +current.height) - last.y;
      } else {
        merged.push(current);
      }
    }
    return merged;
  };

  const addTab = (newDocId, title) => {
    setTabs((prevTabs) => [...prevTabs, { docId: newDocId, title }]);
  };

  const closeTab = (index) => {
    setTabs((prevTabs) => prevTabs.filter((_, i) => i !== index));
  };


  function getCharOffsetFromPoint(x, y, textLayer) {
    if (!textLayer) return 0;
    const spans = Array.from(textLayer.querySelectorAll("span"));
    for (let i = 0; i < spans.length; i++) {
      const rect = spans[i].getBoundingClientRect();
      if (
        y >= rect.top &&
        y <= rect.bottom &&
        x >= rect.left &&
        x <= rect.right
      ) {
        return i;
      }
    }
    let minDist = Infinity;
    let closestIdx = 0;
    for (let i = 0; i < spans.length; i++) {
      const rect = spans[i].getBoundingClientRect();
      const dx = Math.max(rect.left - x, x - rect.right, 0);
      const dy = Math.max(rect.top - y, y - rect.bottom, 0);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = i;
      }
    }
    return closestIdx;
  }

  useEffect (() => {
    const handleMouseUp = (event) => {
      // Ensure the event occurred inside the PDF container
      if (!pageContainerRef.current || !pageContainerRef.current.contains(event.target)) {
        console.log("Mouseup occurred outside the PDF container.");
        return;
      }
      
      const selection = window.getSelection();
      const selectedText = selection.toString();
      console.log("selected text:", selectedText);
      console.log("Anchor node:", selection.anchorNode);
      console.log("Text layer ref:", textLayerElement);
      if (
        selectedText.length > 0 &&
        textLayerElement &&
        textLayerElement.contains(selection.anchorNode)
      ) {
        console.log("Selection is valid, showing modal.");

        const range = selection.getRangeAt(0);
        const rects = Array.from(range.getClientRects());
        const containerRect = pageContainerRef.current.getBoundingClientRect();

        let boundingBoxes = rects.map((rect) => ({
          x: rect.left - containerRect.left,
          y: rect.top - containerRect.top,
          width: rect.width,
          height: rect.height,
        }));

        // CHANGED: Get char offsets for handles
        const spans = Array.from(textLayerElement.querySelectorAll("span"));
        let startChar = 0, endChar = 0;
        for (let i = 0; i < spans.length; i++) {
          if (spans[i] === range.startContainer.parentElement) startChar = i;
          if (spans[i] === range.endContainer.parentElement) endChar = i;
        }

        // CHANGED: Get bounding boxes for handles
        const firstBox = boundingBoxes[0];
        const lastBox = boundingBoxes[boundingBoxes.length - 1];

        // Get selection bounding rect
        const rangeRect = range.getBoundingClientRect();

        // Center horizontally in left panel
        const leftPanelWidth = containerRect.width;
        const tooltipX = leftPanelWidth / 2;

        // Default: show above selection
        let tooltipY = rangeRect.top - containerRect.top - 48; // 48px above selection

        // If too close to top, show below selection
        if (tooltipY < 16) {
          tooltipY = rangeRect.bottom - containerRect.top + 16; // 16px below selection
        }

        setToolbarPosition({ x: "50%", y: tooltipY });
        setShowToolbar(true);

        setPendingHighlight({
          text: selectedText,
          position: {
            page: pageNumber,
            bounding_boxes: boundingBoxes,
            start_char: startChar,
            end_char: endChar
          },
          color: "#FFFF00"
        });
        selection.removeAllRanges();
      }
    };

    const container = pageContainerRef.current;
    if (container) {
      container.addEventListener("mouseup", handleMouseUp);
    }

    return () => {
      if (container) {
        container.removeEventListener("mouseup", handleMouseUp);
      }
    };
  }, [pageNumber, textLayerElement]);

  useEffect(() => {
    async function fetchHighlights() {
      const hlRes = await api.get(`/highlights/${docId}`);
      setHighlights(hlRes.data);
    }
    fetchHighlights();
  }, [docId, pageNumber]); // <-- reload on page change

  useEffect(() => {
    async function fetchLinks() {
      if (!docId) return;
      try {
        const res = await api.get(`/links/${docId}`);
        setLinks(res.data);
      } catch (err) {
        console.error("Failed to fetch links:", err);
        setLinks([]);
      }
    }
    fetchLinks();
  }, [docId, pageNumber]);

  useEffect(() => {
    async function fetchNotes() {
      const res = await api.get(`/notes/${docId}`);
      const notesMap = {};
      res.data.forEach(note => {
        if (note.highlight_id) {
          notesMap[note.highlight_id] = note;
        }
      });
      setNotesById(notesMap);
    }
    fetchNotes();
  }, [docId, highlights, pageNumber]); 

  useEffect(() => {
    if (docId) {
      setFileUrl(`${api.defaults.baseURL}/document/${docId}/file`);
    }
  }, [docId]);

  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
  };

  const handleDeleteHighlight = async (highlightId) => {
    try {
      await api.post("/delete_highlight", { highlight_id: highlightId});
      setHighlights((prevHighlights) =>
        prevHighlights.filter((h) => h.id !== highlightId)
      );
    } catch (err) {
      console.error("Error deleting highlight", err);
    }
  };

  const goToPrevPage = () => setPageNumber(p => Math.max(1, p - 1));
  const goToNextPage = () => setPageNumber(p => Math.min(numPages, p + 1));

  useEffect(() => {
    let percent = 0;
    if (numPages > 1) {
      percent = Math.round(((pageNumber - 1) / (numPages - 1)) * 100);
    } else if (numPages === 1 && pageNumber === 1) {
      percent = 100;
    }
    setProgress(percent);
    api.post("/progress", {document_id: Number(docId), last_read_page: pageNumber }).catch(() => {});
  }, [pageNumber, numPages, docId]);

  // Filter highlights for the current page
  const pageHighlights = highlights.filter(
    hl => hl.position && hl.position.page === pageNumber
  );

  const openHighlightInNewTab = (highlight) => {
    const url = `/reader/${highlight.document_id}?page=${highlight.position.page}`;
    window.open(url, "_blank");
  };


  return (
    <div style={{ 
      width: "100%", 
      height: "100vh", 
      position: "relative", 
      display: "flex",
      margin: 0,
      padding: 0,
      alignItems: "flex-start",
      paddingTop: 0,
      overflowX: "hidden",
    }}
    >
      {/* PDF Viewer */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-start",
          background: "#fff",
          padding: 0,
          margin: 0,
          overflowY: "auto",
          overflowX: "hidden",
        }}
      >
        {fileUrl && (
          <Document
            file={fileUrl}
            onLoadSuccess={({ numPages }) => {
              setNumPages(numPages);
            }}
            loading={<div>Loading PDF...</div>}
          >
            <div 
              ref={pageContainerRef} 
              style={{ position: "relative", zIndex: 1, padding: 0, margin: 0, width: "100%", overflowX: "hidden" }}
            >
              <Page 
                pageNumber={pageNumber} 
                width={window.innerWidth - 400} 
                renderTextLayer
                renderAnnotationLayer={false}
                onLoadSuccess={() => {
                  console.log("Page loaded successfully");
                  // Wait a tick for the text layer to render
                  setTimeout(() => {
                    const textLayer = pageContainerRef.current?.querySelector(".react-pdf__Page__textContent");
                    if (textLayer) {
                      console.log("Text layer found:", textLayer);
                      setTextLayerElement(textLayer);
                    } else {
                      console.warn("Text layer still not found.");
                    }
                  }, 300); // slight delay lets react-pdf paint it

                  const canvas = pageContainerRef.current?.querySelector("canvas");
                  if (canvas) {
                    setPdfHeight(canvas.height);
                  }
                }}
              />
              {/* Render highlights */}
              {pageHighlights.map((hl, i) => {
                const mergedBoxes = mergeOverlappingBoxes(hl.position?.bounding_boxes || []);
                return mergedBoxes.map((box, j) => (
                  <EditableHighlight
                    key={`${hl.id}-box-${j}`}
                    box={box}
                    color={hl.color || "#FFFF00"}
                    isEditing={false}
                    
                  />   
                ));
              })}


              {links
                .filter(link => link.position && link.position.page === pageNumber)
                .map(link => {
                  const mergedBoxes = mergeOverlappingBoxes(link.position?.bounding_boxes || []);
                  return mergedBoxes.map((box, j) => (
                    <EditableHighlight
                      key={`link-${link.id}-box-${j}`}
                      box={box}
                      color="#9fcaffff"
                      isEditing={false}
                    />
                  ));
                })}


              {/* CHANGED: Floating toolbar */}
              {showToolbar && (
                <div
                  style={{
                    position: "absolute",
                    left: `${(window.innerWidth - 400) / 2}px`,
                    top: `${toolbarPosition.y - 20}px`,
                    transform: "translate(-50%, 0)",
                    background: "#fff",
                    borderRadius: 8,
                    boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                    zIndex: 2000,
                    padding: "8px 12px",
                    display: "flex",
                    gap: "8px",
                  }}
                >
                  <button 
                    onClick={() => { 
                      console.log("pendingHighlight before modal:", pendingHighlight)
                      setHighlightModalType("highlight"); 
                      setPendingHighlight(pendingHighlight); 
                      setShowHighlightModal(true); 
                      setShowToolbar(false); 
                    }}
                  >🖍️ Highlight</button>
                  <button 
                    onClick={() => { 
                      console.log("pendingHighlight before modal:", pendingHighlight)
                      setHighlightModalType("note"); 
                      setPendingHighlight(pendingHighlight); 
                      setShowHighlightModal(true); 
                      setShowToolbar(false); 
                    }}
                  >✏️ Note</button>
                  <button 
                    onClick={() => { 
                      console.log("pendingHighlight before modal:", pendingHighlight)
                      setHighlightModalType("tag"); 
                      setPendingHighlight(pendingHighlight); 
                      setShowHighlightModal(true); 
                      setShowToolbar(false); 
                    }}
                  >🏷️ Tag</button>
                  <button 
                    onClick={() => { 
                      console.log("pendingHighlight before modal:", pendingHighlight)
                      setHighlightModalType("link"); 
                      setPendingHighlight(pendingHighlight); 
                      setShowHighlightModal(true); 
                      setShowToolbar(false); 
                    }}
                  >🔗 Link</button>
                  <button onClick={() => setShowToolbar(false)}>Close</button>
                </div>
              )}

            </div>
          </Document>
        )}

      </div>
      {/* Sidebar */}
      <div
        style={{
          width: "400px",
          height: "100vh",
          position: "fixed",
          top: 0,
          right: 0,
          borderLeft: "1px solid #222",
          padding: "1rem",
          background: "#111",
          color: "#fff",
          overflowY: "auto",
          zIndex: 10,
          paddingTop: 100,
        }}
      >
        {/* Back Button */}
        <button
          style={{
            background: "#2563eb",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
            padding: "8px, 16px",
            fontWeight: 600,
            marginBottom: "1rem",
            cursor: "pointer",
            fontSize: "1rem",
            zIndex: 23,
            boxShadow: hoveredBackBtn
              ? "0 0 24px rgba(255,255,255,0.3)"
              : "none",
            transform: hoveredBackBtn ? "scale(1)" : "scale(0.97)",
            transition: "box-shadow 0.18s, transform 0.18s"
          }}
          onMouseEnter={() => setHoveredBackBtn(true)}
          onMouseLeave={() => setHoveredBackBtn(false)}
          onClick={() => {
            window.dispatchEvent(new Event("refresh-library"));
            navigate("/");
          }}
            
        >
          ← Back to Library
        </button>

        {/* New: Jump to page input */}
        <div style={{ marginBottom: "1rem", display: "flex", alignItems: "center", gap: "8px" }}>
          <label htmlFor="page-input" style={{ color: "#bbb" }}>Go to Page</label>
          <input
            id="page-input"
            type="number"
            min="1"
            max={numPages}
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const newPage = parseInt(pageInput, 10);
                if (!isNaN(newPage) && newPage >= 1 && newPage <= numPages) {
                  setPageNumber(newPage);
                } else {
                  // Optionally reset to current valid page if valid input on Enter
                  setPageInput(pageNumber.toString());
                }
                e.currentTarget.blur();
              }
            }}
            style={{
              width: "60px",
              padding: "4px 8px",
              borderRadius: "4px",
              border: "1px solid #444",
              background: "#333",
              color: "#fff",
              textAlign: "center",
            }}
          />
          <button
            onClick={() => {
              const newPage = parseInt(pageInput, 10);
              if (!isNaN(newPage) && newPage >= 1 && newPage <= numPages) {
                setPageNumber(newPage);
              }
            }}
            style={{
              background: "#2563eb",
              color: "#fff",
              border: "none",
              borderRadius: "4px",
              padding: "4px 8px",
              cursor: "pointer",
              fontWeight: 600,
              boxShadow: hoveredHighlight2
                ? "0 0 24px rgba(255,255,255,0.3)"
                : "none",
              transform: hoveredHighlight2 ? "scale(1)" : "scale(0.97)",
              transition: "box-shadow 0.18s, transform 0.18s"
            }}
            onMouseEnter={() => setHoveredHighlight2(true)}
            onMouseLeave={() => setHoveredHighlight2(false)}
          >
            Go
          </button>
        </div>


        {/* Sidebar content */}
        <HighlightModal
          open={showHighlightModal}
          onClose={() => setShowHighlightModal(false)}
          onSave={async ({ note, tags, color, link, type }) => {
            console.log("HighlightModal onSave called with:", { note, tags, color, link, type, pendingHighlight });

            // Defensive: fallback to "note" if type is missing and note is present
            const modalType = type || highlightModalType || (note ? "note" : "highlight");
            console.log("Resolved modalType:", modalType);

            let highlightPayload = {
              document_id: docId,
              tags,
              color,
              position: pendingHighlight.position,
              highlight_context: pendingHighlight.text,
              start_char: pendingHighlight.position.start_char,
              end_char: pendingHighlight.position.end_char,
            };

            let noteId = null;
            let highlightId = null;
            if (modalType === "note") {
              // 1. Create the highlight
              console.log("Creating highlight:", highlightPayload);
              const highlightRes = await api.post("/highlight", highlightPayload);
              highlightId = highlightRes.data.highlight_id;

              // 2. Create the note and link it to the highlight
              const notePayload = {
                document_id: Number(docId),
                content: note || "",
                page_number: pendingHighlight.position.page,
                tags: tags || "",
                highlight_id: highlightId,
              };
              console.log("Creating note:", notePayload);
              const noteRes = await api.post("/note", notePayload);
              noteId = noteRes.data.note_id;

              // 3. Update the highlight to set note_id
              console.log("Linking note to highlight:", { highlight_id: highlightId, note_id: noteId });
              await api.post("/edit_highlight", {
                highlight_id: highlightId,
                note_id: noteId,
              });
            } else {
              console.log("Creating highlight only:", highlightPayload);
              await api.post("/highlight", highlightPayload);
            }

            // Refresh highlights and notes
            const hlRes = await api.get(`/highlights/${docId}`);
            setHighlights(hlRes.data);
            const notesRes = await api.get(`/notes/${docId}`);
            const notesMap = {};
            notesRes.data.forEach(noteObj => {
              if (noteObj.highlight_id) {
                notesMap[noteObj.highlight_id] = noteObj;
              }
            });
            setNotesById(notesMap);
          }}
          selection={pendingHighlight}
          docId={docId}
          type={highlightModalType}
          openLinkModal={openLinkModal}
        />

        {/* Highlight Modal for editing existing highlights */}
        {editingHighlight && (
          <HighlightModal
            open={true}
            onClose={() => setEditingHighlight(null)}
            onSave={async ({ note, tags, color, link, type }) => {
              console.log("Edit modal onSave called");
              const payload = {
                highlight_id: editingHighlight.id,
                note: note || "",
                tags: tags || "",
                link: link || "",
                color: color || "#FFFF00",
              };
              if (editingHighlight.position) {
                payload.position = editingHighlight.position;
              }
              if (
                editingHighlight.note_id !== undefined && 
                editingHighlight.note_id !== null &&
                !isNaN(editingHighlight.note_id)
              ) {
                payload.note_id = editingHighlight.note_id;
              }
              console.log("Payload for /edit_highlight:", payload);
              await api.post("/edit_highlight", payload, { headers: { "Content-Type": "application/json" } });

              const hlRes = await api.get(`/highlights/${docId}`);
              setHighlights(hlRes.data);
              const notesRes = await api.get(`/notes/${docId}`);
              const notesMap = {};
              notesRes.data.forEach(noteObj => {
                if(noteObj.highlight_id) {
                  notesMap[noteObj.highlight_id] = noteObj;
                }
              });
              setNotesById(notesMap);

              setEditingHighlight(null);
            }}
            selection={{
              text: editingHighlight?.highlight_context,
              note: notesById[editingHighlight.id]?.content || editingHighlight?.note || "",
              tags: editingHighlight?.tags,
              link: editingHighlight?.link,
              color: editingHighlight?.color,
              position: editingHighlight?.position,
            }}
            docId={docId}
            isEdit={true}
            type={highlightModalType}
            onTypeChange={setHighlightModalType}
          />
        )}
        <h2 className="font-bold mb-2" style={{ color: "#fff" }}>
          Highlights (Page {pageNumber})
        </h2>
        <ul style={{ listStyle: "none", padding: 0}}>
          {links
            .filter(link => link.position && link.position.page === pageNumber)
            .map(link => (
              <li
                key={link.id}
                style={{
                  background: "#222",
                  color: "#fff",
                  marginBottom: "1rem",
                  padding: "1rem",
                  borderRadius: "0.5rem",
                  cursor: "pointer",
                  position: "relative",
                  overflow: "hidden",
                  border: "1px solid #a6a6a6ff", // light gray border
                  boxShadow: hoveredHighlight === link.id
                    ? "0 0 24px rgba(255, 255, 255, 0.5)"
                    : "none",
                  transform: hoveredHighlight === link.id ? "scale(1)" : "scale(0.97)",
                  transition: "box-shadow 0.18s, transform 0.18s"
                }}
                onMouseEnter={() => setHoveredHighlight(link.id)}
                onMouseLeave={() => setHoveredHighlight(null)}
                onClick={() => {
                  if (link.target_document_id && Number(link.target_document_id) !== Number(docId)) {
                    // Go to the linked page in a different book
                    navigate(`/reader/${link.target_document_id}?page=${link.target_id}`);
                  } else {
                    // Go to the linked page in the current book
                    setPageNumber(link.target_id);
                  }
                }}
              >
                <div style={{ fontWeight: "bold", marginBottom: "0.25rem", color: "#60a5fa" }}>
                  🔗 {link.name || "Unnamed Link"}
                </div>
                {link.target_document_id && Number(link.target_document_id) !== Number(docId) ? (
                  <div style={{ color: "#bbb", marginTop: "0.25rem" }}>
                    Linked to {documents[link.target_document_id]?.name || `Book ${link.target_document_id}`}, Page {link.target_id}
                  </div>
                ) : (
                  <div style={{ color: "#bbb", marginTop: "0.25rem" }}>
                    Linked to Page {link.target_id}
                  </div>
                )}

                {/* Optionally show the linked text */}
                {link.position && link.position.text && (
                  <div style={{ marginTop: "0.5rem", color: "#eee" }}>
                    <span style={{ 
                      background: "#333", 
                      padding: "2px 6px", 
                      borderRadius: "4px",
                      fontWeight: 600,
                      color: "#60a5fa"
                    }}>
                      {link.position.text}
                    </span>
                  </div>
                )}
              </li>
            ))}
          {pageHighlights.map((hl, i) => (
            <li
              key={hl.id || i}
              style={{
                background: "#222",
                color: "#fff",
                marginBottom: "1rem",
                padding: "1rem",
                borderRadius: "0.5rem",
                cursor: "pointer",
                position: "relative",
                overflow: "hidden",
                border: "1px solid #a6a6a6ff", // always light gray border
                boxShadow: hoveredHighlight === hl.id
                  ? "0 0 24px rgba(255,255,255,0.5)"
                  : "none",
                transform: hoveredHighlight === hl.id ? "scale(1)" : "scale(0.97)",
                transition: "box-shadow 0.18s, transform 0.18s"
              }}
              onMouseEnter={() => setHoveredHighlight(hl.id)}
              onMouseLeave={() => setHoveredHighlight(null)}
              onClick={() => {
                e.stopPropagation();
                setEditingHighlight(hl);
                setPendingHighlight({
                  ...hl,
                  text: hl.highlight_context,
                  color: hl.color,
                  position: hl.position,
                  id: hl.id,
                });

                if (notesById[hl.id]) {
                  setHighlightModalType("note");
                } else if (hl.tags) {
                  setHighlightModalType("tag");
                } else if (hl.link) {
                  setHighlightModalType("link");
                } else {
                  setHighlightModalType("highlight");
                }
              }}
            >
              {hoveredHighlight === hl.id && (
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                    zIndex: 5,
                    backdropFilter: "blur(2px)",
                    background: "rgba(34,34,34,0.2)",
                    pointerEvents: "none",
                    borderRadius: "0.5rem",
                  }}
                />
              )}
                    <div style={{ fontSize: "0.9rem", color: "#eee", marginBottom: "0.5rem" }}>
                      {/* Display note, tags, or link first */}
                      {notesById[hl.id] && (
                        <div style={{ fontWeight: "bold", marginBottom: "0.25rem" }}>
                          📝 {notesById[hl.id].content}
                        </div>
                      )}
                      {hl.tags && (
                        <div style={{ marginBottom: "0.25rem" }}>
                          {hl.tags.split(",").map(tag => (
                            <span key={tag} style={{
                              background:"#2563eb",
                              color:"#fff",
                              borderRadius:"4px",
                              padding:"2px 6px",
                              marginRight:"4px"
                            }}>
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                      {hl.link && (
                        <div style={{ marginBottom: "0.25rem" }}>
                          <a href={hl.link} target="_blank" rel="noopener noreferrer" style={{color:"#60a5fa"}}>
                            🔗 {hl.link}
                          </a>
                        </div>
                      )}
                      {/* Then show the referenced text */}
                      <div>
                        {hl.highlight_context || "No content"}
                      </div>
                    </div>

              {/* Hover buttons */}
              {hoveredHighlight === hl.id && (
                <div
                  style={{
                    position: "absolute",
                    top: "50%",
                    right: "50%",
                    transform: "translate(50%, -50%)",
                    display: "flex",
                    gap: "1rem",
                    zIndex: 10,
                  }}
                >

                <button
                  style={{
                    background: "#666",
                    color: "#fff",
                    borderRadius: "0.4rem", // bigger corners
                    padding: "0.5rem 1.2rem", // bigger padding
                    fontSize: "1.1rem",       // bigger text
                    fontWeight: 600,          // bold text
                    marginRight: "0.5rem",    // space between buttons
                    cursor: "pointer",
                    transition: "background 0.18s"
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingHighlight(hl);
                  }}
                >
                  Edit
                </button>
                <button
                  style={{ 
                    background: "#c00",
                    color: "#fff",
                    borderRadius: "0.4rem",
                    padding: "0.5rem 1.2rem",
                    fontSize: "1.1rem",
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "background 0.18s"
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteHighlight(hl.id);
                  }}
                >
                  Delete
                </button>
              </div>
              )} 
            </li>
          ))}
        </ul>

        {/* Previous Arrow */}
        {pageNumber > 1 && (
          <button
            onClick={goToPrevPage}
            aria-label="Go to previous page"
            style={{
              position: "fixed",
              top: "50%",
              left: "10px",
              transform: "translateY(-50%)",
              background: "#222",
              color: "#ffffffff",
              border: "none",
              width: "50px",
              height: "50px",
              fontSize: "24px",
              cursor: "pointer",
              zIndex: 20,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "background 0.3s ease",
            }}
            onMouseEnter={(e) => (e.target.style.background = "#22222277")}
            onMouseLeave={(e) => (e.target.style.background = "#2222221a")}
          >
            ←
          </button>  
        )}

        {/* Next Arrow */}
        {pageNumber < numPages && (
          <button
            onClick={goToNextPage}
            aria-label="Go to next page"
            style={{
              position: "fixed",
              top: "50%",
              right: "410px",
              transform: "translateY(-50%)",
              background: "#222",
              color: "#ffffffff",
              border: "none",
              width: "50px",
              height: "50px",
              fontSize: "24px",
              cursor: "pointer",
              zIndex: 20,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "background 0.3s ease",
            }}
            onMouseEnter={(e) => (e.target.style.background = "#22222277")}
            onMouseLeave={(e) => (e.target.style.background = "#2222221a")}
          >
            →
          </button>
        )}
        {/* Backlinks Section */}
        {backlinks.length > 0 && (
          <>
            <h2 style={{ color: "#60a5fa", fontWeight: 1000, marginTop: 24, fontSize: 16 }}>
              Backlinks to this page
            </h2>
            <ul style={{ listStyle: "none", padding: 0 }}>
              {backlinks.map(link => (
                <li
                  key={link.id}
                  style={{
                    background: "#222",
                    color: "#fff",
                    marginBottom: "1rem",
                    padding: "1rem",
                    borderRadius: "0.5rem",
                    cursor: "pointer",
                    position: "relative",
                    overflow: "hidden",
                    border: "1px solid #a6a6a6ff", // light gray border
                    boxShadow: hoveredHighlight === link.id
                      ? "0 0 24px rgba(255,255,255,0.5)"
                      : "none",
                    transform: hoveredHighlight === link.id ? "scale(1)" : "scale(0.97)",
                    transition: "box-shadow 0.18s, transform 0.18s"
                  }}
                  onMouseEnter={() => setHoveredHighlight(link.id)}
                  onMouseLeave={() => setHoveredHighlight(null)}
                  onClick={() => setPageNumber(link.position?.page)}
                >
                  <div style={{ fontWeight: "bold", color: "#60a5fa" }}>
                    🔙 {link.name || "Unnamed Link"}
                  </div>
                  <div style={{ color: "#bbb", marginTop: "0.25rem" }}>
                    {documents[link.document_id]
                      ? documents[link.document_id].name
                      : `Book ${link.document_id}`}
                    , Page {link.position?.page}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="text-sm mt-4" style={{ color: "#bbb" }}>
          Progress: {progress}% (Page {pageNumber} of {numPages})
        </div>
      </div>
    </div>
  );
}
