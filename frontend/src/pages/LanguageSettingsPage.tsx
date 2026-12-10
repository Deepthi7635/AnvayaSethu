import React, { useEffect, useState } from "react";
import { Check, Volume2, HardDrive, Trash2, Mic } from "lucide-react";
import { LanguagePreference } from "../types";
import { SUPPORTED_LANGUAGES } from "../i18n/languages";
import { getOfflineSynthesisLanguages, isOnDeviceSpeechSupported } from "../hooks/useVoiceRecorder";
import { clearAllOfflineData, getStorageUsage } from "../services/offlineDb";

interface LanguageSettingsPageProps {
  language: LanguagePreference;
  onSelectLanguage: (lang: LanguagePreference) => void;
  onClearOfflineDone: () => void;
}

export const LanguageSettingsPage: React.FC<LanguageSettingsPageProps> = ({
  language,
  onSelectLanguage,
  onClearOfflineDone,
}) => {
  const [storage, setStorage] = useState<{ usedKb: number; quotaMb: number } | null>(null);
  const [deviceVoices, setDeviceVoices] = useState<string[]>([]);
  const [clearedMsg, setClearedMsg] = useState<string | null>(null);

  useEffect(() => {
    getStorageUsage().then(setStorage);
    setDeviceVoices(getOfflineSynthesisLanguages());
  }, []);

  const handleClearCache = async () => {
    await clearAllOfflineData();
    const s = await getStorageUsage();
    setStorage(s);
    onClearOfflineDone();
    setClearedMsg("Cleared offline facility bundle and downloaded map packages.");
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Languages, Offline Voice & Storage</h2>
        <p className="text-sm text-slate-600 hc-muted">
          AnvayaSethu automatically detects your spoken language. You can also set a manual preference or inspect offline device capabilities below.
        </p>
      </div>

      {/* Auto-detect card */}
      <div className="bg-white rounded-2xl p-5 border-2 border-slate-200 flex flex-wrap items-center justify-between gap-3 hc-card">
        <div>
          <h3 className="font-bold text-slate-900">Automatic Language Detection (Recommended)</h3>
          <p className="text-xs text-slate-600">Automatically detects Telugu, Hindi, English, Odia, Tamil, Kannada, Malayalam, Bengali & Marathi.</p>
        </div>
        <button
          type="button"
          onClick={() => onSelectLanguage("auto")}
          className={`px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold ${
            language === "auto" ? "bg-[#0F4C5C] text-white" : "bg-slate-100 text-slate-800"
          }`}
        >
          {language === "auto" ? "Auto-Detect Active" : "Use Auto-Detect"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SUPPORTED_LANGUAGES.map((l) => {
          const active = language === l.code;
          return (
            <div
              key={l.code}
              onClick={() => onSelectLanguage(l.code)}
              className={`rounded-2xl p-5 border-2 cursor-pointer transition space-y-2 hc-card ${
                active ? "bg-[#0F4C5C] text-white border-[#0F4C5C]" : "bg-white text-slate-900 border-slate-200 hover:border-[#1B6B93]"
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold">{l.native}</h3>
                  <p className={`text-xs ${active ? "text-teal-100" : "text-slate-500"}`}>{l.name}</p>
                </div>
                {active && <Check className="w-5 h-5" />}
              </div>
              <div className={`text-xs flex items-start gap-1.5 ${active ? "text-teal-50" : "text-slate-600"}`}>
                <Volume2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{l.offlineVoiceNote}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Offline Capabilities & Storage Management */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4 hc-card">
        <h3 className="font-bold text-slate-900 flex items-center gap-2">
          <Mic className="w-5 h-5 text-[#0F4C5C]" /> Offline Device Speech & Storage
        </h3>
        <div className="text-sm text-slate-700 space-y-1">
          <p>
            <strong>On-device Speech Recognition:</strong>{" "}
            {isOnDeviceSpeechSupported() ? "Supported in this browser (requires device speech pack when offline)." : "Not supported in this browser; text FAQ search works offline."}
          </p>
          <p>
            <strong>On-device TTS Voices Detected:</strong>{" "}
            {deviceVoices.length > 0 ? deviceVoices.slice(0, 8).join(", ") : "None detected yet (cloud gTTS / Bhashini used when online)."}
          </p>
          {storage && (
            <p className="flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-slate-500" />
              <strong>Browser Offline Storage Used:</strong> {storage.usedKb} KB (of ~{storage.quotaMb} MB quota)
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleClearCache}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-rose-100 text-rose-800 hover:bg-rose-200 text-sm font-semibold"
        >
          <Trash2 className="w-4 h-4" /> Clear Offline Cached Data & Maps
        </button>

        {clearedMsg && (
          <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg">
            {clearedMsg}
          </p>
        )}
      </div>
    </div>
  );
};
