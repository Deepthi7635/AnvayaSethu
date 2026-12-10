import os
from werkzeug.utils import secure_filename
from configuration.config import Config

ALLOWED_AUDIO_EXTENSIONS = {".webm", ".ogg", ".wav", ".mp3", ".m4a", ".mp4", ".aac"}
ALLOWED_AUDIO_MIMES = {
    "audio/webm",
    "video/webm",
    "audio/ogg",
    "audio/wav",
    "audio/x-wav",
    "audio/mpeg",
    "audio/mp3",
    "audio/mp4",
    "audio/m4a",
    "audio/aac",
    "application/octet-stream",
}


def validate_language(lang: str | None, allow_auto: bool = False) -> str:
    if not lang:
        return "auto" if allow_auto else "en"
    code = lang.strip().lower()[:10]
    if allow_auto and code == "auto":
        return "auto"
    if code in Config.SUPPORTED_LANGUAGES:
        return code
    return "auto" if allow_auto else "en"


def validate_audio_upload(file_storage) -> tuple[bool, str, str]:
    """Validate uploaded audio file extension, mime type, and size."""
    if not file_storage or not file_storage.filename:
        return False, "No audio file provided.", ""

    filename = secure_filename(file_storage.filename)
    _, ext = os.path.splitext(filename.lower())
    if ext not in ALLOWED_AUDIO_EXTENSIONS:
        return False, f"Unsupported audio format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_AUDIO_EXTENSIONS))}", ""

    mimetype = (file_storage.mimetype or "").split(";")[0].strip().lower()
    if mimetype and mimetype not in ALLOWED_AUDIO_MIMES:
        return False, f"Unsupported audio MIME type '{mimetype}'.", ""

    file_storage.seek(0, os.SEEK_END)
    size = file_storage.tell()
    file_storage.seek(0)
    if size <= 0:
        return False, "Uploaded audio file is empty.", ""
    if size > Config.MAX_AUDIO_SIZE_BYTES:
        max_mb = Config.MAX_AUDIO_SIZE_BYTES // (1024 * 1024)
        return False, f"Audio file exceeds maximum allowed size of {max_mb} MB.", ""

    return True, "", ext


def validate_required_fields(data: dict, fields: list[str]) -> tuple[bool, str]:
    if not isinstance(data, dict):
        return False, "Invalid JSON payload."
    missing = [f for f in fields if not str(data.get(f, "")).strip()]
    if missing:
        return False, f"Missing required fields: {', '.join(missing)}"
    return True, ""
