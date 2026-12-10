import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import {
  Navigation,
  MapPin,
  Clock,
  Phone,
  Download,
  Route,
  Trash2,
  FolderOpen,
  CheckCircle2,
  AlertCircle,
  Search,
} from "lucide-react";
import { DownloadedMapPackage, FacilityRecord, MapRegion } from "../types";
import { api } from "../services/api";
import {
  deleteMapPackage,
  getDownloadedMapPackages,
  getOfflineBundle,
  saveMapPackage,
} from "../services/offlineDb";

interface MapsPageProps {
  isOnline: boolean;
  userCoords: { lat: number; lon: number } | null;
  onRequestLocation: () => void;
  focusedFacility?: FacilityRecord | null;
  lastSyncedAt: string | null;
}

const MANUAL_AREAS = [
  { name: "Pushkar Ghat Plaza", lat: 17.0052, lon: 81.7689 },
  { name: "Kotilingala Ghat", lat: 17.0116, lon: 81.7675 },
  { name: "Gowthami Ghat", lat: 16.9968, lon: 81.7712 },
  { name: "Rajahmundry Railway Station", lat: 16.9845, lon: 81.7848 },
];

const CATEGORY_META: Array<{ id: string; label: string; color: string }> = [
  { id: "all", label: "All", color: "#0F4C5C" },
  { id: "ghat", label: "Ghats", color: "#0F4C5C" },
  { id: "hospital", label: "Hospitals", color: "#dc2626" },
  { id: "medical_camp", label: "Medical Camps", color: "#e11d48" },
  { id: "police", label: "Police", color: "#1d4ed8" },
  { id: "drinking_water", label: "Drinking Water", color: "#0284c7" },
  { id: "toilet", label: "Toilets", color: "#7c3aed" },
  { id: "parking", label: "Parking", color: "#E07A2F" },
  { id: "bus_stop", label: "Bus Stops", color: "#059669" },
  { id: "railway_station", label: "Railway", color: "#0d9488" },
  { id: "food", label: "Food", color: "#d97706" },
  { id: "accommodation", label: "Stay", color: "#4f46e5" },
  { id: "lost_and_found", label: "Lost & Found", color: "#be123c" },
];

function getCategoryColor(cat: string): string {
  return CATEGORY_META.find((c) => c.id === cat)?.color || "#0F4C5C";
}

