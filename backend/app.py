import logging
import os
from flask import Flask, jsonify
from flask_cors import CORS
from configuration.config import Config
from database.db import db
from database.seed import seed_database
from routes import ALL_BLUEPRINTS
from services.speech_service import ensure_audio_dirs

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("anvayasethu")


def create_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__)
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    os.makedirs(os.path.join(app.root_path, "instance"), exist_ok=True)
    ensure_audio_dirs()

    CORS(app, resources={r"/*": {"origins": Config.CORS_ORIGINS}})
    db.init_app(app)

    for bp in ALL_BLUEPRINTS:
        app.register_blueprint(bp)

    @app.get("/")
    def root():
        return jsonify({
            "status": "success",
            "message": "AnvayaSethu Backend is running",
        })

    @app.get("/api/health")
    def health():
        return jsonify({
            "status": "ok",
            "service": "AnvayaSethu Backend",
            "ai_provider": Config.AI_PROVIDER,
            "stt_provider": Config.STT_PROVIDER,
            "tts_provider": Config.TTS_PROVIDER,
        })

    @app.errorhandler(404)
    def not_found(_):
        return jsonify({"error": "Endpoint not found"}), 404

    @app.errorhandler(500)
    def internal_error(err):
        logger.exception("Unhandled server error: %s", err)
        return jsonify({"error": "Internal server error"}), 500

    with app.app_context():
        db.create_all()
        seed_database()

    return app


if __name__ == "__main__":
    port = int(os.getenv("PORT") or os.getenv("FLASK_PORT", "5000"))
    app = create_app()
    logger.info("Starting AnvayaSethu backend on http://127.0.0.1:%s", port)
    app.run(
        host="0.0.0.0",
        port=port,
        debug=os.getenv("FLASK_ENV") == "development",
        load_dotenv=False,
    )
