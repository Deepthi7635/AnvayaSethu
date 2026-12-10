import time
from collections import defaultdict, deque
from functools import wraps
from flask import request, jsonify


class InMemoryRateLimiter:
    def __init__(self):
        self.buckets = defaultdict(deque)

    def is_allowed(self, key: str, max_requests: int, window_seconds: int) -> bool:
        now = time.time()
        q = self.buckets[key]
        while q and now - q[0] > window_seconds:
            q.popleft()
        if len(q) >= max_requests:
            return False
        q.append(now)
        return True


rate_limiter = InMemoryRateLimiter()


def rate_limit(max_requests: int = 60, window_seconds: int = 60):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            ip = request.headers.get("X-Forwarded-For", request.remote_addr or "unknown").split(",")[0].strip()
            key = f"{request.endpoint}:{ip}"
            if not rate_limiter.is_allowed(key, max_requests, window_seconds):
                return jsonify({"error": "Too many requests. Please wait a moment.", "code": "RATE_LIMITED"}), 429
            return fn(*args, **kwargs)

        return wrapper

    return decorator
