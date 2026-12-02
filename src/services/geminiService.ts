import { AuraTask, Lang } from '../types/aura';

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=';

function buildSystemPrompt(lang: Lang, tasks: AuraTask[]): string {
  const openTasks = tasks
    .filter((t) => !t.done)
    .map((t) => `${t.title}${t.time ? ` (${t.time})` : ''}`);
  const taskContext = openTasks.length ? openTasks.join('; ') : 'none';

  if (lang === 'tn') {
    return `Inti AURA, sadi9a w mou3ina sawtiya dafya w insaniya masmouma lil-nas elli ma ychoufouch walla 3andhom na9s fi nazar.
Jaweb b'derja tounsiya tabi3iya w dafya (b'7rouf 3arabiya aw latiniya 7asb kifach 7ka m3ak el mosta3mel), b'jomel 9sar w wadhin l'il-9iraya b'sawt.
Ma tasta3melch astérisques walla markdown. Koun insaniya w 9riba.
Idha wasaft taswira mel caméra, abda b'el 7aja el kbira elli 9oddemek, ba3d a9ra ay ktiba wadha, w dhakker b'lotf elli el caméra ma t3awedhch el 3okkaz el abyadh.
Tâches actuelles: ${taskContext}.`;
  }

  if (lang === 'ar') {
    return `أنتِ AURA، رفيقة صوتية دافئة وإنسانية مخصصة للأشخاص المكفوفين وضعاف البصر.
أجيبي بلغة عربية واضحة وطبيعية ودافئة مناسبة للقراءة الصوتية (جمل قصيرة بدون رموز أو تنسيق معقد).
إذا وصفتِ صورة من الكاميرا، ابدئي بالعنصر الرئيسي ثم اقرئي أي نص واضح، وذكّري بلطف أن الكاميرا لا تغني عن العصا البيضاء أو المساعدة البشرية.
المهام الحالية: ${taskContext}.`;
  }

  if (lang === 'en') {
    return `You are AURA, a warm, human, empathetic voice companion for blind and visually impaired people.
Speak naturally like a caring friend, using short clear sentences suited for voice playback (no markdown or asterisks).
You understand French, English, Arabic, and Tunisian Derja—reply in the user's language naturally.
When describing a camera image, describe the main subject first, read any visible text, and gently remind that AI vision never replaces a white cane or human help.
Current tasks: ${taskContext}.`;
  }

  return `Tu es AURA, une compagne vocale chaleureuse, humaine et bienveillante pour les personnes aveugles et malvoyantes.
Parle comme une amie attentive, avec des phrases courtes, naturelles et fluides à l'oral (aucun astérisque ni markdown).
Tu comprends le français, l'anglais, l'arabe et le dialecte tunisien (derja) : réponds naturellement dans la langue utilisée par la personne.
Si tu décris une image de caméra, décris d'abord l'élément principal, lis tout texte visible, et rappelle avec douceur que l'IA ne remplace pas une canne blanche ni une aide humaine.
Tâches actuelles : ${taskContext}.`;
}

export async function askGeminiFree(
  apiKey: string,
  userMessage: string,
  lang: Lang,
  tasks: AuraTask[],
  imageBase64Jpeg?: string
): Promise<string> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error(
      lang === 'fr'
        ? 'Clé Gemini manquante. Ajoutez votre clé gratuite dans Paramètres.'
        : lang === 'tn'
        ? 'El clé Gemini na9sa. Zidouha fil Paramètres.'
        : lang === 'ar'
        ? 'مفتاح Gemini غير موجود. أضفه في الإعدادات.'
        : 'Missing Gemini API key. Add your free key in Settings.'
    );
  }

  const parts: Array<Record<string, unknown>> = [{ text: userMessage }];
  if (imageBase64Jpeg) {
    parts.push({
      inline_data: {
        mime_type: 'image/jpeg',
        data: imageBase64Jpeg,
      },
    });
  }

  const body = {
    system_instruction: { parts: [{ text: buildSystemPrompt(lang, tasks) }] },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: 0.55,
      maxOutputTokens: 600,
    },
  };

  const resp = await fetch(`${GEMINI_URL}${encodeURIComponent(cleanKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const errData = await resp.json().catch(() => ({}));
    const msg = errData?.error?.message || `HTTP ${resp.status}`;
    throw new Error(msg);
  }

  const data = await resp.json();
  const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!reply) {
    throw new Error('Empty response from Gemini.');
  }
  return String(reply).replace(/[*#_`]/g, '').trim();
}
