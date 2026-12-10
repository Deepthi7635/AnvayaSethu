from collections import Counter
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, g
from configuration.config import Config
from database.db import db
from models.models import (
    User,
    Conversation,
    Message,
    Ghat,
    Hospital,
    TemporaryMedicalCamp,
    PublicToilet,
    DrinkingWaterPoint,
    PoliceHelpdesk,
    ParkingFacility,
    TransportRoute,
    PublicFacility,
    EmergencyContact,
    HelpdeskTicket,
    FAQ,
    MissingPersonCase,
    VerificationLog,
    CaseAccessAuditLog,
    UnansweredQuestion,
)
from middleware.auth import create_access_token, require_auth
from middleware.rate_limit import rate_limit
from utilities.validators import validate_required_fields

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")

FACILITY_TABLES = [
    (Ghat, "ghats"),
    (Hospital, "hospitals"),
    (TemporaryMedicalCamp, "temporary_medical_camps"),
    (PublicToilet, "public_toilets"),
    (DrinkingWaterPoint, "drinking_water_points"),
    (PoliceHelpdesk, "police_helpdesks"),
    (ParkingFacility, "parking_facilities"),
    (TransportRoute, "transport_routes"),
    (PublicFacility, "public_facilities"),
]


def _find_facility_by_id(fac_id: str):
    for model, table_name in FACILITY_TABLES:
        rec = db.session.get(model, fac_id)
        if rec:
            return rec, table_name
    return None, None


@admin_bp.post("/login")
@rate_limit(max_requests=15, window_seconds=60)
def admin_login():
    data = request.get_json(silent=True) or {}
    ok, err = validate_required_fields(data, ["email", "password"])
    if not ok:
        return jsonify({"error": err}), 400

    user = User.query.filter_by(email=str(data["email"]).strip().lower()).first()
    if not user or not user.check_password(str(data["password"])):
        return jsonify({"error": "Invalid email or password"}), 401
    if user.role not in ("admin", "operator"):
        return jsonify({"error": "Access restricted to admin and helpdesk operators"}), 403

    token = create_access_token(user)
    return jsonify({"access_token": token, "user": user.to_dict()})


@admin_bp.get("/analytics")
@require_auth(roles=["admin", "operator"])
def get_analytics():
    total_conversations = Conversation.query.count()
    user_msgs = Message.query.filter_by(role="user").all()
    assistant_msgs = Message.query.filter_by(role="assistant").all()

    voice_queries = sum(1 for m in user_msgs if m.message_type == "voice")
    text_queries = sum(1 for m in user_msgs if m.message_type == "text")

    lang_counts = Counter(m.language for m in user_msgs)
    intent_counts = Counter(m.intent or "general" for m in assistant_msgs)
    daily_counts = Counter(m.created_at.strftime("%Y-%m-%d") for m in user_msgs if m.created_at)

    pending_tickets = db.session.query(HelpdeskTicket).filter(HelpdeskTicket.status != "Resolved").count()
    resolved_tickets = db.session.query(HelpdeskTicket).filter_by(status="Resolved").count()
    emergency_requests = db.session.query(HelpdeskTicket).filter_by(category="emergency").count()
    unanswered_queries = UnansweredQuestion.query.filter_by(status="Open").count()

    total_facilities = 0
    verified_facilities = 0
    pending_verification = 0
    cat_counts = Counter()

    for model, _ in FACILITY_TABLES:
        rows = model.query.filter_by(is_active=True).all()
        total_facilities += len(rows)
        for r in rows:
            d = r.to_dict()
            cat_counts[d["category"]] += 1
            if r.verification_status == "VERIFIED":
                verified_facilities += 1
            else:
                pending_verification += 1

    return jsonify({
        "cards": {
            "total_conversations": total_conversations,
            "voice_queries": voice_queries,
            "text_queries": text_queries,
            "pending_tickets": pending_tickets,
            "resolved_tickets": resolved_tickets,
            "emergency_requests": emergency_requests,
            "unanswered_queries": unanswered_queries,
            "total_ghats": Ghat.query.filter_by(is_active=True).count(),
            "total_hospitals": Hospital.query.filter_by(is_active=True).count(),
            "total_facilities": total_facilities,
            "verified_facilities": verified_facilities,
            "pending_verification": pending_verification,
            "total_faqs": FAQ.query.filter_by(is_active=True).count(),
            "missing_person_cases": MissingPersonCase.query.count(),
        },
        "category_breakdown": [{"category": k, "count": v} for k, v in cat_counts.items()],
        "supported_languages": list(Config.SUPPORTED_LANGUAGES.keys()),
        "charts": {
            "language_distribution": [{"language": k, "count": v} for k, v in lang_counts.items()],
            "voice_vs_text": [
                {"type": "Voice", "count": voice_queries},
                {"type": "Text", "count": text_queries},
            ],
            "daily_volume": [{"date": k, "count": v} for k, v in sorted(daily_counts.items())],
            "top_intents": [{"category": k, "count": v} for k, v in intent_counts.most_common(6)],
        },
    })


