import base64
import os
import time
import uuid
import requests
from gtts import gTTS
from configuration.config import Config
from database.db import db
from models.models import AudioMetadata


def ensure_audio_dirs():
    os.makedirs(Config.AUDIO_UPLOAD_DIR, exist_ok=True)
    os.makedirs(Config.AUDIO_OUTPUT_DIR, exist_ok=True)


def cleanup_expired_audio():
    """Remove temporary audio files older than AUDIO_TTL_SECONDS."""
    ensure_audio_dirs()
    now = time.time()
    for folder in (Config.AUDIO_UPLOAD_DIR, Config.AUDIO_OUTPUT_DIR):
        try:
            for fname in os.listdir(folder):
                fpath = os.path.join(folder, fname)
                if os.path.isfile(fpath) and (now - os.path.getmtime(fpath)) > Config.AUDIO_TTL_SECONDS:
                    os.remove(fpath)
        except Exception:
            pass


def save_uploaded_audio(file_storage, language: str = "auto", ext: str = ".webm") -> AudioMetadata:
    ensure_audio_dirs()
    cleanup_expired_audio()
    audio_id = str(uuid.uuid4())
    filename = f"in_{audio_id}{ext}"
    filepath = os.path.join(Config.AUDIO_UPLOAD_DIR, filename)
    file_storage.save(filepath)
    size_bytes = os.path.getsize(filepath)

    meta = AudioMetadata(
        id=audio_id,
        direction="input",
        filename=filename,
        mime_type=(file_storage.mimetype or "audio/webm").split(";")[0],
        language=language,
        size_bytes=size_bytes,
        provider="upload",
    )
    db.session.add(meta)
    db.session.commit()
    return meta


def transcribe_audio(audio_path: str, language_hint: str = "auto", demo_transcript: str | None = None) -> dict:
    """Transcribe audio using configured STT provider (Bhashini / OpenAI Whisper / Browser Speech hint).
    Never fabricates a transcript when no provider is configured.
    """
    provider = Config.STT_PROVIDER
    bhashini_lang = "te" if language_hint == "auto" else language_hint

    if provider == "bhashini" and Config.BHASHINI_API_KEY and Config.BHASHINI_USER_ID:
        try:
            with open(audio_path, "rb") as f:
                audio_b64 = base64.b64encode(f.read()).decode("utf-8")
            payload = {
                "pipelineTasks": [
                    {
                        "taskType": "asr",
                        "config": {
                            "language": {"sourceLanguage": bhashini_lang},
                            "audioFormat": "webm",
                            "samplingRate": 16000,
                        },
                    }
                ],
                "inputData": {"audio": [{"audioContent": audio_b64}]},
            }
            resp = requests.post(
                "https://dhruva-api.bhashini.gov.in/services/inference/pipeline",
                headers={
                    "userID": Config.BHASHINI_USER_ID,
                    "ulcaApiKey": Config.BHASHINI_API_KEY,
                    "Content-Type": "application/json",
                },
                json=payload,
                timeout=25,
            )
            if resp.ok:
                data = resp.json()
                text = data["pipelineResponse"][0]["output"][0]["source"]
                return {"success": True, "transcript": text, "language": bhashini_lang, "provider": "bhashini"}
            return {"success": False, "error": f"Bhashini STT failed ({resp.status_code}).", "provider": "bhashini"}
        except Exception as exc:
            return {"success": False, "error": f"Bhashini STT error: {exc}", "provider": "bhashini"}

    if provider in ("openai", "whisper") and Config.OPENAI_API_KEY:
        try:
            with open(audio_path, "rb") as f:
                data_form = {"model": "whisper-1"}
                if language_hint != "auto" and language_hint in Config.SUPPORTED_LANGUAGES:
                    data_form["language"] = language_hint
                resp = requests.post(
                    "https://api.openai.com/v1/audio/transcriptions",
                    headers={"Authorization": f"Bearer {Config.OPENAI_API_KEY}"},
                    files={"file": (os.path.basename(audio_path), f)},
                    data=data_form,
                    timeout=30,
                )
            if resp.ok:
                data = resp.json()
                return {
                    "success": True,
                    "transcript": data.get("text", "").strip(),
                    "language": language_hint,
                    "provider": "openai_whisper",
                }
            return {"success": False, "error": f"Whisper STT failed ({resp.status_code}).", "provider": "openai_whisper"}
        except Exception as exc:
            return {"success": False, "error": f"Whisper STT error: {exc}", "provider": "openai_whisper"}

    if demo_transcript and demo_transcript.strip():
        return {
            "success": True,
            "transcript": demo_transcript.strip(),
            "language": language_hint,
            "provider": "browser_web_speech",
        }

    return {
        "success": False,
        "error": "No server-side STT provider configured (set STT_PROVIDER=bhashini or openai with API keys), and no browser speech transcript was captured. Please speak clearly or type your question.",
        "provider": "none",
    }


