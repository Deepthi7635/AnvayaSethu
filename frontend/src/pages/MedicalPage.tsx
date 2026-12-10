import React, { useEffect, useState } from "react";
import { HeartPulse, PhoneCall, MapPin, Clock, AlertCircle, Building2, Tent } from "lucide-react";
import { FacilityRecord } from "../types";
import { api } from "../services/api";
import { getOfflineBundle } from "../services/offlineDb";

interface MedicalPageProps {
  isOnline: boolean;
  userCoords: { lat: number; lon: number } | null;
  onViewOnMap: (facility: FacilityRecord) => void;
}

export const MedicalPage: React.FC<MedicalPageProps> = ({ isOnline, userCoords, onViewOnMap }) => {
  const [items, setItems] = useState<FacilityRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        if (isOnline) {
          const res = await api.getFacilities({
            category: "medical",
            lat: userCoords?.lat,
            lon: userCoords?.lon,
          });
          setItems(res.facilities);
        } else {
          const bundle = await getOfflineBundle();
          setItems(bundle?.medical_facilities || []);
        }
      } catch {
        const bundle = await getOfflineBundle();
        setItems(bundle?.medical_facilities || []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isOnline, userCoords]);

  const hospitals = items.filter((i) => !i.is_temporary_camp && i.category === "hospital");
  const camps = items.filter((i) => i.is_temporary_camp || i.category === "medical_camp");

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-rose-700 text-white flex items-center justify-center">
            <HeartPulse className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#0A2540]">Medical Assistance</h1>
            <p className="text-sm text-slate-600">
              Permanent 24x7 government hospitals and status of festival medical camps.
            </p>
          </div>
        </div>
        <a
          href="tel:108"
          className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-rose-700 text-white font-bold text-sm hover:bg-rose-800 transition"
        >
          <PhoneCall className="w-4 h-4" />
          <span>Call 108 Ambulance</span>
        </a>
      </div>

      <p className="text-xs text-slate-600 px-1">
        Note: Tapping &ldquo;Call 108 Ambulance&rdquo; opens your phone dialler. You must confirm the call in your phone interface.
      </p>

      {loading && <p className="text-sm text-slate-600 px-2">Loading medical facilities...</p>}

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#0A2540] flex items-center gap-2">
          <Building2 className="w-5 h-5 text-[#0F4C5C]" />
          <span>Permanent Government &amp; Referral Hospitals</span>
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {hospitals.map((h) => (
            <article key={h.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold text-[#0A2540] text-base">{h.name}</h3>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                  {h.public_label || "Existing government facility"}
                </span>
              </div>
              <p className="text-sm text-slate-700">{h.description}</p>
              <div className="text-xs text-slate-600 space-y-1">
                <p className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#0F4C5C]" />
                  <span>{h.address} {h.distance_km != null ? `(${h.distance_km} km)` : ""}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#0F4C5C]" />
                  <span>Hours: {h.operating_hours}</span>
                </p>
                <p className="text-slate-500">Source: {h.source}</p>
              </div>
              <button
                type="button"
                onClick={() => onViewOnMap(h)}
                className="w-full py-2.5 min-h-[48px] rounded-xl bg-[#0A2540] text-white text-sm font-semibold hover:bg-[#0F4C5C]"
              >
                View on Map
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#0A2540] flex items-center gap-2">
          <Tent className="w-5 h-5 text-amber-700" />
          <span>Temporary Pushkaralu Medical Camps</span>
        </h2>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" />
          <p>
            Official 2027 temporary medical camp locations and first-aid booth schedules have not yet been announced. AnvayaSethu does not invent temporary camp coordinates.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {camps.map((c) => (
            <article key={c.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold text-[#0A2540] text-base">{c.name}</h3>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                  {c.public_label || "2027 details not yet announced"}
                </span>
              </div>
              <p className="text-sm text-slate-700">{c.description}</p>
              <p className="text-xs text-slate-500">Source: {c.source}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
