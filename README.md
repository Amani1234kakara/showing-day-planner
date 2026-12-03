# showing-day-planner
Weather-based property showing planner built with Next.js, TypeScript, Tailwind CSS and Supabase.


# ShowingDay Planner

A weather-based property showing planner that helps real estate agents choose the best time for property visits using weather forecasts and recommended time slots.

## Features

- **City Selection:** Choose from Toronto, Mississauga, Brampton, Vaughan, Markham, and Richmond Hill.
- **7-Day Weather Forecast:** View upcoming weather conditions.
- **Smart Showing Recommendations:** Get the top 3 recommended showing time slots based on weather conditions.
- **Weather Scoring:** Recommendations consider temperature, rain probability, wind speed, and weather conditions.
- **Save Showings:** Save property address, date, time slot, and agent name.
- **Saved Showings:** View previously saved property showings.
- **Weather Change Alerts:** Get alerts when weather conditions change for saved showings.
- **Weather Caching:** Cache weather data in Supabase for 30 minutes.
- **Automated Tests:** Unit tests using Vitest.

## Tech Stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- Supabase
- Open-Meteo Weather API
- Vitest

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/showing-day-planner.git
```

### 2. Navigate to the project

```bash
cd showing-day-planner
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

### 5. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Run Tests

```bash
npm test
```

## Production Build

```bash
npm run build
```

## Weather API

Weather forecast data is provided by the [Open-Meteo API](https://open-meteo.com/).

## Database

Supabase is used to store saved property showings and cached weather forecast data.

### Database Tables

- `saved_showings`
- `weather_cache`

## Deployment

The application can be deployed using [Vercel](https://vercel.com/).

Configure the required Supabase environment variables in the Vercel project settings before deployment.

## Author

Amani Kakara
