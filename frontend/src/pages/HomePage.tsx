import React, { useRef, useState } from "react";
import {
  Mic,
  Square,
  X,
  Volume2,
  RotateCcw,
  ShieldAlert,
  MapPin,
  Waves,
  PhoneCall,
  Download,
  Send,
  Loader2,
  CheckCircle2,
  Wifi,
  WifiOff,
  AlertCircle,
} from "lucide-react";
import { ChatMessage, LanguagePreference, PageRoute } from "../types";
import { getLanguageMeta, SUPPORTED_LANGUAGES } from "../i18n/languages";
import {
  isOnDeviceSpeechSupported,
  speakOnDevice,
  stopOnDeviceSpeech,
  useVoiceRecorder,
} from "../hooks/useVoiceRecorder";
import { api, resolveApiUrl } from "../services/api";
import { getOfflineBundle, queuePendingQuery } from "../services/offlineDb";
import { answerOfflineQuestion } from "../services/offlineQa";

interface HomePageProps {
  language: LanguagePreference;
  onSelectLanguage: (lang: LanguagePreference) => void;
  onNavigate: (page: PageRoute) => void;
  onQuickPrompt: (prompt: string) => void;
  isOnline: boolean;
  hasOfflineData: boolean;
  offlineDownloading: boolean;
  onDownloadOffline: () => void;
  userCoords: { lat: number; lon: number } | null;
}

