# AnvayaSethu — Offline Functionality & Test Report (`OFFLINE_TEST_REPORT.md`)

## 1. Offline-First Architecture

AnvayaSethu distinguishes clearly between **cached offline capabilities** and **features that require internet connectivity**:

| Capability | Offline Status | Mechanism |
| :--- | :--- | :--- |
| **Application Shell & Navigation** | **Works Offline** | Service Worker (`frontend/public/sw.js`) caches `/`, `/index.html`, `/manifest.json`, `/icon.svg`, and built JS/CSS assets. |
| **Ghats, Hospitals, Facilities, FAQs & Emergency Contacts** | **Works Offline (after 1st sync)** | `GET /api/offline-bundle` stored in IndexedDB (`frontend/src/services/offlineDb.ts`). |
| **Offline Question Answering** | **Works Offline (cached scope)** | `frontend/src/services/offlineQa.ts` searches cached FAQs, ghats, hospitals, facilities, and emergency contacts locally. |
| **Offline Map Vector Packages** | **Works Offline (after download)** | `GET /api/map-regions/<slug>/package` stores GeoJSON riverfront/corridor overlays & facility coordinates in IndexedDB. |
| **Live OpenStreetMap Tiles & OSRM Walking Routing** | **Requires Internet** (unless tiles were previously visited/cached) | `sw.js` caches visited OSM tiles; `MapsPage.tsx` clearly states when live OSRM routing requires internet. |
| **Cloud ASR (Bhashini/Whisper) & gTTS** | **Requires Internet** | Browser Web Speech API / `speechSynthesis` is used as local fallback only where supported by the user's device; otherwise an honest offline notice is shown. |
| **Helpdesk Queue & Auto-Sync** | **Works Offline + Syncs on Reconnect** | `offlineDb.ts` queues offline helpdesk/SOS notes and `offlineSync.ts` syncs them automatically when `navigator.onLine` returns. |

## 2. Important Honesty & Limitations Note

- A browser PWA **cannot** run a remote Flask backend without internet. Full offline operation for cached data relies on IndexedDB + Service Worker.
- For complete offline neural ASR/TTS (e.g., Vosk/Whisper.cpp) without browser Web Speech API, a native Android wrapper or local edge server is required.
