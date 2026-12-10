# AnvayaSethu — Security Report (`SECURITY_REPORT.md`)

## 1. Security Controls Implemented & Verified

1. **Authentication & RBAC (`backend/middleware/auth.py`):**
   - Passwords hashed with `werkzeug.security.generate_password_hash` / `check_password_hash`.
   - JWT HS256 tokens with 12-hour expiry (`exp`) and role enforcement (`@require_auth(roles=["admin", "operator"])`).
   - Verified via `test_admin_auth_and_crud`.
2. **Missing-Person & PII Protection (`backend/utilities/security.py`, `emergency_routes.py`, `admin_routes.py`):**
   - `MissingPersonCase` encrypts `person_name`, `identifying_details`, `last_seen_location`, `reporter_name`, and `reporter_phone` at rest using HMAC-SHA256 authenticated stream cipher derived from `SECRET_KEY`.
   - Public API responses omit all PII (`include_pii=False`).
   - Every authorized admin/operator view of `GET /api/admin/missing-persons` writes an immutable `CaseAccessAuditLog` entry (`user_id`, `user_email`, `user_role`, `ip_address`, `timestamp`).
3. **Input Validation & SQL Injection Prevention:**
   - All database queries use SQLAlchemy ORM parameterized queries (zero raw string SQL interpolation).
   - Required field, language code, and audio upload size/extension validation in `backend/utilities/validators.py`.
4. **Rate Limiting & CORS:**
   - In-memory sliding-window `@rate_limit` decorator on chat, voice, SOS, lost-and-found, helpdesk, and admin login endpoints.
   - Configurable `CORS_ORIGINS` via `.env`.
5. **Secrets Hygiene:**
   - `.env.example` contains only placeholders and local dev defaults; no live API keys are committed.
   - Production deployment must set strong random `SECRET_KEY` and `JWT_SECRET_KEY` (>= 32 bytes) and rotate default admin passwords.
