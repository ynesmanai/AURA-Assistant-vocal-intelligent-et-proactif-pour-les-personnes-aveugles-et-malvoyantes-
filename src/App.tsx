import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  RotateCcw,
  Sun,
  Camera,
  PhoneCall,
  Settings,
  CheckCircle2,
  Trash2,
  Plus,
  Send,
  HeartHandshake,
  Contrast,
  Newspaper,
  KeyRound,
} from 'lucide-react';
import { AuraMessage, AuraSettings, AuraTask, Lang } from './types/aura';
import { createRecognizer, playEarcon, speakText, stopSpeaking } from './services/speechService';
import { fetchFreeWeather } from './services/weatherService';
import { fetchFreeNews } from './services/newsService';
import { askGeminiFree } from './services/geminiService';

const STORAGE_TASKS = 'aura_tasks_v2';
const STORAGE_SETTINGS = 'aura_settings_v2';

const ENV_GEMINI_KEY = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) ?? '';

const DEFAULT_SETTINGS: AuraSettings = {
  lang: 'fr',
  speechRate: 1.0,
  speechVolume: 1.0,
  highContrast: false,
  largeText: false,
  trustedContactName: 'Contact de confiance',
  trustedContactPhone: '',
  geminiApiKey: '',
};

const WELCOME_BY_LANG: Record<Lang, string> = {
  fr: 'Bonjour ! Je suis AURA, ta compagne vocale. Appuie sur Parler ou sur Espace pour me parler, ou lance ton débriefing du jour.',
  en: 'Hello! I am AURA, your voice companion. Press Speak or the Spacebar to talk with me, or start your daily debriefing.',
  ar: 'مرحباً! أنا أورا، رفيقتك الصوتية. اضغط على زر التحدث أو مفتاح المسافة للتحدث معي، أو اطلب موجز اليوم.',
  tn: 'Ahla bik! Ana AURA, m3ak b\'sawt. Enzel 3la Parler walla Espace bech ta7ki m3aya, walla etlob el débriefing mta3 elyoum.',
};

