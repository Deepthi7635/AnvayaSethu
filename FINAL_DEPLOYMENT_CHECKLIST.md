# AnvayaSethu — Final Pre-Deployment Checklist (`FINAL_DEPLOYMENT_CHECKLIST.md`)

**Inspection Date:** 2026-12-11  
**Project Root:** `ANVAYASETHU FINAL ONE`  
**Deployment Status:** Ready for manual deployment (not yet deployed).

---

## 1. Completed Checks

- **Backend Factory & Startup (`backend/app.py`, `backend/configuration/config.py`):**
  - `create_app()` imports and initializes cleanly (`CREATE_APP_OK: app 62` routes).
  - Server binds `0.0.0.0` and reads `PORT` first (`int(os.getenv("PORT") or os.getenv("FLASK_PORT", "5000"))`).
  - `DATABASE_URL` normalizes `postgres://` to `postgresql://` for SQLAlchemy 2.0 and falls back to local SQLite (`backend/instance/anvayasethu.db`).
  - `CORS_ORIGINS` is parsed as a comma-separated list from environment variables.
  - `gunicorn==23.0.0` and `psycopg2-binary==2.9.10` are present in `backend/requirements.txt`.
- **Backend Automated Tests (`python -m pytest backend\tests -v`):**
  - **11/11 passed in 26.68s** (0 failures, 0 SQLAlchemy warnings):
    - `/api/health`, `/api/languages`, `/api/ghats`, `/api/facilities/nearby`, `/api/map-regions`, `/api/voice` (Telugu gTTS MP3 audio), `/api/helpdesk`, `/api/admin/*` CRUD, missing-person PII encryption + `CaseAccessAuditLog`, zero prohibited `"sample data"` / `"demo data"` labels, and 51-phrasing multilingual NLP evaluation (`test_nlp_eval.py`).
- **Frontend API & Build (`frontend/src/services/api.ts`, `frontend/src/vite-env.d.ts`):**
  - `VITE_API_BASE_URL` strips trailing slashes and accidental `/api` suffixes so duplicate `/api/api` cannot occur.
  - Defaults to `/api` when `VITE_API_BASE_URL` is unset (preserving local Vite proxy).
  - No secret keys exist in `frontend/.env.example` or frontend source.
- **Security & Git Hygiene (`.gitignore`, `.env.example`):**
  - `.gitignore` excludes `.env`, `.env.*` (except `.env.example` & `frontend/.env.example`), `.venv/`, `node_modules/`, `dist/`, `__pycache__/`, `*.db`, `backend/instance/audio_uploads/`, and `backend/instance/audio_outputs/`.
  - Existing local database and audio files were preserved untouched.

---

## 2. Failed Checks & Fixes Applied

1. **Cross-Origin Audio Playback URL Bug (Found & Fixed):**
   - *Issue:* Backend returns relative `/api/voice/audio/<id>` URLs. In production, where the static frontend and Flask backend are on different domains, `<audio src="/api/voice/audio/...">` in `AudioPlayer.tsx` and `HomePage.tsx` would have requested the static frontend domain and returned 404.
   - *Fix:* Added `resolveApiUrl()` in `frontend/src/services/api.ts` (prepending `VITE_API_BASE_URL` origin when set) and updated `frontend/src/components/AudioPlayer.tsx` and `frontend/src/pages/HomePage.tsx` to use it.
2. **Accidental Duplicate `/api` Guard (Found & Fixed):**
   - *Issue:* If `VITE_API_BASE_URL` were entered as `https://backend.onrender.com/api`, `API_BASE` would have become `.../api/api`.
   - *Fix:* Updated `RAW_API_ORIGIN` in `frontend/src/services/api.ts` to strip trailing `/api` before appending `/api`.

---

## 3. Feature Verification Matrix (Actual Implementation Status)

| Feature | Status | Notes / Verification |
| :--- | :--- | :--- |
| **Multilingual Text Input & Auto Language Detection** | `Implemented & Tested` | Tested across Telugu, Hindi, English, Tamil, Odia (`test_auto_language_detection_multilingual`). |
| **NLP/NLU, Intent Recognition & Entity Extraction** | `Implemented & Tested` | Hybrid char n-gram + token cosine similarity + entity extractor (`test_nlp_eval.py`, 51 phrasings). |
| **Verified Pilgrim Information & Real/Historical Data** | `Implemented & Tested` | 20-table SQLAlchemy DB separating permanent govt facilities from 2015 Pushkaralu references (`test_no_demo_or_sample_labels_in_public_endpoints`). |
| **Text-to-Speech & Playable Audio** | `Implemented & Tested` | Real gTTS MP3 generation & streaming tested for Telugu (`test_voice_auto_detect_and_tts`). Odia TTS requires `TTS_PROVIDER=bhashini`. |
| **Admin & Operator Login + CRUD + Verification Logs** | `Implemented & Tested` | JWT RBAC login, analytics, FAQ/facility CRUD tested (`test_admin_auth_and_crud`). |
| **Missing-Child Privacy & Audit Logging** | `Implemented & Tested` | Encrypted PII at rest + `CaseAccessAuditLog` tested (`test_missing_person_privacy_and_audit_log`). |
| **Voice Input (Microphone + VAD + Noise Suppression)** | `Implemented (Not Live-Browser Tested)` | `useVoiceRecorder.ts` implements Web Audio VAD + constraints; requires live HTTPS browser mic test on target device. |
| **Speech-to-Text (Server ASR)** | `Partially Implemented` | Uses browser Web Speech `transcript_hint` in default `demo` mode; Bhashini/OpenAI Whisper require API keys. |
| **GPS, Maps & OSRM Directions** | `Implemented (Partially Tested)` | `/api/facilities/nearby` & `/api/map-regions` tested; live browser GPS & OSRM routing require HTTPS + internet. |
| **Emergency Calling Links (`tel:`)** | `Implemented` | `tel:` links with explicit user confirmation notices; dialler launch requires mobile device. |
| **PWA & Offline Storage (`sw.js`, `offlineDb.ts`)** | `Implemented (Not Airplane-Mode Tested)` | Build bundles `sw.js` & IndexedDB modules; requires live HTTPS browser Airplane Mode test. |
| **WhatsApp & Telephony Live Delivery** | `Partially Implemented` | `/test` simulation tested; live delivery requires Twilio/Exotel/Meta credentials. |

