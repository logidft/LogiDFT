/* LogiDFT start screen: four workspace cards shown when the app opens.
   Clicking a card opens that workspace through the existing workspace switch.
   Clicking the LogiDFT logo in the top bar shows the start screen again. */
(function (root) {
    'use strict';
    const doc = root.document;

    function el() { return doc.getElementById('startScreen'); }
    function isOpen() { const s = el(); return !!s && !s.hidden; }

    function show() {
        const s = el(); if (!s) return;
        s.hidden = false;
        doc.documentElement.classList.add('start-open');
        const first = s.querySelector('.st-card');
        if (first) root.requestAnimationFrame(() => first.focus({ preventScroll: true }));
    }
    function hide() {
        const s = el(); if (!s) return;
        s.hidden = true;
        doc.documentElement.classList.remove('start-open');
    }
    function open(mode) {
        hide();
        const b = doc.querySelector('.modesw [data-mode="' + mode + '"]');
        if (b) b.click();
    }

    doc.addEventListener('click', e => {
        const c = e.target.closest && e.target.closest('#startScreen [data-open]');
        if (c) { open(c.getAttribute('data-open')); return; }
        const logo = e.target.closest && e.target.closest('#topbar .logo');
        if (logo && !isOpen()) show();
    });
    doc.addEventListener('keydown', e => {
        if (!isOpen()) return;
        if (e.key === 'Escape') { e.preventDefault(); hide(); return; }
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            const cards = Array.from(el().querySelectorAll('.st-card'));
            const i = cards.indexOf(doc.activeElement);
            const n = i < 0 ? 0 : (i + (e.key === 'ArrowRight' ? 1 : cards.length - 1)) % cards.length;
            cards[n].focus(); e.preventDefault();
        }
    });
    // Files dragged onto the start screen: get out of the way so the open workspace takes them.
    doc.addEventListener('dragenter', e => {
        if (!isOpen() || !e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
        hide();
    }, true);

    const logo = doc.querySelector('#topbar .logo');
    if (logo) {
        logo.setAttribute('role', 'button');
        logo.setAttribute('tabindex', '0');
        logo.setAttribute('title', 'Start screen');
        logo.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(); } });
    }

    root.LogiDFT = root.LogiDFT || {};
    root.LogiDFT.start = { show, hide, open, isOpen };
    if (el() && !el().hidden) doc.documentElement.classList.add('start-open');
    root.addEventListener('load', () => { if (isOpen()) { const f = el().querySelector('.st-card'); if (f && !el().contains(doc.activeElement)) f.focus({ preventScroll: true }); } });
})(window);
