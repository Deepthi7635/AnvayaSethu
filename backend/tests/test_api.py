import io
import os
import sys
import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import create_app
from configuration.config import Config


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_anvayasethu.db"
    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": f"sqlite:///{db_file.as_posix()}",
    })
    with app.test_client() as c:
        yield c


def test_root_and_health_and_languages(client):
    res = client.get("/")
    assert res.status_code == 200
    assert res.get_json()["message"] == "AnvayaSethu Backend is running"

    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.get_json()["status"] == "ok"

    langs = client.get("/api/languages")
    assert langs.status_code == 200
    codes = {l["code"] for l in langs.get_json()["languages"]}
    assert {"te", "hi", "en", "ta", "or"}.issubset(codes)


def test_no_demo_or_sample_labels_in_public_endpoints(client):
    for endpoint in ("/api/ghats", "/api/facilities", "/api/emergency-contacts", "/api/faqs", "/api/offline-bundle"):
        res = client.get(endpoint)
        assert res.status_code == 200
        body = res.get_data(as_text=True).lower()
        assert "sample data" not in body
        assert "demo data" not in body
        assert "dummy data" not in body
        assert "placeholder data" not in body


def test_auto_language_detection_multilingual(client):
    cases = [
        ("సమీప ఘాట్ ఎక్కడ ఉంది?", "te", "Ghat"),
        ("नजदीकी अस्पताल कहाँ है?", "hi", "Hospital"),
        ("Where can I find drinking water?", "en", "Water"),
        ("ନିକଟତମ ଘାଟ କେଉଁଠି ଅଛି?", "or", "Ghat"),
        ("அருகிலுள்ள மருத்துவமனை எங்கே உள்ளது?", "ta", "Hospital"),
        ("Where is the nearest washroom?", "en", "Washroom"),
    ]
    for msg, expected_lang, expected_substr in cases:
        res = client.post("/api/chat", json={"message": msg, "language": "auto"})
        assert res.status_code == 200
        data = res.get_json()
        assert data["detected_language"] == expected_lang
        assert data["assistant_message"]["language"] == expected_lang
        assert expected_substr.lower() in data["assistant_message"]["content"].lower()


def test_unknown_question_triggers_escalation(client):
    res = client.post("/api/chat", json={"message": "Where can I buy a silk saree?", "language": "auto"})
    assert res.status_code == 200
    data = res.get_json()
    assert data["assistant_message"]["is_unanswered"] is True
    assert data["escalate_recommended"] is True


def test_nearest_and_map_regions(client):
    res = client.get("/api/facilities/nearby?lat=17.0052&lon=81.7689&category=medical")
    assert res.status_code == 200
    items = res.get_json()["nearest"]
    assert len(items) > 0
    assert items[0]["distance_km"] is not None

    reg_res = client.get("/api/map-regions")
    assert reg_res.status_code == 200
    regions = reg_res.get_json()["regions"]
    assert len(regions) >= 3

    pkg_res = client.get(f"/api/map-regions/{regions[0]['slug']}/package")
    assert pkg_res.status_code == 200
    pkg = pkg_res.get_json()
    assert len(pkg["facilities"]) > 0
    assert pkg["geojson"]["type"] == "FeatureCollection"


def test_voice_auto_detect_and_tts(client):
    res_te = client.post(
        "/api/voice",
        data={
            "audio": (io.BytesIO(b"RIFF0000WAVEfmt "), "query_te.wav", "audio/wav"),
            "language": "auto",
            "transcript_hint": "త్రాగునీరు ఎక్కడ ఉంది?",
            "duration_seconds": "2.5",
        },
        content_type="multipart/form-data",
    )
    assert res_te.status_code == 200
    d_te = res_te.get_json()
    assert d_te["detected_language"] == "te"
    assert d_te["audio_generated"] is True
    audio_res = client.get(d_te["assistant_message"]["audio"]["url"])
    assert audio_res.status_code == 200
    assert len(audio_res.data) > 500


def test_missing_person_privacy_and_audit_log(client):
    res = client.post(
        "/api/emergency/lost-and-found",
        json={
            "report_type": "missing_child",
            "person_name": "Raju Test",
            "age_group": "6 years",
            "subject_description": "Wearing blue shirt near Pushkar Ghat",
            "last_seen_location": "Pushkar Ghat Gate 1",
            "reporter_name": "Parent Name",
            "reporter_phone": "+919876543210",
            "language": "en",
        },
    )
    assert res.status_code == 201
    body = res.get_json()
    assert "reporter_phone" not in body["case"]
    assert "person_name" not in body["case"]

    login = client.post(
        "/api/admin/login",
        json={"email": Config.ADMIN_EMAIL, "password": Config.ADMIN_PASSWORD},
    )
    token = login.get_json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    cases_res = client.get("/api/admin/missing-persons", headers=headers)
    assert cases_res.status_code == 200
    assert cases_res.get_json()["cases"][0]["reporter_phone"] == "+919876543210"

    audit_res = client.get("/api/admin/case-audit-logs", headers=headers)
    assert audit_res.status_code == 200
    assert len(audit_res.get_json()["logs"]) >= 1


def test_admin_auth_and_crud(client):
    login = client.post(
        "/api/admin/login",
        json={"email": Config.ADMIN_EMAIL, "password": Config.ADMIN_PASSWORD},
    )
    assert login.status_code == 200
    token = login.get_json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    analytics = client.get("/api/admin/analytics", headers=headers)
    assert analytics.status_code == 200
    assert analytics.get_json()["cards"]["total_facilities"] > 0

    faq_res = client.post(
        "/api/admin/faqs",
        headers=headers,
        json={"question": "Is wheelchair free?", "answer": "Awaiting 2027 confirmation.", "category": "ghat", "language": "en"},
    )
    assert faq_res.status_code == 201
    faq_id = faq_res.get_json()["faq"]["id"]

    del_res = client.delete(f"/api/admin/faqs/{faq_id}", headers=headers)
    assert del_res.status_code == 200


def test_helpdesk_and_telephony(client):
    hd = client.post("/api/helpdesk", json={"query": "Need wheelchair info", "language": "en"})
    assert hd.status_code == 201

    tel_res = client.post("/api/integrations/telephony/test", json={"speech": "Where is drinking water?", "language": "auto"})
    assert tel_res.status_code == 200
    assert "<Response>" in tel_res.get_json()["twiml"]
