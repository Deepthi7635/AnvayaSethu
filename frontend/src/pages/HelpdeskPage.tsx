import React, { useState } from "react";
import { Headphones, Send, CheckCircle2, PhoneIncoming } from "lucide-react";
import { LanguagePreference } from "../types";
import { api } from "../services/api";
import { queuePendingHelpdesk } from "../services/offlineDb";
import { SUPPORTED_LANGUAGES } from "../i18n/languages";

interface HelpdeskPageProps {
  language: LanguagePreference;
  isOnline: boolean;
}

export const HelpdeskPage: React.FC<HelpdeskPageProps> = ({ language, isOnline }) => {
  const [query, setQuery] = useState("");
  const [reqLang, setReqLang] = useState(language === "auto" ? "te" : language);
  const [category, setCategory] = useState("general");
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [callbackNum, setCallbackNum] = useState("");
  const [callbackConfirmed, setCallbackConfirmed] = useState(false);
  const [callbackMsg, setCallbackMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setError(null);
    setResult(null);

    if (!isOnline) {
      await queuePendingHelpdesk({
        id: `hd-${Date.now()}`,
        query,
        language: reqLang,
        category,
        created_at: new Date().toISOString(),
      });
      setResult("Offline: Your helpdesk request has been saved locally and will sync automatically when internet returns.");
      setQuery("");
      return;
    }

    try {
      const res = await api.createHelpdeskTicket({ query, language: reqLang, category });
      setResult(`Helpdesk Ticket ${res.ticket.ticket_code} created. A coordinator will review your request.`);
      setQuery("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit helpdesk request.");
    }
  };

  const handleCallback = async (e: React.FormEvent) => {
    e.preventDefault();
    setCallbackMsg(null);
    if (!callbackConfirmed) {
      setCallbackMsg("Please check the confirmation box before requesting a callback.");
      return;
    }
    try {
      const res = await api.requestOutboundCall(callbackNum, reqLang, true);
      setCallbackMsg(res.initiated ? "Callback request initiated." : res.error || "Telephony callback is awaiting provider setup.");
    } catch (err) {
      setCallbackMsg(err instanceof Error ? err.message : "Telephony callback is awaiting provider setup.");
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-[#0A2540] text-white flex items-center justify-center">
          <Headphones className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#0A2540]">Pilgrim Helpdesk</h1>
          <p className="text-sm text-slate-600">
            Escalate unanswered questions or special assistance needs to a human helpdesk coordinator.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-[#0A2540]">Submit a Helpdesk Request</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Preferred Language</label>
            <select
              value={reqLang}
              onChange={(e) => setReqLang(e.target.value as typeof reqLang)}
              className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl border border-slate-300 text-sm bg-white"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.name} ({l.native})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="general">General Pilgrim Guidance</option>
              <option value="accessibility">Elderly / Wheelchair Assistance</option>
              <option value="medical">Medical Guidance</option>
              <option value="transport">Transport &amp; Routes</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">How can our helpdesk team assist you?</label>
          <textarea
            required
            rows={4}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            placeholder="Describe your question or assistance need..."
          />
        </div>

        {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">{error}</div>}
        {result && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-start gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{result}</span>
          </div>
        )}

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#0A2540] text-white font-semibold text-sm hover:bg-[#0F4C5C]"
        >
          <Send className="w-4 h-4" />
          <span>Send to Helpdesk</span>
        </button>
      </form>

      <form onSubmit={handleCallback} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-[#0A2540] flex items-center gap-2">
          <PhoneIncoming className="w-5 h-5 text-[#0F4C5C]" />
          <span>Request Voice Callback (Optional)</span>
        </h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="tel"
            required
            value={callbackNum}
            onChange={(e) => setCallbackNum(e.target.value)}
            className="flex-1 px-3.5 py-2.5 min-h-[48px] rounded-xl border border-slate-300 text-sm"
            placeholder="+91 98765 43210"
          />
          <button
            type="submit"
            disabled={!isOnline}
            className="px-5 py-2.5 min-h-[48px] rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#0A2540] disabled:opacity-50"
          >
            Request Callback
          </button>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={callbackConfirmed}
            onChange={(e) => setCallbackConfirmed(e.target.checked)}
            className="w-4 h-4"
          />
          <span>I explicitly confirm requesting an automated/helpdesk callback to this number.</span>
        </label>
        {callbackMsg && <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3">{callbackMsg}</p>}
      </form>
    </div>
  );
};
