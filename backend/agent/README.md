# Agent

This directory will contain the agentic orchestration layer for SatQuery AI.

## Responsibilities

The agent is responsible for:

- **Query Understanding** — Parsing and interpreting natural-language user queries.
- **Model Selection** — Choosing the appropriate specialist model(s) based on query type and input modality.
- **Task Sequencing** — Orchestrating multi-step pipelines when more than one model is required.
- **Result Integration** — Combining outputs from specialist models into a coherent, user-facing response with visual evidence and confidence scores.

The orchestration logic, prompt engineering, tool definitions, and agent runtime code will be implemented here.
