import { useRef, useState, useEffect } from "react";
import api from "../api/axios";


export default function UploadModal({ open, onClose, onSuccess }) {
    const fileInput = useRef();
    const modalRef = useRef();
    const [uploading, setUploading] = useState(false);
    const [success, setSuccess] = useState(false);

    useEffect(() => {
        function handleClickOutside(event) {
            if (modalRef.current && !modalRef.current.contains(event.target)) {
                onClose();
            }
        }
        if (open) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        }
    }, [open, onClose]);

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setUploading(true);
        const formData = new FormData();
        formData.append("file", file);
        try {
            const response = await api.post("/upload", formData, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            setSuccess(true);
            onSuccess();
            setTimeout(() => {
                setSuccess(false);
                onClose();
            }, 1500);
        } catch (err) {
            console.error("upload error:", err);
            alert("Upload failed");
        } finally {
            setUploading(false);
        }
    };

    if (!open) return null;
    return (
        <div
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 50,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "rgba(0,0,0,0.25)",
                backdropFilter: "blur(8px)",
                transition: "opacity 0.2s"
            }}
        >
            <div
                ref={modalRef}
                style={{
                    background: "#fff",
                    padding: "1.5rem",
                    borderRadius: "0.75rem",
                    boxShadow: "0 10px 32px rgba(0,0,0,0.15)",
                    width: "20rem",
                    color: "#222",
                    animation: "fadeIn 0.2s"
                }}
            >
                <h2 style={{ fontSize: "1.125rem", fontWeight: "bold", marginBottom: "1rem" }}>Upload File</h2>
                <input
                    type="file"
                    ref={fileInput}
                    onChange={handleFileChange}
                    disabled={uploading}
                    style={{ marginBottom: "1rem" }}
                />
                {uploading && <div style={{ color: "#2563eb" }}>Uploading...</div>}
                {success && <div style={{ color: "#16a34a" }}>Upload Successful!</div>}
                <button
                    style={{
                        marginTop: "1rem",
                        padding: "0.5rem 1rem",
                        background: "#e5e7eb",
                        borderRadius: "0.375rem",
                        border: "none",
                        cursor: "pointer"
                    }}
                    onClick={onClose}
                    disabled={uploading}
                >
                    Close
                </button>
            </div>
            <style>
                {`
                @keyframes fadeIn {
                    from { opacity: 0; transform: scale(0.95);}
                    to { opacity: 1; transform: scale(1);}
                }
                `}
            </style>
        </div>
    );
}