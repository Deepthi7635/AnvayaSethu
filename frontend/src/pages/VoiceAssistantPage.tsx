import React, { useState } from "react";
import { Mic, Square, X, AlertCircle, Loader2, Globe } from "lucide-react";
import { ChatMessage, LanguageCode, LanguagePreference } from "../types";
import { SUPPORTED_LANGUAGES } from "../i18n/languages";
import { useVoiceRecorder } from "../hooks/useVoiceRecorder";
import { api } from "../services/api";
import { MessageBubble } from "../components/MessageBubble";

interface VoiceAssistantPageProps {
  language: LanguagePreference;
  onChangeLanguage: (lang: LanguagePreference) => void;
  isOnline: boolean;
  userCoords: { lat: number; lon: number } | null;
}

export const VoiceAssistantPage: React.FC<VoiceAssistantPageProps> = ({
  language,
  onChangeLanguage,
  isOnline,
  userCoords,
}) => {
  const recorder = useVoiceRecorder(language);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [manualFallback, setManualFallback] = useState("");
  const [convId, setConvId] = useState<string | null>(null);
  const [detectedBanner, setDetectedBanner] = useState<string | null>(null);

  const handleStopAndSend = async () => {
    const rec = await recorder.stopRecording();
    if (!rec) return;
    if (!isOnline) {
      setError("You are offline. Cloud voice recognition is unavailable; please use the Home screen offline search or text chat.");
      return;
    }

    const localBlobUrl = URL.createObjectURL(rec.blob);
    setProcessing(true);
    setError(null);

    try {
      const form = new FormData();
      form.append("audio", rec.blob, "voice_assistant.webm");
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
      const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === res.detected_language);
      setDetectedBanner(
        res.low_language_confidence
          ? "Low language confidence — please repeat or select your language below."
          : `Detected Language: ${langMeta?.native || res.detected_language} (${langMeta?.name || res.detected_language})`
      );

      const userMsg: ChatMessage = {
        ...res.user_message,
        audio: res.user_message.audio ? { ...res.user_message.audio, localBlobUrl } : null,
      };
      const botMsg: ChatMessage = {
        ...res.assistant_message,
        tts_error: res.tts_error,
      };
      setHistory((prev) => [...prev, userMsg, botMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Speech recognition failed. Try recording again or type below.");
    } finally {
      setProcessing(false);
    }
  };

  const handleSamplePhrase = async (phrase: string, langCode: LanguageCode) => {
    if (!isOnline) {
      setError("Cloud voice synthesis requires internet connectivity.");
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      const blob = new Blob(["RIFF0000WAVEfmt "], { type: "audio/wav" });
      const form = new FormData();
      form.append("audio", blob, "sample.wav");
      form.append("language", "auto");
      form.append("transcript_hint", phrase);
      if (convId) form.append("conversation_id", convId);
      const res = await api.sendVoiceQuery(form);
      setConvId(res.conversation_id);
      const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === res.detected_language);
      setDetectedBanner(`Auto-detected: ${langMeta?.native || langCode} (${langMeta?.name || res.detected_language})`);
      setHistory((prev) => [...prev, res.user_message, { ...res.assistant_message, tts_error: res.tts_error }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Voice query failed.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-3xl p-6 border-2 border-slate-200 shadow-sm text-center space-y-5 hc-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-slate-900">Multilingual Voice Assistant</h2>
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-slate-600" />
            <select
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as LanguagePreference)}
              aria-label="Language preference or auto-detect"
              className="bg-[#FAF7F2] border border-slate-300 rounded-xl px-3 py-2 min-h-[44px] text-sm font-semibold"
            >
              <option value="auto">Auto-Detect Language</option>
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.name})
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="text-sm text-slate-600 hc-muted">
          Speak in Telugu, Hindi, English, Odia, Tamil, Kannada, Malayalam, Bengali, or Marathi. AnvayaSethu detects your language automatically.
        </p>

        {detectedBanner && (
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-teal-50 border border-teal-300 text-sm font-semibold text-[#0F4C5C]">
            {detectedBanner}
          </div>
        )}

        <div className="py-4 flex flex-col items-center gap-4">
          {!recorder.isRecording ? (
            <button
              type="button"
              onClick={recorder.startRecording}
              disabled={processing}
              className="w-28 h-28 rounded-full bg-[#0F4C5C] hover:bg-[#1B6B93] text-white flex items-center justify-center shadow-lg transition transform hover:scale-105 disabled:opacity-50"
              aria-label="Start voice recording"
            >
              {processing ? <Loader2 className="w-11 h-11 animate-spin" /> : <Mic className="w-11 h-11" />}
            </button>
          ) : (
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={recorder.cancelRecording}
                className="w-14 h-14 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 flex items-center justify-center transition"
                aria-label="Cancel recording"
              >
                <X className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={handleStopAndSend}
                className="w-28 h-28 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-lg animate-pulse transition"
                aria-label="Stop and send"
              >
                <Square className="w-10 h-10 fill-current" />
              </button>
            </div>
          )}

          <div className="flex flex-col items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300">
              State: {!isOnline ? "Offline" : recorder.isRecording ? "Listening" : processing ? "Processing" : error || recorder.error ? "Error" : "Idle"}
            </span>
            <div className="text-sm font-semibold text-slate-700">
              {recorder.isRecording
                ? `Listening (${recorder.durationSeconds}s) — Audio level: ${recorder.audioLevel}%`
                : processing
                ? "Processing speech, retrieving verified info & generating voice reply..."
                : "Tap the microphone and speak in your language"}
            </div>
            {recorder.isRecording && (
              <div className="w-48 h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#0F4C5C] transition-all duration-150"
                  style={{ width: `${Math.max(5, recorder.audioLevel)}%` }}
                />
              </div>
            )}
          </div>

          {recorder.noiseWarning && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-medium">
              {recorder.noiseWarning}
            </div>
          )}

          {recorder.liveTranscript && (
            <p className="text-sm text-slate-800 bg-slate-50 px-4 py-2 rounded-xl border border-slate-200 italic">
              "{recorder.liveTranscript}"
            </p>
          )}
        </div>

        {(error || recorder.error) && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-sm flex items-center gap-2 text-left">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error || recorder.error}</span>
          </div>
        )}

        {/* Quick Voice Test Phrases across languages */}
        <div className="pt-4 border-t border-slate-200 space-y-2">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
            Test Auto-Language Detection & Speech Output:
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {[
              { code: "te" as LanguageCode, label: "Telugu: ఆసుపత్రి", phrase: "నాకు దగ్గరలో ఆసుపత్రి ఎక్కడ ఉంది?" },
              { code: "hi" as LanguageCode, label: "Hindi: शौचालय", phrase: "नजदीकी शौचालय कहाँ है?" },
              { code: "en" as LanguageCode, label: "English: Water", phrase: "Where can I find drinking water?" },
              { code: "or" as LanguageCode, label: "Odia: Police", phrase: "ନିକଟତମ ପୋଲିସ ହେଲ୍ପଡେସ୍କ କେଉଁଠି ଅଛି?" },
            ].map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => handleSamplePhrase(item.phrase, item.code)}
                disabled={processing}
                className="px-3.5 py-2 min-h-[44px] rounded-xl bg-[#FAF7F2] border border-slate-300 hover:border-[#0F4C5C] text-xs font-semibold text-slate-800"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Manual fallback */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!manualFallback.trim()) return;
            const phrase = manualFallback.trim();
            setManualFallback("");
            await handleSamplePhrase(phrase, language === "auto" ? "en" : language);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={manualFallback}
            onChange={(e) => setManualFallback(e.target.value)}
            placeholder="Text fallback: type a question in any language..."
            className="flex-1 px-4 py-3 min-h-[48px] rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0F4C5C]"
          />
          <button
            type="submit"
            disabled={processing || !manualFallback.trim()}
            className="px-5 py-3 min-h-[48px] rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#1B6B93] disabled:opacity-50"
          >
            Speak Reply
          </button>
        </form>
      </div>

      {/* Voice History */}
      <div className="space-y-2">
        {history.map((m, idx) => (
          <MessageBubble
            key={m.id}
            message={m}
            autoPlayAudio={m.role === "assistant" && idx === history.length - 1}
          />
        ))}
      </div>
    </div>
  );
};