export function App() {
  const [settings, setSettings] = useState<AuraSettings>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS);
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [tasks, setTasks] = useState<AuraTask[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_TASKS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [messages, setMessages] = useState<AuraMessage[]>([
    {
      id: 'welcome',
      sender: 'aura',
      text: WELCOME_BY_LANG[settings.lang],
      timestamp: Date.now(),
    },
  ]);

  const [listening, setListening] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [newTaskInput, setNewTaskInput] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastSpokenRef = useRef<string>(messages[0].text);

  const lang: Lang = settings.lang;
  const effectiveGeminiKey = (settings.geminiApiKey || ENV_GEMINI_KEY).trim();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
    document.body.classList.toggle('high-contrast', settings.highContrast);
    document.body.classList.toggle('large-text', settings.largeText);
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TASKS, JSON.stringify(tasks));
    } catch {
      // Ignore storage errors
    }
  }, [tasks]);

  const auraReply = useCallback(
    (text: string, interrupt = false) => {
      const msg: AuraMessage = {
        id: `${Date.now()}-${Math.random()}`,
        sender: 'aura',
        text,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, msg]);
      setLiveAnnouncement(text);
      lastSpokenRef.current = text;
      speakText(text, settings.lang, settings.speechRate, settings.speechVolume, undefined, interrupt);
    },
    [settings.lang, settings.speechRate, settings.speechVolume]
  );

  const runDailyBriefing = useCallback(async () => {
    setBusy(true);
    const now = new Date();
    const locale = lang === 'en' ? 'en-US' : lang === 'ar' || lang === 'tn' ? 'ar-TN' : 'fr-FR';
    const dateStr = now.toLocaleDateString(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });

    let weatherPart = '';
    try {
      const w = await fetchFreeWeather();
      if (lang === 'tn') {
        weatherPart = `El ta9s fi ${w.city}: ${w.temperature} daraja, ${w.conditionText.tn}, i7timal el chta ${w.precipitationProb} fil miya.`;
      } else if (lang === 'ar') {
        weatherPart = `الطقس في ${w.city}: ${w.temperature} درجة، ${w.conditionText.ar}، واحتمال الأمطار ${w.precipitationProb} بالمئة.`;
      } else if (lang === 'en') {
        weatherPart = `Weather in ${w.city}: ${w.temperature} degrees, ${w.conditionText.en}, with a ${w.precipitationProb} percent chance of rain.`;
      } else {
        weatherPart = `Côté météo à ${w.city}, il fait ${w.temperature} degrés avec un temps ${w.conditionText.fr} et ${w.precipitationProb} pour cent de risque de pluie.`;
      }
    } catch {
      weatherPart =
        lang === 'en'
          ? 'Live weather is unavailable right now.'
          : lang === 'ar'
          ? 'الطقس غير متاح حالياً.'
          : 'La météo en direct est momentanément indisponible.';
    }

    let newsPart = '';
    try {
      const news = await fetchFreeNews(lang);
      if (lang === 'tn') {
        newsPart = `Aham el akhbar men ${news.source}: ${news.headlines.join('. ')}.`;
      } else if (lang === 'ar') {
        newsPart = `أبرز الأخبار من ${news.source}: ${news.headlines.join('. ')}.`;
      } else if (lang === 'en') {
        newsPart = `Top headlines from ${news.source}: ${news.headlines.join('. ')}.`;
      } else {
        newsPart = `Voici les trois titres du moment sur ${news.source} : ${news.headlines.join('. ')}.`;
      }
    } catch {
      newsPart = '';
    }

    const openTasks = tasks.filter((t) => !t.done);
    const tasksPart =
      openTasks.length > 0
        ? lang === 'en'
          ? `You also have ${openTasks.length} note${openTasks.length > 1 ? 's' : ''}: ${openTasks.map((t) => t.title).join(', ')}.`
          : lang === 'ar'
          ? `لديك ${openTasks.length} مهام: ${openTasks.map((t) => t.title).join('، ')}.`
          : `Tu as aussi ${openTasks.length} note${openTasks.length > 1 ? 's' : ''} : ${openTasks.map((t) => t.title).join(', ')}.`
        : '';

    const intro =
      lang === 'tn'
        ? `Sbéh el khir ! Lyoum ${dateStr}.`
        : lang === 'ar'
        ? `مرحباً، اليوم هو ${dateStr}.`
        : lang === 'en'
        ? `Good day! Today is ${dateStr}.`
        : `Bonjour ! Nous sommes ${dateStr}.`;

    const fullBriefing = [intro, weatherPart, newsPart, tasksPart].filter(Boolean).join(' ');
    auraReply(fullBriefing);
    setBusy(false);
  }, [lang, tasks, auraReply]);

  const readLiveNews = useCallback(async () => {
    setBusy(true);
    try {
      const news = await fetchFreeNews(lang);
      const text =
        lang === 'en'
          ? `Top headlines from ${news.source}: ${news.headlines.join('. ')}.`
          : lang === 'ar' || lang === 'tn'
          ? `أهم الأخبار من ${news.source}: ${news.headlines.join('. ')}.`
          : `Voici les trois titres principaux sur ${news.source} : ${news.headlines.join('. ')}.`;
      auraReply(text);
    } catch {
      auraReply(
        lang === 'en'
          ? 'Unable to fetch live news right now.'
          : 'Impossible de récupérer les actualités pour le moment.'
      );
    } finally {
      setBusy(false);
    }
  }, [lang, auraReply]);

  const processCommand = useCallback(
    async (rawInput: string) => {
      const cmd = rawInput.trim();
      if (!cmd) return;

      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, sender: 'user', text: cmd, timestamp: Date.now() },
      ]);

      const low = cmd.toLowerCase();

      // Stop / Repeat
      if (/(^|\b)(stop|silence|tais-toi|arrête|اسكت|توقف|yizzi)(\b|$)/i.test(low)) {
        stopSpeaking();
        return;
      }
      if (/(répète|repeat|redis|عاود)/i.test(low)) {
        speakText(lastSpokenRef.current, lang, settings.speechRate, settings.speechVolume, undefined, true);
        return;
      }

      // Briefing or Weather
      if (/(briefing|débriefing|résumé|météo|weather|ta9s|الطقس|موجز)/i.test(low)) {
        await runDailyBriefing();
        return;
      }

      // News
      if (/(actualités|actu|infos|news|titres|أخبار|mosaique)/i.test(low)) {
        await readLiveNews();
        return;
      }

      // Add task by voice
      const addMatch = cmd.match(/^(?:ajoute|note|rappelle-moi|rappel|add task|remind me)\s*(?:de|d'|to|:)?\s*(.+)$/i);
      if (addMatch && addMatch[1]) {
        const title = addMatch[1].trim();
        const created: AuraTask = {
          id: `t-${Date.now()}`,
          title,
          done: false,
          createdAt: Date.now(),
        };
        setTasks((prev) => [...prev, created]);
        playEarcon('confirm');
        auraReply(lang === 'en' ? `Noted: ${title}.` : `C’est noté : ${title}.`);
        return;
      }

      // Natural conversation via Gemini (supports FR, EN, AR, TN Derja!)
      if (effectiveGeminiKey) {
        setBusy(true);
        try {
          const reply = await askGeminiFree(effectiveGeminiKey, cmd, lang, tasks);
          auraReply(reply);
        } catch (err) {
          auraReply(
            lang === 'en'
              ? `Sorry, I could not reach Gemini: ${err instanceof Error ? err.message : 'error'}.`
              : `Désolée, je n’ai pas pu joindre Gemini : ${err instanceof Error ? err.message : 'erreur'}.`
          );
        } finally {
          setBusy(false);
        }
      } else {
        auraReply(
          lang === 'en'
            ? 'Please add your free Gemini API key in Settings so we can chat naturally in any language.'
            : 'Ajoute ta clé gratuite Gemini dans Paramètres pour que nous puissions discuter librement en français, anglais, arabe ou tunisien.'
        );
      }
    },
    [auraReply, effectiveGeminiKey, lang, readLiveNews, runDailyBriefing, settings.speechRate, settings.speechVolume, tasks]
  );

  const toggleListening = useCallback(() => {
    if (listening) {
      setListening(false);
      playEarcon('listenStop');
      return;
    }
    const rec = createRecognizer(lang);
    if (!rec) {
      auraReply(
        lang === 'en'
          ? 'Speech recognition is not supported on this browser. Please use Chrome or Edge.'
          : 'La reconnaissance vocale nécessite Chrome ou Edge. Tu peux aussi écrire ton message ci-dessous.'
      );
      return;
    }
    stopSpeaking();
    playEarcon('listenStart');
    setListening(true);

    rec.onresult = (ev) => {
      const transcript = ev.results[0]?.[0]?.transcript ?? '';
      setListening(false);
      playEarcon('listenStop');
      if (transcript) {
        processCommand(transcript);
      }
    };
    rec.onerror = () => {
      setListening(false);
      playEarcon('listenStop');
    };
    rec.onend = () => {
      setListening(false);
    };
    rec.start();
  }, [listening, lang, auraReply, processCommand]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        toggleListening();
      } else if (e.key === 'Escape') {
        stopSpeaking();
      } else if (e.key.toLowerCase() === 'r') {
        speakText(lastSpokenRef.current, lang, settings.speechRate, settings.speechVolume, undefined, true);
      } else if (e.key.toLowerCase() === 'b') {
        runDailyBriefing();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleListening, lang, settings.speechRate, settings.speechVolume, runDailyBriefing]);

  const openCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      auraReply(lang === 'en' ? 'Camera unavailable on this device.' : 'Caméra non disponible sur cet appareil.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 50);
    } catch {
      auraReply(lang === 'en' ? 'Camera permission denied.' : 'Accès à la caméra refusé.');
    }
  };

  const closeCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const analyzeCameraFrame = async () => {
    if (!videoRef.current) return;
    if (!effectiveGeminiKey) {
      auraReply(
        lang === 'en'
          ? 'Please add your free Gemini API key in Settings to use camera description.'
          : 'Ajoute ta clé gratuite Gemini dans Paramètres pour activer la description par caméra.'
      );
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const base64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];

    setBusy(true);
    try {
      const prompt =
        lang === 'tn'
          ? 'Wasfelli chnouwa 9oddem el caméra b\'derja tounsiya, w a9ra ay ktiba mawjouda.'
          : lang === 'ar'
          ? 'صفي لي بإيجاز ما أمام الكاميرا واقرئي أي نص واضح.'
          : lang === 'en'
          ? 'Briefly describe what is in front of the camera for a visually impaired person, and read any visible text.'
          : 'Décris brièvement et chaleureusement ce qui est devant la caméra, et lis tout texte visible.';
      const reply = await askGeminiFree(effectiveGeminiKey, prompt, lang, tasks, base64);
      auraReply(reply);
      closeCamera();
    } catch (err) {
      auraReply(
        lang === 'en'
          ? `Camera analysis error: ${err instanceof Error ? err.message : 'unknown'}.`
          : `Erreur d’analyse caméra : ${err instanceof Error ? err.message : 'inconnue'}.`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app-shell">
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Header */}
      <header className="header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <HeartHandshake size={23} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem' }}>AURA</h1>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              {lang === 'en'
                ? 'Your warm vocal companion'
                : lang === 'tn'
                ? 'Sadi9tek el sawtiya'
                : lang === 'ar'
                ? 'رفيقتك الصوتية الدافئة'
                : 'Ta compagne vocale bienveillante'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          {/* 4-Language Selector: FR, EN, AR, TN */}
          <div className="lang-group" role="group" aria-label="Langue">
            {(
              [
                ['fr', 'FR'],
                ['en', 'EN'],
                ['ar', 'عربي'],
                ['tn', 'تونسي'],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                className={`lang-pill ${lang === code ? 'active' : ''}`}
                onClick={() => setSettings((s) => ({ ...s, lang: code }))}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            className="btn"
            onClick={() => setSettings((s) => ({ ...s, highContrast: !s.highContrast }))}
            aria-pressed={settings.highContrast}
          >
            <Contrast size={18} />
          </button>

          <button
            className="btn"
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
          >
            <Settings size={18} />
            {lang === 'en' ? 'Settings' : 'Paramètres'}
          </button>
        </div>
      </header>

      {/* Friendly prompt if Gemini key is not yet set */}
      {!effectiveGeminiKey && (
        <div
          className="panel"
          style={{
            marginBottom: '18px',
            borderColor: 'var(--accent)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <KeyRound size={20} color="var(--accent)" />
            <span>
              {lang === 'en'
                ? 'Add your free Google AI Studio (Gemini) key in Settings to unlock full voice chat & camera description.'
                : 'Ajoute ta clé gratuite Google AI Studio (Gemini) dans Paramètres pour discuter librement (FR/EN/AR/TN) et activer la caméra.'}
            </span>
          </div>
          <button className="btn btn-primary" onClick={() => setShowSettings(true)}>
            {lang === 'en' ? 'Open Settings' : 'Configurer ma clé'}
          </button>
        </div>
      )}

      {/* Settings Drawer */}
      {showSettings && (
        <section className="panel" style={{ marginBottom: '20px' }} aria-label="Paramètres">
          <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
            {lang === 'en' ? 'Voice, Accessibility & Gemini Key' : 'Voix, Accessibilité & Clé Gemini'}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '16px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span>{`Débit vocal (${settings.speechRate.toFixed(1)}x)`}</span>
              <input
                type="range"
                min="0.7"
                max="1.6"
                step="0.1"
                value={settings.speechRate}
                onChange={(e) => setSettings((s) => ({ ...s, speechRate: Number(e.target.value) }))}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span>{lang === 'en' ? 'Large Text' : 'Texte agrandi'}</span>
              <button
                className="btn"
                onClick={() => setSettings((s) => ({ ...s, largeText: !s.largeText }))}
              >
                {settings.largeText ? 'Activé (21px)' : 'Standard (17px)'}
              </button>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span>{lang === 'en' ? 'Trusted Contact (Phone)' : 'Contact de confiance (tél.)'}</span>
              <input
                type="tel"
                value={settings.trustedContactPhone}
                onChange={(e) => setSettings((s) => ({ ...s, trustedContactPhone: e.target.value }))}
                placeholder="+216 ..."
                style={{ padding: '10px', borderRadius: '10px', background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)' }}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span>Clé Gemini (Google AI Studio)</span>
              <input
                type="password"
                value={settings.geminiApiKey}
                onChange={(e) => setSettings((s) => ({ ...s, geminiApiKey: e.target.value }))}
                placeholder="AIza..."
                style={{ padding: '10px', borderRadius: '10px', background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)' }}
              />
            </label>
          </div>
        </section>
      )}

      {/* Voice-First Hero Orb */}
      <section className="voice-orb-wrap" aria-label="Contrôle vocal">
        <button
          className={`voice-orb ${listening ? 'listening' : ''}`}
          onClick={toggleListening}
          aria-pressed={listening}
        >
          {listening ? <MicOff size={36} /> : <Mic size={36} />}
          <span style={{ fontSize: '0.9rem' }}>
            {listening ? (lang === 'en' ? 'Listening…' : 'Je t’écoute…') : (lang === 'en' ? 'SPEAK' : 'PARLER')}
          </span>
        </button>

        <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          {lang === 'en'
            ? 'Shortcuts: [Space] Speak · [B] Briefing · [R] Repeat · [Esc] Stop'
            : 'Raccourcis : [Espace] Parler · [B] Débriefing · [R] Répéter · [Échap] Stop'}
        </div>

        <div className="quick-actions">
          <button className="btn btn-primary" onClick={runDailyBriefing} disabled={busy}>
            <Sun size={18} />
            {lang === 'en' ? 'Daily Briefing' : 'Débriefing'}
          </button>
          <button className="btn" onClick={readLiveNews} disabled={busy}>
            <Newspaper size={18} />
            {lang === 'en' ? 'Tunisia / World News' : 'Actualités'}
          </button>
          <button className="btn" onClick={openCamera}>
            <Camera size={18} />
            {lang === 'en' ? 'Describe Scene' : 'Caméra'}
          </button>
          <button
            className="btn"
            onClick={() =>
              speakText(lastSpokenRef.current, lang, settings.speechRate, settings.speechVolume, undefined, true)
            }
          >
            <RotateCcw size={18} />
            {lang === 'en' ? 'Repeat' : 'Répéter'}
          </button>
          <button className="btn btn-warm" onClick={stopSpeaking}>
            <VolumeX size={18} />
            {lang === 'en' ? 'Stop Voice' : 'Stop Voix'}
          </button>
          {settings.trustedContactPhone && (
            <a className="btn btn-danger" href={`tel:${settings.trustedContactPhone}`}>
              <PhoneCall size={18} />
              {lang === 'en' ? 'Trusted Call' : 'Appel Confiance'}
            </a>
          )}
        </div>
      </section>

      {/* Camera Modal */}
      {cameraOpen && (
        <section className="panel" style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
              {lang === 'en' ? 'Camera — Assisted Description' : 'Caméra — Description assistée'}
            </h2>
            <button className="btn" onClick={closeCamera}>
              {lang === 'en' ? 'Close' : 'Fermer'}
            </button>
          </div>
          <video ref={videoRef} autoPlay playsInline style={{ width: '100%', maxHeight: '300px', borderRadius: '12px', background: '#000' }} />
          <div style={{ marginTop: '12px' }}>
            <button className="btn btn-primary" onClick={analyzeCameraFrame} disabled={busy}>
              <Volume2 size={18} />
              {busy
                ? lang === 'en' ? 'Analyzing…' : 'Analyse en cours…'
                : lang === 'en' ? 'Describe Aloud' : 'Décrire à haute voix'}
            </button>
          </div>
        </section>
      )}

      {/* Main Content Grid */}
      <main className="main-grid">
        <section className="panel" aria-label="Conversation">
          <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
            {lang === 'en' ? 'Conversation' : 'Discussion avec AURA'}
          </h2>
          <div className="chat-log">
            {messages.map((m) => (
              <div key={m.id} className={`msg ${m.sender}`}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '4px', fontWeight: 700 }}>
                  {m.sender === 'user' ? (lang === 'en' ? 'You' : 'Toi') : 'AURA'}
                </div>
                <div>{m.text}</div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!textInput.trim()) return;
              const val = textInput;
              setTextInput('');
              processCommand(val);
            }}
            style={{ display: 'flex', gap: '10px' }}
          >
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                lang === 'en'
                  ? 'Speak or type in FR, EN, AR, or Tunisian...'
                  : 'Parle ou écris en français, tunisien, arabe ou anglais...'
              }
              style={{
                flex: 1,
                padding: '12px 14px',
                borderRadius: '12px',
                background: 'var(--bg)',
                color: 'var(--text)',
                border: '1.5px solid var(--border)',
              }}
            />
            <button type="submit" className="btn btn-primary" aria-label="Envoyer">
              <Send size={18} />
            </button>
          </form>
        </section>

        {/* Optional Personal Notes */}
        <section className="panel" aria-label="Notes">
          <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
            {lang === 'en' ? 'Personal Notes' : 'Bloc-notes vocal'} ({tasks.filter((t) => !t.done).length})
          </h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newTaskInput.trim()) return;
              setTasks((prev) => [
                ...prev,
                { id: `t-${Date.now()}`, title: newTaskInput.trim(), done: false, createdAt: Date.now() },
              ]);
              setNewTaskInput('');
            }}
            style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}
          >
            <input
              type="text"
              value={newTaskInput}
              onChange={(e) => setNewTaskInput(e.target.value)}
              placeholder={lang === 'en' ? 'Add a quick note...' : 'Ajouter un mémo...'}
              style={{
                flex: 1,
                padding: '10px 12px',
                borderRadius: '12px',
                background: 'var(--bg)',
                color: 'var(--text)',
                border: '1.5px solid var(--border)',
              }}
            />
            <button type="submit" className="btn btn-primary" aria-label="Ajouter">
              <Plus size={18} />
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {tasks.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                {lang === 'en'
                  ? 'No notes yet. Say "Add ..." or type one above.'
                  : 'Aucune note pour l’instant. Dis « Ajoute ... » ou écris-la ci-dessus.'}
              </div>
            ) : (
              tasks.map((task) => (
                <div key={task.id} className={`task-item ${task.done ? 'done' : ''}`}>
                  <div style={{ fontWeight: 700 }}>{task.title}</div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      className="btn"
                      style={{ padding: '8px 10px' }}
                      onClick={() =>
                        setTasks((prev) =>
                          prev.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t))
                        )
                      }
                      aria-label="Terminer"
                    >
                      <CheckCircle2 size={18} color={task.done ? 'var(--accent-sage)' : 'currentColor'} />
                    </button>
                    <button
                      className="btn"
                      style={{ padding: '8px 10px' }}
                      onClick={() => setTasks((prev) => prev.filter((t) => t.id !== task.id))}
                      aria-label="Supprimer"
                    >
                      <Trash2 size={18} color="var(--danger)" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
