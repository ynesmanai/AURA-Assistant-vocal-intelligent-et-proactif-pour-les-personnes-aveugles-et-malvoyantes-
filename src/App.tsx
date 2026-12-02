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
  Sparkles,
  Contrast,
  Newspaper,
} from 'lucide-react';
import { AuraMessage, AuraSettings, AuraTask, Lang } from './types/aura';
import { createRecognizer, playEarcon, speakText, stopSpeaking } from './services/speechService';
import { fetchFreeWeather } from './services/weatherService';
import { fetchFreeNews } from './services/newsService';
import { askGeminiFree } from './services/geminiService';

const STORAGE_TASKS = 'aura_tasks_v1';
const STORAGE_SETTINGS = 'aura_settings_v1';

const DEFAULT_SETTINGS: AuraSettings = {
  lang: 'fr',
  speechRate: 1.0,
  speechVolume: 1.0,
  highContrast: false,
  largeText: false,
  trustedContactName: 'Maman / Contact de confiance',
  trustedContactPhone: '',
  briefingTime: '08:00',
  geminiApiKey: '',
};

const DEFAULT_TASKS: AuraTask[] = [
  { id: 't1', title: 'Rendez-vous médical', time: '14:30', done: false, createdAt: Date.now() },
  { id: 't2', title: 'Appeler la pharmacie', time: '17:00', done: false, createdAt: Date.now() },
];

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
      return raw ? JSON.parse(raw) : DEFAULT_TASKS;
    } catch {
      return DEFAULT_TASKS;
    }
  });

  const [messages, setMessages] = useState<AuraMessage[]>([
    {
      id: 'welcome',
      sender: 'aura',
      text:
        settings.lang === 'fr'
          ? 'Bonjour, je suis AURA. Appuyez sur Parler ou sur la touche Espace pour me donner une commande vocale, ou demandez votre briefing du jour.'
          : 'Hello, I am AURA. Press Speak or the Spacebar to give a voice command, or ask for your daily briefing.',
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
    (
      text: string,
      sender: 'aura' | 'proactive' = 'aura',
      pendingAction?: AuraMessage['pendingAction']
    ) => {
      const msg: AuraMessage = {
        id: `${Date.now()}-${Math.random()}`,
        sender,
        text,
        timestamp: Date.now(),
        requiresConfirmation: Boolean(pendingAction),
        pendingAction,
      };
      setMessages((prev) => [...prev, msg]);
      setLiveAnnouncement(text);
      lastSpokenRef.current = text;
      speakText(text, settings.lang, settings.speechRate, settings.speechVolume);
    },
    [settings.lang, settings.speechRate, settings.speechVolume]
  );

  const runDailyBriefing = useCallback(async () => {
    setBusy(true);
    const now = new Date();
    const dateStr = now.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    const openTasks = tasks.filter((t) => !t.done);

    let weatherPart = '';
    try {
      const w = await fetchFreeWeather();
      weatherPart =
        lang === 'fr'
          ? `Météo à ${w.city} : ${w.temperature} degrés, ${w.conditionText.fr}, risque de pluie ${w.precipitationProb} pour cent.`
          : `Weather in ${w.city}: ${w.temperature} degrees, ${w.conditionText.en}, ${w.precipitationProb} percent chance of rain.`;
    } catch {
      weatherPart =
        lang === 'fr'
          ? 'La météo en direct est momentanément indisponible.'
          : 'Live weather is temporarily unavailable.';
    }

    const tasksPart =
      openTasks.length === 0
        ? lang === 'fr'
          ? 'Vous n’avez aucune tâche en attente aujourd’hui.'
          : 'You have no pending tasks today.'
        : lang === 'fr'
        ? `Vous avez ${openTasks.length} tâche${openTasks.length > 1 ? 's' : ''} prévue${
            openTasks.length > 1 ? 's' : ''
          } : ${openTasks.map((t) => `${t.title}${t.time ? ` à ${t.time}` : ''}`).join(', ')}.`
        : `You have ${openTasks.length} pending task${openTasks.length > 1 ? 's' : ''}: ${openTasks
            .map((t) => `${t.title}${t.time ? ` at ${t.time}` : ''}`)
            .join(', ')}.`;

    let newsPart = '';
    try {
      const news = await fetchFreeNews(lang);
      newsPart =
        lang === 'fr'
          ? `Actualités selon ${news.source} : ${news.headlines.join('. ')}.`
          : `Top news from ${news.source}: ${news.headlines.join('. ')}.`;
    } catch {
      newsPart =
        lang === 'fr'
          ? 'Les actualités en direct sont momentanément indisponibles.'
          : 'Live news is temporarily unavailable.';
    }

    const fullBriefing =
      lang === 'fr'
        ? `Voici votre briefing du ${dateStr}. ${weatherPart} ${tasksPart} ${newsPart}`
        : `Here is your briefing for ${dateStr}. ${weatherPart} ${tasksPart} ${newsPart}`;

    auraReply(fullBriefing, 'aura');

    // Proactive follow-up if there is a timed task
    const firstTimed = openTasks.find((t) => Boolean(t.time));
    if (firstTimed) {
      const followUp =
        lang === 'fr'
          ? `Souhaitez-vous que j’ajoute un rappel pour préparer votre déplacement avant « ${firstTimed.title} » (${firstTimed.time}) ?`
          : `Would you like me to add a departure reminder before "${firstTimed.title}" (${firstTimed.time})?`;
      setTimeout(() => {
        auraReply(followUp, 'proactive', {
          type: 'add_departure_reminder',
          label:
            lang === 'fr'
              ? `Préparer départ : ${firstTimed.title}`
              : `Prepare departure: ${firstTimed.title}`,
          time: firstTimed.time,
        });
      }, 900);
    }

    setBusy(false);
  }, [lang, tasks, auraReply]);

  const readLiveNews = useCallback(async () => {
    setBusy(true);
    try {
      const news = await fetchFreeNews(lang);
      const text =
        lang === 'fr'
          ? `Voici les trois titres principaux selon ${news.source} : ${news.headlines.join('. ')}.`
          : `Here are the top three headlines from ${news.source}: ${news.headlines.join('. ')}.`;
      auraReply(text);
    } catch {
      auraReply(
        lang === 'fr'
          ? 'Impossible de récupérer les actualités pour le moment.'
          : 'Unable to fetch live news right now.'
      );
    } finally {
      setBusy(false);
    }
  }, [lang, auraReply]);

  const handleConfirmPending = (msgId: string, accepted: boolean) => {
    const target = messages.find((m) => m.id === msgId);
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, requiresConfirmation: false } : m))
    );
    if (!target?.pendingAction) return;

    if (accepted) {
      playEarcon('confirm');
      if (target.pendingAction.type === 'add_departure_reminder') {
        const added: AuraTask = {
          id: `t-${Date.now()}`,
          title: target.pendingAction.label,
          time: target.pendingAction.time,
          done: false,
          createdAt: Date.now(),
        };
        setTasks((prev) => [...prev, added]);
        auraReply(
          lang === 'fr'
            ? `C’est noté. Rappel « ${added.title} » ajouté à votre liste.`
            : `Confirmed. Reminder "${added.title}" added to your list.`
        );
      }
    } else {
      auraReply(lang === 'fr' ? 'Très bien, action annulée.' : 'Understood, action cancelled.');
    }
  };

  const processCommand = useCallback(
    async (rawInput: string) => {
      const cmd = rawInput.trim();
      if (!cmd) return;

      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, sender: 'user', text: cmd, timestamp: Date.now() },
      ]);

      const low = cmd.toLowerCase();

      // Check if answering a pending proactive confirmation by voice ("oui" / "non")
      const lastPending = [...messages].reverse().find((m) => m.requiresConfirmation);
      if (lastPending && /^(oui|yes|ok|d'accord|vas-y)$/i.test(low)) {
        handleConfirmPending(lastPending.id, true);
        return;
      }
      if (lastPending && /^(non|no|annule|cancel)$/i.test(low)) {
        handleConfirmPending(lastPending.id, false);
        return;
      }

      // 1. Stop / Repeat
      if (/(^|\b)(stop|silence|tais-toi|arrête)(\b|$)/i.test(low)) {
        stopSpeaking();
        return;
      }
      if (/(répète|repeat|redis)/i.test(low)) {
        speakText(lastSpokenRef.current, lang, settings.speechRate, settings.speechVolume);
        return;
      }

      // 2. Briefing, Weather, or News
      if (/(briefing|résumé)/i.test(low)) {
        await runDailyBriefing();
        return;
      }
      if (/(actualités|actu|infos|news|titres)/i.test(low)) {
        await readLiveNews();
        return;
      }
      if (/(météo|weather|temps fait-il)/i.test(low)) {
        await runDailyBriefing();
        return;
      }

      // 3. Time & Date
      if (/(quelle heure|l'heure|what time|date)/i.test(low)) {
        const now = new Date();
        const text =
          lang === 'fr'
            ? `Il est ${now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}, nous sommes le ${now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}.`
            : `It is ${now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} on ${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}.`;
        auraReply(text);
        return;
      }

      // 4. Add task by voice
      const addMatch = cmd.match(/^(?:ajoute|rappelle-moi|rappel|add task|remind me)\s*(?:de|d'|to|:)?\s*(.+)$/i);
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
        auraReply(
          lang === 'fr'
            ? `Tâche ajoutée : ${title}.`
            : `Task added: ${title}.`
        );
        return;
      }

      // 5. List tasks
      if (/(mes tâches|tâches|rappels|my tasks|reminders)/i.test(low)) {
        const open = tasks.filter((t) => !t.done);
        if (open.length === 0) {
          auraReply(lang === 'fr' ? 'Vous n’avez aucune tâche en cours.' : 'You have no pending tasks.');
        } else {
          const list = open.map((t, i) => `${i + 1}, ${t.title}${t.time ? ` à ${t.time}` : ''}`).join('. ');
          auraReply(
            lang === 'fr'
              ? `Voici vos ${open.length} tâches : ${list}.`
              : `Here are your ${open.length} tasks: ${list}.`
          );
        }
        return;
      }

      // 6. Help
      if (/(aide|help|que peux-tu faire)/i.test(low)) {
        auraReply(
          lang === 'fr'
            ? 'Vous pouvez dire : Briefing du jour, Quelle heure est-il, Ajoute une tâche, Quelles sont mes tâches, Répète, ou Stop.'
            : 'You can say: Daily briefing, What time is it, Add task, My tasks, Repeat, or Stop.'
        );
        return;
      }

      // 7. Optional Free Gemini AI fallback
      if (settings.geminiApiKey.trim()) {
        setBusy(true);
        try {
          const reply = await askGeminiFree(settings.geminiApiKey, cmd, lang, tasks);
          auraReply(reply);
        } catch (err) {
          auraReply(
            lang === 'fr'
              ? `Erreur de l’assistant IA : ${err instanceof Error ? err.message : 'inconnue'}.`
              : `AI assistant error: ${err instanceof Error ? err.message : 'unknown'}.`
          );
        } finally {
          setBusy(false);
        }
      } else {
        auraReply(
          lang === 'fr'
            ? 'Commande non reconnue en mode hors-ligne. Dites « Aide » pour les commandes vocales, ou ajoutez une clé gratuite Google AI Studio dans les Paramètres pour discuter librement.'
            : 'Command not recognized in offline mode. Say "Help" for voice commands, or add a free Google AI Studio key in Settings for open conversation.'
        );
      }
    },
    [auraReply, lang, messages, readLiveNews, runDailyBriefing, settings.geminiApiKey, settings.speechRate, settings.speechVolume, tasks]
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
        lang === 'fr'
          ? 'La reconnaissance vocale n’est pas supportée sur ce navigateur. Utilisez Chrome ou Edge, ou saisissez votre commande ci-dessous.'
          : 'Speech recognition is not supported in this browser. Use Chrome or Edge, or type your command below.'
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

  // Global keyboard shortcuts for blind & low-vision accessibility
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
        speakText(lastSpokenRef.current, lang, settings.speechRate, settings.speechVolume);
      } else if (e.key.toLowerCase() === 'b') {
        runDailyBriefing();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleListening, lang, settings.speechRate, settings.speechVolume, runDailyBriefing]);

  const openCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      auraReply(lang === 'fr' ? 'Caméra non disponible sur cet appareil.' : 'Camera unavailable on this device.');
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
      auraReply(lang === 'fr' ? 'Accès à la caméra refusé.' : 'Camera permission denied.');
    }
  };

  const closeCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const analyzeCameraFrame = async () => {
    if (!videoRef.current) return;
    if (!settings.geminiApiKey.trim()) {
      auraReply(
        lang === 'fr'
          ? 'Pour décrire la scène ou lire un texte avec la caméra, ajoutez votre clé gratuite Google AI Studio dans les Paramètres.'
          : 'To describe the scene or read text with the camera, add your free Google AI Studio key in Settings.'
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
        lang === 'fr'
          ? 'Décris brièvement ce qui est devant la caméra pour une personne malvoyante, et lis tout texte visible.'
          : 'Briefly describe what is in front of the camera for a visually impaired person, and read any visible text.';
      const reply = await askGeminiFree(settings.geminiApiKey, prompt, lang, tasks, base64);
      auraReply(reply);
      closeCamera();
    } catch (err) {
      auraReply(
        lang === 'fr'
          ? `Erreur d’analyse caméra : ${err instanceof Error ? err.message : 'inconnue'}.`
          : `Camera analysis error: ${err instanceof Error ? err.message : 'unknown'}.`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app-shell">
      {/* Screen-reader live region */}
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Header */}
      <header className="header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Sparkles size={22} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem' }}>AURA</h1>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {lang === 'fr'
                ? 'Assistant vocal intelligent & proactif'
                : 'Intelligent & Proactive Voice Assistant'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            className="btn"
            onClick={() => setSettings((s) => ({ ...s, highContrast: !s.highContrast }))}
            aria-pressed={settings.highContrast}
          >
            <Contrast size={18} />
            {lang === 'fr' ? 'Contraste' : 'Contrast'}
          </button>
          <button
            className="btn"
            onClick={() => setSettings((s) => ({ ...s, lang: s.lang === 'fr' ? 'en' : 'fr' }))}
          >
            {lang === 'fr' ? 'EN' : 'FR'}
          </button>
          <button
            className="btn"
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
          >
            <Settings size={18} />
            {lang === 'fr' ? 'Paramètres' : 'Settings'}
          </button>
        </div>
      </header>

      {/* Settings Drawer */}
      {showSettings && (
        <section className="panel" style={{ marginBottom: '20px' }} aria-label="Paramètres">
          <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
            {lang === 'fr' ? 'Paramètres d’Accessibilité & IA (100% Gratuit)' : 'Accessibility & Free AI Settings'}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span>
                {lang === 'fr' ? `Débit vocal (${settings.speechRate.toFixed(1)}x)` : `Speech Rate (${settings.speechRate.toFixed(1)}x)`}
              </span>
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
              <span>{lang === 'fr' ? 'Texte agrandi' : 'Large Text'}</span>
              <button
                className="btn"
                onClick={() => setSettings((s) => ({ ...s, largeText: !s.largeText }))}
              >
                {settings.largeText
                  ? lang === 'fr' ? 'Activé (21px)' : 'Enabled (21px)'
                  : lang === 'fr' ? 'Standard (17px)' : 'Standard (17px)'}
              </button>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span>{lang === 'fr' ? 'Contact de confiance (tél.)' : 'Trusted Contact (Phone)'}</span>
              <input
                type="tel"
                value={settings.trustedContactPhone}
                onChange={(e) => setSettings((s) => ({ ...s, trustedContactPhone: e.target.value }))}
                placeholder="+216 ..."
                style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)' }}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span>
                {lang === 'fr'
                  ? 'Clé Gemini gratuite (optionnelle, sans carte bancaire)'
                  : 'Free Gemini API Key (optional, no card needed)'}
              </span>
              <input
                type="password"
                value={settings.geminiApiKey}
                onChange={(e) => setSettings((s) => ({ ...s, geminiApiKey: e.target.value }))}
                placeholder="AIza..."
                style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)' }}
              />
            </label>
          </div>
        </section>
      )}

      {/* Voice-First Hero Orb */}
      <section className="voice-orb-wrap" aria-label={lang === 'fr' ? 'Contrôle vocal' : 'Voice Control'}>
        <button
          className={`voice-orb ${listening ? 'listening' : ''}`}
          onClick={toggleListening}
          aria-pressed={listening}
          aria-label={listening ? (lang === 'fr' ? 'Arrêter l’écoute' : 'Stop listening') : (lang === 'fr' ? 'Parler à AURA (Espace)' : 'Speak to AURA (Space)')}
        >
          {listening ? <MicOff size={36} /> : <Mic size={36} />}
          <span style={{ fontSize: '0.88rem' }}>
            {listening ? (lang === 'fr' ? 'Écoute…' : 'Listening…') : (lang === 'fr' ? 'PARLER' : 'SPEAK')}
          </span>
        </button>

        <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          {lang === 'fr'
            ? 'Raccourcis clavier : [Espace] Parler · [B] Briefing · [R] Répéter · [Échap] Stop'
            : 'Keyboard shortcuts: [Space] Speak · [B] Briefing · [R] Repeat · [Esc] Stop'}
        </div>

        <div className="quick-actions">
          <button className="btn btn-primary" onClick={runDailyBriefing} disabled={busy}>
            <Sun size={18} />
            {lang === 'fr' ? 'Briefing du Jour' : 'Daily Briefing'}
          </button>
          <button className="btn" onClick={readLiveNews} disabled={busy}>
            <Newspaper size={18} />
            {lang === 'fr' ? 'Actualités' : 'Live News'}
          </button>
          <button className="btn" onClick={openCamera}>
            <Camera size={18} />
            {lang === 'fr' ? 'Décrire devant moi' : 'Describe Scene'}
          </button>
          <button
            className="btn"
            onClick={() => speakText(lastSpokenRef.current, lang, settings.speechRate, settings.speechVolume)}
          >
            <RotateCcw size={18} />
            {lang === 'fr' ? 'Répéter' : 'Repeat'}
          </button>
          <button className="btn btn-warm" onClick={stopSpeaking}>
            <VolumeX size={18} />
            {lang === 'fr' ? 'Stop Voix' : 'Stop Voice'}
          </button>
          {settings.trustedContactPhone && (
            <a className="btn btn-danger" href={`tel:${settings.trustedContactPhone}`}>
              <PhoneCall size={18} />
              {lang === 'fr' ? 'Appel Confiance' : 'Trusted Call'}
            </a>
          )}
        </div>
      </section>

      {/* Camera Modal */}
      {cameraOpen && (
        <section className="panel" style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
              {lang === 'fr' ? 'Caméra — Description assistée' : 'Camera — Assisted Description'}
            </h2>
            <button className="btn" onClick={closeCamera}>
              {lang === 'fr' ? 'Fermer' : 'Close'}
            </button>
          </div>
          <video ref={videoRef} autoPlay playsInline style={{ width: '100%', maxHeight: '300px', borderRadius: '12px', background: '#000' }} />
          <div style={{ marginTop: '12px', display: 'flex', gap: '10px' }}>
            <button className="btn btn-primary" onClick={analyzeCameraFrame} disabled={busy}>
              <Volume2 size={18} />
              {busy
                ? lang === 'fr' ? 'Analyse en cours…' : 'Analyzing…'
                : lang === 'fr' ? 'Analyser et lire à haute voix' : 'Analyze & Read Aloud'}
            </button>
          </div>
        </section>
      )}

      {/* Main Content Grid */}
      <main className="main-grid">
        {/* Conversation & Proactive Feed */}
        <section className="panel" aria-label={lang === 'fr' ? 'Conversation avec AURA' : 'Conversation with AURA'}>
          <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
            {lang === 'fr' ? 'Journal Vocal & Actions Proactives' : 'Voice Log & Proactive Actions'}
          </h2>
          <div className="chat-log">
            {messages.map((m) => (
              <div key={m.id} className={`msg ${m.sender}`}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '4px', fontWeight: 700 }}>
                  {m.sender === 'user' ? (lang === 'fr' ? 'VOUS' : 'YOU') : m.sender === 'proactive' ? 'AURA · PROACTIF' : 'AURA'}
                </div>
                <div>{m.text}</div>
                {m.requiresConfirmation && (
                  <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                    <button className="btn btn-primary" onClick={() => handleConfirmPending(m.id, true)}>
                      {lang === 'fr' ? 'Oui, confirmer' : 'Yes, confirm'}
                    </button>
                    <button className="btn" onClick={() => handleConfirmPending(m.id, false)}>
                      {lang === 'fr' ? 'Non' : 'No'}
                    </button>
                  </div>
                )}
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
                lang === 'fr'
                  ? 'Écrire une commande (ex: Briefing, Ajoute acheter du pain)...'
                  : 'Type a command (e.g., Briefing, Add buy milk)...'
              }
              aria-label={lang === 'fr' ? 'Saisir une commande' : 'Type a command'}
              style={{
                flex: 1,
                padding: '12px 14px',
                borderRadius: '10px',
                background: 'var(--bg)',
                color: 'var(--text)',
                border: '2px solid var(--border)',
              }}
            />
            <button type="submit" className="btn btn-primary" aria-label={lang === 'fr' ? 'Envoyer' : 'Send'}>
              <Send size={18} />
            </button>
          </form>
        </section>

        {/* Tasks & Reminders */}
        <section className="panel" aria-label={lang === 'fr' ? 'Tâches et rappels' : 'Tasks and reminders'}>
          <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
            {lang === 'fr' ? 'Tâches & Rappels' : 'Tasks & Reminders'} ({tasks.filter((t) => !t.done).length})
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
              placeholder={lang === 'fr' ? 'Nouvelle tâche...' : 'New task...'}
              aria-label={lang === 'fr' ? 'Nouvelle tâche' : 'New task'}
              style={{
                flex: 1,
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'var(--bg)',
                color: 'var(--text)',
                border: '2px solid var(--border)',
              }}
            />
            <button type="submit" className="btn btn-primary" aria-label={lang === 'fr' ? 'Ajouter' : 'Add'}>
              <Plus size={18} />
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {tasks.map((task) => (
              <div key={task.id} className={`task-item ${task.done ? 'done' : ''}`}>
                <div>
                  <div style={{ fontWeight: 700 }}>{task.title}</div>
                  {task.time && (
                    <div style={{ fontSize: '0.82rem', color: 'var(--accent)' }}>{task.time}</div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    className="btn"
                    style={{ padding: '8px 10px' }}
                    onClick={() =>
                      setTasks((prev) =>
                        prev.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t))
                      )
                    }
                    aria-label={lang === 'fr' ? 'Marquer comme terminée' : 'Toggle complete'}
                  >
                    <CheckCircle2 size={18} color={task.done ? 'var(--success)' : 'currentColor'} />
                  </button>
                  <button
                    className="btn"
                    style={{ padding: '8px 10px' }}
                    onClick={() => setTasks((prev) => prev.filter((t) => t.id !== task.id))}
                    aria-label={lang === 'fr' ? 'Supprimer la tâche' : 'Delete task'}
                  >
                    <Trash2 size={18} color="var(--danger)" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
