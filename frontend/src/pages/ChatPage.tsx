import React, { useEffect, useRef, useState } from "react";
import { Send, AlertCircle } from "lucide-react";
import { ChatMessage, LanguagePreference } from "../types";
import { SUPPORTED_LANGUAGES } from "../i18n/languages";
import { api } from "../services/api";
import { useVoiceRecorder } from "../hooks/useVoiceRecorder";
import { MessageBubble } from "../components/MessageBubble";
import { VoiceRecorderBar } from "../components/VoiceRecorderBar";
import { getOfflineBundle, queuePendingHelpdesk, queuePendingQuery } from "../services/offlineDb";
import { answerOfflineQuestion } from "../services/offlineQa";

interface ChatPageProps {
  language: LanguagePreference;
  onChangeLanguage: (lang: LanguagePreference) => void;
  conversationId: string | null;
  messages: ChatMessage[];
  onMessagesChange: (msgs: ChatMessage[]) => void;
  onConversationCreated: (id: string) => void;
  isOnline: boolean;
  userCoords: { lat: number; lon: number } | null;
}

export const ChatPage: React.FC<ChatPageProps> = ({
  language,
  onChangeLanguage,
  conversationId,
  messages,
  onMessagesChange,
  onConversationCreated,
  isOnline,
  userCoords,
}) => {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const recorder = useVoiceRecorder(language);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendText = async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setError(null);
    setNotice(null);
    setInput("");

    if (!isOnline) {
      const bundle = await getOfflineBundle();
      const off = answerOfflineQuestion(clean, bundle, language);
      const userMsg: ChatMessage = {
        id: `off-u-${Date.now()}`,
        conversation_id: "offline",
        role: "user",
        content: clean,
        language: off.detectedLanguage,
        message_type: "text",
        created_at: new Date().toISOString(),
      };
      const botMsg: ChatMessage = {
        id: `off-a-${Date.now()}`,
        conversation_id: "offline",
        role: "assistant",
        content: off.answer,
        language: off.detectedLanguage,
        message_type: "text",
        is_unanswered: !off.matched,
        created_at: new Date().toISOString(),
      };
      onMessagesChange([...messages, userMsg, botMsg]);
      await queuePendingQuery({
        id: userMsg.id,
        query: clean,
        language: off.detectedLanguage,
        created_at: userMsg.created_at,
      });
      return;
    }

    setLoading(true);
    try {
      const res = await api.sendChat({
        message: clean,
        language,
        conversation_id: conversationId,
        latitude: userCoords?.lat ?? null,
        longitude: userCoords?.lon ?? null,
      });
      if (!conversationId) {
        onConversationCreated(res.conversation_id);
      }
      onMessagesChange([...messages, res.user_message, res.assistant_message]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setLoading(false);
    }
  };

  const handleStopVoice = async () => {
    const rec = await recorder.stopRecording();
    if (!rec) return;

    if (!isOnline) {
      if (rec.transcriptHint) {
        await sendText(rec.transcriptHint);
      } else {
        setError("You are offline and no speech transcript was captured. Please type your question.");
      }
      return;
    }

    const localBlobUrl = URL.createObjectURL(rec.blob);
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("audio", rec.blob, "recording.webm");
      form.append("language", language);
      form.append("duration_seconds", String(rec.duration));
      if (conversationId) form.append("conversation_id", conversationId);
      if (rec.transcriptHint) form.append("transcript_hint", rec.transcriptHint);
      if (userCoords) {
        form.append("latitude", String(userCoords.lat));
        form.append("longitude", String(userCoords.lon));
      }

      const res = await api.sendVoiceQuery(form);
      if (!conversationId) {
        onConversationCreated(res.conversation_id);
      }
      const userMsg: ChatMessage = {
        ...res.user_message,
        audio: res.user_message.audio ? { ...res.user_message.audio, localBlobUrl } : null,
      };
      const botMsg: ChatMessage = {
        ...res.assistant_message,
        tts_error: res.tts_error,
      };
      onMessagesChange([...messages, userMsg, botMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Voice query failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateAudio = async (msg: ChatMessage) => {
    if (!isOnline) {
      setError("Cloud audio synthesis requires internet. Use 'Device Voice' for offline playback.");
      return;
    }
    try {
      const res = await api.synthesizeText(msg.content, msg.language);
      if (res.audio_generated && res.audio) {
        onMessagesChange(messages.map((m) => (m.id === msg.id ? { ...m, audio: res.audio } : m)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Audio generation failed");
    }
  };

  const handleRegenerate = async (msg: ChatMessage) => {
    if (!isOnline) return;
    setLoading(true);
    try {
      const res = await api.regenerateMessage(msg.id);
      onMessagesChange(messages.map((m) => (m.id === msg.id ? res.assistant_message : m)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to regenerate");
    } finally {
      setLoading(false);
    }
  };

  const handleEscalate = async (msg: ChatMessage) => {
    const idx = messages.findIndex((m) => m.id === msg.id);
    const prevUser = idx > 0 ? messages[idx - 1] : null;
    const queryText = prevUser?.content || msg.content;

    if (!isOnline) {
      await queuePendingHelpdesk({
        id: `hd-${Date.now()}`,
        query: queryText,
        language: msg.language,
        category: "unanswered",
        created_at: new Date().toISOString(),
      });
      setNotice("Offline: Your helpdesk request was saved and will sync automatically when internet returns.");
      return;
    }

    try {
      const res = await api.createHelpdeskTicket({
        query: queryText,
        language: msg.language,
        category: "unanswered",
        conversation_id: conversationId,
      });
      setNotice(`Escalated to human helpdesk! Ticket ID: ${res.ticket.ticket_code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Escalation failed");
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] max-w-4xl mx-auto w-full">
      <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 hc-card">
        <div>
          <h2 className="font-bold text-slate-900">AnvayaSethu Multilingual Chat</h2>
          <p className="text-xs text-slate-600 hc-muted">
            Auto-detects your language • Verified & clearly labeled sample pilgrim data
          </p>
        </div>
        <select
          value={language}
          onChange={(e) => onChangeLanguage(e.target.value as LanguagePreference)}
          aria-label="Language preference"
          className="text-sm bg-[#FAF7F2] border border-slate-300 rounded-xl px-3 py-2 min-h-[44px] font-semibold"
        >
          <option value="auto">Auto-Detect</option>
          {SUPPORTED_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.native} ({l.name})
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-6">
        {messages.length === 0 ? (
          <div className="text-center max-w-lg mx-auto my-8 space-y-5">
            <h3 className="text-xl font-bold text-slate-900">Ask in any of 9 Indian languages</h3>
            <p className="text-sm text-slate-600">
              Speak or type your question. You do not need to pick a language first.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {[
                "Where is the nearest hospital?",
                "సమీప ఘాట్ ఎక్కడ ఉంది?",
                "नजदीकी शौचालय कहाँ है?",
                "Where can I find drinking water?",
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendText(q)}
                  className="text-sm px-4 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 hover:border-[#0F4C5C] text-slate-800 shadow-sm"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <MessageBubble
              key={m.id}
              message={m}
              onGenerateAudio={handleGenerateAudio}
              onRegenerate={handleRegenerate}
              onEscalate={handleEscalate}
              autoPlayAudio={m.role === "assistant" && i === messages.length - 1 && m.message_type === "voice"}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {(error || recorder.error || notice) && (
        <div className="px-4 pb-2">
          {(error || recorder.error) && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-sm flex items-center gap-2">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error || recorder.error}</span>
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-sm">
              {notice}
            </div>
          )}
        </div>
      )}

      <div className="p-3 md:p-4 bg-white border-t border-slate-200 hc-card">
        <div className="flex flex-wrap items-center gap-2">
          <VoiceRecorderBar
            isRecording={recorder.isRecording}
            durationSeconds={recorder.durationSeconds}
            liveTranscript={recorder.liveTranscript}
            isProcessing={loading}
            onStart={recorder.startRecording}
            onStop={handleStopVoice}
            onCancel={recorder.cancelRecording}
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendText(input);
            }}
            className="flex-1 flex items-center gap-2 min-w-[220px]"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about ghats, medical camps, water, toilets..."
              className="flex-1 px-4 py-3 min-h-[52px] rounded-2xl border border-slate-300 bg-[#FAF7F2] text-base focus:outline-none focus:border-[#0F4C5C]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-2 px-5 py-3 min-h-[52px] rounded-2xl bg-[#E07A2F] hover:bg-[#cf6b22] text-white text-base font-semibold disabled:opacity-50 transition"
            >
              <Send className="w-5 h-5" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
