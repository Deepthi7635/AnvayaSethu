import React, { useEffect, useRef, useState } from "react";
import { Play, Pause, Square, RotateCcw } from "lucide-react";
import { AudioMeta } from "../types";
import { speakOnDevice, stopOnDeviceSpeech } from "../hooks/useVoiceRecorder";
import { resolveApiUrl } from "../services/api";

interface AudioPlayerProps {
  audio?: AudioMeta | null;
  fallbackText?: string;
  language?: string;
  autoPlay?: boolean;
  label?: string;
  onSpeakingChange?: (speaking: boolean) => void;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  audio,
  fallbackText,
  language = "en",
  autoPlay = false,
  label = "Play",
  onSpeakingChange,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  const src = audio?.localBlobUrl || resolveApiUrl(audio?.url);

  useEffect(() => {
    onSpeakingChange?.(playing);
  }, [playing, onSpeakingChange]);

  useEffect(() => {
    if (autoPlay && src && audioRef.current) {
      audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  }, [autoPlay, src]);

  const handlePlayPause = () => {
    if (src && audioRef.current) {
      if (playing) {
        audioRef.current.pause();
        setPlaying(false);
      } else {
        audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      }
      return;
    }
    if (fallbackText) {
      if (playing) {
        stopOnDeviceSpeech();
        setPlaying(false);
      } else {
        const started = speakOnDevice(fallbackText, language, () => setPlaying(false));
        if (started) setPlaying(true);
      }
    }
  };

  const handleStop = () => {
    if (src && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    stopOnDeviceSpeech();
    setPlaying(false);
  };

  const handleReplay = () => {
    if (src && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else if (fallbackText) {
      const started = speakOnDevice(fallbackText, language, () => setPlaying(false));
      if (started) setPlaying(true);
    }
  };

  if (!src && !fallbackText) return null;

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      {src && (
        <audio
          ref={audioRef}
          src={src}
          onEnded={() => setPlaying(false)}
          onPause={() => setPlaying(false)}
          onPlay={() => setPlaying(true)}
        />
      )}
      <button
        type="button"
        onClick={handlePlayPause}
        className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[48px] rounded-xl text-sm font-semibold bg-[#0A2540] text-white hover:bg-[#0F4C5C] transition"
        aria-label={playing ? "Pause audio" : label}
      >
        {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
        <span>{playing ? "Pause" : label}</span>
      </button>

      <button
        type="button"
        onClick={handleReplay}
        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[48px] rounded-xl text-sm font-semibold bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-300 transition"
        aria-label="Replay audio"
      >
        <RotateCcw className="w-4 h-4" />
        <span>Replay</span>
      </button>

      <button
        type="button"
        onClick={handleStop}
        disabled={!playing}
        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[48px] rounded-xl text-sm font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 disabled:opacity-40 transition"
        aria-label="Stop audio"
      >
        <Square className="w-4 h-4 fill-current" />
        <span>Stop</span>
      </button>
    </div>
  );
};
