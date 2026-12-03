
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/app/lib/supabase";
import {
  cities,
  getWeather,
  getRecommendedSlots,
  getWeatherDescription,
  getWeatherChangeWarning,
  type WeatherDay,
  type ShowingSlot,
} from "@/app/lib/weather";

type SavedShowing = {
  id: string;
  city: string;
  property_address: string;
  showing_date: string;
  time_slot: string;
  agent_name: string;
  weather_summary: string | null;
};

export default function Home() {
  const [city, setCity] = useState<keyof typeof cities>("Toronto");
  const [activeTab, setActiveTab] = useState("Plan");
  const [weather, setWeather] = useState<WeatherDay[]>([]);
  const [slots, setSlots] = useState<ShowingSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedSlot, setSelectedSlot] = useState<ShowingSlot | null>(null);
  const [propertyAddress, setPropertyAddress] = useState("");
  const [agentName, setAgentName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const [savedShowings, setSavedShowings] = useState<SavedShowing[]>([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedError, setSavedError] = useState("");
  const [weatherWarnings, setWeatherWarnings] = useState<
    Record<string, string>
  >({});

  // Load weather and recommendations when city changes.
  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      setLoading(true);
      setError("");

      try {
        const [weatherResult, slotResult] = await Promise.all([
          getWeather(city),
          getRecommendedSlots(city),
        ]);

        if (!cancelled) {
          setWeather(weatherResult);
          setSlots(slotResult);
        }
      } catch (err) {
        console.error("Weather loading error:", err);

        if (!cancelled) {
          setError(
            "Unable to load live weather recommendations. Please try again."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [city]);

  function openSaveForm(slot: ShowingSlot) {
    setSelectedSlot(slot);
    setPropertyAddress("");
    setAgentName("");
    setSaveMessage("");
  }

  // Load saved showings and compare their saved weather with the latest forecast.
  useEffect(() => {
    if (activeTab !== "Saved Showings") return;

    let cancelled = false;

    async function loadData() {
      setSavedLoading(true);
      setSavedError("");

      const { data, error } = await supabase
        .from("saved_showings")
        .select("*")
        .order("showing_date", { ascending: true });

      if (cancelled) return;

      if (error) {
        console.error("Load showings error:", error);
        setSavedError(error.message);
        setSavedLoading(false);
        return;
      }

      const records = (data ?? []) as SavedShowing[];
      setSavedShowings(records);

      const warningEntries = await Promise.all(
        records.map(async (showing) => {
          const warning = await getWeatherChangeWarning(
            showing.city as keyof typeof cities,
            showing.showing_date,
            showing.weather_summary
          );

          return [showing.id, warning] as const;
        })
      );

      if (!cancelled) {
        const warnings: Record<string, string> = {};

        warningEntries.forEach(([id, warning]) => {
          if (warning) {
            warnings[id] = warning;
          }
        });

        setWeatherWarnings(warnings);
        setSavedLoading(false);
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  async function handleSaveShowing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedSlot) return;

    setSaving(true);
    setSaveMessage("");

    const weatherSummary = JSON.stringify({
      temperature: selectedSlot.temperature,
      rainChance: selectedSlot.rainChance,
      weatherCode: selectedSlot.weatherCode,
    });

    try {
      const { error } = await supabase.from("saved_showings").insert({
        city,
        property_address: propertyAddress.trim(),
        showing_date: selectedSlot.date,
        time_slot: `${selectedSlot.startTime} - ${selectedSlot.endTime}`,
        agent_name: agentName.trim(),
        weather_summary: weatherSummary,
      });

      if (error) {
        console.error("Save showing error:", error);
        setSaveMessage("Unable to save showing. Please try again.");
        return;
      }

      setSaveMessage("Showing saved successfully!");
      setSelectedSlot(null);
      setPropertyAddress("");
      setAgentName("");
    } catch (err) {
      console.error("Unexpected save error:", err);
      setSaveMessage("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div>
            <h1 className="text-2xl font-bold">
              Showing<span className="text-emerald-600">Day</span>
            </h1>
            <p className="text-sm text-slate-500">
              Smart property showing planner
            </p>
          </div>

          <div className="rounded-full bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700">
            Weather-aware planning
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-600">
            Your daily planning assistant
          </p>

          <h2 className="mt-2 text-3xl font-bold sm:text-4xl">
            Plan smarter property showings.
          </h2>

          <p className="mt-2 text-slate-500">
            Find the best time slots based on the weather forecast.
          </p>
        </div>

        <div className="mb-6 flex gap-3 border-b border-slate-200">
          {["Plan", "Saved Showings"].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`border-b-2 px-4 py-3 text-sm font-semibold ${
                activeTab === tab
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-slate-500"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === "Plan" && (
          <>
            <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <label className="mb-2 block text-sm font-semibold">
                Select your city
              </label>

              <select
                value={city}
                onChange={(event) => {
                  setCity(event.target.value as keyof typeof cities);
                  setSelectedSlot(null);
                  setSaveMessage("");
                }}
                className="w-full max-w-sm rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-emerald-500"
              >
                {Object.keys(cities).map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <p className="mt-3 text-sm text-slate-500">
                Planning showings in {city}, Ontario.
              </p>
            </section>

            <section className="mb-8">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h3 className="text-xl font-bold">7-day weather forecast</h3>
                <span className="text-xs text-emerald-700">
                  Live weather · Open-Meteo
                </span>
              </div>

              {loading && (
                <p className="rounded-xl bg-white p-6 text-slate-500">
                  Loading live weather...
                </p>
              )}

              {error && (
                <p className="rounded-xl bg-red-50 p-6 text-red-700">
                  {error}
                </p>
              )}

              {!loading && !error && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                  {weather.map((item) => {
                    const condition = getWeatherDescription(item.weatherCode);

                    return (
                      <div
                        key={item.date}
                        className="rounded-2xl border bg-white p-4 text-center shadow-sm"
                      >
                        <p className="text-sm font-semibold">
                          {new Date(
                            item.date + "T12:00:00"
                          ).toLocaleDateString("en-CA", {
                            weekday: "short",
                          })}
                        </p>

                        <p className="my-3 text-3xl">{condition.icon}</p>

                        <p className="text-2xl font-bold">
                          {Math.round(item.maxTemp)}°
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {condition.label}
                        </p>

                        <p className="mt-2 text-xs text-slate-400">
                          Rain: {item.rainChance}%
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          Low: {Math.round(item.minTemp)}°
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section>
              <div className="mb-4">
                <h3 className="text-xl font-bold">
                  Recommended showing times
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Ranked using live hourly temperature, rain, wind and weather
                  conditions.
                </p>
              </div>

              {loading && (
                <p className="rounded-xl bg-white p-6 text-slate-500">
                  Calculating best showing times...
                </p>
              )}

              {!loading && !error && slots.length === 0 && (
                <p className="rounded-xl bg-white p-6 text-slate-500">
                  No suitable forecast slots are available.
                </p>
              )}

              {!loading && !error && (
                <div className="grid gap-4 md:grid-cols-3">
                  {slots.map((slot, index) => (
                    <div
                      key={`${slot.date}-${slot.startTime}`}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-emerald-600">
                          RANK #{index + 1}
                        </span>

                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
                          {slot.score}/100
                        </span>
                      </div>

                      <p className="mt-4 text-sm font-semibold text-slate-500">
                        {new Date(
                          slot.date + "T12:00:00"
                        ).toLocaleDateString("en-CA", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                      </p>

                      <h4 className="mt-1 text-lg font-bold">
                        {slot.startTime} – {slot.endTime}
                      </h4>

                      <p className="mt-2 text-sm text-slate-500">
                        {slot.reason}
                      </p>

                      <div className="mt-4 flex justify-between text-xs text-slate-500">
                        <span>🌡️ {Math.round(slot.temperature)}°C</span>
                        <span>🌧️ {slot.rainChance}% rain</span>
                      </div>

                      <button
                        onClick={() => openSaveForm(slot)}
                        className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
                      >
                        Save showing
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {selectedSlot && (
              <section className="mt-8 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
                <h3 className="text-xl font-bold">
                  Save a property showing
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  {city} · {selectedSlot.date} · {selectedSlot.startTime} –{" "}
                  {selectedSlot.endTime}
                </p>

                <form onSubmit={handleSaveShowing} className="mt-5 space-y-4">
                  <div>
                    <label className="mb-2 block text-sm font-semibold">
                      Property address
                    </label>

                    <input
                      required
                      value={propertyAddress}
                      onChange={(event) =>
                        setPropertyAddress(event.target.value)
                      }
                      placeholder="Enter property address"
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">
                      Agent name
                    </label>

                    <input
                      required
                      value={agentName}
                      onChange={(event) => setAgentName(event.target.value)}
                      placeholder="Enter agent name"
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {saving ? "Saving..." : "Confirm & Save"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedSlot(null)}
                      className="rounded-xl border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            )}

            {saveMessage && (
              <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-700">
                {saveMessage}
              </p>
            )}
          </>
        )}

        {activeTab === "Saved Showings" && (
          <section>
            <div className="mb-5">
              <h3 className="text-xl font-bold">Your saved showings</h3>
              <p className="mt-1 text-sm text-slate-500">
                Your saved property appointments.
              </p>
            </div>

            {savedLoading && (
              <p className="rounded-xl bg-white p-6 text-slate-500">
                Loading saved showings and checking weather...
              </p>
            )}

            {savedError && (
              <p className="rounded-xl bg-red-50 p-6 text-red-700">
                {savedError}
              </p>
            )}

            {!savedLoading && !savedError && savedShowings.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <div className="text-4xl">📅</div>

                <h3 className="mt-4 text-xl font-bold">
                  No saved showings yet
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Go to Plan and save your first property showing.
                </p>
              </div>
            )}

            {!savedLoading && !savedError && savedShowings.length > 0 && (
              <div className="grid gap-4 md:grid-cols-2">
                {savedShowings.map((showing) => (
                  <div
                    key={showing.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <h4 className="text-lg font-bold">
                      {showing.property_address}
                    </h4>

                    <p className="mt-2 text-sm text-slate-500">
                      📍 {showing.city}, Ontario
                    </p>

                    <p className="mt-2 text-sm text-slate-600">
                      📅 {showing.showing_date}
                    </p>

                    <p className="mt-1 text-sm text-slate-600">
                      🕒 {showing.time_slot}
                    </p>

                    <p className="mt-1 text-sm text-slate-600">
                      👤 Agent: {showing.agent_name}
                    </p>

                    {weatherWarnings[showing.id] && (
                      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                        <strong>Weather change alert</strong>
                        <p className="mt-1">
                          {weatherWarnings[showing.id]}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <footer className="mt-12 border-t border-slate-200 py-6 text-center text-sm text-slate-400">
          ShowingDay Planner · Weather-aware property scheduling
        </footer>
      </section>
    </main>
  );
}