---

## 4. Remaining Deployment Blockers (Manual Input Required)

1. **Managed PostgreSQL Database:** Create a PostgreSQL database (e.g., on Render) so data persists across container restarts (free/ephemeral Render disk resets SQLite on redeploy).
2. **Production Secrets & Admin Credentials:** Set strong `SECRET_KEY`, `JWT_SECRET_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `OPERATOR_EMAIL`, and `OPERATOR_PASSWORD` in Render environment variables (never use dev defaults in production).
3. **Cross-Origin URLs:** After deploying the backend, copy its `https://...` URL into the frontend's `VITE_API_BASE_URL`, and after deploying the frontend, copy its `https://...` URL into the backend's `CORS_ORIGINS`.
4. **HTTPS & Browser Permissions:** Render provides HTTPS automatically, which is **mandatory** for browser `navigator.mediaDevices.getUserMedia` (microphone), `navigator.geolocation` (GPS), and Service Worker (`sw.js`) registration.

---

## 5. Exact Render Backend Configuration

- **Service Type:** Web Service (`Python`)
- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `gunicorn "app:create_app()" --bind 0.0.0.0:$PORT --workers 2 --timeout 120`
- **Health Check Path:** `/api/health`

---

## 6. Exact Render Frontend Configuration

- **Service Type:** Static Site
- **Root Directory:** `frontend`
- **Build Command:** `npm install && npm run build`
- **Publish Directory:** `dist`
- **Rewrite Rule:** `/*` → `/index.html` (Rewrite)

---

## 7. Required Environment Variables & Where to Obtain Values

| Variable | Service | Where to Obtain / What to Enter |
| :--- | :--- | :--- |
| `FLASK_ENV` | Backend | Set to `production` |
| `SECRET_KEY` | Backend | Generate a 32+ char random string (Render `generateValue: true` or password generator) |
| `JWT_SECRET_KEY` | Backend | Generate a different 32+ char random string |
| `DATABASE_URL` | Backend | Copy the **Internal Database URL** from your Render PostgreSQL dashboard |
| `CORS_ORIGINS` | Backend | Your deployed Render Static Site URL (e.g., `https://anvayasethu-frontend.onrender.com`) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Backend | Choose your official admin email and a strong password (seeded on first DB boot) |
| `OPERATOR_EMAIL` / `OPERATOR_PASSWORD` | Backend | Choose your helpdesk operator email and a strong password |
| `AI_PROVIDER` / `STT_PROVIDER` / `TTS_PROVIDER` | Backend | `demo` / `demo` / `gtts` (or `openai`/`bhashini` if you have API keys from OpenAI / Bhashini ULCA) |
| `VITE_API_BASE_URL` | Frontend | Your deployed Render Backend URL (e.g., `https://anvayasethu-backend.onrender.com`) |

---

## 8. Exact Local Testing Commands

```powershell
# 1. Backend tests (API + 51-phrasing NLP evaluation)
python -m pytest backend\tests -v

# 2. Backend startup check
cd backend
python app.py

# 3. Frontend production build check
npm --prefix frontend run build

# 4. Frontend dev server
cd frontend
npm run dev
```

---

## 9. Exact Deployment Steps (In Order)

1. Verify `.env`, `*.db`, and `backend/instance/audio_*` are **not** staged in Git (`git status`).
2. Push your code to your GitHub/GitLab repository.
3. Provision a **PostgreSQL** database on Render and copy its Internal Database URL.
4. Deploy the **Render Backend Web Service** (`rootDir: backend`) with `DATABASE_URL`, `SECRET_KEY`, `JWT_SECRET_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `OPERATOR_EMAIL`, `OPERATOR_PASSWORD`, and `FLASK_ENV=production`.
5. Copy the live backend `https://...` URL.
6. Deploy the **Render Frontend Static Site** (`rootDir: frontend`) with `VITE_API_BASE_URL` set to the backend `https://...` URL.
7. Copy the live frontend `https://...` URL and set `CORS_ORIGINS` on the Render Backend to that exact frontend URL (triggers backend restart).

---

## 10. Post-Deployment Verification Steps

1. Open `https://<your-backend>.onrender.com/api/health` and confirm `{"status": "ok"}`.
2. Open `https://<your-frontend>.onrender.com` over HTTPS and check browser DevTools Console/Network for zero CORS or 404 errors.
3. Test a multilingual text query in **Ask AnvayaSethu**, a voice query (granting Microphone permission) and verify real audio playback, and **Explore Ghats** / **Medical Assistance** / **Interactive Maps** (granting GPS permission).
4. Log into **Official Admin Portal** with your configured `ADMIN_EMAIL` / `ADMIN_PASSWORD` and verify analytics load from PostgreSQL.
5. Test PWA installability and offline cached data in Airplane Mode after initial sync.
