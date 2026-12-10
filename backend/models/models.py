import json
import uuid
from datetime import datetime, timezone
from werkzeug.security import generate_password_hash, check_password_hash
from database.db import db


def utcnow():
    return datetime.now(timezone.utc)


def gen_uuid():
    return str(uuid.uuid4())


def _base_facility_dict(obj, category: str) -> dict:
    return {
        "id": obj.id,
        "category": category,
        "name": obj.name,
        "description": obj.description,
        "district": getattr(obj, "district", "East Godavari"),
        "town_or_village": getattr(obj, "town_or_village", "Rajamahendravaram"),
        "address": obj.address,
        "latitude": obj.latitude,
        "longitude": obj.longitude,
        "operating_hours": getattr(obj, "operating_hours", None) or getattr(obj, "timings", None),
        "services_available": getattr(obj, "services_available", None),
        "phone": getattr(obj, "phone", None),
        "source": obj.source,
        "source_url": getattr(obj, "source_url", None),
        "applicable_year": getattr(obj, "applicable_year", "2015"),
        "data_horizon": getattr(obj, "data_horizon", "historical"),
        "verification_status": obj.verification_status,
        "public_label": getattr(obj, "public_label", "Information from previous Pushkaralu"),
        "is_active": obj.is_active,
        "last_verified_at": obj.last_verified_at.isoformat() if obj.last_verified_at else None,
        "last_updated": obj.last_updated.isoformat() if obj.last_updated else None,
    }


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(32), nullable=False, default="pilgrim")  # admin, operator, pilgrim
    preferred_language = db.Column(db.String(10), nullable=False, default="en")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def set_password(self, password: str):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {
            "id": self.id,
            "email": self.email,
            "name": self.name,
            "role": self.role,
            "preferred_language": self.preferred_language,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class SupportedLanguage(db.Model):
    __tablename__ = "supported_languages"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    code = db.Column(db.String(10), unique=True, nullable=False, index=True)
    name = db.Column(db.String(64), nullable=False)
    native_name = db.Column(db.String(64), nullable=False)
    speech_locale = db.Column(db.String(16), nullable=False)
    asr_tested = db.Column(db.Boolean, default=False, nullable=False)
    nlu_tested = db.Column(db.Boolean, default=False, nullable=False)
    tts_supported = db.Column(db.Boolean, default=True, nullable=False)
    is_primary = db.Column(db.Boolean, default=False, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    notes = db.Column(db.String(300), nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "code": self.code,
            "name": self.name,
            "native_name": self.native_name,
            "speech_locale": self.speech_locale,
            "asr_tested": self.asr_tested,
            "nlu_tested": self.nlu_tested,
            "tts_supported": self.tts_supported,
            "is_primary": self.is_primary,
            "is_active": self.is_active,
            "notes": self.notes,
        }


class DataSource(db.Model):
    __tablename__ = "data_sources"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    authority = db.Column(db.String(200), nullable=True)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="2015")
    data_horizon = db.Column(db.String(32), nullable=False, default="historical")  # historical, current, 2027_confirmed
    verification_status = db.Column(db.String(40), nullable=False, default="PENDING")
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "authority": self.authority,
            "source_url": self.source_url,
            "applicable_year": self.applicable_year,
            "data_horizon": self.data_horizon,
            "verification_status": self.verification_status,
            "last_verified_at": self.last_verified_at.isoformat() if self.last_verified_at else None,
            "last_updated": self.last_updated.isoformat() if self.last_updated else None,
        }