export const HomePage: React.FC<HomePageProps> = ({
  language,
  onSelectLanguage,
  onNavigate,
  onQuickPrompt,
  isOnline,
  hasOfflineData,
  offlineDownloading,
  onDownloadOffline,
  userCoords,
}) => {
  const recorder = useVoiceRecorder(language);
  const [processing, setProcessing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recognizedText, setRecognizedText] = useState<string>("");
  const [detectedLangCode, setDetectedLangCode] = useState<string>("en");
  const [lastReply, setLastReply] = useState<ChatMessage | null>(null);
  const [textInput, setTextInput] = useState("");
  const [convId, setConvId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const playReplyAudio = (msg: ChatMessage) => {
    if (msg.audio?.url && audioRef.current) {
      audioRef.current.src = resolveApiUrl(msg.audio.url);
      audioRef.current
        .play()
        .then(() => setSpeaking(true))
        .catch(() => {
          const ok = speakOnDevice(msg.content, msg.language, () => setSpeaking(false));
          setSpeaking(ok);
        });
    } else {
      const ok = speakOnDevice(msg.content, msg.language, () => setSpeaking(false));
      setSpeaking(ok);
    }
  };

  const stopAllAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    stopOnDeviceSpeech();
    setSpeaking(false);
  };

  const handleStopAndSendVoice = async () => {
    const rec = await recorder.stopRecording();
    if (!rec) return;
    setError(null);

    if (!isOnline) {
      if (rec.transcriptHint) {
        setRecognizedText(rec.transcriptHint);
        const bundle = await getOfflineBundle();
        const off = answerOfflineQuestion(rec.transcriptHint, bundle, language);
        setDetectedLangCode(off.detectedLanguage);
        const offMsg: ChatMessage = {
          id: `off-${Date.now()}`,
          conversation_id: "offline",
          role: "assistant",
          content: off.answer,
          language: off.detectedLanguage,
          message_type: "text",
          created_at: new Date().toISOString(),
        };
        setLastReply(offMsg);
        playReplyAudio(offMsg);
      } else {
        setError(
          isOnDeviceSpeechSupported()
            ? "Offline: No speech text was captured. Please speak clearly or type your question below."
            : "Offline voice recognition is not supported on this browser. Please type your question below."
        );
      }
      return;
    }

    setProcessing(true);
    try {
      const form = new FormData();
      form.append("audio", rec.blob, "home_voice.webm");
      form.append("language", language);
      form.append("duration_seconds", String(rec.duration));
      if (convId) form.append("conversation_id", convId);
      if (rec.transcriptHint) form.append("transcript_hint", rec.transcriptHint);
      if (userCoords) {
        form.append("latitude", String(userCoords.lat));
        form.append("longitude", String(userCoords.lon));
      }

      const res = await api.sendVoiceQuery(form);
      setConvId(res.conversation_id);
      setRecognizedText(res.transcript);
      setDetectedLangCode(res.detected_language);
      const botMsg: ChatMessage = { ...res.assistant_message, tts_error: res.tts_error };
      setLastReply(botMsg);
      playReplyAudio(botMsg);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not understand speech. Please repeat clearly or type your question below."
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = textInput.trim();
    if (!q) return;
    setError(null);
    setRecognizedText(q);
    setTextInput("");

    if (!isOnline) {
      const bundle = await getOfflineBundle();
      const off = answerOfflineQuestion(q, bundle, language);
      setDetectedLangCode(off.detectedLanguage);
      await queuePendingQuery({
        id: `q-${Date.now()}`,
        query: q,
        language: off.detectedLanguage,
        created_at: new Date().toISOString(),
      });
      const offMsg: ChatMessage = {
        id: `off-${Date.now()}`,
        conversation_id: "offline",
        role: "assistant",
        content: off.answer,
        language: off.detectedLanguage,
        message_type: "text",
        created_at: new Date().toISOString(),
      };
      setLastReply(offMsg);
      playReplyAudio(offMsg);
      return;
    }

    setProcessing(true);
    try {
      const res = await api.sendChat({
        message: q,
        language,
        conversation_id: convId,
        latitude: userCoords?.lat ?? null,
        longitude: userCoords?.lon ?? null,
      });
      setConvId(res.conversation_id);
      setDetectedLangCode(res.detected_language);
      let botMsg = res.assistant_message;
      try {
        const tts = await api.synthesizeText(botMsg.content, res.detected_language);
        if (tts.audio_generated && tts.audio) {
          botMsg = { ...botMsg, audio: tts.audio };
        }
      } catch {
        // Fallback to device TTS if server TTS unavailable for language (e.g. Odia without Bhashini)
      }
      setLastReply(botMsg);
      playReplyAudio(botMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to get answer.");
    } finally {
      setProcessing(false);
    }
  };

  const detectedMeta = getLanguageMeta(detectedLangCode);

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <audio
        ref={audioRef}
        onEnded={() => setSpeaking(false)}
        onPause={() => setSpeaking(false)}
        onPlay={() => setSpeaking(true)}
      />

      {/* Top Welcome & Connection Status */}
      <section className="bg-gradient-to-br from-[#0F4C5C] to-[#1B6B93] text-white rounded-3xl p-6 md:p-8 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <img src="/icon.svg" alt="AnvayaSethu" className="w-12 h-12 rounded-2xl bg-white/10 p-1" />
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">AnvayaSethu</h1>
              <p className="text-sm text-teal-100">Godavari Pushkaralu 2027 • Pilgrim Voice Guide</p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-sm font-bold ${
              isOnline ? "bg-emerald-500/25 text-emerald-100 border border-emerald-300/40" : "bg-amber-500/30 text-amber-100 border border-amber-300/40"
            }`}
          >
            {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            {isOnline ? "ONLINE" : "OFFLINE"}
          </span>
        </div>

        <p className="text-base md:text-lg text-teal-50 leading-relaxed">
          Namaste! Welcome to AnvayaSethu. Ask about ghats, medical camps, drinking water, toilets, or emergency help in your own language.
        </p>
      </section>

      {/* Central Voice-First Microphone Card */}
      <section className="bg-white rounded-3xl p-6 md:p-8 border-2 border-slate-200 shadow-sm text-center space-y-5 hc-card">
        <div className="space-y-1">
          <h2 className="text-xl md:text-2xl font-bold text-slate-900">
            Speak in your language. We will understand.
          </h2>
          <p className="text-sm text-slate-600 hc-muted">
            Automatic language detection for Telugu, Hindi, English, Odia, Tamil, Kannada, Malayalam, Bengali & Marathi.
          </p>
        </div>

        {/* Status Indicator Pill */}
        {(recorder.isRecording || processing || speaking) && (
          <div className="flex justify-center">
            <span
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold ${
                recorder.isRecording
                  ? "bg-rose-100 text-rose-800 border border-rose-300"
                  : processing
                  ? "bg-teal-100 text-[#0F4C5C] border border-teal-300"
                  : "bg-emerald-100 text-emerald-800 border border-emerald-300"
              }`}
            >
              {recorder.isRecording
                ? `Listening... (${recorder.durationSeconds}s)`
                : processing
                ? "Processing your question..."
                : "Speaking answer..."}
            </span>
          </div>
        )}

        {/* Large Central Microphone Button */}
        <div className="flex flex-col items-center justify-center gap-4 py-2">
          {!recorder.isRecording ? (
            <button
              type="button"
              onClick={recorder.startRecording}
              disabled={processing}
              className="w-28 h-28 md:w-32 md:h-32 rounded-full bg-[#0F4C5C] hover:bg-[#1B6B93] text-white flex flex-col items-center justify-center shadow-xl transition transform hover:scale-105 disabled:opacity-50"
              aria-label="Start speaking"
            >
              {processing ? (
                <Loader2 className="w-12 h-12 animate-spin" />
              ) : (
                <>
                  <Mic className="w-12 h-12" />
                  <span className="text-xs font-bold mt-1">TAP TO SPEAK</span>
                </>
              )}
            </button>
          ) : (
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={recorder.cancelRecording}
                className="w-14 h-14 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 flex items-center justify-center shadow"
                aria-label="Cancel recording"
              >
                <X className="w-7 h-7" />
              </button>
              <button
                type="button"
                onClick={handleStopAndSendVoice}
                className="w-28 h-28 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex flex-col items-center justify-center shadow-xl animate-pulse"
                aria-label="Stop and send"
              >
                <Square className="w-10 h-10 fill-current" />
                <span className="text-xs font-bold mt-1">STOP & SEND</span>
              </button>
            </div>
          )}

          {recorder.liveTranscript && (
            <p className="text-base font-medium text-slate-800 bg-slate-50 px-4 py-2 rounded-xl border border-slate-200">
              "{recorder.liveTranscript}"
            </p>
          )}
        </div>

        {/* Text Input Fallback */}
        <form onSubmit={handleSendText} className="flex flex-col sm:flex-row gap-2 max-w-2xl mx-auto">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Or type your question here in any language..."
            aria-label="Type your question"
            className="flex-1 px-4 py-3 min-h-[52px] rounded-2xl border-2 border-slate-300 text-base focus:outline-none focus:border-[#0F4C5C]"
          />
          <button
            type="submit"
            disabled={processing || !textInput.trim()}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[52px] rounded-2xl bg-[#E07A2F] hover:bg-[#cf6b22] text-white font-bold text-base disabled:opacity-50 transition"
          >
            <Send className="w-5 h-5" /> Ask
          </button>
        </form>

        {/* Optional Language Correction (Never forced upfront) */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-slate-600">
          <label htmlFor="home-lang-correction" className="font-medium">
            Language (optional correction):
          </label>
          <select
            id="home-lang-correction"
            value={language}
            onChange={(e) => onSelectLanguage(e.target.value as LanguagePreference)}
            className="bg-[#FAF7F2] border border-slate-300 rounded-xl px-3 py-2 min-h-[44px] text-sm font-semibold text-slate-900"
          >
            <option value="auto">Auto-Detect (Recommended)</option>
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native} ({l.name})
              </option>
            ))}
          </select>
        </div>

        {(error || recorder.error) && (
          <div
            role="alert"
            className="max-w-2xl mx-auto p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-sm flex items-center gap-2 text-left"
          >
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error || recorder.error}</span>
          </div>
        )}

        {/* Recognized Question & Spoken Answer Card */}
        {lastReply && (
          <div className="max-w-2xl mx-auto text-left bg-[#FAF7F2] border-2 border-slate-200 rounded-2xl p-5 space-y-3 hc-card">
            {recognizedText && (
              <div className="text-sm text-slate-700">
                <span className="font-bold">You asked ({detectedMeta.native}):</span> "{recognizedText}"
              </div>
            )}
            <div className="text-base md:text-lg font-medium text-slate-900 whitespace-pre-wrap leading-relaxed">
              {lastReply.content}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => playReplyAudio(lastReply)}
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[52px] rounded-xl bg-[#0F4C5C] hover:bg-[#1B6B93] text-white font-bold text-base shadow"
              >
                <Volume2 className="w-6 h-6" /> Replay Answer
              </button>
              {speaking && (
                <button
                  type="button"
                  onClick={stopAllAudio}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[52px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-base shadow"
                >
                  <Square className="w-5 h-5 fill-current" /> Stop Speaking
                </button>
              )}
              <button
                type="button"
                onClick={() => playReplyAudio(lastReply)}
                className="inline-flex items-center gap-2 px-4 py-3 min-h-[52px] rounded-xl bg-white border border-slate-300 text-slate-800 font-semibold text-sm hover:bg-slate-100"
              >
                <RotateCcw className="w-5 h-5" /> Speak Again
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Elder-Friendly Big Action Buttons */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate("emergency")}
          className="flex items-center gap-4 p-5 min-h-[76px] rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-left shadow-md transition"
        >
          <ShieldAlert className="w-9 h-9 shrink-0" />
          <div>
            <div className="font-bold text-lg">Emergency Help</div>
            <div className="text-xs text-rose-100">One-tap 112, 108 Ambulance, Police</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("facilities")}
          className="flex items-center gap-4 p-5 min-h-[76px] rounded-2xl bg-white hover:border-[#0F4C5C] border-2 border-slate-200 text-slate-900 text-left shadow-sm transition hc-card"
        >
          <MapPin className="w-9 h-9 text-[#0F4C5C] shrink-0" />
          <div>
            <div className="font-bold text-lg">Find Nearby Facilities</div>
            <div className="text-xs text-slate-600 hc-muted">Hospitals, Water, Toilets, Parking</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onQuickPrompt("Show Pushkaralu ghat timings and accessibility details")}
          className="flex items-center gap-4 p-5 min-h-[76px] rounded-2xl bg-white hover:border-[#0F4C5C] border-2 border-slate-200 text-slate-900 text-left shadow-sm transition hc-card"
        >
          <Waves className="w-9 h-9 text-[#1B6B93] shrink-0" />
          <div>
            <div className="font-bold text-lg">Ghat Information</div>
            <div className="text-xs text-slate-600 hc-muted">Timings, Aarti & Wheelchair Ramps</div>
          </div>
        </button>

        <a
          href="tel:112"
          className="flex items-center gap-4 p-5 min-h-[76px] rounded-2xl bg-[#E07A2F] hover:bg-[#cf6b22] text-white text-left shadow-md transition"
        >
          <PhoneCall className="w-9 h-9 shrink-0" />
          <div>
            <div className="font-bold text-lg">Call Helpdesk (112)</div>
            <div className="text-xs text-orange-100">Direct phone dialler on mobile</div>
          </div>
        </a>

        <button
          type="button"
          onClick={onDownloadOffline}
          disabled={!isOnline || offlineDownloading}
          className="flex items-center gap-4 p-5 min-h-[76px] rounded-2xl bg-white hover:border-[#0F4C5C] border-2 border-slate-200 text-slate-900 text-left shadow-sm transition disabled:opacity-60 hc-card"
        >
          {hasOfflineData ? (
            <CheckCircle2 className="w-9 h-9 text-emerald-600 shrink-0" />
          ) : (
            <Download className="w-9 h-9 text-[#0F4C5C] shrink-0" />
          )}
          <div>
            <div className="font-bold text-lg">
              {offlineDownloading ? "Downloading..." : hasOfflineData ? "Offline Data Ready" : "Download for Offline Use"}
            </div>
            <div className="text-xs text-slate-600 hc-muted">Save FAQs, ghats & contacts locally</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("maps")}
          className="flex items-center gap-4 p-5 min-h-[76px] rounded-2xl bg-white hover:border-[#0F4C5C] border-2 border-slate-200 text-slate-900 text-left shadow-sm transition hc-card"
        >
          <MapPin className="w-9 h-9 text-emerald-700 shrink-0" />
          <div>
            <div className="font-bold text-lg">Interactive & Offline Maps</div>
            <div className="text-xs text-slate-600 hc-muted">Directions & downloadable area maps</div>
          </div>
        </button>
      </section>
    </div>
  );
};
