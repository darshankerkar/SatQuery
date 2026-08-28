from fastapi import FastAPI

app = FastAPI(
    title="SatQuery AI",
    description="SIH26167 — Interactive Vision-Language Assistant for Multimodal Remote Sensing Image Analysis",
    version="0.1.0",
)


@app.get("/")
def root():
    return {"message": "SatQuery AI backend is running."}
