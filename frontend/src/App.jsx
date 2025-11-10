import { useState, useEffect, useRef } from 'react';
import './App.css';
import api from "./api/axios";
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import LibraryView from "./pages/LibraryView";
import ReaderView from "./pages/ReaderView";
import SearchResultsView from "./pages/SearchResultsView";
import NotesView from "./pages/NotesView";
import LinkModal from "./components/LinkModal";
import './index.css';
import HighlightModal from "./components/HighlightModal";

function AppHeader() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [docs, setDocs] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState("all");
  const [hoveredBtn, setHoveredBtn] = useState(""); // Track which button is hovered
  const [searchHovered, setSearchHovered] = useState(false);
  const selectRef = useRef(null);

  useEffect(() => {
    api.get("/documents")
      .then(res => setDocs(res.data.documents || []));
  }, []);

  return (
    <div style={{
      width: "100vw",
      height: 56,
      background: "#000000ff",
      color: "#fff",
      padding: "12px 32px",
      display: "flex",
      alignItems: "center",
      position: "sticky",
      borderBottom: "1px solid #ffffffff",
      top: 0,
      zIndex: 100,
      boxShadow: "0 0 0px rgba(255,255,255,0.35)",
      justifyContent: "space-between",
      overflow: "hidden",
    }}>
      {/* Left: App Name */}
      <span
        style={{
          fontWeight: 700,
          fontSize: 22,
          cursor: "pointer",
          color: "#fff",
          letterSpacing: 1,
          marginRight: 16
        }}
        onClick={() => navigate("/")}
      >
        MyStudyLibrary
      </span>
      {/* Center: Search Bar */}
      <form
        onSubmit={e => {
          e.preventDefault();
          if (query.trim()) {
            let searchUrl = `/search?q=${encodeURIComponent(query.trim())}`;
            if (selectedDoc !== "all") {
              searchUrl += `&docId=${selectedDoc}`;
            }
            navigate(searchUrl);
          }
        }}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flex: 1,
          justifyContent: "center"
        }}
      >
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search notes, highlights, chunks..."
          style={{
            width: 400,
            padding: "8px 12px",
            borderRadius: 6,
            border: searchHovered 
              ? "2.5px solid #fff"
              : "1px solid #7a7a7aff",
            fontSize: 16,
            color: "#fff",
            background: "#222",
            outline: "none",
            transition: "border 0.2s"
          }}
          onMouseEnter={() => setSearchHovered(true)}
          onMouseLeave={() => setSearchHovered(false)}
          onFocus={() => setSearchHovered(true)}
          onBlur={() => setSearchHovered(false)}
        />
        <select
          ref={selectRef}
          value={selectedDoc}
          onChange={e => setSelectedDoc(e.target.value)}
          onMouseEnter={() => selectRef.current && selectRef.current.focus()}
          onMouseLeave={() => selectRef.current && selectRef.current.blur()}
          style={{
            padding: "8px 12px",
            borderRadius: 6,
            border: "1px solid #7a7a7aff",
            fontSize: 16,
            color: "#ffffffff",
            background: "#222",
            marginLeft: 0,
            minWidth: 160
          }}
        >
          <option value="all">All Books</option>
          {docs.map(doc => (
            <option key={doc.id} value={doc.id}>{doc.title}</option>
          ))}
        </select>
        <button
          type="submit"
          style={{
            background: "#2563eb",
            color: "#fff",
            borderRadius: 6,
            border: "none",
            padding: "8px 20px",
            fontWeight: 600,
            fontSize: 16,
            cursor: "pointer",
            boxShadow: hoveredBtn === "searchsubmit"
              ? "0 0 16px rgba(255, 255, 255, 0.150)"
              : "0 0 16px rgba(205, 205, 205, 0.15)",
            transform: hoveredBtn === "searchsubmit" ? "scale(1.0)" : "scale(.96)",
            transition: "transform 0.2s, box-shadow 0.2s"
          }}
          onMouseEnter={() => setHoveredBtn("searchsubmit")}
          onMouseLeave={() => setHoveredBtn("")}
        >
          Search
        </button>
      </form>
      {/* Right: Navigation Tabs */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button
          style={{
            background: "#2563eb",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
            fontWeight: 600,
            fontSize: 16,
            cursor: "pointer",
            marginRight: 8,
            padding: "8px 20px",
            boxShadow: hoveredBtn === "library"
              ? "0 0 16px rgba(255, 255, 255, 0.150)"
              : "0 0 16px rgba(205, 205, 205, 0.15)",
            transform: hoveredBtn === "library" ? "scale(1.0)" : "scale(.96)",
            transition: "transform 0.2s, box-shadow 0.2s"
          }}
          onClick={() => navigate("/")}
          onMouseEnter={() => setHoveredBtn("library")}
          onMouseLeave={() => setHoveredBtn("")}
        >
          Library
        </button>
        <button
          style={{
            background: "#2563eb",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
            fontWeight: 600,
            fontSize: 16,
            cursor: "pointer",
            marginRight: 8,
            padding: "8px 20px",
            boxShadow: hoveredBtn === "notes"
              ? "0 0 16px rgba(255, 255, 255, 0.150)"
              : "0 0 16px rgba(205, 205, 205, 0.15)",
            transform: hoveredBtn === "notes" ? "scale(1.0)" : "scale(.96)",
            transition: "transform 0.2s, box-shadow 0.2s"
          }}
          onClick={() => navigate("/notes")}
          onMouseEnter={() => setHoveredBtn("notes")}
          onMouseLeave={() => setHoveredBtn("")}
        >
          Notes
        </button>
        <button
          style={{
            background: "#2563eb",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
            fontWeight: 600,
            fontSize: 16,
            cursor: "pointer",
            marginRight: 8,
            padding: "8px 20px",
            boxShadow: hoveredBtn === "search"
              ? "0 0 16px rgba(255, 255, 255, 0.150)"
              : "0 0 16px rgba(205, 205, 205, 0.15)",
            transform: hoveredBtn === "search" ? "scale(1.0)" : "scale(.96)",
            transition: "transform 0.2s, box-shadow 0.2s"
          }}
          onClick={() => navigate("/search")}
          onMouseEnter={() => setHoveredBtn("search")}
          onMouseLeave={() => setHoveredBtn("")}
        >
          Search
        </button>
      </div>
    </div>
  );
}

function App() {
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkModalProps, setLinkModalProps] = useState({
    sourceType: null,
    sourceId: null,
    docId: null,
    onLinkCreated: null,
  });

  const openLinkModal = (props) => {
    setLinkModalProps(props);
    setLinkModalOpen(true);
  };

  return (
    <BrowserRouter>
      <AppHeader />
      <Routes>
        <Route path="/" element={<LibraryView openLinkModal={openLinkModal} />} />
        <Route path="/reader/:docId" element={<ReaderView openLinkModal={openLinkModal} />} />
        <Route path="/search" element={<SearchResultsView openLinkModal={openLinkModal} />} />
        <Route path="/notes" element={<NotesView openLinkModal={openLinkModal} />} />
      </Routes>
      <LinkModal
        open={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        {...linkModalProps}
      />
    </BrowserRouter>
  );
}

export default App;