# Aetheria — Conversational Weather Agent Frontend

Next.js frontend for **Aetheria**, a conversational AI weather and air quality assistant built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, and **Inter** typography.

## Features

- **Dynamic Sky Theme Engine**: Automatically adapts the background gradient, icon badge, and light/dark text contrast based on weather keywords in the conversation:
  - **Sunny Day** (`sunny`)
  - **Stormy Sky** (`rainy`)
  - **Cloudy Overcast** (`cloudy`)
  - **Icy Blizzard** (`snowy`)
  - **Clear Atmosphere** (`default`)
- **Collapsible Thinking Process**: Groups consecutive background agent tool calls (`get_current_weather`, `get_weather_forecast`, `get_air_quality`) into a clean, expandable `<details>` accordion so users can inspect tool execution results without cluttering the chat.
- **Session Management Sidebar**:
  - Displays saved conversation threads sorted by recent activity.
  - Supports starting a new conversation, switching between past threads, and deleting sessions.
- **Quick-Start Prompts**: Ready-to-click weather prompt cards for empty sessions.
- **Automatic Environment Switching**:
  - Uses `NEXT_PUBLIC_API_URL` if configured.
  - Automatically connects to `http://localhost:8000` when running on `localhost` / `127.0.0.1`.
  - Connects to the deployed FastAPI Cloud backend (`https://weather-agent.fastapicloud.dev`) in production.

## Tech Stack

- **Framework**: Next.js `16.2.10` (App Router, Turbopack)
- **UI**: React `19.2.4`, TypeScript `5`, Tailwind CSS `v4`
- **Icons & Font**: `lucide-react`, Google Font `Inter` (`next/font/google`)

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the development server:
   ```bash
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000) in your browser.
   > When running on `localhost`, make sure the FastAPI backend is running on `http://localhost:8000` (or set `NEXT_PUBLIC_API_URL` to override the backend URL).

## Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Build the optimized production bundle
- `npm run start` — Start the production server
- `npm run lint` — Run ESLint

## Project Structure

```text
frontend/
├── app/
│   ├── globals.css   # Global Tailwind styles, glassmorphic utilities, and animations
│   ├── layout.tsx    # Root layout with Inter font and Aetheria metadata
│   └── page.tsx      # Main chat UI, dynamic sky theme engine, sidebar, and API client
├── public/
│   └── logo.jpg      # Aetheria brand logo
└── package.json      # Dependencies and scripts
```
