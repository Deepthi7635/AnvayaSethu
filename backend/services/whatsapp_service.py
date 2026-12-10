import hashlib
import hmac
import os
import uuid
import requests
from configuration.config import Config
from database.db import db
from models.models import Conversation, Message
from services.ai_service import generate_ai_response
from services.speech_service import transcribe_audio, synthesize_speech, ensure_audio_dirs


def verify_webhook_signature(raw_body: bytes, signature_header: str | None) -> bool:
    if not Config.WHATSAPP_APP_SECRET:
        return True
    if not signature_header or not signature_header.startswith("sha256="):
        return False
    expected = hmac.new(
        Config.WHATSAPP_APP_SECRET.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature_header.split("=", 1)[1])


def is_whatsapp_configured() -> bool:
    return bool(Config.WHATSAPP_ACCESS_TOKEN and Config.WHATSAPP_PHONE_NUMBER_ID)


def download_whatsapp_media(media_id: str) -> tuple[str | None, str | None]:
    if not is_whatsapp_configured():
        return None, "WhatsApp credentials not configured."
    headers = {"Authorization": f"Bearer {Config.WHATSAPP_ACCESS_TOKEN}"}
    meta_resp = requests.get(f"https://graph.facebook.com/v20.0/{media_id}", headers=headers, timeout=15)
    if not meta_resp.ok:
        return None, f"Failed to fetch media URL ({meta_resp.status_code})."
    media_url = meta_resp.json().get("url")
    if not media_url:
        return None, "Media URL missing in Meta response."
    media_resp = requests.get(media_url, headers=headers, timeout=25)
    if not media_resp.ok:
        return None, f"Failed to download media ({media_resp.status_code})."

    ensure_audio_dirs()
    filepath = os.path.join(Config.AUDIO_UPLOAD_DIR, f"wa_{uuid.uuid4()}.ogg")
    with open(filepath, "wb") as f:
        f.write(media_resp.content)
    return filepath, None


def send_whatsapp_text(to_number: str, text: str) -> dict:
    if not is_whatsapp_configured():
        return {"sent": False, "mode": "unconfigured", "error": "WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID not set."}
    url = f"https://graph.facebook.com/v20.0/{Config.WHATSAPP_PHONE_NUMBER_ID}/messages"
    resp = requests.post(
        url,
        headers={"Authorization": f"Bearer {Config.WHATSAPP_ACCESS_TOKEN}", "Content-Type": "application/json"},
        json={
            "messaging_product": "whatsapp",
            "to": to_number,
            "type": "text",
            "text": {"body": text[:4000]},
        },
        timeout=15,
    )
    return {"sent": resp.ok, "status_code": resp.status_code, "response": resp.json() if resp.content else {}}


def upload_and_send_whatsapp_audio(to_number: str, audio_filepath: str, mime_type: str = "audio/mpeg") -> dict:
    if not is_whatsapp_configured():
        return {"sent": False, "mode": "unconfigured", "error": "WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID not set."}
    headers = {"Authorization": f"Bearer {Config.WHATSAPP_ACCESS_TOKEN}"}
    upload_url = f"https://graph.facebook.com/v20.0/{Config.WHATSAPP_PHONE_NUMBER_ID}/media"
    with open(audio_filepath, "rb") as f:
        up_resp = requests.post(
            upload_url,
            headers=headers,
            files={"file": (os.path.basename(audio_filepath), f, mime_type)},
            data={"messaging_product": "whatsapp"},
            timeout=25,
        )
    if not up_resp.ok:
        return {"sent": False, "error": f"Media upload failed ({up_resp.status_code})."}
    media_id = up_resp.json().get("id")
    msg_url = f"https://graph.facebook.com/v20.0/{Config.WHATSAPP_PHONE_NUMBER_ID}/messages"
    send_resp = requests.post(
        msg_url,
        headers={**headers, "Content-Type": "application/json"},
        json={
            "messaging_product": "whatsapp",
            "to": to_number,
            "type": "audio",
            "audio": {"id": media_id},
        },
        timeout=15,
    )
    return {"sent": send_resp.ok, "status_code": send_resp.status_code, "media_id": media_id}


