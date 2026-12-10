import React, { useEffect, useState } from "react";
import { PhoneCall, ShieldAlert, Search, CheckCircle2, AlertTriangle, PhoneIncoming, Users } from "lucide-react";
import { EmergencyContact, LanguageCode, LanguagePreference } from "../types";
import { api } from "../services/api";
import { getOfflineBundle, queuePendingHelpdesk } from "../services/offlineDb";
import { SUPPORTED_LANGUAGES } from "../i18n/languages";

interface EmergencyPageProps {
  language: LanguagePreference;
  isOnline: boolean;
}

export const EmergencyPage: React.FC<EmergencyPageProps> = ({ language, isOnline }) => {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [sosDesc, setSosDesc] = useState("");
  const [sosResult, setSosResult] = useState<string | null>(null);

  const [volunteerQuery, setVolunteerQuery] = useState("");
  const [volunteerLang, setVolunteerLang] = useState(language === "auto" ? "te" : language);
  const [volunteerResult, setVolunteerResult] = useState<string | null>(null);

  const [telephonyReady, setTelephonyReady] = useState<boolean | null>(null);
  const [telephonyProvider, setTelephonyProvider] = useState("twilio");
  const [callbackNumber, setCallbackNumber] = useState("");
  const [callbackConfirmed, setCallbackConfirmed] = useState(false);
  const [callbackStatus, setCallbackStatus] = useState<string | null>(null);

  const [reportType, setReportType] = useState("missing_person");
  const [subjectDesc, setSubjectDesc] = useState("");
  const [lastSeen, setLastSeen] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [reporterPhone, setReporterPhone] = useState("");
  const [lnfResult, setLnfResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        if (isOnline) {
          const [cRes, sRes] = await Promise.all([api.getEmergencyContacts(), api.getIntegrationStatus()]);
          setContacts(cRes.contacts);
          setTelephonyReady(sRes.telephony.ready);
          setTelephonyProvider(sRes.telephony.provider);
        } else {
          const bundle = await getOfflineBundle();
          if (bundle) setContacts(bundle.emergency_contacts);
        }
      } catch {
        const bundle = await getOfflineBundle();
        if (bundle) setContacts(bundle.emergency_contacts);
      }
    };
    load();
  }, [isOnline]);

  const handleSos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sosDesc.trim()) return;
    setError(null);
    if (!isOnline) {
      await queuePendingHelpdesk({
        id: `sos-${Date.now()}`,
        query: `[OFFLINE SOS] ${sosDesc}`,
        language: language === "auto" ? "en" : language,
        category: "emergency",
        created_at: new Date().toISOString(),
      });
      setSosResult("Offline: Emergency request queued for sync. Please tap a Call Now button above (112 / 108 / 100) immediately!");
      setSosDesc("");
      return;
    }
    try {
      const res = await api.triggerSos(sosDesc, language === "auto" ? "en" : language);
      setSosResult(`Ticket ${res.ticket.ticket_code} created for human helpdesk. ${res.notice}`);
      setSosDesc("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "SOS escalation failed.");
    }
  };

  const handleVolunteerRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!volunteerQuery.trim()) return;
    setError(null);
    if (!isOnline) {
      await queuePendingHelpdesk({
        id: `vol-${Date.now()}`,
        query: volunteerQuery,
        language: volunteerLang,
        category: "general",
        created_at: new Date().toISOString(),
      });
      setVolunteerResult("Offline: Your volunteer request has been saved and will automatically sync when internet returns.");
      setVolunteerQuery("");
      return;
    }
    try {
      const res = await api.createHelpdeskTicket({
        query: volunteerQuery,
        language: volunteerLang,
        category: "general",
      });
      setVolunteerResult(`Human volunteer request submitted! Ticket Code: ${res.ticket.ticket_code} (Status: ${res.ticket.status})`);
      setVolunteerQuery("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit volunteer request.");
    }
  };

  const handleOutboundCallback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callbackNumber.trim()) return;
    setCallbackStatus(null);
    try {
      const res = await api.requestOutboundCall(
        callbackNumber,
        language === "auto" ? "en" : language,
        callbackConfirmed
      );
      if (res.initiated) {
        setCallbackStatus("Outbound AI voice call initiated! Please answer your phone.");
      } else {
        setCallbackStatus(res.error || "Telephony provider awaiting setup.");
      }
    } catch (err) {
      setCallbackStatus(err instanceof Error ? err.message : "Telephony provider awaiting credential setup.");
    }
  };

  const handleLostFound = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isOnline) {
      setError("Submitting a Lost & Found report requires internet. Please call 112 / 1098 directly.");
      return;
    }
    try {
      const res = await api.submitLostAndFound({
        report_type: reportType,
        subject_description: subjectDesc,
        last_seen_location: lastSeen,
        reporter_name: reporterName,
        reporter_phone: reporterPhone,
        language: language === "auto" ? "en" : language,
      });
      setLnfResult(`${res.message} (Ticket: ${res.ticket_code})`);
      setSubjectDesc("");
      setLastSeen("");
      setReporterName("");
      setReporterPhone("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit Lost & Found report.");
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-8">
      {/* One-Tap Emergency Helplines */}
      <section className="bg-rose-50 border-2 border-rose-300 rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <ShieldAlert className="w-8 h-8 text-rose-600" />
          <div>
            <h2 className="text-2xl font-bold text-rose-950">One-Tap Emergency Calling</h2>
            <p className="text-sm text-rose-800">
              Tap <strong>Call Now</strong> on mobile to open your phone dialler immediately. On desktop, dial the displayed number on your phone.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {contacts.map((c) => (
            <div key={c.id} className="bg-white rounded-2xl p-4 border-2 border-rose-200 flex flex-col justify-between space-y-3 shadow-sm hc-card">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                    {c.service_type.replace(/_/g, " ")}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      c.verification_status !== "VERIFIED"
                        ? "bg-amber-100 text-amber-900"
                        : "bg-emerald-100 text-emerald-900"
                    }`}
                  >
                    {c.verification_status === "VERIFIED" ? "Officially verified" : "Awaiting confirmation"}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 mt-1 text-base">{c.name}</h3>
                <p className="text-xs text-slate-600 mt-1">{c.description}</p>
                <p className="text-[11px] text-slate-500 mt-1">Source: {c.source}</p>
              </div>
              <a
                href={`tel:${c.phone_number}`}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 min-h-[52px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-base shadow transition"
              >
                <PhoneCall className="w-5 h-5" /> Call Now: {c.phone_number}
              </a>
            </div>
          ))}
        </div>
      </section>

      {error && (
        <div className="p-4 rounded-xl bg-rose-100 border border-rose-300 text-rose-900 text-sm flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* AI Phone Call Integration Status + Human Volunteer Request */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Request Human Volunteer */}
        <section className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 hc-card">
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-[#0F4C5C]" />
            <h3 className="text-lg font-bold text-slate-900">Request Human Helpdesk Volunteer</h3>
          </div>
          <p className="text-xs text-slate-600">
            Need human assistance in your language? Submit your question and our helpdesk operators will respond. Works offline via automatic sync.
          </p>
          <form onSubmit={handleVolunteerRequest} className="space-y-3">
            <select
              value={volunteerLang}
              onChange={(e) => setVolunteerLang(e.target.value as LanguageCode)}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm font-medium"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  Language: {l.native} ({l.name})
                </option>
              ))}
            </select>
            <textarea
              required
              rows={3}
              value={volunteerQuery}
              onChange={(e) => setVolunteerQuery(e.target.value)}
              placeholder="Write your question or assistance needed..."
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0F4C5C]"
            />
            <button
              type="submit"
              className="w-full py-3 min-h-[48px] rounded-xl bg-[#0F4C5C] hover:bg-[#1B6B93] text-white font-semibold text-sm"
            >
              Submit Volunteer Request
            </button>
          </form>
          {volunteerResult && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{volunteerResult}</span>
            </div>
          )}
        </section>

        {/* AI Phone Assistant & Outbound Callback */}
        <section className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 hc-card">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PhoneIncoming className="w-6 h-6 text-[#E07A2F]" />
              <h3 className="text-lg font-bold text-slate-900">AI Phone Call Assistant</h3>
            </div>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                telephonyReady ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"
              }`}
            >
              {telephonyReady ? `${telephonyProvider.toUpperCase()} Ready` : "Awaiting Provider Credentials"}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Supports incoming Twilio & Exotel voice webhooks (`/api/integrations/telephony/twilio/voice` and `/exotel/voice`) with multilingual speech recognition & human escalation.
          </p>

          <form onSubmit={handleOutboundCallback} className="space-y-3">
            <input
              type="tel"
              required
              value={callbackNumber}
              onChange={(e) => setCallbackNumber(e.target.value)}
              placeholder="Your phone number (e.g. +919876543210)"
              className="w-full px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm"
            />
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={callbackConfirmed}
                onChange={(e) => setCallbackConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4"
              />
              <span>I explicitly request and confirm an outbound AnvayaSethu AI voice call to this number.</span>
            </label>
            <button
              type="submit"
              disabled={!callbackConfirmed || !callbackNumber.trim()}
              className="w-full py-3 min-h-[48px] rounded-xl bg-[#E07A2F] hover:bg-[#cf6b22] text-white font-semibold text-sm disabled:opacity-50"
            >
              Request Confirmed AI Callback
            </button>
          </form>
          {callbackStatus && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
              {callbackStatus}
            </div>
          )}
        </section>
      </div>

      {/* SOS & Lost-Found */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 hc-card">
          <h3 className="text-lg font-bold text-slate-900">Critical SOS Escalation</h3>
          <form onSubmit={handleSos} className="space-y-3">
            <textarea
              required
              rows={3}
              value={sosDesc}
              onChange={(e) => setSosDesc(e.target.value)}
              placeholder="Describe the emergency and exact ghat/gate location..."
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-rose-500"
            />
            <button
              type="submit"
              className="w-full py-3 min-h-[48px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm"
            >
              Send Critical SOS Ticket
            </button>
          </form>
          {sosResult && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{sosResult}</span>
            </div>
          )}
        </section>

        <section className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 hc-card">
          <div className="flex items-center gap-2">
            <Search className="w-5 h-5 text-[#E07A2F]" />
            <h3 className="text-lg font-bold text-slate-900">Lost & Found Report</h3>
          </div>
          <form onSubmit={handleLostFound} className="space-y-3">
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm"
            >
              <option value="missing_person">Missing Person / Child</option>
              <option value="found_person">Found Person / Child</option>
              <option value="lost_item">Lost Belonging</option>
              <option value="found_item">Found Belonging</option>
            </select>
            <textarea
              required
              rows={2}
              value={subjectDesc}
              onChange={(e) => setSubjectDesc(e.target.value)}
              placeholder="Description (clothing, age, item details)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              required
              type="text"
              value={lastSeen}
              onChange={(e) => setLastSeen(e.target.value)}
              placeholder="Last seen ghat / landmark"
              className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Your name"
                className="px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm"
              />
              <input
                required
                type="tel"
                value={reporterPhone}
                onChange={(e) => setReporterPhone(e.target.value)}
                placeholder="Phone number"
                className="px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 min-h-[48px] rounded-xl bg-[#0F4C5C] hover:bg-[#1B6B93] text-white font-semibold text-sm"
            >
              Submit Lost & Found Report
            </button>
          </form>
          {lnfResult && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
              {lnfResult}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
