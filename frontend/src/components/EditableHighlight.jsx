import { useRef } from "react";



export default function EditableHighlight({ box, onResize, onDrag, isEditing, color, note }) {
    const nodeRef = useRef(null);


  return (
    <div
      ref={nodeRef}
      style={{
        position: "absolute",
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        backgroundColor: color?.startsWith("#") ? color : `#${color}` || "rgba(255,255,0,0.5)",
        opacity: 0.35,
        zIndex: 100,
        pointerEvents: "none",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#000",
        fontSize: "0.8rem",
        fontWeight: "bold",
        textAlign: "center",
      }}
      title={note}
    >
      {note}
    </div>
  );
}