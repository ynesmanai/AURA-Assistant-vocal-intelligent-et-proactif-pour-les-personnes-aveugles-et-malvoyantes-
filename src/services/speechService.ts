import { Lang } from '../types/aura';

interface SpeechQueueItem {
  text: string;
  lang: Lang;
  rate: number;
  volume: number;
  onEnd?: () => void;
}

const speechQueue: SpeechQueueItem[] = [];
let isSpeakingNow = false;

function getSpeechLangTag(lang: Lang): string {
  if (lang === 'fr') return 'fr-FR';
  if (lang === 'en') return 'en-US';
  if (lang === 'tn') return 'ar-TN';
  return 'ar-SA';
}

function processQueue() {
  if (isSpeakingNow || speechQueue.length === 0) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    const item = speechQueue.shift();
    item?.onEnd?.();
    return;
  }

  const next = speechQueue.shift()!;
  isSpeakingNow = true;

  const utter = new SpeechSynthesisUtterance(next.text);
  const targetLang = getSpeechLangTag(next.lang);
  utter.lang = targetLang;
  utter.rate = next.rate;
  utter.volume = next.volume;

  const voices = window.speechSynthesis.getVoices();
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.split('-')[0]));
  if (matchedVoice) {
    utter.voice = matchedVoice;
  }

  const finish = () => {
    isSpeakingNow = false;
    next.onEnd?.();
    processQueue();
  };

  utter.onend = finish;
  utter.onerror = finish;
  window.speechSynthesis.speak(utter);
}

// Subtle audio earcons so blind/low-vision users hear when AURA starts/stops listening
export function playEarcon(kind: 'listenStart' | 'listenStop' | 'alert' | 'confirm') {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;

    if (kind === 'listenStart') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.12);
    } else if (kind === 'listenStop') {
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.12);
    } else if (kind === 'confirm') {
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(900, now + 0.16);
    } else {
      osc.frequency.setValueAtTime(420, now);
    }

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * Queues speech so consecutive messages are all read in full without cutting off the previous one.
 * Pass `interrupt = true` only when you explicitly want to replace current speech.
 */
export function speakText(
  text: string,
  lang: Lang,
  rate = 1.0,
  volume = 1.0,
  onEnd?: () => void,
  interrupt = false
) {
  if (!text.trim()) return;
  if (interrupt) {
    stopSpeaking();
  }
  speechQueue.push({ text, lang, rate, volume, onEnd });
  processQueue();
}

export function stopSpeaking() {
  speechQueue.length = 0;
  isSpeakingNow = false;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function createRecognizer(lang: Lang): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = getSpeechLangTag(lang);
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  return rec;
}
