/*
 * LogiDFT SI Writer - document style: page, fonts by element, spacing, presets.
 * Sizes are in points; the preview draws 1 pt as 1 CSS px (an A4 page is 595 × 842).
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT = root.LogiDFT || {};
    const SIW = NS.SIW = NS.SIW || {};

    const ELEMENTS = [
        ['body', 'Body text'], ['h1', 'Heading 1'], ['h2', 'Heading 2'], ['cn', 'Compound name'],
        ['bl', 'Data bullets'], ['cap', 'Spectrum caption'], ['ref', 'References']
    ];
    const FONTS = ['Arial', 'Helvetica', 'Calibri', 'Times New Roman', 'Cambria', 'Georgia', 'Garamond'];
    const PAGES = { A4: [595.3, 841.9], Letter: [612, 792] };
    const CM = 28.3465;

    const el = (font, size, b, i, color) => ({ font, size, b: !!b, i: !!i, color: color || '#000000' });
    function make(font, body, extra) {
        const s = {
            preset: '', page: { size: 'A4', mt: 2.5, mb: 2.5, ml: 2.5, mr: 2.5, prefix: 'S', start: 1 },
            el: {
                body: el(font, body), h1: el(font, body + 1.5, 1, 0, '#1f3c78'), h2: el(font, body + 1, 1, 0, '#8a3b12'),
                cn: el(font, body, 1), bl: el(font, body), cap: el(font, body), ref: el(font, body - 1)
            },
            line: 1.5, after: 6, align: 'justify', sectionBreak: true
        };
        return Object.assign(s, extra || {});
    }
    const PRESETS = {
        acs: { label: 'Arial 11 · 1.5 lines (ACS-style, default)', make: () => make('Arial', 11) },
        times: { label: 'Times New Roman 12 · 1.5 lines (RSC / Wiley-style)', make: () => make('Times New Roman', 12) },
        calibri: { label: 'Calibri 11 · 1.15 lines', make: () => make('Calibri', 11, { line: 1.15 }) },
        compact: { label: 'Compact · Arial 10, single lines, narrow margins', make: () => { const s = make('Arial', 10, { line: 1.15, after: 4, sectionBreak: false }); Object.assign(s.page, { mt: 2, mb: 2, ml: 2, mr: 2 }); return s; } },
        large: { label: 'Large print · Arial 13, double lines', make: () => make('Arial', 13, { line: 2 }) }
    };
    function preset(name) { const p = PRESETS[name] || PRESETS.acs; const s = p.make(); s.preset = PRESETS[name] ? name : 'acs'; return s; }

    /** Fills fields missing from an older project. */
    function upgrade(s) {
        const d = preset((s && s.preset) || 'acs');
        if (!s) return d;
        const o = Object.assign({}, d, s);
        o.page = Object.assign({}, d.page, s.page);
        o.el = {}; ELEMENTS.forEach(([k]) => { o.el[k] = Object.assign({}, d.el[k], (s.el || {})[k]); });
        // the style is written into the page's CSS: keep only values of the expected shape (a project file is untrusted)
        const okNum = (v, lo, hi, dv) => (typeof v === 'number' && v >= lo && v <= hi ? v : dv);
        ELEMENTS.forEach(([k]) => {
            const e = o.el[k], de = d.el[k];
            e.font = typeof e.font === 'string' && /^[A-Za-z0-9 _-]{1,40}$/.test(e.font) ? e.font : de.font;
            e.size = okNum(e.size, 4, 48, de.size);
            e.color = typeof e.color === 'string' && /^#[0-9a-f]{6}$/i.test(e.color) ? e.color : de.color;
            e.b = !!e.b; e.i = !!e.i;
        });
        const pg = o.page, dp = d.page;
        if (!PAGES[pg.size]) pg.size = dp.size;
        ['mt', 'mb', 'ml', 'mr'].forEach(k => { pg[k] = okNum(pg[k], 0, 10, dp[k]); });
        pg.start = Number.isInteger(pg.start) && pg.start >= 0 && pg.start < 10000 ? pg.start : dp.start;
        pg.prefix = typeof pg.prefix === 'string' ? pg.prefix.replace(/[^A-Za-z0-9.\-]/g, '').slice(0, 6) : dp.prefix;
        ['line', 'after'].forEach(k => { if (k in o && k in d) o[k] = okNum(o[k], 0, 40, d[k]); });
        if (!['justify', 'left'].includes(o.align)) o.align = d.align;
        return o;
    }

    /** Page geometry in pt. */
    function geom(s) {
        const [W, H] = PAGES[s.page.size] || PAGES.A4;
        const mt = s.page.mt * CM, mb = s.page.mb * CM, ml = s.page.ml * CM, mr = s.page.mr * CM;
        return { W, H, mt, mb, ml, mr, bodyW: W - ml - mr, bodyH: H - mt - mb };
    }

    const fam = f => `"${f}", ${/times|georgia|garamond|cambria/i.test(f) ? '"Times New Roman", Times, serif' : 'Arial, Helvetica, sans-serif'}`;
    /** CSS that makes the preview (and the measuring box) follow the style. */
    function css(s) {
        const g = geom(s), E = s.el;
        const r = (sel, e, more) => `${sel}{font-family:${fam(e.font)};font-size:${e.size}px;font-weight:${e.b ? 700 : 400};font-style:${e.i ? 'italic' : 'normal'};color:${e.color};${more || ''}}`;
        const after = Number(s.after) || 0, lh = Number(s.line) || 1.5;
        return [
            `.sw-page{width:${g.W}px;height:${g.H}px;padding:${g.mt}px ${g.mr}px 0 ${g.ml}px}`,
            `.sw-page .pf{bottom:${Math.max(18, g.mb / 2 - 6)}px;font-family:${fam(E.body.font)}}`,
            `.sw-flow{width:${g.bodyW}px;line-height:${lh}}`,
            r('.sw-flow', E.body),
            `.sw-flow .blk{padding-bottom:${after}px;text-align:${s.align === 'left' ? 'left' : 'justify'}}`,
            r('.sw-flow .h1', E.h1, `padding:${after}px 0 ${after + 2}px`), r('.sw-flow .h2', E.h2, `padding:${after}px 0 ${after}px`),
            r('.sw-flow .cn', E.cn, `padding:${after + 4}px 0 ${after}px`), r('.sw-flow .bl', E.bl, `padding-bottom:${Math.max(2, after / 2)}px`),
            r('.sw-flow .cap', E.cap, 'text-align:left'), r('.sw-flow .ref', E.ref),
            '.sw-flow .bl.tight{padding-bottom:' + Math.max(2, after / 2) + 'px}',
            // as specific as the .blk rule above, so these win over the body alignment
            '.sw-flow .blk.ttl,.sw-flow .blk.clab{text-align:center}',
            '.sw-flow .blk.h1,.sw-flow .blk.h2,.sw-flow .blk.cn,.sw-flow .blk.cap,.sw-flow .blk.ref,.sw-flow .blk.toc{text-align:left}',
            `.sw-flow sub,.sw-flow sup{font-size:${(E.body.size * 0.7).toFixed(1)}px}`
        ].join('\n');
    }

    /**
     * Colours of the spectrum / procedure link buttons. '' keeps the designed look (navy button, blue text link);
     * a chosen colour fills the button (text white or near-black, whichever reads better) and colours the text link,
     * darkened when needed so it stays readable on white paper.
     */
    const LINK_DEFAULT = { bg: '#1f2f86', tx: '#ffffff', ink: '#1d4ed8', hover: '#2a3fb0', bd: '#18246a' };
    const LINK_PRESETS = [['', 'Navy (default)', '#1f2f86'], ['#a16207', 'LogiDFT gold', '#a16207'], ['#1d4ed8', 'Blue', '#1d4ed8'], ['#0f766e', 'Teal', '#0f766e'],
        ['#15803d', 'Green', '#15803d'], ['#9f1239', 'Maroon', '#9f1239'], ['#6d28d9', 'Violet', '#6d28d9'], ['#111827', 'Black', '#111827']];
    function linkColors(c) {
        const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim());
        if (!m) return Object.assign({}, LINK_DEFAULT);
        const rgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
        const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
        const mix = (h, t, k) => { const a = rgb(h.replace('#', '')), b = rgb(t.replace('#', '')); return toHex(a.map((v, i) => v + (b[i] - v) * k)); };
        const lum = h => { const [r, g, b] = rgb(h.replace('#', '')).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const con = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        const bg = '#' + m[1].toLowerCase();
        const tx = con(bg, '#ffffff') >= con(bg, '#111111') ? '#ffffff' : '#111111';
        let ink = bg, n = 0; while (con(ink, '#ffffff') < 4.5 && n++ < 16) ink = mix(ink, '#000000', 0.1);
        return { bg, tx, ink, hover: mix(bg, tx === '#ffffff' ? '#ffffff' : '#000000', 0.15), bd: mix(bg, '#000000', 0.22) };   // bd: the 1px border, as on the app's buttons
    }

    SIW.style = { ELEMENTS, FONTS, PAGES, PRESETS, preset, upgrade, geom, css, CM, linkColors, LINK_PRESETS };
})(typeof window !== 'undefined' ? window : globalThis);
