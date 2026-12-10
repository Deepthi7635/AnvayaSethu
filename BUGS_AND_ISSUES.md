# Bugs, Issues & Compliance Gaps (`BUGS_AND_ISSUES.md`)

**Audited Baseline:** `AnvayaSethuMain` (`v2.0.0`) & `anvaya setu` (`v1.0.0`)

---

## 1. Critical Compliance & Data Issues

1. **Prohibited Public "Sample Data" Labels**
   - *Where:* `backend/database/seed.py`, `backend/routes/facility_routes.py` (`demo_disclaimer`), `backend/services/ai_service.py` (`demo_note`), `frontend/src/pages/*`.
   - *Issue:* Public API responses and UI strings display `"SAMPLE DATA – NOT OFFICIAL"` and `"Demo Data"`, violating the *Historical and Current Real Data Requirement*.
   - *Fix:* Replace with genuine historical (2015 Godavari Pushkaralu) and permanent government facility records, using natural labels (*"Officially verified information"*, *"Existing government facility"*, *"Information from previous Pushkaralu"*, *"2027 details not yet announced"*).

2. **Keyword-Only NLU Engine**
   - *Where:* `backend/services/ai_service.py` (`INTENT_KEYWORDS`).
   - *Issue:* Relies on substring keyword matching; fails on paraphrased, code-mixed, or typo-containing pilgrim queries when no external LLM key is set.
   - *Fix:* Implement hybrid NLU (multilingual semantic similarity + intent classifier + entity extractor + structured SQL retrieval + confidence threshold).

3. **Missing-Person Privacy & Audit Logging**
   - *Where:* `backend/models/models.py` (`LostAndFoundReport`), `backend/routes/emergency_routes.py`.
   - *Issue:* No separate `missing_person_cases` table, no encryption/masking of sensitive reporter phone numbers in DB, and no `case_access_audit_logs` tracking admin/operator views.

---

## 2. Technical Bugs & Warnings

1. **SQLAlchemy 2.0 `LegacyAPIWarning` (5 warnings in pytest)**
   - *Where:* `backend/routes/voice_routes.py:143`, `backend/middleware/auth.py:44`, `backend/routes/admin_routes.py:395`.
   - *Issue:* Uses deprecated `Model.query.get(id)`.
   - *Fix:* Replace with `db.session.get(Model, id)`.

2. **Silent Error Swallowing in Frontend**
   - *Where:* `frontend/src/App.tsx` (`refreshConversations`, `handleSelectConversation`, `handleQuickPrompt`), `frontend/src/pages/AdminDashboardPage.tsx` (`loadAll`).
   - *Issue:* Empty `catch { // ignore }` blocks hide API failures from the user/admin instead of showing an understandable error state.

3. **Missing Audio Preprocessing & Noise Constraints**
   - *Where:* `frontend/src/hooks/useVoiceRecorder.ts:97`.
   - *Issue:* `navigator.mediaDevices.getUserMedia({ audio: true })` does not request `noiseSuppression: true`, `echoCancellation: true`, or `autoGainControl: true`, and has no VAD / low-volume / overlapping-speech detection.

4. **Missing Required API Routes**
   - *Where:* `backend/routes/`.
   - *Issue:* Segment 2 specifies `GET /api/languages`, `POST /api/voice`, and `POST /api/helpdesk`. Current backend uses `/api/voice/query` and `/api/helpdesk/tickets` and lacks `GET /api/languages`.

5. **Incomplete Schema for Segment 4**
   - *Where:* `backend/models/models.py`.
   - *Issue:* Permanent hospitals and temporary medical camps are combined in `medical_facilities`; missing `temporary_medical_camps`, `faq_translations`, `supported_languages`, `verification_logs`, `case_access_audit_logs`, `unanswered_questions`, and `applicable_year`/`data_horizon` fields.

6. **Navigation & Page Coverage Gaps (Segment 3)**
   - *Where:* `frontend/src/components/Sidebar.tsx`, `frontend/src/App.tsx`.
   - *Issue:* Missing dedicated routes/views for `Explore Ghats`, `Medical Assistance`, `Missing Child / Lost and Found`, `Helpdesk`, and `About`.
