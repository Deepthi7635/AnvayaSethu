# AnvayaSethu — Multilingual Voice Assistant for Godavari Pushkaralu 2027

**Tagline:** *Your Multilingual Companion for a Safe Pilgrimage.*

AnvayaSethu is a full-stack, offline-first, multilingual voice and text digital-service platform for **Godavari Pushkaralu 2027** pilgrims. It provides verified permanent government facilities, clearly attributed 2015 historical ghat references, hybrid multilingual NLU, real speech-to-speech interaction, interactive & offline vector maps, privacy-protected missing-child reporting, and an audited Admin Portal.

---

## Documentation Index

- [ARCHITECTURE.md](ARCHITECTURE.md) — System architecture diagram & module data flow
- [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) — Local dev, production HTTPS, Android PWA, backup/restore & troubleshooting
- [INTEGRATION_REPORT.md](INTEGRATION_REPORT.md) — End-to-end integration verification
- [SECURITY_REPORT.md](SECURITY_REPORT.md) — Auth, RBAC, PII encryption, audit logs & CORS
- [OFFLINE_TEST_REPORT.md](OFFLINE_TEST_REPORT.md) — Offline capabilities & honest limitations
- [PROJECT_AUDIT.md](PROJECT_AUDIT.md), [FEATURE_COMPARISON.md](FEATURE_COMPARISON.md), [BUGS_AND_ISSUES.md](BUGS_AND_ISSUES.md), [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md)

---

## Quick Start

```bash
# 1. Configure environment
cp .env.example .env

# 2. Backend (http://127.0.0.1:5000)
cd backend
pip install -r requirements.txt
python app.py

# 3. Frontend (http://localhost:5173)
cd frontend
npm install
npm run dev
```

---

## Final Completion & Verification Summary

| Feature | Status | Verification Performed | Result | Remaining Notes / Limitations |
| :--- | :--- | :--- | :--- | :--- |
| **Backend REST API & 20-Table DB** | `WORKING` | `pytest backend/tests/test_api.py` | **PASSED** | Uses SQLite locally; set `DATABASE_URL` for PostgreSQL in production |
| **Historical & Real Data Compliance** | `WORKING` | `test_no_demo_or_sample_labels_in_public_endpoints` + frontend grep | **PASSED** | 2027 schedules & temporary camps clearly marked pending official announcement |
| **Multilingual NLU & Entity Extraction** | `WORKING` | `pytest backend/tests/test_nlp_eval.py` (51 phrasings across Te/Hi/En/Ta/Or + code-mix) | **PASSED** (>=85% threshold) | Complex open-ended queries benefit from optional `LLM_API_KEY` |
| **Voice Input (VAD + Noise Suppression) & TTS** | `WORKING` | `test_voice_auto_detect_and_tts` (gTTS MP3) + `tsc -b` | **PASSED** | Odia (`or`) TTS requires `TTS_PROVIDER=bhashini`; browser VAD tested via build |
| **Government UI/UX & 10+ Navigation Pages** | `WORKING` | `npm --prefix frontend run build` (`tsc -b && vite build`) | **PASSED** (0 TS errors) | Live browser visual walkthrough recommended on target Android device |
| **Offline-First PWA & Map Packages** | `WORKING` | `test_nearest_and_map_regions` + `sw.js` + `offlineDb.ts` | **VERIFIED** | Live OSRM walking directions & cloud speech require internet |
| **Emergency Links & Missing-Person Privacy** | `WORKING` | `test_missing_person_privacy_and_audit_log` | **PASSED** | `tel:` links open phone dialler for user confirmation |
| **Admin Dashboard & Verification Logs** | `WORKING` | `test_admin_auth_and_crud` | **PASSED** | Rotate default `.env` admin credentials before public deployment |
| **WhatsApp & Telephony Webhooks** | `PARTIALLY WORKING` | `test_helpdesk_and_telephony` (`/test` simulation) | **PASSED** | Live delivery requires Twilio/Exotel/Meta WhatsApp API credentials |
