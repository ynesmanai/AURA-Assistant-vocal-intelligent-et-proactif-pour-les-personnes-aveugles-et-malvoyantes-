# 🎙️ AURA — Assistant vocal intelligent et proactif pour les personnes aveugles et malvoyantes

**100% Gratuit · Sans carte bancaire · Vocal-First · Accessible (WCAG / Lecteurs d'écran)**

AURA est une application web accessible conçue pour renforcer l'autonomie des personnes aveugles et malvoyantes au quotidien. Elle fonctionne directement dans le navigateur (PC & mobile) grâce aux API web gratuites et sans carte bancaire.

*(Voir aussi le document de vision complet : [README_AURA.md](./README_AURA.md))*

---

## ✨ Fonctionnalités implémentées

- **Interface Vocal-First & Raccourcis Clavier** :
  - Reconnaissance vocale (Speech-to-Text) et synthèse vocale (Text-to-Speech) natives via **Web Speech API** (100% gratuit, sans clé API).
  - Signaux sonores (*earcons*) au démarrage/arrêt de l'écoute.
  - Raccourcis : `[Espace]` Parler, `[B]` Briefing du jour, `[R]` Répéter, `[Échap]` Stopper la voix.
  - Régions `aria-live="assertive"` pour lecteurs d'écran, police **Atkinson Hyperlegible**, mode **Contraste élevé** et **Texte agrandi**.
- **Briefing Audio Quotidien, Météo & Actualités en Direct (100% Gratuit)** :
  - Météo réelle via **Open-Meteo API** (gratuit, sans clé API, sans carte bancaire).
  - Actualités en direct via **Mosaïque FM / Kapitalis (Tunisie)** en français et **BBC World News** en anglais (flux RSS gratuits sans clé).
  - Lecture vocale des tâches du jour + **suggestion proactive** de rappel de départ avec confirmation vocale (*« Oui » / « Non »*).
- **Gestionnaire Vocal de Tâches & Rappels** :
  - Ajout/lecture par la voix (*« Ajoute appeler le médecin »*, *« Quelles sont mes tâches ? »*) avec sauvegarde locale (`localStorage`).
- **Description de Scène par Caméra & IA (Optionnel, 100% Gratuit)** :
  - Caméra appareil (`getUserMedia`) + clé gratuite **Google AI Studio (Gemini 2.5 Flash)** saisie localement dans *Paramètres* (aucune carte bancaire requise, stockée uniquement dans votre navigateur).
- **Appel rapide Contact de Confiance** (`tel:`).

---

## 🚀 Lancer en local

```bash
npm install
npm run dev
```

Build de production :

```bash
npm run build
```
