# Corpus

> Your personal knowledge base — save anything, find it later.

Corpus is a full-stack personal knowledge management app. Save links, notes, and images from anywhere on the web, and let AI organize them for you — so nothing you find ever gets lost again.



---

## ✨ Features

- **Save from anywhere** — Chrome extension lets you save links, selected text, and images in one click, right from your right-click menu.
- **AI-powered organization** — Automatic TLDR generation and auto-tagging (via Groq/LLaMA) so every save is summarized and categorized without manual effort.
- **Smart Search** — Full-text and semantic search across everything you've ever saved.
- **Spaces** — Group related saves into dedicated collections/projects.
- **Drift Mode** — Resurfaces old saves at random, so forgotten gems don't stay forgotten.
- **Persistent login** — Sign in once via the extension; stays authenticated for months using secure token refresh, no repeated logins.
- **Credit system** — Usage-based limits for AI features.

---

## 📸 Screenshots
 
### Web App — Dashboard
![Dashboard](./dashboard.png)
 
### Tags Search
![tags](./tags.png)
 
### Spaces
![Spaces](./spaces.png)
 
### Drift Mode
![Drift Mode](./drift.png)

---

## 🛠️ Tech Stack

| Layer         | Tech                                      |
|---------------|--------------------------------------------|
| Frontend      | React, MERN stack                          |
| Backend       | Node.js, Express                           |
| Database      | MongoDB                                    |
| AI            | Groq (LLaMA) — summarization & tagging     |
| Semantic search | LangChain.js + Gemini embeddings + MongoDB Atlas Vector Search |
| Auth          | JWT (access + refresh tokens)              |
| Deployment    | Vercel (frontend), Render (backend)        |

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- MongoDB Atlas cluster (the free M0 tier works; semantic search needs Atlas)
- Groq API key
- Gemini API key (for embeddings)

### Setup

```bash
# Clone the repo
git clone https://github.com/dSAxmonis/corpus.git
cd corpus

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Add your MongoDB URI, JWT secrets, and Groq API key

# Run locally
npm run dev
```



## 🔎 Semantic Search (LangChain)

The "Deep Recall" search finds saves by **meaning**, not just by matching words. It's built with [LangChain.js](https://js.langchain.com) in `corpus-server/services/semantic/`:

| Step | LangChain piece | File |
|---|---|---|
| Item → `Document` (`pageContent` + `metadata`) | `@langchain/core/documents` | `indexer.js` |
| Split long text into overlapping chunks | `RecursiveCharacterTextSplitter` | `indexer.js` |
| Text → 768-d vectors (Gemini `gemini-embedding-001`) | `GoogleGenerativeAIEmbeddings` | `embeddings.js` |
| Store and search vectors in the `item_chunks` collection | `MongoDBAtlasVectorSearch` | `vectorStore.js` |
| Query → best chunks → best items | `similaritySearchWithScore` | `search.js` |

Items are indexed automatically when they're saved or edited, and removed when they're deleted.

**One-time setup** (in `corpus-server/`, with `MONGO_URI` and `GEMINI_API_KEY` set in `.env`):

```bash
npm run search:setup     # creates the Atlas Vector Search index (waits until it's ready)
npm run search:reindex   # embeds all existing items
```

Tuning knobs (chunk size, overlap, minimum score) live in `services/semantic/config.js`. The server logs the top scores for every semantic query, so you can pick a sensible `SEMANTIC_MIN_SCORE`.

## 📁 Project Structure

```
corpus/
├── client/          # React frontend
├── server/          # Express backend & API
├── assets/           # README images/screenshots
└── README.md
```

---

## 🗺️ future roadmap
- [ ] Vector search / RAG for semantic recall
- [ ] Redis caching layer
- [ ] CI/CD pipeline
- [ ] Mobile app

---

## 📄 License

MIT
---
🌱 made my Monis

