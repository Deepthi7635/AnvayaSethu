import base64
import hashlib
import hmac
import uuid
from xml.sax.saxutils import escape
import requests
from configuration.config import Config
from database.db import db
from models.models import Conversation, Message, HelpdeskTicket
from services.ai_service import generate_ai_response
from services.speech_service import synthesize_speech


def is_telephony_configured() -> dict:
    twilio_ok = bool(Config.TWILIO_ACCOUNT_SID and Config.TWILIO_AUTH_TOKEN and Config.TWILIO_PHONE_NUMBER)
    exotel_ok = bool(Config.EXOTEL_SID and Config.EXOTEL_API_KEY and Config.EXOTEL_API_TOKEN)
    return {
        "provider": Config.TELEPHONY_PROVIDER,
        "twilio_configured": twilio_ok,
        "exotel_configured": exotel_ok,
        "escalation_number_configured": bool(Config.HELPDESK_ESCALATION_NUMBER),
        "ready": twilio_ok or exotel_ok,
    }


def verify_twilio_signature(url: str, form_params: dict, signature: str | None) -> bool:
    """Validate X-Twilio-Signature when TWILIO_AUTH_TOKEN is configured."""
    if not Config.TWILIO_AUTH_TOKEN:
        return True
    if not signature:
        return False
    s = url
    for key in sorted(form_params.keys()):
        s += key + str(form_params[key])
    mac = hmac.new(Config.TWILIO_AUTH_TOKEN.encode("utf-8"), s.encode("utf-8"), hashlib.sha1)
    expected = base64.b64encode(mac.digest()).decode("utf-8")
    return hmac.compare_digest(expected, signature)


def build_twilio_greeting_twiml(base_url: str, language: str = "auto") -> str:
    action_url = escape(f"{base_url.rstrip('/')}/api/integrations/telephony/twilio/gather?lang={language}")
    lang_code = Config.SUPPORTED_LANGUAGES.get(language, {}).get("twilio", "en-IN")
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        "<Response>"
        f'<Gather input="speech" action="{action_url}" method="POST" speechTimeout="auto" language="{lang_code}" bargeIn="true">'
        '<Say voice="Polly.Aditi">Namaste! Welcome to AnvayaSethu Pilgrim Helpline for Godavari Pushkaralu. '
        "Speak in your language about ghats, medical camps, water, or emergency help.</Say>"
        "</Gather>"
        "<Say>We did not receive any input. Goodbye.</Say>"
        "</Response>"
    )


def build_twilio_reply_twiml(base_url: str, speech_result: str, caller: str, language: str = "auto") -> tuple[str, dict]:
    conv = Conversation.query.filter_by(channel="phone", external_user_id=caller).first()
    if not conv:
        conv = Conversation(
            title=f"Phone {caller[-4:]}",
            language=language if language != "auto" else "en",
            channel="phone",
            external_user_id=caller,
        )
        db.session.add(conv)
        db.session.flush()

    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=speech_result or "(no speech)",
        language=language if language != "auto" else "en",
        message_type="voice",
    )
    db.session.add(user_msg)
    db.session.flush()

    history = Message.query.filter_by(conversation_id=conv.id).order_by(Message.created_at.asc()).all()
    ai_res = generate_ai_response(speech_result, preferred_language=language, history=history)
    conv.language = ai_res["language"]
    user_msg.language = ai_res["language"]

    tts_res = synthesize_speech(ai_res["answer"], ai_res["language"])
    audio_id = tts_res["audio"]["id"] if tts_res.get("success") and tts_res.get("audio") else None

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

    escalated_ticket = None
    if ai_res["escalate_recommended"]:
        escalated_ticket = HelpdeskTicket(
            ticket_code=f"CALL-{str(uuid.uuid4())[:6].upper()}",
            query=f"[Phone Call {caller[-4:]}] {speech_result}",
            language=ai_res["language"],
            category="emergency" if ai_res["intent"] == "emergency" else "general",
            priority="critical" if ai_res["intent"] == "emergency" else "high",
            status="Pending",
            conversation_id=conv.id,
        )
        db.session.add(escalated_ticket)

    db.session.commit()

    if audio_id:
        play_or_say = f'<Play>{escape(base_url.rstrip("/"))}/api/voice/audio/{audio_id}</Play>'
    else:
        play_or_say = f"<Say>{escape(ai_res['answer'][:500])}</Say>"

    escalation_xml = ""
    if ai_res["escalate_recommended"] and Config.HELPDESK_ESCALATION_NUMBER:
        escalation_xml = (
            "<Say>Connecting you to a human helpdesk volunteer.</Say>"
            f"<Dial>{escape(Config.HELPDESK_ESCALATION_NUMBER)}</Dial>"
        )

    next_gather = escape(f"{base_url.rstrip('/')}/api/integrations/telephony/twilio/gather?lang={ai_res['language']}")
    twiml = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        "<Response>"
        f"{play_or_say}"
        f"{escalation_xml}"
        f'<Gather input="speech" action="{next_gather}" method="POST" speechTimeout="auto" bargeIn="true">'
        "<Say>Do you have another question? Otherwise you may hang up.</Say>"
        "</Gather>"
        "</Response>"
    )
    return twiml, {
        "caller": caller,
        "transcript": speech_result,
        "answer": ai_res["answer"],
        "language": ai_res["language"],
        "intent": ai_res["intent"],
        "audio": tts_res.get("audio"),
        "tts_error": tts_res.get("error"),
        "escalated_ticket": escalated_ticket.ticket_code if escalated_ticket else None,
    }


