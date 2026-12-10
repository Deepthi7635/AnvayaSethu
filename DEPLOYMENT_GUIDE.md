# AnvayaSethu — Deployment, Mobile & Maintenance Guide (`DEPLOYMENT_GUIDE.md`)

## 1. Local Development Setup

### Prerequisites
- **Python 3.11+** (tested on Python 3.13.3)
- **Node.js 18+** and **npm**

### Step 1: Environment Variables
```bash
cp .env.example .env
```
Edit `.env` to set `SECRET_KEY`, `JWT_SECRET_KEY` (32+ random characters), and optional external keys (`BHASHINI_API_KEY`, `OPENAI_API_KEY`, `LLM_API_KEY`).

### Step 2: Backend (Python Flask)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python app.py
```
Backend starts on `http://127.0.0.1:5000`. SQLite (`backend/instance/anvayasethu.db`) is created and seeded automatically on first run.

### Step 3: Frontend (React + Vite + TypeScript)
```bash
cd frontend
npm install
npm run dev
```
Frontend starts on `http://localhost:5173` and proxies `/api` to `http://127.0.0.1:5000`.

### Step 4: Verify Connectivity & Tests
```bash
python -m pytest backend/tests -v
npm --prefix frontend run build
```

---

## 2. Public Website Deployment (Production)

1. **Frontend:** Run `npm --prefix frontend run build` and serve `frontend/dist/` behind Nginx, Vercel, Netlify, or Cloudflare Pages over **HTTPS**.
2. **Backend:** Run Flask with a production WSGI server (e.g., `gunicorn -w 4 -b 0.0.0.0:5000 "app:create_app()"` on Linux or `waitress-serve` on Windows) behind an HTTPS reverse proxy.
3. **Database:** Set `DATABASE_URL` in `.env` to a managed PostgreSQL instance (`postgresql+psycopg2://user:pass@host:5432/anvayasethu`).
4. **CORS & Secrets:** Set `CORS_ORIGINS=https://your-domain.gov.in` and strong `SECRET_KEY` / `JWT_SECRET_KEY` in environment secrets.

---

## 3. Mobile PWA Installation (Android)

1. Open the HTTPS AnvayaSethu URL in Chrome on Android.
2. Tap **Install App (PWA)** in the sidebar or browser menu.
3. Grant **Microphone** permission for voice queries and **Location** permission for nearest-facility sorting.
4. While online, tap **Download for Offline Use** and download the required **Map Region Package** on the Maps page.

> **Important:** A remote backend cannot be reached without internet. Offline mode uses the PWA Service Worker + IndexedDB bundle downloaded prior to going offline. For full offline neural ASR/TTS without internet, bundle local models (e.g., Vosk/Whisper.cpp) in a native Android wrapper.

---

## 4. Database Backup, Restore & Maintenance

- **SQLite Backup:** Stop backend or use `sqlite3 backend/instance/anvayasethu.db ".backup 'backup_anvayasethu.db'"`.
- **SQLite Restore:** Replace `backend/instance/anvayasethu.db` with the verified backup file.
- **2027 Official Updates:** Log into the **Official Admin Portal** (`/admin` view) to update ghat timings, add verified 2027 medical camps, and mark records `VERIFIED` with official `source_url` links.
- **Troubleshooting:**
  - *401/403 on Admin API:* Re-login to refresh the 12-hour JWT token.
  - *No Odia audio:* `gTTS` does not support Odia; configure `TTS_PROVIDER=bhashini` with valid keys or use device speech synthesis.
  - *Live walking route unavailable:* OSRM routing requires internet; offline mode shows straight-line distance and cached vector corridors.
