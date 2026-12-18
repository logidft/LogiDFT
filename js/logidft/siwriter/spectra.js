/*
 * LogiDFT SI Writer - spectrum types, matching files to compounds by name, captions and link labels.
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT = root.LogiDFT || {};
    const SIW = NS.SIW = NS.SIW || {};

    // nuc: the compound data block whose MHz / solvent the caption uses
    const TYPES = {
        h1: { label: '¹H NMR', short: '¹H', html: '<sup>1</sup>H NMR', nuc: 'h1' },
        c13: { label: '¹³C NMR', short: '¹³C', html: '<sup>13</sup>C NMR', nuc: 'c13' },
        f19: { label: '¹⁹F NMR', short: '¹⁹F', html: '<sup>19</sup>F NMR', nuc: 'f19' },
        p31: { label: '³¹P NMR', short: '³¹P', html: '<sup>31</sup>P NMR', nuc: 'p31' },
        b11: { label: '¹¹B NMR', short: '¹¹B', html: '<sup>11</sup>B NMR', nuc: 'b11' },
        si29: { label: '²⁹Si NMR', short: '²⁹Si', html: '<sup>29</sup>Si NMR', nuc: 'si29' },
        dept: { label: 'DEPT-135', short: 'DEPT', html: 'DEPT-135', nuc: 'c13' },
        cosy: { label: 'COSY', short: 'COSY', html: '<sup>1</sup>H–<sup>1</sup>H COSY', nuc: 'h1' },
        hsqc: { label: 'HSQC', short: 'HSQC', html: 'HSQC', nuc: 'h1' },
        hmbc: { label: 'HMBC', short: 'HMBC', html: 'HMBC', nuc: 'h1' },
        noesy: { label: 'NOESY', short: 'NOESY', html: 'NOESY', nuc: 'h1' },
        hplc: { label: 'HPLC', short: 'HPLC', html: 'HPLC trace', nuc: '' },
        hplcrac: { label: 'HPLC (racemic)', short: 'rac HPLC', html: 'HPLC trace of the racemate', nuc: '' },
        ir: { label: 'IR', short: 'IR', html: 'IR spectrum', nuc: '' },
        other: { label: 'Other', short: 'Spectra', html: 'Spectrum', nuc: '' }
    };
    const ORDER = Object.keys(TYPES);
    const NMR = ['h1', 'c13', 'f19', 'p31', 'b11', 'si29', 'dept', 'cosy', 'hsqc', 'hmbc', 'noesy'];

    const TYPE_WORDS = [
        [/^(1h|h1|proton|hnmr|1hnmr)$/, 'h1'], [/^(13c|c13|carbon|cnmr|13cnmr)$/, 'c13'], [/^(19f|f19|fnmr|19fnmr)$/, 'f19'],
        [/^(31p|p31|pnmr|31pnmr)$/, 'p31'], [/^(11b|b11|11bnmr)$/, 'b11'], [/^(29si|si29|29sinmr)$/, 'si29'], [/^dept(135)?$/, 'dept'],
        [/^h?cosy$/, 'cosy'], [/^hsqc$/, 'hsqc'], [/^hmbc$/, 'hmbc'], [/^noesy$/, 'noesy'], [/^(ir|ftir)$/, 'ir']
    ];
    /**
     * Guesses compound and spectrum type from a file name such as "1c_1H.png", "3k 19F NMR.pdf",
     * "5a-rac-HPLC.pdf" or "compound 2b 13C.jpg". ids: the compound numbers of the project.
     */
    function match(fileName, ids) {
        const base = String(fileName).replace(/\.[a-z0-9]+$/i, '');
        const toks = base.split(/[\s_\-.,()[\]]+/).filter(Boolean);
        const low = toks.map(t => t.toLowerCase());
        let type = '';
        const joined = low.join(' ');
        if (/\bhplc\b|\bsfc\b|\bchiral\b/.test(joined)) type = /\brac(emic|emate)?\b/.test(joined) ? 'hplcrac' : 'hplc';
        for (const t of low) { if (type) break; for (const [re, ty] of TYPE_WORDS) if (re.test(t)) { type = ty; break; } }
        if (!type) { const m = /(1h|13c|19f|31p|11b|29si)(nmr)?$/i.exec(base.replace(/\s+/g, '')); if (m) type = { '1h': 'h1', '13c': 'c13', '19f': 'f19', '31p': 'p31', '11b': 'b11', '29si': 'si29' }[m[1].toLowerCase()]; }
        const byLow = {}; (ids || []).forEach(id => { byLow[String(id).toLowerCase()] = id; });
        let id = '';
        for (const t of low) { if (byLow[t]) { id = byLow[t]; break; } }
        if (!id) { for (const t of low) { const m = /^(?:cpd|compound|cmpd)?(\d+[a-z]{0,2}'?)$/.exec(t); if (m && byLow[m[1]]) { id = byLow[m[1]]; break; } } }
        if (!id) { const m = /^(\d+[a-z]{1,2})(?=[^a-z]|$)/i.exec(base); if (m && byLow[m[1].toLowerCase()]) id = byLow[m[1].toLowerCase()]; }
        return { id, type };
    }

    const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    /**
     * Caption HTML from a template with {type} {freq} {solvent} {id} {name}.
     * A bracket whose fields are all empty is left out, and empty parts inside one are dropped: "(400 MHz)".
     */
    function caption(tpl, sp, c, F) {
        const T = TYPES[sp.type] || TYPES.other;
        const d = T.nuc && c.data && c.data[T.nuc] ? c.data[T.nuc] : {};
        const vals = {
            type: `<b>${T.html}</b>`, freq: d.freq ? esc(d.freq) : '', solvent: d.solvent ? F.toHTML(F.solventRuns(d.solvent)) : '',
            id: `<b>${esc(c.id)}</b>`, name: esc(c.name || '')
        };
        const fill = s => s.replace(/\{(\w+)\}/g, (m, k) => (k in vals ? vals[k] : m));
        const empty = s => { const ks = (s.match(/\{(\w+)\}/g) || []).map(x => x.slice(1, -1)); return ks.length && ks.every(k => !vals[k]); };
        let t = esc(tpl).replace(/\(([^()]*)\)/g, (m, inner) => {
            const parts = inner.split(',').filter(p => !empty(p));
            return parts.length ? '(' + parts.map(p => p.trim()).join(', ') + ')' : '';
        });
        t = fill(t).replace(/\s+([.,;:])/g, '$1').replace(/\s{2,}/g, ' ').trim();
        return t;
    }
    const captionTemplate = (S, type) => (NMR.includes(type) ? S.captionNMR : S.captionOther);
    const linkLabel = (S, type) => String(S.linkLabel || 'View {type}').replace('{type}', type ? (TYPES[type] || TYPES.other).short : 'Spectra');

    /** Spectra a new compound is expected to have, from its data (¹H, ¹³C, other nuclei with peaks, HPLC for ee). */
    function expected(c) {
        const out = [];
        const hasPk = k => c.data[k] && (c.data[k].peaks || []).some(p => String(p.shift).trim() !== '');
        if (!c.known) { out.push('h1', 'c13'); ['f19', 'p31', 'b11', 'si29'].forEach(k => { if (hasPk(k)) out.push(k); }); }
        else if (hasPk('h1')) out.push('h1');
        if (c.chiral && String(c.ee).trim() !== '') out.push('hplc');
        return out;
    }

    SIW.spectra = { TYPES, ORDER, NMR, match, caption, captionTemplate, linkLabel, expected };
})(typeof window !== 'undefined' ? window : globalThis);
