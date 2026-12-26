# Running LogiDFT locally

LogiDFT is a static page (HTML, CSS, JavaScript): no build step, no server code.

## Get the code

```bash
git clone https://github.com/logidft/LogiDFT.git
cd LogiDFT
```

## Serve it

Use any static web server, e.g. Python:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

Opening `index.html` directly (`file://`) is not supported: browsers block features the app needs.

## Internet access

**3Dmol.js** (3D viewer) and **docx** (Word writer) load from public CDNs. Offline, only these parts fail.

## This guide

Built with [VitePress](https://vitepress.dev) from `docs-src`:

```bash
cd docs-src
npm install
npm run dev      # preview while editing
npm run build    # writes ../docs, served at /LogiDFT/docs/
```
