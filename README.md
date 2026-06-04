# AI NutriSnap Pro

Vite + React + Tailwind + Capacitor Android scaffold for the NutriSnap concept.

## What is included

- Vite React app
- Tailwind styling
- Capacitor Android project
- Local Gemini API key storage via `localStorage`
- Meal analyzer flow
- Nutrition label scanner flow
- Custom food portfolio
- Daily macro logging and goals
- Simulation mode when no Gemini key is configured

## Run locally

```bash
npm install
npm run dev
```

## Build web bundle

```bash
npm run build
```

## Sync Android project

```bash
npx cap sync android
```

## Open in Android Studio

```bash
npx cap open android
```

Then build the APK from Android Studio.

## Notes

- The app is source-ready and Android-synced.
- Live Gemini analysis requires the user to paste their own API key in-app.
- If no key is present, the app falls back to simulation mode so the UI still works.
