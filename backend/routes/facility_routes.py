from datetime import datetime, timezone
import requests
from flask import Blueprint, request, jsonify
from configuration.config import Config
from models.models import (
    Ghat,
    Hospital,
    TemporaryMedicalCamp,
    PublicToilet,
    DrinkingWaterPoint,
    PoliceHelpdesk,
    ParkingFacility,
    TransportRoute,
    PublicFacility,
    EmergencyContact,
    KnowledgeRecord,
    FAQ,
    MapRegion,
    SupportedLanguage,
    DataSource,
)
from utilities.geo import sort_by_distance

facility_bp = Blueprint("facilities", __name__, url_prefix="/api")


def _all_facilities_list(include_inactive: bool = False):
    models = [
        Ghat,
        Hospital,
        TemporaryMedicalCamp,
        PublicToilet,
        DrinkingWaterPoint,
        PoliceHelpdesk,
        ParkingFacility,
        TransportRoute,
        PublicFacility,
    ]
    items = []
    for model in models:
        q = model.query if include_inactive else model.query.filter_by(is_active=True)
        items.extend([row.to_dict() for row in q.all()])
    return items


@facility_bp.get("/languages")
def get_languages():
    langs = [l.to_dict() for l in SupportedLanguage.query.filter_by(is_active=True).all()]
    return jsonify({"languages": langs, "count": len(langs)})


@facility_bp.get("/emergency-contacts")
def get_emergency_contacts_alias():
    contacts = [c.to_dict() for c in EmergencyContact.query.filter_by(is_active=True).all()]
    return jsonify({"contacts": contacts})


@facility_bp.get("/data-sources")
def get_data_sources():
    sources = [s.to_dict() for s in DataSource.query.all()]
    return jsonify({"sources": sources})


@facility_bp.get("/ghats")
def get_ghats():
    ghats = [g.to_dict() for g in Ghat.query.filter_by(is_active=True).all()]
    return jsonify({
        "ghats": ghats,
        "notice": "Historical 2015 Pushkaralu reference locations. Official 2027 bathing schedules are awaiting district confirmation.",
    })


@facility_bp.get("/facilities")
def get_facilities():
    category = request.args.get("category")
    search = (request.args.get("q") or "").strip().lower()
    lat = request.args.get("lat", type=float)
    lon = request.args.get("lon", type=float)

    items = _all_facilities_list()
    if category and category != "all":
        if category == "medical":
            items = [i for i in items if i.get("category") in ("medical", "hospital", "medical_camp")]
        elif category == "transport":
            items = [i for i in items if i.get("category") in ("bus_stop", "railway_station", "shuttle", "transport")]
        else:
            items = [i for i in items if i.get("category") == category]
    if search:
        items = [
            i for i in items
            if search in i.get("name", "").lower()
            or search in i.get("description", "").lower()
            or search in i.get("address", "").lower()
            or search in (i.get("town_or_village") or "").lower()
        ]
    items = sort_by_distance(items, lat, lon)
    return jsonify({"facilities": items, "count": len(items)})


@facility_bp.get("/facilities/nearby")
@facility_bp.get("/facilities/nearest")
def get_nearest():
    lat = request.args.get("lat", type=float)
    lon = request.args.get("lon", type=float)
    category = request.args.get("category")
    if lat is None or lon is None:
        return jsonify({"error": "lat and lon query parameters are required"}), 400

    items = _all_facilities_list()
    if category and category != "all":
        if category == "medical":
            items = [i for i in items if i.get("category") in ("medical", "hospital", "medical_camp")]
        elif category == "transport":
            items = [i for i in items if i.get("category") in ("bus_stop", "railway_station", "shuttle", "transport")]
        else:
            items = [i for i in items if i.get("category") == category]
    sorted_items = sort_by_distance(items, lat, lon)
    return jsonify({"nearest": sorted_items[:5]})


@facility_bp.get("/faqs")
def get_faqs():
    lang = request.args.get("language")
    q = FAQ.query.filter_by(is_active=True)
    if lang and lang != "all":
        q = q.filter_by(language=lang)
    return jsonify({"faqs": [f.to_dict() for f in q.all()]})


@facility_bp.get("/map-regions")
def list_map_regions():
    regions = [r.to_dict() for r in MapRegion.query.all()]
    return jsonify({"regions": regions})