@admin_bp.get("/unanswered")
@require_auth(roles=["admin", "operator"])
def get_unanswered_queries():
    rows = UnansweredQuestion.query.order_by(UnansweredQuestion.created_at.desc()).limit(50).all()
    return jsonify({"unanswered": [r.to_dict() for r in rows]})


@admin_bp.patch("/unanswered/<uq_id>")
@require_auth(roles=["admin", "operator"])
def update_unanswered_status(uq_id):
    row = db.session.get(UnansweredQuestion, uq_id)
    if not row:
        return jsonify({"error": "Record not found"}), 404
    data = request.get_json(silent=True) or {}
    if data.get("status") in ("Open", "Resolved", "Ignored"):
        row.status = data["status"]
    db.session.commit()
    return jsonify({"unanswered": row.to_dict()})


@admin_bp.get("/facilities/all")
@require_auth(roles=["admin", "operator"])
def list_all_facilities_admin():
    items = []
    for model, table in FACILITY_TABLES:
        for row in model.query.all():
            d = row.to_dict()
            d["record_table"] = table
            items.append(d)
    return jsonify({"facilities": items})


@admin_bp.post("/ghats")
@require_auth(roles=["admin"])
def create_ghat():
    data = request.get_json(silent=True) or {}
    ok, err = validate_required_fields(data, ["name", "description", "address", "timings", "latitude", "longitude"])
    if not ok:
        return jsonify({"error": err}), 400
    status = data.get("verification_status", "PENDING")
    g = Ghat(
        name=data["name"],
        description=data["description"],
        district=data.get("district", "East Godavari"),
        town_or_village=data.get("town_or_village", "Rajamahendravaram"),
        address=data["address"],
        timings=data["timings"],
        aarti_timings=data.get("aarti_timings"),
        accessibility_notes=data.get("accessibility_notes"),
        services_available=data.get("services_available"),
        latitude=float(data["latitude"]),
        longitude=float(data["longitude"]),
        source=data.get("source", "Admin Portal"),
        source_url=data.get("source_url"),
        applicable_year=data.get("applicable_year", "2027"),
        data_horizon=data.get("data_horizon", "2027_confirmed" if status == "VERIFIED" else "historical"),
        public_label=data.get("public_label", "Officially verified information" if status == "VERIFIED" else "Awaiting official confirmation"),
        verification_status=status,
    )
    db.session.add(g)
    db.session.flush()
    db.session.add(VerificationLog(
        record_table="ghats",
        record_id=g.id,
        previous_status=None,
        new_status=status,
        verified_by=g_user_label(),
        source_url=g.source_url,
        notes="Created via Admin Portal",
    ))
    db.session.commit()
    return jsonify({"ghat": g.to_dict()}), 201


def g_user_label():
    return getattr(g, "current_user", None).email if getattr(g, "current_user", None) else "system"


@admin_bp.patch("/ghats/<ghat_id>")
@require_auth(roles=["admin"])
def update_ghat(ghat_id):
    rec = db.session.get(Ghat, ghat_id)
    if not rec:
        return jsonify({"error": "Ghat not found"}), 404
    data = request.get_json(silent=True) or {}
    prev_status = rec.verification_status
    for field in (
        "name", "description", "address", "timings", "aarti_timings", "accessibility_notes",
        "services_available", "source", "source_url", "verification_status", "public_label",
        "operational_status", "applicable_year", "data_horizon", "is_active"
    ):
        if field in data:
            setattr(rec, field, data[field])
    if data.get("verification_status") == "VERIFIED":
        rec.last_verified_at = datetime.now(timezone.utc)
        if "public_label" not in data:
            rec.public_label = "Officially verified information"
    if "verification_status" in data and data["verification_status"] != prev_status:
        db.session.add(VerificationLog(
            record_table="ghats",
            record_id=rec.id,
            previous_status=prev_status,
            new_status=rec.verification_status,
            verified_by=g_user_label(),
            source_url=rec.source_url,
        ))
    db.session.commit()
    return jsonify({"ghat": rec.to_dict()})


@admin_bp.delete("/ghats/<ghat_id>")
@require_auth(roles=["admin"])
def delete_ghat(ghat_id):
    rec = db.session.get(Ghat, ghat_id)
    if not rec:
        return jsonify({"error": "Ghat not found"}), 404
    db.session.delete(rec)
    db.session.commit()
    return jsonify({"deleted": True})


