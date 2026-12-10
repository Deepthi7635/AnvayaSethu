import React, { useEffect, useState } from "react";
import { LogOut, CheckCircle2, Plus, Trash2, ShieldCheck } from "lucide-react";
import { EmergencyContact, FAQRecord, FacilityRecord, HelpdeskTicket } from "../types";
import { api } from "../services/api";

interface AdminDashboardPageProps {
  token: string;
  user: { name: string; email: string; role: string };
  onLogout: () => void;
}

type AdminTab = "overview" | "tickets" | "facilities" | "faqs" | "contacts";

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({ token, user, onLogout }) => {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [cards, setCards] = useState<Record<string, number>>({});
  const [categoryBreakdown, setCategoryBreakdown] = useState<Array<{ category: string; count: number }>>([]);
  const [langDist, setLangDist] = useState<Array<{ language: string; count: number }>>([]);

  const [tickets, setTickets] = useState<HelpdeskTicket[]>([]);
  const [facilities, setFacilities] = useState<FacilityRecord[]>([]);
  const [faqs, setFaqs] = useState<FAQRecord[]>([]);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Add Facility Form
  const [facName, setFacName] = useState("");
  const [facCat, setFacCat] = useState("drinking_water");
  const [facAddr, setFacAddr] = useState("");
  const [facDesc, setFacDesc] = useState("");
  const [facLat, setFacLat] = useState("17.0052");
  const [facLon, setFacLon] = useState("81.7689");
  const [facSource, setFacSource] = useState("Official Municipal Desk");

  // Add FAQ Form
  const [faqQ, setFaqQ] = useState("");
  const [faqA, setFaqA] = useState("");
  const [faqLang, setFaqLang] = useState("en");

  // Add Emergency Contact Form
  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cType, setCType] = useState("pilgrim_helpdesk");
  const [cDesc, setCDesc] = useState("");

  const loadAll = async () => {
    try {
      const [aRes, tRes, fRes, fqRes, cRes] = await Promise.all([
        api.adminAnalytics(token),
        api.adminListTickets(token),
        api.adminListAllFacilities(token),
        api.getFaqs(),
        api.getEmergencyContacts(),
      ]);
      setCards(aRes.cards);
      setCategoryBreakdown(aRes.category_breakdown || []);
      setLangDist(aRes.charts.language_distribution || []);
      setTickets(tRes.tickets);
      setFacilities(fRes.facilities);
      setFaqs(fqRes.faqs);
      setContacts(cRes.contacts);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAll();
  }, [token]);

  const handleUpdateTicket = async (id: string, status: string) => {
    await api.adminUpdateTicket(token, id, {
      status,
      operator_response: replyDrafts[id] || undefined,
    });
    setStatusMsg(`Ticket updated to ${status}`);
    loadAll();
  };

  const handleCreateFacility = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.adminCreateFacility(token, {
      name: facName,
      facility_category: facCat,
      address: facAddr,
      description: facDesc,
      latitude: parseFloat(facLat),
      longitude: parseFloat(facLon),
      source: facSource,
      verification_status: "verified",
      is_sample: false,
    });
    setFacName("");
    setFacAddr("");
    setFacDesc("");
    setStatusMsg("Verified facility added!");
    loadAll();
  };

  const handleVerifyFacility = async (id: string) => {
    await api.adminUpdateFacility(token, id, { verification_status: "verified", is_sample: false });
    setStatusMsg("Facility marked as verified.");
    loadAll();
  };

  const handleToggleFacilityActive = async (f: FacilityRecord) => {
    await api.adminUpdateFacility(token, f.id, { is_active: !f.is_active });
    setStatusMsg(`Facility ${f.is_active ? "deactivated" : "activated"}.`);
    loadAll();
  };

  const handleDeleteFacility = async (id: string) => {
    await api.adminDeleteFacility(token, id);
    setStatusMsg("Facility deleted.");
    loadAll();
  };

  const handleCreateFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.adminCreateFaq(token, {
      question: faqQ,
      answer: faqA,
      language: faqLang,
      category: "general",
      source: "Admin Portal",
      verification_status: "verified",
      is_sample: false,
    });
    setFaqQ("");
    setFaqA("");
    setStatusMsg("FAQ added!");
    loadAll();
  };

  const handleDeleteFaq = async (id: string) => {
    await api.adminDeleteFaq(token, id);
    setStatusMsg("FAQ deleted.");
    loadAll();
  };

  const handleCreateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.adminCreateEmergencyContact(token, {
      name: cName,
      phone_number: cPhone,
      service_type: cType,
      description: cDesc,
      source: "Admin Portal",
      verification_status: "verified",
      is_sample: false,
    });
    setCName("");
    setCPhone("");
    setCDesc("");
    setStatusMsg("Emergency contact added!");
    loadAll();
  };

  const handleDeleteContact = async (id: string) => {
    await api.adminDeleteEmergencyContact(token, id);
    setStatusMsg("Emergency contact deleted.");
    loadAll();
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">AnvayaSethu Admin & Verification Portal</h2>
          <p className="text-xs text-slate-600">
            Signed in as {user.name} ({user.role})
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold"
        >
          <LogOut className="w-4 h-4" /> Logout
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "overview", label: "Overview & Stats" },
            { id: "tickets", label: `Helpdesk Queue (${tickets.length})` },
            { id: "facilities", label: `Facilities & Ghats (${facilities.length})` },
            { id: "faqs", label: `FAQs (${faqs.length})` },
            { id: "contacts", label: `Emergency Contacts (${contacts.length})` },
          ] as Array<{ id: AdminTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold border transition ${
              tab === t.id
                ? "bg-[#0F4C5C] text-white border-[#0F4C5C]"
                : "bg-white text-slate-800 border-slate-300 hover:border-[#0F4C5C]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{statusMsg}</span>
        </div>
      )}

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total Facilities", value: cards.total_facilities ?? 0 },
              { label: "Pending Helpdesk", value: cards.pending_tickets ?? 0 },
              { label: "Voice Queries", value: cards.voice_queries ?? 0 },
              { label: "Text Queries", value: cards.text_queries ?? 0 },
            ].map((c) => (
              <div key={c.label} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm hc-card">
                <p className="text-xs text-slate-500">{c.label}</p>
                <p className="text-2xl font-bold text-[#0F4C5C] mt-1">{c.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-2 hc-card">
              <h3 className="font-bold text-slate-900 text-sm">Category-wise Facilities</h3>
              {categoryBreakdown.map((item) => (
                <div key={item.category} className="flex items-center justify-between text-xs border-b border-slate-100 py-1.5">
                  <span className="capitalize font-medium">{item.category.replace(/_/g, " ")}</span>
                  <span className="font-bold text-[#0F4C5C]">{item.count}</span>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-2 hc-card">
              <h3 className="font-bold text-slate-900 text-sm">Language Usage Distribution</h3>
              {langDist.length === 0 ? (
                <p className="text-xs text-slate-500">No user queries recorded yet.</p>
              ) : (
                langDist.map((l) => (
                  <div key={l.language} className="flex items-center justify-between text-xs border-b border-slate-100 py-1.5">
                    <span className="uppercase font-bold">{l.language}</span>
                    <span className="font-bold text-[#E07A2F]">{l.count}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "tickets" && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3 hc-card">
          <h3 className="font-bold text-slate-900">Human Helpdesk Escalation Queue</h3>
          {tickets.map((t) => (
            <div key={t.id} className="p-4 rounded-xl border border-slate-200 bg-[#FAF7F2] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#0F4C5C]">{t.ticket_code} • {t.language.toUpperCase()} • {t.category}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-white border font-semibold">{t.status}</span>
              </div>
              <p className="text-sm text-slate-900">{t.query}</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={replyDrafts[t.id] ?? t.operator_response ?? ""}
                  onChange={(e) => setReplyDrafts({ ...replyDrafts, [t.id]: e.target.value })}
                  placeholder="Operator note or response..."
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                />
                {["Assigned", "In progress", "Resolved"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleUpdateTicket(t.id, st)}
                    className="px-3 py-2 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#1B6B93]"
                  >
                    Mark {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "facilities" && (
        <div className="space-y-6">
          <form onSubmit={handleCreateFacility} className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3 hc-card">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add Verified Facility
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required value={facName} onChange={(e) => setFacName(e.target.value)} placeholder="Facility Name" className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <select value={facCat} onChange={(e) => setFacCat(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm">
                <option value="drinking_water">Drinking Water</option>
                <option value="toilet">Toilet</option>
                <option value="parking">Parking</option>
                <option value="hospital">Hospital</option>
                <option value="medical_camp">Medical Camp</option>
                <option value="police">Police Helpdesk</option>
                <option value="bus_stop">Bus Stop</option>
                <option value="railway_station">Railway Station</option>
                <option value="food">Food Facility</option>
                <option value="accommodation">Accommodation</option>
                <option value="lost_and_found">Lost & Found</option>
              </select>
              <input required value={facAddr} onChange={(e) => setFacAddr(e.target.value)} placeholder="Address" className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required value={facSource} onChange={(e) => setFacSource(e.target.value)} placeholder="Source (e.g. Municipal Corp)" className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required value={facLat} onChange={(e) => setFacLat(e.target.value)} placeholder="Latitude" className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required value={facLon} onChange={(e) => setFacLon(e.target.value)} placeholder="Longitude" className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <textarea required rows={2} value={facDesc} onChange={(e) => setFacDesc(e.target.value)} placeholder="Description & services..." className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold">
              Save Verified Facility
            </button>
          </form>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-2 hc-card">
            <h3 className="font-bold text-slate-900">All Facilities & Ghats</h3>
            {facilities.map((f) => (
              <div key={f.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-sm text-slate-900">{f.name}</span>{" "}
                  <span className="text-slate-500">({f.category})</span>
                  <div className="text-slate-600">{f.address} • Source: {f.source}</div>
                </div>
                <div className="flex items-center gap-2">
                  {f.verification_status !== "verified" && (
                    <button type="button" onClick={() => handleVerifyFacility(f.id)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" /> Verify
                    </button>
                  )}
                  <button type="button" onClick={() => handleToggleFacilityActive(f)} className="px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-800 font-semibold">
                    {f.is_active ? "Deactivate" : "Activate"}
                  </button>
                  <button type="button" onClick={() => handleDeleteFacility(f.id)} className="p-1.5 rounded-lg bg-rose-100 text-rose-700">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "faqs" && (
        <div className="space-y-4">
          <form onSubmit={handleCreateFaq} className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3 hc-card">
            <h3 className="font-bold text-slate-900">Add Verified FAQ</h3>
            <input required value={faqQ} onChange={(e) => setFaqQ(e.target.value)} placeholder="Question" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <textarea required rows={2} value={faqA} onChange={(e) => setFaqA(e.target.value)} placeholder="Answer" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <div className="flex gap-2">
              <select value={faqLang} onChange={(e) => setFaqLang(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm">
                <option value="en">English</option>
                <option value="te">Telugu</option>
                <option value="hi">Hindi</option>
              </select>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold">
                Add FAQ
              </button>
            </div>
          </form>
          <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-2 hc-card">
            {faqs.map((fq) => (
              <div key={fq.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-slate-900">{fq.question}</div>
                  <div className="text-slate-600">{fq.answer}</div>
                </div>
                <button type="button" onClick={() => handleDeleteFaq(fq.id)} className="p-1.5 rounded-lg bg-rose-100 text-rose-700">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "contacts" && (
        <div className="space-y-4">
          <form onSubmit={handleCreateContact} className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3 hc-card">
            <h3 className="font-bold text-slate-900">Add Emergency Contact</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input required value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Contact Name" className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required value={cPhone} onChange={(e) => setCPhone(e.target.value)} placeholder="Phone Number" className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <select value={cType} onChange={(e) => setCType(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm">
                <option value="police">Police</option>
                <option value="ambulance">Ambulance</option>
                <option value="medical_helpdesk">Medical Helpdesk</option>
                <option value="fire">Fire & Rescue</option>
                <option value="control_room">Event Control Room</option>
                <option value="pilgrim_helpdesk">General Pilgrim Helpdesk</option>
              </select>
            </div>
            <input required value={cDesc} onChange={(e) => setCDesc(e.target.value)} placeholder="Description" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold">
              Add Emergency Contact
            </button>
          </form>
          <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-2 hc-card">
            {contacts.map((c) => (
              <div key={c.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-slate-900">{c.name}</span> — <span className="font-bold text-rose-700">{c.phone_number}</span>
                </div>
                <button type="button" onClick={() => handleDeleteContact(c.id)} className="p-1.5 rounded-lg bg-rose-100 text-rose-700">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
