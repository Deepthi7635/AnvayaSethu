import React from "react";
import { Wifi, WifiOff, RefreshCw, CheckCircle2 } from "lucide-react";

interface OfflineBannerProps {
  isOnline: boolean;
  hasOfflineData: boolean;
  lastSyncedAt: string | null;
  downloading: boolean;
  onDownloadOffline: () => void;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  isOnline,
  hasOfflineData,
  lastSyncedAt,
  downloading,
  onDownloadOffline,
}) => {
  return (
    <div
      className={`px-4 py-2.5 text-sm flex flex-wrap items-center justify-between gap-2 border-b ${
        isOnline
          ? "bg-emerald-50 border-emerald-200 text-emerald-950"
          : "bg-amber-100 border-amber-300 text-amber-950"
      }`}
    >
      <div className="flex items-center gap-2 font-semibold">
        {isOnline ? (
          <>
            <Wifi className="w-5 h-5 text-emerald-700" />
            <span className="px-2 py-0.5 rounded bg-emerald-700 text-white text-xs tracking-wide">ONLINE</span>
            <span className="font-normal text-xs md:text-sm">Voice AI, live maps & sync active</span>
          </>
        ) : (
          <>
            <WifiOff className="w-5 h-5 text-amber-800" />
            <span className="px-2 py-0.5 rounded bg-amber-800 text-white text-xs tracking-wide">OFFLINE</span>
            <span className="font-normal text-xs md:text-sm">
              {hasOfflineData
                ? "Using saved offline FAQs, facilities, emergency contacts & downloaded maps."
                : "Offline without cached data. Emergency calling (tel:) still works on mobile."}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-3">
        {lastSyncedAt && (
          <span className="hidden sm:inline-flex items-center gap-1 text-xs opacity-80">
            <CheckCircle2 className="w-3.5 h-3.5" /> Saved: {new Date(lastSyncedAt).toLocaleString()}
          </span>
        )}
        {isOnline && (
          <button
            type="button"
            onClick={onDownloadOffline}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-lg bg-[#0F4C5C] text-white hover:bg-[#1B6B93] text-xs font-semibold disabled:opacity-60 transition"
          >
            <RefreshCw className={`w-4 h-4 ${downloading ? "animate-spin" : ""}`} />
            {downloading ? "Saving..." : hasOfflineData ? "Update Offline Data" : "Download Offline Data"}
          </button>
        )}
      </div>
    </div>
  );
};
