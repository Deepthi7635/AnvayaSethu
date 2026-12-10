# Feature Comparison Report (`FEATURE_COMPARISON.md`)

**Project A:** `../anvaya setu` (**YatraVaani** `v1.0.0`)  
**Project B:** `../AnvayaSethuMain` (**AnvayaSethu** `v2.0.0`)

---

## 1. Side-by-Side Comparison

| Feature / Component | Project A (`anvaya setu`) | Project B (`AnvayaSethuMain`) | Better Implementation |
| :--- | :--- | :--- | :--- |
| **Brand & Identity** | Branded *YatraVaani* (`yatravaani.db`, `yatravaani-frontend` v1.0.0) | Branded *AnvayaSethu* (`anvayasethu.db`, `anvayasethu-frontend` v2.0.0) | **Project B** (matches target project name) |
| **Default Landing Route** | Opens on `chat` (`useState<PageRoute>("chat")`) | Opens on `home` (`useState<PageRoute>("home")`) with voice-first hero | **Project B** |
| **Language Detection** | Explicit language selection required in chat/voice tests | Automatic language detection (`language="auto"`) across all 9 languages + low-confidence prompt | **Project B** |
| **Database Models** | 13 models (no `FAQ`, no `MapRegion`, no `last_verified_at` on `Ghat`/facilities) | 15 models: adds `FAQ`, `MapRegion`, `last_verified_at`, `is_sample`, `services_available`, `operating_hours` | **Project B** |
| **Offline Map Packages** | Online OSM tiles + SW tile cache only | Adds `/api/map-regions` & `/api/map-regions/<slug>/package` GeoJSON vector packages in IndexedDB | **Project B** |
| **Accessibility Controls** | Standard layout | High-contrast toggle + `A / A+ / A++` text scaling (`text-scale-large`, `text-scale-xl`) + PWA install prompt | **Project B** |
| **Admin Portal** | Analytics, tickets, ghat timing update | Adds full CRUD for Facilities, FAQs, Emergency Contacts, and verification status toggling | **Project B** |
| **Telephony Outbound** | Basic Twilio/Exotel webhook + test mode | Adds explicit `user_confirmed` outbound callback endpoint (`/api/integrations/telephony/outbound`) | **Project B** |
| **Backend Tests** | 8 tests (explicit language codes) | 7 tests (auto-language detection across 9 languages, map packages, FAQ CRUD, outbound confirmation) | **Project B** (both pass) |
| **WhatsApp Test Mode** | Explicit `test_whatsapp_and_telephony_test_modes` in pytest | Integration routes present; WhatsApp test not in `test_api.py` | **Project A** (test coverage) + **Project B** (routes) |

---

## 2. Classification Summary

- **Features Working in Both:** Flask Blueprint API, SQLAlchemy SQLite DB, gTTS real audio synthesis (8 languages), MediaRecorder + Web Speech API, Leaflet maps, Service Worker + IndexedDB offline bundle, Emergency `tel:` links, SOS & Lost-and-Found, JWT Admin login.
- **Features Working Only in Project B (`AnvayaSethuMain`):**
  - Auto language detection (`language="auto"`) with confidence scoring.
  - `FAQ` & `MapRegion` models and offline vector map package download/delete.
  - High-contrast mode & `A / A+ / A++` text scaling.
  - Admin CRUD for FAQs, Facilities, and Emergency Contacts.
  - Outbound telephony confirmation guard (`user_confirmed`).
- **Broken or Incomplete in Both (relative to 10-segment target):**
  - Public `SAMPLE DATA – NOT OFFICIAL` labels violate the Historical & Current Real Data Requirement.
  - Keyword-only NLU (`INTENT_KEYWORDS`) instead of hybrid semantic + entity extraction.
  - Missing audio noise-suppression constraints, VAD, and overlapping-speech detection.
  - Missing dedicated pages (`Explore Ghats`, `Medical Assistance`, `Missing Child / Lost and Found`, `Helpdesk`, `About`).
  - Missing 20-table schema (e.g., `temporary_medical_camps`, `missing_person_cases`, `case_access_audit_logs`, `verification_logs`).

## 3. Integration Decision

Use **Project B (`AnvayaSethuMain`)** as the baseline codebase in `ANVAYASETHU FINAL ONE`, preserve all working modules and tests (including Project A's WhatsApp test coverage), and systematically upgrade it through Segments 2–10.
