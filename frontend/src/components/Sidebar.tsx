import React from "react";
import {
  Home,
  Mic,
  Waves,
  Building2,
  HeartPulse,
  PhoneCall,
  UserSearch,
  Headphones,
  Info,
  Globe,
  Map as MapIcon,
  ShieldCheck,
  X,
  Download,
  Contrast,
  Type,
} from "lucide-react";
import { PageRoute, TextScale } from "../types";

interface SidebarProps {
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
  textScale: TextScale;
  onCycleTextScale: () => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

const NAV_ITEMS: Array<{ id: PageRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "voice", label: "Ask AnvayaSethu", icon: Mic },
  { id: "ghats", label: "Explore Ghats", icon: Waves },
  { id: "facilities", label: "Nearby Facilities", icon: Building2 },
  { id: "maps", label: "Interactive Maps", icon: MapIcon },
  { id: "medical", label: "Medical Assistance", icon: HeartPulse },
  { id: "emergency", label: "Emergency Help", icon: PhoneCall },
  { id: "missing", label: "Missing Child / Lost & Found", icon: UserSearch },
  { id: "helpdesk", label: "Helpdesk", icon: Headphones },
  { id: "about", label: "About", icon: Info },
  { id: "languages", label: "Language & Accessibility", icon: Globe },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  highContrast,
  onToggleHighContrast,
  textScale,
  onCycleTextScale,
  canInstallPwa,
  onInstallPwa,
}) => {
  const handleNav = (page: PageRoute) => {
    onNavigate(page);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 z-40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-72 bg-[#0A2540] text-white flex flex-col border-r border-slate-800 transition-transform duration-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
        aria-label="Primary Navigation"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <p className="text-lg font-bold tracking-tight text-white">AnvayaSethu</p>
            <p className="text-xs text-teal-200 leading-snug">
              Your Multilingual Companion for a Safe Pilgrimage
            </p>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-2 rounded-lg hover:bg-white/10 min-w-[48px] min-h-[48px] flex items-center justify-center"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id || (item.id === "voice" && currentPage === "chat");
            const isEmergency = item.id === "emergency";
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[48px] rounded-xl text-left text-sm font-medium transition ${
                  active
                    ? "bg-[#0F4C5C] text-white ring-1 ring-teal-400/50"
                    : isEmergency
                    ? "text-rose-200 hover:bg-rose-950/60"
                    : "text-slate-200 hover:bg-white/10"
                }`}
                aria-current={active ? "page" : undefined}
              >
                <Icon className={`w-5 h-5 shrink-0 ${isEmergency ? "text-rose-400" : "text-teal-300"}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2 bg-[#071B30]">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCycleTextScale}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 min-h-[48px] rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold"
              aria-label="Cycle text size"
            >
              <Type className="w-4 h-4" />
              <span>{textScale === "normal" ? "A" : textScale === "large" ? "A+" : "A++"}</span>
            </button>
            <button
              type="button"
              onClick={onToggleHighContrast}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 min-h-[48px] rounded-lg text-xs font-semibold ${
                highContrast ? "bg-teal-600 text-white" : "bg-white/10 hover:bg-white/15"
              }`}
              aria-label="Toggle high contrast"
            >
              <Contrast className="w-4 h-4" />
              <span>Contrast</span>
            </button>
          </div>

          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 min-h-[48px] rounded-lg bg-teal-700 hover:bg-teal-600 text-xs font-semibold"
            >
              <Download className="w-4 h-4" />
              <span>Install App (PWA)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNav("admin")}
            className={`w-full flex items-center gap-2 px-3 py-2 min-h-[48px] rounded-lg text-xs font-medium ${
              currentPage === "admin" ? "bg-[#0F4C5C] text-white" : "text-slate-300 hover:bg-white/10"
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-teal-300" />
            <span>Official Admin Portal</span>
          </button>
        </div>
      </aside>
    </>
  );
};
