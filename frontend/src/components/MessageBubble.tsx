import React from "react";
import { AlertTriangle, RefreshCw, ShieldCheck, Volume2 } from "lucide-react";
import { ChatMessage } from "../types";
import { getLanguageMeta } from "../i18n/languages";
import { AudioPlayer } from "./AudioPlayer";

interface MessageBubbleProps {
  message: ChatMessage;
  onGenerateAudio?: (msg: ChatMessage) => void;
  onRegenerate?: (msg: ChatMessage) => void;
  onEscalate?: (msg: ChatMessage) => void;
  autoPlayAudio?: boolean;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  onGenerateAudio,
  onRegenerate,
  onEscalate,
  autoPlayAudio = false,
}) => {
  const isUser = message.role === "user";
  const langMeta = getLanguageMeta(message.language);

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-4`}>
      <div
        className={`max-w-[90%] md:max-w-[78%] rounded-2xl px-5 py-4 shadow-sm hc-card ${
          isUser
            ? "bg-[#0F4C5C] text-white rounded-br-sm"
            : "bg-white border border-slate-200 text-slate-900 rounded-bl-sm"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 mb-2 text-xs font-medium opacity-85">
          <span>{isUser ? "You" : "AnvayaSethu"}</span>
          <span>•</span>
          <span className="px-2 py-0.5 rounded-full bg-black/10">
            {langMeta.native} ({langMeta.name})
          </span>
          {message.message_type === "voice" && (
            <span className="px-2 py-0.5 rounded-full bg-[#E07A2F]/20 text-inherit">Voice</span>
          )}
        </div>

        <div className="whitespace-pre-wrap text-base leading-relaxed">{message.content}</div>

        {/* Audio Player / Generate Listen */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {message.audio ? (
            <AudioPlayer
              audio={message.audio}
              fallbackText={message.content}
              language={message.language}
              autoPlay={autoPlayAudio}
              label={isUser ? "Play Recording" : "Speak Answer"}
            />
          ) : (
            !isUser && (
              <>
                {onGenerateAudio && (
                  <button
                    type="button"
                    onClick={() => onGenerateAudio(message)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[48px] rounded-xl text-sm font-semibold bg-[#0F4C5C] text-white hover:bg-[#1B6B93] transition"
                  >
                    <Volume2 className="w-6 h-6" /> Listen
                  </button>
                )}
                <AudioPlayer
                  fallbackText={message.content}
                  language={message.language}
                  label="Device Voice"
                />
              </>
            )
          )}

          {!isUser && onRegenerate && (
            <button
              type="button"
              onClick={() => onRegenerate(message)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[48px] rounded-xl text-sm font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition"
            >
              <RefreshCw className="w-4 h-4" /> Regenerate
            </button>
          )}
        </div>

        {message.tts_error && (
          <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
            {message.tts_error}
          </p>
        )}

        {/* Source & Verification badges */}
        {!isUser && message.sources && message.sources.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-slate-200 flex flex-wrap gap-1.5">
            {message.sources.map((s, idx) => (
              <span
                key={idx}
                className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border ${
                  s.is_sample || s.verification_status === "demo_unverified"
                    ? "bg-amber-50 text-amber-900 border-amber-300"
                    : "bg-emerald-50 text-emerald-900 border-emerald-300"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {s.name} • {s.verification_status === "VERIFIED" ? "Officially verified information" : "Awaiting official confirmation"}
                {s.last_verified_at ? ` (${s.last_verified_at.slice(0, 10)})` : ""}
              </span>
            ))}
          </div>
        )}

        {!isUser && message.is_unanswered && onEscalate && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => onEscalate(message)}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[48px] rounded-xl text-sm font-semibold bg-[#E07A2F] hover:bg-[#cf6b22] text-white transition shadow-sm"
            >
              <AlertTriangle className="w-5 h-5" /> Request Human Helpdesk Volunteer
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
