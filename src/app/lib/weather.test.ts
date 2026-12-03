import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/lib/supabase", () => ({
  supabase: {
    from: vi.fn(),
  },
}));

import { cities, getWeatherDescription } from "./weather";

describe("Weather utility tests", () => {
  it("should contain all six supported cities", () => {
    expect(Object.keys(cities)).toHaveLength(6);
  });

  it("should contain Toronto coordinates", () => {
    expect(cities.Toronto.latitude).toBe(43.6532);
    expect(cities.Toronto.longitude).toBe(-79.3832);
  });

  it("should return Sunny for weather code 0", () => {
    expect(getWeatherDescription(0)).toEqual({
      icon: "☀️",
      label: "Sunny",
    });
  });

  it("should return Rain for weather code 65", () => {
    expect(getWeatherDescription(65)).toEqual({
      icon: "🌧️",
      label: "Rain",
    });
  });

  it("should return Thunderstorm for weather code 95", () => {
    expect(getWeatherDescription(95)).toEqual({
      icon: "⛈️",
      label: "Thunderstorm",
    });
  });

  it("should return fallback description for unknown weather code", () => {
    expect(getWeatherDescription(999)).toEqual({
      icon: "🌤️",
      label: "Variable weather",
    });
  });
});
