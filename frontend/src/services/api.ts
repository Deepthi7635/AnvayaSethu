import {
  ChatMessage,
  Conversation,
  DownloadedMapPackage,
  EmergencyContact,
  FAQRecord,
  FacilityRecord,
  HelpdeskTicket,
  MapRegion,
  OfflineBundle,
} from "../types";

const RAW_API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || "")
  .trim()
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");
const API_BASE = RAW_API_ORIGIN ? `${RAW_API_ORIGIN}/api` : "/api";

export function resolveApiUrl(path?: string | null): string {
  if (!path) return "";
  if (/^https?:\/\//i.test(path) || path.startsWith("blob:")) return path;
  if (RAW_API_ORIGIN && path.startsWith("/")) {
    return `${RAW_API_ORIGIN}${path}`;
  }
  return path;
}

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  health: () => requestJson<{ status: string; ai_provider: string; stt_provider: string; tts_provider: string }>("/health"),

  listConversations: () => requestJson<{ conversations: Conversation[] }>("/conversations"),
  createConversation: (language: string, title?: string) =>
    requestJson<{ conversation: Conversation }>("/conversations", {
      method: "POST",
      body: JSON.stringify({ language, title }),
    }),
  getConversation: (id: string) => requestJson<{ conversation: Conversation }>(`/conversations/${id}`),
  deleteConversation: (id: string) => requestJson<{ deleted: boolean }>(`/conversations/${id}`, { method: "DELETE" }),

  sendChat: (payload: {
    message: string;
    language: string;
    conversation_id?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  }) =>
    requestJson<{
      conversation_id: string;
      detected_language: string;
      language_confidence: number;
      low_language_confidence: boolean;
      user_message: ChatMessage;
      assistant_message: ChatMessage;
      escalate_recommended: boolean;
      ai_mode: string;
    }>("/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  regenerateMessage: (msgId: string) =>
    requestJson<{ assistant_message: ChatMessage }>(`/messages/${msgId}/regenerate`, { method: "POST" }),

  sendVoiceQuery: (formData: FormData) =>
    requestJson<{
      conversation_id: string;
      transcript: string;
      detected_language: string;
      language_confidence: number;
      low_language_confidence: boolean;
      stt_provider: string;
      user_message: ChatMessage;
      assistant_message: ChatMessage;
      audio_generated: boolean;
      tts_error?: string | null;
      escalate_recommended: boolean;
    }>("/voice/query", {
      method: "POST",
      body: formData,
    }),

  synthesizeText: (text: string, language: string) =>
    requestJson<{ audio_generated: boolean; audio: ChatMessage["audio"] }>("/voice/synthesize", {
      method: "POST",
      body: JSON.stringify({ text, language }),
    }),

  getGhats: () => requestJson<{ ghats: FacilityRecord[]; demo_disclaimer: string }>("/ghats"),
  getFacilities: (params?: { category?: string; q?: string; lat?: number; lon?: number }) => {
    const sp = new URLSearchParams();
    if (params?.category) sp.set("category", params.category);
    if (params?.q) sp.set("q", params.q);
    if (params?.lat !== undefined) sp.set("lat", String(params.lat));
    if (params?.lon !== undefined) sp.set("lon", String(params.lon));
    const qs = sp.toString();
    return requestJson<{ facilities: FacilityRecord[]; count: number }>(`/facilities${qs ? `?${qs}` : ""}`);
  },
  getNearestFacilities: (lat: number, lon: number, category?: string) => {
    const sp = new URLSearchParams({ lat: String(lat), lon: String(lon) });
    if (category) sp.set("category", category);
    return requestJson<{ nearest: FacilityRecord[] }>(`/facilities/nearest?${sp.toString()}`);
  },
  getFaqs: (language?: string) =>
    requestJson<{ faqs: FAQRecord[] }>(`/faqs${language ? `?language=${language}` : ""}`),
  getMapRegions: () => requestJson<{ regions: MapRegion[] }>("/map-regions"),
  downloadMapPackage: (slug: string) => requestJson<Omit<DownloadedMapPackage, "slug" | "size_kb">>(`/map-regions/${slug}/package`),
  getDirections: (fromLat: number, fromLon: number, toLat: number, toLon: number) =>
    requestJson<{
      available: boolean;
      distance_km?: number;
      duration_min?: number;
      coordinates?: [number, number][];
      steps?: Array<{ instruction: string; name: string; distance_m: number }>;
      error?: string;
    }>(`/directions?from_lat=${fromLat}&from_lon=${fromLon}&to_lat=${toLat}&to_lon=${toLon}`),
  getOfflineBundle: () => requestJson<OfflineBundle>("/offline-bundle"),

  getEmergencyContacts: () => requestJson<{ contacts: EmergencyContact[] }>("/emergency/contacts"),
  triggerSos: (description: string, language: string, conversation_id?: string | null) =>
    requestJson<{ ticket: HelpdeskTicket; notice: string; contacts: EmergencyContact[] }>("/emergency/sos", {
      method: "POST",
      body: JSON.stringify({ description, language, conversation_id }),
    }),
  submitLostAndFound: (payload: {
    report_type: string;
    subject_description: string;
    last_seen_location: string;
    reporter_name: string;
    reporter_phone: string;
    language: string;
  }) =>
    requestJson<{ ticket_code: string; message: string }>("/emergency/lost-and-found", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createHelpdeskTicket: (payload: { query: string; language: string; category?: string; conversation_id?: string | null }) =>
    requestJson<{ ticket: HelpdeskTicket }>("/helpdesk/tickets", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getIntegrationStatus: () =>
    requestJson<{
      ai_provider: string;
      stt_provider: string;
      tts_provider: string;
      bhashini_configured: boolean;
      whatsapp_configured: boolean;
      telephony: { provider: string; twilio_configured: boolean; exotel_configured: boolean; ready: boolean };
    }>("/integrations/status"),
  requestOutboundCall: (to_number: string, language: string, user_confirmed: boolean) =>
    requestJson<{ initiated: boolean; awaiting_setup?: boolean; error?: string }>("/integrations/telephony/outbound", {
      method: "POST",
      body: JSON.stringify({ to_number, language, user_confirmed }),
    }),
  testTelephony: (speech: string, language = "auto") =>
    requestJson<{ twiml: string; meta: Record<string, unknown> }>("/integrations/telephony/test", {
      method: "POST",
      body: JSON.stringify({ speech, language }),
    }),

  adminLogin: (email: string, password: string) =>
    requestJson<{ access_token: string; user: { id: string; email: string; name: string; role: string } }>("/admin/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  adminAnalytics: (token: string) =>
    requestJson<{
      cards: Record<string, number>;
      category_breakdown: Array<{ category: string; count: number }>;
      supported_languages: string[];
      charts: {
        language_distribution: Array<{ language: string; count: number }>;
        voice_vs_text: Array<{ type: string; count: number }>;
        daily_volume: Array<{ date: string; count: number }>;
        top_intents: Array<{ category: string; count: number }>;
      };
    }>("/admin/analytics", { headers: { Authorization: `Bearer ${token}` } }),
  adminUnanswered: (token: string) =>
    requestJson<{ unanswered: Array<{ id: string; query: string; language: string; created_at: string }> }>(
      "/admin/unanswered",
      { headers: { Authorization: `Bearer ${token}` } }
    ),
  adminListTickets: (token: string, status = "all", language = "all") =>
    requestJson<{ tickets: HelpdeskTicket[] }>(`/helpdesk/tickets?status=${status}&language=${language}`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
  adminUpdateTicket: (token: string, id: string, payload: { status?: string; operator_response?: string }) =>
    requestJson<{ ticket: HelpdeskTicket }>(`/helpdesk/tickets/${id}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }),
  adminListAllFacilities: (token: string) =>
    requestJson<{ facilities: FacilityRecord[] }>("/admin/facilities/all", {
      headers: { Authorization: `Bearer ${token}` },
    }),
  adminCreateFacility: (token: string, payload: Record<string, unknown>) =>
    requestJson<{ facility: FacilityRecord }>("/admin/facilities", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }),
  adminUpdateFacility: (token: string, id: string, payload: Record<string, unknown>) =>
    requestJson<{ facility: FacilityRecord }>(`/admin/facilities/${id}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }),
  adminDeleteFacility: (token: string, id: string) =>
    requestJson<{ deleted: boolean }>(`/admin/facilities/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }),
  adminCreateEmergencyContact: (token: string, payload: Record<string, unknown>) =>
    requestJson<{ contact: EmergencyContact }>("/admin/emergency-contacts", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }),
  adminDeleteEmergencyContact: (token: string, id: string) =>
    requestJson<{ deleted: boolean }>(`/admin/emergency-contacts/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    }),
  adminCreateFaq: (token: string, payload: Record<string, unknown>) =>
    requestJson<{ faq: FAQRecord }>("/admin/faqs", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }),
  adminUpdateFaq: (token: string, id: string, payload: Record<string, unknown>) =>
    requestJson<{ faq: FAQRecord }>(`/admin/faqs/${id}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }),
  adminDeleteFaq: (token: string, id: string) =>
    requestJson<{ deleted: boolean }>(`/admin/faqs/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }),
};
