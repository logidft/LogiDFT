/* LogiDFT 2.0 - button colour (accent) picker.
 * The design system's gold stays the default: with no choice saved nothing on the page changes.
 * A chosen colour is stored in this browser only (localStorage) and applied through CSS variables
 * plus css/logidft-accent.css, which is active only while <html data-accent> is set.
 * Exported Word / PDF / SI pages are not affected: they use their own Style settings. */
(function (root) {
    'use strict';
    const doc = root.document, html = doc.documentElement, KEY = 'logidft2.accent';
    const DEFAULT = '#facc15';
    const PRESETS = [
        { c: '#facc15', name: 'LogiDFT gold (default)' },
        { c: '#3b82f6', name: 'Blue' },
        { c: '#14b8a6', name: 'Teal' },
        { c: '#22c55e', name: 'Green' },
        { c: '#f97316', name: 'Orange' },
        { c: '#f43f5e', name: 'Rose' },
        { c: '#8b5cf6', name: 'Violet' },
        { c: '#94a3b8', name: 'Slate' }
    ];
    const VARS = ['--gold', '--bl', '--bl2', '--or', '--sw-acc', '--sw-sel', '--acc', '--acc-hi', '--acc-bd', '--acc-tx', '--acc-ink', '--acc-soft'];

    const norm = s => { const m = /^#?([0-9a-f]{6})$/i.exec(String(s || '').trim()); return m ? '#' + m[1].toLowerCase() : null; };
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
    const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const textOn = fill => contrast(fill, '#14171c') >= contrast(fill, '#ffffff') ? '#14171c' : '#ffffff';
    const isLight = () => html.getAttribute('data-theme') === 'light';

    function saved() { try { return norm(root.localStorage.getItem(KEY)); } catch (e) { return null; } }

    function apply(c) {
        c = norm(c);
        if (!c || c === DEFAULT) {   // the designed look: remove every override
            html.removeAttribute('data-accent');
            VARS.forEach(v => html.style.removeProperty(v));
            return;
        }
        const light = isLight();
        // light pages need a darker fill and ink so white text and thin lines stay readable
        let fill = c;
        if (light) { let n = 0; while (contrast(fill, '#ffffff') < 4.5 && n++ < 16) fill = mix(fill, '#000000', 0.1); }
        let ink = light ? fill : c;
        if (!light) { let n = 0; while (contrast(ink, '#14171c') < 4.5 && n++ < 12) ink = mix(ink, '#ffffff', 0.12); }
        const tx = light ? '#ffffff' : textOn(fill);   // as the design: dark text on the fill in dark mode, white in light mode
        const set = {
            '--acc': fill, '--acc-hi': mix(fill, tx === '#ffffff' ? '#000000' : '#ffffff', 0.16), '--acc-bd': mix(fill, '#000000', 0.22),
            '--acc-tx': tx, '--acc-ink': ink, '--acc-soft': light ? mix(fill, '#ffffff', 0.82) : mix(fill, '#14171c', 0.82),
            '--gold': ink, '--bl': fill, '--or': ink, '--sw-acc': ink,
            '--bl2': light ? mix(fill, '#000000', 0.1) : mix(fill, '#14171c', 0.78),
            '--sw-sel': 'rgba(' + rgb(fill).join(',') + ',.13)'
        };
        Object.keys(set).forEach(k => html.style.setProperty(k, set[k]));
        html.setAttribute('data-accent', c);
    }
    function choose(c) {
        c = norm(c) || DEFAULT;
        try { if (c === DEFAULT) root.localStorage.removeItem(KEY); else root.localStorage.setItem(KEY, c); } catch (e) { /* private mode: applies for this visit */ }
        apply(c);
        syncPanel();
    }
    const current = () => saved() || DEFAULT;

    // ---- apply as early as possible (this file loads in <head>), then follow the light / dark switch
    apply(saved());
    try { new root.MutationObserver(() => apply(saved())).observe(html, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) { /* old browser */ }

    // ---- the picker
    let panel = null, btn = null;
    function syncPanel() {
        if (!panel) return;
        const c = current();
        panel.querySelectorAll('[data-acc]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.acc === c)));
        const inp = panel.querySelector('input[type=color]'); if (inp) inp.value = c;
        const cus = panel.querySelector('.acc-custom'); if (cus) cus.classList.toggle('on', !PRESETS.some(p => p.c === c));
        const rs = panel.querySelector('[data-acc-reset]'); if (rs) rs.disabled = c === DEFAULT;
    }
    function build() {
        panel = doc.createElement('div');
        panel.className = 'acc-pop'; panel.id = 'accentPop'; panel.hidden = true;
        panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Button colour');
        panel.innerHTML = '<div class="acc-h">Button colour</div>' +
            '<div class="acc-sw">' + PRESETS.map(p => `<button type="button" class="acc-dot" data-acc="${p.c}" title="${p.name}" aria-label="${p.name}" style="--c:${p.c}"></button>`).join('') + '</div>' +
            '<label class="acc-custom"><input type="color" value="' + current() + '" aria-label="Custom colour"><span>Custom colour…</span></label>' +
            '<div class="acc-demo"><span class="btn pri">Primary</span><span class="seg"><button type="button" class="on" tabindex="-1">On</button><button type="button" tabindex="-1">Off</button></span></div>' +
            '<button type="button" class="mini" data-acc-reset>Reset to LogiDFT Gold</button>';
        doc.body.appendChild(panel);
        panel.addEventListener('click', e => {
            const d = e.target.closest('[data-acc]'); if (d) { choose(d.dataset.acc); return; }
            if (e.target.closest('[data-acc-reset]')) choose(DEFAULT);
        });
        panel.querySelector('input[type=color]').addEventListener('input', e => choose(e.target.value));
        doc.addEventListener('mousedown', e => { if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) close(); });
        doc.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { close(); btn.focus(); } });
        root.addEventListener('resize', () => { if (!panel.hidden) place(); });
        syncPanel();
    }
    function place() {
        const r = btn.getBoundingClientRect(), w = panel.offsetWidth || 230;
        panel.style.top = Math.round(r.bottom + 6) + 'px';
        panel.style.left = Math.round(Math.max(8, Math.min(root.innerWidth - w - 8, r.right - w))) + 'px';
    }
    function open() { if (!panel) build(); panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); syncPanel(); place(); const on = panel.querySelector('[aria-pressed=true]') || panel.querySelector('[data-acc]'); if (on) on.focus(); }
    function close() { if (panel) panel.hidden = true; if (btn) btn.setAttribute('aria-expanded', 'false'); }
    function wire() {
        btn = doc.getElementById('accentBtn'); if (!btn) return;
        btn.addEventListener('click', e => { e.stopPropagation(); if (panel && !panel.hidden) close(); else open(); });
    }
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', wire); else wire();

    // the theme switch in the top bar: tell screen readers whether dark is on (the theme itself is set elsewhere)
    function syncThemeSwitch() {
        const dark = doc.documentElement.getAttribute('data-theme') !== 'light';
        doc.querySelectorAll('.thsw[role=switch]').forEach(b => b.setAttribute('aria-checked', String(dark)));
    }
    new MutationObserver(syncThemeSwitch).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', syncThemeSwitch); else syncThemeSwitch();

    root.LogiDFT = root.LogiDFT || {};
    root.LogiDFT.accent = { apply, choose, current, PRESETS, DEFAULT };
})(window);
