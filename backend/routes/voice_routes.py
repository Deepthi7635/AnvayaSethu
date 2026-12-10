import json
import os
from flask import Blueprint, request, jsonify, send_file
from configuration.config import Config
from database.db import db
from models.models import Conversation, Message, AudioMetadata
from services.ai_service import generate_ai_response
from services.speech_service import save_uploaded_audio, transcribe_audio, synthesize_speech
from middleware.rate_limit import rate_limit
from utilities.validators import validate_language, validate_audio_upload, validate_required_fields

voice_bp = Blueprint("voice", __name__, url_prefix="/api/voice")


@voice_bp.post("")
@voice_bp.post("/query")
@rate_limit(max_requests=25, window_seconds=60)
def voice_query():
    """Accept an uploaded voice recording (multipart/form-data), transcribe it,
    auto-detect language, run AI RAG, and generate a real audio reply.
    """
    audio_file = request.files.get("audio")
    lang_hint = validate_language(request.form.get("language"), allow_auto=True)
    conv_id = request.form.get("conversation_id")
    demo_transcript = request.form.get("transcript_hint")
    duration_raw = request.form.get("duration_seconds")
    user_lat = request.form.get("latitude")
    user_lon = request.form.get("longitude")

    valid, err_msg, ext = validate_audio_upload(audio_file)
    if not valid:
        return jsonify({"error": err_msg}), 400

    in_meta = save_uploaded_audio(audio_file, language=lang_hint, ext=ext)
    if duration_raw:
        try:
            in_meta.duration_seconds = float(duration_raw)
            db.session.commit()
        except ValueError:
            pass

    in_path = os.path.join(Config.AUDIO_UPLOAD_DIR, in_meta.filename)
    stt = transcribe_audio(in_path, language_hint=lang_hint, demo_transcript=demo_transcript)
    if not stt.get("success"):
        return jsonify({
            "error": stt.get("error", "Speech recognition failed."),
            "code": "STT_FAILED",
            "input_audio": in_meta.to_dict(),
        }), 422

    transcript = stt["transcript"]
    in_meta.transcript = transcript
    in_meta.provider = stt.get("provider", "unknown")
    db.session.commit()

    conv = db.session.get(Conversation, conv_id) if conv_id else None
    if not conv:
        conv = Conversation(
            title=transcript[:60] + ("..." if len(transcript) > 60 else ""),
            language="en" if lang_hint == "auto" else lang_hint,
            channel="web",
        )
        db.session.add(conv)
        db.session.flush()

    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=transcript,
        language="en" if lang_hint == "auto" else lang_hint,
        message_type="voice",
        audio_id=in_meta.id,
    )
    db.session.add(user_msg)
    db.session.flush()

    history = Message.query.filter_by(conversation_id=conv.id).order_by(Message.created_at.asc()).all()
    ai_res = generate_ai_response(
        transcript,
        preferred_language=lang_hint,
        history=history,
        user_lat=float(user_lat) if user_lat else None,
        user_lon=float(user_lon) if user_lon else None,
    )
    detected_lang = ai_res["language"]
    conv.language = detected_lang
    user_msg.language = detected_lang
    user_msg.language_confidence = ai_res["language_confidence"]
    in_meta.language = detected_lang

    tts_res = synthesize_speech(ai_res["answer"], detected_lang)
    out_audio_id = tts_res["audio"]["id"] if tts_res.get("success") and tts_res.get("audio") else None

    bot_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        content=ai_res["answer"],
        language=detected_lang,
        language_confidence=ai_res["language_confidence"],
        message_type="voice" if out_audio_id else "text",
        intent=ai_res["intent"],
        confidence=ai_res["confidence"],
        sources_json=json.dumps(ai_res["sources"], ensure_ascii=False),
        is_unanswered=ai_res["is_unanswered"],
        audio_id=out_audio_id,
    )
    db.session.add(bot_msg)
    db.session.commit()

    return jsonify({
        "conversation_id": conv.id,
        "transcript": transcript,
        "detected_language": detected_lang,
        "language_confidence": ai_res["language_confidence"],
        "low_language_confidence": ai_res["low_language_confidence"],
        "stt_provider": stt.get("provider"),
        "user_message": user_msg.to_dict(),
        "assistant_message": bot_msg.to_dict(),
        "audio_generated": bool(out_audio_id),
        "tts_error": tts_res.get("error"),
        "escalate_recommended": ai_res["escalate_recommended"],
    })


@voice_bp.post("/synthesize")
@rate_limit(max_requests=30, window_seconds=60)
def synthesize_text():
    data = request.get_json(silent=True) or {}
    ok, err = validate_required_fields(data, ["text"])
    if not ok:
        return jsonify({"error": err}), 400
    lang = validate_language(data.get("language"), allow_auto=False)
    tts_res = synthesize_speech(str(data["text"]), lang)
    if not tts_res.get("success"):
        return jsonify({
            "audio_generated": False,
            "error": tts_res.get("error", "TTS failed"),
        }), 422
    return jsonify({"audio_generated": True, "audio": tts_res["audio"]})


@voice_bp.get("/audio/<audio_id>")
def stream_audio(audio_id):
    meta = db.session.get(AudioMetadata, audio_id)
    if not meta:
        return jsonify({"error": "Audio not found"}), 404

    folder = Config.AUDIO_UPLOAD_DIR if meta.direction == "input" else Config.AUDIO_OUTPUT_DIR
    filepath = os.path.join(folder, meta.filename)
    if not os.path.isfile(filepath):
        return jsonify({"error": "Audio file expired or removed"}), 404

    return send_file(filepath, mimetype=meta.mime_type, as_attachment=False)
