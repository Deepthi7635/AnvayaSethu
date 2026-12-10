import React from "react";
import { Info, ShieldCheck, Globe, WifiOff, Database } from "lucide-react";

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0A2540] text-white flex items-center justify-center">
            <Info className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#0A2540]">About AnvayaSethu</h1>
            <p className="text-sm text-slate-600">Your Multilingual Companion for a Safe Pilgrimage</p>
          </div>
        </div>
        <p className="text-sm text-slate-700 leading-relaxed">
          AnvayaSethu is a multilingual voice and text digital-service platform designed for Godavari Pushkaralu 2027 pilgrims. It connects pilgrims with verified permanent government facilities, historical ghat references, emergency helplines, and human helpdesk coordinators.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <h2 className="font-bold text-[#0A2540] flex items-center gap-2">
            <Database className="w-5 h-5 text-[#0F4C5C]" />
            <span>Data Accuracy &amp; Transparency</span>
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Every record clearly indicates whether it is an <strong>Existing government facility</strong>, <strong>Information from previous Pushkaralu (2015)</strong>, or <strong>2027 details not yet announced</strong>. Unannounced 2027 schedules and temporary camp locations are never fabricated.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <h2 className="font-bold text-[#0A2540] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0F4C5C]" />
            <span>Missing-Person Privacy</span>
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Missing-child and lost-person reports are encrypted at rest and restricted to authorized helpdesk and police coordinators with full audit logging. Sensitive details are never exposed in public search.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <h2 className="font-bold text-[#0A2540] flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#0F4C5C]" />
            <span>Multilingual Access</span>
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Tested support for Telugu, Hindi, English, Tamil, and Odia, with automatic language detection and extended support for Kannada, Malayalam, Bengali, and Marathi.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <h2 className="font-bold text-[#0A2540] flex items-center gap-2">
            <WifiOff className="w-5 h-5 text-[#0F4C5C]" />
            <span>Offline-First Design</span>
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Installable as a PWA with IndexedDB caching for ghats, permanent hospitals, emergency contacts, FAQs, and region vector maps. Live OSRM routing and cloud speech require internet connectivity.
          </p>
        </div>
      </div>
    </div>
  );
};
