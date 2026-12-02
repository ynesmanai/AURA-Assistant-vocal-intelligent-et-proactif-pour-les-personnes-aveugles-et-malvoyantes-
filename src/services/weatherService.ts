import { WeatherInfo } from '../types/aura';

function decodeWeatherCode(code: number): { fr: string; en: string; ar: string; tn: string } {
  if (code === 0) return { fr: 'ciel dégagé', en: 'clear sky', ar: 'سماء صافية', tn: 'el ta9s safi' };
  if (code <= 3) return { fr: 'partiellement nuageux', en: 'partly cloudy', ar: 'غائم جزئياً', tn: 'fih chwaya s7ab' };
  if (code <= 48) return { fr: 'brouillard', en: 'foggy', ar: 'ضباب', tn: 'famma dhbab' };
  if (code <= 67) return { fr: 'pluie ou bruine', en: 'rain or drizzle', ar: 'أمطار خفيفة', tn: 'famma chta' };
  if (code <= 77) return { fr: 'neige', en: 'snow', ar: 'ثلوج', tn: 'famma thalj' };
  if (code <= 82) return { fr: 'averses', en: 'rain showers', ar: 'زخات مطر', tn: 'chta 9wiya chwaya' };
  return { fr: 'orage', en: 'thunderstorm', ar: 'عاصفة رعدية', tn: 'famma r3ad' };
}

export async function fetchFreeWeather(): Promise<WeatherInfo> {
  let lat = 36.8065;
  let lon = 10.1815;
  let city = 'Tunis';

  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 3500 });
      });
      lat = pos.coords.latitude;
      lon = pos.coords.longitude;
      city = `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
    } catch {
      // Fallback to Tunis
    }
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m&hourly=precipitation_probability&forecast_days=1`;
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error('Weather API unavailable');
  }
  const data = await resp.json();
  const temp = Math.round(data.current?.temperature_2m ?? 20);
  const code = Number(data.current?.weather_code ?? 0);
  const wind = Math.round(data.current?.wind_speed_10m ?? 10);
  const probs: number[] = data.hourly?.precipitation_probability ?? [0];
  const maxProb = Math.max(...probs.slice(0, 12));

  return {
    city,
    temperature: temp,
    windSpeed: wind,
    precipitationProb: maxProb,
    conditionText: decodeWeatherCode(code),
  };
}