def process_whatsapp_incoming(payload: dict, test_mode: bool = False) -> dict:
    entries = payload.get("entry", [])
    results = []

    for entry in entries:
        for change in entry.get("changes", []):
            value = change.get("value", {})
            messages = value.get("messages", [])
            for msg in messages:
                ext_id = msg.get("id")
                if ext_id and Message.query.filter_by(external_message_id=ext_id).first():
                    results.append({"message_id": ext_id, "status": "duplicate_skipped"})
                    continue

                sender = msg.get("from", "unknown")
                msg_type = msg.get("type", "text")

                conv = Conversation.query.filter_by(channel="whatsapp", external_user_id=sender).first()
                if not conv:
                    conv = Conversation(
                        title=f"WhatsApp {sender[-4:]}",
                        language="en",
                        channel="whatsapp",
                        external_user_id=sender,
                    )
                    db.session.add(conv)
                    db.session.flush()

                user_text = ""
                lang_hint = conv.language or "auto"
                is_voice = msg_type == "audio"

                if msg_type == "text":
                    user_text = (msg.get("text") or {}).get("body", "").strip()
                elif msg_type == "audio":
                    audio_obj = msg.get("audio") or {}
                    demo_transcript = audio_obj.get("demo_transcript")
                    lang_hint = audio_obj.get("language_hint", lang_hint)
                    if test_mode and demo_transcript:
                        user_text = demo_transcript
                    else:
                        media_id = audio_obj.get("id")
                        filepath, err = download_whatsapp_media(media_id) if media_id else (None, "Missing media id")
                        if err or not filepath:
                            results.append({"message_id": ext_id, "status": "media_download_failed", "error": err})
                            continue
                        stt = transcribe_audio(filepath, language_hint=lang_hint)
                        if not stt["success"]:
                            results.append({"message_id": ext_id, "status": "stt_failed", "error": stt.get("error")})
                            continue
                        user_text = stt["transcript"]

                if not user_text:
                    results.append({"message_id": ext_id, "status": "empty_ignored"})
                    continue

                user_msg = Message(
                    conversation_id=conv.id,
                    role="user",
                    content=user_text,
                    language=lang_hint if lang_hint != "auto" else "en",
                    message_type="voice" if is_voice else "text",
                    external_message_id=ext_id,
                )
                db.session.add(user_msg)
                db.session.flush()

                history = Message.query.filter_by(conversation_id=conv.id).order_by(Message.created_at.asc()).all()
                ai_res = generate_ai_response(user_text, preferred_language=lang_hint, history=history)
                conv.language = ai_res["language"]
                user_msg.language = ai_res["language"]

                tts_res = None
                audio_id = None
                if is_voice:
                    tts_res = synthesize_speech(ai_res["answer"], ai_res["language"])
                    if tts_res.get("success") and tts_res.get("audio"):
                        audio_id = tts_res["audio"]["id"]

                bot_msg = Message(
                    conversation_id=conv.id,
                    role="assistant",
                    content=ai_res["answer"],
                    language=ai_res["language"],
                    message_type="voice" if audio_id else "text",
                    intent=ai_res["intent"],
                    confidence=ai_res["confidence"],
                    is_unanswered=ai_res["is_unanswered"],
                    audio_id=audio_id,
                )
                db.session.add(bot_msg)
                db.session.commit()

                delivery = {"text": None, "audio": None}
                if not test_mode:
                    delivery["text"] = send_whatsapp_text(sender, ai_res["answer"])
                    if tts_res and tts_res.get("success") and tts_res.get("audio"):
                        audio_path = os.path.join(Config.AUDIO_OUTPUT_DIR, tts_res["audio"]["filename"])
                        delivery["audio"] = upload_and_send_whatsapp_audio(
                            sender, audio_path, tts_res["audio"]["mime_type"]
                        )

                results.append({
                    "message_id": ext_id,
                    "status": "processed",
                    "test_mode": test_mode,
                    "credentials_configured": is_whatsapp_configured(),
                    "user_text": user_text,
                    "reply_text": ai_res["answer"],
                    "language": ai_res["language"],
                    "reply_audio": tts_res.get("audio") if tts_res else None,
                    "tts_error": tts_res.get("error") if tts_res else None,
                    "delivery": delivery,
                })

    return {"processed_count": len(results), "results": results}