class Conversation(db.Model):
    __tablename__ = "conversations"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    title = db.Column(db.String(200), nullable=False, default="New Pilgrim Chat")
    language = db.Column(db.String(10), nullable=False, default="en")
    channel = db.Column(db.String(32), nullable=False, default="web")
    external_user_id = db.Column(db.String(120), nullable=True, index=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    messages = db.relationship("Message", backref="conversation", lazy=True, cascade="all, delete-orphan")

    def to_dict(self, include_messages=False):
        data = {
            "id": self.id,
            "title": self.title,
            "language": self.language,
            "channel": self.channel,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_messages:
            data["messages"] = [m.to_dict() for m in sorted(self.messages, key=lambda x: x.created_at)]
        return data


class Message(db.Model):
    __tablename__ = "messages"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    conversation_id = db.Column(db.String(36), db.ForeignKey("conversations.id"), nullable=False, index=True)
    role = db.Column(db.String(20), nullable=False)
    content = db.Column(db.Text, nullable=False)
    language = db.Column(db.String(10), nullable=False, default="en")
    language_confidence = db.Column(db.Float, nullable=True)
    message_type = db.Column(db.String(20), nullable=False, default="text")
    intent = db.Column(db.String(64), nullable=True)
    entities_json = db.Column(db.Text, nullable=True)
    confidence = db.Column(db.Float, nullable=True)
    sources_json = db.Column(db.Text, nullable=True)
    is_unanswered = db.Column(db.Boolean, default=False, nullable=False)
    audio_id = db.Column(db.String(36), db.ForeignKey("audio_metadata.id"), nullable=True)
    external_message_id = db.Column(db.String(128), nullable=True, unique=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    audio = db.relationship("AudioMetadata", foreign_keys=[audio_id], lazy=True)

    def to_dict(self):
        sources, entities = [], {}
        if self.sources_json:
            try:
                sources = json.loads(self.sources_json)
            except Exception:
                sources = []
        if self.entities_json:
            try:
                entities = json.loads(self.entities_json)
            except Exception:
                entities = {}
        return {
            "id": self.id,
            "conversation_id": self.conversation_id,
            "role": self.role,
            "content": self.content,
            "language": self.language,
            "language_confidence": self.language_confidence,
            "message_type": self.message_type,
            "intent": self.intent,
            "entities": entities,
            "confidence": self.confidence,
            "sources": sources,
            "is_unanswered": self.is_unanswered,
            "audio": self.audio.to_dict() if self.audio else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class AudioMetadata(db.Model):
    __tablename__ = "audio_metadata"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    direction = db.Column(db.String(16), nullable=False)
    filename = db.Column(db.String(255), nullable=False)
    mime_type = db.Column(db.String(64), nullable=False, default="audio/mpeg")
    language = db.Column(db.String(10), nullable=False, default="en")
    duration_seconds = db.Column(db.Float, nullable=True)
    size_bytes = db.Column(db.Integer, nullable=True)
    transcript = db.Column(db.Text, nullable=True)
    provider = db.Column(db.String(32), nullable=False, default="unknown")
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "direction": self.direction,
            "filename": self.filename,
            "mime_type": self.mime_type,
            "language": self.language,
            "duration_seconds": self.duration_seconds,
            "size_bytes": self.size_bytes,
            "transcript": self.transcript,
            "provider": self.provider,
            "url": f"/api/voice/audio/{self.id}",
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Ghat(db.Model):
    __tablename__ = "ghats"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    district = db.Column(db.String(100), nullable=False, default="East Godavari")
    town_or_village = db.Column(db.String(100), nullable=False, default="Rajamahendravaram")
    address = db.Column(db.String(300), nullable=False)
    timings = db.Column(db.String(200), nullable=False)
    aarti_timings = db.Column(db.String(200), nullable=True)
    accessibility_notes = db.Column(db.String(300), nullable=True)
    services_available = db.Column(db.String(300), nullable=True)
    phone = db.Column(db.String(64), nullable=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="2015")
    data_horizon = db.Column(db.String(32), nullable=False, default="historical")
    public_label = db.Column(db.String(120), nullable=False, default="Information from previous Pushkaralu")
    verification_status = db.Column(db.String(40), nullable=False, default="PENDING")
    operational_status = db.Column(db.String(64), nullable=False, default="Awaiting 2027 operational confirmation")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        d = _base_facility_dict(self, "ghat")
        d.update({
            "city": self.town_or_village,
            "timings": self.timings,
            "aarti_timings": self.aarti_timings,
            "accessibility_notes": self.accessibility_notes,
            "operational_status": self.operational_status,
        })
        return d


class Hospital(db.Model):
    __tablename__ = "hospitals"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    district = db.Column(db.String(100), nullable=False, default="East Godavari")
    town_or_village = db.Column(db.String(100), nullable=False, default="Rajamahendravaram")
    address = db.Column(db.String(300), nullable=False)
    facility_type = db.Column(db.String(64), nullable=False, default="Government Hospital")
    phone = db.Column(db.String(64), nullable=True)
    operating_hours = db.Column(db.String(120), nullable=False, default="24x7")
    services_available = db.Column(db.String(300), nullable=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="Permanent")
    data_horizon = db.Column(db.String(32), nullable=False, default="current")
    public_label = db.Column(db.String(120), nullable=False, default="Existing government facility")
    verification_status = db.Column(db.String(40), nullable=False, default="VERIFIED")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        d = _base_facility_dict(self, "hospital")
        d["facility_type"] = self.facility_type
        d["is_temporary_camp"] = False
        return d


class TemporaryMedicalCamp(db.Model):
    __tablename__ = "temporary_medical_camps"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    district = db.Column(db.String(100), nullable=False, default="East Godavari")
    town_or_village = db.Column(db.String(100), nullable=False, default="Rajamahendravaram")
    address = db.Column(db.String(300), nullable=False)
    phone = db.Column(db.String(64), nullable=True)
    operating_hours = db.Column(db.String(120), nullable=False, default="Awaiting 2027 announcement")
    services_available = db.Column(db.String(300), nullable=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="2015")
    data_horizon = db.Column(db.String(32), nullable=False, default="historical")
    public_label = db.Column(db.String(120), nullable=False, default="2027 details not yet announced")
    verification_status = db.Column(db.String(40), nullable=False, default="PENDING")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        d = _base_facility_dict(self, "medical_camp")
        d["facility_type"] = "Temporary Festival Medical Camp"
        d["is_temporary_camp"] = True
        return d


class PublicToilet(db.Model):
    __tablename__ = "public_toilets"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    district = db.Column(db.String(100), nullable=False, default="East Godavari")
    town_or_village = db.Column(db.String(100), nullable=False, default="Rajamahendravaram")
    address = db.Column(db.String(300), nullable=False)
    operating_hours = db.Column(db.String(120), nullable=False, default="24x7 (Historical Reference)")
    services_available = db.Column(db.String(300), nullable=True)
    phone = db.Column(db.String(64), nullable=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="2015")
    data_horizon = db.Column(db.String(32), nullable=False, default="historical")
    public_label = db.Column(db.String(120), nullable=False, default="Information from previous Pushkaralu")
    verification_status = db.Column(db.String(40), nullable=False, default="PENDING")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return _base_facility_dict(self, "toilet")


class DrinkingWaterPoint(db.Model):
    __tablename__ = "drinking_water_points"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    district = db.Column(db.String(100), nullable=False, default="East Godavari")
    town_or_village = db.Column(db.String(100), nullable=False, default="Rajamahendravaram")
    address = db.Column(db.String(300), nullable=False)
    operating_hours = db.Column(db.String(120), nullable=False, default="Awaiting 2027 confirmation")
    services_available = db.Column(db.String(300), nullable=True)
    phone = db.Column(db.String(64), nullable=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="2015")
    data_horizon = db.Column(db.String(32), nullable=False, default="historical")
    public_label = db.Column(db.String(120), nullable=False, default="Information from previous Pushkaralu")
    verification_status = db.Column(db.String(40), nullable=False, default="PENDING")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return _base_facility_dict(self, "drinking_water")


class PoliceHelpdesk(db.Model):
    __tablename__ = "police_helpdesks"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    district = db.Column(db.String(100), nullable=False, default="East Godavari")
    town_or_village = db.Column(db.String(100), nullable=False, default="Rajamahendravaram")
    address = db.Column(db.String(300), nullable=False)
    phone = db.Column(db.String(64), nullable=True)
    operating_hours = db.Column(db.String(120), nullable=False, default="24x7")
    services_available = db.Column(db.String(300), nullable=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="Permanent")
    data_horizon = db.Column(db.String(32), nullable=False, default="current")
    public_label = db.Column(db.String(120), nullable=False, default="Existing government facility")
    verification_status = db.Column(db.String(40), nullable=False, default="VERIFIED")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return _base_facility_dict(self, "police")


class ParkingFacility(db.Model):
    __tablename__ = "parking_facilities"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    district = db.Column(db.String(100), nullable=False, default="East Godavari")
    town_or_village = db.Column(db.String(100), nullable=False, default="Rajamahendravaram")
    address = db.Column(db.String(300), nullable=False)
    operating_hours = db.Column(db.String(120), nullable=False, default="Awaiting 2027 announcement")
    services_available = db.Column(db.String(300), nullable=True)
    phone = db.Column(db.String(64), nullable=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="2015")
    data_horizon = db.Column(db.String(32), nullable=False, default="historical")
    public_label = db.Column(db.String(120), nullable=False, default="Information from previous Pushkaralu")
    verification_status = db.Column(db.String(40), nullable=False, default="PENDING")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return _base_facility_dict(self, "parking")


class TransportRoute(db.Model):
    __tablename__ = "transport_routes"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    route_type = db.Column(db.String(64), nullable=False, default="bus_stop")  # bus_stop, railway_station, shuttle
    district = db.Column(db.String(100), nullable=False, default="East Godavari")
    town_or_village = db.Column(db.String(100), nullable=False, default="Rajamahendravaram")
    address = db.Column(db.String(300), nullable=False)
    operating_hours = db.Column(db.String(120), nullable=False, default="24x7")
    services_available = db.Column(db.String(300), nullable=True)
    phone = db.Column(db.String(64), nullable=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="Permanent")
    data_horizon = db.Column(db.String(32), nullable=False, default="current")
    public_label = db.Column(db.String(120), nullable=False, default="Existing government facility")
    verification_status = db.Column(db.String(40), nullable=False, default="VERIFIED")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return _base_facility_dict(self, self.route_type or "bus_stop")


class PublicFacility(db.Model):
    __tablename__ = "public_facilities"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    district = db.Column(db.String(100), nullable=False, default="East Godavari")
    town_or_village = db.Column(db.String(100), nullable=False, default="Rajamahendravaram")
    address = db.Column(db.String(300), nullable=False)
    facility_category = db.Column(db.String(64), nullable=False)  # food, accommodation, changing_room, rest_area, lost_and_found
    operating_hours = db.Column(db.String(120), nullable=False, default="Awaiting 2027 confirmation")
    phone = db.Column(db.String(64), nullable=True)
    services_available = db.Column(db.String(300), nullable=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="2015")
    data_horizon = db.Column(db.String(32), nullable=False, default="historical")
    public_label = db.Column(db.String(120), nullable=False, default="Information from previous Pushkaralu")
    verification_status = db.Column(db.String(40), nullable=False, default="PENDING")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        d = _base_facility_dict(self, self.facility_category)
        d["facility_category"] = self.facility_category
        return d


class EmergencyContact(db.Model):
    __tablename__ = "emergency_contacts"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    address = db.Column(db.String(300), nullable=True)
    phone_number = db.Column(db.String(64), nullable=False)
    service_type = db.Column(db.String(64), nullable=False)
    latitude = db.Column(db.Float, nullable=True)
    longitude = db.Column(db.Float, nullable=True)
    source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="Permanent")
    data_horizon = db.Column(db.String(32), nullable=False, default="current")
    public_label = db.Column(db.String(120), nullable=False, default="Officially verified information")
    verification_status = db.Column(db.String(40), nullable=False, default="VERIFIED")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "address": self.address,
            "phone_number": self.phone_number,
            "service_type": self.service_type,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "source": self.source,
            "source_url": self.source_url,
            "applicable_year": self.applicable_year,
            "data_horizon": self.data_horizon,
            "public_label": self.public_label,
            "verification_status": self.verification_status,
            "is_active": self.is_active,
            "last_verified_at": self.last_verified_at.isoformat() if self.last_verified_at else None,
            "last_updated": self.last_updated.isoformat() if self.last_updated else None,
        }


class HelpdeskTicket(db.Model):
    __tablename__ = "helpdesk_requests"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    ticket_code = db.Column(db.String(24), unique=True, nullable=False, index=True)
    query = db.Column(db.Text, nullable=False)
    language = db.Column(db.String(10), nullable=False, default="en")
    category = db.Column(db.String(64), nullable=False, default="general")
    priority = db.Column(db.String(20), nullable=False, default="normal")
    status = db.Column(db.String(24), nullable=False, default="Pending")
    conversation_id = db.Column(db.String(36), db.ForeignKey("conversations.id"), nullable=True)
    operator_response = db.Column(db.Text, nullable=True)
    internal_notes = db.Column(db.Text, nullable=True)
    assigned_to = db.Column(db.String(120), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self, include_internal=False):
        d = {
            "id": self.id,
            "ticket_code": self.ticket_code,
            "query": self.query,
            "language": self.language,
            "category": self.category,
            "priority": self.priority,
            "status": self.status,
            "conversation_id": self.conversation_id,
            "operator_response": self.operator_response,
            "assigned_to": self.assigned_to,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_internal:
            d["internal_notes"] = self.internal_notes
        return d


class LostAndFoundReport(db.Model):
    __tablename__ = "lost_and_found_records"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    ticket_id = db.Column(db.String(36), db.ForeignKey("helpdesk_requests.id"), nullable=True)
    report_type = db.Column(db.String(32), nullable=False)  # lost_item, found_item
    item_category = db.Column(db.String(64), nullable=False, default="belongings")
    subject_description = db.Column(db.Text, nullable=False)
    last_seen_location = db.Column(db.String(255), nullable=False)
    reporter_name = db.Column(db.String(120), nullable=False)
    reporter_phone_enc = db.Column(db.String(255), nullable=False)
    contact_preference = db.Column(db.String(64), nullable=False, default="helpdesk_only")
    language = db.Column(db.String(10), nullable=False, default="en")
    status = db.Column(db.String(24), nullable=False, default="Pending")
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self, include_pii=False):
        from utilities.security import reveal_sensitive_text

        data = {
            "id": self.id,
            "ticket_id": self.ticket_id,
            "report_type": self.report_type,
            "item_category": self.item_category,
            "subject_description": self.subject_description,
            "last_seen_location": self.last_seen_location,
            "contact_preference": self.contact_preference,
            "language": self.language,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_pii:
            data["reporter_name"] = self.reporter_name
            data["reporter_phone"] = reveal_sensitive_text(self.reporter_phone_enc)
        return data


class MissingPersonCase(db.Model):
    __tablename__ = "missing_person_cases"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    case_code = db.Column(db.String(24), unique=True, nullable=False, index=True)
    ticket_id = db.Column(db.String(36), db.ForeignKey("helpdesk_requests.id"), nullable=True)
    is_child = db.Column(db.Boolean, default=True, nullable=False)
    person_name_enc = db.Column(db.String(255), nullable=False)
    age_group = db.Column(db.String(64), nullable=True)
    identifying_details_enc = db.Column(db.Text, nullable=False)
    last_seen_location_enc = db.Column(db.String(300), nullable=False)
    reporter_name_enc = db.Column(db.String(255), nullable=False)
    reporter_phone_enc = db.Column(db.String(255), nullable=False)
    language = db.Column(db.String(10), nullable=False, default="en")
    status = db.Column(db.String(32), nullable=False, default="Open - Police Escalation Recommended")
    public_notice_authorized = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self, include_pii=False):
        from utilities.security import reveal_sensitive_text

        data = {
            "id": self.id,
            "case_code": self.case_code,
            "is_child": self.is_child,
            "age_group": self.age_group,
            "status": self.status,
            "public_notice_authorized": self.public_notice_authorized,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_pii:
            data["person_name"] = reveal_sensitive_text(self.person_name_enc)
            data["identifying_details"] = reveal_sensitive_text(self.identifying_details_enc)
            data["last_seen_location"] = reveal_sensitive_text(self.last_seen_location_enc)
            data["reporter_name"] = reveal_sensitive_text(self.reporter_name_enc)
            data["reporter_phone"] = reveal_sensitive_text(self.reporter_phone_enc)
        return data


class KnowledgeRecord(db.Model):
    __tablename__ = "knowledge_records"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    address = db.Column(db.String(300), nullable=True)
    topic = db.Column(db.String(64), nullable=False, default="general")
    keywords = db.Column(db.String(500), nullable=True)
    latitude = db.Column(db.Float, nullable=True)
    longitude = db.Column(db.Float, nullable=True)
    source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="2015")
    data_horizon = db.Column(db.String(32), nullable=False, default="historical")
    public_label = db.Column(db.String(120), nullable=False, default="Information from previous Pushkaralu")
    verification_status = db.Column(db.String(40), nullable=False, default="VERIFIED")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "address": self.address,
            "topic": self.topic,
            "keywords": self.keywords,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "source": self.source,
            "source_url": self.source_url,
            "applicable_year": self.applicable_year,
            "data_horizon": self.data_horizon,
            "public_label": self.public_label,
            "verification_status": self.verification_status,
            "is_active": self.is_active,
            "last_verified_at": self.last_verified_at.isoformat() if self.last_verified_at else None,
            "last_updated": self.last_updated.isoformat() if self.last_updated else None,
        }


class FAQ(db.Model):
    __tablename__ = "faqs"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    question = db.Column(db.String(400), nullable=False)
    answer = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(64), nullable=False, default="general")
    language = db.Column(db.String(10), nullable=False, default="en")
    source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    applicable_year = db.Column(db.String(32), nullable=False, default="Permanent")
    data_horizon = db.Column(db.String(32), nullable=False, default="current")
    public_label = db.Column(db.String(120), nullable=False, default="Officially verified information")
    verification_status = db.Column(db.String(40), nullable=False, default="VERIFIED")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_verified_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    translations = db.relationship("FAQTranslation", backref="faq", lazy=True, cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "question": self.question,
            "answer": self.answer,
            "category": self.category,
            "language": self.language,
            "source": self.source,
            "source_url": self.source_url,
            "applicable_year": self.applicable_year,
            "data_horizon": self.data_horizon,
            "public_label": self.public_label,
            "verification_status": self.verification_status,
            "is_active": self.is_active,
            "translations": [t.to_dict() for t in self.translations],
            "last_verified_at": self.last_verified_at.isoformat() if self.last_verified_at else None,
            "last_updated": self.last_updated.isoformat() if self.last_updated else None,
        }


