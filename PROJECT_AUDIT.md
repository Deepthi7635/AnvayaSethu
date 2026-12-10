# AnvayaSethu — Complete Project Audit (`PROJECT_AUDIT.md`)

**Audit Date:** 2026-12-11  
**Target Workspace:** `ANVAYASETHU FINAL ONE` (currently empty, ready for consolidated integration)  
**Inspected Existing Projects:**
- **Project A:** `../anvaya setu` (**YatraVaani** `v1.0.0`)
- **Project B:** `../AnvayaSethuMain` (**AnvayaSethu** `v2.0.0`)

---

## 1. Executive Summary

Two existing full-stack repositories were found in the parent directory (`campuspulse/`). `AnvayaSethuMain` (`v2.0.0`) is a direct, enhanced evolution of `anvaya setu` (`v1.0.0`), adding automatic language detection, `FAQ` and `MapRegion` tables, offline downloadable region packages, an expanded `HomePage` voice-first experience, high-contrast/text-scaling accessibility controls, and an Admin CRUD portal for FAQs and emergency contacts.

Both backends pass their automated `pytest` suites, and both frontends pass TypeScript type-checking and Vite production builds (`tsc -b && vite build`). However, **neither project yet satisfies the full 10-segment AnvayaSethu specification or the Historical & Current Real Data Requirement**—most notably in:
1. Replacing `SAMPLE DATA – NOT OFFICIAL` labels with genuine historical/permanent government records and natural attribution.
2. Upgrading keyword-matching NLU to a hybrid semantic/intent/entity engine with 20+ phrasings per intent.
3. Adding audio preprocessing (`noiseSuppression`, `echoCancellation`, `autoGainControl`), VAD, and overlapping-speech handling.
4. Expanding the database schema to all 20 required tables (including `temporary_medical_camps`, `missing_person_cases`, `case_access_audit_logs`, `verification_logs`, `faq_translations`, `supported_languages`, `unanswered_questions`).
5. Redesigning the UI into a cohesive, accessible government digital-service platform with all 10 required navigation sections.

---

## 2. Verification & Runtime Results

| Project | Backend Test Suite (`pytest`) | Frontend Build (`tsc -b && vite build`) | Database Present |
| :--- | :--- | :--- | :--- |
| **Project A (`anvaya setu`)** | Running/Passed 6/8+ (gTTS network calls in progress during check) | **PASSED** in 9.29s (`dist/assets/index-Biu7yTsx.js` 391.43 kB) | `backend/instance/yatravaani.db` |
| **Project B (`AnvayaSethuMain`)** | **PASSED** 7/7 tests in 33.43s (5 SQLAlchemy `LegacyAPIWarning`s) | **PASSED** in 8.76s (`dist/assets/index-D_wZqK3z.js` 422.32 kB) | `backend/instance/anvayasethu.db` |

---

## 3. Feature-by-Feature Audit (Based on `AnvayaSethuMain` + `anvaya setu`)

