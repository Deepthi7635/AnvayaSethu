import json
from flask import Blueprint, request, jsonify
from database.db import db
from models.models import Conversation, Message, UnansweredQuestion
from services.ai_service import generate_ai_response
from middleware.rate_limit import rate_limit
from utilities.validators import validate_language, validate_required_fields

chat_bp = Blueprint("chat", __name__, url_prefix="/api")


@chat_bp.get("/conversations")
def list_conversations():
    convs = Conversation.query.order_by(Conversation.updated_at.desc()).limit(30).all()
    return jsonify({"conversations": [c.to_dict() for c in convs]})


@chat_bp.post("/conversations")
def create_conversation():
    data = request.get_json(silent=True) or {}
    lang = validate_language(data.get("language"), allow_auto=False)
    title = (data.get("title") or "New Pilgrim Chat").strip()[:180]
    conv = Conversation(title=title, language=lang, channel="web")
    db.session.add(conv)
    db.session.commit()
    return jsonify({"conversation": conv.to_dict(include_messages=True)}), 201


@chat_bp.get("/conversations/<conv_id>")
def get_conversation(conv_id):
    conv = db.session.get(Conversation, conv_id)
    if not conv:
        return jsonify({"error": "Conversation not found"}), 404
    return jsonify({"conversation": conv.to_dict(include_messages=True)})


@chat_bp.delete("/conversations/<conv_id>")
def delete_conversation(conv_id):
    conv = db.session.get(Conversation, conv_id)
    if not conv:
        return jsonify({"error": "Conversation not found"}), 404
    db.session.delete(conv)
    db.session.commit()
    return jsonify({"deleted": True})


@chat_bp.post("/chat")
@rate_limit(max_requests=40, window_seconds=60)
def send_chat():
    data = request.get_json(silent=True) or {}
    ok, err = validate_required_fields(data, ["message"])
    if not ok:
        return jsonify({"error": err}), 400

    user_text = str(data["message"]).strip()
    preferred_lang = validate_language(data.get("language"), allow_auto=True)
    conv_id = data.get("conversation_id")
    user_lat = data.get("latitude")
    user_lon = data.get("longitude")

    conv = db.session.get(Conversation, conv_id) if conv_id else None
    if not conv:
        conv = Conversation(
            title=user_text[:60] + ("..." if len(user_text) > 60 else ""),
            language="en" if preferred_lang == "auto" else preferred_lang,
            channel="web",
        )
        db.session.add(conv)
        db.session.flush()

    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=user_text,
        language="en" if preferred_lang == "auto" else preferred_lang,
        message_type="text",
    )
    db.session.add(user_msg)
    db.session.flush()

    history = Message.query.filter_by(conversation_id=conv.id).order_by(Message.created_at.asc()).all()
    ai_res = generate_ai_response(
        user_text,
        preferred_language=preferred_lang,
        history=history,
        user_lat=float(user_lat) if user_lat is not None else None,
        user_lon=float(user_lon) if user_lon is not None else None,
    )

    user_msg.language = ai_res["language"]
    user_msg.language_confidence = ai_res["language_confidence"]
    conv.language = ai_res["language"]
    if conv.title == "New Pilgrim Chat":
        conv.title = user_text[:60] + ("..." if len(user_text) > 60 else "")

    bot_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        content=ai_res["answer"],
        language=ai_res["language"],
        language_confidence=ai_res["language_confidence"],
        message_type="text",
        intent=ai_res["intent"],
        entities_json=json.dumps(ai_res.get("entities") or {}, ensure_ascii=False),
        confidence=ai_res["confidence"],
        sources_json=json.dumps(ai_res["sources"], ensure_ascii=False),
        is_unanswered=ai_res["is_unanswered"],
    )
    db.session.add(bot_msg)
    if ai_res["is_unanswered"]:
        db.session.add(UnansweredQuestion(
            question=user_text,
            language=ai_res["language"],
            detected_intent=ai_res["intent"],
            confidence=ai_res["confidence"],
        ))
    db.session.commit()

    return jsonify({
        "conversation_id": conv.id,
        "detected_language": ai_res["language"],
        "language_confidence": ai_res["language_confidence"],
        "low_language_confidence": ai_res["low_language_confidence"],
        "intent": ai_res["intent"],
        "entities": ai_res.get("entities") or {},
        "user_message": user_msg.to_dict(),
        "assistant_message": bot_msg.to_dict(),
        "escalate_recommended": ai_res["escalate_recommended"],
        "ai_mode": ai_res["ai_mode"],
    })


@chat_bp.post("/messages/<msg_id>/regenerate")
@rate_limit(max_requests=20, window_seconds=60)
def regenerate_message(msg_id):
    bot_msg = db.session.get(Message, msg_id)
    if not bot_msg or bot_msg.role != "assistant":
        return jsonify({"error": "Assistant message not found"}), 404

    conv = db.session.get(Conversation, bot_msg.conversation_id)
    prior_msgs = (
        Message.query.filter(
            Message.conversation_id == bot_msg.conversation_id,
            Message.created_at < bot_msg.created_at,
        )
        .order_by(Message.created_at.asc())
        .all()
    )
    last_user = next((m for m in reversed(prior_msgs) if m.role == "user"), None)
    if not last_user:
        return jsonify({"error": "No user prompt found to regenerate"}), 400

    ai_res = generate_ai_response(
        last_user.content,
        preferred_language=conv.language if conv else "auto",
        history=prior_msgs,
    )
    bot_msg.content = ai_res["answer"]
    bot_msg.intent = ai_res["intent"]
    bot_msg.confidence = ai_res["confidence"]
    bot_msg.sources_json = json.dumps(ai_res["sources"], ensure_ascii=False)
    bot_msg.is_unanswered = ai_res["is_unanswered"]
    db.session.commit()

    return jsonify({"assistant_message": bot_msg.to_dict()})
