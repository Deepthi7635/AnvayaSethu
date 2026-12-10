import React, { useEffect, useState } from "react";
import { Search, MapPin, Clock, Phone, Navigation } from "lucide-react";
import { FacilityRecord } from "../types";
import { api } from "../services/api";
import { getOfflineBundle } from "../services/offlineDb";

interface FacilitiesPageProps {
  isOnline: boolean;
  userCoords: { lat: number; lon: number } | null;
  onRequestLocation: () => void;
  onViewOnMap: (facility: FacilityRecord) => void;
}

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "ghat", label: "Ghats" },
  { id: "hospital", label: "Hospitals" },
  { id: "medical_camp", label: "Medical Camps" },
  { id: "police", label: "Police" },
  { id: "drinking_water", label: "Drinking Water" },
  { id: "toilet", label: "Toilets" },
  { id: "parking", label: "Parking" },
  { id: "bus_stop", label: "Bus Stops" },
  { id: "railway_station", label: "Railway" },
  { id: "food", label: "Food" },
  { id: "accommodation", label: "Stay" },
  { id: "lost_and_found", label: "Lost & Found" },
];

export const FacilitiesPage: React.FC<FacilitiesPageProps> = ({
  isOnline,
  userCoords,
  onRequestLocation,
  onViewOnMap,
}) => {
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<FacilityRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        if (isOnline) {
          const res = await api.getFacilities({
            category,
            q: search,
            lat: userCoords?.lat,
            lon: userCoords?.lon,
          });
          setItems(res.facilities);
        } else {
          const bundle = await getOfflineBundle();
          if (bundle) {
            let all: FacilityRecord[] = [
              ...bundle.ghats,
              ...bundle.medical_facilities,
              ...bundle.police_stations,
              ...bundle.public_facilities,
            ];
            if (category !== "all") {
              all = all.filter((i) => i.category === category || (category === "hospital" && i.category === "medical"));
            }
            if (search.trim()) {
              const q = search.toLowerCase();
              all = all.filter(
                (i) => i.name.toLowerCase().includes(q) || i.address.toLowerCase().includes(q)
              );
            }
            setItems(all);
          }
        }
      } catch {
        setItems([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [category, search, isOnline, userCoords]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Pilgrim Facilities & Services</h2>
          <p className="text-sm text-slate-600 hc-muted">
            Verified & clearly labeled sample schedules, locations, and accessibility details.
          </p>
        </div>
        <button
          type="button"
          onClick={onRequestLocation}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[48px] rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#1B6B93]"
        >
          <Navigation className="w-4 h-4" />
          {userCoords ? "Sorted by Nearest GPS" : "Sort by My GPS Location"}
        </button>
      </div>

      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3 hc-card">
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ghats, hospitals, drinking water, toilets, parking..."
            className="w-full pl-11 pr-4 py-3 min-h-[48px] rounded-xl border border-slate-300 bg-[#FAF7F2] text-base focus:outline-none focus:border-[#0F4C5C]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-3.5 py-2 min-h-[40px] rounded-full text-xs font-semibold border transition ${
                category === c.id
                  ? "bg-[#0F4C5C] text-white border-[#0F4C5C]"
                  : "bg-[#FAF7F2] text-slate-700 border-slate-300 hover:border-[#1B6B93]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading facilities...</p>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-sm text-slate-600">
          No matching facilities found. Try clearing filters or downloading offline data when online.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => (
            <div key={item.id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3 hc-card">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#0F4C5C]/10 text-[#0F4C5C]">
                    {item.category.replace(/_/g, " ")}
                  </span>
                  <h3 className="font-bold text-slate-900 mt-2 text-lg">{item.name}</h3>
                </div>
                {item.distance_km !== undefined && item.distance_km !== null && (
                  <span className="text-xs font-bold text-[#E07A2F] bg-[#E07A2F]/10 px-2.5 py-1 rounded-full shrink-0">
                    {item.distance_km} km
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{item.description}</p>

              <div className="text-xs text-slate-600 space-y-1">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{item.address}</span>
                </div>
                {(item.timings || item.operating_hours) && (
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{item.timings || item.operating_hours}</span>
                  </div>
                )}
                {item.accessibility_notes && (
                  <div className="text-emerald-800 font-semibold">Accessibility: {item.accessibility_notes}</div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                    item.verification_status !== "VERIFIED"
                      ? "bg-amber-50 text-amber-900 border border-amber-200"
                      : "bg-emerald-50 text-emerald-900 border border-emerald-200"
                  }`}
                >
                  {item.public_label || (item.verification_status === "VERIFIED" ? "Officially verified information" : "Information from previous Pushkaralu")} • {(item.last_verified_at || item.last_updated || "").slice(0, 10)}
                </span>
                <div className="flex items-center gap-2">
                  {item.phone && (
                    <a
                      href={`tel:${item.phone}`}
                      className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                    >
                      <Phone className="w-3.5 h-3.5" /> {item.phone}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onViewOnMap(item)}
                    className="px-3.5 py-2 min-h-[40px] rounded-xl bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#1B6B93]"
                  >
                    Show on Map →
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