def synthesize_speech(text: str, language: str = "en") -> dict:
    """Generate a real playable audio file for the given text and language."""
    ensure_audio_dirs()
    cleanup_expired_audio()
    clean_text = (text or "").strip()
    if not clean_text:
        return {"success": False, "audio": None, "error": "Empty text cannot be synthesized."}

    lang_info = Config.SUPPORTED_LANGUAGES.get(language)
    if not lang_info:
        return {"success": False, "audio": None, "error": f"Unsupported language '{language}' for TTS."}

    if Config.TTS_PROVIDER == "bhashini" and Config.BHASHINI_API_KEY and Config.BHASHINI_USER_ID:
        try:
            payload = {
                "pipelineTasks": [
                    {
                        "taskType": "tts",
                        "config": {
                            "language": {"sourceLanguage": lang_info["bhashini"]},
                            "gender": "female",
                        },
                    }
                ],
                "inputData": {"input": [{"source": clean_text[:600]}]},
            }
            resp = requests.post(
                "https://dhruva-api.bhashini.gov.in/services/inference/pipeline",
                headers={
                    "userID": Config.BHASHINI_USER_ID,
                    "ulcaApiKey": Config.BHASHINI_API_KEY,
                    "Content-Type": "application/json",
                },
                json=payload,
                timeout=25,
            )
            if resp.ok:
                data = resp.json()
                audio_b64 = data["pipelineResponse"][0]["audio"][0]["audioContent"]
                audio_bytes = base64.b64decode(audio_b64)
                audio_id = str(uuid.uuid4())
                filename = f"out_{audio_id}.wav"
                filepath = os.path.join(Config.AUDIO_OUTPUT_DIR, filename)
                with open(filepath, "wb") as f:
                    f.write(audio_bytes)
                meta = AudioMetadata(
                    id=audio_id,
                    direction="output",
                    filename=filename,
                    mime_type="audio/wav",
                    language=language,
                    size_bytes=len(audio_bytes),
                    transcript=clean_text,
                    provider="bhashini",
                )
                db.session.add(meta)
                db.session.commit()
                return {"success": True, "audio": meta.to_dict(), "error": None}
        except Exception as exc:
            return {"success": False, "audio": None, "error": f"Bhashini TTS failed: {exc}"}

    gtts_code = lang_info.get("gtts")
    if not gtts_code:
        return {
            "success": False,
            "audio": None,
            "error": f"Voice output (TTS) for {lang_info['name']} ({language}) requires Bhashini TTS credentials (gTTS does not support {lang_info['name']}).",
        }

    try:
        audio_id = str(uuid.uuid4())
        filename = f"out_{audio_id}.mp3"
        filepath = os.path.join(Config.AUDIO_OUTPUT_DIR, filename)
        spoken_text = clean_text.replace("\n", ". ").replace("—", ",").replace("|", ",")
        try:
            tts = gTTS(text=spoken_text[:250], lang=gtts_code, slow=False)
            tts.save(filepath)
        except Exception:
            tts = gTTS(text=spoken_text[:95], lang=gtts_code, slow=False)
            tts.save(filepath)
        size_bytes = os.path.getsize(filepath)
        meta = AudioMetadata(
            id=audio_id,
            direction="output",
            filename=filename,
            mime_type="audio/mpeg",
            language=language,
            size_bytes=size_bytes,
            transcript=clean_text,
            provider="gtts",
        )
        db.session.add(meta)
        db.session.commit()
        return {"success": True, "audio": meta.to_dict(), "error": None}
    except Exception as exc:
        return {"success": False, "audio": None, "error": f"TTS generation failed: {exc}"}
