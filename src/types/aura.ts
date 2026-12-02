export type Lang = 'fr' | 'en';

export interface AuraTask {
  id: string;
  title: string;
  time?: string; // e.g., "10:00" or "14:30"
  done: boolean;
  createdAt: number;
}

export interface AuraMessage {
  id: string;
  sender: 'user' | 'aura' | 'proactive';
  text: string;
  timestamp: number;
  requiresConfirmation?: boolean;
  pendingAction?: {
    type: 'add_departure_reminder' | 'call_trusted_contact';
    label: string;
    time?: string;
  };
}

export interface AuraSettings {
  lang: Lang;
  speechRate: number; // 0.7 to 1.6
  speechVolume: number; // 0.2 to 1.0
  highContrast: boolean;
  largeText: boolean;
  trustedContactName: string;
  trustedContactPhone: string;
  briefingTime: string;
  geminiApiKey: string; // Optional, free Google AI Studio key stored locally
}

export interface WeatherInfo {
  city: string;
  temperature: number;
  windSpeed: number;
  precipitationProb: number;
  conditionText: { fr: string; en: string };
}
