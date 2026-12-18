/*
 * LogiDFT SI Writer - spectrum images and libraries.
 * Images are kept in IndexedDB (localStorage holds only ~5 MB, a few spectra would fill it).
 * The project JSON holds only their ids; "Save project" embeds the pictures in the file.
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT = root.LogiDFT || {};
    const SIW = NS.SIW = NS.SIW || {};
    const DB = 'logidft-siw', STORE = 'img';
    let dbP = null;
    const urls = {};   // id -> object URL for the page preview
    const blobOf = {}; // object URL -> the stored picture (the PDF export embeds the original file)

    function db() {
        if (dbP) return dbP;
        dbP = new Promise((resolve, reject) => {
            if (!root.indexedDB) { reject(new Error('This browser cannot store pictures (IndexedDB is off).')); return; }
            const rq = root.indexedDB.open(DB, 1);
            rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
            rq.onsuccess = () => resolve(rq.result);
            rq.onerror = () => reject(rq.error || new Error('IndexedDB unavailable'));
        });
        return dbP;
    }
    function tx(mode, fn) {
        return db().then(d => new Promise((resolve, reject) => {
            const t = d.transaction(STORE, mode), st = t.objectStore(STORE);
            const r = fn(st);
            t.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
            t.onerror = () => reject(t.error);
            t.onabort = () => reject(t.error || new Error('storage full?'));
        }));
    }
    const put = (id, blob) => tx('readwrite', st => st.put(blob, id)).then(() => { if (urls[id]) URL.revokeObjectURL(urls[id]); urls[id] = URL.createObjectURL(blob); blobOf[urls[id]] = blob; return urls[id]; });
    const get = id => tx('readonly', st => st.get(id));
    const del = id => tx('readwrite', st => st.delete(id)).then(() => { if (urls[id]) { URL.revokeObjectURL(urls[id]); delete blobOf[urls[id]]; delete urls[id]; } });
    const keys = () => tx('readonly', st => st.getAllKeys());
    const url = id => urls[id] || '';
    /** Makes object URLs for every id (after a reload). Returns the ids that are missing. */
    async function warm(ids) {
        const missing = [];
        for (const id of ids) {
            if (urls[id]) continue;
            try { const b = await get(id); if (b) { urls[id] = URL.createObjectURL(b); blobOf[urls[id]] = b; } else missing.push(id); } catch (e) { missing.push(id); }
        }
        return missing;
    }

    // ------------------------------------------------------------------ libraries (pinned versions, loaded on first use)
    // pinned versions with Subresource Integrity (SRI): a file changed on the CDN is refused instead of run
    const SRI = {
        'https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js': 'sha384-4xaIisuLEy2lo2HkB2C4rEf7v8jbTb2kuogX6TkuEt9feTWKBSFSOzsqNNbV+sKh',
        'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js': 'sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2',
        'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js': 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e',
        'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js': 'sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk'
    };
    const LIBS = {
        docx: { src: ['https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js'], get: () => root.docx },
        jspdf: { src: ['https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'], get: () => root.jspdf && root.jspdf.jsPDF ? root.jspdf : null },
        pdfjs: {
            // the worker script runs on the page (the CSP does not allow a cross-origin worker); pdf.js picks it up from window.pdfjsWorker
            src: ['https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js', 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js'],
            get: () => root.pdfjsLib && root.pdfjsWorker ? root.pdfjsLib : null
        }
    };
    const loading = {};
    function script(src) {
        return new Promise((resolve, reject) => {
            const sc = root.document.createElement('script');
            sc.src = src; sc.async = false; sc.crossOrigin = 'anonymous'; sc.referrerPolicy = 'no-referrer';
            if (!SRI[src]) { reject(new Error('Refusing to load an unpinned script: ' + src)); return; }
            sc.integrity = SRI[src];
            sc.onload = resolve;
            sc.onerror = () => reject(new Error('Could not download ' + src.split('/npm/')[1].split('/')[0] + ' (offline or blocked?).'));
            root.document.head.appendChild(sc);
        });
    }
    function lib(name) {
        const L = LIBS[name];
        if (L.get()) return Promise.resolve(L.get());
        if (!loading[name]) {
            loading[name] = L.src.reduce((p, s) => p.then(() => script(s)), Promise.resolve()).then(() => {
                const v = L.get(); if (!v) throw new Error(name + ' did not start');
                if (name === 'pdfjs') v.GlobalWorkerOptions.workerSrc = L.src[0];
                return v;
            }).catch(e => { delete loading[name]; throw e; });
        }
        return loading[name];
    }

    // ------------------------------------------------------------------ pictures
    const canvasBlob = cv => new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('could not make the picture'))), 'image/png'));
    function imageSize(blob) {
        return new Promise((resolve, reject) => {
            const u = URL.createObjectURL(blob), im = new Image();
            im.onload = () => { resolve({ w: im.naturalWidth, h: im.naturalHeight, img: im, url: u }); };
            im.onerror = () => { URL.revokeObjectURL(u); reject(new Error('This picture could not be read.')); };
            im.src = u;
        });
    }
    /** Every page of a PDF as a PNG (about 2400 px wide, sharp in print). */
    async function pdfPages(blob) {
        const pdfjs = await lib('pdfjs');
        const pdf = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise;
        const out = [];
        for (let n = 1; n <= Math.min(pdf.numPages, 40); n++) {
            const page = await pdf.getPage(n);
            const v1 = page.getViewport({ scale: 1 });
            const vp = page.getViewport({ scale: Math.min(4, 2400 / v1.width) });
            const cv = root.document.createElement('canvas');
            cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
            const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
            await page.render({ canvasContext: cx, viewport: vp }).promise;
            out.push({ blob: await canvasBlob(cv), w: cv.width, h: cv.height });
        }
        return out;
    }
    /** A picture turned by 90° clockwise. */
    async function rotate(blob) {
        const s = await imageSize(blob);
        const cv = root.document.createElement('canvas'); cv.width = s.h; cv.height = s.w;
        const cx = cv.getContext('2d'); cx.translate(s.h, 0); cx.rotate(Math.PI / 2); cx.drawImage(s.img, 0, 0);
        URL.revokeObjectURL(s.url);
        return { blob: await canvasBlob(cv), w: s.h, h: s.w };
    }
    /** Cuts away white margins around a spectrum (keeps a small border). */
    async function trim(blob) {
        const s = await imageSize(blob);
        const cv = root.document.createElement('canvas'); cv.width = s.w; cv.height = s.h;
        const cx = cv.getContext('2d'); cx.drawImage(s.img, 0, 0); URL.revokeObjectURL(s.url);
        const d = cx.getImageData(0, 0, s.w, s.h).data;
        let x0 = s.w, y0 = s.h, x1 = -1, y1 = -1;
        for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
            const i = (y * s.w + x) * 4;
            if (d[i + 3] > 20 && (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        if (x1 < 0) return null;
        const pad = Math.round(Math.max(s.w, s.h) * 0.01);
        x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(s.w - 1, x1 + pad); y1 = Math.min(s.h - 1, y1 + pad);
        if (x0 === 0 && y0 === 0 && x1 === s.w - 1 && y1 === s.h - 1) return null;
        const o = root.document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
        const ox = o.getContext('2d'); ox.fillStyle = '#fff'; ox.fillRect(0, 0, o.width, o.height); ox.drawImage(cv, -x0, -y0);
        return { blob: await canvasBlob(o), w: o.width, h: o.height };
    }
    const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
    // decoded by hand: the page's CSP does not let fetch() read data: URLs
    function dataURLToBlob(u) {
        const [h, b64] = String(u).split(','), bin = atob(b64 || ''), a = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
        return Promise.resolve(new Blob([a], { type: (/data:([^;]+)/.exec(h) || [])[1] || 'image/png' }));
    }

    const blobForUrl = u => blobOf[u] || null;
    SIW.store = { put, get, del, keys, url, warm, lib, blobForUrl, imageSize, pdfPages, rotate, trim, blobToDataURL, dataURLToBlob };
})(typeof window !== 'undefined' ? window : globalThis);
