import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BASE_DIR.parent

load_dotenv(ROOT_DIR / ".env")


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "anvayasethu-dev-secret-key-2027-pushkaralu")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "anvayasethu-jwt-secret-key-2027-pushkaralu")

    _raw_db_url = os.getenv(
        "DATABASE_URL", f"sqlite:///{(BASE_DIR / 'instance' / 'anvayasethu.db').as_posix()}"
    )
    if _raw_db_url.startswith("postgres://"):
        _raw_db_url = _raw_db_url.replace("postgres://", "postgresql://", 1)
    SQLALCHEMY_DATABASE_URI = _raw_db_url
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
        if origin.strip()
    ]

    # Admin seed defaults (demo)
    ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@anvayasethu.org")
    ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "AnvayaSethu@2027")
    OPERATOR_EMAIL = os.getenv("OPERATOR_EMAIL", "helpdesk@anvayasethu.org")
    OPERATOR_PASSWORD = os.getenv("OPERATOR_PASSWORD", "Helpdesk@2027")

    # AI / LLM
    AI_PROVIDER = os.getenv("AI_PROVIDER", "demo").lower()
    LLM_API_KEY = os.getenv("LLM_API_KEY", "")
    LLM_MODEL = os.getenv("LLM_MODEL", "gpt-4o-mini")
    LLM_BASE_URL = os.getenv("LLM_BASE_URL", "")

    # Speech
    STT_PROVIDER = os.getenv("STT_PROVIDER", "demo").lower()
    TTS_PROVIDER = os.getenv("TTS_PROVIDER", "gtts").lower()
    BHASHINI_USER_ID = os.getenv("BHASHINI_USER_ID", "")
    BHASHINI_API_KEY = os.getenv("BHASHINI_API_KEY", "")
    BHASHINI_PIPELINE_ID = os.getenv("BHASHINI_PIPELINE_ID", "")
    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")

    # Audio storage
    AUDIO_UPLOAD_DIR = str(BASE_DIR / os.getenv("AUDIO_UPLOAD_DIR", "instance/audio_uploads"))
    AUDIO_OUTPUT_DIR = str(BASE_DIR / os.getenv("AUDIO_OUTPUT_DIR", "instance/audio_outputs"))
    MAX_AUDIO_SIZE_BYTES = int(os.getenv("MAX_AUDIO_SIZE_MB", "10")) * 1024 * 1024
    AUDIO_TTL_SECONDS = int(os.getenv("AUDIO_TTL_SECONDS", "3600"))

    # Routing
    ROUTING_API_URL = os.getenv("ROUTING_API_URL", "https://router.project-osrm.org/route/v1/foot")

    # WhatsApp Cloud API
    WHATSAPP_ACCESS_TOKEN = os.getenv("WHATSAPP_ACCESS_TOKEN", "")
    WHATSAPP_PHONE_NUMBER_ID = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "")
    WHATSAPP_VERIFY_TOKEN = os.getenv("WHATSAPP_VERIFY_TOKEN", "anvayasethu-verify-2027")
    WHATSAPP_APP_SECRET = os.getenv("WHATSAPP_APP_SECRET", "")

    # Telephony
    TELEPHONY_PROVIDER = os.getenv("TELEPHONY_PROVIDER", "twilio").lower()
    TWILIO_ACCOUNT_SID = os.getenv("TWILIO_ACCOUNT_SID", "")
    TWILIO_AUTH_TOKEN = os.getenv("TWILIO_AUTH_TOKEN", "")
    TWILIO_PHONE_NUMBER = os.getenv("TWILIO_PHONE_NUMBER", "")
    EXOTEL_SID = os.getenv("EXOTEL_SID", "")
    EXOTEL_API_KEY = os.getenv("EXOTEL_API_KEY", "")
    EXOTEL_API_TOKEN = os.getenv("EXOTEL_API_TOKEN", "")
    EXOTEL_CALLER_ID = os.getenv("EXOTEL_CALLER_ID", "")
    HELPDESK_ESCALATION_NUMBER = os.getenv("HELPDESK_ESCALATION_NUMBER", "")

    SUPPORTED_LANGUAGES = {
        "te": {"name": "Telugu", "native": "తెలుగు", "bhashini": "te", "gtts": "te", "twilio": "te-IN"},
        "hi": {"name": "Hindi", "native": "हिन्दी", "bhashini": "hi", "gtts": "hi", "twilio": "hi-IN"},
        "en": {"name": "English", "native": "English", "bhashini": "en", "gtts": "en", "twilio": "en-IN"},
        "or": {"name": "Odia", "native": "ଓଡ଼ିଆ", "bhashini": "or", "gtts": None, "twilio": "en-IN"},
        "ta": {"name": "Tamil", "native": "தமிழ்", "bhashini": "ta", "gtts": "ta", "twilio": "ta-IN"},
        "kn": {"name": "Kannada", "native": "ಕನ್ನಡ", "bhashini": "kn", "gtts": "kn", "twilio": "kn-IN"},
        "ml": {"name": "Malayalam", "native": "മലയാളം", "bhashini": "ml", "gtts": "ml", "twilio": "ml-IN"},
        "bn": {"name": "Bengali", "native": "বাংলা", "bhashini": "bn", "gtts": "bn", "twilio": "bn-IN"},
        "mr": {"name": "Marathi", "native": "मराठी", "bhashini": "mr", "gtts": "mr", "twilio": "mr-IN"},
    }
