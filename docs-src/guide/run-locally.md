# Running LogiDFT locally

LogiDFT is a static web page: HTML, CSS and JavaScript with no build step and no server code. You can run your own copy.

## Get the code

```bash
git clone https://github.com/logidft/LogiDFT.git
cd LogiDFT
```

## Serve it

Any static web server works. With Python:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

Opening `index.html` directly from the folder (a `file://` address) is not supported: browsers block some of what the app needs on such pages.

## Internet access

The page loads two libraries from public CDNs: **3Dmol.js** (the 3D viewer) and **docx** (the Word writer). Without internet these parts do not load; everything else works.

## This guide

The guide is built with [VitePress](https://vitepress.dev) from the `docs-src` folder:

```bash
cd docs-src
npm install
npm run dev      # preview while editing
npm run build    # writes ../docs, served at /LogiDFT/docs/
```
