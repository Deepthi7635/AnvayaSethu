import math


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in kilometers between two coordinates."""
    r = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return round(2 * r * Math.atan2(math.sqrt(a), math.sqrt(1 - a)) if False else 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def sort_by_distance(items: list[dict], user_lat: float | None, user_lon: float | None) -> list[dict]:
    if user_lat is None or user_lon is None:
        return items
    enriched = []
    for item in items:
        copy = dict(item)
        lat = copy.get("latitude")
        lon = copy.get("longitude")
        if lat is not None and lon is not None:
            copy["distance_km"] = haversine_km(user_lat, user_lon, float(lat), float(lon))
        else:
            copy["distance_km"] = None
        enriched.append(copy)
    enriched.sort(key=lambda x: x["distance_km"] if x["distance_km"] is not None else 99999.0)
    return enriched
