# Teacher Agent · AI Workstation for Educators

[简体中文](README.md) | English

**An AI workstation designed for classroom teachers: natural-language intent routing across 120 teaching workflows, local document ingestion, and editable DOCX deliverables.**

[![CI](https://github.com/Piloting06/teacher-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/Piloting06/teacher-agent/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19%20%2B%20Vite-0f172a?style=flat-square)
![Python](https://img.shields.io/badge/search__router-Python%20stdlib-0f172a?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-0f172a?style=flat-square)

Educators describe what they need in plain everyday language instead of wrestling with prompt templates. `teacher-agent` maps natural language intents to **120 structured teaching tools** spanning lesson planning, quizzes, grading feedback, parent communication, and class management, parses uploaded PDFs/Word docs/spreadsheets locally, and exports editable `.docx` deliverables.

<p align="center">
  <img src="design/teacher-ai-home-search-refined-v1.png" width="100%" alt="Teacher Agent Home & Natural Language Search UI" />
</p>

## Architecture

- **`search_router/` (Zero-Dependency Python)**: Intent taxonomy (`taxonomy.py`), alias matching, clarification prompts, and deterministic ranking (`router.py`) backed by evaluation datasets in `data/` and unit tests in `tests/`.
- **`prototype/` (React 19 + Vite + Cloudflare Worker)**: Interactive workstation frontend with client-side parsing (`pdfjs-dist`, `mammoth`, `xlsx`), DOCX generation (`docx`), and Worker-based LLM generation pipelines (`prototype/worker/`).

## Quickstart

```bash
# 1. Python search router unit tests & retrieval benchmark (stdlib only)
python3 -m unittest discover -s tests -v
python3 scripts/evaluate_search.py

# 2. Web workstation build & tests
cd prototype
pnpm install
pnpm run build
pnpm run test:sites
pnpm run test:search
```

Copy `prototype/.env.example` to `prototype/.env.local` to configure an LLM API key for live generation.

## License

[MIT](LICENSE)
