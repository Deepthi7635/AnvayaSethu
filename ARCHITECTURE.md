# AnvayaSethu — System Architecture (`ARCHITECTURE.md`)

## 1. High-Level Architecture Diagram

```mermaid
flowchart TB
    subgraph Client ["Frontend PWA (React + TypeScript + Vite + Tailwind + Leaflet)"]
        UI["12-Page Government Digital-Service UI"]
        Voice["Web Audio VAD + MediaRecorder + Web Speech API"]
        Offline["Service Worker (sw.js) + IndexedDB (offlineDb.ts) + Offline QA"]
    end

    subgraph API ["Backend REST API (Python Flask + Blueprints)"]
        ChatBP["chat_routes (/api/chat, /api/conversations)"]
        VoiceBP["voice_routes (/api/voice, /api/voice/synthesize)"]
        FacBP["facility_routes (/api/ghats, /api/facilities, /api/languages, /api/offline-bundle)"]
        EmergBP["emergency_routes (/api/emergency/sos, /lost-and-found)"]
        HelpBP["helpdesk_routes (/api/helpdesk)"]
        AdminBP["admin_routes (/api/admin/* with JWT RBAC)"]
    end

    subgraph Engines ["AI, Speech & Security Services"]
        NLU["Hybrid Multilingual NLU (Script + Code-Mix + TF-IDF Cosine + Entity Extractor)"]
        Speech["ASR (Bhashini / Whisper / Browser) & TTS (gTTS / Bhashini)"]
        Sec["PII Encryption (utilities/security.py) + Rate Limiter + Audit Logs"]
    end

    subgraph DB ["20-Table SQLAlchemy Database (SQLite Local / PostgreSQL Hosted)"]
        Core["Ghats, Hospitals, Temp Camps, Toilets, Water, Police, Parking, Transport"]
        Meta["Languages, Data Sources, FAQs, FAQ Translations, Verification Logs"]
        Ops["Missing Person Cases, Lost & Found, Helpdesk, Unanswered, Case Audit Logs"]
    end

    UI <-->|JSON / REST| API
    Voice -->|Audio + Transcript Hint| VoiceBP
    Offline <-->|Sync Bundle| FacBP
    ChatBP --> NLU
    VoiceBP --> Speech
    VoiceBP --> NLU
    NLU --> DB
    EmergBP --> Sec
    AdminBP --> Sec
    Sec --> DB
```

## 2. Module Separation & Data Flow

1. **Frontend UI (`frontend/src/pages/*`, `components/*`):** 12 routes with 48dp touch targets, `A / A+ / A++` text scaling, high-contrast mode, and zero raw JSON/backend errors.
2. **Speech Input (`useVoiceRecorder.ts`):** Captures microphone audio with `noiseSuppression`, `echoCancellation`, `autoGainControl`, Web Audio API VAD level metering, and crowded/overlapping speech warnings.
3. **Language Detection & Hybrid NLU (`backend/services/ai_service.py`):** Detects Unicode script (`te`, `or`, `ta`, `kn`, `ml`, `bn`, `hi/mr`), code-mixed Latin hints (Tenglish/Hinglish), and `langdetect` fallback; classifies intent via stopword-filtered character n-gram + token cosine similarity; extracts entities (`ghat_name`, `preferred_distance_km`, `urgency`, `location_granted`).
4. **Database & Verified Retrieval (`backend/models/models.py`, `database/seed.py`):** 20 relational tables separating permanent government facilities (`VERIFIED` / `Existing government facility`) from 2015 historical Pushkaralu references (`PENDING` / `Information from previous Pushkaralu` / `2027 details not yet announced`).
5. **Speech Synthesis (`speech_service.py`, `AudioPlayer.tsx`):** Real MP3 generation via `gTTS` (8 languages) or Bhashini (including Odia), with Play, Pause, Replay, and Stop controls.
6. **Offline Storage & Sync (`sw.js`, `offlineDb.ts`, `offlineQa.ts`, `offlineSync.ts`):** Caches app shell, facility bundle, GeoJSON vector maps, and queues offline helpdesk requests for sync on reconnect.
