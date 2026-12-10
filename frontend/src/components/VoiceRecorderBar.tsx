import React from "react";
import { Mic, Square, X, Loader2 } from "lucide-react";

interface VoiceRecorderBarProps {
  isRecording: boolean;
  durationSeconds: number;
  liveTranscript: string;
  isProcessing: boolean;
  onStart: () => void;
  onStop: () => void;
  onCancel: () => void;
}

export const VoiceRecorderBar: React.FC<VoiceRecorderBarProps> = ({
  isRecording,
  durationSeconds,
  liveTranscript,
  isProcessing,
  onStart,
  onStop,
  onCancel,
}) => {
  if (isProcessing) {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 min-h-[48px] rounded-xl bg-teal-50 border border-teal-300 text-sm font-medium text-[#0F4C5C]">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span>Processing speech & finding verified answer...</span>
      </div>
    );
  }

  if (isRecording) {
    return (
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-300">
        <span className="w-3 h-3 rounded-full bg-rose-600 animate-ping" />
        <span className="text-sm font-bold text-rose-800">Listening ({durationSeconds}s)</span>
        {liveTranscript && (
          <span className="text-sm text-slate-800 truncate max-w-[220px] italic">"{liveTranscript}"</span>
        )}
        <button
          type="button"
          onClick={onStop}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700"
        >
          <Square className="w-4 h-4 fill-current" /> Stop & Send
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-slate-200 text-slate-800 hover:bg-slate-300"
          aria-label="Cancel recording"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onStart}
      className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#0F4C5C] hover:bg-[#1B6B93] text-white transition shadow-md"
      aria-label="Speak in your language"
      title="Speak in your language"
    >
      <Mic className="w-7 h-7" />
    </button>
  );
};
