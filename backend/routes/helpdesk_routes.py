import uuid
from flask import Blueprint, request, jsonify, g
from database.db import db
from models.models import HelpdeskTicket, LostAndFoundReport
from middleware.auth import require_auth
from middleware.rate_limit import rate_limit
from utilities.validators import validate_language, validate_required_fields

helpdesk_bp = Blueprint("helpdesk", __name__, url_prefix="/api/helpdesk")


@helpdesk_bp.post("")
@helpdesk_bp.post("/tickets")
@rate_limit(max_requests=25, window_seconds=60)
def create_ticket():
    data = request.get_json(silent=True) or {}
    ok, err = validate_required_fields(data, ["query"])
    if not ok:
        return jsonify({"error": err}), 400

    lang = validate_language(data.get("language"), allow_auto=False)
    category = str(data.get("category") or "general")[:64]
    priority = str(data.get("priority") or ("critical" if category == "emergency" else "normal"))[:20]

    ticket = HelpdeskTicket(
        ticket_code=f"AS-{str(uuid.uuid4())[:6].upper()}",
        query=str(data["query"]).strip(),
        language=lang,
        category=category,
        priority=priority,
        status="Pending",
        conversation_id=data.get("conversation_id"),
    )
    db.session.add(ticket)
    db.session.commit()
    return jsonify({"ticket": ticket.to_dict()}), 201


@helpdesk_bp.get("/tickets")
@require_auth(roles=["admin", "operator"])
def list_tickets():
    lang = request.args.get("language")
    status = request.args.get("status")
    query = db.session.query(HelpdeskTicket)
    if lang and lang != "all":
        query = query.filter_by(language=lang)
    if status and status != "all":
        query = query.filter_by(status=status)

    tickets = query.order_by(
        db.case((HelpdeskTicket.priority == "critical", 0), (HelpdeskTicket.priority == "high", 1), else_=2),
        HelpdeskTicket.created_at.desc(),
    ).all()
    return jsonify({"tickets": [t.to_dict() for t in tickets]})


@helpdesk_bp.patch("/tickets/<ticket_id>")
@require_auth(roles=["admin", "operator"])
def update_ticket(ticket_id):
    ticket = db.session.get(HelpdeskTicket, ticket_id)
    if not ticket:
        return jsonify({"error": "Ticket not found"}), 404

    data = request.get_json(silent=True) or {}
    if "status" in data and data["status"] in ("Pending", "Assigned", "In progress", "Resolved"):
        ticket.status = data["status"]
    if "priority" in data and data["priority"] in ("critical", "high", "normal"):
        ticket.priority = data["priority"]
    if "operator_response" in data:
        ticket.operator_response = str(data["operator_response"]).strip()
    ticket.assigned_to = data.get("assigned_to") or g.current_user.name
    db.session.commit()
    return jsonify({"ticket": ticket.to_dict()})


@helpdesk_bp.get("/lost-and-found")
@require_auth(roles=["admin", "operator"])
def list_lost_and_found():
    reports = LostAndFoundReport.query.order_by(LostAndFoundReport.created_at.desc()).all()
    return jsonify({"reports": [r.to_dict(include_pii=True) for r in reports]})
