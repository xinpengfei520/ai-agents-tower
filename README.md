# GrokBot Tower

A live isometric command center for an always-on agent team. One self-contained page:
**`index.html`** (inline CSS + JS, Canvas 2D, Google Fonts only).

Live: **http://127.0.0.1:4173/**

## Editing

The agent roster, handle, and daily budget live in the `CONFIG` block at the top of
`src/00-core.js`. The source is split for readability and concatenated into `index.html`:

```bash
node build.mjs
```

Serve locally:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Open `http://127.0.0.1:4173/`.
