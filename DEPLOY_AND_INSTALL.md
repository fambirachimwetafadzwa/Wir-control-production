# WIR Control — Deploying & Installing the App

The system is now a **PWA (Progressive Web App)**. Once it's hosted, your client
can install it on her laptop and it behaves like a normal desktop application —
its own icon, its own window, no browser address bar.

## Important: it is no longer a single file

A PWA needs the service worker and manifest served as real, separate files, so
these **must all be uploaded together, in the same folder**:

```
index.html                 the app
manifest.webmanifest       app name, icons, colours
sw.js                      service worker (offline shell + updates)
icon-192.png               app icon
icon-512.png               app icon
icon-maskable-512.png      Android adaptive icon
apple-touch-icon.png       Safari / iOS icon
```

Opening `index.html` straight off the disk will **not** work — installation
requires the files to be served over **HTTPS** (or `localhost`).

## Step 1 — Host it (free, about two minutes)

**Netlify Drop** is the simplest route:

1. Put the seven files above in one folder.
2. Go to https://app.netlify.com/drop
3. Drag the folder onto the page.
4. You get an HTTPS address like `https://wir-control-makrim.netlify.app`.
5. Optional: Site settings → Change site name, for a tidier address.

Vercel, GitHub Pages, Cloudflare Pages and Firebase Hosting all work equally
well. Any host is fine as long as it serves over **HTTPS**.

## Step 2 — Install on a Windows / Mac laptop

**Chrome or Edge** (recommended):

1. Open the site address.
2. Sign in once, so the app is ready to use.
3. Look for the **install icon** in the address bar (a small monitor with a
   downward arrow), or use the **"Install app"** button at the bottom of the
   app's own sidebar.
4. Confirm. WIR Control now appears in the Start menu / Applications, and can
   be pinned to the taskbar or dock.

**Safari on Mac:** File → Add to Dock.

The in-app "Install app" button only appears when the browser reports the app
as installable — so it stays hidden on Safari (which has no such prompt) and
once the app is already installed.

## Step 3 — Install on a phone or tablet

- **Android (Chrome):** menu ⋮ → *Install app* / *Add to Home screen*.
- **iPhone / iPad (Safari):** Share button → *Add to Home Screen*.

## What works offline, and what does not

Worth being straight with the client about this:

- **Works offline:** the app itself loads — shell, layout, icons, libraries.
- **Does not work offline:** anything that touches data. Signing in, loading
  WIRs, saving results, uploading photos and generating a PDF from live data
  all need a connection, because the records live in Supabase.

When the connection drops, an amber banner appears across the top so nobody
mistakes a stale screen for live data. That is deliberate: on a QA system it is
far safer to say "you're offline" than to quietly show a cached approval state
that may since have changed.

If genuine offline data capture is wanted later — a Clerk of Works raising WIRs
with no signal on site — that is a real feature in its own right (local queue,
conflict handling on sync), not something a service worker gives for free.

## Updates

When you upload a new `index.html`, anyone with the app open gets a small
**"A new version is available — Reload"** bar. Clicking Reload switches them to
the new version immediately. Nobody has to reinstall anything.

If you change `sw.js` itself, bump the `VERSION` constant at the top of that
file so old caches are cleared cleanly.

## Handy extra

The app icon supports right-click shortcuts once installed — jumping straight
to **New WIR**, **Register** or **Report Packs** without going through the
dashboard first.
