# SatQuery AI

**SIH26167** — An Interactive Vision-Language Assistant for Multimodal Remote Sensing Image Analysis through Text Queries.

## About

SatQuery AI is an agentic multimodal satellite-image analysis system that allows users to upload optical, SAR, or paired satellite imagery and ask questions in natural language. An AI agent routes queries to specialized vision models and returns textual answers with visual evidence and confidence information.

## Repository Structure

| Directory | Description |
|-----------|-------------|
| `frontend/` | Next.js frontend application |
| `backend/` | FastAPI backend server |
| `models/` | Specialist AI/ML models (VQA, Captioning, Grounding, Change Detection, Optical-SAR Fusion) |
| `agent/` | Agentic orchestration layer |
| `evaluation/` | Benchmark and evaluation work |
| `docs/` | Project and technical documentation |

## Getting Started

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Unix: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).