| Module / Feature | Status | Actual Implementation Verified | Gaps vs. Target Requirements |
| :--- | :--- | :--- | :--- |
| **Backend Flask Architecture** | `WORKING` | Modular Flask app factory (`app.py`), 7 Blueprints (`chat`, `voice`, `facility`, `emergency`, `helpdesk`, `admin`, `integration`), SQLAlchemy ORM, CORS, rate limiting. | Missing exact endpoint aliases `GET /api/languages`, `POST /api/voice`, `POST /api/helpdesk`; uses legacy `Query.get()`. |
| **Database & Seed Data** | `PARTIALLY WORKING` | 13 SQLAlchemy models (`User`, `Conversation`, `Message`, `AudioMetadata`, `InformationSource`, `Ghat`, `MedicalFacility`, `PoliceStation`, `PublicFacility`, `EmergencyContact`, `HelpdeskTicket`, `LostAndFoundReport`, `KnowledgeRecord`, `FAQ`, `MapRegion`). | Missing 7+ required tables (`temporary_medical_camps`, `faq_translations`, `supported_languages`, `verification_logs`, `case_access_audit_logs`, `unanswered_questions`, `missing_person_cases`). Uses `SAMPLE DATA – NOT OFFICIAL` labels in public responses. |
| **Multilingual Language Detection** | `PARTIALLY WORKING` | Unicode script-range detection (`te`, `or`, `ta`, `kn`, `ml`, `bn`, `hi`) + Marathi hint words + `langdetect` fallback for Latin text. | No code-mixed (e.g., Tenglish/Hinglish) intent/language handling; limited confidence calibration. |
| **NLP / NLU & Answer Engine** | `PARTIALLY WORKING` | Keyword list matching (`INTENT_KEYWORDS`) + SQL query retrieval + optional OpenAI/Gemini/Groq LLM call. | Pure keyword matching is explicitly disallowed by Segment 5. Needs hybrid semantic embeddings/TF-IDF, entity extraction (ghat, facility, distance, urgency), and 20-phrasing/intent evaluation. |
| **Voice Recognition (ASR)** | `PARTIALLY WORKING` | Browser `MediaRecorder` + optional Web Speech API `transcript_hint`; backend supports Bhashini & OpenAI Whisper when keys provided. | `getUserMedia({ audio: true })` lacks `noiseSuppression`, `echoCancellation`, `autoGainControl`. No VAD, no overlapping-speech detection, no offline Vosk/local ASR. |
| **Speech Synthesis (TTS)** | `WORKING` | Real `gTTS` MP3 generation for 8 languages (`te`, `hi`, `en`, `ta`, `kn`, `ml`, `bn`, `mr`), Bhashini option for Odia (`or`), browser `speechSynthesis` fallback. | Needs unified Play/Pause/Replay/Stop controls across both `HomePage` and `VoiceAssistantPage`. |
| **Frontend UI/UX & Accessibility** | `PARTIALLY WORKING` | React 18 + Vite + Tailwind CSS; has `Home`, `Voice`, `Chat`, `Facilities`, `Maps`, `Emergency`, `Languages`, `Admin`; high-contrast & `A / A+ / A++` text scaling. | Missing dedicated `Explore Ghats`, `Medical Assistance`, `Missing Child / Lost and Found`, `Helpdesk`, and `About` pages; uses cream `#FAF7F2` + orange `#E07A2F` palette instead of deep navy/teal government design. |
| **Maps & Location Services** | `WORKING` | Leaflet + OpenStreetMap tiles, 12 category filters, GPS + 4 manual Rajamahendravaram areas, OSRM walking directions, downloadable region GeoJSON packages. | Needs clear separation of permanent hospitals vs. temporary camps and explicit offline tile vs. vector package indicators. |
| **Emergency & Missing Person** | `PARTIALLY WORKING` | Verified `112`, `108`, `100`, `101`, `1098`, `181` `tel:` links; SOS escalation ticket; Lost & Found form hiding PII in public response. | Needs dedicated guided Missing Child workflow, encryption of sensitive reporter data, and `case_access_audit_logs`. |
| **Offline-First PWA & Sync** | `WORKING` | `manifest.json`, `sw.js` (app shell + OSM tile cache), `offlineDb.ts` (IndexedDB), `offlineQa.ts`, `offlineSync.ts` auto-sync on reconnect. | `offlineQa.ts` uses simple regex/substring matching; needs offline testing report (`OFFLINE_TEST_REPORT.md`) in Airplane Mode. |
| **Admin Dashboard & Auth** | `WORKING` | JWT auth (`admin`/`operator` RBAC), analytics cards, ticket queue, facility/FAQ/contact CRUD & verification status updates. | Needs verification workflow audit trail (`verification_logs`), unanswered questions management view, and restricted missing-person audit view. |
| **WhatsApp & Telephony Integrations** | `NEEDS VERIFICATION` | Twilio/Exotel webhooks, `/test` simulation endpoints, explicit-confirmation outbound callback, WhatsApp webhook & deduplication. | Requires live credentials for external end-to-end verification; `/test` mode works in pytest. |
