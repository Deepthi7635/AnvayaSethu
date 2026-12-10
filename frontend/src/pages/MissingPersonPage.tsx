import React, { useState } from "react";
import { UserSearch, PhoneCall, ShieldAlert, CheckCircle2, Lock } from "lucide-react";
import { LanguagePreference } from "../types";
import { api } from "../services/api";

interface MissingPersonPageProps {
  language: LanguagePreference;
  isOnline: boolean;
}

export const MissingPersonPage: React.FC<MissingPersonPageProps> = ({ language, isOnline }) => {
  const [reportType, setReportType] = useState<"missing_child" | "missing_person" | "lost_item" | "found_item">("missing_child");
  const [personName, setPersonName] = useState("");
  const [ageGroup, setAgeGroup] = useState("");
  const [itemCategory, setItemCategory] = useState("belongings");
  const [subjectDesc, setSubjectDesc] = useState("");
  const [lastSeen, setLastSeen] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [reporterPhone, setReporterPhone] = useState("");
  const [contactPref, setContactPref] = useState("helpdesk_only");
  const [submitting, setSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isMissingPerson = reportType === "missing_child" || reportType === "missing_person";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResultMsg(null);
    if (!isOnline) {
      setError("Submitting a missing-person or lost-and-found report requires internet connectivity. Please call 112 or 1098 directly or visit the nearest Police Station.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.submitLostAndFound({
        report_type: reportType,
        subject_description: subjectDesc,
        last_seen_location: lastSeen,
        reporter_name: reporterName,
        reporter_phone: reporterPhone,
        language: language === "auto" ? "en" : language,
        ...(isMissingPerson ? { person_name: personName, age_group: ageGroup } : { item_category: itemCategory, contact_preference: contactPref }),
      } as Parameters<typeof api.submitLostAndFound>[0]);
      setResultMsg(`Reference ${res.ticket_code}: ${res.message}`);
      setPersonName("");
      setAgeGroup("");
      setSubjectDesc("");
      setLastSeen("");
      setReporterName("");
      setReporterPhone("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit report. Please call 112 or 1098 directly.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0A2540] text-white flex items-center justify-center">
            <UserSearch className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#0A2540]">Missing Child &amp; Lost and Found</h1>
            <p className="text-sm text-slate-600">
              Guided emergency steps and privacy-protected reporting for separated pilgrims and belongings.
            </p>
          </div>
        </div>

        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-2">
          <p className="font-bold text-rose-900 flex items-center gap-2 text-sm">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <span>Immediate Steps for a Missing Child or Elderly Person</span>
          </p>
          <ol className="list-decimal list-inside text-sm text-rose-900 space-y-1">
            <li>Stay calm and remain near the nearest visible landmark or Police Helpdesk.</li>
            <li>Call <strong>112</strong> (National Emergency) or <strong>1098</strong> (Childline India) immediately.</li>
            <li>Do not post a child&rsquo;s name, photograph, or phone number on public social media.</li>
          </ol>
          <div className="flex flex-wrap gap-3 pt-2">
            <a href="tel:112" className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[48px] rounded-xl bg-rose-700 text-white text-sm font-bold hover:bg-rose-800">
              <PhoneCall className="w-4 h-4" />
              <span>Call 112 Emergency</span>
            </a>
            <a href="tel:1098" className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[48px] rounded-xl bg-[#0A2540] text-white text-sm font-bold hover:bg-[#0F4C5C]">
              <PhoneCall className="w-4 h-4" />
              <span>Call 1098 Childline</span>
            </a>
          </div>
          <p className="text-xs text-rose-800">
            Note: Tapping a call button opens your phone dialler; you must confirm the call on your device.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-bold text-[#0A2540]">Protected Report Submission</h2>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
            <Lock className="w-3.5 h-3.5" />
            <span>Encrypted &amp; Restricted to Authorized Staff</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: "missing_child", label: "Missing Child" },
            { id: "missing_person", label: "Missing Adult" },
            { id: "lost_item", label: "Lost Item" },
            { id: "found_item", label: "Found Item" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setReportType(opt.id as typeof reportType)}
              className={`py-2.5 px-3 min-h-[48px] rounded-xl text-sm font-semibold border transition ${
                reportType === opt.id
                  ? "bg-[#0A2540] text-white border-[#0A2540]"
                  : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {isMissingPerson ? (
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Person / Child Name (Protected)</label>
              <input
                type="text"
                required
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl border border-slate-300 text-sm"
                placeholder="Full name or nickname"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Approximate Age</label>
              <input
                type="text"
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl border border-slate-300 text-sm"
                placeholder="e.g., 7 years / 68 years"
              />
            </div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Item Category</label>
              <select
                value={itemCategory}
                onChange={(e) => setItemCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="belongings">Bag / Luggage</option>
                <option value="phone">Mobile Phone</option>
                <option value="documents">ID / Documents</option>
                <option value="wallet">Wallet / Purse</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Contact Preference</label>
              <select
                value={contactPref}
                onChange={(e) => setContactPref(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="helpdesk_only">Helpdesk Coordinator Only</option>
                <option value="phone_call">Phone Call</option>
                <option value="sms">SMS Notification</option>
              </select>
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">
            {isMissingPerson ? "Clothing & Identifying Description" : "Item Description"}
          </label>
          <textarea
            required
            rows={3}
            value={subjectDesc}
            onChange={(e) => setSubjectDesc(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            placeholder={isMissingPerson ? "Clothing color, height, languages spoken..." : "Color, brand, distinguishing marks..."}
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">Last Seen Area / Ghat</label>
          <input
            type="text"
            required
            value={lastSeen}
            onChange={(e) => setLastSeen(e.target.value)}
            className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl border border-slate-300 text-sm"
            placeholder="e.g., Near Pushkar Ghat Road / Railway Station"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Your Name</label>
            <input
              type="text"
              required
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Your Phone Number (Kept Private)</label>
            <input
              type="tel"
              required
              value={reporterPhone}
              onChange={(e) => setReporterPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl border border-slate-300 text-sm"
              placeholder="+91..."
            />
          </div>
        </div>

        {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">{error}</div>}
        {resultMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-start gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{resultMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto px-6 py-3 min-h-[48px] rounded-xl bg-[#0A2540] text-white font-semibold text-sm hover:bg-[#0F4C5C] disabled:opacity-50"
        >
          {submitting ? "Submitting Securely..." : "Submit Protected Report"}
        </button>
      </form>
    </div>
  );
};