@admin_bp.post("/facilities")
@require_auth(roles=["admin"])
def create_public_facility():
    data = request.get_json(silent=True) or {}
    ok, err = validate_required_fields(
        data, ["name", "description", "address", "facility_category", "latitude", "longitude"]
    )
    if not ok:
        return jsonify({"error": err}), 400

    cat = data["facility_category"]
    source = data.get("source", "Admin Portal")
    source_url = data.get("source_url")
    # Segment 9: New records default to PENDING unless explicitly verified by admin
    status = data.get("verification_status", "PENDING")
    if status not in ("VERIFIED", "PENDING", "EXPIRED / NEEDS REVERIFICATION"):
        status = "PENDING"
    public_label = data.get(
        "public_label",
        "Officially verified information" if status == "VERIFIED" else "Awaiting official confirmation",
    )

    common = dict(
        name=data["name"],
        description=data["description"],
        district=data.get("district", "East Godavari"),
        town_or_village=data.get("town_or_village", "Rajamahendravaram"),
        address=data["address"],
        operating_hours=data.get("operating_hours", "24x7"),
        phone=data.get("phone"),
        services_available=data.get("services_available"),
        latitude=float(data["latitude"]),
        longitude=float(data["longitude"]),
        source=source,
        source_url=source_url,
        applicable_year=data.get("applicable_year", "2027" if status == "VERIFIED" else "Pending"),
        data_horizon=data.get("data_horizon", "current" if status == "VERIFIED" else "historical"),
        public_label=public_label,
        verification_status=status,
    )

    if cat in ("hospital", "medical"):
        rec = Hospital(**common, facility_type=data.get("facility_type", "Government Hospital"))
        tbl = "hospitals"
    elif cat == "medical_camp":
        rec = TemporaryMedicalCamp(**common)
        tbl = "temporary_medical_camps"
    elif cat == "toilet":
        rec = PublicToilet(**common)
        tbl = "public_toilets"
    elif cat == "drinking_water":
        rec = DrinkingWaterPoint(**common)
        tbl = "drinking_water_points"
    elif cat == "police":
        rec = PoliceHelpdesk(**common)
        tbl = "police_helpdesks"
    elif cat == "parking":
        rec = ParkingFacility(**common)
        tbl = "parking_facilities"
    elif cat in ("bus_stop", "railway_station", "shuttle", "transport"):
        rec = TransportRoute(**common, route_type=cat)
        tbl = "transport_routes"
    else:
        rec = PublicFacility(**common, facility_category=cat)
        tbl = "public_facilities"

    db.session.add(rec)
    db.session.flush()
    db.session.add(VerificationLog(
        record_table=tbl,
        record_id=rec.id,
        previous_status=None,
        new_status=status,
        verified_by=g_user_label(),
        source_url=source_url,
        notes="Created via Admin Portal",
    ))
    db.session.commit()
    return jsonify({"facility": rec.to_dict()}), 201


@admin_bp.patch("/facilities/<fac_id>")
@require_auth(roles=["admin"])
def update_any_facility(fac_id):
    rec, tbl = _find_facility_by_id(fac_id)
    if not rec:
        return jsonify({"error": "Facility not found"}), 404

    data = request.get_json(silent=True) or {}
    prev_status = rec.verification_status
    for field in (
        "name", "description", "address", "operating_hours", "timings", "phone",
        "services_available", "source", "source_url", "verification_status",
        "public_label", "applicable_year", "data_horizon", "is_active", "latitude", "longitude",
    ):
        if field in data and hasattr(rec, field):
            setattr(rec, field, data[field])

    if data.get("verification_status") == "VERIFIED":
        rec.last_verified_at = datetime.now(timezone.utc)
        if "public_label" not in data:
            rec.public_label = "Officially verified information"

    if "verification_status" in data and data["verification_status"] != prev_status:
        db.session.add(VerificationLog(
            record_table=tbl,
            record_id=rec.id,
            previous_status=prev_status,
            new_status=rec.verification_status,
            verified_by=g_user_label(),
            source_url=getattr(rec, "source_url", None),
        ))

    db.session.commit()
    return jsonify({"facility": rec.to_dict()})


@admin_bp.delete("/facilities/<fac_id>")
@require_auth(roles=["admin"])
def delete_any_facility(fac_id):
    rec, tbl = _find_facility_by_id(fac_id)
    if not rec:
        return jsonify({"error": "Facility not found"}), 404
    db.session.add(VerificationLog(
        record_table=tbl,
        record_id=rec.id,
        previous_status=rec.verification_status,
        new_status="DELETED",
        verified_by=g_user_label(),
        notes=f"Deleted facility {rec.name}",
    ))
    db.session.delete(rec)
    db.session.commit()
    return jsonify({"deleted": True})