def initiate_outbound_call(to_number: str, base_url: str, language: str = "en", user_confirmed: bool = False) -> dict:
    """Initiate an outbound callback ONLY when user_confirmed is True and credentials are configured.
    Never fakes a call when provider credentials are missing.
    """
    if not user_confirmed:
        return {"initiated": False, "error": "Explicit user confirmation is required before placing an outbound call."}

    status = is_telephony_configured()
    if not status["ready"]:
        return {
            "initiated": False,
            "awaiting_setup": True,
            "error": "Telephony provider credentials (Twilio or Exotel) are not configured in .env. Please use direct phone dialler or configure provider credentials.",
            "telephony_status": status,
        }

    if Config.TELEPHONY_PROVIDER == "twilio" and status["twilio_configured"]:
        try:
            url = f"https://api.twilio.com/2010-04-01/Accounts/{Config.TWILIO_ACCOUNT_SID}/Calls.json"
            twiml_url = f"{base_url.rstrip('/')}/api/integrations/telephony/twilio/voice?lang={language}"
            resp = requests.post(
                url,
                auth=(Config.TWILIO_ACCOUNT_SID, Config.TWILIO_AUTH_TOKEN),
                data={
                    "To": to_number,
                    "From": Config.TWILIO_PHONE_NUMBER,
                    "Url": twiml_url,
                },
                timeout=15,
            )
            if resp.ok:
                return {"initiated": True, "provider": "twilio", "call_sid": resp.json().get("sid")}
            return {"initiated": False, "provider": "twilio", "error": f"Twilio API error ({resp.status_code})"}
        except Exception as exc:
            return {"initiated": False, "provider": "twilio", "error": f"Twilio call error: {exc}"}

    if Config.TELEPHONY_PROVIDER == "exotel" and status["exotel_configured"]:
        try:
            url = f"https://api.exotel.com/v1/Accounts/{Config.EXOTEL_SID}/Calls/connect.json"
            resp = requests.post(
                url,
                auth=(Config.EXOTEL_API_KEY, Config.EXOTEL_API_TOKEN),
                data={
                    "From": to_number,
                    "CallerId": Config.EXOTEL_CALLER_ID,
                    "Url": f"{base_url.rstrip('/')}/api/integrations/telephony/exotel/voice?lang={language}",
                },
                timeout=15,
            )
            if resp.ok:
                return {"initiated": True, "provider": "exotel", "response": resp.json()}
            return {"initiated": False, "provider": "exotel", "error": f"Exotel API error ({resp.status_code})"}
        except Exception as exc:
            return {"initiated": False, "provider": "exotel", "error": f"Exotel call error: {exc}"}

    return {"initiated": False, "awaiting_setup": True, "error": "Selected telephony provider is not fully configured."}
