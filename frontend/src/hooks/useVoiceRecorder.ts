import { useCallback, useEffect, useRef, useState } from "react";
import { LanguagePreference } from "../types";
import { SUPPORTED_LANGUAGES } from "../i18n/languages";

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

export function isOnDeviceSpeechSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function getOfflineSynthesisLanguages(): string[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  return Array.from(new Set(voices.map((v) => v.lang)));
}

export function speakOnDevice(text: string, langCode: string, onEnd?: () => void): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const meta = SUPPORTED_LANGUAGES.find((l) => l.code === langCode);
    utter.lang = meta?.speechLocale || "en-IN";
    utter.rate = 0.95;
    if (onEnd) utter.onend = onEnd;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function stopOnDeviceSpeech() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function useVoiceRecorder(language: LanguagePreference) {
  const [isRecording, setIsRecording] = useState(false);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [speechDetected, setSpeechDetected] = useState(false);
  const [noiseWarning, setNoiseWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState("");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadIntervalRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const cancelledRef = useRef(false);
  const liveTranscriptRef = useRef("");
  const speechDetectedRef = useRef(false);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (vadIntervalRef.current) {
      window.clearInterval(vadIntervalRef.current);
      vadIntervalRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  useEffect(() => () => cleanup(), [cleanup]);

  const startRecording = useCallback(async () => {
    setError(null);
    setNoiseWarning(null);
    setLiveTranscript("");
    liveTranscriptRef.current = "";
    speechDetectedRef.current = false;
    setSpeechDetected(false);
    setDurationSeconds(0);
    cancelledRef.current = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Microphone recording is not supported in this browser. Please type your question below.");
      return false;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            noiseSuppression: true,
            echoCancellation: true,
            autoGainControl: true,
          },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      streamRef.current = stream;
      chunksRef.current = [];

      // Real-time Voice Activity Detection (VAD) & ambient noise check via Web Audio API
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          let highNoiseTicks = 0;

          vadIntervalRef.current = window.setInterval(() => {
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i += 1) sum += dataArray[i];
            const avg = sum / dataArray.length;
            const norm = Math.min(100, Math.round((avg / 128) * 100));
            setAudioLevel(norm);
            if (norm >= 12) {
              speechDetectedRef.current = true;
              setSpeechDetected(true);
            }
            if (norm >= 72) {
              highNoiseTicks += 1;
              if (highNoiseTicks >= 8) {
                setNoiseWarning("Crowded background or overlapping voices detected. Please speak one at a time closer to the microphone.");
              }
            } else {
              highNoiseTicks = Math.max(0, highNoiseTicks - 1);
            }
          }, 150);
        }
      } catch {
        // Web Audio VAD optional if blocked by browser policy
      }

      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.start(250);
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        setDurationSeconds((s) => s + 1);
      }, 1000);

      const SpeechRec =
        (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition;

      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          const langMeta = language !== "auto" ? SUPPORTED_LANGUAGES.find((l) => l.code === language) : null;
          rec.lang = langMeta?.speechLocale || navigator.language || "en-IN";
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (event) => {
            let text = "";
            for (let i = 0; i < event.results.length; i += 1) {
              text += event.results[i][0].transcript + " ";
            }
            const trimmed = text.trim();
            liveTranscriptRef.current = trimmed;
            setLiveTranscript(trimmed);
            if (trimmed) {
              speechDetectedRef.current = true;
              setSpeechDetected(true);
            }
          };
          rec.onerror = () => {};
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // Optional Web Speech API
        }
      }

      return true;
    } catch {
      setError("Microphone permission denied or unavailable. Please allow microphone access or type your question.");
      cleanup();
      return false;
    }
  }, [cleanup, language]);

  const stopRecording = useCallback((): Promise<{
    blob: Blob;
    duration: number;
    transcriptHint: string;
    speechDetected: boolean;
  } | null> => {
    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current;
      if (!recorder || recorder.state === "inactive") {
        cleanup();
        setIsRecording(false);
        resolve(null);
        return;
      }
      const finalDuration = durationSeconds;

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const finalTranscript = liveTranscriptRef.current;
        const hadSpeech = speechDetectedRef.current || Boolean(finalTranscript);
        cleanup();
        setIsRecording(false);
        if (cancelledRef.current) {
          resolve(null);
        } else {
          resolve({
            blob,
            duration: Math.max(1, finalDuration),
            transcriptHint: finalTranscript,
            speechDetected: hadSpeech,
          });
        }
      };
      recorder.stop();
    });
  }, [cleanup, durationSeconds]);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    } else {
      cleanup();
      setIsRecording(false);
    }
    setLiveTranscript("");
    liveTranscriptRef.current = "";
  }, [cleanup]);

  return {
    isRecording,
    durationSeconds,
    audioLevel,
    speechDetected,
    noiseWarning,
    error,
    liveTranscript,
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
