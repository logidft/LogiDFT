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
            `.sw-flow sub,.sw-flow sup{font-size:${(E.body.size * 0.7).toFixed(1)}px}`
        ].join('\n');
    }

    SIW.style = { ELEMENTS, FONTS, PAGES, PRESETS, preset, upgrade, geom, css, CM };
})(typeof window !== 'undefined' ? window : globalThis);
