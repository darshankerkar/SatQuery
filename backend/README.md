# Backend

FastAPI backend for SatQuery AI.

## Setup

```bash
# Create and activate a virtual environment
python -m venv .venv

# Windows
.venv\Scripts\activate

# Unix / macOS
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

## Running

```bash
uvicorn app.main:app --reload
```

The API will be available at `http://localhost:8000`.  
Interactive docs: `http://localhost:8000/docs`.

## Structure

```
backend/
├── app/
│   └── main.py      # FastAPI application entry point
├── requirements.txt
└── README.md
```

API routes, services, schemas, and model integrations will be added by the backend team.
