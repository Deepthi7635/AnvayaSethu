from functools import wraps
from datetime import datetime, timedelta, timezone
import jwt
from flask import request, jsonify, g
from configuration.config import Config
from database.db import db
from models.models import User


def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user.id,
        "email": user.email,
        "role": user.role,
        "name": user.name,
        "iat": now,
        "exp": now + timedelta(hours=12),
    }
    return jwt.encode(payload, Config.JWT_SECRET_KEY, algorithm="HS256")


def decode_access_token(token: str):
    return jwt.decode(token, Config.JWT_SECRET_KEY, algorithms=["HS256"])


def require_auth(roles=None):
    """Decorator enforcing JWT authentication and optional role-based authorization."""
    allowed_roles = set(roles) if roles else None

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            auth_header = request.headers.get("Authorization", "")
            if not auth_header.startswith("Bearer "):
                return jsonify({"error": "Authentication required", "code": "UNAUTHORIZED"}), 401
            token = auth_header.split(" ", 1)[1].strip()
            try:
                payload = decode_access_token(token)
            except jwt.ExpiredSignatureError:
                return jsonify({"error": "Session expired. Please log in again.", "code": "TOKEN_EXPIRED"}), 401
            except jwt.InvalidTokenError:
                return jsonify({"error": "Invalid authentication token", "code": "INVALID_TOKEN"}), 401

            user = db.session.get(User, payload.get("sub"))
            if not user or not user.is_active:
                return jsonify({"error": "User account not active", "code": "UNAUTHORIZED"}), 401

            if allowed_roles and user.role not in allowed_roles:
                return jsonify({"error": "Insufficient permissions", "code": "FORBIDDEN"}), 403

            g.current_user = user
            return fn(*args, **kwargs)

        return wrapper

    return decorator
