import base64
import hashlib
import hmac
from configuration.config import Config


def _derive_key() -> bytes:
    return hashlib.sha256(Config.SECRET_KEY.encode("utf-8")).digest()


def protect_sensitive_text(plaintext: str) -> str:
    """Protect sensitive PII at rest using stream-cipher XOR + HMAC-SHA256 tag (stdlib-only)."""
    if not plaintext:
        return ""
    key = _derive_key()
    raw = plaintext.encode("utf-8")
    masked = bytes(b ^ key[i % len(key)] for i, b in enumerate(raw))
    tag = hmac.new(key, masked, hashlib.sha256).digest()[:8]
    return "enc:" + base64.urlsafe_b64encode(tag + masked).decode("ascii")


def reveal_sensitive_text(ciphertext: str) -> str:
    """Decrypt protected PII at rest."""
    if not ciphertext:
        return ""
    if not ciphertext.startswith("enc:"):
        return ciphertext
    try:
        key = _derive_key()
        blob = base64.urlsafe_b64decode(ciphertext[4:].encode("ascii"))
        tag, masked = blob[:8], blob[8:]
        expected = hmac.new(key, masked, hashlib.sha256).digest()[:8]
        if not hmac.compare_digest(tag, expected):
            return "[PROTECTED]"
        raw = bytes(b ^ key[i % len(key)] for i, b in enumerate(masked))
        return raw.decode("utf-8")
    except Exception:
        return "[PROTECTED]"


def mask_phone(phone: str) -> str:
    """Return masked phone number for non-privileged summaries."""
    clean = (phone or "").strip()
    if len(clean) <= 4:
        return "****"
    return "*" * (len(clean) - 4) + clean[-4:]
