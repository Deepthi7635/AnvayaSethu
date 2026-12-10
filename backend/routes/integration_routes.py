from flask import Blueprint, request, jsonify, Response
from configuration.config import Config
from services.whatsapp_service import (
    verify_webhook_signature,
    process_whatsapp_incoming,
    is_whatsapp_configured,
)
from services.telephony_service import (
    is_telephony_configured,
    verify_twilio_signature,
    build_twilio_greeting_twiml,
    build_twilio_reply_twiml,
    initiate_outbound_call,
)

integration_bp = Blueprint("integrations", __name__, url_prefix="/api/integrations")


@integration_bp.get("/status")
def integration_status():
    return jsonify({
        "ai_provider": Config.AI_PROVIDER,
        "ai_key_configured": bool(Config.LLM_API_KEY),
        "stt_provider": Config.STT_PROVIDER,
        "tts_provider": Config.TTS_PROVIDER,
        "bhashini_configured": bool(Config.BHASHINI_API_KEY and Config.BHASHINI_USER_ID),
        "whatsapp_configured": is_whatsapp_configured(),
        "telephony": is_telephony_configured(),
    })


@integration_bp.get("/whatsapp/webhook")
def whatsapp_verify():
    mode = request.args.get("hub.mode")
    token = request.args.get("hub.verify_token")
    challenge = request.args.get("hub.challenge")
    if mode == "subscribe" and token == Config.WHATSAPP_VERIFY_TOKEN:
        return Response(challenge or "", status=200, mimetype="text/plain")
    return jsonify({"error": "Verification failed"}), 403


@integration_bp.post("/whatsapp/webhook")
def whatsapp_receive():
    if not verify_webhook_signature(request.get_data(), request.headers.get("X-Hub-Signature-256")):
        return jsonify({"error": "Invalid Meta webhook signature"}), 403
    payload = request.get_json(silent=True) or {}
    result = process_whatsapp_incoming(payload, test_mode=False)
    return jsonify(result), 200


@integration_bp.post("/whatsapp/test")
def whatsapp_test():
    payload = request.get_json(silent=True) or {}
    if "entry" not in payload:
        sender = payload.get("from", "919999999999")
        msg_type = payload.get("type", "text")
        msg_id = payload.get("id", f"test-{id(payload)}")
        msg = {"id": msg_id, "from": sender, "type": msg_type}
        if msg_type == "audio":
            msg["audio"] = {
                "demo_transcript": payload.get("demo_transcript", "సమీప వైద్య శిబిరం ఎక్కడ ఉంది?"),
                "language_hint": payload.get("language_hint", "te"),
            }
        else:
            msg["text"] = {"body": payload.get("text", "Where is the nearest ghat?")}
        payload = {"entry": [{"changes": [{"value": {"messages": [msg]}}]}]}

    result = process_whatsapp_incoming(payload, test_mode=True)
    return jsonify(result), 200


@integration_bp.post("/telephony/twilio/voice")
def twilio_voice_entry():
    if not verify_twilio_signature(request.url, request.form.to_dict(), request.headers.get("X-Twilio-Signature")):
        return jsonify({"error": "Invalid Twilio signature"}), 403
    lang = request.args.get("lang", "auto")
    twiml = build_twilio_greeting_twiml(request.url_root, language=lang)
    return Response(twiml, status=200, mimetype="application/xml")


@integration_bp.post("/telephony/twilio/gather")
def twilio_voice_gather():
    if not verify_twilio_signature(request.url, request.form.to_dict(), request.headers.get("X-Twilio-Signature")):
        return jsonify({"error": "Invalid Twilio signature"}), 403
    speech = request.form.get("SpeechResult") or (request.get_json(silent=True) or {}).get("SpeechResult", "")
    caller = request.form.get("From") or (request.get_json(silent=True) or {}).get("From", "anonymous-caller")
    lang = request.args.get("lang", "auto")
    twiml, _ = build_twilio_reply_twiml(request.url_root, speech, caller, language=lang)
    return Response(twiml, status=200, mimetype="application/xml")


@integration_bp.post("/telephony/exotel/voice")
def exotel_voice_entry():
    speech = request.values.get("SpeechResult") or request.values.get("Digits") or ""
    caller = request.values.get("From") or request.values.get("CallFrom") or "exotel-caller"
    lang = request.args.get("lang", "auto")
    if not speech:
        twiml = build_twilio_greeting_twiml(request.url_root, language=lang)
        return Response(twiml, status=200, mimetype="application/xml")
    twiml, _ = build_twilio_reply_twiml(request.url_root, speech, caller, language=lang)
    return Response(twiml, status=200, mimetype="application/xml")


@integration_bp.post("/telephony/outbound")
def telephony_outbound():
    data = request.get_json(silent=True) or {}
    to_number = str(data.get("to_number", "")).strip()
    if not to_number:
        return jsonify({"error": "to_number is required"}), 400
    confirmed = bool(data.get("user_confirmed", False))
    lang = data.get("language", "en")
    result = initiate_outbound_call(to_number, request.url_root, language=lang, user_confirmed=confirmed)
    status_code = 200 if result.get("initiated") else 400 if not confirmed else 503
    return jsonify(result), status_code


@integration_bp.post("/telephony/test")
def telephony_test():
    data = request.get_json(silent=True) or {}
    speech = data.get("speech", "Where is the nearest medical centre?")
    caller = data.get("caller", "+919000000000")
    lang = data.get("language", "auto")
    twiml, meta = build_twilio_reply_twiml(request.url_root, speech, caller, language=lang)
    return jsonify({"twiml": twiml, "meta": meta, "telephony_status": is_telephony_configured()})
