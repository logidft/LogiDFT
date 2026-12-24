/*
 * LogiDFT SI Writer - import an existing Supporting Information from Word (.docx).
 * The file is read in the browser (zip + XML); nothing is uploaded.
 *   readDocx(arrayBuffer)  -> { paras: [{ style, head, runs, imgs, table }], media }
 *   interpret(doc)         -> { project, images: [{ name, blob, cid, type, caption }], report: [...] }
 * Recognised: title page, headings and sections, general procedures, compound entries (number, name, procedure,
 * appearance, yield, Rf, mp, NMR, IR, HRMS, [α]D, elemental analysis, ee), spectra pictures with their captions,
 * the reference list and the superscript citations to it.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const SIW = (NS.SIW = NS.SIW || {});

    // ------------------------------------------------------------------ zip
    async function unzip(buf) {
        const u8 = new Uint8Array(buf), dv = new DataView(buf instanceof ArrayBuffer ? buf : u8.buffer);
        let eocd = -1;
        for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
        if (eocd < 0) throw new Error('This is not a Word (.docx) file.');
        const n = dv.getUint16(eocd + 10, true);
        let p = dv.getUint32(eocd + 16, true);
        const entries = {};
        const dec = new TextDecoder();
        for (let k = 0; k < n; k++) {
            if (dv.getUint32(p, true) !== 0x02014b50) break;
            const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
            const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
            const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
            entries[name] = { method, csize, off };
            p += 46 + nl + xl + cl;
        }
        async function read(name) {
            const e = entries[name]; if (!e) return null;
            const nl = dv.getUint16(e.off + 26, true), xl = dv.getUint16(e.off + 28, true);
            const data = u8.subarray(e.off + 30 + nl + xl, e.off + 30 + nl + xl + e.csize);
            if (e.method === 0) return data.slice();
            if (e.method !== 8) throw new Error('Unsupported compression in ' + name);
            const ds = new DecompressionStream('deflate-raw');
            const out = await new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer();
            return new Uint8Array(out);
        }
        return { names: Object.keys(entries), read, text: async name => { const b = await read(name); return b ? dec.decode(b) : null; } };
    }

    // ------------------------------------------------------------------ docx XML -> paragraphs with runs
    const kids = (el, name) => [...el.childNodes].filter(x => x.nodeType === 1 && (!name || x.localName === name));
    const kid = (el, name) => kids(el, name)[0] || null;
    const attr = (el, name) => el ? (el.getAttribute('w:' + name) || el.getAttribute(name) || el.getAttributeNS('http://schemas.openxmlformats.org/wordprocessingml/2006/main', name) || '') : '';
    // Symbol-font letters (old Word documents type Greek this way)
    const SYMBOL = { a: 'α', b: 'β', g: 'γ', d: 'δ', e: 'ε', h: 'η', l: 'λ', m: 'µ', n: 'ν', p: 'π', s: 'σ', t: 'τ', D: 'Δ', '°': '°', '\xb0': '°', '\xb4': '×', '\xb1': '±', '\xae': '→', '\xbb': '≈' };
    const on = el => !!el && !/^(0|false|off|none)$/i.test(attr(el, 'val'));

    async function readDocx(buf) {
        const z = await unzip(buf);
        const xml = await z.text('word/document.xml');
        if (!xml) throw new Error('The Word file has no document part.');
        const parse = s => new DOMParser().parseFromString(s, 'application/xml');
        // styles: names, heading levels and bold/italic of paragraph and character styles
        const styles = {};
        const sx = await z.text('word/styles.xml');
        if (sx) kids(parse(sx).documentElement, 'style').forEach(st => {
            const id = attr(st, 'styleId'), nm = attr(kid(st, 'name'), 'val'), ppr = kid(st, 'pPr'), rpr = kid(st, 'rPr'), based = attr(kid(st, 'basedOn'), 'val');
            const ol = ppr && kid(ppr, 'outlineLvl');
            styles[id] = { name: nm, based, outline: ol ? Number(attr(ol, 'val')) : null, b: rpr ? (kid(rpr, 'b') ? on(kid(rpr, 'b')) : null) : null, i: rpr ? (kid(rpr, 'i') ? on(kid(rpr, 'i')) : null) : null };
        });
        const sty = (id, k) => { let s = styles[id], g = 0; while (s && g++ < 8) { if (s[k] !== null && s[k] !== undefined) return s[k]; s = styles[s.based]; } return null; };
        const styleName = id => (styles[id] && styles[id].name) || id || '';
        // relationships: images
        const rels = {};
        const rx = await z.text('word/_rels/document.xml.rels');
        if (rx) kids(parse(rx).documentElement, 'Relationship').forEach(r => { rels[r.getAttribute('Id')] = { target: r.getAttribute('Target'), type: r.getAttribute('Type') || '' }; });

        const doc = parse(xml), body = doc.getElementsByTagNameNS('*', 'body')[0];
        const paras = [];
        const EMU_PT = 12700;
        const HIGHLIGHT = { black: '000000', blue: '0000FF', cyan: '00FFFF', green: '00FF00', magenta: 'FF00FF', red: 'FF0000', yellow: 'FFFF00', white: 'FFFFFF', darkBlue: '000080', darkCyan: '008080', darkGreen: '008000', darkMagenta: '800080', darkRed: '800000', darkYellow: '808000', darkGray: '808080', lightGray: 'C0C0C0' };
        const rid = x => x.getAttribute('r:embed') || x.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed')
            || x.getAttribute('r:id') || x.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || '';
        /** Pictures of a drawing / VML shape / OLE object (ChemDraw) with their size on the page in points. */
        function picsOf(el, imgs) {
            if (el.localName === 'AlternateContent') { const ch = kid(el, 'Choice') || kid(el, 'Fallback'); if (ch) kids(ch).forEach(x => picsOf(x, imgs)); return; }
            let w = 0, h = 0;
            const ext = el.getElementsByTagNameNS('*', 'extent')[0];
            if (ext) { w = Number(ext.getAttribute('cx')) / EMU_PT; h = Number(ext.getAttribute('cy')) / EMU_PT; }
            const shape = el.getElementsByTagNameNS('*', 'shape')[0];
            if (!w && shape) {
                const st = shape.getAttribute('style') || '';
                const num = k => { const m = new RegExp(k + '\\s*:\\s*([\\d.]+)\\s*(pt|in|cm|mm|px)?').exec(st); if (!m) return 0; const v = Number(m[1]); return v * ({ pt: 1, in: 72, cm: 28.3465, mm: 2.83465, px: 0.75 }[m[2] || 'pt']); };
                w = num('width'); h = num('height');
            }
            // a picture floating over the text (a structure laid on a spectrum): where it sits, in points
            let float = null;
            const anc = el.localName === 'anchor' ? el : el.getElementsByTagNameNS('*', 'anchor')[0];
            if (anc && anc.namespaceURI && /wordprocessingDrawing/.test(anc.namespaceURI)) {
                const pos = k => { const e = kid(anc, k), o = e && kid(e, 'posOffset'); return e ? { v: o ? Number(o.textContent) / EMU_PT : null, rel: attr(e, 'relativeFrom') } : { v: null, rel: '' }; };
                const H = pos('positionH'), V = pos('positionV');
                if (H.v !== null && V.v !== null) float = { x: H.v, y: V.v, relH: H.rel, relV: V.rel };
            } else if (shape && /position\s*:\s*absolute/i.test(shape.getAttribute('style') || '')) {
                const st = shape.getAttribute('style') || '';
                const num = k => { const m = new RegExp('(?:^|;)\\s*' + k + '\\s*:\\s*(-?[\\d.]+)\\s*(pt|in|cm|mm|px)?').exec(st); if (!m) return null; return Number(m[1]) * ({ pt: 1, in: 72, cm: 28.3465, mm: 2.83465, px: 0.75 }[m[2] || 'pt']); };
                const rel = k => (new RegExp(k + '\\s*:\\s*([\\w-]+)').exec(st) || ['', 'text'])[1];
                const x = num('margin-left'), y = num('margin-top');
                if (x !== null && y !== null) float = { x, y, relH: rel('mso-position-horizontal-relative'), relV: rel('mso-position-vertical-relative') };
            }
            const found = [];
            el.querySelectorAll('*').forEach(x => {
                if ((x.localName === 'blip' || x.localName === 'imagedata') && !found.length) { const id = rid(x); if (id && rels[id]) found.push(id); }
            });
            // an embedded object (ChemDraw, MestReNova): its data is kept, so the exported Word file can open it again
            const oo = el.localName === 'object' ? el.getElementsByTagNameNS('*', 'OLEObject')[0] : null, orid = oo ? rid(oo) : '';
            const ole = oo && orid && rels[orid] && !/^link$/i.test(oo.getAttribute('Type') || '') ? { target: rels[orid].target, prog: oo.getAttribute('ProgID') || '' } : null;
            found.forEach(id => { if (!imgs.some(y => y.rid === id && y.el === el)) imgs.push({ rid: id, target: rels[id].target, ole: el.localName === 'object', oleData: ole, w, h, el, float }); });
        }
        function runsOf(p, pStyle) {
            const runs = [], imgs = [], marks = [];
            const pb = sty(pStyle, 'b'), pi = sty(pStyle, 'i');
            (function walk(el, link) {
                for (const n of kids(el)) {
                    const ln = n.localName;
                    if (ln === 'del' || ln === 'pPr' || ln === 'instrText' || ln === 'commentReference' || ln === 'footnoteReference') continue;
                    if (ln === 'bookmarkStart') { const nm = attr(n, 'name'); if (nm && !/^_GoBack$/.test(nm)) marks.push(nm); continue; }
                    if (ln === 'r') {
                        const rpr = kid(n, 'rPr'), rs = rpr && kid(rpr, 'rStyle') ? attr(kid(rpr, 'rStyle'), 'val') : '';
                        const b = rpr && kid(rpr, 'b') ? on(kid(rpr, 'b')) : (rs && sty(rs, 'b') !== null ? sty(rs, 'b') : !!pb);
                        const it = rpr && kid(rpr, 'i') ? on(kid(rpr, 'i')) : (rs && sty(rs, 'i') !== null ? sty(rs, 'i') : !!pi);
                        const va = rpr && kid(rpr, 'vertAlign') ? attr(kid(rpr, 'vertAlign'), 'val') : '';
                        const col = rpr && kid(rpr, 'color') ? attr(kid(rpr, 'color'), 'val') : '';
                        const shd = rpr && kid(rpr, 'shd') && /^[0-9a-f]{6}$/i.test(attr(kid(rpr, 'shd'), 'fill')) ? attr(kid(rpr, 'shd'), 'fill') : (rpr && kid(rpr, 'highlight') ? HIGHLIGHT[attr(kid(rpr, 'highlight'), 'val')] || '' : '');
                        let t = '';
                        for (const c of kids(n)) {
                            const cl = c.localName;
                            if (cl === 't') t += c.textContent;
                            else if (cl === 'tab') t += '\t';
                            else if (cl === 'br' || cl === 'cr') t += '\n';
                            else if (cl === 'noBreakHyphen') t += '-';
                            else if (cl === 'sym') { const code = parseInt(attr(c, 'char'), 16); if (code) { const ch = String.fromCharCode(code >= 0xF000 ? code - 0xF000 : code); t += SYMBOL[ch] || ch; } }
                            else if (cl === 'drawing' || cl === 'pict' || cl === 'object' || cl === 'AlternateContent') picsOf(c, imgs);
                        }
                        if (t) runs.push({ t, b: !!b, i: !!it, sup: va === 'superscript', sub: va === 'subscript', color: /^[0-9a-f]{6}$/i.test(col) && !/^(000000|auto)$/i.test(col) ? col : '', shd: /^[0-9a-f]{6}$/i.test(shd) && !/^(auto|ffffff)$/i.test(shd) ? shd : '', link: link || '' });
                    } else if (ln === 'hyperlink') walk(n, attr(n, 'anchor') ? '#' + attr(n, 'anchor') : (n.getAttribute('r:id') ? 'url' : ''));
                    else if (ln === 'AlternateContent') picsOf(n, imgs);
                    else walk(n, link);   // ins, smartTag, fldSimple, sdt …
                }
            })(p, '');
            // REF / HYPERLINK \l fields ("View Spectra" made with a field instead of a hyperlink)
            p.querySelectorAll('*').forEach(x => { if (x.localName === 'instrText' || x.localName === 'fldSimple') { const code = x.localName === 'fldSimple' ? attr(x, 'instr') : x.textContent; const m = /HYPERLINK\s+\\l\s+"([^"]+)"/.exec(code || ''); if (m) runs.forEach(r => { if (!r.link && /^\s*View\b/.test(r.t)) r.link = '#' + m[1]; }); } });
            return { runs, imgs, marks };
        }
        function para(p, table) {
            const ppr = kid(p, 'pPr'), sid = ppr && kid(ppr, 'pStyle') ? attr(kid(ppr, 'pStyle'), 'val') : '';
            const sname = styleName(sid), ol = ppr && kid(ppr, 'outlineLvl') ? Number(attr(kid(ppr, 'outlineLvl'), 'val')) : sty(sid, 'outline');
            const m = /^heading\s*(\d)/i.exec(sname);
            const head = m ? Number(m[1]) : /^title$/i.test(sname) ? 0 : (ol !== null && ol !== undefined && ol < 9 ? ol + 1 : null);
            const { runs, imgs, marks } = runsOf(p, sid);
            // "View Spectra" / "View Procedure" navigation links of an exported SI: kept aside (they are rebuilt from the data)
            const nav = [];
            for (let k = runs.length - 1; k >= 0; k--) if (runs[k].link && runs[k].link[0] === '#' && /^[\s.·_\-]*(View|Go to|Back to|See)\b/i.test(runs.filter(r => r.link === runs[k].link).map(r => r.t).join(''))) { nav.unshift(runs[k]); runs.splice(k, 1); }
            const navLinks = [];
            nav.forEach(r => { const last = navLinks[navLinks.length - 1]; if (last && last.to === r.link.slice(1)) { last.text += r.t; last.shd = last.shd || r.shd; } else navLinks.push({ to: r.link.slice(1), text: r.t, shd: r.shd, color: r.color }); });
            navLinks.forEach(n => { n.text = n.text.replace(/[\u200b\u2060\ufeff]/g, '').replace(/^[\s.·_\-]+|[\s.·_\-]+$/g, ''); });
            if (navLinks.length) {   // the brackets around the link ("(See Spectra)") go with it
                for (let k = 0; k < runs.length; k++) {
                    runs[k] = Object.assign({}, runs[k], { t: runs[k].t.replace(/\s*\(\s*\)/g, '') });
                    const nx = runs[k + 1];
                    if (nx && /\(\s*$/.test(runs[k].t) && /^\s*\)/.test(nx.t)) { runs[k] = Object.assign({}, runs[k], { t: runs[k].t.replace(/\s*\(\s*$/, '') }); runs[k + 1] = Object.assign({}, nx, { t: nx.t.replace(/^\s*\)/, '') }); }
                }
                for (let k = runs.length - 1; k >= 0; k--) if (!runs[k].t) runs.splice(k, 1);
            }
            if (navLinks.length) {   // the dots / spaces that padded the link ("… 60%). ....") go with it
                let dot = false;
                while (runs.length && /^[\s.·_]*$/.test(runs[runs.length - 1].t)) { dot = dot || runs[runs.length - 1].t.includes('.'); runs.pop(); }
                if (runs.length) { const L = runs[runs.length - 1], m = /\.?[\s.·_]*$/.exec(L.t); const end = m[0]; runs[runs.length - 1] = Object.assign({}, L, { t: L.t.slice(0, L.t.length - end.length) + ((end.includes('.') || dot) && !/[.!?]$/.test(L.t.slice(0, L.t.length - end.length)) ? '.' : '') }); }
            }
            // a typed bullet ("•<tab>TLC …") is layout, not text
            while (runs.length && /^\s*$/.test(runs[0].t)) runs.shift();
            if (runs.length && /^\s*[•▪◦·‣∙]\s*/.test(runs[0].t)) { runs[0] = Object.assign({}, runs[0], { t: runs[0].t.replace(/^\s*[•▪◦·‣∙]\s*/, '') }); if (!runs[0].t) runs.shift(); }
            if (runs.length) runs[runs.length - 1] = Object.assign({}, runs[runs.length - 1], { t: runs[runs.length - 1].t.replace(/\s+$/, '') || runs[runs.length - 1].t });
            const jc = ppr && kid(ppr, 'jc') ? attr(kid(ppr, 'jc'), 'val') : '';
            return { style: sname, head, runs, imgs, marks, nav: navLinks, table: !!table, toc: /^toc/i.test(sname), jc };
        }
        /** A Word table as rows of cells: { cells: [{ paras, span, vm, fill }], h (header row) }. */
        function tableOf(tbl) {
            const grid = kid(tbl, 'tblGrid'), cols = grid ? kids(grid, 'gridCol').map(g => Number(attr(g, 'w')) || 0) : [];
            const rows = kids(tbl, 'tr').map(tr => {
                const trPr = kid(tr, 'trPr'), h = !!(trPr && kid(trPr, 'tblHeader') && on(kid(trPr, 'tblHeader')));
                const cells = kids(tr, 'tc').map(tc => {
                    const pr = kid(tc, 'tcPr'), span = pr && kid(pr, 'gridSpan') ? Number(attr(kid(pr, 'gridSpan'), 'val')) || 1 : 1;
                    const vmEl = pr && kid(pr, 'vMerge'), vm = !!vmEl && attr(vmEl, 'val') !== 'restart';
                    const shd = pr && kid(pr, 'shd') ? attr(kid(pr, 'shd'), 'fill') : '';
                    const ps = []; kids(tc).forEach(x => { if (x.localName === 'p') ps.push(para(x, true)); else if (x.localName === 'tbl') tableOf(x).rows.forEach(r => r.cells.forEach(c => ps.push(...c.paras))); else if (x.localName === 'sdt') { const c = kid(x, 'sdtContent'); if (c) kids(c, 'p').forEach(y => ps.push(para(y, true))); } });
                    return { paras: ps, span, vm, fill: /^[0-9a-f]{6}$/i.test(shd) && !/^ffffff$/i.test(shd) ? '#' + shd.toLowerCase() : '' };
                });
                return { h, cells };
            });
            return { rows, cols };
        }
        (function walkBody(el) {
            for (const n of kids(el)) {
                if (n.localName === 'p') paras.push(para(n));
                else if (n.localName === 'tbl') {
                    const t = tableOf(n);
                    const all = [].concat(...t.rows.map(r => [].concat(...r.cells.map(c => c.paras))));
                    paras.push({ style: '', head: null, runs: [], imgs: [].concat(...all.map(x => x.imgs)), marks: [].concat(...all.map(x => x.marks)), nav: [].concat(...all.map(x => x.nav)), table: true, tbl: t });
                } else if (n.localName === 'sdt') { const c = kid(n, 'sdtContent'); if (c) walkBody(c); }
                else if (n.localName === 'customXml' || n.localName === 'ins') walkBody(n);
            }
        })(body);
        // pictures
        const media = {};
        for (const p of paras) for (const im of p.imgs) {
            const path = im.target.startsWith('/') ? im.target.slice(1) : 'word/' + im.target.replace(/^\.\//, '');
            if (!media[path]) { const b = await z.read(path); if (b) media[path] = b; }
            im.path = path;
            if (im.oleData) {
                const op = im.oleData.target.startsWith('/') ? im.oleData.target.slice(1) : 'word/' + im.oleData.target.replace(/^\.\//, '');
                const b = await z.read(op);
                if (b) { im.oleData.bytes = b; im.oleData.path = op; } else im.oleData = null;
            }
        }
        const pics = {};
        for (const [path, bytes] of Object.entries(media)) {
            const ext = ((/\.(\w+)$/.exec(path) || ['', ''])[1]).toLowerCase();
            try {
                if (/^(emf|wmf|emz|wmz)$/.test(ext)) {
                    const r = SIW.metafile ? await SIW.metafile.render(bytes) : null;
                    pics[path] = r && r.drawn ? { blob: r.blob, px: r.px, pt: [r.w, r.h] } : { bad: 'metafile' };
                } else if (/^(png|jpe?g|gif|bmp|webp)$/.test(ext)) {
                    const blob = new Blob([bytes], { type: 'image/' + ext.replace('jpg', 'jpeg') });
                    let px = [0, 0];
                    try { const bm = await root.createImageBitmap(blob); px = [bm.width, bm.height]; if (bm.close) bm.close(); } catch (e) { /* size unknown */ }
                    pics[path] = { blob, px };
                } else pics[path] = { bad: ext };
            } catch (e) { pics[path] = { bad: String(e.message || e) }; }
        }
        await layFloats(paras, pics, body);
        return { paras, media, pics };
    }

    /**
     * A structure drawn over a spectrum in Word is a floating picture on top of an inline one: the two are drawn
     * into one picture, at the place they have on the page, so the spectrum keeps its structure.
     */
    async function layFloats(paras, pics, body) {
        const kidsOf = (el, n) => Array.from(el ? el.children : []).filter(x => x.localName === n);
        const sp = kidsOf(body, 'sectPr')[0];
        const tw = (el, a) => el ? Number(el.getAttributeNS(el.namespaceURI, a) || el.getAttribute('w:' + a)) / 20 : 0;
        const pg = sp && kidsOf(sp, 'pgSz')[0], mar = sp && kidsOf(sp, 'pgMar')[0];
        const left = tw(mar, 'left') || 72, textW = (tw(pg, 'w') || 612) - left - (tw(mar, 'right') || 72);
        const all = [];
        paras.forEach(p => { if (p.tbl) p.tbl.rows.forEach(r => r.cells.forEach(c => all.push(...c.paras))); else all.push(p); });
        let n = 0;
        for (const p of all) {
            const fl = p.imgs.filter(im => im.float && pics[im.path] && pics[im.path].blob && /^(text|column|margin|paragraph|line|char|character|)$/.test(im.float.relV || ''));
            const inl = p.imgs.filter(im => !im.float && pics[im.path] && pics[im.path].blob);
            if (!fl.length || !inl.length) continue;
            const base = inl.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a));
            const bp = pics[base.path];
            if (!(base.w > 0) || !bp.px || !bp.px[0]) continue;
            try {
                const bm = await root.createImageBitmap(bp.blob);
                const W = bm.width, H = bm.height, k = W / base.w;
                const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(root.document.createElement('canvas'), { width: W, height: H });
                const g = cv.getContext('2d');
                g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(bm, 0, 0);
                const x0 = p.jc === 'center' ? (textW - base.w) / 2 : p.jc === 'right' || p.jc === 'end' ? textW - base.w : 0;
                const placed = [];
                for (const f of fl) {
                    const fb = await root.createImageBitmap(pics[f.path].blob);
                    let x = f.float.x; if (/^page$/.test(f.float.relH)) x -= left;
                    const fw = f.w || fb.width * 0.75, fh = f.h || fb.height * 0.75;
                    g.drawImage(fb, (x - x0) * k, f.float.y * k, fw * k, fh * k);
                    placed.push({ im: f, dx: x - x0, dy: f.float.y, w: fw, h: fh });
                }
                const blob = cv.convertToBlob ? await cv.convertToBlob({ type: 'image/png' }) : await new Promise(res => cv.toBlob(res, 'image/png'));
                const key = 'composite/' + (++n) + '.png';
                pics[key] = { blob, px: [W, H], pt: [base.w, base.h] };
                const keep = p.imgs.filter(im => im !== base && !fl.includes(im));
                const at = p.imgs.indexOf(base);
                p.imgs.length = 0; p.imgs.push(...keep);
                // the objects themselves (a MestReNova spectrum with ChemDraw structures on it), for the Word export
                const parts = placed.every(f => f.im.oleData && f.im.oleData.bytes) ? { base, floats: placed } : null;
                p.imgs.splice(Math.min(at, keep.length), 0, { path: key, target: key, w: base.w, h: base.h, parts });
            } catch (e) { /* drawn separately */ }
        }
        paras.forEach(p => { if (p.tbl) p.imgs = [].concat(...p.tbl.rows.map(r => [].concat(...r.cells.map(c => [].concat(...c.paras.map(x => x.imgs)))))); });
    }

    // ------------------------------------------------------------------ text of a paragraph
    const plainOf = runs => runs.map(r => r.t).join('');
    /** SI Writer markup: **bold**, *italic*, ^{sup}, _{sub} (digit subscripts stay plain: formulas get them back automatically). */
    function richOf(runs) {
        const merged = [];
        runs.forEach(r => {
            const sub = r.sub && /^\d+$/.test(r.t.trim()) ? false : r.sub;
            const x = Object.assign({}, r, { sub });
            const last = merged[merged.length - 1];
            if (last && last.b === x.b && last.i === x.i && last.sup === x.sup && last.sub === x.sub) last.t += x.t; else merged.push(x);
        });
        return merged.map(r => {
            let t = r.t.replace(/\t/g, ' ').replace(/\n/g, ' ').replace(/\*/g, '\\*');   // a literal asterisk ("KTp*") is not markup
            if (r.sup) t = `^{${t.trim()}}`;
            else if (r.sub) t = `_{${t.trim()}}`;
            const lead = /^\s*/.exec(t)[0], trail = /\s*$/.exec(t)[0], core = t.trim();
            if (!core) return t;
            let w = core;
            if (r.i && !r.sup && !r.sub) w = `*${w}*`;
            if (r.b && !r.sup && !r.sub) w = `**${w}**`;
            return lead + w + trail;
        }).join('').replace(/\*\*\s*\*\*/g, '').replace(/ {2,}/g, ' ').trim();
    }
    const boldShare = runs => { const all = runs.reduce((n, r) => n + r.t.trim().length, 0); return all ? runs.filter(r => r.b).reduce((n, r) => n + r.t.trim().length, 0) / all : 0; };
    /** Leading bold text of a paragraph (the "Compound name (3a)." of a JOC-style entry). */
    function leadBold(runs) {
        let i = 0, t = '';
        while (i < runs.length && (runs[i].b || !runs[i].t.trim() || (runs[i].sup && t))) { t += runs[i].t; i++; }
        return { text: t, n: i };
    }

    // ------------------------------------------------------------------ recognisers
    const LABEL = "\\d{1,3}[a-z]{0,3}['′]?";
    const DATA_KEY = new RegExp("(?:^|(?<=[;.:]\\s{0,3})|(?<=\\n))\\s*(?:(?:1H|¹H|13C|¹³C|19F|¹⁹F|31P|³¹P|11B|¹¹B|29Si|²⁹Si|15N|¹⁵N)\\s*(?:\\{\\s*1H\\s*\\}\\s*)?NMR|HRMS|HR-?MS|(?:FT-?)?IR\\b|TLC\\b|R\\s*f\\b|Rf\\b|m\\.\\s?p\\.|M\\.p\\.|mp\\b|Mp\\b|Melting point|\\[\\s*[αa]\\s*\\]|Anal\\.|Elemental analysis|Enantiomeric ratio\\b|HPLC\\b|SFC\\b|ee\\b|Yield\\b)", 'g');
    const isDataStart = t => { DATA_KEY.lastIndex = 0; const m = DATA_KEY.exec(t); return !!m && m.index === 0; };
    const COLOUR_W = '(?:(?:pale|light|dark|bright|off|deep)[ -])?(?:white|colou?rless|yellow(?:ish)?|orange|red(?:dish)?|brown(?:ish)?|green|blue|purple|pink|beige|tan|black|grey|gray)(?:[ -](?:white|yellow|orange|red|brown|green|blue))?';
    const TEXTURE_W = '(?:amorphous|crystalline|viscous|waxy|sticky|gummy|thick|clear|low[ -]melting|low)';
    const STATE_W = '(?:solid|oil|liquid|foam|powder|crystals|needles|gum|wax|syrup|semisolid|semi-solid)';
    const APPEAR = new RegExp(`\\b((?:${COLOUR_W}\\s+(?:${TEXTURE_W}\\s+)*|${TEXTURE_W}\\s+(?:${TEXTURE_W}\\s+)*)${STATE_W})\\b`, 'i');

    function labelHeader(p) {
        const t = plainOf(p.runs).replace(/\s+/g, ' ').trim();
        if (!t) return null;
        const lb = leadBold(p.runs), lt = lb.text.replace(/\s+/g, ' ').trim();
        if (lt.length > 320) return null;
        // "Name (3a)" / "Name (3a)." as the whole (bold) paragraph or its bold start
        const tryEnd = s => { const m = new RegExp(`^(.*?)\\s*\\(\\s*(?:compound\\s+)?(${LABEL})\\s*\\)\\s*[.:]?\\s*$`, 'i').exec(s); return m && m[1].length > 2 ? { id: m[2].replace('′', "'"), name: m[1] } : null; };
        const tryStart = s => {
            const m = new RegExp(`^(?:compound\\s+)?(${LABEL})\\s*([:.)])\\s+(.{3,})$`, 'i').exec(s);
            if (!m || isDataStart(m[3]) || p.head) return null;
            if (!/[a-z]/i.test(m[1]) && m[2] !== ':' && !/^compound/i.test(s)) return null;   // "1. General Information" is a heading
            return { id: m[1].replace('′', "'"), name: m[3].replace(/[.:]\s*$/, '') };
        };
        if (lt && lb.n < p.runs.length) {
            let h = tryEnd(lt) || (/[.:]\s*$/.test(lt) ? tryStart(lt) : null);
            // "**3c**: name" - the bold label alone, the separator and the name in plain text
            if (!h && new RegExp(`^(?:compound\\s+)?(${LABEL})$`, 'i').test(lt)) {
                const after = plainOf(p.runs.slice(lb.n)).replace(/\s+/g, ' ');
                if (/^\s*[:.]\s+\S/.test(after) && after.length <= 320) { h = tryStart(lt + after); if (h) return Object.assign(h, { rest: [] }); }
            }
            if (h) return Object.assign(h, { rest: p.runs.slice(lb.n) });
        }
        if ((boldShare(p.runs) >= 0.6 || p.head) && t.length <= 320) {
            const h = tryEnd(t) || tryStart(t);
            if (h && !isDataStart(t)) return Object.assign(h, { rest: [] });
        }
        return null;
    }
    const cleanName = s => s.replace(/^\s*(?:synthesis|preparation)\s+of\s+/i, '').replace(/[*]/g, '').replace(/\s+/g, ' ').trim();
    function gpHeader(p) {
        const lb = leadBold(p.runs), lt = lb.text.replace(/\s+/g, ' ').trim();
        if (/^(general\s+procedure|general\s+method|gp)\b/i.test(lt) && lt.length < 160) return { title: lt.replace(/[.:]\s*$/, ''), rest: p.runs.slice(lb.n) };
        return null;
    }
    function headingOf(p, t) {
        if (p.toc) return null;
        // a whole paragraph that carries a heading style by mistake is still a paragraph
        if (p.head !== null && p.head !== undefined && (t.length > 180 || (t.split(/\s+/).length > 22 && /[.;]\s*$/.test(t)))) return null;
        if (p.head !== null && p.head !== undefined) { const n = /^\s*(?:\d+(?:\.\d+)*|[IVX]+|[A-Z])\.?\s+(?=[A-Za-z])/.exec(t); return { level: n && /^\s*\d/.test(n[0]) ? (/\d\.\d/.test(n[0]) ? 2 : 1) : Math.max(1, p.head), text: n ? t.slice(n[0].length) : t }; }
        if (t.length > 110 || /[.:;,]$/.test(t) || boldShare(p.runs) < 0.85 || isDataStart(t)) return null;
        const num = /^((?:\d+|[IVX]+|[A-Z])(?:\.\d+)*)\.?\s+(\S.*)$/.exec(t);
        if (num) return { level: num[1].includes('.') && !/\.$/.test(num[1]) ? 2 : 1, text: num[2], num: num[1] };
        if (/^[A-Z(]/.test(t) && t.split(/\s+/).length <= 12) return { level: 0, text: t };   // decided by context
        return null;
    }
    const isTocLine = (p, t) => p.toc || p.tocRun || /\.{4,}\s*S?\d+\s*$/.test(t) || /\tS?\d*\s*$/.test(plainOf(p.runs));
    /** Contents pages typed without leaders or a TOC field: three or more lines in a row that end in a page number
     *  ("Scale-up S42"), or a table whose rows end in one. */
    function markTocRuns(paras) {
        const PAGE = /^(?!.*[.;:]\s+S?\d{1,3}\s*$).{3,180}?\s(?:S|p\.?\s?)\d{1,3}\s*$/;
        const isLine = p => !p.tbl && !p.imgs.length && PAGE.test(plainOf(p.runs).replace(/\s+/g, ' ').trim());
        for (let i = 0; i < paras.length;) {
            let j = i; while (j < paras.length && isLine(paras[j])) j++;
            if (j - i >= 3) for (let k = i; k < j; k++) paras[k].tocRun = true;
            i = j > i ? j : i + 1;
        }
        paras.forEach(p => {
            if (!p.tbl || !p.tbl.rows || p.tbl.rows.length < 3) return;
            const ends = p.tbl.rows.filter(r => { const c = r.cells[r.cells.length - 1]; const t = c ? c.paras.map(x => plainOf(x.runs)).join(' ').trim() : ''; return /^(?:S|p\.?\s?)\d{1,3}$/.test(t); }).length;
            if (ends >= Math.max(3, p.tbl.rows.length - 1)) p.tocRun = true;
        });
    }

    // ------------------------------------------------------------------ data fields
    function splitData(text) {
        // positions where data items start: the start, and after ; . or a line break
        const t = text, cuts = [];
        DATA_KEY.lastIndex = 0; let m;
        while ((m = DATA_KEY.exec(t))) { cuts.push(m.index + (m[0].length - m[0].trimStart().length)); if (!m[0].length) DATA_KEY.lastIndex++; }
        if (!cuts.length) return { pre: t, segs: [] };
        const segs = cuts.map((c, i) => t.slice(c, cuts[i + 1] === undefined ? t.length : cuts[i + 1]).replace(/^[\s;.]+|[\s;,]+$/g, ''));
        return { pre: t.slice(0, cuts[0]), segs };
    }
    /** The text inside the bracket that `open` ends with, nested brackets included ("TLC (a(b)c)" -> "a(b)c"). */
    function balancedAfter(s, open) {
        const m = open.exec(s); if (!m) return null;
        let depth = 1, i = m.index + m[0].length; const st = i;
        for (; i < s.length; i++) { if (s[i] === '(') depth++; else if (s[i] === ')' && !--depth) return s.slice(st, i); }
        return null;
    }
    function neutralFromIon(ion, adduct) {
        const C = SIW.chem, f = C.parseFormula(String(ion || '').replace(/[+\-−]+$/, '').replace(/\s/g, ''));
        if (f.error) return '';
        const a = C.ADDUCTS[adduct]; const counts = Object.assign({}, f.counts);
        if (a) Object.entries(a.add).forEach(([el, n]) => { counts[el] = (counts[el] || 0) - n; if (!counts[el]) delete counts[el]; });
        if (Object.values(counts).some(n => n < 0)) return '';
        return C.hill(counts);
    }
    function normAdduct(s) {
        const m = /\[\s*M\s*(?:([+\-−–])\s*([A-Za-z0-9]+))?\s*\]\s*(\d?)\s*([+\-−–])/.exec(s || '');
        if (!m) return '';
        const sign = m[1] ? (m[1] === '+' ? '+' : '-') : '', what = m[2] || '', z = (m[4] === '+' ? '+' : '-');
        const key = `[M${sign}${what}]${m[3] && m[3] !== '1' ? m[3] : ''}${z}`;
        return SIW.chem.ADDUCTS[key] ? key : '';
    }
    const KNOWN_DATA = /(?:the\s+)?(?:characteri[sz]ation|characteristic|spectroscopic|spectral|analytical|NMR)\s+data\s+(?:are|were|was|is)?\s*(?:in\s+(?:good\s+)?agreement\s+with|consistent\s+with|identical\s+(?:to|with)|in\s+accordance\s+with|matched|match(?:es)?|correspond(?:s|ed)?\s+to)[^.]*?(?:reported|literature|previous(?:ly)?|known)[^.]*\./i;
    function applySeg(c, seg, notes) {
        const F = SIW.fmt, d = c.data, s = seg.replace(/\s+/g, ' ').trim();
        const nm = /^(1H|¹H|13C|¹³C|19F|¹⁹F|31P|³¹P|11B|¹¹B|29Si|²⁹Si)\s*(?:\{\s*1H\s*\}\s*)?NMR/i.exec(s);
        if (nm) {
            const key = { '1h': 'h1', '¹h': 'h1', '13c': 'c13', '¹³c': 'c13', '19f': 'f19', '¹⁹f': 'f19', '31p': 'p31', '³¹p': 'p31', '11b': 'b11', '¹¹b': 'b11', '29si': 'si29', '²⁹si': 'si29' }[nm[1].toLowerCase()];
            const r = F.parsePeakList(s, key);
            const dd = d[key];
            if (r.freq) dd.freq = r.freq; if (r.solvent) dd.solvent = r.solvent;
            dd.peaks = r.peaks; dd.raw = r.peaks.length ? '' : (r.body || s); dd.tail = r.tail || '';
            if (dd.tail && KNOWN_DATA.test(dd.tail)) {   // "… 21.0. Spectral data agree with the literature.[7]"
                const kn = KNOWN_DATA.exec(dd.tail); c.known = true;
                const cit = /^[\s.]*(?:\^\{([\d,\s–\-]+)\}|\[([\d,\s–\-]+)\]|([\d,–\-]+))/.exec(dd.tail.slice(kn.index + kn[0].length));
                if (cit) c.knownCite = (c.knownCite || []).concat((cit[1] || cit[2] || cit[3]).trim());
                dd.tail = (dd.tail.slice(0, kn.index) + dd.tail.slice(kn.index + kn[0].length + (cit ? cit[0].length : 0))).replace(/^[\s.]+|\s+$/g, '');
            }
            if (r.unread && r.unread.length) { dd.peaks = []; dd.raw = r.body || s; dd.tail = ''; }   // printed as the author wrote it
            if (r.unread && r.unread.length) notes.push(`${c.id}: ${r.unread.length} part${r.unread.length === 1 ? '' : 's'} of the ${nm[1]} NMR list not read (${r.unread.slice(0, 2).join('; ')})`);
            return 'nmr';
        }
        if (/^(HRMS|HR-?MS)/i.test(s)) {
            const h = d.hrms, src = /\b(ESI|APCI|EI|CI|APPI|MALDI|FAB|DART|FD)\b/i.exec(s);
            if (src) h.source = src[1].toUpperCase();
            const ad = normAdduct(s); if (ad) h.adduct = ad;
            const calc = /calc(?:d|ulated)?\.?\s*(?:for\.?\s*([^\s:=,]+(?:\s*[+\-−]\s*(?=[\s:=,]))?))?[^0-9]{0,40}?(\d+\.\d{2,})/i.exec(s);
            const found = /found\s*[:=]?\s*(\d+\.\d{2,})/i.exec(s);
            // "HRMS (ESI): C10H12O2Na [M+Na]+ 187.0730; found …" (no "calcd for")
            const bare = !calc && /[:)]\s*((?:[A-Z][a-z]?\d*){2,})\s*\[\s*M[^\]]*\]\s*\d?\s*[+\-−–]?\s*[:=]?\s*(\d+\.\d{2,})/.exec(s);
            if (bare) { h.calcd = bare[2]; const neu = neutralFromIon(bare[1], h.adduct); if (neu) { if (!c.formula) c.formula = neu; h.formula = neu; } }
            if (calc) { h.calcd = calc[2]; if (calc[1]) { const ion = calc[1].replace(/[\[\]()]|M[+\-]/g, ''); const neu = neutralFromIon(ion, h.adduct); if (neu) { if (!c.formula) c.formula = neu; h.formula = neu; } } }
            if (found) h.found = found[1];
            h.raw = '';
            if (!h.formula || !h.calcd || !h.found) {   // the line is printed as the author wrote it
                h.raw = s; h.formula = ''; h.calcd = ''; h.found = '';
                notes.push(`${c.id}: the HRMS line could not be read in full (${!h.calcd ? 'no calculated mass' : !h.found ? 'no found mass' : 'the formula does not match the ion'}); it is kept as written`);
            }
            return 'hrms';
        }
        if (/^TLC\b/.test(s)) {
            // "TLC (EtOAc/pentane 1:4): Rf = 0.35, UV"
            const el = balancedAfter(s, /^TLC\s*\(/), rf = /R\s*_?\{?f\}?\s*[=:]?\s*(\d?\.\d+)/.exec(s);
            if (rf) d.tlc.rf = rf[1];
            if (el !== null) {
                // the ratio of the eluent is the last one outside inner brackets ("Et2O:THF(2:1)/pentane, 1:5 v/v" -> 1:5)
                const outer = el.replace(/\([^()]*\)/g, m => ' '.repeat(m.length));
                let r = null; const rr = /(\d+(?:\.\d+)?\s*:\s*\d+(?:\.\d+)?)\s*(?:v\/v)?/g; let mm; while ((mm = rr.exec(outer))) r = mm;
                d.tlc.ratio = r ? r[1].replace(/\s/g, '') : '';
                const rest = r ? el.slice(0, r.index) + el.slice(r.index + r[0].length) : el;
                d.tlc.eluent = rest.replace(/[,;\s]+$/, '').replace(/^\s*(SiO2|silica gel)\s*,?\s*/i, '').trim().replace(/(\([^()]*\))|\s*:\s*/g, (m, br) => br || '/');
            }
            const st = rf && /^\s*[,;]?\s*([^.;]+?)\s*\.?\s*$/.exec(s.slice(rf.index + rf[0].length)); if (st && st[1] && d.tlc.stain !== undefined) d.tlc.stain = st[1].replace(/^\(|\)$/g, '');
            return 'tlc';
        }
        if (/^R\s*_?\{?f\}?/.test(s) || /^Rf\b/.test(s)) {
            const m = /(\d?\.\d+)\s*(?:\(([^)]*)\))?/.exec(s);
            if (m) {
                d.tlc.rf = m[1];
                const st = /^\s*[,;]\s*([A-Za-z][^.;()]*?)\s*\.?\s*$/.exec(s.slice(m.index + m[0].length)); if (st && !d.tlc.stain && /KMnO|UV|anis|vanill|CAM|ninhydrin|PMA|phosphomolyb|iodine|I2|stain|cerium|Hanessian|DNP/i.test(st[1])) d.tlc.stain = st[1];
                if (m[2]) { const r = /(\d+(?:\.\d+)?\s*:\s*\d+(?:\.\d+)?)/.exec(m[2]); d.tlc.ratio = r ? r[1].replace(/\s/g, '') : ''; d.tlc.eluent = m[2].replace(r ? r[0] : '', '').replace(/^\s*(SiO2|silica gel)\s*,?\s*/i, '').replace(/[,=\s]+$/, '').replace(/^\s*[,=]\s*/, '').trim(); }
            }
            return 'tlc';
        }
        if (/^(m\.\s?p\.|M\.p\.|mp\b|Mp\b|Melting point)/i.test(s)) {
            const m = /(-?\d+(?:\.\d+)?)\s*(?:[–—\-]|to)\s*(-?\d+(?:\.\d+)?)/.exec(s) || /(-?\d+(?:\.\d+)?)/.exec(s);
            if (m) { d.mp.lo = m[1]; d.mp.hi = m[2] || ''; }
            const sol = /\(([^)]*)\)/.exec(s); if (sol && !/°|deg/i.test(sol[1])) d.mp.solvent = sol[1];
            c.solid = true;
            return 'mp';
        }
        if (/^(?:FT-?)?IR\b/i.test(s)) {
            const mode = /\(\s*(neat|ATR|KBr|film|thin film|CHCl3|CH2Cl2|nujol)[^)]*\)/i.exec(s);
            if (mode) d.ir.mode = mode[1].replace(/^atr$/i, 'ATR').replace(/^kbr$/i, 'KBr').replace(/^neat$/i, 'Neat');
            const body = s.replace(/^[^:=]*?(?:cm\s*[-−–]\s*1|cm\^\{[-−–]1\}|cm⁻¹)?\s*[:=]?/, ' ').replace(/cm\s*[-−–]\s*1|cm\^\{[-−–]1\}|cm⁻¹/gi, ' ');
            const bands = []; const re = /\b(\d{3,4})(?:\s*\(?\s*(vs|s|m|w|br|vw|sh|vbr|brs|br s)\b\s*\)?)?/g; let m;
            while ((m = re.exec(body))) { const v = Number(m[1]); if (v >= 400 && v <= 4000) bands.push({ v: m[1], i: (m[2] || '').replace(/\s/g, '').toLowerCase() }); }
            d.ir.bands = bands; d.ir.raw = '';
            // every listed item must be a band ("1650 (s0", "2950 4 (m)" or "98 (w)" are typos): otherwise the line is kept as written
            const items = body.replace(/^[^\d]*/, '').replace(/[.\s]+$/, '').split(/\s*[,;]\s*/).filter(x => x.trim());
            const okItem = x => { const b = /^(\d{3,4})\s*(?:\(\s*(vs|s|m|w|br|vw|sh|vbr|brs|br s|vs, br|s, br|m, br|w, br)\s*\))?$/i.exec(x.trim()); return b && +b[1] >= 400 && +b[1] <= 4000; };
            if (items.length && !items.every(okItem)) {
                d.ir.bands = []; d.ir.raw = s;
                notes.push(`${c.id}: IR band${items.filter(x => !okItem(x)).length === 1 ? '' : 's'} not read (${items.filter(x => !okItem(x)).slice(0, 2).join('; ')}); the IR line is kept as written`);
            }
            return 'ir';
        }
        if (/^\[\s*[αa]\s*\]/.test(s)) {
            const m = /\]\s*(?:_?\{?D\}?)?\s*\^?\{?(\d+)?\}?\s*[=:]?\s*([+\-−–]?\s*\d+(?:\.\d+)?)(?:\s*°)?\s*\(\s*c\s*=?\s*([0-9.]+)\s*,?\s*([^)]*)\)/i.exec(s.replace(/D(\d+)/, 'D^{$1}'));
            if (m) { d.rot.temp = m[1] || ''; d.rot.value = m[2].replace(/\s/g, '').replace(/[−–]/, '-'); d.rot.c = m[3]; if (m[4]) d.rot.solvent = m[4].trim(); c.chiral = true; }
            else d.other = (d.other ? d.other + '; ' : '') + s;
            return 'rot';
        }
        if (/^(Anal\.|Elemental analysis)/i.test(s)) {
            const f = /found\s*[:=]?(.*)$/i.exec(s);
            if (f) ['C', 'H', 'N', 'S'].forEach(el => { const m = new RegExp(`\\b${el}\\s*,?\\s*(\\d+\\.\\d+)`).exec(f[1]); if (m) d.ea.found[el] = m[1]; });
            return 'ea';
        }
        if (/enantiomeric ratio/i.test(s)) {
            // "Enantiomeric ratio: 96:4. The enantiomeric ratio was determined by HPLC analysis using Daicel Chiralcel OD-H
            //  column (98:2 n-hexane/i-PrOH, 1.0 mL/min, 20 °C, 254 nm, τminor = 3.9 min, τmajor = 4.2 min)."
            const t = s.replace(/[_^]\{([^}]*)\}/g, '$1').replace(/[*_]/g, '');
            const r = /enantiomeric ratio\s*(?:\(er\))?\s*[:=]?\s*(\d+(?:\.\d+)?\s*[:/]\s*\d+(?:\.\d+)?)/i.exec(t);
            const e = { ratio: r ? r[1].replace(/\s*[:/]\s*/, ':') : '', method: /\bSFC\b/.test(t) ? 'SFC' : 'HPLC', column: '', eluent: '', flow: '', temp: '', lambda: '', tMinor: '', tMajor: '' };
            const col = /\busing\s+(?:an?\s+)?(.+?)\s+column\b/i.exec(t); if (col) e.column = col[1].trim();
            const br = /\(([^()]*)\)\s*\.?\s*$/.exec(t);
            let left = [];
            if (br) br[1].split(/\s*,\s*/).forEach(x => {
                let m;
                if ((m = /^([\d.]+)\s*mL\s*\/\s*min$/i.exec(x))) e.flow = m[1];
                else if ((m = /^([\d.]+)\s*°\s*C$/i.exec(x))) e.temp = m[1];
                else if ((m = /^(?:λ\s*=?\s*)?([\d.]+)\s*nm$/i.exec(x))) e.lambda = m[1];
                else if ((m = /^(?:τ|t)\s*\(?\s*minor\s*\)?\s*=\s*([\d.]+)\s*min$/i.exec(x))) e.tMinor = m[1];
                else if ((m = /^(?:τ|t)\s*\(?\s*major\s*\)?\s*=\s*([\d.]+)\s*min$/i.exec(x))) e.tMajor = m[1];
                else if (!e.eluent && /[A-Za-z]/.test(x) && /[/:]/.test(x)) e.eluent = x.trim();
                else left.push(x);
            });
            if (e.ratio && !left.length) { d.er = e; c.chiral = true; return 'er'; }
            d.other = (d.other ? d.other + '; ' : '') + s;   // not in the expected form: kept as written
            return 'other';
        }
        if (/^(HPLC|SFC|ee)\b/i.test(s) || /%\s*ee\b/.test(s)) {
            const ee = /(\d+(?:\.\d+)?)\s*%\s*ee/.exec(s); if (ee) { c.ee = ee[1]; c.chiral = true; }
            d.other = (d.other ? d.other + '; ' : '') + s;
            return 'hplc';
        }
        if (/^Yield\b/i.test(s)) { applyYield(c, s); return 'yield'; }
        d.other = (d.other ? d.other + '; ' : '') + s;
        return 'other';
    }
    // a bracket that describes a reagent, not the product: "KH (0.12 g, 3.0 mmol, 1.5 equiv, 30% dispersion in oil)"
    const REAGENT_BR = /\bequiv|eq\.|dispers|mineral oil|\bin oil\b|w\/w|wt\s*%|v\/v|\bmol\s*%|\baq\b|aqueous|solution|\bM\)|\d\s*M\b|\bmL\b|μL|\buL\b/i;
    /** The product's own amount bracket in a procedure: the one in the sentence that names the product ("… to afford 5c as a white solid (52 mg, 0.20 mmol, 40%)"). */
    function productBracket(c, t) {
        const id = String(c.id || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const amt = /\(([^()]*?(?:\d+(?:\.\d+)?\s*%|\d\s*(?:mg|g|mmol)\b)[^()]*)\)/g;
        if (id) {
            const near = new RegExp(`(?:^|[^\\w])\\*{0,2}${id}\\*{0,2}(?![\\w'′])`, 'g'); let m, best = null;
            while ((m = near.exec(t))) {
                const after = t.slice(m.index + m[0].length, m.index + m[0].length + 160);
                amt.lastIndex = 0; const g = amt.exec(after);
                // the bracket must follow within the same sentence, before another compound is named
                if (g && !/[.;]\s+[A-Z]/.test(after.slice(0, g.index)) && !REAGENT_BR.test(g[1]) && /%/.test(g[1])) best = g[1];
            }
            if (best) return best;
        }
        // otherwise: the last bracket with a yield that is not a reagent's
        let last = null, g; amt.lastIndex = 0;
        while ((g = amt.exec(t))) if (/%/.test(g[1]) && !REAGENT_BR.test(g[1])) last = g[1];
        return last;
    }
    function applyYield(c, text, inProcedure) {
        const t = text.replace(/\s+/g, ' ');
        const ap = APPEAR.exec(t); if (ap && !c.appearance) { c.appearance = ap[1].toLowerCase(); if (/solid|crystal|powder|needles/i.test(ap[1])) c.solid = true; }
        const pb = inProcedure ? productBracket(c, t) : null;
        const grp = inProcedure ? (pb ? [null, pb] : null) : (/\(([^()]*?\d+(?:\.\d+)?\s*%[^()]*)\)/.exec(t) || /\b(yield[^;]*?\d+(?:\.\d+)?\s*%(?:[^;.]|\.\d)*)/i.exec(t));
        if (!grp) return false;
        const g = grp[1];
        const mass = /(\d+(?:\.\d+)?)\s*(mg|g)\b/.exec(g), mm = /(\d+(?:\.\d+)?)\s*mmol/.exec(g), pct = /(\d+(?:\.\d+)?)\s*%(?!\s*ee)/.exec(g);
        if (mass && !c.yield.mass) { c.yield.mass = mass[1]; c.yield.massUnit = mass[2]; }
        if (mm && !c.yield.mmol) c.yield.mmol = mm[1];
        if (pct && !c.yield.pct) c.yield.pct = pct[1];
        const note = /(over\s+\w+\s+steps|\d+\s+steps|overall|brsm|based on recovered[^,)]*)/i.exec(g); if (note) c.yield.note = note[1];
        const dr = /(\d+(?:\.\d+)?\s*:\s*\d+(?:\.\d+)?)\s*(?:dr|d\.r\.)/i.exec(g) || /(?:dr|d\.r\.)\s*[=:]?\s*(\d+(?:\.\d+)?\s*:\s*\d+(?:\.\d+)?)/i.exec(g); if (dr && !c.dr) c.dr = dr[1].replace(/\s/g, '');
        const ee = /(\d+(?:\.\d+)?)\s*%\s*ee/.exec(g); if (ee && !c.ee) { c.ee = ee[1]; c.chiral = true; }
        return true;
    }
    /** Replace "3a as a white solid (31.4 mg, 80%)" in the procedure by {{product}}, which is printed from the fields. */
    function productClause(c, rich) {
        const id = c.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(?:the\\s+(?:title\\s+)?(?:compound|product)\\s+)?(?:\\*\\*)?\\(?${id}\\)?(?:\\*\\*)?\\s+(?:\\(\\s*[^()]*%[^()]*\\)\\s+as\\s+an?\\s+[^.;()]*?(?:solid|oil|liquid|foam|powder|crystals|needles|gum|wax|syrup)|as\\s+an?\\s+[^.;()]*?(?:solid|oil|liquid|foam|powder|crystals|needles|gum|wax|syrup)\\s*\\(\\s*[^()]*%[^()]*\\))`, 'i');
        const m = re.exec(rich);
        if (!m) return rich;
        const at = m[0].search(new RegExp(`(?:\\*\\*)?\\(?${id}`));
        const clause = m[0].slice(Math.max(0, at)).replace(/[*_]/g, '').replace(/^\(|\)(?=\s)/, '');
        const F = SIW.fmt, printed = F && F.plainText ? F.plainText(F.productRuns(c)) : '';
        const norm = x => String(x).replace(/\s+/g, ' ').replace(/[–—−]/g, '-').replace(/\s*([(),])\s*/g, '$1').trim().toLowerCase();
        if (!printed || norm(clause) !== norm(printed)) return rich;   // printed as the author wrote it
        return rich.slice(0, m.index + Math.max(0, at)) + '{{product}}' + rich.slice(m.index + m[0].length);
    }

    // ------------------------------------------------------------------ the whole document
    const SPECTRA_HEAD = /(nmr|hplc|sfc|ir)\s+spectr|copies\s+of|spectra\s+of|spectral\s+data|^spectra$|chromatograms|\b(hplc|sfc)\s+(traces?|chromatogra\w*)\b/i;
    const HPLC_HEAD = /\b(hplc|sfc|chromatogra\w*)\b/i;
    const REF_HEAD = /^(references|references and notes|notes and references|bibliography|literature)\b/i;
    // an unnumbered bold heading that starts the body rather than the title page
    const FRONT_END = /^(experimental(\s+(section|part|details|procedures?))?|general(\s+(information|methods?|remarks|considerations|experimental|procedures?))?|materials(\s+and\s+methods)?|methods|instrumentation|synthesis\b|preparation\b|characteri[sz]ation|(table\s+of\s+)?contents|references|copies\s+of|nmr\s+spectra|computational|x-ray|crystallograph)/i;
    const isEmptyP = p => !p.tbl && !plainOf(p.runs).trim() && !p.imgs.length;

    function interpret(docx) {
        const M = SIW.model, P = M.newProject(), report = [], images = [];
        P.sections = []; P.compounds = []; P.references = [];
        const paras = docx.paras.filter(p => !isEmptyP(p));
        markTocRuns(paras);
        // ---- title page: everything before the first heading / compound / general procedure
        let i = 0;
        const front = [];
        while (i < paras.length) {
            const p = paras[i], t = plainOf(p.runs).replace(/\s+/g, ' ').trim();
            if (p.tocRun) { i++; continue; }
            if (p.tbl || (p.head !== null && p.head !== undefined && p.head > 0)) break;
            if (labelHeader(p) || gpHeader(p) || isDataStart(t)) break;
            const h = headingOf(p, t); if (h && (h.num || (h.level === 0 && FRONT_END.test(h.text)))) break;
            if (/^(table of )?contents$/i.test(t)) { i++; continue; }
            if (isTocLine(p, t)) { i++; continue; }
            if (front.length >= 8 || t.length > 400) break;
            if (t && !p.imgs.length) front.push(t);
            i++;
        }
        const fr = front.filter(t => !/^(electronic\s+)?(supporting|supplementary)\s+(information|material|data)(\s+for)?:?$/i.test(t) && !/^(for|SI)$/i.test(t));
        if (fr.length) {
            const email = fr.find(t => /@/.test(t));
            if (email) P.meta.email = (/[\w.+-]+@[\w-]+(\.[\w-]+)+/.exec(email) || [''])[0];
            const rest = fr.filter(t => t !== email);
            P.meta.title = rest[0] || '';
            if (rest[1]) P.meta.authors = rest[1].replace(/\s*\*\s*/g, '*').replace(/\*(?=\S)/g, '* ').trim();
            if (rest.length > 2) P.meta.affiliation = rest.slice(2).join('; ');
        }
        if (P.meta.title) report.push(`Title page: "${P.meta.title.slice(0, 70)}${P.meta.title.length > 70 ? '…' : ''}"`);

        // ---- body
        let sec = null, cur = null, inRefs = false, inSpectra = false, lastCaptionFor = null, lastCaptionRich = '', lastHint = null, capAt = -9, capUsed = true;
        /** The compound a spectrum caption belongs to, from the document's own links: its "View Procedure" link, or the bookmark a compound's "View Spectra" link points at. */
        const spectrumHint = ps => {
            for (const x of ps) {
                if (!navLook.back && (x.nav || []).length) navLook.back = x.nav[0];
                for (const n of x.nav || []) if (markCid[n.to]) return markCid[n.to];
                for (const m of x.marks || []) if (navTo[m]) return navTo[m];
            }
            return null;
        };
        const secOf = (title, kind) => { const s = { id: M.uid('s'), title, kind: kind || '', blocks: [] }; P.sections.push(s); return s; };
        const ensureSec = () => sec || (sec = secOf('Characterization Data', ''));
        const pendingImgs = [];
        const refNums = {};
        let nParas = 0, nGp = 0, nFig = 0, nTab = 0, nBadPic = 0;
        const figFiles = [], figOf = {};
        // an embedded object's data and its Word preview, as blobs
        const ext = path => ((/\.(\w+)$/.exec(path || '') || ['', 'png'])[1]).toLowerCase();
        const media = path => docx.media && docx.media[path] ? new Blob([docx.media[path]], { type: 'application/octet-stream' }) : null;
        const oleOf = im => {
            const od = im && im.oleData; if (!od || !od.bytes) return null;
            return { prog: od.prog, ext: ext(im.path), data: new Blob([od.bytes], { type: 'application/octet-stream' }), preview: media(im.path) };
        };
        /**
         * The objects behind a picture, for the Word export: the picture's own object (ChemDraw, MestReNova) and the ChemDraw
         * structures that floated on it, with their place (points, from the picture's top left). A picture under floating
         * structures that is not an object itself (noBase) keeps its own file as the preview. null: nothing to embed.
         */
        const objOf = im => {
            if (im.parts) {
                const floats = im.parts.floats.map(f => Object.assign(oleOf(f.im) || {}, { dx: f.dx, dy: f.dy, w: f.w, h: f.h }));
                if (!floats.every(f => f.data && f.preview)) return null;
                const b = oleOf(im.parts.base) || { noBase: true, ext: ext(im.parts.base.path), preview: media(im.parts.base.path) };
                if (b.noBase && !(b.preview && /^(png|jpe?g|gif|bmp)$/.test(b.ext))) return null;
                return Object.assign(b, { bw: im.parts.base.w, bh: im.parts.base.h, floats });
            }
            const b = oleOf(im);
            return b ? Object.assign(b, { bw: im.w, bh: im.h, floats: [] }) : null;
        };
        const oleMeta = o => ({ prog: o.prog, ext: o.ext, noBase: o.noBase || undefined, bw: o.bw, bh: o.bh, floats: o.floats.map(f => ({ prog: f.prog, ext: f.ext, dx: f.dx, dy: f.dy, w: f.w, h: f.h })) });
        const pics = docx.pics || {};
        /** { id, w, h } (points, the size it had in Word) of a picture in the document; null if it cannot be shown. */
        const figRef = im => {
            const pc = pics[im.path];
            if (!pc || !pc.blob) { nBadPic++; return null; }
            const od = objOf(im), key = im.path + '|' + ((im.oleData && im.oleData.path) || '');
            if (!figOf[key]) {
                figOf[key] = M.uid('fg');
                // the embedded objects (and their Word previews), so the Word export can embed them again
                figFiles.push({ id: figOf[key], blob: pc.blob, ole: od });
            }
            let w = im.w, h = im.h;
            if (!(w > 0 && h > 0)) { if (pc.pt) [w, h] = pc.pt; else if (pc.px && pc.px[0]) [w, h] = [pc.px[0] * 0.75, pc.px[1] * 0.75]; else [w, h] = [200, 150]; }
            const ref = { id: figOf[key], w: Math.round(w * 100) / 100, h: Math.round(h * 100) / 100 };
            if (od) ref.ole = oleMeta(od);
            return ref;
        };
        const COORD = /^([A-Z][a-z]?|\d{1,3})\s+-?\d+\.\d{3,}\s+-?\d+\.\d{3,}\s+-?\d+\.\d{3,}$/;
        const CAPTION = /^(?:Figure|Fig\.|Scheme|Chart|Table)\s*S?\d+[a-z]?\s*[:.]/i;
        // navigation links of the document ("View Spectra" -> spectrum caption, "View Procedure" -> compound entry)
        const markCid = {}, navTo = {}, navLook = { spectra: null, back: null };
        const noteMarks = (p, cid) => { (p.marks || []).forEach(m => { if (cid) markCid[m] = cid; }); };
        const noteNav = (p, cid) => (p.nav || []).forEach(n => { if (cid) navTo[n.to] = cid; if (!navLook.spectra) navLook.spectra = n; });
        /** A table from Word: a table block, or figure rows when it only lays out pictures. */
        function tableBlock(p) {
            const T = p.tbl, rows = T.rows;
            const textOf = c => c.paras.map(x => plainOf(x.runs).trim()).filter(Boolean).join(' ');
            const anyText = rows.some(r => r.cells.some(c => textOf(c)));
            if (!anyText) {   // a grid of pictures (photos of the set-up, schemes side by side)
                rows.forEach(r => { const L = [].concat(...r.cells.map(c => [].concat(...c.paras.map(x => x.imgs)))).map(figRef).filter(Boolean); if (L.length) { ensureSec().blocks.push({ id: M.uid('b'), type: 'fig', imgs: L, cap: '', scale: 1 }); nFig++; } });
                return;
            }
            const tot = (T.cols || []).reduce((a, x) => a + x, 0);
            const b = { id: M.uid('b'), type: 'table', cap: '', cols: tot ? T.cols.map(x => x / tot) : null, rows: [] };
            rows.forEach((r, ri) => {
                const cells = r.cells.map(c => {
                    const rich = c.paras.map(x => richOf(x.runs)).filter(x => x.trim()).join(' ');
                    const col = (c.paras.map(x => x.runs.find(rr => rr.t.trim() && rr.color)).find(Boolean) || {}).color;
                    const jc = (c.paras.find(x => x.jc) || {}).jc || '';
                    const L = [].concat(...c.paras.map(x => x.imgs)).map(figRef).filter(Boolean);
                    const cell = { t: rich };
                    if ((c.span || 1) > 1) cell.span = c.span;
                    if (c.vm) cell.vm = true;
                    if (c.fill) cell.fill = c.fill;
                    if (col) cell.color = '#' + col.toLowerCase();
                    cell.align = /^(center|both|distribute)$/.test(jc) ? 'center' : /^(right|end)$/.test(jc) ? 'right' : 'left';
                    if (L.length) cell.imgs = L;
                    return cell;
                });
                const allBold = r.cells.every(c => !textOf(c) || c.paras.every(x => !plainOf(x.runs).trim() || boldShare(x.runs) > 0.8));
                const h = r.h || (ri === 0 && allBold && rows.length > 1);
                if (h) cells.forEach(c => { c.t = c.t.replace(/^\*\*([^*]+)\*\*((?:\^\{[^}]*\})*)$/, '$1$2'); });   // a header row prints bold anyway
                b.rows.push({ h, cells });
            });
            const bl = ensureSec().blocks, prev = bl[bl.length - 1];
            if (prev && prev.type === 'p' && /^\**\s*Table\s*S?\d+/i.test(prev.text)) { b.cap = prev.text; bl.pop(); nParas--; }
            else { const nx = paras[i + 1]; if (nx && !nx.tbl && /^Table\s*S?\d+/i.test(plainOf(nx.runs).trim())) { b.cap = richOf(nx.runs); i++; } }
            bl.push(b); nTab++;
        }
        for (; i < paras.length; i++) {
            const p = paras[i], t = plainOf(p.runs).replace(/[ \t]+/g, ' ').trim();
            if (isTocLine(p, t) || /^(table of )?contents$/i.test(t)) continue;
            if (p.tbl && p.tocRun) continue;
            if (p.tbl) {
                if (inSpectra) {   // pictures with their captions laid out in a table
                    p.tbl.rows.forEach((r, ri) => {
                        const ps = [].concat(...r.cells.map(c => c.paras)), txt = ps.map(x => plainOf(x.runs).trim()).filter(Boolean).join(' ');
                        const nxt = p.tbl.rows[ri + 1] ? [].concat(...p.tbl.rows[ri + 1].cells.map(c => c.paras)) : [];
                        const hint = spectrumHint(ps.concat(txt ? [] : nxt));
                        ps.forEach(x => x.imgs.forEach(im => pendingImgs.push({ im, at: i, inSpectra: true, caption: txt || nxt.map(y => plainOf(y.runs).trim()).filter(Boolean).join(' '), capRich: (txt ? ps : nxt).map(y => richOf(y.runs)).filter(Boolean).join(' '), hint })));
                    });
                } else { cur = null; tableBlock(p); }
                continue;
            }
            // pictures: spectra in the spectra section, otherwise figures (a compound's structure / scheme when inside its entry)
            if (p.imgs.length) {
                if (inSpectra) p.imgs.forEach(im => {
                    const x = { im, before: lastCaptionFor, beforeRich: lastCaptionRich, hintBefore: lastHint, at: i, inSpectra };
                    if (lastCaptionFor && !capUsed && i - capAt <= 2) { x.caption = lastCaptionFor; x.capRich = lastCaptionRich; x.hint = lastHint; capUsed = true; }
                    pendingImgs.push(x);
                });
                else {
                    const L = p.imgs.map(figRef).filter(Boolean);
                    const nx = paras[i + 1], nxt = nx && !nx.tbl ? plainOf(nx.runs).trim() : '';
                    const cap = CAPTION.test(nxt) ? richOf(nx.runs) : '';
                    if (L.length) {
                        if (cur && !cap) { cur.figs = cur.figs || [{ imgs: [] }]; cur.figs[0].imgs.push(...L); }
                        else { ensureSec().blocks.push({ id: M.uid('b'), type: 'fig', imgs: L, cap, scale: 1 }); nFig++; if (cap) i++; cur = cap ? null : cur; }
                    }
                }
                if (!t) continue;
            }
            // a short centred line inside a section (such as "TS-1" or "Int-2" under a DFT structure): a centred label, not a heading
            if (sec && !inRefs && !inSpectra && p.jc === 'center' && (p.head === null || p.head === undefined) && !p.table && t.length <= 60 && t.split(/\s+/).length <= 8
                && !/[.:;,]$/.test(t) && !/^(?:\d+(?:\.\d+)*|[IVX]+)\.?\s/.test(t) && !CAPTION.test(t) && !COORD.test(t)) {
                ensureSec().blocks.push({ id: M.uid('b'), type: 'p', text: richOf(p.runs), align: 'center' }); nParas++; cur = null;
                continue;
            }
            // "Characterization data of 3q’." inside an entry with two products: the second one gets its own entry
            const cdm = !inRefs && !inSpectra && /^(?:characteri[sz]ation\s+data|analytical\s+data|data)\s+(?:of|for)\s+(?:compound\s+|product\s+)?\(?(\d{1,3}[a-z]{0,3}['’′]*)\)?\s*[.:]?\s*(.*)$/i.exec(t);
            if (cdm) {
                const lab = cdm[1];
                if (cur && lab === cur.id) { noteMarks(p, cur.id); noteNav(p, cur.id); continue; }
                const c = M.newCompound(lab, '');
                if (P.compounds.some(x => x.id === c.id)) c.id += '-2';
                c.head = `Characterization data of **${lab}**` + (cdm[2] ? ' ' + cdm[2].replace(/\*/g, '\\*') : '.');
                P.compounds.push(c); ensureSec().blocks.push({ id: M.uid('b'), type: 'compound', cid: c.id });
                cur = c; noteMarks(p, c.id); noteNav(p, c.id);
                continue;
            }
            const h = !p.table ? headingOf(p, t) : null;
            const lh = labelHeader(p), gp = !lh ? gpHeader(p) : null;
            const specCap = inSpectra && h && /\b(NMR|spectr\w*|HPLC|SFC|IR|chromatogram)\b/i.test(t) && /\b(of|for)\s+(the\s+)?(compound|product)\b|\d\s*MHz|\b(compound|product)\s+\(?\**\d/i.test(t);
            if (h && !lh && !gp && !specCap && !(inRefs && h.level === 0)) {
                let level = h.level;
                if (level === 0) level = (sec && P.sections.length && !REF_HEAD.test(h.text) && !SPECTRA_HEAD.test(h.text)) ? 2 : 1;
                if (level === 1 || REF_HEAD.test(h.text) || SPECTRA_HEAD.test(h.text)) {
                    const kind = REF_HEAD.test(h.text) ? 'refs' : SPECTRA_HEAD.test(h.text) ? (HPLC_HEAD.test(h.text) && !/\bnmr\b/i.test(h.text) ? 'hplc' : 'spectra') : '';
                    sec = secOf(h.text.replace(/^\d+(\.\d+)*\.?\s+/, ''), kind);
                    inRefs = kind === 'refs'; inSpectra = kind === 'spectra' || kind === 'hplc'; cur = null;
                } else { ensureSec().blocks.push({ id: M.uid('b'), type: 'h2', text: h.text }); cur = null; }
                continue;
            }
            if (inRefs) {
                const m = /^\s*(?:\[(\d+)\]|\((\d+)\)|(\d+)[.)]?)\s+(.*)$/.exec(t);
                const num = m ? Number(m[1] || m[2] || m[3]) : P.references.length + 1, text = m ? m[4] : t;
                const doi = /\b(10\.\d{4,9}\/[^\s,;]+[^\s,;.])/.exec(text);
                const id = 'r' + (P.references.length + 1);
                P.references.push({ id, text: text.replace(/\s*(?:DOI|doi)\s*:?\s*10\.\S+\s*$/, '').trim(), doi: doi ? doi[1] : '' });
                refNums[num] = id;
                continue;
            }
            if (inSpectra) {
                const hint = spectrumHint([p]);
                lastCaptionFor = t; lastCaptionRich = richOf(p.runs); lastHint = hint; capAt = i; capUsed = false;
                const pend = pendingImgs.filter(x => !x.caption && x.at < i && x.at >= i - 3); pend.forEach(x => { x.caption = t; x.capRich = lastCaptionRich; x.hint = x.hint || hint; capUsed = true; });
                continue;
            }
            if (lh) {
                const c = M.newCompound(lh.id, cleanName(lh.name));
                if (P.compounds.some(x => x.id === c.id)) { report.push(`Compound ${c.id} appears twice: the second entry was added as ${c.id}-2.`); c.id += '-2'; }
                P.compounds.push(c); ensureSec().blocks.push({ id: M.uid('b'), type: 'compound', cid: c.id });
                cur = c; noteMarks(p, c.id); noteNav(p, c.id);
                if (lh.rest.length) body(c, lh.rest);
                continue;
            }
            if (gp) {
                const restText = richOf(gp.rest).replace(/^[.:\s]+/, '');
                let text = restText;
                if (!text && paras[i + 1] && !labelHeader(paras[i + 1]) && !headingOf(paras[i + 1], plainOf(paras[i + 1].runs).trim())) { text = richOf(paras[i + 1].runs); i++; }
                ensureSec().blocks.push({ id: M.uid('b'), type: 'gp', title: gp.title, text });
                nGp++; cur = null;
                continue;
            }
            // Cartesian coordinates, one atom per paragraph: one compact block
            if (COORD.test(t)) {
                const bl = ensureSec().blocks, last = bl[bl.length - 1], line = t.replace(/\s+/g, ' ');
                if (last && last.type === 'coords' && last.at === i - 1) { last.text += '\n' + line; last.at = i; } else bl.push({ id: M.uid('b'), type: 'coords', text: line, at: i });
                cur = null; continue;
            }
            if (cur) { noteMarks(p, cur.id); noteNav(p, cur.id); body(cur, p.runs); continue; }
            // plain paragraph
            if (t) { ensureSec().blocks.push({ id: M.uid('b'), type: 'p', text: richOf(p.runs) }); nParas++; }
        }
        function body(c, runs) {
            const rich = richOf(runs), plain = plainOf(runs).replace(/[ \t]+/g, ' ').trim();
            if (!plain) return;
            const KNOWN = /(in (good )?agreement with|consistent with|identical (to|with)|in accordance with|matched|match(es)?|correspond(s|ed)? to|were identical)\b[^.]*\b(reported|literature|previous(ly)?|known|authentic)/i;
            const sd = splitData(plain);
            const pre = sd.pre.trim();
            if (pre) {
                // the procedure (keep the markup), the appearance and the yield; "data agree with the literature" sets Known
                let richPre = sd.segs.length ? rich.slice(0, Math.max(0, richCut(runs, sd.pre.length))) : rich;
                const sentences = richPre.split(/(?<=[.!?](?:\^\{[^}]*\})?)\s+(?=[A-Z(*])/);
                const keep = sentences.filter(x => {
                    if (!KNOWN.test(x.replace(/[*^{}_]/g, ''))) return true;
                    c.known = true;
                    const cit = /\^\{([\d,\s–\-]+)\}/.exec(x); if (cit) c.knownCite = (c.knownCite || []).concat(cit[1]);
                    return false;
                });
                applyYield(c, pre, true);
                // "Colorless oil (20.5 mg, 84%)." on its own: printed from the fields
                const onlyYield = x => { const y = x.replace(/[*_^{}]/g, '').trim(); const a = APPEAR.exec(y); return a && a.index <= 3 && /^\s*(?:an?\s+)?[\w -]+\s*\([^()]*%[^()]*\)\s*\.?\s*$/i.test(y) && c.yield.pct; };
                const hasProduct = keep.some(x => /\{\{product\}\}/.test(x)) || /\{\{product\}\}/.test(c.procedure || '');
                richPre = keep.filter(x => !(hasProduct && onlyYield(x))).join(' ').trim();
                if (richPre) c.procedure = (c.procedure ? c.procedure + '\n\n' : '') + richPre;
            }
            sd.segs.forEach(seg => applySeg(c, seg, report));
        }
        // the markup position matching a plain-text length (to cut the rich text where the data starts)
        function richCut(runs, plainLen) {
            let n = 0, k = 0; const part = [];
            for (const r of runs) { if (n >= plainLen) break; const take = r.t.slice(0, plainLen - n); part.push(Object.assign({}, r, { t: take })); n += take.length; k++; }
            return richOf(part).length;
        }

        // ---- after the walk: product clauses, compound links, citations
        const ids = new Set(P.compounds.map(c => c.id));
        const linkIds = s => String(s || '').replace(/\*\*\(?(\d{1,3}[a-z]{0,3}'?)\)?\*\*/g, (m, id) => ids.has(id) ? (m.includes('(') ? `({{compound:${id}}})` : `{{compound:${id}}}`) : m);
        const cite = s => !P.references.length ? s : String(s || '').replace(/\^\{([\d,\s–\-]+)\}(?!\**[A-Z])/g, (m, nums) => {
            const list = [];
            nums.split(',').forEach(x => { const r = /^\s*(\d+)\s*[–\-]\s*(\d+)\s*$/.exec(x); if (r) { for (let k = +r[1]; k <= +r[2]; k++) list.push(k); } else if (x.trim()) list.push(Number(x)); });
            return list.length && list.every(n => refNums[n]) ? `{{ref:${list.map(n => refNums[n]).join(',')}}}` : m;
        });
        P.compounds.forEach(c => {
            if (c.procedure) c.procedure = cite(linkIds(productClause(c, c.procedure)));
            if (c.known && c.knownCite) { const t = cite(c.knownCite.map(x => `^{${x}}`).join('')); const ids2 = []; t.replace(/\{\{ref:([^}]+)\}\}/g, (m, a) => { ids2.push(...a.split(',')); return m; }); if (ids2.length) c.refs = ids2; }
            delete c.knownCite;
            // calcd written with or without the electron mass
            const h = c.data.hrms;
            if (c.formula && h.calcd && SIW.chem.ADDUCTS[h.adduct]) {
                const a = SIW.chem.hrms(c.formula, h.adduct, { electron: false }), b = SIW.chem.hrms(c.formula, h.adduct, { electron: true });
                if (a.ok && b.ok && Math.abs(b.mz - Number(h.calcd)) < Math.abs(a.mz - Number(h.calcd))) h.electron = true;
            }
            if (c.formula && !c.data.hrms.formula) c.data.hrms.formula = c.formula;
            if (!c.formula && c.data.hrms.formula) c.formula = c.data.hrms.formula;
        });
        P.sections.forEach(s => s.blocks.forEach(b => { if (b.text) b.text = cite(linkIds(b.text)); }));

        // ---- spectra pictures: the compound from the document's own links first, then from the caption
        let skipped = 0;
        const seenPic = new Set();
        pendingImgs.forEach(x => {
            if (!x.caption) {
                const k = paras.slice(x.at, x.at + 3).find(p => !p.tbl && plainOf(p.runs).trim());
                if (k) { x.caption = plainOf(k.runs).trim(); x.capRich = richOf(k.runs); x.hint = x.hint || spectrumHint([k]); }
                else { x.caption = x.before || ''; x.capRich = x.beforeRich || ''; x.hint = x.hint || x.hintBefore; }
            }
            if (seenPic.has(x.im.path + '|' + x.at)) return; seenPic.add(x.im.path + '|' + x.at);
            const cap = x.caption || '';
            const pc = pics[x.im.path];
            if (!pc || !pc.blob) { skipped++; return; }
            const idm = new RegExp(`(?:compound|of|for)\\s+\\(?(${LABEL})\\)?`, 'i').exec(cap) || new RegExp(`(?:^|[\\s(])(${LABEL})(?=[\\s).,]|$)`).exec(cap.replace(/\b\d+\s*MHz|\b(1H|13C|19F|31P|11B|29Si)\b|\bS\d+\b|Figure\s+S?\d+/gi, ' '));
            const cid = x.hint && ids.has(x.hint) ? x.hint : idm && ids.has(idm[1]) ? idm[1] : '';
            const ty = SIW.spectra.match(cap.replace(/[¹]H/g, '1H').replace(/¹³C/g, '13C').replace(/¹⁹F/g, '19F').replace(/³¹P/g, '31P'), [...ids]).type;
            const ext = pc.blob.type === 'image/jpeg' ? 'jpg' : (pc.blob.type.split('/')[1] || 'png');
            const [w, h] = pc.px && pc.px[0] ? pc.px : [0, 0];
            images.push({ ole: objOf(x.im), name: cid && ty ? `${cid}_${{ h1: '1H', c13: '13C', f19: '19F', p31: '31P', b11: '11B', si29: '29Si', hplc: 'HPLC', hplcrac: 'rac_HPLC', dept: 'DEPT', cosy: 'COSY', hsqc: 'HSQC', hmbc: 'HMBC', noesy: 'NOESY', ir: 'IR' }[ty] || ty}.${ext}` : `${cap.slice(0, 60).replace(/[\\/:*?"<>|]/g, ' ') || 'picture'}.${ext}`,
                blob: pc.blob, cid, type: ty, caption: cap, capRich: (x.capRich || '').trim(), w, h, byLink: !!(x.hint && cid === x.hint) });
        });

        // ---- the look of the document's links: "View Spectra" (one) or "View ¹H NMR" (per type), its colour, the back link's label
        if (navLook.spectra) {
            const lt = navLook.spectra.text.trim();
            // the old links themselves are not kept: each entry gets one link per spectrum (View ¹H, View ¹³C, View HPLC …)
            if (lt) P.settings.linkMode = 'type';
            if (navLook.spectra.shd) P.settings.linkColor = '#' + navLook.spectra.shd.toLowerCase();
            P.settings.linkLook = navLook.spectra.shd ? 'button' : 'text';
        }
        if (navLook.back && navLook.back.text.trim()) {
            P.settings.backLink = true; P.settings.backLabel = navLook.back.text.trim();
            if (navLook.back.shd && navLook.spectra && navLook.back.shd.toLowerCase() !== (navLook.spectra.shd || '').toLowerCase()) P.settings.backColor = '#' + navLook.back.shd.toLowerCase();
        }

        P.sections.forEach(s => s.blocks.forEach(b => { delete b.at; }));
        // ---- sections the SI Writer always has
        if (!P.sections.length) P.sections.push({ id: M.uid('s'), title: 'Characterization Data', kind: '', blocks: [] });
        if (!P.sections.some(s => s.kind === 'refs')) { const at = P.sections.findIndex(s => s.kind === 'spectra'); P.sections.splice(at < 0 ? P.sections.length : at, 0, { id: M.uid('s'), title: 'References', kind: 'refs', blocks: [] }); }
        if (!P.sections.some(s => s.kind === 'spectra')) P.sections.push({ id: M.uid('s'), title: 'NMR Spectra', kind: 'spectra', blocks: [] });
        // HPLC, IR and other spectra each get their own section after the NMR spectra, only for the kinds the document has
        // (an HPLC section keeps the document's own heading, if it had one)
        P.settings.hplcSection = true;
        const hplcAt = P.sections.findIndex(s => s.kind === 'hplc');
        if (hplcAt >= 0 || images.some(x => M.isHPLC(x.type))) {
            const hs = hplcAt >= 0 ? P.sections.splice(hplcAt, 1)[0] : null;
            P.sections.filter(s => s.kind === 'hplc').forEach(s => P.sections.splice(P.sections.indexOf(s), 1));
            const sp = P.sections.findIndex(s => s.kind === 'spectra');
            P.sections.splice(sp + 1, 0, hs || { id: M.uid('s'), title: 'HPLC Traces', kind: 'hplc', blocks: [] });
        }

        // ---- report
        const withData = P.compounds.filter(c => c.data.h1.peaks.length || c.data.c13.peaks.length).length;
        report.unshift(`${P.compounds.length} compound${P.compounds.length === 1 ? '' : 's'} (${withData} with NMR data read into the tables), ${nGp} general procedure${nGp === 1 ? '' : 's'}, ${nParas} paragraph${nParas === 1 ? '' : 's'}, ${P.references.length} reference${P.references.length === 1 ? '' : 's'}, ${P.sections.filter(s => !s.kind).length} sections.`);
        if (images.length) { const lk = images.filter(x => x.byLink).length; report.push(`${images.length} spectrum picture${images.length === 1 ? '' : 's'}: ${images.filter(x => x.cid && x.type).length} matched to compound and type${lk ? ` (${lk} through the document's own View Spectra / View Procedure links)` : ' by their captions'}; their captions are kept as written.`); }
        if (nFig || nTab) report.push(`${nTab ? `${nTab} table${nTab === 1 ? '' : 's'} kept as table${nTab === 1 ? '' : 's'}` : ''}${nFig && nTab ? ', ' : ''}${nFig ? `${nFig} figure${nFig === 1 ? '' : 's'} (schemes, ChemDraw drawings, photos)` : ''}${P.compounds.some(c => c.figs && c.figs.length) ? `; structures inside ${P.compounds.filter(c => c.figs && c.figs.length).length} compound entr${P.compounds.filter(c => c.figs && c.figs.length).length === 1 ? 'y' : 'ies'}` : ''}. ChemDraw objects come in as pictures: edit the drawing in ChemDraw and paste it again.`);
        if (skipped || nBadPic) report.push(`${skipped + nBadPic} picture${skipped + nBadPic === 1 ? '' : 's'} could not be shown (a format the browser cannot draw, e.g. TIFF): paste ${skipped + nBadPic === 1 ? 'it' : 'them'} again as PNG.`);
        const other = P.compounds.filter(c => c.data.other).map(c => c.id);
        if (other.length) report.push(`Text kept under "Other data" (not a recognised field) for ${other.slice(0, 8).join(', ')}${other.length > 8 ? ' …' : ''}.`);
        const noFormula = P.compounds.filter(c => !c.formula).map(c => c.id);
        const noProc = P.compounds.filter(c => !String(c.procedure || '').trim() && (c.yield.pct || c.yield.mass || c.appearance)).map(c => c.id);
        if (noProc.length) report.push(`No procedure text for ${noProc.slice(0, 8).join(', ')}${noProc.length > 8 ? ' …' : ''}: the yield and appearance were read and print once the procedure is written (reaction table › Write the procedure, or type it with the Product clause).`);
        if (noFormula.length) report.push(`No molecular formula found for ${noFormula.slice(0, 8).join(', ')}${noFormula.length > 8 ? ' …' : ''} (it is taken from the HRMS "calcd for" formula).`);
        return { project: P, images, figures: figFiles, report };
    }

    async function importDocx(buf) { return interpret(await readDocx(buf)); }

    SIW.importer = { unzip, readDocx, interpret, importDocx, richOf, plainOf, splitData, applySeg, labelHeader };
})(typeof window !== 'undefined' ? window : globalThis);
