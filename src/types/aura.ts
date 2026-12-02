export type Lang = 'fr' | 'en' | 'ar' | 'tn';

export interface AuraTask {
  id: string;
  title: string;
  time?: string;
  done: boolean;
  createdAt: number;
}

export interface AuraMessage {
  id: string;
  sender: 'user' | 'aura';
  text: string;
  timestamp: number;
}

export interface AuraSettings {
  lang: Lang;
  speechRate: number;
  speechVolume: number;
  highContrast: boolean;
  largeText: boolean;
  trustedContactName: string;
  trustedContactPhone: string;
  geminiApiKey: string;
}

export interface WeatherInfo {
  city: string;
  temperature: number;
  windSpeed: number;
  precipitationProb: number;
  conditionText: { fr: string; en: string; ar: string; tn: string };
}
