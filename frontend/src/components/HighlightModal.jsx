import { useState, useEffect } from "react";
import LinkModal from "./LinkModal";

export default function HighlightModal({ open, onClose, onSave, selection, docId, isEdit, type, onTypeChange, usedTags = [], openLinkModal }) {
    const [note, setNote] = useState("");
    const [tags, setTags] = useState("");
    const [color, setColor] = useState("#FFFF00");
    const [link, setLink] = useState("");
    const [hoverAdd, setHoveredAdd] = useState(null);

    useEffect(() => {
        setNote(selection?.note || "");
        setTags(selection?.tags || "");
        setColor(selection?.color || "#FFFF00");
        setLink(selection?.link || "");
    }, [selection]);

    if (!open || !selection) return null;

    const handleSave = () => {
        console.log("HighlightModal handleSave called with", { note, tags, color, link, type, selection });
        onSave({ note, tags, color, link, type });
        onClose();
    };

    // Show "Add" buttons for types not currently selected
    const addOptions = [];
    if (type !== "note") addOptions.push({ label: "Note", value: "note" });
    if (type !== "tag") addOptions.push({ label: "Tag", value: "tag" });
    if (type !== "link") addOptions.push({ label: "Link", value: "link" });

    return (
        <div
            style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(0,0,0,0.4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 50,
                width: "100%",
                height: "100%",
            }}
        >
            <div
                style={{
                    background: "#fff",
                    padding: "1.5rem",
                    borderRadius: "0.75rem",
                    boxShadow: "0 10px 32px rgba(0,0,0,0.15)",
                    width: "24rem",
                    color: "#222",
                    position: "relative"
                }}
            >
                <h2 style={{ fontSize: "1.125rem", fontWeight: "bold", marginBottom: "1rem" }}>
                    {isEdit
                        ? "Edit Highlight"
                        : type === "note"
                        ? "Add Note"
                        : type === "tag"
                        ? "Add Tag"
                        : type === "link"
                        ? "Add Link"
                        : "Add Highlight"}
                </h2>
                {type === "note" && (
                    <div style={{ marginBottom: "0.5rem" }}>
                        <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 500 }}>Note</label>
                        <textarea
                            style={{
                                width: "100%",
                                border: "1px solid #ccc",
                                borderRadius: "0.375rem",
                                padding: "0.5rem",
                                resize: "vertical",
                            }}
                            rows={4}
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            placeholder="Write your note here..."
                        />
                    </div>
                )}
                {type === "tag" && (
                    <div style={{ marginBottom: "0.5rem" }}>
                        <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 500 }}>Tags (comma separated)</label>
                        <input
                            style={{
                                width: "100%",
                                border: "1px solid #ccc",
                                borderRadius: "0.375rem",
                                padding: "0.5rem",
                                marginBottom: "0.5rem"
                            }}
                            value={tags}
                            onChange={e => setTags(e.target.value)}
                            placeholder="tag1, tag2, tag3"
                        />
                        {usedTags.length > 0 && (
                            <div style={{ marginTop: "0.5rem" }}>
                                <label style={{ fontSize: "0.875rem", fontWeight: 500 }}>Select from previous tags:</label>
                                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.25rem" }}>
                                    {usedTags.map(tag => (
                                        <span
                                            key={tag}
                                            style={{
                                                background: "#e5e7eb",
                                                color: "#222",
                                                padding: "0.25rem 0.75rem",
                                                borderRadius: "0.375rem",
                                                cursor: "pointer",
                                                fontSize: "0.85rem"
                                            }}
                                            onClick={() => {
                                                const tagList = tags.split(",").map(t => t.trim()).filter(Boolean);
                                                if (!tagList.includes(tag)) {
                                                    setTags(tagList.concat(tag).join(", "));
                                                }
                                            }}
                                        >
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
                {type === "link" && (
                    <div style={{ marginBottom: "0.5rem" }}>
                        <button
                            style={{
                                background: "#2563eb",
                                color: "#fff",
                                padding: "0.5rem 1rem",
                                borderRadius: "0.375rem",
                                border: "none",
                                cursor: "pointer",
                                marginBottom: "0.5rem"
                            }}
                            onClick={() => openLinkModal({
                                sourceType: "highlight",
                                sourceId: selection?.id,
                                docId: docId,
                                position: {
                                    ...selection?.position,
                                    text: selection.text,
                                },
                                onLinkCreated: (link) => {
                                    setLink(link.url || "");
                                }
                            })}
                        >
                            Open Link Modal
                        </button>
                    </div>
                )}
                <div style={{ marginBottom: "0.5rem" }}>
                    <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 500 }}>Highlight Color</label>
                    <input
                        type="color"
                        value={color}
                        onChange={e => setColor(e.target.value)}
                        style={{
                            width: "3rem",
                            height: "2rem",
                            border: "1px solid #ccc",
                            borderRadius: "0.375rem",
                            background: color,
                        }}
                    />
                </div>
                <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
                    <button
                        style={{
                            background: "#2563eb",
                            color: "#fff",
                            padding: "0.5rem 1rem",
                            borderRadius: "0.375rem",
                            border: "none",
                            cursor: "pointer",
                        }}
                        onClick={handleSave}
                    >
                        Save
                    </button>
                    <button
                        style={{
                            background: "#e5e7eb",
                            color: "#222",
                            padding: "0.5rem 1rem",
                            borderRadius: "0.375rem",
                            border: "none",
                            cursor: "pointer",
                        }}
                        onClick={onClose}
                    >
                        Cancel
                    </button>
                </div>
                {/* Add More Section */}
                {addOptions.length > 0 && (
                    <div style={{ marginTop: "1rem", display: "flex", gap: "0.5rem" }}>
                        {addOptions.map(opt => (
                            <button
                                key={opt.value}
                                style={{
                                    background: hoverAdd === opt.value ? "#2563eb" : "#e5e7eb",
                                    color: hoverAdd === opt.value ? "#fff" : "#222",
                                    padding: "0.5rem 1rem",
                                    borderRadius: "0.375rem",
                                    border: "none",
                                    cursor: "pointer",
                                    transition: "background 0.3s, color 0.3s"
                                }}
                                onMouseEnter={() => setHoveredAdd(opt.value)}
                                onMouseLeave={() => setHoveredAdd(null)}
                                onClick={() => {
                                    if (onTypeChange) onTypeChange(opt.value);
                                }}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}