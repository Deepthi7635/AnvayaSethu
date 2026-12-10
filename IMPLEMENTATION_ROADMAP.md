# AnvayaSethu — Implementation Roadmap (`IMPLEMENTATION_ROADMAP.md`)

This roadmap transitions the audited `AnvayaSethuMain` baseline into `ANVAYASETHU FINAL ONE` across Segments 2–10.

---

## Phase 1: Architecture & Foundation (Segment 2)
- Copy and clean-structure `AnvayaSethuMain` into `ANVAYASETHU FINAL ONE`.
- Fix SQLAlchemy 2.0 `db.session.get()` warnings and silent frontend `catch` blocks.
- Add missing API endpoints (`GET /api/languages`, `POST /api/voice`, `POST /api/helpdesk`) while keeping backward-compatible aliases.
- Document architecture diagram and module data flow (`ARCHITECTURE.md`).
- Verify backend (`pytest`) and frontend (`npm run build`) independently.

## Phase 2: Database & Verified Real/Historical Data (Segment 4 & Historical Data Requirement)
- Expand schema to 20 tables (`ghats`, `hospitals`, `temporary_medical_camps`, `public_toilets`, `drinking_water_points`, `police_helpdesks`, `emergency_contacts`, `parking_facilities`, `transport_routes`, `lost_and_found_records`, `missing_person_cases`, `faqs`, `faq_translations`, `supported_languages`, `helpdesk_requests`, `admin_users`, `data_sources`, `verification_logs`, `case_access_audit_logs`, `unanswered_questions`).
- Populate genuine historical (2015 Godavari Pushkaralu) & permanent government records for Rajamahendravaram / East Godavari with source URLs, `applicable_year`, and natural attribution labels (zero "Demo/Sample/Dummy" labels in public UI).
- Add missing-person privacy encryption/masking and `case_access_audit_logs`.

## Phase 3: Professional Government Digital-Service UI/UX (Segment 3)
- Redesign palette to deep navy blue (`#0A2540`), teal (`#0F4C5C` / `#0D9488`), and clean white/off-white (`#F8FAFC`).
- Implement full navigation: *Home, Ask AnvayaSethu, Explore Ghats, Nearby Facilities, Medical Assistance, Emergency Help, Missing Child / Lost and Found, Helpdesk, About, Language & Accessibility Settings*.
- Ensure 48×48dp touch targets, `A / A+ / A++` scaling, high contrast, mobile/desktop responsiveness, and zero raw JSON/errors.

## Phase 4: Hybrid Multilingual NLP/NLU Engine (Segment 5)
- Upgrade `ai_service.py` from keyword matching to hybrid NLU: language detection (Te/Hi/En/Ta/Or + others, code-mix handling), intent classification, entity extraction (facility, ghat, distance, urgency), TF-IDF/embedding semantic similarity + SQL retrieval.
- Build and run a 20+ phrasing/intent multilingual evaluation dataset (`NLP_EVALUATION_REPORT.md`).

## Phase 5: Advanced Voice Assistant (Segment 6)
- Enable `noiseSuppression`, `echoCancellation`, `autoGainControl` in `useVoiceRecorder.ts`.
- Add Web Audio API VAD, low-volume / silence check, and overlapping-speech / multi-speaker prompt.
- Implement real states (*Idle, Listening, Processing, Responding, Error, Offline*) and unified Play/Pause/Replay/Stop audio controls.

## Phase 6: Offline-First PWA & Pilgrim Services (Segments 7 & 8)
- Upgrade `offlineQa.ts` to use cached semantic/keyword scoring over IndexedDB records, clearly distinguishing online vs. offline maps/directions.
- Verify Airplane Mode behavior and produce `OFFLINE_TEST_REPORT.md`.
- Complete guided Missing Child workflow, Lost & Found, and Emergency `tel:` links with explicit confirmation notices.

## Phase 7: Admin Dashboard, Final QA & Deployment (Segments 9 & 10)
- Complete Admin Dashboard (verification workflow with `verification_logs`, unanswered questions queue, missing-person audit-logged view).
- Run end-to-end functional, NLP, voice, offline, and security tests.
- Deliver `INTEGRATION_REPORT.md`, `SECURITY_REPORT.md`, `DEPLOYMENT_GUIDE.md`, and final completion table.