class FAQTranslation(db.Model):
    __tablename__ = "faq_translations"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    faq_id = db.Column(db.String(36), db.ForeignKey("faqs.id"), nullable=False, index=True)
    language = db.Column(db.String(10), nullable=False)
    question = db.Column(db.String(400), nullable=False)
    answer = db.Column(db.Text, nullable=False)
    verified = db.Column(db.Boolean, default=True, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "faq_id": self.faq_id,
            "language": self.language,
            "question": self.question,
            "answer": self.answer,
            "verified": self.verified,
        }


class VerificationLog(db.Model):
    __tablename__ = "verification_logs"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    record_table = db.Column(db.String(64), nullable=False)
    record_id = db.Column(db.String(36), nullable=False, index=True)
    previous_status = db.Column(db.String(40), nullable=True)
    new_status = db.Column(db.String(40), nullable=False)
    verified_by = db.Column(db.String(120), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "record_table": self.record_table,
            "record_id": self.record_id,
            "previous_status": self.previous_status,
            "new_status": self.new_status,
            "verified_by": self.verified_by,
            "source_url": self.source_url,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class CaseAccessAuditLog(db.Model):
    __tablename__ = "case_access_audit_logs"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    user_id = db.Column(db.String(36), nullable=False)
    user_email = db.Column(db.String(255), nullable=False)
    user_role = db.Column(db.String(32), nullable=False)
    case_type = db.Column(db.String(32), nullable=False)  # missing_person, lost_and_found
    case_id = db.Column(db.String(36), nullable=False)
    action = db.Column(db.String(64), nullable=False)  # view_pii, update_status, list
    ip_address = db.Column(db.String(64), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "user_email": self.user_email,
            "user_role": self.user_role,
            "case_type": self.case_type,
            "case_id": self.case_id,
            "action": self.action,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class UnansweredQuestion(db.Model):
    __tablename__ = "unanswered_questions"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    question = db.Column(db.Text, nullable=False)
    language = db.Column(db.String(10), nullable=False, default="en")
    detected_intent = db.Column(db.String(64), nullable=True)
    confidence = db.Column(db.Float, nullable=True)
    status = db.Column(db.String(32), nullable=False, default="Open")  # Open, Resolved, Ignored
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "question": self.question,
            "language": self.language,
            "detected_intent": self.detected_intent,
            "confidence": self.confidence,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class MapRegion(db.Model):
    __tablename__ = "map_regions"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    slug = db.Column(db.String(64), unique=True, nullable=False)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    center_lat = db.Column(db.Float, nullable=False)
    center_lon = db.Column(db.Float, nullable=False)
    bbox_north = db.Column(db.Float, nullable=False)
    bbox_south = db.Column(db.Float, nullable=False)
    bbox_east = db.Column(db.Float, nullable=False)
    bbox_west = db.Column(db.Float, nullable=False)
    zoom_min = db.Column(db.Integer, nullable=False, default=13)
    zoom_max = db.Column(db.Integer, nullable=False, default=16)
    estimated_size_kb = db.Column(db.Integer, nullable=False, default=450)
    version = db.Column(db.String(32), nullable=False, default="2027.1")
    last_updated = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "slug": self.slug,
            "name": self.name,
            "description": self.description,
            "center_lat": self.center_lat,
            "center_lon": self.center_lon,
            "bbox": {
                "north": self.bbox_north,
                "south": self.bbox_south,
                "east": self.bbox_east,
                "west": self.bbox_west,
            },
            "zoom_min": self.zoom_min,
            "zoom_max": self.zoom_max,
            "estimated_size_kb": self.estimated_size_kb,
            "version": self.version,
            "last_updated": self.last_updated.isoformat() if self.last_updated else None,
        }
