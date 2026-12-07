# Semester OS — Brightspace Sync Extension (`study_tracker_extension`)

Companion cross-browser (**Chrome / Edge / Brave** & **Firefox**) **Manifest V3** extension for [**Semester OS (`study_tracker`)**](https://github.com/eereer/study_tracker).

> *Note: This project is vibecoded.*

With one click on an active WMU Elearning (Brightspace D2L) tab, it reads your enrolled courses, dropbox assignments, quizzes, and dated content topics using your existing browser session and syncs them into Semester OS's **48-Hour Buffer Engine**.

---

## Repository Contents

- `dist/chrome/` — Ready-to-load **Chromium** (Chrome / Edge / Brave) Manifest V3 build.
- `dist/firefox/` — Ready-to-load **Firefox** Manifest V3 build (`browser_specific_settings.gecko` included).
- `src/` — Extension source (`popup.html`, `popup.css`, `popup.js`, `brightspace-scrape.js`, `normalize.js`).
- `build.mjs` — Zero-dependency Node script that generates icons and builds both `dist/chrome/` and `dist/firefox/`.

---

## Step 1: Install the Extension

Clone or download this repository, then load the folder for your browser:

### Chrome / Edge / Brave (Persistent)
1. Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked**.
4. Select the **`dist/chrome`** folder inside this repository.

### Firefox
- **Quick / Temporary Load:**
  1. Open `about:debugging#/runtime/this-firefox`.
  2. Click **Load Temporary Add-on…**.
  3. Select **`dist/firefox/manifest.json`**.
  *(Note: Firefox unloads temporary add-ons when the browser restarts.)*
- **Permanent Install in Standard Firefox:**
  1. Zip the **contents** of `dist/firefox/` (so `manifest.json` is at the zip root).
  2. Upload it to [addons.mozilla.org Developer Hub](https://addons.mozilla.org/developers/) as **On your own (Unlisted)** for automatic signing (~2 minutes).
  3. Download the signed `.xpi` and drag it into Firefox.

---

## Step 2: Connect to Your Semester OS Server

1. Sign into your Semester OS web app (e.g. `https://study.immanuelypos.app` or `http://localhost:3002`).
2. Go to **Settings & Sync** in the left sidebar.
3. Click **Generate API Key** and copy the `sos_...` key (shown once).
4. Click the **Semester OS Sync** icon in your browser toolbar and enter:
   - **Semester OS Server URL:** your exact base URL, including **`https://`** for deployed servers (for example `https://study.immanuelypos.app`, or `http://localhost:3002` for local dev).
     > **Important:** Always use `https://` for live domains—entering `http://` causes a redirect on the CORS preflight that browsers block with `Failed to fetch`. Do **not** append `/api/sync/brightspace` (the extension adds it automatically).
   - **Sync API Key:** paste your `sos_...` key.
5. Click **Save Settings**.

---

## Step 3: Sync Brightspace

1. Open your **WMU Elearning (Brightspace)** tab and confirm you are logged in.
2. Click the **Semester OS Sync** extension icon.
3. Click **Sync Brightspace Now**.
4. The popup scans your active courses (`/d2l/api/lp/...` and `/d2l/api/le/...`) in the tab's `MAIN` world, normalizes deadlines, and uploads them to `POST /api/sync/brightspace`.
5. Refresh Semester OS—your synced assignments will appear with their `-48h` personal target dates, and re-syncing later will update shifted due dates without overwriting your completion status or notes.

---

## Troubleshooting

- **`[Upload to ...] Failed to fetch`:**
  - Verify your **Server URL** uses `https://` (not `http://`) and has no typo.
  - Confirm `<your-server-url>/api/health` loads `{"ok":true,...}` in a normal browser tab.
  - If using Cloudflare Proxy (orange cloud), ensure **SSL/TLS → Overview** is set to **Full (strict)** (never `Flexible`).
- **`[Brightspace] ... redirected to login or returned non-JSON`:**
  - Your Brightspace session timed out. Refresh the WMU Elearning tab, log back in, and click **Sync Brightspace Now** again.
- **`Invalid or missing Sync API Key` (401):**
  - Generate/rotate a new key in Semester OS **Settings & Sync** and paste it into the extension popup.

---

## Rebuilding from Source

If you edit anything in `src/`, rebuild both `dist/chrome/` and `dist/firefox/` with Node.js (no `npm install` needed):

```bash
node build.mjs
```

Then click **Reload** on the extension in `chrome://extensions` or `about:debugging`.
