/*
 * LogiDFT SI Writer - journal-style text for characterization data.
 * Everything is produced as "runs": [{ t: 'text', b, i, sup, sub, link: { kind, id } }], so the same text can be shown
 * in the page preview (HTML) and written to Word / PDF later with real superscripts, italics and links.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const SIW = (NS.SIW = NS.SIW || {});

    // ------------------------------------------------------------------ runs
    const run = (t, f) => Object.assign({ t: String(t) }, f || {});
    const bold = runs => runs.map(r => Object.assign({}, r, { b: true }));
    const join = (...parts) => [].concat(...parts.filter(Boolean));
    const plainText = runs => runs.map(r => r.t).join('');

    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    /** HTML for runs; links become <a data-link="kind:id">. */
    function toHTML(runs) {
        // runs that came from a token ({{product}}) are wrapped, so text edited on the page keeps the token
        let out = '', open = null;
        runs.forEach(r => {
            const tk = r.tok || null;
            if (tk !== open) { if (open) out += '</span>'; if (tk) out += `<span class="sw-tok" data-tok="${esc(tk)}">`; open = tk; }
            out += runHTML(r);
        });
        return open ? out + '</span>' : out;
    }
    function runHTML(r) {
        return [r].map(r => {
            let h = esc(r.t);
            if (r.sup) h = `<sup>${h}</sup>`;
            if (r.sub) h = `<sub>${h}</sub>`;
            if (r.i) h = `<i>${h}</i>`;
            if (r.b) h = `<b>${h}</b>`;
            if (r.cls) h = `<span class="${r.cls}">${h}</span>`;
            if (r.link) h = `<a class="sw-lk sw-lk-${r.link.kind}" data-link="${esc(r.link.kind + ':' + r.link.id)}" href="#">${h}</a>`;
            return h;
        }).join('');
    }

    // ------------------------------------------------------------------ chemistry text
    // Digits after an element symbol or a closing bracket become subscripts, but only inside "formula-like" words
    // (two or more capitals, or brackets), so that "S104", "3c" or "1:19" stay as they are.
    function chemRuns(text, base) {
        const out = [];
        String(text).split(/(\s+)/).forEach(word => {
            const caps = (word.match(/[A-Z]/g) || []).length;
            const formulaLike = /\d/.test(word) && (caps >= 2 || /[)\]]\d/.test(word)) && /[A-Z][a-z]?\d|[)\]]\d/.test(word) && !/^[A-Z]?\d/.test(word.replace(/^[([]+/, ''));
            if (!formulaLike) { out.push(run(word, base)); return; }
            const re = /([A-Za-z)\]])(\d+)/g; let last = 0, m;
            while ((m = re.exec(word))) {
                out.push(run(word.slice(last, m.index + 1), base));
                out.push(run(m[2], Object.assign({}, base, { sub: true })));
                last = m.index + m[0].length;
            }
            out.push(run(word.slice(last), base));
        });
        return merge(out);
    }
    function merge(runs) {
        const out = [];
        runs.forEach(r => {
            if (!r.t) return;
            const p = out[out.length - 1];
            const same = p && ['b', 'i', 'sup', 'sub', 'cls'].every(k => !!p[k] === !!r[k]) && (p.tok || null) === (r.tok || null) && !p.link && !r.link;
            if (same) p.t += r.t; else out.push(Object.assign({}, r));
        });
        return out;
    }

    // NMR solvents, written the way MestReNova reports them and the way journals print them
    const SOLVENTS = {
        'chloroform-d': 'CDCl3', 'cdcl3': 'CDCl3', 'dmso-d6': 'DMSO-d6', 'dmso': 'DMSO-d6', 'methanol-d4': 'CD3OD', 'cd3od': 'CD3OD',
        'benzene-d6': 'C6D6', 'c6d6': 'C6D6', 'acetone-d6': 'acetone-d6', 'acetonitrile-d3': 'CD3CN', 'cd3cn': 'CD3CN',
        'dichloromethane-d2': 'CD2Cl2', 'methylene chloride-d2': 'CD2Cl2', 'cd2cl2': 'CD2Cl2', 'deuterium oxide': 'D2O', 'd2o': 'D2O',
        'toluene-d8': 'toluene-d8', 'thf-d8': 'THF-d8', 'tetrahydrofuran-d8': 'THF-d8'
    };
    const normSolvent = s => SOLVENTS[String(s || '').trim().toLowerCase()] || String(s || '').trim();
    /** CDCl3 -> CDCl₃; DMSO-d6 -> DMSO-*d*₆ (solvent names are formulas, so every number is a subscript). */
    function solvent(s, base) {
        const m = /^(.*-)(d)(\d+)$/.exec(s);
        if (m) return [run(m[1], base), run(m[2], Object.assign({}, base, { i: true })), run(m[3], Object.assign({}, base, { sub: true }))];
        return String(s).split(/(\d+)/).filter(Boolean).map(p => run(p, /^\d+$/.test(p) ? Object.assign({}, base, { sub: true }) : base));
    }

    const NUCLEI = { h1: ['1', 'H'], c13: ['13', 'C'], f19: ['19', 'F'], p31: ['31', 'P'], b11: ['11', 'B'], si29: ['29', 'Si'], n15: ['15', 'N'] };
    const MINUS = '\u2212', DASH = ' \u2013 ';
    const num = v => String(v).trim().replace(/^-/, MINUS);
    const rangeText = (a, b) => (b !== undefined && b !== '' && b !== null ? num(a) + DASH + num(b) : num(a));

    /** Bold heading of an NMR bullet: "¹H NMR (400 MHz, CDCl₃):" */
    function nmrHead(nuc, spec) {
        const [mass, el] = NUCLEI[nuc];
        const B = { b: true };
        const parts = [run(mass, { b: true, sup: true }), run(`${el} NMR (`, B)];
        const inner = [];
        if (spec.freq) inner.push([run(`${spec.freq} MHz`, B)]);
        if (spec.solvent) inner.push(solvent(normSolvent(spec.solvent), B));
        if (spec.temp) inner.push([run(`${spec.temp} K`, B)]);
        inner.forEach((p, k) => { if (k) parts.push(run(', ', B)); parts.push(...p); });
        parts.push(run('):', B));
        return merge(parts);
    }

    /** One ¹H peak: "3.50 (d, J = 10.1 Hz, 1H)" or "2.43 – 2.10 (m, 3H)". */
    function h1PeakRuns(p) {
        const out = [run(rangeText(p.shift, p.shift2) + ' (')];
        const bits = [];
        if (p.mult) bits.push([run(p.mult)]);
        const J = (p.J || []).filter(j => String(j).trim() !== '');
        if (J.length) bits.push([run('J', { i: true }), run(' = ' + J.map(j => String(j).trim()).join(', ') + ' Hz')]);
        if (p.n !== undefined && p.n !== '' && p.n !== null) bits.push([run(String(p.n).trim() + 'H')]);
        if (p.note) bits.push([run(p.note)]);
        bits.forEach((b, k) => { if (k) out.push(run(', ')); out.push(...b); });
        out.push(run(')'));
        return merge(out);
    }
    /** One ¹³C / ¹⁹F peak: "219.7" or "161.2 (d, J = 245.1 Hz)". */
    function xPeakRuns(p) {
        const out = [run(rangeText(p.shift, p.shift2))];
        const J = (p.J || []).filter(j => String(j).trim() !== '');
        if (p.mult || J.length || p.note) {
            out.push(run(' ('));
            const bits = [];
            if (p.mult) bits.push([run(p.mult)]);
            if (J.length) bits.push([run('J', { i: true }), run(' = ' + J.join(', ') + ' Hz')]);
            if (p.n) bits.push([run(String(p.n) + (p.nLabel || 'C'))]);
            if (p.note) bits.push([run(p.note)]);
            bits.forEach((b, k) => { if (k) out.push(run(', ')); out.push(...b); });
            out.push(run(')'));
        }
        return merge(out);
    }

    /** Full NMR bullet; `raw` (free text after δ) is used when no peaks were entered. */
    function nmrRuns(nuc, spec) {
        if (!spec) return null;
        const peaks = (spec.peaks || []).filter(p => String(p.shift || '').trim() !== '');
        if (!peaks.length && !String(spec.raw || '').trim()) return null;
        const body = [];
        if (peaks.length) peaks.forEach((p, k) => { if (k) body.push(run(', ')); body.push(...(nuc === 'h1' ? h1PeakRuns(p) : xPeakRuns(p))); });
        else body.push(...chemRuns(spec.raw));
        const tail = String(spec.tail || '').trim();
        return merge(join(nmrHead(nuc, spec), [run(' \u03b4 ')], body, [run('.')], tail ? [run(' ')].concat(chemRuns(/[.!?]$/.test(tail) ? tail : tail + '.')) : []));
    }

    // ------------------------------------------------------------------ peak lists pasted from MestReNova / papers
    // splits at top-level commas (not inside brackets)
    function splitTop(s) {
        const out = []; let depth = 0, cur = '';
        for (const ch of s) {
            if (ch === '(' || ch === '[') depth++;
            if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
            if (ch === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
        }
        if (cur.trim()) out.push(cur);
        return out.map(x => x.trim()).filter(Boolean);
    }
    const MULT_RE = /^(br\.?\s*[a-z]*|app\.?\s*[a-z]+|[sdtqphm]+|sept|sext|quint|quin|hept|hex|ABq|AB|ABX)$/i;
    /**
     * Reads "1H NMR (400 MHz, Chloroform-d) δ 7.26 (d, J = 8.4 Hz, 2H), 2.43 – 2.10 (m, 3H)" or just the peaks.
     * Returns { nuc, freq, solvent, peaks: [{shift, shift2, mult, J: [], n, note}], unread: [text] }.
     */
    function parsePeakList(text, nucHint) {
        let s = String(text || '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').trim();
        const res = { nuc: nucHint || '', freq: '', solvent: '', peaks: [], unread: [], body: '' };
        const head = /(?:(\d{1,2})\s*([A-Z][a-z]?)|([¹²³⁴⁵⁶⁷⁸⁹⁰]+)\s*([A-Z][a-z]?))\s*\{?\s*\}?\s*NMR\s*\(([^)]*)\)\s*[:,]?\s*/i.exec(s);
        if (head) {
            const sup = head[3] ? head[3].replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]/g, d => String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(d))) : '';
            const mass = head[1] || sup, el = (head[2] || head[4] || '').replace(/^./, c => c.toUpperCase());
            const key = Object.keys(NUCLEI).find(k => NUCLEI[k][0] === mass && NUCLEI[k][1].toLowerCase() === el.toLowerCase());
            if (key) res.nuc = key;
            head[5].split(',').map(x => x.trim()).forEach(x => {
                const f = /^(\d+(?:\.\d+)?)\s*MHz$/i.exec(x);
                if (f) res.freq = f[1]; else if (/^\d+\s*K$/i.test(x)) res.temp = x.replace(/\s*K$/i, ''); else if (x) res.solvent = normSolvent(x);
            });
            s = s.slice(head.index + head[0].length);
        }
        s = s.replace(/^.*?(?:δ\s*[:=]?\s*)+/, '').replace(/^delta\s*[:=]?\s*/i, '').replace(/\s*ppm\.?\s*$/i, '');
        res.body = s.replace(/\s*ppm\.?\s*$/i, '').trim();
        // whatever follows the list after a full stop ("… 21.0. One carbon was not observed.", "**Two signals …",
        // "(two rotamers)", "Data agree with the literature.[7]") is kept, word for word, as a note
        const tail = /\.\s+(?=[*(\[A-Z])(?!\(\s*[\d.]+\s*[,)])/.exec(s);
        if (tail) { const t2 = s.slice(tail.index + 1).trim(); if (t2 && !/^\d/.test(t2)) { res.tail = t2; s = s.slice(0, tail.index); } }
        s = s.replace(/[.;]\s*$/, '');
        const isH = (res.nuc || 'h1') === 'h1';
        splitTop(s).forEach(item => {
            // a minus written as an en dash or with a space ("– 64.3", "- 104.5") at the start of a value
            const m = /^(-?\d+(?:\.\d+)?)(?:\s*(?:[–—-]|to)\s*(-?\d+(?:\.\d+)?))?\s*(?:\((.*)\))?\s*$/.exec(item.replace(/\u2212/g, '-').replace(/^[–—-]\s*(?=\d)/, '-').replace(/([–—-]|to)\s*[–—]\s*(?=\d)/, '$1 -'));
            if (!m) { res.unread.push(item); return; }
            const p = { shift: m[1], shift2: m[2] || '', mult: '', J: [], n: '', note: '' };
            if (m[3]) {
                let inner = m[3];
                const jm = /\b[J]\s*(?:\([^)]*\))?\s*=\s*([\d.,\s]+?)\s*Hz/i.exec(inner);
                if (jm) { p.J = jm[1].split(/[,\s]+/).filter(Boolean); inner = inner.slice(0, jm.index) + inner.slice(jm.index + jm[0].length); }
                splitTop(inner).forEach(tok => {
                    const t = tok.trim(); if (!t) return;
                    const nh = /^(\d+(?:\.\d+)?)\s*([HCF])$/.exec(t);
                    if (nh && (isH ? nh[2] === 'H' : true) && p.n === '') { p.n = nh[1]; return; }
                    if (!p.mult && MULT_RE.test(t)) { p.mult = t; return; }
                    p.note = p.note ? p.note + ', ' + t : t;
                });
            }
            res.peaks.push(p);
        });
        return res;
    }

    // ------------------------------------------------------------------ other bullets
    const label = text => chemRuns(text, { b: true });
    function tlcRuns(t) {
        if (!t || !String(t.rf || '').trim()) return null;
        const head = 'TLC' + (t.eluent || t.ratio ? ` (${[t.eluent, t.ratio ? t.ratio + ' v/v' : ''].filter(Boolean).join(', ')})` : '') + ':';
        return merge(join(label(head), [run(' R'), run('f', { sub: true }), run(' = ' + t.rf)], t.stain ? join([run(', ')], chemRuns(t.stain)) : [], [run('.')]));
    }
    /** A data line kept as the author wrote it (it could not be read in full): the label in bold, the rest as written. */
    function rawLineRuns(text) {
        const t = String(text || '').trim(); if (!t) return null;
        const m = /^([^:]{1,60}:)\s*/.exec(t);
        return m ? merge(join(label(m[1]), [run(' ')], chemRuns(t.slice(m[0].length)))) : merge(chemRuns(t));
    }
    function irRuns(ir) {
        const bands = ((ir && ir.bands) || []).filter(b => String(b.v || '').trim());
        if (!bands.length) return ir && ir.raw ? rawLineRuns(ir.raw) : null;
        const body = bands.map(b => String(b.v).trim() + (b.i ? ` (${b.i})` : '')).join(', ');
        return merge(join(label(`IR (${(ir && ir.mode) || 'Neat'}):`), [run(' '), run('\u03bd\u0303', { cls: 'sw-nu' }), run(' ' + body + ' cm'), run(MINUS + '1', { sup: true }), run('.')]));
    }
    function hrmsRuns(h, chem) {
        if (h && h.raw && !String(h.formula || '').trim()) return rawLineRuns(h.raw);
        if (!h || !String(h.formula || '').trim()) return null;
        const r = chem.hrms(h.formula, h.adduct || '[M+H]+', { electron: !!h.electron });
        const calc = h.calcd && String(h.calcd).trim() ? String(h.calcd).trim() : (r.ok ? r.mz.toFixed(4) : '?');
        const ionText = r.ok ? r.ion : h.formula;
        const ad = h.adduct || '[M+H]+', m = /^(\[.*\])(\d*[+-])$/.exec(ad);
        return merge(join(label(`HRMS (${h.source || 'ESI'}):`), [run(' calcd. for ')], formulaRuns(ionText),
            [run(' ' + (m ? m[1] : ad)), m ? run(m[2].replace('-', MINUS), { sup: true }) : null, run(' ' + calc + '; found ' + (String(h.found || '').trim() || '?') + '.')].filter(Boolean)));
    }
    function formulaRuns(f) {   // always subscript the numbers of a molecular formula
        return merge(String(f).split(/(\d+)/).filter(Boolean).map(p => run(p, /^\d+$/.test(p) ? { sub: true } : {})));
    }
    function mpRuns(mp) {
        if (!mp || !String(mp.lo || '').trim()) return null;
        const t = String(mp.lo).trim() + (String(mp.hi || '').trim() ? '\u2013' + String(mp.hi).trim() : '');
        return merge(join(label('Melting Point:'), [run(' ' + t + ' \u00b0C' + (mp.solvent ? ` (${mp.solvent})` : '') + '.')]));
    }
    function rotationRuns(r) {
        if (!r || !String(r.value || '').trim()) return null;
        const v = String(r.value).trim(), sign = /^[+-−]/.test(v) ? v.replace(/^-/, MINUS) : '+' + v;
        return merge(join(label('Optical rotation:'), [run(' [\u03b1]'), run('D', { sub: true }), r.temp ? run(String(r.temp), { sup: true }) : null,
            run(' = ' + sign + ' ('), run('c', { i: true }), run(' ' + (r.c || '?') + ', ')].filter(Boolean), chemRuns(r.solvent || 'CHCl3'), [run(').')]));
    }
    /** Eluent with italic locants: "98:2 n-hexane/i-PrOH", "90:10 CO2/MeOH" (formula numbers as subscripts). */
    function eluentRuns(text) {
        const out = [];
        String(text).split(/\b((?:n|i|t|s|sec|tert|iso|neo)-)(?=[A-Za-z])/).forEach((part, k) => {
            if (!part) return;
            if (k % 2) out.push(run(part.slice(0, -1), { i: true }), run('-'));
            else out.push(...chemRuns(part));
        });
        return merge(out);
    }
    /**
     * "Enantiomeric ratio: 96:4. The enantiomeric ratio was determined by HPLC analysis using Daicel Chiralcel OD-H
     * column (98:2 n-hexane/i-PrOH, 1.0 mL/min, 20 °C, 254 nm, τminor = 3.9 min, τmajor = 4.2 min)."
     * Empty fields are left out; without any condition only the ratio is written.
     */
    function erRuns(er) {
        if (!er || !String(er.ratio || '').trim()) return null;
        const v = k => String(er[k] || '').trim();
        const ratio = v('ratio').replace(/\s*[:/]\s*/, ':');
        const out = join(label('Enantiomeric ratio:'), [run(' ' + ratio + '.')]);
        const conds = [];
        if (v('eluent')) conds.push(eluentRuns(v('eluent')));
        if (v('flow')) conds.push([run(v('flow') + ' mL/min')]);
        if (v('temp')) conds.push([run(v('temp') + ' \u00b0C')]);
        if (v('lambda')) conds.push([run(v('lambda') + ' nm')]);
        if (v('tMinor')) conds.push([run('\u03c4'), run('minor', { sub: true }), run(' = ' + v('tMinor') + ' min')]);
        if (v('tMajor')) conds.push([run('\u03c4'), run('major', { sub: true }), run(' = ' + v('tMajor') + ' min')]);
        if (v('column') || conds.length) {
            out.push(run(` The enantiomeric ratio was determined by ${v('method') || 'HPLC'} analysis` + (v('column') ? ` using ${v('column')} column` : '')));
            if (conds.length) { out.push(run(' (')); conds.forEach((c, i) => { if (i) out.push(run(', ')); out.push(...c); }); out.push(run(')')); }
            out.push(run('.'));
        }
        return merge(out);
    }
    /** ee (%) from an enantiomeric ratio "96:4" (null when it cannot be read). */
    function eeOfEr(ratio) {
        const m = /^\s*(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)\s*$/.exec(String(ratio || ''));
        if (!m) return null;
        const a = +m[1], b = +m[2];
        return a + b > 0 ? Math.abs(a - b) / (a + b) * 100 : null;
    }
    function eaRuns(ea, chem, formula) {
        if (!ea || !ea.found || !Object.values(ea.found).some(v => String(v || '').trim())) return null;
        const calc = chem.analysis(formula) || {};
        const els = ['C', 'H', 'N', 'S'].filter(el => calc[el] !== undefined || String(ea.found[el] || '').trim());
        const part = src => els.map(el => `${el}, ${src(el)}`).join('; ');
        return merge(join(label('Anal. Calcd for'), [run(' ')], formulaRuns(formula), [run(': ' + part(el => (calc[el] !== undefined ? calc[el].toFixed(2) : '?')) + '. Found: ' + part(el => String(ea.found[el] || '?').trim()) + '.')]));
    }

    // ------------------------------------------------------------------ free text with light markup and tokens
    // **bold**, *italic*, ^{sup}, _{sub}, {{compound:3c}}, {{ref:5}} / {{ref:5,6}}, {{product}}
    function richText(text, ctx) {
        ctx = ctx || {};
        const out = [];
        // \* \^ \_ are the characters themselves ("KTp\*"), not markup
        const re = /\{\{\s*(compound|cmp|ref|product)\s*(?::\s*([^}]*?))?\s*\}\}|\*\*((?:\\\*|[^*])+)\*\*|\*((?:\\\*|[^*])+)\*|\^\{([^}]*)\}|_\{([^}]*)\}|\\([*^_])/g;
        const unesc = x => String(x).replace(/\\([*^_])/g, '$1');
        let last = 0, m;
        const s = String(text || '');
        while ((m = re.exec(s))) {
            if (m.index > last) out.push(...chemRuns(unesc(s.slice(last, m.index))));
            if (m[7]) { out.push(...chemRuns(m[7])); last = m.index + m[0].length; continue; }
            if (m[1]) {
                const kind = m[1] === 'cmp' ? 'compound' : m[1];
                if (kind === 'compound') out.push(run(m[2], { b: true, link: { kind: 'compound', id: m[2] } }));
                else if (kind === 'ref') {
                    const ids = String(m[2] || '').split(/[,\s]+/).filter(Boolean);
                    ids.forEach((id, k) => {
                        const n = ctx.refNumber ? ctx.refNumber(id) : id;
                        if (k) out.push(run(',', { sup: true }));
                        out.push(run(String(n === null || n === undefined ? '?' : n), { sup: true, link: { kind: 'ref', id } }));
                    });
                } else if (kind === 'product' && ctx.product) out.push(...ctx.product.map(r => Object.assign({}, r, { tok: 'product' })));
            } else if (m[3]) out.push(...chemRuns(unesc(m[3]), { b: true }));
            else if (m[4]) out.push(run(unesc(m[4]), { i: true }));
            else if (m[5] !== undefined) out.push(run(m[5], { sup: true }));
            else if (m[6] !== undefined) out.push(run(m[6], { sub: true }));
            last = m.index + m[0].length;
        }
        if (last < s.length) out.push(...chemRuns(unesc(s.slice(last))));
        return out;
    }

    /** "crude 1H NMR" -> "crude ¹H NMR": mass numbers of nuclei as superscripts, the rest as chemistry text. */
    function nucleusRuns(t) {
        const out = []; let last = 0, m; const re = /\b(1|2|11|13|15|19|29|31)(H|D|B|C|N|F|Si|P)(?=\b|\s|NMR)/g;
        while ((m = re.exec(t))) { if (m.index > last) out.push(...chemRuns(t.slice(last, m.index))); out.push(run(m[1], { sup: true }), run(m[2])); last = m.index + m[0].length; }
        if (last < t.length) out.push(...chemRuns(t.slice(last)));
        return merge(out);
    }
    /** "5a as a white solid (31 mg, 0.12 mmol, 61%, 4:1 dr, 90% ee)" */
    function productRuns(c) {
        const y = c.yield || {};
        const amt = [];
        if (String(y.mass || '').trim()) amt.push(`${String(y.mass).trim()} ${y.massUnit || 'mg'}`);
        if (String(y.mmol || '').trim()) amt.push(`${String(y.mmol).trim()} mmol`);
        if (String(y.pct || '').trim()) amt.push(`${String(y.pct).trim()}%` + (y.note ? ' ' + y.note : ''));
        if (String(c.dr || '').trim()) {
            // "4:1 dr by crude ¹H NMR" (the method as typed, without a leading "determined by")
            const how = String(c.drMethod || '').trim().replace(/^(?:was\s+)?(?:determined\s+)?by\s+/i, '');
            amt.push([run(`${String(c.dr).trim()} dr`)].concat(how ? [run(' by ')].concat(nucleusRuns(how)) : []));
        }
        if (String(c.ee || '').trim()) amt.push(`${String(c.ee).trim()}% ee`);
        const out = [run(c.id, { b: true, link: { kind: 'compound', id: c.id } })];
        if (String(c.appearance || '').trim()) out.push(run(` as ${/^[aeiou]/i.test(c.appearance.trim()) ? 'an' : 'a'} ${c.appearance.trim()}`));
        if (amt.length) { out.push(run(' (')); amt.forEach((x, i) => { if (i) out.push(run(', ')); if (typeof x === 'string') out.push(run(x)); else out.push(...x); }); out.push(run(')')); }
        return merge(out);
    }

    SIW.fmt = { solventRuns: (s, base) => solvent(normSolvent(s), base || {}), run, merge, toHTML, plainText, chemRuns, formulaRuns, nmrHead, nmrRuns, h1PeakRuns, xPeakRuns, parsePeakList, normSolvent,
        tlcRuns, irRuns, hrmsRuns, mpRuns, rotationRuns, erRuns, eluentRuns, eeOfEr, eaRuns, richText, productRuns, NUCLEI, esc };
})(typeof window !== 'undefined' ? window : globalThis);
