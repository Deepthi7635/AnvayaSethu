import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { ChatMessage, Conversation, FacilityRecord, LanguagePreference, PageRoute, TextScale } from "./types";
import { api } from "./services/api";
import { useNetworkStatus } from "./hooks/useNetworkStatus";
import { downloadAndSaveOfflineData, getOfflineSummary, syncWhenOnline } from "./services/offlineSync";
import { Sidebar } from "./components/Sidebar";
import { OfflineBanner } from "./components/OfflineBanner";
import { HomePage } from "./pages/HomePage";
import { ChatPage } from "./pages/ChatPage";
import { VoiceAssistantPage } from "./pages/VoiceAssistantPage";
import { GhatsPage } from "./pages/GhatsPage";
import { FacilitiesPage } from "./pages/FacilitiesPage";
import { MedicalPage } from "./pages/MedicalPage";
import { MapsPage } from "./pages/MapsPage";
import { EmergencyPage } from "./pages/EmergencyPage";
import { MissingPersonPage } from "./pages/MissingPersonPage";
import { HelpdeskPage } from "./pages/HelpdeskPage";
import { AboutPage } from "./pages/AboutPage";
import { LanguageSettingsPage } from "./pages/LanguageSettingsPage";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

export function App() {
  const isOnline = useNetworkStatus();
  const [currentPage, setCurrentPage] = useState<PageRoute>("home");
  const [language, setLanguage] = useState<LanguagePreference>("auto");
  const [, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [highContrast, setHighContrast] = useState(false);
  const [textScale, setTextScale] = useState<TextScale>("normal");
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const [hasOfflineData, setHasOfflineData] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(localStorage.getItem("anvayasethu_last_sync"));
  const [offlineDownloading, setOfflineDownloading] = useState(false);

  const [userCoords, setUserCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [focusedFacility, setFocusedFacility] = useState<FacilityRecord | null>(null);
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);

  const [adminToken, setAdminToken] = useState<string | null>(localStorage.getItem("anvayasethu_admin_token"));
  const [adminUser, setAdminUser] = useState<{ id: string; email: string; name: string; role: string } | null>(() => {
    const raw = localStorage.getItem("anvayasethu_admin_user");
    return raw ? JSON.parse(raw) : null;
  });

  useEffect(() => {
    const html = document.documentElement;
    html.classList.remove("text-scale-large", "text-scale-xl");
    if (textScale === "large") html.classList.add("text-scale-large");
    if (textScale === "xl") html.classList.add("text-scale-xl");
  }, [textScale]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const refreshConversations = async () => {
    if (!isOnline) return;
    try {
      const res = await api.listConversations();
      setConversations(res.conversations);
    } catch {
      // Backend may be starting up; offline cache remains active
    }
  };

  useEffect(() => {
    getOfflineSummary().then((s) => {
      setHasOfflineData(s.hasData);
      if (s.syncedAt) setLastSyncedAt(s.syncedAt);
    });
  }, []);

  useEffect(() => {
    if (isOnline) {
      refreshConversations();
      syncWhenOnline().then((res) => {
        if (res.syncedBundle) {
          setHasOfflineData(true);
          if (res.syncedAt) setLastSyncedAt(res.syncedAt);
        }
      });
    }
  }, [isOnline]);

  const handleDownloadOffline = async () => {
    if (!isOnline) return;
    setOfflineDownloading(true);
    setGlobalNotice(null);
    try {
      const bundle = await downloadAndSaveOfflineData();
      setHasOfflineData(true);
      setLastSyncedAt(bundle.synced_at);
    } catch {
      setGlobalNotice("Unable to download offline package right now. Please check backend connectivity.");
    } finally {
      setOfflineDownloading(false);
    }
  };

  const handleRequestLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      () => {
        setGlobalNotice("Location permission was not granted. You can select an area manually on the Maps page.");
      }
    );
  };

  const handleQuickPrompt = async (prompt: string) => {
    setActiveConversationId(null);
    setMessages([]);
    setCurrentPage("chat");
    setGlobalNotice(null);
    try {
      const res = await api.sendChat({
        message: prompt,
        language,
        latitude: userCoords?.lat ?? null,
        longitude: userCoords?.lon ?? null,
      });
      setActiveConversationId(res.conversation_id);
      setMessages([res.user_message, res.assistant_message]);
      refreshConversations();
    } catch {
      setGlobalNotice("Could not reach the assistant service. Please try again or use offline search.");
    }
  };

  const handleCycleTextScale = () => {
    setTextScale((prev) => (prev === "normal" ? "large" : prev === "large" ? "xl" : "normal"));
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  const viewOnMap = (fac: FacilityRecord) => {
    setFocusedFacility(fac);
    setCurrentPage("maps");
  };

  return (
    <div className={`min-h-screen flex bg-[#F8FAFC] text-slate-900 ${highContrast ? "high-contrast" : ""}`}>
      <Sidebar
        currentPage={currentPage}
        onNavigate={setCurrentPage}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        highContrast={highContrast}
        onToggleHighContrast={() => setHighContrast((v) => !v)}
        textScale={textScale}
        onCycleTextScale={handleCycleTextScale}
        canInstallPwa={Boolean(installPrompt)}
        onInstallPwa={handleInstallPwa}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden bg-[#0A2540] text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg hover:bg-white/10 min-w-[48px] min-h-[48px] flex items-center justify-center"
            aria-label="Open menu"
          >
            <Menu className="w-6 h-6" />
          </button>
          <div className="text-center">
            <span className="font-bold text-base block leading-tight">AnvayaSethu</span>
            <span className="text-[11px] text-teal-200">Safe Pilgrimage Companion</span>
          </div>
          <button
            type="button"
            onClick={() => setCurrentPage("emergency")}
            className="px-3.5 py-2 min-h-[48px] rounded-lg bg-rose-700 text-xs font-bold"
          >
            SOS
          </button>
        </header>

        <OfflineBanner
          isOnline={isOnline}
          hasOfflineData={hasOfflineData}
          lastSyncedAt={lastSyncedAt}
          downloading={offlineDownloading}
          onDownloadOffline={handleDownloadOffline}
        />

        {globalNotice && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-between">
            <span>{globalNotice}</span>
            <button type="button" onClick={() => setGlobalNotice(null)} className="font-bold underline ml-3">
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 overflow-y-auto">
          {currentPage === "home" && (
            <HomePage
              language={language}
              onSelectLanguage={setLanguage}
              onNavigate={setCurrentPage}
              onQuickPrompt={handleQuickPrompt}
              isOnline={isOnline}
              hasOfflineData={hasOfflineData}
              offlineDownloading={offlineDownloading}
              onDownloadOffline={handleDownloadOffline}
              userCoords={userCoords}
            />
          )}

          {currentPage === "voice" && (
            <VoiceAssistantPage
              language={language}
              onChangeLanguage={setLanguage}
              isOnline={isOnline}
              userCoords={userCoords}
            />
          )}

          {currentPage === "chat" && (
            <ChatPage
              language={language}
              onChangeLanguage={setLanguage}
              conversationId={activeConversationId}
              messages={messages}
              onMessagesChange={setMessages}
              onConversationCreated={(id) => {
                setActiveConversationId(id);
                refreshConversations();
              }}
              isOnline={isOnline}
              userCoords={userCoords}
            />
          )}

          {currentPage === "ghats" && (
            <GhatsPage
              isOnline={isOnline}
              userCoords={userCoords}
              onRequestLocation={handleRequestLocation}
              onViewOnMap={viewOnMap}
            />
          )}

          {currentPage === "facilities" && (
            <FacilitiesPage
              isOnline={isOnline}
              userCoords={userCoords}
              onRequestLocation={handleRequestLocation}
              onViewOnMap={viewOnMap}
            />
          )}

          {currentPage === "medical" && (
            <MedicalPage
              isOnline={isOnline}
              userCoords={userCoords}
              onViewOnMap={viewOnMap}
            />
          )}

          {currentPage === "maps" && (
            <MapsPage
              isOnline={isOnline}
              userCoords={userCoords}
              onRequestLocation={handleRequestLocation}
              focusedFacility={focusedFacility}
              lastSyncedAt={lastSyncedAt}
            />
          )}

          {currentPage === "emergency" && <EmergencyPage language={language} isOnline={isOnline} />}

          {currentPage === "missing" && <MissingPersonPage language={language} isOnline={isOnline} />}

          {currentPage === "helpdesk" && <HelpdeskPage language={language} isOnline={isOnline} />}

          {currentPage === "about" && <AboutPage />}

          {currentPage === "languages" && (
            <LanguageSettingsPage
              language={language}
              onSelectLanguage={setLanguage}
              onClearOfflineDone={() => {
                setHasOfflineData(false);
                setLastSyncedAt(null);
              }}
            />
          )}

          {currentPage === "admin" &&
            (adminToken && adminUser ? (
              <AdminDashboardPage
                token={adminToken}
                user={adminUser}
                onLogout={() => {
                  setAdminToken(null);
                  setAdminUser(null);
                  localStorage.removeItem("anvayasethu_admin_token");
                  localStorage.removeItem("anvayasethu_admin_user");
                }}
              />
            ) : (
              <AdminLoginPage
                onLoginSuccess={(token, user) => {
                  setAdminToken(token);
                  setAdminUser(user);
                  localStorage.setItem("anvayasethu_admin_token", token);
                  localStorage.setItem("anvayasethu_admin_user", JSON.stringify(user));
                }}
              />
            ))}
        </main>
      </div>
    </div>
  );
}
