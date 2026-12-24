/*
 * LogiDFT SI Writer - PDF export.
 * Draws the preview pages, as the browser has laid them out, into a PDF file with jsPDF:
 *   - text is real text (selectable, searchable) in embedded open fonts that stand in for the chosen ones
 *     (Liberation Serif / Sans / Mono for Times New Roman / Arial / Courier, Carlito for Calibri, Caladea for Cambria);
 *     every word sits where the preview puts it, so the PDF has the same lines and pages as the preview;
 *   - pictures are embedded from the original files; drawings (SVG) are embedded at 300 dpi;
 *   - every link of the preview becomes a PDF link: the "View" buttons, the reference numbers and the table of contents
 *     jump inside the document, DOIs and web addresses open in the browser. These are plain PDF link annotations,
 *     which every PDF reader follows;
 *   - sections become bookmarks.
 * Nothing leaves the computer: the fonts come from this site and the file is made in the browser.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const SIW = (NS.SIW = NS.SIW || {});

    // ------------------------------------------------------------------ fonts
    const FONT_DIR = 'fonts/pdf/';
    const FACE_FILE = { normal: 'Regular', bold: 'Bold', italic: 'Italic', bolditalic: 'BoldItalic' };
    /** The open font that stands in for a CSS font-family list. */
    function familyOf(cssFamily) {
        const first = String(cssFamily || '').split(',').map(x => x.trim().replace(/^["']|["']$/g, '').toLowerCase());
        for (const f of first) {
            if (/calibri|carlito/.test(f)) return 'Carlito';
            if (/cambria|caladea/.test(f)) return 'Caladea';
            if (/mono|courier|consolas|menlo/.test(f)) return 'LiberationMono';
            if (/sans|arial|helvetica|inter|verdana|tahoma|segoe|system-ui|calibri/.test(f)) return 'LiberationSans';
            if (/serif|times|georgia|garamond|palatino|book|cambria/.test(f)) return 'LiberationSerif';
        }
        return 'LiberationSans';
    }
    const faceOf = cs => {
        const b = (parseInt(cs.fontWeight, 10) || 400) >= 600, i = /italic|oblique/.test(cs.fontStyle);
        return b && i ? 'bolditalic' : b ? 'bold' : i ? 'italic' : 'normal';
    };
    // where to find a glyph the chosen font lacks (Caladea has no Greek, none of them has ⇌ or ℃)
    const FALLBACK = {
        Caladea: ['LiberationSerif', 'DejaVuSans'], Carlito: ['LiberationSans', 'DejaVuSans'],
        LiberationSerif: ['LiberationSans', 'DejaVuSans'], LiberationSans: ['DejaVuSans'], LiberationMono: ['LiberationSans', 'DejaVuSans'], DejaVuSans: []
    };
    const fileOf = (fam, face) => fam === 'DejaVuSans' ? (face === 'bold' || face === 'bolditalic' ? 'DejaVuSans-Bold.ttf' : 'DejaVuSans.ttf') : `${fam}-${FACE_FILE[face]}.ttf`;

    const fontCache = {};   // file -> Promise<base64>
    function fetchFont(file) {
        if (!fontCache[file]) {
            fontCache[file] = root.fetch(FONT_DIR + file).then(r => {
                if (!r.ok) throw new Error(`The font ${file} could not be loaded (${r.status}).`);
                return r.arrayBuffer();
            }).then(buf => {
                const a = new Uint8Array(buf); let s = '';
                for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
                return root.btoa(s);
            }).catch(e => { delete fontCache[file]; throw e; });
        }
        return fontCache[file];
    }

    // ------------------------------------------------------------------ colours and small helpers
    function rgba(c) {
        const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/.exec(String(c || ''));
        if (!m) return null;
        let a = m[4] === undefined ? 1 : parseFloat(m[4]) / (/%$/.test(m[4]) ? 100 : 1);
        return { r: +m[1], g: +m[2], b: +m[3], a };
    }
    const tick = () => new Promise(r => setTimeout(r, 0));
    const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT']);

    /**
     * Make the PDF.
     * @param {object} o
     * @param {Element[]} o.pages      the .sw-page elements, laid out (the export sets the preview to 100 %)
     * @param {number} o.W, o.H        page size in pt
     * @param {object} o.info          { title, subject, author, keywords }
     * @param {function} [o.progress]  called with (done, total)
     * @returns {Promise<Blob>}
     */
    async function make(o) {
        const J = await SIW.store.lib('jspdf');
        const pages = [...o.pages];
        if (!pages.length) throw new Error('There are no pages to export.');
        const doc0 = pages[0].ownerDocument;
        const W = o.W, H = o.H;
        const pdf = new J.jsPDF({ unit: 'pt', format: [W, H], orientation: W > H ? 'landscape' : 'portrait', compress: true, putOnlyUsedFonts: true });
        pdf.setProperties({ title: o.info.title || 'Supporting Information', subject: o.info.subject || 'Supporting Information', author: o.info.author || '', keywords: o.info.keywords || '', creator: 'LogiDFT SI Writer' });
        pdf.setLineHeightFactor(1);

        // ---- pseudo-element text (bullets) becomes real text for the time of the export
        const restore = [];
        pages.forEach(pg => pg.querySelectorAll('*').forEach(el => {
            if (el.closest('svg')) return;
            ['before', 'after'].forEach(which => {
                const ps = root.getComputedStyle(el, '::' + which);
                const c = ps.content;
                if (!c || c === 'none' || c === 'normal' || !/^["']/.test(c)) return;
                const txt = c.slice(1, -1).replace(/\\([0-9a-fA-F]{1,6})\s?/g, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, '$1');
                if (!txt || ps.display === 'none') return;
                const sp = doc0.createElement('span');
                sp.textContent = txt;
                ['display', 'width', 'minWidth', 'textIndent', 'marginLeft', 'marginRight', 'paddingLeft', 'paddingRight', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'color', 'verticalAlign', 'lineHeight', 'letterSpacing', 'position', 'left', 'top', 'right', 'bottom']
                    .forEach(k => { sp.style[k] = ps[k]; });
                sp.setAttribute('data-pdf-pseudo', which);
                el.setAttribute('data-pdf-no' + which, '');
                if (which === 'before') el.insertBefore(sp, el.firstChild); else el.appendChild(sp);
                restore.push(() => { sp.remove(); el.removeAttribute('data-pdf-no' + which); });
            });
        }));
        const hide = doc0.createElement('style');
        hide.textContent = '[data-pdf-nobefore]::before{content:none!important}[data-pdf-noafter]::after{content:none!important}';
        doc0.head.appendChild(hide);
        restore.push(() => hide.remove());

        try {
        // ---------------------------------------------------------- drawing helpers (use pdf, scale from above)
        function fillRect(x, y, w, h, r, c) {
            withAlpha(c.a, () => {
                pdf.setFillColor(c.r, c.g, c.b);
                if (r > 0) pdf.roundedRect(x, y, w, h, Math.min(r, w / 2, h / 2), Math.min(r, w / 2, h / 2), 'F');
                else pdf.rect(x, y, w, h, 'F');
            });
        }
        function withAlpha(a, fn) {
            if (a >= 0.999 || !pdf.GState) { fn(); return; }
            pdf.saveGraphicsState(); pdf.setGState(new pdf.GState({ opacity: a, 'stroke-opacity': a })); fn(); pdf.restoreGraphicsState();
        }
        function strokeStyle(b, sc) {
            pdf.setDrawColor(b.c.r, b.c.g, b.c.b); pdf.setLineWidth(b.w * sc);
            if (b.st === 'dotted') { pdf.setLineCap('round'); pdf.setLineDashPattern([0.01, b.w * sc * 2.2], 0); }
            else if (b.st === 'dashed') pdf.setLineDashPattern([b.w * sc * 3, b.w * sc * 2], 0);
        }
        function endStroke() { pdf.setLineDashPattern([], 0); pdf.setLineCap('butt'); }

        // sp: a space follows in the text. It is written after the word (invisible, outside the fitted width) so that
        // copying text from the PDF keeps the spaces between words.
        async function drawWord(str, fam, face, size, col, x, yb, domW, node, start, pc, pr, sp) {
            const runs = await fontRuns(str, fam, face);
            pdf.setTextColor(col.r, col.g, col.b);
            const put = (t, f, px, w, space) => {
                pdf.setFont(f, face); pdf.setFontSize(size);
                const pw = pdf.getStringUnitWidth(t) * size;
                const hs = pw > 0 && w > 0 ? Math.max(0.5, Math.min(2, w / pw)) : 1;
                withAlpha(col.a, () => pdf.text(space ? t + ' ' : t, px, yb, { baseline: 'alphabetic', horizontalScale: Math.abs(hs - 1) < 0.004 ? 1 : hs }));
                return pw;
            };
            if (runs.length === 1) { put(str, runs[0].fam, x, domW, sp); return; }
            // several fonts in one word (a glyph the chosen font lacks): place each run where the preview has it
            let off = 0, px = x;
            for (const run of runs) {
                if (!pc.split && str.length === pc.str.length) {
                    range.setStart(node, start + off); range.setEnd(node, start + off + run.str.length);
                    const rr = range.getBoundingClientRect();
                    put(run.str, run.fam, (rr.left - pr.left) * scale, rr.width * scale, sp && run === runs[runs.length - 1]);
                } else px += put(run.str, run.fam, px, 0, sp && run === runs[runs.length - 1]);
                off += run.str.length;
            }
        }

        function splitByLine(node, start, word, rg) {
            const out = []; let cur = null;
            for (let i = 0; i < word.length; i++) {
                rg.setStart(node, start + i); rg.setEnd(node, start + i + 1);
                const r = rg.getBoundingClientRect(); if (!r.width && !r.height) continue;
                if (cur && Math.abs(r.top - cur.top) < 2) { cur.str += word[i]; cur.right = r.right; cur.bottom = Math.max(cur.bottom, r.bottom); }
                else { cur = { str: word[i], left: r.left, right: r.right, top: r.top, bottom: r.bottom }; out.push(cur); }
            }
            return out.map(c => ({ str: c.str, split: true, r: { left: c.left, top: c.top, width: c.right - c.left, height: c.bottom - c.top, right: c.right, bottom: c.bottom } }));
        }

        function decorationOf(el) {
            const d = { under: false, through: false, color: null };
            for (let e = el; e && !e.classList.contains('sw-page'); e = e.parentElement) {
                const cs = root.getComputedStyle(e);
                if (/underline/.test(cs.textDecorationLine)) { d.under = true; d.color = d.color || rgba(cs.textDecorationColor); }
                if (/line-through/.test(cs.textDecorationLine)) d.through = true;
                if (cs.display !== 'inline') break;
            }
            return d;
        }

        function clipOf(el, pg) {
            let box = null;
            for (let e = el.parentElement; e && e !== pg; e = e.parentElement) {
                const cs = root.getComputedStyle(e);
                if (cs.overflow !== 'visible' || cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
                    const r = e.getBoundingClientRect();
                    box = box ? { left: Math.max(box.left, r.left), top: Math.max(box.top, r.top), right: Math.min(box.right, r.right), bottom: Math.min(box.bottom, r.bottom) } : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
                }
            }
            if (!box) return null;
            box.width = Math.max(0, box.right - box.left); box.height = Math.max(0, box.bottom - box.top);
            return box;
        }

        async function drawPicture(el, x, y, w, h, clip) {
            const tag = el.tagName.toLowerCase();
            let data = null, fmt = 'PNG';
            if (tag === 'img') {
                const blob = SIW.store.blobForUrl(el.currentSrc || el.src);
                if (!el.complete) await new Promise(r => { el.onload = el.onerror = r; });
                const px = (el.naturalWidth || 0) * (el.naturalHeight || 0);
                if (blob && blob.type === 'image/jpeg') {
                    data = new Uint8Array(await blob.arrayBuffer()); fmt = 'JPEG';           // embedded as it is
                } else if (blob && blob.type === 'image/png' && px <= 700000) {
                    data = new Uint8Array(await blob.arrayBuffer()); fmt = 'PNG';            // small pictures stay lossless
                } else {
                    // large pictures (spectra, schemes): a high-quality JPEG on white, which every reader shows as it is;
                    // re-compressing big PNGs in the browser is slow and gives files several times larger
                    if (!el.naturalWidth) return;
                    const cv = doc0.createElement('canvas'); cv.width = el.naturalWidth; cv.height = el.naturalHeight;
                    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(el, 0, 0);
                    const jb = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92));
                    if (!jb) return;
                    data = new Uint8Array(await jb.arrayBuffer()); fmt = 'JPEG';
                }
            } else if (tag === 'canvas') {
                data = el.toDataURL('image/png');
            } else {
                data = await svgToPNG(el, w, h);
            }
            if (!data) return;
            if (clip) { pdf.saveGraphicsState(); pdf.rect(clip.x, clip.y, clip.w, clip.h, null); pdf.clip(); pdf.discardPath(); }
            pdf.addImage(data, fmt, x, y, w, h, undefined, 'FAST');
            if (clip) pdf.restoreGraphicsState();
        }
        async function svgToPNG(svg, w, h) {
            const dpi = 300, k = dpi / 72;
            const copy = svg.cloneNode(true);
            const r = svg.getBoundingClientRect();
            copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            copy.setAttribute('width', r.width); copy.setAttribute('height', r.height);
            // inline the computed font of text in the drawing; an image of an SVG cannot see the page's CSS
            const srcTexts = svg.querySelectorAll('text'), dstTexts = copy.querySelectorAll('text');
            srcTexts.forEach((t, i) => { const cs = root.getComputedStyle(t); dstTexts[i].setAttribute('font-family', cs.fontFamily); dstTexts[i].setAttribute('font-size', cs.fontSize); dstTexts[i].setAttribute('font-weight', cs.fontWeight); if (!dstTexts[i].getAttribute('fill')) dstTexts[i].setAttribute('fill', cs.fill); });
            const xml = new root.XMLSerializer().serializeToString(copy);
            const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
            try {
                const im = new Image();
                await new Promise((res, rej) => { im.onload = res; im.onerror = () => rej(new Error('drawing')); im.src = url; });
                const cv = doc0.createElement('canvas');
                cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
                const g = cv.getContext('2d'); g.drawImage(im, 0, 0, cv.width, cv.height);
                return cv.toDataURL('image/png');
            } finally { URL.revokeObjectURL(url); }
        }

            for (const im of pages.flatMap(pg => [...pg.querySelectorAll('img')])) {
                if (im.loading === 'lazy') im.loading = 'eager';
                if (!im.complete) await Promise.race([im.decode().catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
            }
            // ---- the fonts the pages use
            const used = new Set();
            pages.forEach(pg => {
                const tw = doc0.createTreeWalker(pg, NodeFilter.SHOW_TEXT);
                let n; while ((n = tw.nextNode())) { if (!/\S/.test(n.data) || !n.parentElement || n.parentElement.closest('svg')) continue; const cs = root.getComputedStyle(n.parentElement); used.add(familyOf(cs.fontFamily) + '|' + faceOf(cs)); }
            });
            const loaded = {};   // 'fam|face' -> codeMap
            async function ensure(fam, face) {
                const key = fam + '|' + face;
                if (loaded[key]) return loaded[key];
                const file = fileOf(fam, face);
                const b64 = await fetchFont(file);
                const vfsName = fam + '-' + face + '.ttf';
                pdf.addFileToVFS(vfsName, b64);
                pdf.addFont(vfsName, fam, face, 'Identity-H');
                pdf.setFont(fam, face);
                const f = pdf.internal.getFont(fam, face);
                loaded[key] = (f && f.metadata && f.metadata.cmap && f.metadata.cmap.unicode && f.metadata.cmap.unicode.codeMap) || {};
                return loaded[key];
            }
            for (const k of used) { const [fam, face] = k.split('|'); await ensure(fam, face); }
            /** Split a word into runs of one font each, for glyphs the chosen font lacks. */
            async function fontRuns(str, fam, face) {
                const map = await ensure(fam, face);
                const out = [];
                for (const ch of str) {
                    let use = fam;
                    const cp = ch.codePointAt(0);
                    if (cp > 0xFFFF || !map[cp]) {
                        for (const alt of FALLBACK[fam] || []) { const m2 = await ensure(alt, face); if (cp <= 0xFFFF && m2[cp]) { use = alt; break; } }
                    }
                    const last = out[out.length - 1];
                    if (last && last.fam === use) last.str += ch; else out.push({ fam: use, str: ch });
                }
                return out;
            }

            // ---- baseline of a font: measured once in the page itself
            const baseCache = {};
            function baseline(el, cs) {
                const key = cs.fontFamily + '|' + cs.fontSize + '|' + cs.fontWeight + '|' + cs.fontStyle;
                if (baseCache[key]) return baseCache[key];
                const box = doc0.createElement('div');
                box.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;line-height:normal';
                box.style.fontFamily = cs.fontFamily; box.style.fontSize = cs.fontSize; box.style.fontWeight = cs.fontWeight; box.style.fontStyle = cs.fontStyle;
                const t = doc0.createElement('span'); t.textContent = 'Hxgδ';
                const ib = doc0.createElement('span'); ib.style.cssText = 'display:inline-block;width:1px;height:0;vertical-align:baseline';
                box.append(t, ib); el.appendChild(box);
                const tr = t.getBoundingClientRect(), br = ib.getBoundingClientRect();
                box.remove();
                return (baseCache[key] = { off: br.bottom - tr.top, h: tr.height || 1 });
            }

            // ---- anchors: id / data-anchor -> page and height, for the links
            const target = {};
            const pageRects = pages.map(pg => pg.getBoundingClientRect());
            const scale = W / pageRects[0].width;
            pages.forEach((pg, i) => {
                const pr = pageRects[i];
                pg.querySelectorAll('[id], [data-anchor]').forEach(el => {
                    const r = el.getBoundingClientRect(), pos = { page: i + 1, top: Math.max(0, (r.top - pr.top) * scale - 6) };
                    if (el.id && !(('#' + el.id) in target)) target['#' + el.id] = pos;
                    if (el.dataset.anchor && !(('@' + el.dataset.anchor) in target)) target['@' + el.dataset.anchor] = pos;
                });
            });

            const links = [];   // { page, x, y, w, h, dest | url }
            const outline = [];
            const range = doc0.createRange();

            for (let pi = 0; pi < pages.length; pi++) {
                const pg = pages[pi], pr = pageRects[pi];
                if (pi) pdf.addPage([W, H], W > H ? 'landscape' : 'portrait');
                const X = v => (v - pr.left) * scale, Y = v => (v - pr.top) * scale;
                const inPage = r => r.width > 0 && r.height > 0 && r.right > pr.left && r.left < pr.right && r.bottom > pr.top && r.top < pr.bottom;

                // ---- 1. backgrounds and borders (in document order, under everything else)
                const elems = [...pg.querySelectorAll('*')].filter(el => !el.closest('svg') && !SKIP_TAGS.has(el.tagName));
                for (const el of elems) {
                    const cs = root.getComputedStyle(el);
                    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
                    const bg = rgba(cs.backgroundColor);
                    const rects = cs.display === 'inline' ? [...el.getClientRects()] : [el.getBoundingClientRect()];
                    const rad = parseFloat(cs.borderTopLeftRadius) || 0;
                    if (bg && bg.a > 0) rects.filter(inPage).forEach(r => fillRect(X(r.left), Y(r.top), r.width * scale, r.height * scale, rad * scale, bg));
                    const sides = ['Top', 'Right', 'Bottom', 'Left'].map(s => ({ s, w: parseFloat(cs['border' + s + 'Width']) || 0, st: cs['border' + s + 'Style'], c: rgba(cs['border' + s + 'Color']) }))
                        .filter(b => b.w > 0 && b.st !== 'none' && b.st !== 'hidden' && b.c && b.c.a > 0);
                    if (!sides.length) continue;
                    rects.filter(inPage).forEach(r => {
                        const x = X(r.left), y = Y(r.top), w = r.width * scale, h = r.height * scale;
                        const same = sides.length === 4 && sides.every(b => b.w === sides[0].w && b.st === sides[0].st && b.c.r === sides[0].c.r && b.c.g === sides[0].c.g && b.c.b === sides[0].c.b);
                        if (same && rad > 0) { strokeStyle(sides[0], scale); pdf.roundedRect(x + sides[0].w * scale / 2, y + sides[0].w * scale / 2, w - sides[0].w * scale, h - sides[0].w * scale, rad * scale, rad * scale, 'S'); endStroke(); return; }
                        sides.forEach(b => {
                            const lw = b.w * scale, hh = lw / 2;
                            strokeStyle(b, scale);
                            if (b.s === 'Top') pdf.line(x, y + hh, x + w, y + hh);
                            else if (b.s === 'Bottom') pdf.line(x, y + h - hh, x + w, y + h - hh);
                            else if (b.s === 'Left') pdf.line(x + hh, y, x + hh, y + h);
                            else pdf.line(x + w - hh, y, x + w - hh, y + h);
                            endStroke();
                        });
                    });
                }

                // ---- 2. pictures and drawings, then text, in document order
                for (const el of pg.querySelectorAll('img, svg, canvas')) {
                    if (el.tagName.toLowerCase() === 'svg' && el.parentElement.closest('svg')) continue;
                    const r = el.getBoundingClientRect(); if (!inPage(r)) continue;
                    const cs = root.getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
                    const clip = clipOf(el, pg);
                    try { await drawPicture(el, X(r.left), Y(r.top), r.width * scale, r.height * scale, clip && { x: X(clip.left), y: Y(clip.top), w: clip.width * scale, h: clip.height * scale }); }
                    catch (e) { /* a picture that cannot be read is left out rather than stopping the export */ }
                }

                const tw = doc0.createTreeWalker(pg, NodeFilter.SHOW_TEXT);
                let node;
                while ((node = tw.nextNode())) {
                    const par = node.parentElement;
                    if (!par || !/\S/.test(node.data) || par.closest('svg') || SKIP_TAGS.has(par.tagName)) continue;
                    const cs = root.getComputedStyle(par);
                    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue;
                    const col = rgba(cs.color) || { r: 0, g: 0, b: 0, a: 1 };
                    if (col.a === 0) continue;
                    const fam = familyOf(cs.fontFamily), face = faceOf(cs);
                    const size = (parseFloat(cs.fontSize) || 11) * scale;
                    const bl = baseline(par, cs);
                    const deco = decorationOf(par);
                    const tt = cs.textTransform;
                    const words = /\S+/g; let m;
                    while ((m = words.exec(node.data))) {
                        range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
                        const rs = [...range.getClientRects()].filter(inPage);
                        if (!rs.length) continue;
                        let pieces;
                        if (rs.length === 1) pieces = [{ str: m[0], r: rs[0] }];
                        else pieces = splitByLine(node, m.index, m[0], range);   // a word broken across lines
                        for (const pc of pieces) {
                            let str = pc.str;
                            if (tt === 'uppercase') str = str.toUpperCase(); else if (tt === 'lowercase') str = str.toLowerCase();
                            const r = pc.r;
                            const x = X(r.left), yb = Y(r.top) + bl.off * (r.height / bl.h) * scale;
                            const sp = pc === pieces[pieces.length - 1] && /\s/.test(node.data.charAt(m.index + m[0].length));
                            await drawWord(str, fam, face, size, col, x, yb, r.width * scale, node, m.index, pc, pr, sp);
                            if (deco.under || deco.through) {
                                const dc = deco.color || col;
                                pdf.setDrawColor(dc.r, dc.g, dc.b); pdf.setLineWidth(Math.max(0.4, size * 0.06));
                                if (deco.under) pdf.line(x, yb + size * 0.12, x + r.width * scale, yb + size * 0.12);
                                if (deco.through) pdf.line(x, yb - size * 0.28, x + r.width * scale, yb - size * 0.28);
                            }
                        }
                    }
                    // DOIs and web addresses in the text open in the browser
                    const urlRe = /\b(10\.\d{4,9}\/[^\s"<>]+[^\s"<>.,;:)\]])|\b(https?:\/\/[^\s"<>]+[^\s"<>.,;:)\]])/g; let u;
                    if (!par.closest('a')) while ((u = urlRe.exec(node.data))) {
                        range.setStart(node, u.index); range.setEnd(node, u.index + u[0].length);
                        const url = u[1] ? 'https://doi.org/' + u[1] : u[2];
                        [...range.getClientRects()].filter(inPage).forEach(r => links.push({ page: pi + 1, x: X(r.left), y: Y(r.top), w: r.width * scale, h: r.height * scale, url }));
                    }
                }

                // ---- 3. links of the preview
                pg.querySelectorAll('a[href], [data-goto]').forEach(el => {
                    let dest = null, url = null;
                    const href = el.getAttribute('href');
                    if (el.dataset.goto) dest = target['@' + el.dataset.goto];
                    else if (href && href.startsWith('#')) dest = target[href];
                    else if (href && /^(https?:|mailto:)/i.test(href)) url = href;
                    if (!dest && !url) return;
                    const cs = root.getComputedStyle(el);
                    const rects = cs.display === 'inline' ? [...el.getClientRects()] : [el.getBoundingClientRect()];
                    rects.filter(inPage).forEach(r => links.push({ page: pi + 1, x: X(r.left), y: Y(r.top), w: r.width * scale, h: r.height * scale, dest, url }));
                });

                // ---- 4. bookmarks for the sections
                pg.querySelectorAll('[data-anchor^="section:"], .h2[data-anchor^="block:"]').forEach(el => {
                    const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
                    if (t) outline.push({ title: t.slice(0, 120), page: pi + 1, sub: !el.dataset.anchor.startsWith('section:') });
                });

                if (o.progress) o.progress(pi + 1, pages.length);
                await tick();
            }

            // links are added once every page exists
            // web links: http(s) and mailto only, with anything unusual percent-encoded
            const safeUrl = u => /^(https?:|mailto:)/i.test(u) ? u.replace(/[^A-Za-z0-9\-._~:/?#[\]@!$&'*+,;=%]/g, c => encodeURIComponent(c).replace(/[()']/g, x => '%' + x.charCodeAt(0).toString(16).toUpperCase())) : null;
            links.forEach(l => {
                pdf.setPage(l.page);
                if (l.url) { const u = safeUrl(l.url); if (u) pdf.link(l.x, l.y, l.w, l.h, { url: u }); }
                else pdf.link(l.x, l.y, l.w, l.h, { pageNumber: l.dest.page, top: l.dest.top, magFactor: 'XYZ', zoom: 0 });
            });
            const pdfText = t => /^[\x20-\x7e]*$/.test(t) ? t : '\u00fe\u00ff' + [...t].map(ch => { const c = ch.codePointAt(0); const u = c > 0xFFFF ? [0xD800 + ((c - 0x10000) >> 10), 0xDC00 + ((c - 0x10000) & 0x3FF)] : [c]; return u.map(v => String.fromCharCode(v >> 8, v & 255)).join(''); }).join('');
            // sections, with their subheadings inside them
            if (outline.length && pdf.outline) { let parent = null; outline.forEach(b => { const n = pdf.outline.add(b.sub ? parent : null, pdfText(b.title), { pageNumber: b.page }); if (!b.sub) parent = n; }); }
            pdf.setPage(1);
            return pdf.output('blob');
        } finally {
            restore.reverse().forEach(f => { try { f(); } catch (e) { /* keep restoring */ } });
        }

    }

    SIW.pdf = { make, familyOf };
})(typeof window !== 'undefined' ? window : globalThis);
