# 05 · Deploy

- **GitHub Pages:** `.github/workflows/pages.yml` runs the tests on every push to `main`. It
  then publishes `index.html`, `styles.css`, `favicon.svg` and `src/`. Turn it on once under
  **Settings → Pages → Source → GitHub Actions**.
- **CI:** `.github/workflows/ci.yml` syntax-checks every file and runs the tests on Node 20,
  22 and 24.
- **Local:** `npm start` serves on http://127.0.0.1:5173. Set `PORT` to change it. ES modules
  do not load from `file://`.
- **Font:** the page loads Baloo 2 from Google Fonts. Offline it falls back to Nunito or the
  system's rounded font. The game itself has no other network requests.
- **Storage:** `localStorage` under the `dongvui:` prefix, with keys `farm` and `prefs`. In a
  private window the game still plays but does not keep the farm.
- **Demo and debug:**
  - `?demo` opens a grown showcase farm that is never saved.
  - `?play` skips the title.
  - `phase=` and `weather=` fix the light and the sky.
  - `?debug` adds `window.__farm`.
