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
        function runsOf(p, pStyle) {
            const runs = [], imgs = [];
            const pb = sty(pStyle, 'b'), pi = sty(pStyle, 'i');
            (function walk(el) {
                for (const n of kids(el)) {
                    const ln = n.localName;
                    if (ln === 'del' || ln === 'pPr' || ln === 'instrText' || ln === 'commentReference' || ln === 'footnoteReference') continue;
                    if (ln === 'r') {
                        const rpr = kid(n, 'rPr'), rs = rpr && kid(rpr, 'rStyle') ? attr(kid(rpr, 'rStyle'), 'val') : '';
                        const b = rpr && kid(rpr, 'b') ? on(kid(rpr, 'b')) : (rs && sty(rs, 'b') !== null ? sty(rs, 'b') : !!pb);
                        const it = rpr && kid(rpr, 'i') ? on(kid(rpr, 'i')) : (rs && sty(rs, 'i') !== null ? sty(rs, 'i') : !!pi);
                        const va = rpr && kid(rpr, 'vertAlign') ? attr(kid(rpr, 'vertAlign'), 'val') : '';
                        let t = '';
                        for (const c of kids(n)) {
                            const cl = c.localName;
                            if (cl === 't') t += c.textContent;
                            else if (cl === 'tab') t += '\t';
                            else if (cl === 'br' || cl === 'cr') t += '\n';
                            else if (cl === 'noBreakHyphen') t += '-';
                            else if (cl === 'sym') { const code = parseInt(attr(c, 'char'), 16); if (code) { const ch = String.fromCharCode(code >= 0xF000 ? code - 0xF000 : code); t += SYMBOL[ch] || ch; } }
                            else if (cl === 'drawing' || cl === 'pict' || cl === 'object') {
                                c.querySelectorAll('*').forEach(x => {
                                    const id = x.localName === 'blip' ? (x.getAttribute('r:embed') || x.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed'))
                                        : x.localName === 'imagedata' ? (x.getAttribute('r:id') || x.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')) : '';
                                    if (id && rels[id] && !imgs.some(y => y.rid === id)) imgs.push({ rid: id, target: rels[id].target, ole: cl === 'object' });
                                });
                            }
                        }
                        if (t) runs.push({ t, b: !!b, i: !!it, sup: va === 'superscript', sub: va === 'subscript' });
                    } else if (ln === 'hyperlink' && attr(n, 'anchor') && /^\s*View\b/.test(n.textContent)) {
                        // "View ¹H", "View Procedure": navigation links of an exported SI, not content
                    } else walk(n);   // hyperlink, ins, smartTag, fldSimple, sdt …
                }
            })(p);
            return { runs, imgs };
        }
        function para(p, table) {
            const ppr = kid(p, 'pPr'), sid = ppr && kid(ppr, 'pStyle') ? attr(kid(ppr, 'pStyle'), 'val') : '';
            const sname = styleName(sid), ol = ppr && kid(ppr, 'outlineLvl') ? Number(attr(kid(ppr, 'outlineLvl'), 'val')) : sty(sid, 'outline');
            const m = /^heading\s*(\d)/i.exec(sname);
            const head = m ? Number(m[1]) : /^title$/i.test(sname) ? 0 : (ol !== null && ol !== undefined && ol < 9 ? ol + 1 : null);
            const { runs, imgs } = runsOf(p, sid);
            // a typed bullet ("•<tab>TLC …") is layout, not text
            while (runs.length && /^\s*$/.test(runs[0].t)) runs.shift();
            if (runs.length && /^\s*[•▪◦·‣∙]\s*/.test(runs[0].t)) { runs[0] = Object.assign({}, runs[0], { t: runs[0].t.replace(/^\s*[•▪◦·‣∙]\s*/, '') }); if (!runs[0].t) runs.shift(); }
            if (runs.length) runs[runs.length - 1] = Object.assign({}, runs[runs.length - 1], { t: runs[runs.length - 1].t.replace(/\s+$/, '') || runs[runs.length - 1].t });
            return { style: sname, head, runs, imgs, table: !!table, toc: /^toc/i.test(sname) };
        }
        (function walkBody(el) {
            for (const n of kids(el)) {
                if (n.localName === 'p') paras.push(para(n));
                else if (n.localName === 'tbl') {
                    kids(n, 'tr').forEach(tr => {
                        const cells = kids(tr, 'tc').map(tc => kids(tc, 'p').map(p => para(p, true)));
                        // one paragraph per row: cells joined by tabs (keeps pictures)
                        const runs = [], imgs = [];
                        cells.forEach((ps, ci) => { if (ci) runs.push({ t: '\t', b: false, i: false, sup: false, sub: false }); ps.forEach((x, pi) => { if (pi) runs.push({ t: ' ', b: false, i: false, sup: false, sub: false }); runs.push(...x.runs); imgs.push(...x.imgs); }); });
                        // a cell with a picture and a cell with its caption are kept apart as two paragraphs
                        if (imgs.length && cells.length > 1) cells.forEach(ps => ps.forEach(x => paras.push(x)));
                        else paras.push({ style: '', head: null, runs, imgs, table: true });
                    });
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
        }
        return { paras, media };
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
            let t = r.t.replace(/\t/g, ' ').replace(/\n/g, ' ');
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
    const DATA_KEY = new RegExp("(?:^|(?<=[;.:]\\s{0,3})|(?<=\\n))\\s*(?:(?:1H|¹H|13C|¹³C|19F|¹⁹F|31P|³¹P|11B|¹¹B|29Si|²⁹Si|15N|¹⁵N)\\s*(?:\\{\\s*1H\\s*\\}\\s*)?NMR|HRMS|HR-?MS|(?:FT-?)?IR\\b|TLC\\b|R\\s*f\\b|Rf\\b|m\\.\\s?p\\.|M\\.p\\.|mp\\b|Mp\\b|Melting point|\\[\\s*[αa]\\s*\\]|Anal\\.|Elemental analysis|HPLC\\b|SFC\\b|ee\\b|Yield\\b)", 'g');
    const isDataStart = t => { DATA_KEY.lastIndex = 0; const m = DATA_KEY.exec(t); return !!m && m.index === 0; };
    const APPEAR = /\b((?:(?:pale|light|dark|bright|off|deep)[ -])?(?:white|colou?rless|yellow(?:ish)?|orange|red(?:dish)?|brown(?:ish)?|green|blue|purple|pink|beige|tan|black|grey|gray)(?:[ -](?:white|yellow|orange|red|brown|green|blue))?\s+(?:amorphous\s+|crystalline\s+|viscous\s+|waxy\s+)?(?:solid|oil|liquid|foam|powder|crystals|needles|gum|wax|syrup|semisolid|semi-solid))\b/i;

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
        if (p.head !== null && p.head !== undefined) { const n = /^\s*(?:\d+(?:\.\d+)*|[IVX]+|[A-Z])\.?\s+(?=[A-Za-z])/.exec(t); return { level: Math.max(1, n && /\d\.\d/.test(n[0]) ? 2 : p.head), text: n ? t.slice(n[0].length) : t }; }
        if (t.length > 110 || /[.:;,]$/.test(t) || boldShare(p.runs) < 0.85 || isDataStart(t)) return null;
        const num = /^((?:\d+|[IVX]+|[A-Z])(?:\.\d+)*)\.?\s+(\S.*)$/.exec(t);
        if (num) return { level: num[1].includes('.') && !/\.$/.test(num[1]) ? 2 : 1, text: num[2], num: num[1] };
        if (/^[A-Z(]/.test(t) && t.split(/\s+/).length <= 12) return { level: 0, text: t };   // decided by context
        return null;
    }
    const isTocLine = (p, t) => p.toc || /\.{4,}\s*S?\d+\s*$/.test(t) || /\tS?\d*\s*$/.test(plainOf(p.runs));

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
    function applySeg(c, seg, notes) {
        const F = SIW.fmt, d = c.data, s = seg.replace(/\s+/g, ' ').trim();
        const nm = /^(1H|¹H|13C|¹³C|19F|¹⁹F|31P|³¹P|11B|¹¹B|29Si|²⁹Si)\s*(?:\{\s*1H\s*\}\s*)?NMR/i.exec(s);
        if (nm) {
            const key = { '1h': 'h1', '¹h': 'h1', '13c': 'c13', '¹³c': 'c13', '19f': 'f19', '¹⁹f': 'f19', '31p': 'p31', '³¹p': 'p31', '11b': 'b11', '¹¹b': 'b11', '29si': 'si29', '²⁹si': 'si29' }[nm[1].toLowerCase()];
            const r = F.parsePeakList(s, key);
            const dd = d[key];
            if (r.freq) dd.freq = r.freq; if (r.solvent) dd.solvent = r.solvent;
            dd.peaks = r.peaks; dd.raw = r.peaks.length ? '' : s;
            if (r.unread && r.unread.length) notes.push(`${c.id}: ${r.unread.length} part${r.unread.length === 1 ? '' : 's'} of the ${nm[1]} NMR list not read (${r.unread.slice(0, 2).join('; ')})`);
            return 'nmr';
        }
        if (/^(HRMS|HR-?MS)/i.test(s)) {
            const h = d.hrms, src = /\b(ESI|APCI|EI|CI|APPI|MALDI|FAB|DART|FD)\b/i.exec(s);
            if (src) h.source = src[1].toUpperCase();
            const ad = normAdduct(s); if (ad) h.adduct = ad;
            const calc = /calc(?:d|ulated)?\.?\s*(?:for\s*([^\s:=,]+(?:\s*[+\-−]\s*(?=[\s:=,]))?))?[^0-9]{0,40}?(\d+\.\d{2,})/i.exec(s);
            const found = /found\s*[:=]?\s*(\d+\.\d{2,})/i.exec(s);
            if (calc) { h.calcd = calc[2]; if (calc[1]) { const ion = calc[1].replace(/[\[\]()]|M[+\-]/g, ''); const neu = neutralFromIon(ion, h.adduct); if (neu) { if (!c.formula) c.formula = neu; h.formula = neu; } } }
            if (found) h.found = found[1];
            return 'hrms';
        }
        if (/^TLC\b/.test(s)) {
            // "TLC (EtOAc:hexane, 1:9 v/v): Rf = 0.50, KMnO4"
            const el = /^TLC\s*\(([^)]*)\)/.exec(s), rf = /R\s*_?\{?f\}?\s*[=:]?\s*(\d?\.\d+)/.exec(s);
            if (rf) d.tlc.rf = rf[1];
            if (el) {
                const r = /(\d+(?:\.\d+)?\s*:\s*\d+(?:\.\d+)?)\s*(?:v\/v)?/.exec(el[1]);
                d.tlc.ratio = r ? (/:\s*\d/.test(r[1]) ? r[1].replace(/\s/g, '') : '') : '';
                d.tlc.eluent = el[1].replace(r ? r[0] : '', '').replace(/[,;\s]+$/, '').replace(/^\s*(SiO2|silica gel)\s*,?\s*/i, '').trim().replace(/\s*:\s*/g, '/');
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
            d.ir.bands = bands;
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
        if (/^(HPLC|SFC|ee)\b/i.test(s) || /%\s*ee\b/.test(s)) {
            const ee = /(\d+(?:\.\d+)?)\s*%\s*ee/.exec(s); if (ee) { c.ee = ee[1]; c.chiral = true; }
            d.other = (d.other ? d.other + '; ' : '') + s;
            return 'hplc';
        }
        if (/^Yield\b/i.test(s)) { applyYield(c, s); return 'yield'; }
        d.other = (d.other ? d.other + '; ' : '') + s;
        return 'other';
    }
    function applyYield(c, text) {
        const t = text.replace(/\s+/g, ' ');
        const ap = APPEAR.exec(t); if (ap && !c.appearance) { c.appearance = ap[1].toLowerCase(); if (/solid|crystal|powder|needles/i.test(ap[1])) c.solid = true; }
        const grp = /\(([^()]*?\d+(?:\.\d+)?\s*%[^()]*)\)/.exec(t) || /\b(yield[^;]*?\d+(?:\.\d+)?\s*%(?:[^;.]|\.\d)*)/i.exec(t);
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
        return m ? rich.slice(0, m.index) + '{{product}}' + rich.slice(m.index + m[0].length) : rich;
    }

    // ------------------------------------------------------------------ the whole document
    const SPECTRA_HEAD = /(nmr|hplc|sfc|ir)\s+spectr|copies\s+of|spectra\s+of|spectral\s+data|^spectra$|chromatograms/i;
    const REF_HEAD = /^(references|references and notes|notes and references|bibliography|literature)\b/i;
    // an unnumbered bold heading that starts the body rather than the title page
    const FRONT_END = /^(experimental(\s+(section|part|details|procedures?))?|general(\s+(information|methods?|remarks|considerations|experimental|procedures?))?|materials(\s+and\s+methods)?|methods|instrumentation|synthesis\b|preparation\b|characteri[sz]ation|(table\s+of\s+)?contents|references|copies\s+of|nmr\s+spectra|computational|x-ray|crystallograph)/i;
    const isEmptyP = p => !plainOf(p.runs).trim() && !p.imgs.length;

    function interpret(docx) {
        const M = SIW.model, P = M.newProject(), report = [], images = [];
        P.sections = []; P.compounds = []; P.references = [];
        const paras = docx.paras.filter(p => !isEmptyP(p));
        // ---- title page: everything before the first heading / compound / general procedure
        let i = 0;
        const front = [];
        while (i < paras.length) {
            const p = paras[i], t = plainOf(p.runs).replace(/\s+/g, ' ').trim();
            if (p.head !== null && p.head !== undefined && p.head > 0) break;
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
        let sec = null, cur = null, inRefs = false, inSpectra = false, lastCaptionFor = null;
        const secOf = (title, kind) => { const s = { id: M.uid('s'), title, kind: kind || '', blocks: [] }; P.sections.push(s); return s; };
        const ensureSec = () => sec || (sec = secOf('Characterization Data', ''));
        const pendingImgs = [];
        const refNums = {};
        let nParas = 0, nGp = 0;
        for (; i < paras.length; i++) {
            const p = paras[i], t = plainOf(p.runs).replace(/[ \t]+/g, ' ').trim();
            if (isTocLine(p, t) || /^(table of )?contents$/i.test(t)) continue;
            // pictures (spectra): their caption is the text just after them (or just before)
            if (p.imgs.length) {
                p.imgs.forEach(im => pendingImgs.push({ im, before: lastCaptionFor, at: i, sec: sec, inSpectra }));
                if (!t) continue;
            }
            const h = !p.table ? headingOf(p, t) : null;
            const lh = labelHeader(p), gp = !lh ? gpHeader(p) : null;
            if (h && !lh && !gp && !(inRefs && h.level === 0)) {
                let level = h.level;
                if (level === 0) level = (sec && P.sections.length && !REF_HEAD.test(h.text) && !SPECTRA_HEAD.test(h.text)) ? 2 : 1;
                if (level === 1 || REF_HEAD.test(h.text) || SPECTRA_HEAD.test(h.text)) {
                    const kind = REF_HEAD.test(h.text) ? 'refs' : SPECTRA_HEAD.test(h.text) ? 'spectra' : '';
                    sec = secOf(h.text.replace(/^\d+(\.\d+)*\.?\s+/, ''), kind);
                    inRefs = kind === 'refs'; inSpectra = kind === 'spectra'; cur = null;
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
            if (inSpectra) { lastCaptionFor = t; const pend = pendingImgs.filter(x => !x.caption && x.at < i && x.at >= i - 3); pend.forEach(x => { x.caption = t; }); continue; }
            if (lh) {
                const c = M.newCompound(lh.id, cleanName(lh.name));
                if (P.compounds.some(x => x.id === c.id)) { report.push(`Compound ${c.id} appears twice: the second entry was added as ${c.id}-2.`); c.id += '-2'; }
                P.compounds.push(c); ensureSec().blocks.push({ id: M.uid('b'), type: 'compound', cid: c.id });
                cur = c;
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
            if (cur) { body(cur, p.runs); continue; }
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
                applyYield(c, pre);
                // "Colorless oil (20.5 mg, 84%)." on its own: printed from the fields
                const onlyYield = x => { const y = x.replace(/[*_^{}]/g, '').trim(); const a = APPEAR.exec(y); return a && a.index <= 3 && /^\s*(?:an?\s+)?[\w -]+\s*\([^()]*%[^()]*\)\s*\.?\s*$/i.test(y) && c.yield.pct; };
                const hasProduct = keep.some(x => /\{\{product\}\}/.test(x)) || /\{\{product\}\}/.test(c.procedure || '');
                richPre = keep.filter(x => !(hasProduct && onlyYield(x))).join(' ').trim();
                if (richPre) c.procedure = (c.procedure ? c.procedure + ' ' : '') + richPre;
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

        // ---- spectra pictures
        const okImg = /\.(png|jpe?g|gif|bmp|webp)$/i;
        let skipped = 0;
        pendingImgs.forEach(x => {
            if (!x.caption) { const nxt = paras.slice(x.at, x.at + 3).map(p => plainOf(p.runs).trim()).find(Boolean); x.caption = nxt || x.before || ''; }
            const cap = x.caption || '';
            const spectral = x.inSpectra || /\b(NMR|HPLC|SFC|spectr|chromatogram)/i.test(cap);
            if (!spectral) return;
            if (!okImg.test(x.im.path)) { skipped++; return; }
            const bytes = docx.media[x.im.path]; if (!bytes) return;
            const idm = new RegExp(`(?:compound|of|for)\\s+\\(?(${LABEL})\\)?`, 'i').exec(cap) || new RegExp(`(?:^|[\\s(])(${LABEL})(?=[\\s).,]|$)`).exec(cap.replace(/\b\d+\s*MHz|\b(1H|13C|19F|31P|11B|29Si)\b|\bS\d+\b|Figure\s+S?\d+/gi, ' '));
            const cid = idm && ids.has(idm[1]) ? idm[1] : '';
            const ty = SIW.spectra.match(cap.replace(/[¹]H/g, '1H').replace(/¹³C/g, '13C').replace(/¹⁹F/g, '19F').replace(/³¹P/g, '31P'), [...ids]).type;
            const ext = (/\.(\w+)$/.exec(x.im.path) || ['', 'png'])[1].toLowerCase().replace('jpg', 'jpeg');
            images.push({ name: cid && ty ? `${cid}_${{ h1: '1H', c13: '13C', f19: '19F', p31: '31P', b11: '11B', si29: '29Si', hplc: 'HPLC', hplcrac: 'rac_HPLC', dept: 'DEPT', cosy: 'COSY', hsqc: 'HSQC', hmbc: 'HMBC', noesy: 'NOESY', ir: 'IR' }[ty] || ty}.${ext}` : `${cap.slice(0, 60).replace(/[\\/:*?"<>|]/g, ' ') || 'picture'}.${ext}`,
                blob: new Blob([bytes], { type: 'image/' + ext }), cid, type: ty, caption: cap });
        });

        // ---- sections the SI Writer always has
        if (!P.sections.length) P.sections.push({ id: M.uid('s'), title: 'Characterization Data', kind: '', blocks: [] });
        if (!P.sections.some(s => s.kind === 'refs')) { const at = P.sections.findIndex(s => s.kind === 'spectra'); P.sections.splice(at < 0 ? P.sections.length : at, 0, { id: M.uid('s'), title: 'References', kind: 'refs', blocks: [] }); }
        if (!P.sections.some(s => s.kind === 'spectra')) P.sections.push({ id: M.uid('s'), title: 'NMR Spectra', kind: 'spectra', blocks: [] });

        // ---- report
        const withData = P.compounds.filter(c => c.data.h1.peaks.length || c.data.c13.peaks.length).length;
        report.unshift(`${P.compounds.length} compound${P.compounds.length === 1 ? '' : 's'} (${withData} with NMR data read into the tables), ${nGp} general procedure${nGp === 1 ? '' : 's'}, ${nParas} paragraph${nParas === 1 ? '' : 's'}, ${P.references.length} reference${P.references.length === 1 ? '' : 's'}, ${P.sections.filter(s => !s.kind).length} sections.`);
        if (images.length) report.push(`${images.length} spectrum picture${images.length === 1 ? '' : 's'}: ${images.filter(x => x.cid && x.type).length} matched to compound and type by their captions.`);
        if (skipped) report.push(`${skipped} picture${skipped === 1 ? ' is' : 's are'} in a Windows-only format (EMF/WMF, e.g. ChemDraw) and ${skipped === 1 ? 'was' : 'were'} not imported: paste ${skipped === 1 ? 'it' : 'them'} as PNG.`);
        const other = P.compounds.filter(c => c.data.other).map(c => c.id);
        if (other.length) report.push(`Text kept under "Other data" (not a recognised field) for ${other.slice(0, 8).join(', ')}${other.length > 8 ? ' …' : ''}.`);
        const noFormula = P.compounds.filter(c => !c.formula).map(c => c.id);
        const noProc = P.compounds.filter(c => !String(c.procedure || '').trim() && (c.yield.pct || c.yield.mass || c.appearance)).map(c => c.id);
        if (noProc.length) report.push(`No procedure text for ${noProc.slice(0, 8).join(', ')}${noProc.length > 8 ? ' …' : ''}: the yield and appearance were read and print once the procedure is written (reaction table › Write the procedure, or type it with the Product clause).`);
        if (noFormula.length) report.push(`No molecular formula found for ${noFormula.slice(0, 8).join(', ')}${noFormula.length > 8 ? ' …' : ''} (it is taken from the HRMS "calcd for" formula).`);
        return { project: P, images, report };
    }

    async function importDocx(buf) { return interpret(await readDocx(buf)); }

    SIW.importer = { unzip, readDocx, interpret, importDocx, richOf, plainOf, splitData, applySeg, labelHeader };
})(typeof window !== 'undefined' ? window : globalThis);