@admin_bp.post("/emergency-contacts")
@require_auth(roles=["admin"])
def create_emergency_contact():
    data = request.get_json(silent=True) or {}
    ok, err = validate_required_fields(data, ["name", "description", "phone_number", "service_type"])
    if not ok:
        return jsonify({"error": err}), 400
    status = data.get("verification_status", "PENDING")
    c = EmergencyContact(
        name=data["name"],
        description=data["description"],
        address=data.get("address"),
        phone_number=data["phone_number"],
        service_type=data["service_type"],
        source=data.get("source", "Admin Portal"),
        source_url=data.get("source_url"),
        verification_status=status,
        public_label="Officially verified information" if status == "VERIFIED" else "Awaiting official confirmation",
    )
    db.session.add(c)
    db.session.commit()
    return jsonify({"contact": c.to_dict()}), 201


@admin_bp.patch("/emergency-contacts/<contact_id>")
@require_auth(roles=["admin"])
def update_emergency_contact(contact_id):
    c = db.session.get(EmergencyContact, contact_id)
    if not c:
        return jsonify({"error": "Emergency contact not found"}), 404
    data = request.get_json(silent=True) or {}
    for field in ("name", "description", "address", "phone_number", "service_type", "source", "source_url", "verification_status", "is_active"):
        if field in data:
            setattr(c, field, data[field])
    if data.get("verification_status") == "VERIFIED":
        c.last_verified_at = datetime.now(timezone.utc)
        c.public_label = "Officially verified information"
    db.session.commit()
    return jsonify({"contact": c.to_dict()})


@admin_bp.delete("/emergency-contacts/<contact_id>")
@require_auth(roles=["admin"])
def delete_emergency_contact(contact_id):
    c = db.session.get(EmergencyContact, contact_id)
    if not c:
        return jsonify({"error": "Emergency contact not found"}), 404
    db.session.delete(c)
    db.session.commit()
    return jsonify({"deleted": True})


@admin_bp.post("/faqs")
@require_auth(roles=["admin"])
def create_faq():
    data = request.get_json(silent=True) or {}
    ok, err = validate_required_fields(data, ["question", "answer", "category", "language"])
    if not ok:
        return jsonify({"error": err}), 400
    status = data.get("verification_status", "VERIFIED")
    faq = FAQ(
        question=data["question"],
        answer=data["answer"],
        category=data["category"],
        language=data["language"],
        source=data.get("source", "Admin Portal"),
        source_url=data.get("source_url"),
        verification_status=status,
        public_label="Officially verified information" if status == "VERIFIED" else "Awaiting official confirmation",
    )
    db.session.add(faq)
    db.session.commit()
    return jsonify({"faq": faq.to_dict()}), 201


@admin_bp.patch("/faqs/<faq_id>")
@require_auth(roles=["admin"])
def update_faq(faq_id):
    faq = db.session.get(FAQ, faq_id)
    if not faq:
        return jsonify({"error": "FAQ not found"}), 404
    data = request.get_json(silent=True) or {}
    for field in ("question", "answer", "category", "language", "source", "source_url", "verification_status", "is_active"):
        if field in data:
            setattr(faq, field, data[field])
    if data.get("verification_status") == "VERIFIED":
        faq.last_verified_at = datetime.now(timezone.utc)
        faq.public_label = "Officially verified information"
    db.session.commit()
    return jsonify({"faq": faq.to_dict()})


@admin_bp.delete("/faqs/<faq_id>")
@require_auth(roles=["admin"])
def delete_faq(faq_id):
    faq = db.session.get(FAQ, faq_id)
    if not faq:
        return jsonify({"error": "FAQ not found"}), 404
    db.session.delete(faq)
    db.session.commit()
    return jsonify({"deleted": True})


@admin_bp.get("/missing-persons")
@require_auth(roles=["admin", "operator"])
def list_missing_persons_restricted():
    cases = MissingPersonCase.query.order_by(MissingPersonCase.created_at.desc()).all()
    for c in cases:
        db.session.add(CaseAccessAuditLog(
            user_id=g.current_user.id,
            user_email=g.current_user.email,
            user_role=g.current_user.role,
            case_type="missing_person",
            case_id=c.id,
            action="list_view_pii",
            ip_address=request.remote_addr,
        ))
    db.session.commit()
    return jsonify({"cases": [c.to_dict(include_pii=True) for c in cases]})


@admin_bp.get("/verification-logs")
@require_auth(roles=["admin", "operator"])
def list_verification_logs():
    logs = VerificationLog.query.order_by(VerificationLog.created_at.desc()).limit(50).all()
    return jsonify({"logs": [l.to_dict() for l in logs]})


@admin_bp.get("/case-audit-logs")
@require_auth(roles=["admin"])
def list_case_audit_logs():
    logs = CaseAccessAuditLog.query.order_by(CaseAccessAuditLog.created_at.desc()).limit(50).all()
    return jsonify({"logs": [l.to_dict() for l in logs]})