@facility_bp.get("/map-regions/<slug>/package")
def download_map_region_package(slug):
    """Download a self-contained offline map & facility vector package for a region."""
    region = MapRegion.query.filter_by(slug=slug).first()
    if not region:
        return jsonify({"error": "Map region not found"}), 404

    all_items = _all_facilities_list()
    in_bbox = [
        item for item in all_items
        if region.bbox_south <= item["latitude"] <= region.bbox_north
        and region.bbox_west <= item["longitude"] <= region.bbox_east
    ]

    riverfront_geojson = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {"name": "Godavari Riverfront Corridor", "kind": "river"},
                "geometry": {
                    "type": "LineString",
                    "coordinates": [
                        [81.7660, 17.0150],
                        [81.7675, 17.0116],
                        [81.7689, 17.0052],
                        [81.7712, 16.9968],
                        [81.7735, 16.9912],
                    ],
                },
            },
            {
                "type": "Feature",
                "properties": {"name": region.name, "kind": "region_boundary"},
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [[
                        [region.bbox_west, region.bbox_south],
                        [region.bbox_east, region.bbox_south],
                        [region.bbox_east, region.bbox_north],
                        [region.bbox_west, region.bbox_north],
                        [region.bbox_west, region.bbox_south],
                    ]],
                },
            },
        ],
    }

    return jsonify({
        "region": region.to_dict(),
        "downloaded_at": datetime.now(timezone.utc).isoformat(),
        "facilities": in_bbox,
        "geojson": riverfront_geojson,
        "emergency_contacts": [c.to_dict() for c in EmergencyContact.query.filter_by(is_active=True).all()],
        "attribution": "Facility data: AnvayaSethu | Base map: OpenStreetMap contributors (online)",
    })


@facility_bp.get("/directions")
def get_directions():
    """Fetch walking route from configured routing provider (OSRM) when online."""
    from_lat = request.args.get("from_lat", type=float)
    from_lon = request.args.get("from_lon", type=float)
    to_lat = request.args.get("to_lat", type=float)
    to_lon = request.args.get("to_lon", type=float)
    if None in (from_lat, from_lon, to_lat, to_lon):
        return jsonify({"error": "from_lat, from_lon, to_lat, to_lon are required"}), 400

    try:
        url = f"{Config.ROUTING_API_URL.rstrip('/')}/{from_lon},{from_lat};{to_lon},{to_lat}?overview=full&geometries=geojson&steps=true"
        resp = requests.get(url, timeout=8)
        if not resp.ok:
            return jsonify({"available": False, "error": f"Routing service returned {resp.status_code}"}), 502
        data = resp.json()
        routes = data.get("routes") or []
        if not routes:
            return jsonify({"available": False, "error": "No route found between points"}), 404
        route = routes[0]
        coords = [[latlon[1], latlon[0]] for latlon in route["geometry"]["coordinates"]]
        steps = []
        for leg in route.get("legs", []):
            for st in leg.get("steps", []):
                steps.append({
                    "instruction": st.get("maneuver", {}).get("type", "continue"),
                    "name": st.get("name") or "path",
                    "distance_m": round(st.get("distance", 0)),
                })
        return jsonify({
            "available": True,
            "distance_km": round(route.get("distance", 0) / 1000, 2),
            "duration_min": round(route.get("duration", 0) / 60, 1),
            "coordinates": coords,
            "steps": steps[:12],
        })
    except Exception as exc:
        return jsonify({
            "available": False,
            "requires_internet": True,
            "error": f"Live route calculation requires internet connectivity ({exc}).",
        }), 503


@facility_bp.get("/offline-bundle")
def get_offline_bundle():
    """Return complete pilgrim dataset for IndexedDB offline storage & synchronization."""
    return jsonify({
        "version": "2027.3-verified-historical",
        "synced_at": datetime.now(timezone.utc).isoformat(),
        "data_notice": "Includes verified permanent government facilities and 2015 Pushkaralu historical references. 2027 event arrangements are awaiting official confirmation.",
        "ghats": [g.to_dict() for g in Ghat.query.filter_by(is_active=True).all()],
        "medical_facilities": [h.to_dict() for h in Hospital.query.filter_by(is_active=True).all()]
        + [c.to_dict() for c in TemporaryMedicalCamp.query.filter_by(is_active=True).all()],
        "police_stations": [p.to_dict() for p in PoliceHelpdesk.query.filter_by(is_active=True).all()],
        "public_facilities": [t.to_dict() for t in PublicToilet.query.filter_by(is_active=True).all()]
        + [w.to_dict() for w in DrinkingWaterPoint.query.filter_by(is_active=True).all()]
        + [pk.to_dict() for pk in ParkingFacility.query.filter_by(is_active=True).all()]
        + [tr.to_dict() for tr in TransportRoute.query.filter_by(is_active=True).all()]
        + [pf.to_dict() for pf in PublicFacility.query.filter_by(is_active=True).all()],
        "emergency_contacts": [e.to_dict() for e in EmergencyContact.query.filter_by(is_active=True).all()],
        "knowledge_records": [k.to_dict() for k in KnowledgeRecord.query.filter_by(is_active=True).all()],
        "faqs": [f.to_dict() for f in FAQ.query.filter_by(is_active=True).all()],
        "map_regions": [r.to_dict() for r in MapRegion.query.all()],
    })
