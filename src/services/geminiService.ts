import { AuraTask, Lang } from '../types/aura';

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=';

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
        ? 'Aucune clé Gemini configurée. Ajoutez votre clé gratuite Google AI Studio dans les Paramètres.'
        : 'No Gemini API key configured. Add your free Google AI Studio key in Settings.'
    );
  }

  const openTasks = tasks.filter((t) => !t.done).map((t) => `${t.title}${t.time ? ` (${t.time})` : ''}`);
  const systemInstruction =
    lang === 'fr'
      ? `Tu es AURA, un assistant vocal bienveillant, concis et proactif conçu pour les personnes aveugles et malvoyantes.
Réponds toujours en français clair, naturel et adapté à la lecture vocale (phrases courtes, sans markdown complexe ni astérisques).
Si tu décris une image de caméra, décris d'abord l'élément principal, puis le texte lisible éventuel, et rappelle toujours avec prudence que l'IA ne remplace pas une canne blanche ou une aide humaine pour les déplacements.
Tâches actuelles de l'utilisateur : ${openTasks.length ? openTasks.join('; ') : 'aucune'}.`
      : `You are AURA, a caring, concise, and proactive voice assistant designed for blind and visually impaired users.
Always reply in clear, natural English suited for text-to-speech (short sentences, no complex markdown or asterisks).
When describing a camera image, describe the main subject first, then any readable text, and gently remind that AI vision never replaces a white cane or human assistance for mobility.
User's current tasks: ${openTasks.length ? openTasks.join('; ') : 'none'}.`;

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
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: 0.4,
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
    throw new Error(lang === 'fr' ? 'Réponse vide de Gemini.' : 'Empty response from Gemini.');
  }
  return String(reply).replace(/\*\*/g, '').trim();
}
