import { useEffect, useState } from "react";
import api from "../api/axios";
import UploadModal from "../components/UploadModal";
import { pdfjs } from "react-pdf";
import { useNavigate } from "react-router-dom";
import workerSrc from "pdfjs-dist/build/pdf.worker?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

const getRelativeTime = (timestamp) => {
    if (!timestamp) return "Never";
    const now = new Date();
    const lastRead = new Date(timestamp);
    const diffInSeconds = Math.floor((now - lastRead) / 1000);

    if (diffInSeconds < 60) {
        return "Just now";
    } else if (diffInSeconds < 3600) {
        const minutes = Math.floor(diffInSeconds / 60);
        return `${minutes} min${minutes !== 1 ? "s" : ""} ago`;
    } else if (diffInSeconds < 86400) {
        const hours = Math.floor(diffInSeconds / 3600);
        return `${hours} hour${hours !== 1 ? "s" : ""} ago`;
    } else {
        const days = Math.floor(diffInSeconds / 86400);
        return `${days} day${days !== 1 ? "s" : ""} ago`;
    }
};

export default function LibraryView({ openLinkModal }) {
    const [docs, setDocs] = useState([]);
    const [showUpload, setShowUpload] = useState(false);
    const [thumbnails, setThumbnails] = useState({});
    const navigate = useNavigate();
    const [hoveredDocId, setHoveredDocId] = useState(null);
    const [hoveredNotes, setHoveredNotes] = useState(false);
    const [hoveredUpload, setHoveredUpload] = useState(false);

    const fetchDocs = async () => {
        const res = await api.get("/documents");
        setDocs(res.data.documents || []);
    };

    const generateThumbnail = async (doc) => {
        try {
            const response = await api.get(`document/${doc.id}/file`, { responseType: "arraybuffer" });
            const unit8Array = new Uint8Array(response.data);
            const pdf = await pdfjs.getDocument({ data: unit8Array }).promise;
            const page = await pdf.getPage(1);
            const viewport = page.getViewport({ scale: 1 });
            const canvas = document.createElement("canvas");
            const context = canvas.getContext("2d");
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            await page.render({ canvasContext: context, viewport }).promise;
            return canvas.toDataURL();
        } catch (err) {
            console.error("Error generating thumbnail:", err);
            return null;
        }
    };

    const fetchThumbnails = async () => {
        const thumbnailsMap = {};
        for (const doc of docs) {
            const thumbnail = await generateThumbnail(doc);
            thumbnailsMap[doc.id] = thumbnail;
        }
        setThumbnails(thumbnailsMap);
    };

    const handleDelete = async (docId) => {
        if (window.confirm("Are you sure you want to delete this document?")) {
            try {
                await api.delete(`/document/${docId}`);
                alert("Document deleted successfully.");
                fetchDocs();
            } catch (err) {
                console.error("Error deleting document:", err);
                alert("Failed to delete the document.");
            }
        }
    };

    useEffect(() => { 
        fetchDocs(); 
        const handler = () => fetchDocs();
        window.addEventListener("refresh-library", handler);
        return () => window.removeEventListener("refresh-library", handler);
    }, []);
    useEffect(() => { if (docs.length > 0) fetchThumbnails(); }, [docs]);

    return (
        <div
            style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100vw",
                height: "100vh",
                background: "#000000ff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                paddingTop: 56,
            }}
        >
            <div
                style={{
                    background: "#fff",
                    borderRadius: 16,
                    boxShadow: "0 0 48px rgba(255,255,255,0.7)",
                    padding: 32,
                    width: "100%",
                    maxWidth: 1400,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center"
                }}
            >
                <div style={{
                    width: "100%",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 24
                }}>
                    <h1 style={{ fontSize: 32, fontWeight: 700, color: "#1f2937" }}>Library</h1>
                        <div>
                            <button
                                style={{
                                    background: "#2563eb",
                                    color: "#fff",
                                    padding: "8px 20px",
                                    borderRadius: 8,
                                    fontWeight: 600,
                                    border: "none",
                                    cursor: "pointer",
                                    marginRight: 12,
                                    boxShadow: hoveredNotes
                                        ? "0 8px 32px rgba(0, 0, 0, 0.35)"
                                        : "0 8px 32px rgba(0,0,0,0.15)",
                                    transform: hoveredNotes ? "scale(1.07)" : "scale(1)",
                                    transition: "box-shadow 0.2s, transform 0.2s",
                                }}
                                onClick={() => navigate("/notes")}
                                onMouseEnter={() => setHoveredNotes(true)}
                                onMouseLeave={() => setHoveredNotes(false)}
                            >
                                Notes
                            </button>
                            <button
                                style={{
                                    background: "#2563eb",
                                    color: "#fff",
                                    padding: "8px 20px",
                                    borderRadius: 8,
                                    fontWeight: 600,
                                    border: "none",
                                    cursor: "pointer",
                                    boxShadow: hoveredUpload
                                        ? "0 8px 32px rgba(0, 0, 0, 0.35)"
                                        : "0 8px 32px rgba(0,0,0,0.15)",
                                    transform: hoveredUpload ? "scale(1.07)" : "scale(1)",
                                    transition: "box-shadow 0.2s, transform 0.2s",
                                }}
                                onClick={() => setShowUpload(true)}
                                onMouseEnter={() => setHoveredUpload(true)}
                                onMouseLeave={() => setHoveredUpload(false)}
                            >
                                Upload
                            </button>
                        </div>    
                    </div>
                <div
                    style={{
                        width: "100%",
                        display: "grid",
                        gridTemplateColumns: "repeat(6, 1fr)",
                        gap: 24
                    }}
                >
                    {docs.map((doc) => (
                        <div
                            key={doc.id}
                            onMouseEnter={() => setHoveredDocId(doc.id)}
                            onMouseLeave={() => setHoveredDocId(null)}
                            style={{
                                background: "#fef9f9ff",
                                color: "#111",
                                borderRadius: 12,
                                border: "1px solid #ffffffff",
                                boxShadow: hoveredDocId === doc.id
                                    ? "0 8px 48px rgba(0, 0, 0, 0.35)" // More prominent on hover
                                    : "0 8px 32px rgba(0,0,0,0.25)",
                                transform: hoveredDocId === doc.id ? "scale(1.04)" : "scale(1)",
                                transition: "box-shadow 0.2s, transform 0.2s",
                                padding: 10,
                                position: "relative",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                minWidth: 0
                            }}
                        >
                            <button
                                style={{
                                    position: "absolute",
                                    top: 8,
                                    right: 8,
                                    background: "#dc2626",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: 6,
                                    padding: "2px 8px",
                                    fontSize: 12,
                                    cursor: "pointer"
                                }}
                                onClick={() => handleDelete(doc.id)}
                                title="Delete"
                            >
                                ×
                            </button>
                            {thumbnails[doc.id] ? (
                                <img
                                    src={thumbnails[doc.id]}
                                    alt={doc.title}
                                    style={{
                                        width: "100%",
                                        height: 80,
                                        objectFit: "cover",
                                        borderRadius: 8,
                                        marginBottom: 8
                                    }}
                                />
                            ) : (
                                <div
                                    style={{
                                        width: "100%",
                                        height: 80,
                                        background: "#e5e7eb",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        borderRadius: 8,
                                        marginBottom: 8,
                                        fontSize: 12,
                                        color: "#6b7280"
                                    }}
                                >
                                    Loading...
                                </div>
                            )}
                            <div style={{
                                fontWeight: 600,
                                fontSize: 13,
                                textAlign: "center",
                                width: "100%",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap"
                            }}>{doc.title}</div>
                            <div style={{
                                fontSize: 12,
                                color: "#4b5563",
                                textAlign: "center"
                            }}>
                                Progress: {doc.progress_percent ? Math.round(doc.progress_percent * 10) / 10 : 0}%
                            </div>
                            <div style={{
                                fontSize: 11,
                                color: "#9ca3af",
                                textAlign: "center"
                            }}>
                                Last read: {getRelativeTime(doc.last_read_date)}
                            </div>
                            <button
                                style={{
                                    marginTop: 8,
                                    width: "100%",
                                    background: "#dbeafe",
                                    color: "#2563eb",
                                    fontSize: 12,
                                    padding: "4px 0",
                                    borderRadius: 6,
                                    border: "none",
                                    cursor: "pointer",
                                    fontWeight: 500
                                }}
                                onClick={() => navigate(`/reader/${doc.id}?page=${doc.last_read_page || 1}`)}
                            >
                                Open
                            </button>
                        </div>
                    ))}
                </div>
            </div>
            <UploadModal
                open={showUpload}
                onClose={() => setShowUpload(false)}
                onSuccess={fetchDocs}
            />
        </div>
    );
}