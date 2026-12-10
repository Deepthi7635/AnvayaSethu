import uuid
from flask import Blueprint, request, jsonify
from database.db import db
from models.models import EmergencyContact, HelpdeskTicket, LostAndFoundReport, MissingPersonCase
from middleware.rate_limit import rate_limit
from utilities.validators import validate_language, validate_required_fields
from utilities.security import protect_sensitive_text

emergency_bp = Blueprint("emergency", __name__, url_prefix="/api/emergency")


@emergency_bp.get("/contacts")
def get_emergency_contacts():
    contacts = [c.to_dict() for c in EmergencyContact.query.filter_by(is_active=True).all()]
    return jsonify({"contacts": contacts})


@emergency_bp.post("/sos")
@rate_limit(max_requests=20, window_seconds=60)
def trigger_sos_escalation():
    data = request.get_json(silent=True) or {}
    ok, err = validate_required_fields(data, ["description"])
    if not ok:
        return jsonify({"error": err}), 400

    lang = validate_language(data.get("language"), allow_auto=False)
    ticket_code = f"SOS-{str(uuid.uuid4())[:6].upper()}"
    ticket = HelpdeskTicket(
        ticket_code=ticket_code,
        query=str(data["description"]).strip(),
        language=lang,
        category="emergency",
        priority="critical",
        status="Pending",
        conversation_id=data.get("conversation_id"),
    )
    db.session.add(ticket)
    db.session.commit()

    return jsonify({
        "ticket": ticket.to_dict(),
        "notice": "Helpdesk ticket created for human operator attention. This does NOT place a phone call or dispatch emergency services automatically — please call 112 (Emergency), 108 (Ambulance), or 100 (Police) directly.",
        "contacts": [c.to_dict() for c in EmergencyContact.query.filter_by(verification_status="VERIFIED", is_active=True).all()],
    }), 201


@emergency_bp.post("/lost-and-found")
@rate_limit(max_requests=15, window_seconds=60)
def submit_lost_and_found():
    data = request.get_json(silent=True) or {}
    ok, err = validate_required_fields(
        data,
        ["report_type", "subject_description", "last_seen_location", "reporter_name", "reporter_phone"],
    )
    if not ok:
        return jsonify({"error": err}), 400

    lang = validate_language(data.get("language"), allow_auto=False)
    report_type = str(data["report_type"]).strip()[:32]

    # Route missing-child / missing-person reports into the protected MissingPersonCase table
    if report_type in ("missing_child", "missing_person"):
        case_code = f"MPC-{str(uuid.uuid4())[:6].upper()}"
        ticket = HelpdeskTicket(
            ticket_code=case_code,
            query=f"[{report_type.upper()}] Protected missing-person report logged (see restricted Missing Person queue).",
            language=lang,
            category="missing_person",
            priority="critical",
            status="Pending",
        )
        db.session.add(ticket)
        db.session.flush()

        case = MissingPersonCase(
            case_code=case_code,
            ticket_id=ticket.id,
            is_child=(report_type == "missing_child"),
            person_name_enc=protect_sensitive_text(str(data.get("person_name") or "Protected Subject")[:120]),
            age_group=str(data.get("age_group") or "")[:64] or None,
            identifying_details_enc=protect_sensitive_text(str(data["subject_description"]).strip()),
            last_seen_location_enc=protect_sensitive_text(str(data["last_seen_location"]).strip()[:255]),
            reporter_name_enc=protect_sensitive_text(str(data["reporter_name"]).strip()[:120]),
            reporter_phone_enc=protect_sensitive_text(str(data["reporter_phone"]).strip()[:32]),
            language=lang,
            public_notice_authorized=False,
        )
        db.session.add(case)
        db.session.commit()
        return jsonify({
            "case": case.to_dict(include_pii=False),
            "ticket_code": case.case_code,
            "message": "Missing person details encrypted and restricted to authorized helpdesk & police coordinators. Please immediately call 112 (Emergency) or 1098 (Childline).",
        }), 201

    ticket_code = f"LNF-{str(uuid.uuid4())[:6].upper()}"
    ticket = HelpdeskTicket(
        ticket_code=ticket_code,
        query=f"[{report_type}] {data['subject_description']} (Area: {data['last_seen_location']})",
        language=lang,
        category="lost_and_found",
        priority="high",
        status="Pending",
    )
    db.session.add(ticket)
    db.session.flush()

    report = LostAndFoundReport(
        ticket_id=ticket.id,
        report_type=report_type,
        item_category=str(data.get("item_category") or "belongings")[:64],
        subject_description=str(data["subject_description"]).strip(),
        last_seen_location=str(data["last_seen_location"]).strip()[:255],
        reporter_name=str(data["reporter_name"]).strip()[:120],
        reporter_phone_enc=protect_sensitive_text(str(data["reporter_phone"]).strip()[:32]),
        contact_preference=str(data.get("contact_preference") or "helpdesk_only")[:64],
        language=lang,
    )
    db.session.add(report)
    db.session.commit()

    return jsonify({
        "report": report.to_dict(include_pii=False),
        "ticket_code": ticket.ticket_code,
        "message": "Lost & Found report securely logged. Private contact details are protected and visible only to authorized helpdesk staff.",
    }), 201
