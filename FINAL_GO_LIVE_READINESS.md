# AnvayaSethu — Final Go-Live Readiness Report (`FINAL_GO_LIVE_READINESS.md`)

**Verification Date:** 2026-12-11  
**Workspace:** `ANVAYASETHU FINAL ONE`  
**Go-Live Recommendation:** **SAFE TO DEPLOY** (with clear transparency on NLP/STT/TTS scope and required Render environment variables).

---

## 1. Actual RAG & NLP Implementation Status

Inspected file: `backend/services/ai_service.py` (with `backend/tests/test_nlp_eval.py`).

| Component | Status | Actual Technology Used |
| :--- | :--- | :--- |
| **Document Ingestion & Chunking** | **Not Implemented** | No PDF/document loader or text splitter exists. Knowledge is stored as structured SQLAlchemy rows (`Ghat`, `Hospital`, `TemporaryMedicalCamp`, `PublicToilet`, `DrinkingWaterPoint`, `PoliceHelpdesk`, `ParkingFacility`, `TransportRoute`, `EmergencyContact`, `KnowledgeRecord`, `FAQ`). |
| **Dense Neural Embeddings & Vector DB** | **Not Implemented** | No `sentence-transformers`, OpenAI embeddings, FAISS, Chroma, or `pgvector` is used. |
| **Intent Recognition & FAQ Matching** | **Implemented (Feature Cosine Similarity)** | Stopword-filtered character n-gram + token frequency cosine similarity (`_char_ngrams`, `_cosine_sim`) against `INTENT_PROTOTYPES` and `FAQ` rows. |
| **Entity Extraction** | **Implemented (Rule/Regex)** | `extract_entities()` extracts `ghat_name` (`GHAT_ALIASES`), `preferred_distance_km` (regex), `urgency`, and `location_granted`. |
| **Grounded Answer Generation** | **Implemented (Deterministic SQL Grounding)** | Answers are formatted **strictly** from matching SQLAlchemy database records (`_format_structured_answer`). No external LLM API call is made in `ai_service.py` (even if `LLM_API_KEY` is set). Unmatched queries return `"I could not find verified information..."` with `is_unanswered=True`. |

**Honest Assessment:** This is **not** a vector-embedding LLM RAG pipeline; it is a **hybrid feature-similarity NLU + structured SQL retrieval + deterministic template grounding** system. Because it never calls a generative LLM, it **cannot hallucinate or invent** unverified facilities or emergency numbers.

---

## 2. Actual Speech-to-Text (STT) Implementation Status

Inspected files: `backend/services/speech_service.py`, `backend/configuration/config.py`, `frontend/src/hooks/useVoiceRecorder.ts`.

- **Default Provider:** `STT_PROVIDER=demo` (`Config.STT_PROVIDER`).
- **Behavior when `STT_PROVIDER=demo`:**
  - Relies on the browser's Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) sending `transcript_hint` alongside the uploaded audio file.
  - If `transcript_hint` is empty (e.g., unsupported browser, offline, or silent audio), `transcribe_audio()` **never fabricates a transcript**—it returns HTTP `422` (`STT_FAILED`) asking the user to speak clearly or type their question.
- **Bhashini ASR:** **Integrated** (`POST https://dhruva-api.bhashini.gov.in/services/inference/pipeline`). Requires `STT_PROVIDER=bhashini`, `BHASHINI_USER_ID`, and `BHASHINI_API_KEY`.
- **OpenAI Whisper:** **Integrated via OpenAI Cloud API** (`POST https://api.openai.com/v1/audio/transcriptions`, `model="whisper-1"`). Requires `STT_PROVIDER=openai` (or `whisper`) and `OPENAI_API_KEY`. Local/offline Whisper (`openai-whisper` / `faster-whisper`) is **not** installed or implemented.

---

## 3. Actual Text-to-Speech (TTS) Implementation Status

Inspected files: `backend/services/speech_service.py`, `backend/configuration/config.py`, `frontend/src/hooks/useVoiceRecorder.ts`.

| Language | Default (`TTS_PROVIDER=gtts`) | `TTS_PROVIDER=bhashini` | Offline (No Internet) |
| :--- | :--- | :--- | :--- |
| **Telugu (`te`)** | **Supported** (real MP3 via `gTTS`, requires internet) | **Supported** (WAV via Bhashini, requires internet + keys) | Browser `window.speechSynthesis` only (depends on device OS voices) |
| **Hindi (`hi`)** | **Supported** (real MP3 via `gTTS`, requires internet) | **Supported** (WAV via Bhashini, requires internet + keys) | Browser `window.speechSynthesis` only |
| **English (`en`)** | **Supported** (real MP3 via `gTTS`, requires internet) | **Supported** (WAV via Bhashini, requires internet + keys) | Browser `window.speechSynthesis` only |
| **Tamil (`ta`)** | **Supported** (real MP3 via `gTTS`, requires internet) | **Supported** (WAV via Bhashini, requires internet + keys) | Browser `window.speechSynthesis` only |
| **Odia (`or`)** | **Not Supported** (`gtts: None` — returns honest error) | **Supported** (requires `BHASHINI_USER_ID` & `BHASHINI_API_KEY`) | Browser `window.speechSynthesis` only (if `or-IN` voice is installed on device) |

---

## 4. Frontend Build Result

- **Command Executed:** `npm --prefix frontend run build` (`tsc -b && vite build`)
- **Result:** **PASSED** (`✓ 1606 modules transformed`, `✓ built in 17.64s`, `dist/assets/index-DcqKW8HS.js` 453.62 kB). Zero TypeScript or bundler errors.

---

## 5. Production Safety & Configuration Requirements

- **No Fabricated Pilgrim Data:** All seeded records in `backend/database/seed.py` are either verified permanent government facilities (`Existing government facility`), official national helplines (`112`, `108`, `100`, `101`, `1098`, `181`), or clearly attributed 2015 Pushkaralu historical references (`Information from previous Pushkaralu`, `2027 details not yet announced`).
- **Database Persistence:** `DATABASE_URL` must be set to a managed **PostgreSQL** URL on Render (`psycopg2-binary` is in `backend/requirements.txt`, and `postgres://` is normalized to `postgresql://`).
- **Secrets & Admin Credentials:** Production deployment **must** override `SECRET_KEY`, `JWT_SECRET_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `OPERATOR_EMAIL`, `OPERATOR_PASSWORD`, `CORS_ORIGINS`, and `VITE_API_BASE_URL` in Render environment settings.

---

## 6. Remaining Blockers & Go-Live Verdict

- **Blockers before go-live (manual Render setup only):**
  1. Provision Render PostgreSQL and configure Backend + Frontend environment variables (`DATABASE_URL`, `SECRET_KEY`, `JWT_SECRET_KEY`, `ADMIN_*`, `OPERATOR_*`, `CORS_ORIGINS`, `VITE_API_BASE_URL`).
  2. *(Optional for Odia server TTS & universal browser STT)* Configure `BHASHINI_USER_ID` + `BHASHINI_API_KEY` or `OPENAI_API_KEY`; otherwise `gTTS` handles `te`/`hi`/`en`/`ta` TTS and Chrome/Edge Web Speech handles STT.
- **Verdict:** **Ready for deployment** once you confirm and configure the Render environment variables. No code blockers remain.
