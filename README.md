# 🧠 Study Machine

A **local, offline-first study system** for deep reading, semantic note-taking, and cross-document knowledge linking. All data is stored securely on your **external hard drive**, with no cloud dependency.

---

## 🚀 Features

* 📚 Upload & read PDFs, books, and documents
* ✏️ Highlight text with color-coded meaning
* 📝 Attach structured notes to highlights or pages
* 🔗 Link ideas across multiple documents (bi-directional)
* 🧠 Semantic search across documents, highlights, and notes
* 💾 Stored locally in:

  ```
  MyStudyLibrary/
    ├── documents/
    ├── embeddings/
    ├── db/
    └── backups/
  ```
* 🔍 Works **fully offline**
* 🗂 Weekly auto-backup included

---

## 🧱 Tech Stack

| Layer        | Technology                                 |
| ------------ | ------------------------------------------ |
| Frontend     | React + Vite + TailwindCSS                 |
| Backend      | FastAPI (Python)                           |
| Database     | SQLite                                     |
| Vector Index | FAISS (HNSW)                               |
| Embeddings   | Sentence Transformers (`all-MiniLM-L6-v2`) |
| Storage      | Local external drive                       |
| Backup       | Python script + Scheduler/Cron             |

---

## 📦 Project Structure

```
.
├── backend/
│   ├── app/
│   ├── migrations/
│   └── main.py
├── frontend/
│   ├── src/
│   └── index.html
└── MyStudyLibrary/   # External drive recommended
```

---

## 🔧 Setup Instructions

### **1. Backend Setup**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Start backend:

```bash
uvicorn main:app --reload
```

### **2. Frontend Setup**

```bash
cd frontend
npm install
npm run dev
```

---

## 🔍 Running the App

* Backend running at: **[http://localhost:8000](http://localhost:8000)**
* Frontend running at: **[http://localhost:5173](http://localhost:5173)** (or whichever port Vite assigns)

Keep **both** running while using the app.

---

## 💾 Backups

The project includes a script that weekly:

* Compresses `db/` + `embeddings/`
* Stores backup inside:

  ```
  MyStudyLibrary/backups/YYYY-MM-DD.zip
  ```

Set this to run via:

* **Windows Task Scheduler** OR
* **cron (Linux / macOS)**

---

## 🛣 Roadmap

* PDF in-reader page navigation refinements
* Video stream to pdf (future)
* Optional local LLM summarizer (future)

---

## 🏛 License

This project is licensed under the **MIT License**.
See `LICENSE` for details.
