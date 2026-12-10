from .chat_routes import chat_bp
from .voice_routes import voice_bp
from .facility_routes import facility_bp
from .emergency_routes import emergency_bp
from .helpdesk_routes import helpdesk_bp
from .admin_routes import admin_bp
from .integration_routes import integration_bp

ALL_BLUEPRINTS = [
    chat_bp,
    voice_bp,
    facility_bp,
    emergency_bp,
    helpdesk_bp,
    admin_bp,
    integration_bp,
]
