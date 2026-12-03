import { supabase } from "@/app/lib/supabase";

export const cities = {
  Toronto: { latitude: 43.6532, longitude: -79.3832 },
  Mississauga: { latitude: 43.589, longitude: -79.6441 },
  Brampton: { latitude: 43.7315, longitude: -79.7624 },
  Vaughan: { latitude: 43.8561, longitude: -79.5085 },
  Markham: { latitude: 43.8561, longitude: -79.337 },
  "Richmond Hill": { latitude: 43.8828, longitude: -79.4403 },
};

export type WeatherDay = {
  date: string;
  maxTemp: number;
  minTemp: number;
  rainChance: number;
  weatherCode: number;
};

export type ShowingSlot = {
  date: string;
  startTime: string;
  endTime: string;
  score: number;
  reason: string;
  temperature: number;
  rainChance: number;
  weatherCode: number;
};

type ForecastData = {
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    weather_code: number[];
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
    wind_speed_10m: number[];
  };
};

const CACHE_DURATION = 30 * 60 * 1000;

export function getWeatherDescription(code: number) {
  if (code === 0) return { icon: "☀️", label: "Sunny" };
  if ([1, 2].includes(code)) return { icon: "🌤️", label: "Partly cloudy" };
  if (code === 3) return { icon: "☁️", label: "Cloudy" };
  if ([45, 48].includes(code)) return { icon: "🌫️", label: "Foggy" };
  if ([51, 53, 55, 56, 57].includes(code)) return { icon: "🌦️", label: "Drizzle" };
  if ([61, 63, 65, 66, 67].includes(code)) return { icon: "🌧️", label: "Rain" };
  if ([71, 73, 75, 77].includes(code)) return { icon: "❄️", label: "Snow" };
  if ([80, 81, 82].includes(code)) return { icon: "🌧️", label: "Rain showers" };
  if ([85, 86].includes(code)) return { icon: "🌨️", label: "Snow showers" };
  if ([95, 96, 99].includes(code)) return { icon: "⛈️", label: "Thunderstorm" };
  return { icon: "🌤️", label: "Variable weather" };
}

async function fetchForecast(city: keyof typeof cities): Promise<ForecastData> {

  try {
    const { data: cached } = await supabase
      .from("weather_cache")
      .select("forecast, fetched_at")
      .eq("city", city)
      .maybeSingle();

    if (cached?.forecast && cached?.fetched_at) {
      const cacheAge = Date.now() - new Date(cached.fetched_at).getTime();

      if (cacheAge >= 0 && cacheAge < CACHE_DURATION) {
        return cached.forecast as ForecastData;
      }
    }
  } catch (error) {
    console.warn("Weather cache read failed:", error);
  }


  const location = cities[city];

  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    hourly: "temperature_2m,precipitation_probability,weather_code,wind_speed_10m",
    forecast_days: "7",
    timezone: "auto",
  });

  const response = await fetch(
    `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
    { cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error("Weather API request failed");
  }

  const forecast = (await response.json()) as ForecastData;

  
  try {
    const { error } = await supabase.from("weather_cache").upsert(
      {
        city,
        forecast,
        fetched_at: new Date().toISOString(),
      },
      { onConflict: "city" }
    );

    if (error) {
      console.warn("Weather cache save failed:", error.message);
    }
  } catch (error) {
    console.warn("Weather cache save failed:", error);
  }

  return forecast;
}

export async function getWeather(
  city: keyof typeof cities
): Promise<WeatherDay[]> {
  const data = await fetchForecast(city);

  return data.daily.time.map((date, index) => ({
    date,
    maxTemp: data.daily.temperature_2m_max[index],
    minTemp: data.daily.temperature_2m_min[index],
    rainChance: data.daily.precipitation_probability_max[index] ?? 0,
    weatherCode: data.daily.weather_code[index],
  }));
}

export async function getRecommendedSlots(
  city: keyof typeof cities
): Promise<ShowingSlot[]> {
  const data = await fetchForecast(city);
  const hourly = data.hourly;
  const candidates: ShowingSlot[] = [];

  for (let day = 0; day < data.daily.time.length; day++) {
    const date = data.daily.time[day];

    for (let hour = 9; hour <= 16; hour++) {
      const index = hourly.time.findIndex(
        (time) =>
          time.startsWith(date) &&
          Number(time.slice(11, 13)) === hour
      );

      if (index === -1) continue;

      const temperature = hourly.temperature_2m[index] ?? 0;
      const rainChance = hourly.precipitation_probability[index] ?? 0;
      const windSpeed = hourly.wind_speed_10m[index] ?? 0;
      const weatherCode = hourly.weather_code[index] ?? 3;

      let score = 100;

      score -= rainChance * 0.6;

      if (temperature < 5 || temperature > 30) score -= 15;
      else if (temperature < 10 || temperature > 26) score -= 7;

      if (windSpeed > 35) score -= 15;
      else if (windSpeed > 25) score -= 8;

      if (
        [45, 48, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(weatherCode)
      ) {
        score -= 15;
      }

      score = Math.max(0, Math.min(100, Math.round(score)));

      let reason = "Good conditions for an outdoor property visit";

      if (rainChance >= 60) {
        reason = "High chance of rain; consider another time";
      } else if (temperature < 5) {
        reason = "Cold conditions; indoor visits may be better";
      } else if (temperature > 30) {
        reason = "Hot conditions; consider an earlier visit";
      } else if (windSpeed > 25) {
        reason = "Windy conditions may affect outdoor visits";
      } else if (rainChance >= 30) {
        reason = "Some chance of rain; keep an alternative ready";
      } else if ([0, 1, 2].includes(weatherCode)) {
        reason = "Favorable weather and low rain probability";
      }

      const formatTime = (value: number) => {
        const suffix = value >= 12 ? "PM" : "AM";
        const displayHour = value % 12 || 12;
        return `${displayHour}:00 ${suffix}`;
      };

      candidates.push({
        date,
        startTime: formatTime(hour),
        endTime: formatTime(hour + 1),
        score,
        reason,
        temperature,
        rainChance,
        weatherCode,
      });
    }
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, 3);
}


export async function getWeatherChangeWarning(
  city: keyof typeof cities,
  date: string,
  savedWeatherSummary: string | null
): Promise<string | null> {
  if (!savedWeatherSummary) return null;

  try {
    const saved = JSON.parse(savedWeatherSummary) as {
      rainChance?: number;
      weatherCode?: number;
    };

    const forecast = await fetchForecast(city);
    const dayIndex = forecast.daily.time.indexOf(date);

    if (dayIndex === -1) return null;

    const currentRain =
      forecast.daily.precipitation_probability_max[dayIndex] ?? 0;
    const currentCode = forecast.daily.weather_code[dayIndex] ?? 0;
    const previousRain = saved.rainChance ?? 0;

    const severeWeatherCodes = [65, 67, 82, 95, 96, 99];

    if (severeWeatherCodes.includes(currentCode)) {
      return "Weather alert: the latest forecast shows severe rain or thunderstorms. Please review this showing.";
    }

    if (currentRain >= 50 && currentRain - previousRain >= 30) {
      return `Weather changed: rain probability has increased from ${previousRain}% to ${currentRain}%. Please review this showing.`;
    }

    if (currentRain >= 70 && previousRain < 50) {
      return `Weather alert: the latest forecast shows a ${currentRain}% chance of rain. Please review this showing.`;
    }

    return null;
  } catch (error) {
    console.warn("Unable to compare saved weather:", error);
    return null;
  }
}