function calcDist(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

export const MapsPage: React.FC<MapsPageProps> = ({
  isOnline,
  userCoords,
  onRequestLocation,
  focusedFacility,
  lastSyncedAt,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const offlineGeoLayerRef = useRef<L.GeoJSON | null>(null);
  const routeLayerRef = useRef<L.Polyline | null>(null);

  const [facilities, setFacilities] = useState<FacilityRecord[]>([]);
  const [filter, setFilter] = useState("all");
  const [searchText, setSearchText] = useState("");
  const [selected, setSelected] = useState<FacilityRecord | null>(focusedFacility || null);
  const [manualArea, setManualArea] = useState(MANUAL_AREAS[0]);
  const [showLocReason, setShowLocReason] = useState(false);

  const [regions, setRegions] = useState<MapRegion[]>([]);
  const [downloadedPackages, setDownloadedPackages] = useState<DownloadedMapPackage[]>([]);
  const [activeOfflinePkg, setActiveOfflinePkg] = useState<DownloadedMapPackage | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const [mapNotice, setMapNotice] = useState<string | null>(null);

  const [routeSteps, setRouteSteps] = useState<Array<{ instruction: string; name: string; distance_m: number }>>([]);
  const [routeSummary, setRouteSummary] = useState<string | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const origin = userCoords || { lat: manualArea.lat, lon: manualArea.lon };

  const refreshDownloaded = async () => {
    const pkgs = await getDownloadedMapPackages();
    setDownloadedPackages(pkgs);
  };

  useEffect(() => {
    refreshDownloaded();
    const load = async () => {
      try {
        if (isOnline) {
          const [facRes, regRes] = await Promise.all([api.getFacilities(), api.getMapRegions()]);
          setFacilities(facRes.facilities);
          setRegions(regRes.regions);
        } else {
          const bundle = await getOfflineBundle();
          if (bundle) {
            setFacilities([
              ...bundle.ghats,
              ...bundle.medical_facilities,
              ...bundle.police_stations,
              ...bundle.public_facilities,
            ]);
            if (bundle.map_regions) setRegions(bundle.map_regions);
          }
        }
      } catch {
        const bundle = await getOfflineBundle();
        if (bundle) {
          setFacilities([
            ...bundle.ghats,
            ...bundle.medical_facilities,
            ...bundle.police_stations,
            ...bundle.public_facilities,
          ]);
        }
      }
    };
    load();
  }, [isOnline]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current).setView([origin.lat, origin.lon], 14);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors | AnvayaSethu",
      maxZoom: 18,
    }).addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (offlineGeoLayerRef.current) {
      map.removeLayer(offlineGeoLayerRef.current);
      offlineGeoLayerRef.current = null;
    }

    if (activeOfflinePkg?.geojson) {
      offlineGeoLayerRef.current = L.geoJSON(activeOfflinePkg.geojson, {
        style: (feature) =>
          feature?.properties?.kind === "river"
            ? { color: "#0284c7", weight: 6, opacity: 0.7 }
            : { color: "#0F4C5C", weight: 2, fillOpacity: 0.06 },
      }).addTo(map);
    }

    L.circleMarker([origin.lat, origin.lon], {
      radius: 10,
      color: "#ffffff",
      weight: 3,
      fillColor: "#1B6B93",
      fillOpacity: 1,
    })
      .bindPopup(userCoords ? "Your GPS Location" : `Reference Area: ${manualArea.name}`)
      .addTo(layer);

    const activeList = activeOfflinePkg ? activeOfflinePkg.facilities : facilities;
    const q = searchText.trim().toLowerCase();
    const filtered = activeList.filter((f) => {
      const catOk =
        filter === "all" ||
        f.category === filter ||
        (filter === "hospital" && f.category === "medical");
      const qOk =
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.address.toLowerCase().includes(q);
      return catOk && qOk;
    });

    filtered.forEach((f) => {
      const color = getCategoryColor(f.category);
      const marker = L.circleMarker([f.latitude, f.longitude], {
        radius: 9,
        color: "#ffffff",
        weight: 2,
        fillColor: color,
        fillOpacity: 0.95,
      }).addTo(layer);

      marker.bindTooltip(`${f.name} (${f.category.replace(/_/g, " ")})`);
      marker.on("click", () => {
        setSelected(f);
        setRouteSteps([]);
        setRouteSummary(null);
        setRouteError(null);
      });
    });

    if (focusedFacility) {
      setSelected(focusedFacility);
      map.setView([focusedFacility.latitude, focusedFacility.longitude], 15);
    }
  }, [facilities, activeOfflinePkg, filter, searchText, origin.lat, origin.lon, focusedFacility, userCoords, manualArea.name]);

  const handleGetDirections = async (dest: FacilityRecord) => {
    const map = mapRef.current;
    if (!map) return;
    if (routeLayerRef.current) {
      map.removeLayer(routeLayerRef.current);
      routeLayerRef.current = null;
    }
    setRouteError(null);
    setRouteSteps([]);
    setRouteSummary(null);

    if (!isOnline) {
      setRouteError("Live route calculation requires internet connectivity. You can still view the destination marker and straight-line distance on your downloaded offline map.");
      return;
    }

    try {
      const res = await api.getDirections(origin.lat, origin.lon, dest.latitude, dest.longitude);
      if (res.available && res.coordinates) {
        routeLayerRef.current = L.polyline(res.coordinates, {
          color: "#E07A2F",
          weight: 5,
        }).addTo(map);
        map.fitBounds(routeLayerRef.current.getBounds(), { padding: [40, 40] });
        setRouteSummary(`Walking route: ${res.distance_km} km (~${res.duration_min} min)`);
        setRouteSteps(res.steps || []);
      } else {
        setRouteError(res.error || "Directions unavailable right now.");
      }
    } catch (err) {
      setRouteError(err instanceof Error ? err.message : "Live route calculation requires internet.");
    }
  };

  const handleDownloadRegion = async (region: MapRegion) => {
    if (!isOnline) {
      setMapNotice("Connect to the internet to download a new offline map package.");
      return;
    }
    setDownloadProgress((p) => ({ ...p, [region.slug]: 25 }));
    setMapNotice(null);
    try {
      const pkgData = await api.downloadMapPackage(region.slug);
      setDownloadProgress((p) => ({ ...p, [region.slug]: 75 }));
      const sizeKb = Math.max(12, Math.round(JSON.stringify(pkgData).length / 1024));
      const fullPkg: DownloadedMapPackage = {
        ...pkgData,
        slug: region.slug,
        size_kb: sizeKb,
      };
      await saveMapPackage(fullPkg);
      await refreshDownloaded();
      setDownloadProgress((p) => ({ ...p, [region.slug]: 100 }));
      setMapNotice(`Downloaded "${region.name}" (${sizeKb} KB) for offline use.`);
    } catch (err) {
      setDownloadProgress((p) => {
        const next = { ...p };
        delete next[region.slug];
        return next;
      });
      setMapNotice(err instanceof Error ? err.message : "Map download failed. Please retry.");
    }
  };

  const handleOpenOfflinePkg = (pkg: DownloadedMapPackage) => {
    setActiveOfflinePkg(pkg);
    setMapNotice(`Opened offline map package: ${pkg.region.name} (Downloaded ${new Date(pkg.downloaded_at).toLocaleString()})`);
    if (mapRef.current) {
      mapRef.current.setView([pkg.region.center_lat, pkg.region.center_lon], 14);
    }
  };

  const handleDeleteOfflinePkg = async (slug: string) => {
    await deleteMapPackage(slug);
    if (activeOfflinePkg?.slug === slug) {
      setActiveOfflinePkg(null);
    }
    await refreshDownloaded();
    setMapNotice("Deleted offline map package to free storage.");
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-5">
      {/* Header & Location Controls */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3 hc-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Pilgrim Map & Offline Packages</h2>
            <p className="text-xs text-slate-600 hc-muted">
              {activeOfflinePkg
                ? `Viewing Offline Package: ${activeOfflinePkg.region.name}`
                : isOnline
                ? "Live OpenStreetMap + verified/sample Godavari Pushkaralu facilities"
                : `Offline Mode (${lastSyncedAt ? `Saved ${new Date(lastSyncedAt).toLocaleDateString()}` : "Open a downloaded map below"})`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLocReason((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#1B6B93]"
            >
              <Navigation className="w-4 h-4" />
              {userCoords ? "GPS Active" : "Use My Location"}
            </button>

            <select
              value={manualArea.name}
              onChange={(e) => {
                const area = MANUAL_AREAS.find((a) => a.name === e.target.value);
                if (area) {
                  setManualArea(area);
                  mapRef.current?.setView([area.lat, area.lon], 14);
                }
              }}
              aria-label="Manual reference area"
              className="bg-[#FAF7F2] border border-slate-300 rounded-xl px-3 py-2 min-h-[44px] text-xs font-semibold"
            >
              {MANUAL_AREAS.map((a) => (
                <option key={a.name} value={a.name}>
                  Area: {a.name}
                </option>
              ))}
            </select>

            {activeOfflinePkg && (
              <button
                type="button"
                onClick={() => setActiveOfflinePkg(null)}
                className="px-3 py-2 min-h-[44px] rounded-xl bg-slate-200 text-slate-800 text-xs font-semibold"
              >
                Show All Facilities
              </button>
            )}
          </div>
        </div>

        {showLocReason && (
          <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-950 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Why we ask for location:</strong> Your coordinates stay on your device and are only used to calculate distances to nearby hospitals, ghats, and water kiosks.
            </span>
            <button
              type="button"
              onClick={() => {
                onRequestLocation();
                setShowLocReason(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0F4C5C] text-white font-semibold"
            >
              Allow GPS Access
            </button>
          </div>
        )}

        {/* Search + 12 Category Filters */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search facilities by name or address..."
              className="w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_META.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`px-3 py-1.5 min-h-[38px] rounded-full text-xs font-semibold border transition ${
                filter === cat.id
                  ? "bg-[#0F4C5C] text-white border-[#0F4C5C]"
                  : "bg-[#FAF7F2] text-slate-800 border-slate-300 hover:border-[#0F4C5C]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {mapNotice && (
        <div className="p-3 rounded-xl bg-teal-50 border border-teal-300 text-sm text-teal-950 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{mapNotice}</span>
        </div>
      )}

      {/* Map + Selected Facility Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div ref={mapContainerRef} className="w-full h-[460px]" />
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4 hc-card">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#E07A2F]" />
            {selected ? selected.name : "Select a Map Marker"}
          </h3>

          {selected ? (
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap gap-2">
                <span className="px-2.5 py-1 rounded-full bg-[#0F4C5C]/10 text-[#0F4C5C] text-xs font-bold uppercase">
                  {selected.category.replace(/_/g, " ")}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                    selected.verification_status !== "VERIFIED"
                      ? "bg-amber-100 text-amber-900"
                      : "bg-emerald-100 text-emerald-900"
                  }`}
                >
                  {selected.public_label || (selected.verification_status === "VERIFIED" ? "Officially verified information" : "Information from previous Pushkaralu")}
                </span>
              </div>

              <p className="text-slate-700 leading-relaxed">{selected.description}</p>
              <p className="text-xs text-slate-600">
                <strong>Address:</strong> {selected.address}
              </p>
              {(selected.timings || selected.operating_hours) && (
                <p className="text-xs text-slate-600 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-slate-400" />
                  {selected.timings || selected.operating_hours}
                </p>
              )}
              <p className="text-xs text-slate-700 font-semibold">
                Distance from {userCoords ? "you" : manualArea.name}:{" "}
                {calcDist(origin.lat, origin.lon, selected.latitude, selected.longitude)} km
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleGetDirections(selected)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#E07A2F] text-white text-xs font-bold hover:bg-[#cf6b22]"
                >
                  <Route className="w-4 h-4" /> Get Directions
                </button>
                {selected.phone && (
                  <a
                    href={`tel:${selected.phone}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                  >
                    <Phone className="w-4 h-4" /> Call {selected.phone}
                  </a>
                )}
              </div>

              {routeSummary && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
                  <div className="font-bold">{routeSummary}</div>
                  {routeSteps.map((s, idx) => (
                    <div key={idx}>
                      {idx + 1}. {s.instruction} on {s.name} ({s.distance_m}m)
                    </div>
                  ))}
                </div>
              )}

              {routeError && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{routeError}</span>
                </div>
              )}

              <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                Source: {selected.source} | Last verified: {(selected.last_verified_at || selected.last_updated || "").slice(0, 10)}
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-600 hc-muted">
              Tap any marker on the map to view address, timings, verified source, and walking directions.
            </p>
          )}
        </div>
      </div>

      {/* Downloadable Offline Map Packages */}
      <section className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4 hc-card">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Downloadable Offline Map Packages</h3>
          <p className="text-xs text-slate-600 hc-muted">
            Download event-area vector & facility packages to view markers, riverfront geometry, and emergency contacts without internet.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {regions.map((reg) => {
            const downloaded = downloadedPackages.find((p) => p.slug === reg.slug);
            const prog = downloadProgress[reg.slug];
            return (
              <div key={reg.slug} className="p-4 rounded-2xl border border-slate-200 bg-[#FAF7F2] flex flex-col justify-between space-y-3">
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-900 text-sm">{reg.name}</h4>
                  <p className="text-xs text-slate-600">{reg.description}</p>
                  <p className="text-xs font-semibold text-slate-700">
                    Size: {downloaded ? `${downloaded.size_kb} KB (Saved)` : `~${reg.estimated_size_kb} KB`}
                  </p>
                </div>

                {prog !== undefined && prog < 100 && (
                  <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                    <div className="bg-[#0F4C5C] h-2 transition-all" style={{ width: `${prog}%` }} />
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {downloaded ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenOfflinePkg(downloaded)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#1B6B93]"
                      >
                        <FolderOpen className="w-4 h-4" /> Open Offline
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOfflinePkg(reg.slug)}
                        className="inline-flex items-center justify-center px-3 py-2 min-h-[44px] rounded-xl bg-rose-100 text-rose-800 hover:bg-rose-200 text-xs font-semibold"
                        aria-label={`Delete ${reg.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDownloadRegion(reg)}
                      disabled={!isOnline}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl bg-[#E07A2F] text-white text-xs font-semibold hover:bg-[#cf6b22] disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" /> Download Map Package
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
