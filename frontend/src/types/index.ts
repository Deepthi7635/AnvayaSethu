export type LanguageCode = "te" | "hi" | "en" | "or" | "ta" | "kn" | "ml" | "bn" | "mr";
export type LanguagePreference = LanguageCode | "auto";

export type PageRoute =
  | "home"
  | "voice"
  | "chat"
  | "ghats"
  | "facilities"
  | "medical"
  | "maps"
  | "emergency"
  | "missing"
  | "helpdesk"
  | "about"
  | "languages"
  | "admin";

export type TextScale = "normal" | "large" | "xl";

export interface LanguageMeta {
  code: LanguageCode;
  name: string;
  native: string;
  speechLocale: string;
  ttsSupported: boolean;
  offlineVoiceNote: string;
  welcomePrompt: string;
}

export interface AudioMeta {
  id: string;
  direction: "input" | "output";
  mime_type: string;
  language: string;
  duration_seconds?: number;
  size_bytes?: number;
  transcript?: string;
  provider: string;
  url: string;
  localBlobUrl?: string;
}

export interface SourceRef {
  name: string;
  source: string;
  verification_status: string;
  is_sample?: boolean;
  last_verified_at?: string;
  last_updated: string;
  distance_km?: number;
  latitude?: number;
  longitude?: number;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  language: string;
  language_confidence?: number;
  message_type: "text" | "voice";
  intent?: string;
  confidence?: number;
  sources?: SourceRef[];
  is_unanswered?: boolean;
  audio?: AudioMeta | null;
  tts_error?: string | null;
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  language: string;
  channel: string;
  created_at: string;
  updated_at: string;
  messages?: ChatMessage[];
}

export interface FacilityRecord {
  id: string;
  category: string;
  name: string;
  description: string;
  address: string;
  city?: string;
  timings?: string;
  aarti_timings?: string;
  accessibility_notes?: string;
  facility_type?: string;
  facility_category?: string;
  services_available?: string;
  phone?: string;
  operating_hours?: string;
  latitude: number;
  longitude: number;
  distance_km?: number;
  source: string;
  source_url?: string;
  applicable_year?: string;
  data_horizon?: string;
  public_label?: string;
  operational_status?: string;
  is_temporary_camp?: boolean;
  verification_status: string;
  is_active?: boolean;
  last_verified_at?: string;
  last_updated: string;
  record_table?: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  description: string;
  address?: string;
  phone_number: string;
  service_type: string;
  source: string;
  source_url?: string;
  applicable_year?: string;
  data_horizon?: string;
  public_label?: string;
  operational_status?: string;
  is_temporary_camp?: boolean;
  verification_status: string;
  is_active?: boolean;
  last_verified_at?: string;
  last_updated: string;
}

export interface FAQRecord {
  id: string;
  question: string;
  answer: string;
  category: string;
  language: string;
  source: string;
  source_url?: string;
  applicable_year?: string;
  data_horizon?: string;
  public_label?: string;
  operational_status?: string;
  is_temporary_camp?: boolean;
  verification_status: string;
  is_active?: boolean;
  last_verified_at?: string;
  last_updated: string;
}

export interface MapRegion {
  id: string;
  slug: string;
  name: string;
  description: string;
  center_lat: number;
  center_lon: number;
  bbox: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  zoom_min: number;
  zoom_max: number;
  estimated_size_kb: number;
  version: string;
  last_updated: string;
}

export interface DownloadedMapPackage {
  slug: string;
  region: MapRegion;
  downloaded_at: string;
  size_kb: number;
  facilities: FacilityRecord[];
  geojson: GeoJSON.FeatureCollection;
  emergency_contacts: EmergencyContact[];
  attribution: string;
}

export interface HelpdeskTicket {
  id: string;
  ticket_code: string;
  query: string;
  language: string;
  category: string;
  priority: string;
  status: "Pending" | "Assigned" | "In progress" | "Resolved";
  operator_response?: string;
  assigned_to?: string;
  created_at: string;
  updated_at: string;
}

export interface OfflineBundle {
  version: string;
  synced_at: string;
  data_notice?: string;
  demo_disclaimer?: string;
  ghats: FacilityRecord[];
  medical_facilities: FacilityRecord[];
  police_stations: FacilityRecord[];
  public_facilities: FacilityRecord[];
  emergency_contacts: EmergencyContact[];
  knowledge_records: Array<{
    id: string;
    name: string;
    description: string;
    address?: string;
    topic: string;
    keywords?: string;
    source: string;
    verification_status: string;
    is_sample?: boolean;
    last_verified_at?: string;
    last_updated: string;
  }>;
  faqs?: FAQRecord[];
  map_regions?: MapRegion[];
}
