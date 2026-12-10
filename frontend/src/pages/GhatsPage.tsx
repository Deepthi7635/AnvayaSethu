import React, { useEffect, useState } from "react";
import { Waves, MapPin, Clock, CheckCircle2, AlertCircle, Navigation } from "lucide-react";
import { FacilityRecord } from "../types";
import { api } from "../services/api";
import { getOfflineBundle } from "../services/offlineDb";

interface GhatsPageProps {
  isOnline: boolean;
  userCoords: { lat: number; lon: number } | null;
  onRequestLocation: () => void;
  onViewOnMap: (facility: FacilityRecord) => void;
}

export const GhatsPage: React.FC<GhatsPageProps> = ({
  isOnline,
  userCoords,
  onRequestLocation,
  onViewOnMap,
}) => {
  const [ghats, setGhats] = useState<FacilityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        if (isOnline) {
          const res = await api.getGhats();
          setGhats(res.ghats);
        } else {
          const bundle = await getOfflineBundle();
          setGhats(bundle?.ghats || []);
        }
      } catch {
        const bundle = await getOfflineBundle();
        if (bundle?.ghats?.length) {
          setGhats(bundle.ghats);
        } else {
          setError("Unable to load ghat information right now. Please try again or check your connection.");
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isOnline]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0A2540] text-white flex items-center justify-center">
              <Waves className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[#0A2540]">Explore Godavari Ghats</h1>
              <p className="text-sm text-slate-600">
                Bathing ghat locations, permanent riverfront facilities, and official 2027 verification status.
              </p>
            </div>
          </div>
          {!userCoords && (
            <button
              type="button"
              onClick={onRequestLocation}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[48px] rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#0A2540]"
            >
              <Navigation className="w-4 h-4" />
              <span>Enable Location</span>
            </button>
          )}
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-sm text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" />
          <p>
            <strong>2027 Bathing Schedules Pending:</strong> Locations below are historical references from previous Godavari Pushkaralu (2015). Official 2027 operational timings and bathing permissions have not yet been announced.
          </p>
        </div>
      </div>

      {loading && <p className="text-slate-600 text-sm px-2">Loading ghat directory...</p>}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">{error}</div>
      )}

      {!loading && !error && ghats.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-slate-600">
          No ghat records available offline yet. Connect once to download pilgrim data.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {ghats.map((g) => (
          <article key={g.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="text-lg font-bold text-[#0A2540]">{g.name}</h2>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${
                    g.verification_status === "VERIFIED"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-amber-50 text-amber-800 border border-amber-200"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {g.public_label || (g.verification_status === "VERIFIED" ? "Officially verified information" : "Information from previous Pushkaralu")}
                </span>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{g.description}</p>

              <div className="text-xs text-slate-600 space-y-1.5 pt-1">
                <p className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 shrink-0 text-[#0F4C5C] mt-0.5" />
                  <span>{g.address} ({g.latitude.toFixed(4)}, {g.longitude.toFixed(4)})</span>
                </p>
                <p className="flex items-start gap-2">
                  <Clock className="w-4 h-4 shrink-0 text-[#0F4C5C] mt-0.5" />
                  <span><strong>Timings:</strong> {g.timings || "2027 details not yet announced"}</span>
                </p>
                {g.services_available && (
                  <p><strong>Facilities:</strong> {g.services_available}</p>
                )}
                <p className="text-slate-500">
                  <strong>Source:</strong> {g.source} {g.applicable_year ? `(${g.applicable_year})` : ""}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onViewOnMap(g)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[48px] rounded-xl bg-[#0A2540] text-white text-sm font-semibold hover:bg-[#0F4C5C] transition"
            >
              <MapPin className="w-4 h-4" />
              <span>View on Map &amp; Directions</span>
            </button>
          </article>
        ))}
      </div>
    </div>
  );
};
