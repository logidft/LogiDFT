/*
 * LogiDFT SI Writer - the workspace: outline (left), page preview (centre), inspector (right).
 * Lives in index.html as a third workspace next to Analyse and Builder. Everything stays in this browser.
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT, doc = root.document;
    if (!doc || !NS || !NS.SIW || !NS.SIW.model) return;
    const SIW = NS.SIW, F = SIW.fmt, M = SIW.model, K = SIW.checks, C = SIW.chem, X = SIW.spectra;
    const $ = (s, c) => (c || doc).querySelector(s);
    const $$ = (s, c) => Array.from((c || doc).querySelectorAll(s));
    const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const has = v => v !== undefined && v !== null && String(v).trim() !== '';
    const ic = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

    const S = { P: null, sel: { kind: 'meta' }, tab: 'edit', zoom: 1, built: false, issues: [], saveT: 0, prevT: 0, search: '', collapsed: new Set(), pageOf: {}, saveWarned: false, aids: {}, aidN: 0, unmatched: [], styleEl: 'bl', items: [] };

    // ------------------------------------------------------------------ helpers
    function toast(msg, kind) {
        const t = $('#toast'); if (!t) return;
        t.textContent = msg;
        t.className = 'toast' + (kind === 'error' ? ' err' : kind === 'ok' ? ' ok' : '');
        t.hidden = false;
        clearTimeout(S.toastT); S.toastT = setTimeout(() => { t.hidden = true; }, kind === 'error' ? 7000 : 3800);
    }
    function download(text, name, type) {
        const url = URL.createObjectURL(new Blob([text], { type: type || 'application/json' }));
        const a = doc.createElement('a'); a.href = url; a.download = name; doc.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
    }
    const P = () => S.P;
    const selCompound = () => (S.sel.kind === 'compound' ? M.compoundById(P(), S.sel.cid) : null);
    const findBlock = bid => { for (const s of P().sections) { const b = s.blocks.find(x => x.id === bid); if (b) return { s, b }; } return null; };
    const selKey = () => (S.sel.kind === 'compound' ? 'c:' + S.sel.cid : S.sel.kind === 'section' || S.sel.kind === 'refs' ? 's:' + S.sel.sid : S.sel.kind === 'block' ? 'b:' + S.sel.bid : S.sel.kind);
    const nextId = () => {
        const c = selCompound(), ids = P().compounds.map(x => x.id);
        const m = c && /^(\d+)([a-z])$/.exec(c.id);
        if (m) { for (let k = m[2].charCodeAt(0) + 1; k <= 122; k++) { const id = m[1] + String.fromCharCode(k); if (!ids.includes(id)) return id; } }
        for (let n = 1; ; n++) if (!ids.includes('new' + n)) return 'new' + n;
    };

    // path get / set on plain objects: "data.h1.peaks.2.shift"
    function getPath(o, path) { return path.split('.').reduce((x, k) => (x === undefined || x === null ? x : x[k]), o); }
    function setPath(o, path, v) { const ks = path.split('.'), last = ks.pop(); const t = ks.reduce((x, k) => x[k], o); t[last] = v; }

    // ------------------------------------------------------------------ saving
    // ------------------------------------------------------------------ undo / redo
    // The project (text and settings; pictures are kept in IndexedDB) is saved as a snapshot after every change: an action
    // at once, typing after a short pause, so a burst of typing is one step. The last 100 steps are kept in memory.
    const H = { undo: [], redo: [], cur: null, timer: 0, label: '', blobs: [], applying: false };
    const snap = () => JSON.stringify(P());
    function histReset() { clearTimeout(H.timer); H.timer = 0; H.undo = []; H.redo = []; H.blobs = []; H.label = ''; H.cur = S.P ? snap() : null; histButtons(); }
    function histCapture() {
        clearTimeout(H.timer); H.timer = 0;
        if (!S.P) return;
        const j = snap();
        if (H.applying || H.cur === null) { H.cur = j; H.blobs = []; return; }
        if (j === H.cur) { histButtons(); return; }
        H.undo.push({ json: H.cur, label: H.label || 'the last change', blobs: H.blobs });
        H.cur = j; H.blobs = []; H.label = ''; H.redo = [];
        let size = H.undo.reduce((n, e) => n + e.json.length, 0);
        while (H.undo.length > 100 || (size > 60e6 && H.undo.length > 1)) size -= H.undo.shift().json.length;
        histButtons();
    }
    /** A picture changed in place (turned, trimmed): its old and new contents go with the step, so undo puts it back. */
    function histBlob(id, before, after) { H.blobs.push({ id, before, after }); }
    function histApply(toRedo) {
        if (H.timer) histCapture();
        const from = toRedo ? H.redo : H.undo, to = toRedo ? H.undo : H.redo;
        const e = from.pop();
        if (!e) { toast(toRedo ? 'Nothing to redo.' : 'Nothing to undo.'); return; }
        to.push({ json: H.cur, label: e.label, blobs: e.blobs });
        e.blobs.forEach(b => { const v = toRedo ? b.after : b.before; if (v) SIW.store.put(b.id, v).catch(() => {}); });
        const p = M.upgrade(JSON.parse(e.json));
        S.P = p;
        if (S.sel.kind === 'compound' && !M.compoundById(p, S.sel.cid)) S.sel = { kind: 'meta' };
        if ((S.sel.kind === 'section' || S.sel.kind === 'refs') && !p.sections.some(x => x.id === S.sel.sid)) S.sel = { kind: 'meta' };
        if (S.sel.kind === 'block' && !findBlock(S.sel.bid)) S.sel = { kind: 'meta' };
        H.applying = true; S.keepScroll = true;
        try { changed(true); } finally { H.applying = false; }
        H.cur = snap();
        histButtons();
        toast((toRedo ? 'Redone: ' : 'Undone: ') + e.label, 'ok');
    }
    const undo = () => histApply(false), redo = () => histApply(true);
    function histButtons() {
        const u = $('#siwMain [data-sw="undo"]'), r = $('#siwMain [data-sw="redo"]'); if (!u || !r) return;
        const lu = H.undo.length ? H.undo[H.undo.length - 1].label : (H.timer ? H.label || 'typing' : ''), lr = H.redo.length ? H.redo[H.redo.length - 1].label : '';
        u.disabled = !H.undo.length && !H.timer; r.disabled = !H.redo.length;
        u.title = lu ? `Undo: ${lu} (Ctrl+Z)` : 'Undo (Ctrl+Z)'; r.title = lr ? `Redo: ${lr} (Ctrl+Y)` : 'Redo (Ctrl+Y)';
    }
    /** What the next step will be called in the Undo button, from the field typed in or the button clicked. */
    function histLabelFrom(t) {
        if (!t || H.label) return;
        const who = S.sel && S.sel.kind === 'compound' ? ` of ${S.sel.cid}` : '';
        if (t.dataset && t.dataset.b) {
            const lt = t.closest('label') && t.closest('label').querySelector('.lt');
            const lab = (lt ? lt.textContent : '') || t.getAttribute('aria-label') || t.dataset.b.split('|').pop();
            H.label = `${t.type === 'checkbox' ? 'changing' : 'editing'} “${lab.replace(/\s+/g, ' ').trim()}”${who}`;
        } else if (t.dataset && t.dataset.sw) H.label = `“${(t.textContent || t.title || t.dataset.sw).replace(/\s+/g, ' ').replace(/…$/, '').trim()}”`;
    }

    function changed(structural) {
        if (!H.applying) { if (structural) histCapture(); else { clearTimeout(H.timer); H.timer = setTimeout(histCapture, 700); histButtons(); } }
        clearTimeout(S.saveT);
        S.saveT = setTimeout(() => { if (!M.save(P()) && !S.saveWarned) { S.saveWarned = true; toast('This browser did not let the SI Writer save its data (storage full or blocked). Use Save Project to keep a copy.', 'error'); } }, 400);
        if (structural) renderAll(); else soft();
    }
    /** HPLC / IR / other spectra sections follow the spectra in the project (made and taken away automatically). */
    function syncSpectra() {
        if (M.syncSpectraSections(P()) && S.sel && S.sel.kind === 'section' && !P().sections.some(x => x.id === S.sel.sid)) S.sel = { kind: 'meta' };
    }
    function soft() {
        syncSpectra();
        S.issues = K.all(P());
        renderOutline(); renderTabs(); renderInlineIssues(); renderHeader();
        clearTimeout(S.prevT); S.prevT = setTimeout(renderPreview, 180);
    }
    function renderAll() {
        syncSpectra();
        S.issues = K.all(P());
        renderHeader(); renderOutline(); renderPreview(); renderInspector();
    }

    // ------------------------------------------------------------------ layout
    function build() {
        if (S.built) return;
        S.built = true;
        const main = $('#siwMain');
        main.innerHTML = `
  <aside class="sw-col sw-left" aria-label="Outline">
    <div class="sw-rail"><button type="button" class="bptog" data-sw="tog-outline" title="Show the outline" aria-label="Show the outline" aria-expanded="false"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9.5 4v16"/></svg></button><span>Outline</span></div>
    <div class="sw-ph">Outline<span class="r"><button type="button" class="sw-bt sm" data-sw="add-compound" title="Add a compound to the selected section">+ Compound</button><button type="button" class="bptog" data-sw="tog-outline" title="Hide the outline" aria-label="Hide the outline" aria-expanded="true"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9.5 4v16"/></svg></button></span></div>
    <div class="sw-search"><input type="search" id="swSearch" placeholder="Search compounds, data, text…  (Ctrl+K)" aria-label="Search the outline" title="Every word must appear: try “3a CDCl3”, “Pd(OAc)2”, “doublet 7.26”. Enter opens the next match, Esc clears."><span id="swSearchN" class="sw-mini" aria-live="polite"></span></div>
    <div class="sw-tree" id="swTree" role="tree" aria-label="Sections and compounds"></div>
    <div class="sw-legend"><span><i style="background:#22c55e"></i>procedure</span><span><i style="background:#38bdf8"></i>data complete</span><span><i style="background:#c084fc"></i>spectra</span><span><i style="background:#f59e0b"></i>needs attention</span></div>
    <div class="sw-stats" id="swStats"></div>
  </aside>
  <section class="sw-col sw-mid" aria-label="Page preview">
    <div class="sw-ctb">
      <button type="button" class="sw-bt sm sw-ur" data-sw="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3"/></svg></button><button type="button" class="sw-bt sm sw-ur" data-sw="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3"/></svg></button><span class="sw-hsep" aria-hidden="true"></span>
      <button type="button" class="sw-bt sm" data-sw="zoom-out" title="Zoom out (Ctrl + mouse wheel)" aria-label="Zoom out">−</button><span id="swZoom" class="sw-mini">100%</span><button type="button" class="sw-bt sm" data-sw="zoom-in" title="Zoom in (Ctrl + mouse wheel)" aria-label="Zoom in">+</button>
      <button type="button" class="sw-bt sm" data-sw="zoom-fit" title="Fit the page width">Fit</button>
      <span class="r"><span id="swPageInfo" class="sw-mini"></span><button type="button" class="sw-bt sm" data-sw="page-prev" title="Previous page" aria-label="Previous page">◀</button><button type="button" class="sw-bt sm" data-sw="page-next" title="Next page" aria-label="Next page">▶</button></span>
    </div>
    <div class="sw-pages" id="swPages" tabindex="-1"></div>
    <div class="sw-measure" aria-hidden="true"><div class="sw-flow" id="swMeasure"></div></div>
  </section>
  <aside class="sw-col sw-right" aria-label="Inspector">
    <div class="sw-tabs" role="tablist" id="swTabs"></div>
    <div class="sw-ins" id="swIns"></div>
  </aside>
  <dialog class="dlg sw-dlg" id="swPasteDlg" aria-label="Paste a peak list">
    <h3 style="margin:0 0 6px">Paste a peak list</h3>
    <p class="sw-mini" style="margin:0 0 8px">From MestReNova (multiplet report), ChemDraw or a paper, for example<br><code>1H NMR (400 MHz, Chloroform-d) δ 7.26 (d, J = 8.4 Hz, 2H), 2.43 – 2.10 (m, 3H)</code></p>
    <textarea id="swPasteText" aria-label="Peak list text"></textarea>
    <div class="sw-row" style="justify-content:flex-end;margin-top:8px"><button type="button" class="sw-bt" data-sw="paste-cancel">Cancel</button><button type="button" class="sw-bt pri" data-sw="paste-apply">Read Peaks</button></div>
  </dialog>
  <input type="file" id="swOpen" accept=".json,.docx,application/json,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden>
  <input type="file" id="swRefFile" accept=".ris,.enw,.bib,.xml,.nbib,.txt" multiple hidden>`;
        bind();
        let off = false; try { off = root.localStorage.getItem('logidft-siw-outline') === 'off'; } catch (e) { /* private mode */ }
        if (off) setOutline(true);
    }

    /** Hides the outline to a slim rail (the page preview gets the room) or shows it again; remembered in this browser. */
    function setOutline(hide) {
        const m = $('#siwMain'); if (!m) return;
        m.classList.toggle('sw-noout', !!hide);
        $$('#siwMain [data-sw="tog-outline"]').forEach(b => b.setAttribute('aria-expanded', hide ? 'false' : 'true'));
        try { root.localStorage.setItem('logidft-siw-outline', hide ? 'off' : 'on'); } catch (e) { /* private mode */ }
        const r = m.querySelector(hide ? '.sw-rail .bptog' : '.sw-ph .bptog');
        if (r && doc.activeElement && doc.activeElement.closest && doc.activeElement.closest('[data-sw="tog-outline"]')) r.focus();
    }

    function renderHeader() {
        const t = $('#swTitle'); if (!t) return;
        const p = P();
        const pages = S.pageCount ? ` · ${S.pageCount} pages` : '';
        t.textContent = (p.meta.title || 'Untitled SI') + pages + ` · ${p.compounds.length} compound${p.compounds.length === 1 ? '' : 's'}`;
    }

    // ------------------------------------------------------------------ outline
    // ------------------------------------------------------------------ outline search: every word must appear somewhere in the item
    const plain = t => String(t || '').replace(/\\([*^_])/g, '\u0001$1').replace(/\{\{[^}]*\}\}|\*\*|[*^_{}]/g, '').replace(/\u0001(.)/g, '$1');
    /** Lines "C  1.23 -0.45 0.67" (or "6 1.23 …") of a coordinates block. */
    const coordRows = t => String(t || '').split(/\n/).map(l => l.trim().split(/[\s,;]+/)).filter(r => r.length >= 4 && r.slice(-3).every(x => /^-?\d+(\.\d+)?$/.test(x))).map(r => [r.slice(0, r.length - 3).join(' '), ...r.slice(-3)]);
    function compoundHaystack(c) {
        const d = c.data || {}, parts = [['ID', c.id], ['name', c.name], ['formula', c.formula], ['procedure', plain(c.procedure)], ['appearance', c.appearance], ['note', c.note]];
        const nmr = k => d[k] && (d[k].peaks || []).length ? `(${d[k].freq} MHz, ${d[k].solvent}) δ ` + (d[k].peaks || []).map(x => [x.shift + (x.shift2 ? '–' + x.shift2 : ''), x.mult, x.J && x.J.length ? 'J = ' + [].concat(x.J).join(', ') : '', x.n ? x.n + 'H' : ''].filter(Boolean).join(' ')).join(', ') : '';
        parts.push(['¹H NMR', nmr('h1')], ['¹³C NMR', nmr('c13')], ['¹⁹F NMR', nmr('f19')], ['³¹P NMR', nmr('p31')]);
        if (d.hrms) parts.push(['HRMS', [d.hrms.source, d.hrms.formula, d.hrms.adduct, d.hrms.found].join(' ')]);
        if (d.tlc) parts.push(['TLC', [d.tlc.eluent, d.tlc.ratio, d.tlc.rf, d.tlc.stain].join(' ')]);
        if (d.er && d.er.ratio) parts.push(['er', [d.er.ratio, d.er.method, d.er.column, d.er.eluent].join(' ')]);
        if (d.ir) parts.push(['IR', (d.ir.bands || []).join(' ')]);
        if (d.mp) parts.push(['mp', [d.mp.lo, d.mp.hi, d.mp.solvent].join(' ')]);
        parts.push(['other data', d.other], ['spectra', (c.spectra || []).map(x => x.file + ' ' + (x.caption || '')).join(' ')]);
        return parts;
    }
    const qWords = q => q.toLowerCase().split(/\s+/).filter(Boolean);
    function hitWhere(parts, words) {
        const all = parts.map(x => String(x[1] || '')).join(' ').toLowerCase();
        if (!words.every(w => all.includes(w))) return null;
        const head = parts.slice(0, 3).map(x => String(x[1] || '').toLowerCase()).join(' ');
        if (words.every(w => head.includes(w))) return { where: '' };
        const rest = words.filter(w => !head.includes(w));
        const hit = parts.slice(3).find(x => rest.some(w => String(x[1] || '').toLowerCase().includes(w)));
        if (!hit) return { where: '' };
        const t = String(hit[1]), i = t.toLowerCase().indexOf(rest.find(w => t.toLowerCase().includes(w)));
        return { where: hit[0], snip: (i > 18 ? '…' : '') + t.slice(Math.max(0, i - 18), i + 40).replace(/\s+/g, ' ') };
    }
    const mark = (html, words) => !words.length ? html : html.replace(/(<[^>]*>)|([^<]+)/g, (m, tag, txt) => tag || txt.replace(new RegExp('(' + words.map(w => esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi'), '<mark>$1</mark>'));
    function rowsForOutline() {
        const p = P(), rows = [], words = qWords(S.search), q = words.length > 0;
        const match = (...t) => !q || words.every(w => t.some(x => String(x || '').toLowerCase().includes(w)));
        const snip = h => h && h.where ? `<span class="sw-hit">${esc(h.where)}: ${mark(esc(h.snip), words)}</span>` : '';
        S.hits = 0;
        if (match('title page', p.meta.title, p.meta.authors)) rows.push({ key: 'meta', d: 0, hit: q, html: `<span class="car"></span><span class="num"></span><span class="nm">${mark('Title page', words)}</span>` });
        if (match('table of contents')) rows.push({ key: 'toc', d: 0, hit: q, html: `<span class="car"></span><span class="num"></span><span class="nm">${mark('Table of Contents', words)}</span><span class="swtag">auto</span>` });
        p.sections.forEach((s, si) => {
            const open = !S.collapsed.has(s.id) || q;
            const secHit = q && match(s.title);
            const kids = [];
            let sub = 0;
            s.blocks.forEach(b => {
                if (b.type === 'compound') {
                    const c = M.compoundById(p, b.cid); if (!c) return;
                    const h = q && !secHit ? hitWhere(compoundHaystack(c), words) : { where: '' };
                    if (!h) return;
                    const st = K.status(p, c, S.issues);
                    const dots = `<span class="sw-dots" aria-hidden="true"><i class="p ${st.procedure}"></i><i class="d ${st.data}"></i><i class="s ${st.spectra}"></i></span>`;
                    kids.push({ key: 'c:' + c.id, bid: b.id, sid: s.id, d: 1, drag: true, hit: q && !secHit, label: `${c.id} ${c.name}`, html: `<span class="cid">${mark(esc(c.id || '?'), words)}</span><span class="nm">${mark(esc(c.name || 'unnamed compound'), words)}${snip(h)}</span>${dots}` });
                } else if (b.type === 'h2') {
                    sub++;
                    if (secHit || match(b.text)) kids.push({ key: 'b:' + b.id, bid: b.id, sid: s.id, d: 1, drag: true, hit: q && !secHit, html: `<span class="num">${si + 1}.${sub}</span><span class="nm">${mark(esc(b.text || 'Sub-heading'), words)}</span>` });
                } else if (b.type === 'gp') {
                    if (secHit || match(b.title, plain(b.text))) kids.push({ key: 'b:' + b.id, bid: b.id, sid: s.id, d: 1, drag: true, hit: q && !secHit, html: `<span class="num">GP</span><span class="nm">${mark(esc(b.title || 'General procedure'), words)}${q && !match(b.title) ? snip(hitWhere([['', ''], ['', ''], ['', ''], ['text', plain(b.text)]], words)) : ''}</span>` });
                } else if (b.type === 'coords') {
                    const n = coordRows(b.text).length;
                    if (secHit || match('coordinates')) kids.push({ key: 'b:' + b.id, bid: b.id, sid: s.id, d: 1, drag: true, hit: q && !secHit, cls: 'dim', html: `<span class="num">⌖</span><span class="nm">Coordinates (${n} atom${n === 1 ? '' : 's'})</span>` });
                } else if (b.type === 'fig' || b.type === 'table') {
                    const label = b.type === 'fig' ? `Figure${(b.imgs || []).length > 1 ? ` (${b.imgs.length} pictures)` : ''}` : `Table ${(b.rows || []).length} × ${Math.max(0, ...(b.rows || []).map(r => r.cells.reduce((a, c) => a + (c.span || 1), 0)))}`;
                    const words2 = plain(b.cap) + ' ' + (b.rows || []).map(r => r.cells.map(c => plain(c.t)).join(' ')).join(' ');
                    if (secHit || match(label, words2)) kids.push({ key: 'b:' + b.id, bid: b.id, sid: s.id, d: 1, drag: true, hit: q && !secHit, cls: 'dim', html: `<span class="num">${b.type === 'fig' ? '▣' : '▦'}</span><span class="nm">${esc(label)}${has(b.cap) ? ' · ' + mark(esc(plain(b.cap).slice(0, 60)), words) : ''}</span>` });
                } else if (secHit || match(plain(b.text))) {
                    const t = plain(b.text), lo = t.toLowerCase(), i = q ? Math.max(0, lo.indexOf(words[0]) - 20) : 0;
                    kids.push({ key: 'b:' + b.id, bid: b.id, sid: s.id, d: 1, drag: true, hit: q && !secHit, cls: 'dim', html: `<span class="num">¶</span><span class="nm">${mark(esc(((i ? '…' : '') + t.slice(i, i + 80)) || 'Empty paragraph'), words)}</span>` });
                }
            });
            if (s.kind === 'refs' && q && !secHit) p.references.forEach((r, i) => { if (match(r.text, r.doi)) kids.push({ key: 's:' + s.id, sid: s.id, d: 1, hit: true, cls: 'dim', html: `<span class="num">${esc(refLabel(i + 1))}</span><span class="nm">${mark(esc(r.text.slice(0, 90)), words)}</span>` }); });
            const tag = s.kind === 'refs' ? `<span class="swtag">${p.references.length}</span>` : M.isSpecKind(s.kind) ? '<span class="swtag">auto</span>' : s.kind === 'dft' ? '<span class="swtag">from Analyse</span>' : '';
            if (!q || kids.length || secHit) {
                rows.push({ key: 's:' + s.id, sid: s.id, d: 0, cls: 'sec', sec: true, open, hit: secHit, html: `<span class="car">${s.blocks.length ? (open ? '▼' : '▶') : ''}</span><span class="num">${si + 1}</span><span class="nm">${mark(esc(s.title), words)}</span>${tag}` });
                if (open) rows.push(...kids);
            }
        });
        S.hits = rows.filter(r => r.hit).length;
        return rows;
    }
    function renderOutline() {
        const tree = $('#swTree'); if (!tree) return;
        const rows = rowsForOutline(), cur = selKey();
        const focusKey = doc.activeElement && doc.activeElement.closest && doc.activeElement.closest('#swTree') ? doc.activeElement.dataset.key : null;
        tree.innerHTML = rows.map(r => `<div class="sw-tr ${r.cls || ''}${r.hit ? ' hit' : ''}${r.key === cur ? ' sel' : ''}" role="treeitem" style="--d:${r.d}" data-key="${esc(r.key)}"${r.bid ? ` data-bid="${esc(r.bid)}"` : ''}${r.sid ? ` data-sid="${esc(r.sid)}"` : ''}${r.sec ? ` aria-expanded="${r.open}"` : ''} aria-selected="${r.key === cur}" tabindex="${r.key === cur ? 0 : -1}"${r.drag ? ' draggable="true"' : ''}>${r.html}</div>`).join('')
            || `<div class="sw-empty">Nothing matches “${esc(S.search.trim())}”.<br>The search looks in IDs, names, formulas, procedures, NMR/HRMS/TLC/IR data, spectra file names, paragraphs and references.</div>`;
        const cnt = $('#swSearchN'); if (cnt) cnt.textContent = S.search.trim() ? `${S.hits} match${S.hits === 1 ? '' : 'es'}` : '';
        if (!tree.querySelector('[tabindex="0"]')) { const f = tree.querySelector('.sw-tr'); if (f) f.tabIndex = 0; }
        if (focusKey) { const r = tree.querySelector(`[data-key="${CSS.escape(focusKey)}"]`); if (r) r.focus(); }
        const p = P(), st = $('#swStats');
        const errs = S.issues.filter(i => i.level === 'error').length, warns = S.issues.filter(i => i.level === 'warn').length;
        const nSp = p.compounds.reduce((n, c) => n + (c.spectra || []).length, 0);
        st.innerHTML = `<b>${p.compounds.length}</b> compounds · <b>${nSp}</b> spectra · <b>${p.references.length}</b> references · ${errs ? `<span class="sw-errc">${errs} error${errs === 1 ? '' : 's'}</span>` : '<span class="sw-ok">no errors</span>'}${warns ? ` · <span class="sw-warnc">${warns} warning${warns === 1 ? '' : 's'}</span>` : ''}`;
    }

    function select(sel, opts) {
        S.sel = sel;
        // the Spectra and Style tabs stay open while you move through the outline
        if (!['edit', 'spectra', 'style', 'review'].includes(S.tab) && !(opts && opts.keepTab)) S.tab = 'edit';
        renderOutline(); renderTabs(); renderInspector(); markPreviewSelection(!(opts && opts.scroll === false));
    }
    function selFromKey(key, row) {
        if (key === 'meta' || key === 'toc') return { kind: key };
        if (key.startsWith('c:')) return { kind: 'compound', cid: key.slice(2) };
        if (key.startsWith('b:')) { const f = findBlock(key.slice(2)); return f ? { kind: 'block', bid: f.b.id, sid: f.s.id } : { kind: 'meta' }; }
        if (key.startsWith('s:')) { const s = P().sections.find(x => x.id === key.slice(2)); return s && s.kind === 'refs' ? { kind: 'refs', sid: s.id } : { kind: 'section', sid: key.slice(2) }; }
        return { kind: 'meta' };
    }

    function moveBlock(bid, target) {
        // target: { beforeBid } or { sid } (append)
        const from = findBlock(bid); if (!from) return;
        if (target.beforeBid === bid) return;
        from.s.blocks.splice(from.s.blocks.indexOf(from.b), 1);
        if (target.beforeBid) { const t = findBlock(target.beforeBid); if (t) { t.s.blocks.splice(t.s.blocks.indexOf(t.b), 0, from.b); changed(true); return; } }
        const s = P().sections.find(x => x.id === target.sid) || from.s;
        s.blocks.push(from.b);
        changed(true);
    }

    // ------------------------------------------------------------------ preview: document items
    // kind: what the block is (Word paragraph type and style element); el: the Style tab element it uses
    const EL_OF = { pc: 'body', dftp: 'body', dftcap: 'cap', dftbl: 'bl', dftfig: 'body', dftname: 'body', dftrows: 'body', dftco: 'body', table: 'body', p: 'body', ttl: 'body', toc: 'body', toc2: 'body', space: 'body', h1: 'h1', h2: 'h2', cn: 'cn', bl: 'bl', blc: 'bl', cap: 'cap', img: 'cap', ref: 'ref', ph: 'body' };
    const CLS_OF = { pc: 'blk clab', dftp: 'blk dftp', dftcap: 'blk dftcap', dftbl: 'blk dftbl', dftfig: 'blk dftfig', dftname: 'blk dftname', dftrows: 'blk dftrows', dftco: 'blk dftco', table: 'blk dfttabw', p: 'blk', ttl: 'blk ttl', toc: 'blk toc', toc2: 'blk toc toc2', space: 'sp', h1: 'blk h1', h2: 'blk h2', cn: 'blk cn', bl: 'blk bl tight', blc: 'blk bl cont', cap: 'blk cap', img: 'blk img', ref: 'blk ref', ph: 'blk', fig: 'blk fig', trow: 'blk trow', tcap: 'blk cap tcap' };
    const aid = anchor => { if (!anchor) return ''; if (!S.aids[anchor]) S.aids[anchor] = 'swa' + (++S.aidN); return S.aids[anchor]; };
    const style = () => P().style;
    const geom = () => SIW.style.geom(style());

    function viewLinks(c) {
        const st = P().settings, sp = c.spectra || [];
        if (!sp.length || st.linkMode === 'none') return '';
        const cls = st.linkLook === 'text' ? 'sw-lk sw-vt' : 'sw-lk sw-vb';
        const a = (s, label) => `<a class="${cls}" data-link="spectrum:${esc(s.id)}" href="#${aid('spectrum:' + s.id)}">${esc(label)}</a>`;
        if (st.linkMode === 'one') return ' ' + a(sp[0], X.linkLabel(st, ''));
        // HPLC traces (racemic and enantioenriched) share one "View HPLC" link, to the first trace shown (the racemate)
        const hp = sp.filter(s => M.isHPLC(s.type)), hpFirst = hp.find(s => s.type === 'hplcrac') || hp[0];
        const seen = {};
        return ' ' + sp.map(s => {
            if (M.isHPLC(s.type)) return s === hp[0] ? a(hpFirst, X.linkLabel(st, 'hplc')) : '';
            seen[s.type] = (seen[s.type] || 0) + 1; return a(s, X.linkLabel(st, s.type) + (sp.filter(x => x.type === s.type).length > 1 ? ' ' + seen[s.type] : ''));
        }).filter(Boolean).join(' ');
    }
    // ------------------------------------------------------------------ figures and tables (also imported from Word)
    /** Pictures side by side at their own size (points), scaled down to the text width. */
    /** The size a picture is printed at (points = px on the page): the width / height set for it, else its own size. */
    const picW = im => Number(im.dw) > 0 ? Number(im.dw) : (im.w || 100), picH = im => Number(im.dh) > 0 ? Number(im.dh) : (im.h || 100);
    function figLayout(imgs, scale, maxW) {
        const G = geom(), avail = maxW || G.bodyW, gap = 10, list = (imgs || []).filter(Boolean);
        const tw = list.reduce((a, im) => a + picW(im), 0) + gap * Math.max(0, list.length - 1);
        const sc = Math.min(1, avail / (tw || 1)) * Math.min(1, Number(scale) || 1);
        return list.map(im => ({ id: im.id, w: Math.max(4, Math.round(picW(im) * sc)), h: Math.max(4, Math.round(picH(im) * sc)), ole: im.ole }));
    }
    // gap: points between pictures (and below the row, vb); without it the older fixed spacing applies
    const picHTML = (L, alt, gap, vb) => L.map((im, i) => { const u = SIW.store.url(im.id), m = gap === undefined ? '' : `;margin:0 0 ${vb || 0}px ${i ? gap : 0}px`; return u ? `<img src="${u}" alt="${esc(alt || 'Figure')}" style="width:${im.w}px;height:${im.h}px${m}">` : `<span class="sw-noimg" style="display:inline-flex;width:${im.w}px;height:${im.h}px${m}">picture missing</span>`; }).join('');
    const FIG_GAPS = [[6, 'Small (6 pt)'], [12, 'Medium (12 pt)'], [20, 'Large (20 pt)'], [30, 'Extra large (30 pt)']];
    /** Rows of at most perRow pictures; every picture fits an equal slot of the text width, so rows line up. */
    function figRows(b) {
        const G = geom(), n = Math.max(1, Math.min(3, Number(b.perRow) || 3)), gap = Number(b.gap) >= 0 ? Number(b.gap) : 12;
        const slot = (G.bodyW - 1 - gap * (n - 1)) / n, sc0 = Math.min(1, Number(b.scale) || 1), list = (b.imgs || []).filter(Boolean), rows = [];
        for (let i = 0; i < list.length; i += n) rows.push(list.slice(i, i + n).map(im => { const w = picW(im), h = picH(im), sc = Math.min(1, slot / w) * sc0; return { id: im.id, w: Math.max(4, Math.floor(w * sc)), h: Math.max(4, Math.floor(h * sc)), ole: im.ole }; }));
        return { rows, gap };
    }
    // a figure still waiting for its picture keeps its caption on the page
    const noPic = (k, g, b, refNum) => [{ k, kind: 'ph', html: '<span class="swph">Figure without a picture: select it and choose one.</span>' }]
        .concat(has(b.cap) ? [{ k, g, kind: 'cap', html: F.toHTML(F.richText(b.cap, { refNumber: refNum })) }] : []);
    function figItems(k, b, refNum, extra) {
        const out = [], g = 'fg:' + (b.id || k);
        if (b.perRow) {
            const R = figRows(b);
            if (!R.rows.length) return noPic(k, g, b, refNum);
            R.rows.forEach((L, ri) => {
                const last = ri === R.rows.length - 1;
                out.push(Object.assign({ k, g, kind: 'fig', imgs: L, gap: R.gap, rowGap: last ? 0 : R.gap, keepNext: !last || has(b.cap), html: picHTML(L, plain(b.cap), R.gap, last ? 0 : R.gap) }, extra || {}));
            });
            if (has(b.cap)) out.push({ k, g, kind: 'cap', html: F.toHTML(F.richText(b.cap, { refNumber: refNum })) });
            return out;
        }
        const L = figLayout(b.imgs, b.scale);
        if (!L.length) return noPic(k, g, b, refNum);
        out.push(Object.assign({ k, g, kind: 'fig', imgs: L, keepNext: has(b.cap), html: picHTML(L, plain(b.cap)) }, extra || {}));
        if (has(b.cap)) out.push({ k, g, kind: 'cap', html: F.toHTML(F.richText(b.cap, { refNumber: refNum })) });
        return out;
    }
    const cssColour = v => typeof v === 'string' && /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(v.trim()) ? v.trim() : '';
    function tableItems(k, b, refNum) {
        const G = geom(), W = G.bodyW, rows = b.rows || [], n = Math.max(1, ...rows.map(r => r.cells.reduce((a, c) => a + (c.span || 1), 0)));
        let cols = (b.cols || []).slice(0, n); if (cols.length !== n || cols.some(x => !(x > 0))) cols = Array(n).fill(1 / n);
        const sum = cols.reduce((a, x) => a + x, 0); cols = cols.map(x => x / sum);
        const colg = `<colgroup>${cols.map(x => `<col style="width:${(x * 100).toFixed(2)}%">`).join('')}</colgroup>`;
        const out = [];
        if (has(b.cap)) out.push({ k, kind: 'tcap', keepNext: true, html: F.toHTML(F.richText(b.cap, { refNumber: refNum })) });
        if (!rows.length) { out.push({ k, kind: 'ph', html: '<span class="swph">Empty table.</span>' }); return out; }
        let ci0;
        rows.forEach((r, ri) => {
            ci0 = 0;
            const cells = r.cells.map(c => {
                const span = c.span || 1, cw = cols.slice(ci0, ci0 + span).reduce((a, x) => a + x, 0) * W - 10; ci0 += span;
                const L = figLayout(c.imgs, 1, cw);
                const txt = has(c.t) ? F.toHTML(F.richText(c.t, { refNumber: refNum })) : '';
                // colours and alignment go into a style attribute: only a hex colour and a known keyword get through (a project file is untrusted)
                return { span, fill: cssColour(c.fill), color: cssColour(c.color), align: ['left', 'center', 'right', 'justify'].includes(c.align) ? c.align : 'center', vm: !!c.vm, imgs: L, html: (L.length ? `<div class="tpic">${picHTML(L, 'Table picture')}</div>` : '') + txt };
            });
            const td = cells.map(c => `<td${c.span > 1 ? ` colspan="${c.span}"` : ''} class="${c.vm ? 'vm' : ''}" style="text-align:${c.align}${c.fill ? `;background:${c.fill}` : ''}${c.color ? `;color:${c.color}` : ''}">${c.vm ? '' : c.html}</td>`).join('');
            out.push({ k, kind: 'trow', tid: b.id, thead: !!r.h, g: 'tb:' + b.id, cols, cells, keepNext: !!r.h && ri + 1 < rows.length,
                html: `<table class="swt${ri && !(r.h && !rows[ri - 1].h) ? ' cont' : ''}${r.h ? ' th' : ''}">${colg}<tr>${td}</tr></table>` });
        });
        return out;
    }
    function compoundItems(p, c, refNum) {
        const k = 'c:' + c.id, g = 'g:' + c.id, out = [];
        const exists = id => !!M.compoundById(p, id);
        const mark = runs => runs.map(r => (r.link && r.link.kind === 'compound' && !exists(r.link.id) ? Object.assign({}, r, { cls: 'bad' }) : r));
        out.push({ k, g, kind: 'cn', keepNext: true, anchor: 'compound:' + c.id, html: has(c.head) && !has(c.name) ? F.toHTML(F.richText(c.head)) : `${esc(c.name || 'Unnamed compound')} (${esc(c.id)})` });
        (c.figs || []).forEach((fg, i) => out.push(...figItems(k, Object.assign({ id: c.id + ':' + i }, fg), refNum, { g, keepNext: true })));
        const links = viewLinks(c);
        if (has(c.procedure)) {
            const parts = String(c.procedure).split(/\n{2,}/).filter(x => x.trim());
            parts.forEach((t, i) => out.push({ k, g, kind: 'p', ed: `proc:${c.id}:${i}`, html: F.toHTML(mark(F.richText(t.trim(), { refNumber: refNum, product: F.productRuns(c) }))) + (i === parts.length - 1 ? links : '') }));
        }
        else out.push({ k, g, kind: links ? 'p' : 'ph', ed: `proc:${c.id}:0`, html: '<span class="swph">Procedure not written yet.</span>' + links });
        const d = c.data, bullets = [
            // melting point, TLC, optical rotation and enantiomeric ratio first, then the spectra data
            F.mpRuns(d.mp), F.tlcRuns(d.tlc), F.rotationRuns(d.rot), F.erRuns(d.er),
            F.nmrRuns('h1', d.h1), F.nmrRuns('c13', d.c13), F.nmrRuns('f19', d.f19), F.nmrRuns('p31', d.p31),
            F.nmrRuns('b11', d.b11), F.nmrRuns('si29', d.si29), F.irRuns(d.ir), F.hrmsRuns(d.hrms, C), F.eaRuns(d.ea, C, c.formula),
            has(d.other) ? F.richText(d.other, { refNumber: refNum }) : null
        ].filter(Boolean);
        bullets.forEach(r => out.push({ k, g, kind: 'bl', html: F.toHTML(r) }));
        if (c.known) {
            const sup = (c.refs || []).map(id => { const n = refNum(id); return `<a class="sw-lk sw-lk-ref" data-link="ref:${esc(id)}" href="#${aid('ref:' + id)}"><sup>${n === null ? '?' : n}</sup></a>`; }).join('<sup>,</sup>');
            out.push({ k, g, kind: 'blc', html: `The characterization data matched the reported values.${sup}` });
        }
        out[out.length - 1].last = true;
        return out;
    }

    function spectraItems(p, s) {
        const st = p.settings, G = geom(), out = [];
        const per = Number(st.perPage) === 1 ? 1 : 2;
        const maxH = per === 1 ? G.bodyH - 90 : G.bodyH / 2 - 62;
        let first = true;
        // each kind of spectrum goes to its own section when there is one (HPLC racemate first); the spectra section keeps the rest
        const kinds = new Set(p.sections.map(x => x.kind)), hp = s.kind === 'hplc';
        const home = t => { const k = M.specKind(t); return kinds.has(k) ? k : 'spectra'; };
        const mine = c => { const L = (c.spectra || []).filter(sp => home(sp.type) === s.kind); return hp ? L.filter(x => x.type === 'hplcrac').concat(L.filter(x => x.type !== 'hplcrac')) : L; };
        M.orderedCompounds(p).forEach(c => mine(c).forEach(sp => {
            const k = 'c:' + c.id, g = 'sp:' + sp.id;
            const cap = has(sp.caption) ? F.toHTML(F.richText(sp.caption)) : X.caption(X.captionTemplate(st, sp.type), sp, c, F);
            const back = st.backLink ? ` <a class="sw-lk ${st.linkLook === 'text' ? 'sw-vt' : 'sw-vb'}" data-link="compound:${esc(c.id)}" href="#${aid('compound:' + c.id)}">${esc(st.backLabel || 'View Procedure')}</a>` : '';
            out.push({ k, g, kind: 'cap', keepNext: true, breakBefore: per === 1 && !first, anchor: 'spectrum:' + sp.id, html: cap + back });
            const sc = Math.min(G.bodyW / (sp.w || 1), maxH / (sp.h || 1));
            const w = Math.round((sp.w || 1) * sc), h = Math.round((sp.h || 1) * sc), u = SIW.store.url(sp.id);
            out.push({ k, g, kind: 'img', sid: sp.id, w, h, ole: sp.ole, html: u ? `<img src="${u}" alt="${esc(X.TYPES[sp.type] ? X.TYPES[sp.type].label : 'Spectrum')} of ${esc(c.id)}" style="width:${w}px;height:${h}px">` : `<div class="sw-noimg" style="width:${w}px;height:${h}px">picture missing</div>` });
            first = false;
        }));
        if (!out.length) out.push({ k: 's:' + s.id, kind: 'ph', html: hp ? '<span class="swph">No HPLC traces yet. Add them in the Spectra tab (for example 1c_HPLC.png, 1c_rac_HPLC.png).</span>' : s.kind !== 'spectra' ? '<span class="swph">No spectra of this kind yet.</span>' : '<span class="swph">No spectra yet. Open the Spectra tab and drop the files (for example 1c_1H.png, 1c_13C.pdf).</span>' });
        return out;
    }

    // ------------------------------------------------------------------ DFT section (from the Analyse workspace)
    const svgSize = svg => {
        const vb = /viewBox="[\d.\-]+ [\d.\-]+ ([\d.]+) ([\d.]+)"/.exec(svg || ''), inch = / width="([\d.]+)in" height="([\d.]+)in"/.exec(svg || '');
        return inch ? { w: +inch[1] * 72, h: +inch[2] * 72 } : vb ? { w: +vb[1], h: +vb[2] } : null;
    };
    /** Element ids inside an SVG made unique (gradients, clip paths): the same drawing also sits, hidden, in Analyse. */
    let svgSeq = 0;
    const uniqSvg = svg => {
        const pre = 'sw' + (++svgSeq).toString(36) + '_';
        return String(svg).replace(/\bid="([^"]+)"/g, (m, id) => `id="${pre}${id}"`).replace(/url\(#([^)]+)\)/g, (m, id) => `url(#${pre}${id})`).replace(/(xlink:)?href="#([^"]+)"/g, (m, x, id) => `${x || ''}href="#${pre}${id}"`);
    };
    /**
     * The DFT section exactly as Analyse's SI tab lays it out (and exports it to Word): Arial 11 pt, methods on an 18 pt line,
     * 9 pt bold caption, 10 pt table, 13 pt lines 8 pt apart, the structure at the top right of its block. The SI Writer's
     * Style tab does not restyle it (dftx).
     */
    function dftItems(p, s) {
        const k = 's:' + s.id, A = NS.AnalyseSI;
        if (p.settings.dftFromAnalyse === false) return [];
        const src = A && A.preview ? A.preview() : null;
        if (!src) return [{ k, kind: 'ph', html: '<span class="swph">No calculations loaded in the Analyse workspace. Load the frequency and single-point logs there and this section fills itself: methods, energy profile, energies and coordinates.</span>' }];
        const m = src.m, G = geom(), out = [], x = { dftx: true };
        // text widths in Arial 11 pt, to see whether the structure fits beside the energies (Analyse's page is wider than A4)
        const cx = (dftItems.cv = dftItems.cv || doc.createElement('canvas')).getContext('2d'); cx.font = '11px Arial, Helvetica, sans-serif';
        const tw = t => cx.measureText(String(t || '')).width;
        if (m.methods) m.methods.split(/\n+/).filter(t => t.trim()).forEach(t => out.push(Object.assign({ k, kind: 'dftp', html: esc(t) }, x)));
        if (src.figureSvg) {
            const sz = svgSize(src.figureSvg) || { w: 600, h: 360 };
            const w = Math.round(G.bodyW), h = Math.round(w * sz.h / sz.w);   // full text width, as Analyse's preview and PDF
            out.push(Object.assign({ k, kind: 'dftfig', w, h, keepNext: !!m.caption, html: `<div class="dftsvg" style="width:${w}px;height:${h}px">${uniqSvg(src.figureSvg)}</div>` }, x));
        }
        if (m.caption) out.push(Object.assign({ k, kind: 'dftcap', html: esc(m.caption) }, x));
        if (m.spRows.length) {
            out.push(Object.assign({ k, kind: 'dftbl', keepNext: true, html: 'Single-point energies' }, x));
            out.push(Object.assign({ k, kind: 'table', head: m.spHead, rows: m.spRows, html: `<table class="dfttab"><thead><tr>${m.spHead.map(t => `<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>${m.spRows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` }, x));
        }
        if (m.blocks.length) out.push(Object.assign({ k, kind: 'dftbl', keepNext: true, html: esc(m.coordTitle) }, x));
        m.blocks.forEach((b, i) => {
            const g = 'dft:' + i, row = (l, v) => `<div class="dr"><span class="dl">${esc(l)}</span><span>${esc(v)}</span></div>`;
            const ps = b.svg ? svgSize(b.svg) : null;
            out.push(Object.assign({ k, g, kind: 'dftname', keepNext: true, html: esc(b.name) }, x));
            const lines = [{ t: b.imag }, { l: b.energy[0], v: b.energy[1], w: 'e' }].concat(b.rows.map(r => ({ l: r[0], v: r[1] + (r[2] || '') })));
            // the structure floats at the top right, beside the energies, as in Analyse; when the page is too narrow for that
            // it is made up to a quarter smaller, and failing that it goes beside the coordinates (always room there)
            let top = null, side = null;
            if (ps) {
                const widest = Math.max(tw(b.imag), 115.2 + tw(b.energy[1]), ...b.rows.map(r => 244.8 + tw(r[1] + (r[2] || ''))));
                const avail = G.bodyW - widest - 8, f = Math.min(1, avail / ps.w);
                if (f >= 0.75) top = { w: ps.w * f, h: ps.h * f }; else side = ps;
            }
            const picHTML = q => `<div class="dftpic" style="width:${Math.round(q.w)}px;height:${Math.round(q.h)}px">${uniqSvg(b.svg)}</div>`;
            out.push(Object.assign({ k, g, kind: 'dftrows', keepNext: true, block: b, lines, dots: m.dots, sidx: i, pic: top,
                html: (top ? picHTML(top) : '') + `<div class="dr">${esc(b.imag)}</div>` + `<div class="dr e"><span class="dl">${esc(b.energy[0])}</span><span>${esc(b.energy[1])}</span></div>`
                    + b.rows.map(r => row(r[0], r[1] + (r[2] || ''))).join('')
                    + `<div class="ddots">${m.dots}</div><div class="dcc">Cartesian Coordinates</div><div class="ddots">${m.dots}</div>` }, x));
            for (let j = 0; j < b.coords.length; j += 12) {
                const part = b.coords.slice(j, j + 12), last = j + 12 >= b.coords.length;
                const sp = j === 0 && side ? side : null;
                out.push(Object.assign({ k, g: j === 0 ? g : undefined, kind: 'dftco', coords: part, endBlock: last, sidx: i, pic: sp, html: (sp ? picHTML(sp) : '') + `<div class="dco">${part.map(c => `<span class="a">${esc(c[0])}</span><span>${c[1]}</span><span>${c[2]}</span><span>${c[3]}</span>`).join('')}</div>` }, x));
            }
        });
        return out;
    }

    function documentItems() {
        const p = P(), items = [], E = style().el;
        const refNum = id => M.refNumber(p, id);
        // title page
        const t = (html, size, bold) => items.push({ k: 'meta', kind: 'ttl', size, bold: !!bold, css: `font-size:${size}px;font-weight:${bold ? 700 : 400}`, html });
        items.push({ k: 'meta', kind: 'space', h: 110, html: '' });
        t('Supporting Information', E.body.size + 5); t('for', E.body.size + 1);
        t(esc(p.meta.title || 'Title of the paper'), E.body.size + 6, true);
        t(esc(p.meta.authors || 'Authors'), E.body.size + 1.5);
        items.push({ k: 'meta', kind: 'space', h: 50, html: '' });
        if (p.meta.affiliation) t(esc(p.meta.affiliation), E.body.size);
        if (p.meta.email) t('Email: ' + esc(p.meta.email), E.body.size);
        // table of contents
        items.push({ k: 'toc', kind: 'h1', breakBefore: true, anchor: 'toc', html: 'Table of Contents' });
        // sections and their subheadings (compound entries and spectrum captions are not listed)
        p.sections.forEach((s, i) => {
            items.push({ k: 's:' + s.id, kind: 'toc', target: 'section:' + s.id, html: `<span>${i + 1}. ${esc(s.title)}</span><span class="dots"></span><span class="nopr" data-pga="section:${esc(s.id)}">S?</span>` });
            let sub = 0;
            s.blocks.forEach(b => { if (b.type !== 'h2') return; sub++; items.push({ k: 's:' + s.id, kind: 'toc2', target: 'block:' + b.id, html: `<span>${i + 1}.${sub} ${esc(b.text || '')}</span><span class="dots"></span><span class="nopr" data-pga="block:${esc(b.id)}">S?</span>` }); });
        });
        // sections
        p.sections.forEach((s, si) => {
            const n = si + 1, sk = 's:' + s.id;
            items.push({ k: sk, kind: 'h1', breakBefore: si === 0 || style().sectionBreak, keepNext: true, anchor: 'section:' + s.id, ed: 'sec:' + s.id, html: `${n}. ${esc(s.title)}` });
            if (s.kind === 'refs') {
                if (!p.references.length) items.push({ k: sk, kind: 'ph', html: '<span class="swph">No references yet. Select this section to add them.</span>' });
                p.references.forEach((r, i) => items.push({ k: sk, kind: 'ref', anchor: 'ref:' + r.id, html: `${esc(refLabel(i + 1))}&nbsp;&nbsp;${F.toHTML(F.richText(r.text))}${r.doi ? ` DOI: ${esc(r.doi)}` : ''}` }));
                return;
            }
            if (M.isSpecKind(s.kind)) { items.push(...spectraItems(p, s)); return; }
            const dft = s.kind === 'dft' ? dftItems(p, s) : null;
            let sub = 0;
            s.blocks.forEach(b => {
                if (b.type === 'compound') { const c = M.compoundById(p, b.cid); if (c) items.push(...compoundItems(p, c, refNum)); return; }
                const k = 'b:' + b.id;
                if (b.type === 'h2') { sub++; items.push({ k, kind: 'h2', keepNext: true, anchor: 'block:' + b.id, ed: 'h2:' + b.id, html: `${n}.${sub} ${esc(b.text || '')}` }); return; }
                if (b.type === 'fig') { items.push(...figItems(k, b, refNum)); return; }
                if (b.type === 'table') { items.push(...tableItems(k, b, refNum)); return; }
                if (b.type === 'coords') {   // Cartesian coordinates: the compact layout of the DFT section
                    const rows = coordRows(b.text);
                    for (let j = 0; j < rows.length; j += 4) { const part = rows.slice(j, j + 4); items.push({ k, kind: 'dftco', coords: part, html: `<div class="dco">${part.map(c => `<span class="a">${esc(c[0])}</span><span>${esc(c[1])}</span><span>${esc(c[2])}</span><span>${esc(c[3])}</span>`).join('')}</div>` }); }
                    if (!rows.length) items.push({ k, kind: 'ph', html: '<span class="swph">No coordinates</span>' });
                    return;
                }
                if (b.type === 'gp') { items.push({ k, kind: 'p', anchor: 'block:' + b.id, ed: 'gp:' + b.id, html: `<b>${esc(b.title || 'General Procedure')}:</b> ${F.toHTML(F.richText(b.text, { refNumber: refNum }))}` }); return; }
                items.push(has(b.text) ? { k, kind: b.align === 'center' ? 'pc' : 'p', keepNext: b.align === 'center', ed: 'blk:' + b.id, html: F.toHTML(F.richText(b.text, { refNumber: refNum })) } : { k, kind: 'ph', ed: 'blk:' + b.id, html: '<span class="swph">Empty paragraph</span>' });
            });
            if (!s.blocks.length && !s.kind) items.push({ k: sk, kind: 'ph', html: '<span class="swph">Empty section.</span>' });
            if (dft) items.push(...dft);
        });
        // internal links point at the bookmark ids, so they also work in the printed PDF; a link to something that is not
        // in the document (a compound mentioned but not entered, a missing reference) stays plain text: no dead link
        const anchors = new Set(items.map(it => it.anchor).filter(Boolean));
        items.forEach(it => {
            it.html = it.html.replace(/<a class="([^"]*)" data-link="(compound|ref|spectrum):([^"]*)" href="#[^"]*">([\s\S]*?)<\/a>/g, (m, cls, kd, id, inner) =>
                (anchors.has(kd + ':' + id) ? `<a class="${cls}" data-link="${kd}:${id}" href="#${aid(kd + ':' + id)}">${inner}</a>` : `<span class="sw-nolink" title="Not in this document">${inner}</span>`));
        });
        return items;
    }
    const blockAttrs = it => {
        const cls = CLS_OF[it.kind] + (it.dftx ? ' dftx' : '') + (it.endBlock ? ' dftend' : '') + (it.last ? ' last' : '');
        return `class="${cls}"${it.css ? ` style="${it.css}"` : it.kind === 'space' ? ` style="height:${it.h}px"` : ''}`;
    };

    /** Lays the items out on pages (whole blocks; a compound entry and a spectrum with its caption are kept together when they fit). */
    /** Heights of the items on a page. A block's height depends only on its own markup, the page style and, for a table
     *  row, whether a non-row block follows it (CSS: .trow:has(+ .blk:not(.trow))), so heights are remembered and only new
     *  or changed blocks are measured: typing in one entry of a long SI measures that entry, not the whole document. */
    const heightMemo = { sig: '', map: new Map() };
    function measureHeights(items) {
        const meas = $('#swMeasure'), G = geom(), tag = doc.getElementById('swStyleCss');
        const sig = [G.W, G.H, G.bodyW, G.bodyH, tag ? tag.textContent : ''].join('|');
        if (heightMemo.sig !== sig || heightMemo.map.size > 20000) { heightMemo.sig = sig; heightMemo.map = new Map(); }
        const attrs = items.map(blockAttrs);
        const keys = items.map((it, i) => attrs[i] + '\u0001' + it.html + (it.kind === 'trow' ? '\u0001' + (i + 1 < items.length && items[i + 1].kind !== 'trow' ? 1 : 0) : ''));
        const hs = keys.map(k => heightMemo.map.get(k));
        const todo = []; hs.forEach((h, i) => { if (h === undefined) todo.push(i); });
        if (todo.length) {
            // each block to measure, followed by its next block when that decides the row's height
            const want = new Set(todo), parts = [], at = [];
            let last = -1;
            todo.forEach(i => {
                if (i <= last) return;
                parts.push(`<div ${attrs[i]}>${items[i].html}</div>`); at.push(i); last = i;
                if (items[i].kind === 'trow' && i + 1 < items.length && !want.has(i + 1)) { parts.push(`<div ${attrs[i + 1]}>${items[i + 1].html}</div>`); at.push(-1); last = i + 1; }
            });
            meas.innerHTML = parts.join('');
            const els = meas.children;
            at.forEach((i, j) => { if (i >= 0) { hs[i] = els[j].getBoundingClientRect().height; heightMemo.map.set(keys[i], hs[i]); } });
            meas.innerHTML = '';
        }
        return hs;
    }

    function paginate(items) {
        const BODY_H = geom().bodyH;
        const hs = measureHeights(items);
        const groupH = {};
        items.forEach((it, i) => { if (it.g) groupH[it.g] = (groupH[it.g] || 0) + hs[i]; });
        const pages = [[]]; let used = 0;
        const newPage = () => { if (pages[pages.length - 1].length) { pages.push([]); used = 0; } };
        const heads = {};   // table id -> its header rows, repeated at the top of a new page
        items.forEach((it, i) => {
            const h = hs[i];
            if (it.breakBefore) newPage();
            // a spectrum with its caption, a table or a DFT block is kept on one page when it fits; a compound entry flows on
            // from the previous one and may continue on the next page (its name is kept with its first lines)
            if (it.g && !it.g.startsWith('g:') && (i === 0 || items[i - 1].g !== it.g)) { const gh = groupH[it.g]; if (gh <= BODY_H && used + gh > BODY_H) newPage(); }
            if (it.keepNext && it.g && it.g.startsWith('g:') && (i === 0 || !items[i - 1].keepNext || items[i - 1].g !== it.g)) {
                // the start of a compound entry (name, structure, first paragraph) moves to the next page as one piece
                let chain = 0, j = i;
                while (j < items.length && items[j].g === it.g) { chain += hs[j]; if (!items[j].keepNext) break; j++; }
                if (chain <= BODY_H && used + chain > BODY_H) newPage();
            } else if (it.keepNext && i + 1 < items.length && used + h + Math.min(hs[i + 1], 60) > BODY_H) newPage();
            if (used + h > BODY_H) newPage();
            if (it.tid) {
                if (it.thead) (heads[it.tid] = heads[it.tid] || []).push(i);
                else if (!used && heads[it.tid]) heads[it.tid].forEach(j => { pages[pages.length - 1].push(Object.assign({}, items[j], { anchor: undefined, rep: true, html: items[j].html.replace('class="swt', 'class="swt rep') })); used += hs[j]; });
            }
            pages[pages.length - 1].push(it); used += h;
        });
        return pages;
    }

    function applyStyleCSS() {
        let tag = doc.getElementById('swStyleCss');
        if (!tag) { tag = doc.createElement('style'); tag.id = 'swStyleCss'; doc.head.appendChild(tag); }
        let css = SIW.style.css(style()).split('\n').map(r => r.replace(/^\.sw-/, '.swmain .sw-').replace(/,\.sw-/g, ',.swmain .sw-')).join('\n')
            + '\n' + SIW.style.css(style()).split('\n').map(r => r.replace(/^\.sw-/, '#swPrint .sw-').replace(/,\.sw-/g, ',#swPrint .sw-')).join('\n');
        const lc = SIW.style.linkColors(P().settings.linkColor);
        const lk = sc => `${sc} .sw-flow a.sw-vb{background:${lc.bg};border-color:${lc.bd};color:${lc.tx}!important}${sc} .sw-flow a.sw-vb:hover{background:${lc.hover}}${sc} .sw-flow a.sw-vt{color:${lc.ink}}`;
        css += '\n' + lk('.swmain') + '\n' + lk('#swPrint');
        if (P().settings.backColor) {   // the back link ("View Procedure") in its own colour
            const bc = SIW.style.linkColors(P().settings.backColor);
            ['.swmain', '#swPrint'].forEach(sc => { css += `\n${sc} .sw-flow a.sw-lk.sw-vb[data-link^="compound:"]{background:${bc.bg};border-color:${bc.bd};color:${bc.tx}!important}${sc} .sw-flow a.sw-lk.sw-vb[data-link^="compound:"]:hover{background:${bc.hover}}${sc} .sw-flow a.sw-lk.sw-vt[data-link^="compound:"]{color:${bc.ink}}`; });
        }
        if (tag.textContent !== css) tag.textContent = css;
    }

    // Zoom without re-paginating; keeps the point at (cx, cy) in the preview still.
    function setZoom(z, cx, cy) {
        const host = $('#swPages'); if (!host) return;
        z = Math.max(0.4, Math.min(2, +(+z).toFixed(2)));
        const old = S.zoom; if (z === old) return;
        const r = host.getBoundingClientRect();
        const x = cx == null ? host.clientWidth / 2 : cx - r.left, y = cy == null ? host.clientHeight / 2 : cy - r.top;
        const ax = host.scrollLeft + x, ay = host.scrollTop + y, f = z / old;
        S.zoom = z;
        $$('.sw-page', host).forEach(pg => { pg.style.zoom = z; });
        $('#swZoom').textContent = Math.round(z * 100) + '%';
        host.scrollLeft = ax * f - x; host.scrollTop = ay * f - y;
        updatePageNav();
    }
    /** Puts the pages into the preview, replacing only the pages whose markup changed (the others, with their pictures, stay). */
    function putPages(host, html) {
        const old = S.pageHTML, kids = host.children;
        if (!old || S.pageHost !== host || kids.length !== old.length) { host.innerHTML = html.join(''); }
        else {
            const tpl = doc.createElement('template');
            html.forEach((h, i) => {
                if (i < old.length && old[i] === h) return;
                tpl.innerHTML = h;
                if (i < kids.length) host.replaceChild(tpl.content.firstElementChild, kids[i]); else host.appendChild(tpl.content.firstElementChild);
            });
            while (kids.length > html.length) host.removeChild(host.lastElementChild);
        }
        S.pageHTML = html; S.pageHost = host;
    }
    function renderPreview() {
        const host = $('#swPages'); if (!host || $('#siwMain').hidden) return;
        if (S.editing) { S.previewPending = true; return; }   // redrawn when the text being edited on the page is done
        applyStyleCSS();
        const scroll = host.scrollTop;
        const items = documentItems(), pages = paginate(items);
        const pageOf = {};
        pages.forEach((pg, i) => pg.forEach(it => { if (it.anchor && !(it.anchor in pageOf)) pageOf[it.anchor] = i + 1; }));
        S.pageOf = pageOf; S.pageCount = pages.length; S.items = items;
        const pre = esc(style().page.prefix), start = (Number(style().page.start) || 1) - 1;
        S.pageLabel = n => pre + (n + start);
        const html = pages.map((pg, i) => `<div class="sw-page" data-page="${i + 1}" style="zoom:${S.zoom}"><div class="sw-flow">${pg.map(it =>
            `<div ${blockAttrs(it)} data-k="${esc(it.k)}" data-el="${EL_OF[it.kind] || 'body'}"${it.anchor ? ` data-anchor="${esc(it.anchor)}" id="${aid(it.anchor)}"` : ''}${it.target ? ` data-goto="${esc(it.target)}"` : ''}${it.ed ? ` data-ed="${esc(it.ed)}"` : ''}>${it.html}</div>`).join('')}</div><div class="pf">${S.pageLabel(i + 1)}</div></div>`);
        putPages(host, html);
        $$('[data-pga]', host).forEach(e => { const n = pageOf[e.dataset.pga]; e.textContent = n ? S.pageLabel(n) : ''; });
        host.scrollTop = scroll;
        $('#swZoom').textContent = Math.round(S.zoom * 100) + '%';
        updatePageNav();
        renderHeader();
        markPreviewSelection(!!S.scrollNext); S.scrollNext = false;
        markStyleElement();
        if (S.tab === 'links' || (S.tab === 'spectra' && $('#swIns [data-pgof]'))) refreshPageRefs();
    }
    function currentPage() {
        const host = $('#swPages'), pages = $$('.sw-page', host); if (!pages.length) return 0;
        const top = host.getBoundingClientRect().top + 60;
        const i = pages.findIndex(pg => pg.getBoundingClientRect().bottom > top);
        return i < 0 ? pages.length : i + 1;
    }
    function updatePageNav() {
        const el = $('#swPageInfo'); if (!el) return;
        el.textContent = S.pageCount ? `Page ${S.pageLabel(currentPage())} / ${S.pageCount}` : '';
    }
    function goPage(n) {
        const host = $('#swPages'), pg = host.querySelector(`.sw-page[data-page="${Math.max(1, Math.min(S.pageCount, n))}"]`);
        if (pg) host.scrollBy({ top: pg.getBoundingClientRect().top - host.getBoundingClientRect().top - 16, behavior: 'instant' });
        updatePageNav();
    }
    function markPreviewSelection(scroll) {
        const host = $('#swPages'); if (!host) return;
        const key = selKey();
        $$('.is-sel', host).forEach(e => e.classList.remove('is-sel'));
        const els = $$(`[data-k="${CSS.escape(key)}"]`, host).filter(e => !e.classList.contains('toc') || key === 'toc');
        // the Style tab has its own highlight, but the pages still follow the outline
        if (S.tab !== 'style') { markComments(host); els.forEach(e => e.classList.add('is-sel')); }
        if (scroll && els.length) {
            const e = els[0], hr = host.getBoundingClientRect(), er = e.getBoundingClientRect();
            if (er.top < hr.top + 10 || er.top > hr.bottom - 60) host.scrollBy({ top: er.top - hr.top - 40, behavior: 'instant' });
        }
    }
    function markStyleElement() {
        const host = $('#swPages'); if (!host) return;
        $$('.sw-stysel', host).forEach(e => e.classList.remove('sw-stysel'));
        if (S.tab === 'style' && S.styleEl) $$(`[data-el="${S.styleEl}"]`, host).filter(e => !e.classList.contains('sp')).forEach(e => e.classList.add('sw-stysel'));
    }
    function jumpTo(anchor) {
        const host = $('#swPages');
        const e = host.querySelector(`[data-anchor="${CSS.escape(anchor)}"]`);
        if (!e) { toast('That link points to something that is not in the document.', 'error'); return; }
        const hr = host.getBoundingClientRect(), er = e.getBoundingClientRect();
        host.scrollBy({ top: er.top - hr.top - 30, behavior: 'instant' });
        e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash');
        if (e.dataset.k && e.dataset.k !== 'toc' && S.tab !== 'style') select(selFromKey(e.dataset.k), { scroll: false, keepTab: true });
        updatePageNav();
    }

    // ------------------------------------------------------------------ inspector
    const TABS = [['edit', ''], ['spectra', 'Spectra'], ['links', 'Links'], ['style', 'Style'], ['export', 'Export'], ['checks', 'Checks'], ['review', 'Review']];
    function editLabel() {
        const k = S.sel.kind;
        return k === 'compound' ? 'Compound' : k === 'meta' ? 'Title' : k === 'toc' ? 'Contents' : k === 'refs' ? 'References' : k === 'section' ? 'Section' : 'Text';
    }
    function renderTabs() {
        const t = $('#swTabs'); if (!t) return;
        const errs = S.issues.filter(i => i.level === 'error').length, warns = S.issues.filter(i => i.level === 'warn').length;
        const n = errs + warns, broken = brokenLinks().length;
        t.innerHTML = TABS.map(([k, l]) => {
            let label = k === 'edit' ? editLabel() : l;
            if (k === 'checks' && n) label += `<span class="cnt${errs ? ' err' : ''}">${n}</span>`;
            if (k === 'links' && broken) label += `<span class="cnt err">${broken}</span>`;
            if (k === 'review') { const nc = openComments().length; if (nc) label += `<span class="cnt">${nc}</span>`; }
            return `<button type="button" role="tab" aria-selected="${S.tab === k}" class="${S.tab === k ? 'on' : ''}" data-tab="${k}">${label}</button>`;
        }).join('');
    }
    function renderInspector() {
        renderTabs();
        const box = $('#swIns'); if (!box) return;
        const top = box.scrollTop;
        // keep the field being typed in (or tabbed to) focused across the rebuild
        const ae = doc.activeElement, fkey = ae && box.contains(ae) && ae.dataset ? (ae.dataset.b || (ae.id ? '#' + ae.id : '')) : '';
        let fsel = null; try { fsel = fkey && ae.selectionStart !== undefined ? [ae.selectionStart, ae.selectionEnd] : null; } catch (e) { fsel = null; }
        if (S.tab === 'checks') box.innerHTML = checksHTML();
        else if (S.tab === 'review') box.innerHTML = reviewHTML();
        else if (S.tab === 'spectra') box.innerHTML = spectraHTML();
        else if (S.tab === 'links') box.innerHTML = linksHTML();
        else if (S.tab === 'style') box.innerHTML = styleHTML();
        else if (S.tab === 'export') { box.innerHTML = exportHTML(); prefetchWord(); }
        else box.innerHTML = editHTML();
        renderInlineIssues();
        if (S.keepScroll) box.scrollTop = top;
        S.keepScroll = false;
        if (fkey) {
            const n = fkey[0] === '#' ? box.querySelector(fkey) : box.querySelector(`[data-b="${CSS.escape(fkey)}"]`);
            if (n) { n.focus({ preventScroll: true }); if (fsel) try { n.setSelectionRange(fsel[0], fsel[1]); } catch (e) { /* not a text field */ } }
        }
    }

    const inp = (bind, val, attrs) => `<input data-b="${esc(bind)}" value="${esc(val)}" ${attrs || ''}>`;
    const CHIRAL_COLUMNS = ['Daicel Chiralcel OD-H', 'Daicel Chiralcel OJ-H', 'Daicel Chiralcel OZ-H', 'Daicel Chiralpak AD-H', 'Daicel Chiralpak AS-H', 'Daicel Chiralpak IA', 'Daicel Chiralpak IB', 'Daicel Chiralpak IC', 'Daicel Chiralpak ID', 'Daicel Chiralpak IE', 'Daicel Chiralpak IF', 'Daicel Chiralpak IG', 'Daicel Chiralpak IH', 'Phenomenex Lux Cellulose-1', 'Phenomenex Lux Cellulose-2', 'Phenomenex Lux Amylose-1', 'Regis (S,S)-Whelk-O 1'];
    const fld = (label, bind, val, attrs, cls) => `<label class="${cls || ''}"><span class="lt">${label}</span>${inp(bind, val, attrs)}</label>`;
    const sel = (bind, val, opts, attrs) => `<select data-b="${esc(bind)}" ${attrs || ''}>${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
    const chk = (label, bind, on, attrs) => `<label><input type="checkbox" data-b="${esc(bind)}"${on ? ' checked' : ''} ${attrs || ''}> ${label}</label>`;
    const grp = (title, fields, body, right) => `<div class="sw-grp" data-grp="${fields}"><div class="gh">${title}<span class="r">${right || ''}</span></div><div class="gb">${body}<div class="sw-gi" data-f="${fields}"></div></div></div>`;
    const tokenBar = (target, withProduct) => {
        const p = P();
        return `<div class="sw-row" style="margin-top:5px">
          ${withProduct ? `<button type="button" class="sw-bt sm" data-sw="tok" data-t="${target}" data-v="{{product}}" title="Inserts: 3c as a colourless oil (24 mg, 0.15 mmol, 72%)">Product Clause</button>` : ''}
          <select data-sw-tok="${target}" data-kind="compound" aria-label="Insert a link to a compound"><option value="">Link compound…</option>${p.compounds.map(c => `<option value="${esc(c.id)}">${esc(c.id)} ${esc((c.name || '').slice(0, 30))}</option>`).join('')}</select>
          <select data-sw-tok="${target}" data-kind="ref" aria-label="Insert a citation"><option value="">Cite reference…</option>${p.references.map((r, i) => `<option value="${esc(r.id)}">${esc(refLabel(i + 1))} ${esc(r.text.slice(0, 40))}</option>`).join('')}</select>
        </div><p class="sw-help"><code>**bold**</code> <code>*italic*</code> <code>^{sup}</code> <code>_{sub}</code> · formulas such as CH2Cl2 or KMnO4 get subscripts automatically</p>`;
    };
    const nmrList = peaks => peaks.filter(p => has(p.shift)).map(p => F.plainText(F.xPeakRuns(p))).join(', ');

    function editHTML() {
        const p = P(), s = S.sel;
        if (s.kind === 'meta') return `${!p.compounds.length ? `<div class="sw-start" style="margin:6px auto 16px"><h3>Start your Supporting Information</h3>Fill in the title page here, then add sections and compounds from the outline.<br>Then drop the spectra files in the Spectra tab, check the Checks tab, and export from Export.<div class="sw-row"><button type="button" class="sw-bt pri" data-sw="add-compound">+ First Compound</button><button type="button" class="sw-bt" data-sw="open">Open Project…</button></div></div>` : ''}
          <div class="sw-ph" style="padding:0;border:0;height:24px">Title page</div>
          <div class="sw-fl" style="--c:1">${fld('Title of the paper', 'meta|title', p.meta.title)}${fld('Authors (mark the corresponding author with *)', 'meta|authors', p.meta.authors)}${fld('Affiliation', 'meta|affiliation', p.meta.affiliation)}${fld('Email of the corresponding author', 'meta|email', p.meta.email)}</div>
          <p class="sw-help">Pages are numbered S1, S2 … The Table of Contents is made from the sections.</p>`;
        if (s.kind === 'toc') return '<div class="sw-empty">The Table of Contents is generated from the section titles and their subheadings, with their page numbers.<br>Rename or reorder sections in the outline.</div>';
        if (s.kind === 'compound') return compoundHTML(selCompound());
        if (s.kind === 'section' || s.kind === 'refs') {
            const sec = p.sections.find(x => x.id === s.sid); if (!sec) return '';
            const i = p.sections.indexOf(sec);
            let body = `<div class="sw-fl" style="--c:1">${fld(`Section ${i + 1} title`, 'sec|title', sec.title)}</div><div class="sw-gi" data-f="title"></div>`;
            if (sec.kind === 'refs') body += refsHTML();
            else if (sec.kind === 'hplc') body += '<p class="sw-help">Filled from the HPLC and SFC traces attached to each compound, the racemate first. It appears when the first HPLC trace is added and goes when the last one is removed. Turn it off in the Links tab to show the traces with the NMR spectra.</p>';
            else if (sec.kind === 'ir' || sec.kind === 'otherspec') body += `<p class="sw-help">Filled from the ${sec.kind === 'ir' ? 'IR spectra' : 'spectra of type Other'} attached to each compound. It appears when the first one is added and goes when the last one is removed.</p>`;
            else if (sec.kind === 'spectra') body += '<p class="sw-help">Filled from the NMR spectra attached to each compound (¹H, ¹³C, ¹⁹F, ³¹P, 2D …). HPLC, IR and other spectra get their own sections after this one.</p>';
            else {
                if (sec.kind === 'dft') {
                    const A = NS.AnalyseSI, n = A ? A.count() : 0, ch = A ? A.choices() : {};
                    const on = p.settings.dftFromAnalyse !== false;
                    body += grp('From the Analyse workspace', 'dft', `<div class="sw-chk">${chk('Fill this section from Analyse', 'set|dftFromAnalyse', on, 'data-rr="1"')}</div>
                      <p class="sw-help" style="margin:0 0 6px">${n ? `<b>${n}</b> structure${n === 1 ? '' : 's'} loaded: methods paragraph${ch.fig ? ', energy profile with caption' : ''}${ch.sp ? ', single-point energies' : ''}, then energies and Cartesian coordinates for each${ch.struct ? ', with the 3D picture' : ''}.` : 'Nothing loaded in Analyse yet: load the frequency and single-point logs there.'}
                      It updates whenever you come back to the SI Writer. The text, figure and which parts are included are set in Analyse › SI Document.</p>
                      <button type="button" class="sw-bt sm" data-sw="open-analyse-si">Open Analyse › SI Document</button>`);
                    body += '<p class="sw-help">Paragraphs added here come before the calculations.</p>';
                }
                if (!sec.kind && /general|method|information|material/i.test(sec.title)) {
                    const n = sec.blocks.filter(b => b.auto === 'gm').length;
                    body += grp('Write from the data', 'gm', `<p class="sw-help" style="margin:0 0 6px">Writes the general information, chromatography, NMR (frequencies, solvents with their residual peaks, the multiplicities you used), HRMS (ionization sources used), IR, melting point, optical rotation, HPLC and elemental-analysis paragraphs from what the compounds and reaction tables contain. Instrument names are left as ‹…› to fill in.</p>
                      <button type="button" class="sw-bt sm pri" data-sw="write-gm">${n ? 'Rewrite' : 'Write'} General Methods from My Data</button>`);
                }
                body += `<div class="sw-row" style="margin:4px 0 10px"><button type="button" class="sw-bt sm" data-sw="add-block" data-t="p">+ Paragraph</button><button type="button" class="sw-bt sm" data-sw="add-block" data-t="h2">+ Sub-heading</button><button type="button" class="sw-bt sm" data-sw="add-block" data-t="table">+ Table</button><button type="button" class="sw-bt sm" data-sw="add-block" data-t="fig">+ Figure</button><button type="button" class="sw-bt sm" data-sw="add-block" data-t="gp">+ General Procedure</button><button type="button" class="sw-bt sm" data-sw="add-compound">+ Compound</button></div>`;
            }
            body += `<div class="sw-row" style="margin-top:6px"><button type="button" class="sw-bt sm" data-sw="sec-up"${moveSection(-1, true) ? '' : ' disabled title="Already the first section"'}>Move Up</button><button type="button" class="sw-bt sm" data-sw="sec-down"${moveSection(1, true) ? '' : ' disabled title="Already the last section"'}>Move Down</button><button type="button" class="sw-bt sm" data-sw="sec-add">+ New Section After</button>${sec.kind ? '' : '<button type="button" class="sw-bt sm danger" data-sw="sec-del">Delete Section</button>'}</div>`;
            return body;
        }
        if (s.kind === 'block') {
            const f = findBlock(s.bid); if (!f) return '';
            const b = f.b;
            const kind = b.type === 'h2' ? 'Sub-heading' : b.type === 'gp' ? 'General procedure' : b.type === 'fig' ? 'Figure' : b.type === 'table' ? 'Table' : b.type === 'coords' ? 'Coordinates' : 'Paragraph';
            let body = `<div class="sw-ph" style="padding:0;border:0;height:24px">${kind} · section ${M.sectionNumber(p, f.s.id)}</div>`;
            if (b.type === 'fig') body += figEditor(b, 'blk');
            else if (b.type === 'table') body += tableEditor(b);
            else if (b.type === 'h2') body += `<div class="sw-fl" style="--c:1">${fld('Sub-heading', 'blk|text', b.text)}</div>`;
            else if (b.type === 'coords') body += `<textarea rows="14" data-b="blk|text" aria-label="Coordinates: element or atomic number, then x, y, z" spellcheck="false" style="font-family:ui-monospace,monospace">${esc(b.text)}</textarea><p class="sw-help">One atom per line: element (or atomic number) and x, y, z in Å.</p>`;
            else {
                if (b.type === 'gp') body += `<div class="sw-fl" style="--c:1">${fld('Name', 'blk|title', b.title, 'placeholder="General Procedure A"')}</div>`;
                if (b.type === 'p') body += `<div class="sw-fl" style="--c:2"><label>Alignment<select data-b="blk|align" data-rr="1">${[['', 'As the body text'], ['center', 'Centred label']].map(([v, l]) => `<option value="${v}"${(b.align || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
                body += `<textarea rows="9" data-b="blk|text" id="swBlkText" aria-label="Text" data-phr="1" spellcheck="true" lang="en">${esc(b.text)}</textarea><div class="sw-phr" data-for="swBlkText"></div>${tokenBar('swBlkText', false)}`;
            }
            body += '<div class="sw-gi" data-f="text"></div>';
            body += `<div class="sw-row" style="margin-top:10px"><button type="button" class="sw-bt sm" data-sw="blk-up"${moveSel(-1, true) ? '' : ' disabled title="Already at the top"'}>Move Up</button><button type="button" class="sw-bt sm" data-sw="blk-down"${moveSel(1, true) ? '' : ' disabled title="Already at the end"'}>Move Down</button><button type="button" class="sw-bt sm danger" data-sw="blk-del">Delete</button></div>`;
            return body;
        }
        return '';
    }

    // picture list editor, for a figure block ('blk') or the structure / scheme pictures of a compound ('cfig')
    /** Width and height of a picture in % of its own size or in px (points on the page), with the aspect ratio locked or not. */
    function sizeFields(im, scope, i) {
        const pct = im.unit !== 'px', lock = im.lock !== false, w = picW(im), h = picH(im);
        const v = (x, own) => pct ? Math.round(x / (own || 1) * 1000) / 10 : Math.round(x * 10) / 10;
        const b = k => `fimg|${scope}:${i}:${k}`;
        return `<span class="sw-psize"><label title="Width"><span class="lt">W</span><input type="number" min="1" step="any" data-b="${b('w')}" value="${v(w, im.w)}" aria-label="Width"></label>`
            + `<button type="button" class="sw-bt sm sw-lock${lock ? ' on' : ''}" data-sw="fig-lock" data-s="${scope}" data-i="${i}" title="${lock ? 'Aspect ratio locked: click to unlock' : 'Aspect ratio free: click to lock'}" aria-pressed="${lock}" aria-label="Lock aspect ratio">${lock ? '🔒' : '🔓'}</button>`
            + `<label title="Height"><span class="lt">H</span><input type="number" min="1" step="any" data-b="${b('h')}" value="${v(h, im.h)}" aria-label="Height"></label>`
            + `<select data-b="${b('unit')}" data-rr="1" aria-label="Unit"><option value="%"${pct ? ' selected' : ''}>%</option><option value="px"${pct ? '' : ' selected'}>px</option></select>`
            + `${Number(im.dw) > 0 ? `<button type="button" class="sw-bt sm" data-sw="fig-size0" data-s="${scope}" data-i="${i}" title="Back to the picture's own size (${Math.round(im.w)} × ${Math.round(im.h)} px)">Reset</button>` : ''}</span>`;
    }
    function figEditor(b, scope) {
        const imgs = b.imgs || [];
        let h = `<div class="sw-figs">${imgs.map((im, i) => { const u = SIW.store.url(im.id); return `<div class="sw-figt">${u ? `<img src="${u}" alt="">` : '<span class="sw-noimg">missing</span>'}${sizeFields(im, scope, i)}<span class="sw-row" style="gap:3px">${im.scheme ? `<button type="button" class="sw-bt sm" data-sw="fig-scheme" data-s="${scope}" data-i="${i}" title="Edit the scheme" aria-label="Edit the scheme">✎ Edit</button>` : ''}${i ? `<button type="button" class="sw-bt sm" data-sw="fig-mv" data-s="${scope}" data-i="${i}" data-d="-1" title="Move left" aria-label="Move left">←</button>` : ''}<button type="button" class="sw-bt sm danger" data-sw="fig-del" data-s="${scope}" data-i="${i}" title="Remove picture" aria-label="Remove picture">✕</button></span></div>`; }).join('')}</div>`;
        h += `<div class="sw-row" style="margin:6px 0"><button type="button" class="sw-bt sm" data-sw="fig-add" data-s="${scope}">+ Picture…</button>${SIW.scheme ? `<button type="button" class="sw-bt sm" data-sw="fig-scheme" data-s="${scope}" title="Draw a reaction scheme, or paste one from ChemDraw">Draw Scheme…</button>` : ''}<span class="sw-mini">PNG, JPEG, EMF/WMF (ChemDraw), PDF</span></div>`;
        if (scope === 'blk') {
            h += `<div class="sw-fl" style="--c:3"><label>Pictures per row<select data-b="blk|perRow" data-rr="1">${[['', 'All in one row'], [1, '1'], [2, '2'], [3, '3']].map(([v, l]) => `<option value="${v}"${String(b.perRow || '') === String(v) ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`
                + `<label>Gap<select data-b="blk|gap" data-rr="1"${b.perRow ? '' : ' disabled title="Choose 1, 2 or 3 pictures per row to set the gap"'}>${FIG_GAPS.map(([v, l]) => `<option value="${v}"${Number(b.gap === undefined ? 12 : b.gap) === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`
                + `<label>Size<select data-b="blk|scale" data-rr="1">${[[1, 'Original (fit to page)'], [0.75, '75 %'], [0.5, '50 %'], [0.35, '35 %']].map(([v, l]) => `<option value="${v}"${Number(b.scale || 1) === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
            h += `<label class="sw-mini" for="swFigCap">Caption (optional)</label><textarea rows="2" id="swFigCap" data-b="blk|cap" aria-label="Caption" placeholder="Figure S1: …">${esc(b.cap || '')}</textarea>`;
        }
        return h;
    }
    function tableEditor(b) {
        const rows = b.rows || [], n = Math.max(1, ...rows.map(r => r.cells.length));
        let h = `<label class="sw-mini" for="swTabCap">Title above the table (optional)</label><input id="swTabCap" data-b="blk|cap" value="${esc(b.cap || '')}" aria-label="Table title">`;
        h += `<div class="sw-tedit" style="--n:${n}" role="grid" aria-label="Table cells">${rows.map((r, ri) => `<div class="sw-terow${r.h ? ' h' : ''}" role="row"><button type="button" class="sw-bt sm sw-trh" data-sw="tr-menu" data-r="${ri}" title="Row ${ri + 1}: header / shade / delete" aria-label="Row ${ri + 1} options">${ri + 1}</button>${r.cells.map((c, ci) => `<span class="sw-tecell" role="gridcell" style="${c.span > 1 ? `grid-column:span ${c.span};` : ''}${c.fill ? `background:${esc(c.fill)};` : ''}">${(c.imgs || []).length ? `<span class="sw-mini">▣ ${(c.imgs || []).length}</span>` : ''}<input data-b="tc|${ri}.${ci}" value="${esc(c.t || '')}" aria-label="Row ${ri + 1}, cell ${ci + 1}"${c.vm ? ' placeholder="(merged)"' : ''}></span>`).join('')}</div>`).join('')}</div>`;
        const tr = S.tabRow;
        if (tr !== undefined && rows[tr]) h += `<div class="sw-row" style="margin:4px 0"><span class="sw-mini">Row ${tr + 1}:</span><button type="button" class="sw-bt sm" data-sw="tr-op" data-op="head">${rows[tr].h ? 'Not a header' : 'Header row'}</button><button type="button" class="sw-bt sm" data-sw="tr-op" data-op="shade">${rows[tr].cells.some(c => c.fill) ? 'No shading' : 'Shade'}</button><button type="button" class="sw-bt sm" data-sw="tr-op" data-op="up">Move Up</button><button type="button" class="sw-bt sm" data-sw="tr-op" data-op="ins">Insert Row Below</button><button type="button" class="sw-bt sm danger" data-sw="tr-op" data-op="del">Delete Row</button></div>`;
        h += `<div class="sw-row" style="margin:6px 0"><button type="button" class="sw-bt sm" data-sw="tb-op" data-op="row">+ Row</button><button type="button" class="sw-bt sm" data-sw="tb-op" data-op="col">+ Column</button><button type="button" class="sw-bt sm" data-sw="tb-op" data-op="delcol">− Last Column</button></div>`;
        h += '<p class="sw-help">Cells take the same markup as the text: **bold**, *italic*, ^{sup}, _{sub}. Click a row number for header, shading and delete.</p>';
        return h;
    }
    // the place a picture list lives: a figure block or the selected compound
    function figTarget(scope) {
        if (scope === 'blk') { const f = findBlock(S.sel.bid); return f ? f.b : null; }
        const c = selCompound(); if (!c) return null;
        if (!c.figs || !c.figs.length) c.figs = [{ imgs: [] }];
        return c.figs[0];
    }
    /** Stores picture files (PNG/JPEG/…, EMF/WMF metafiles, PDF pages) and returns [{ id, w, h }] in points. */
    async function storePictures(files) {
        const out = [];
        for (const file of files) {
            try {
                if (SIW.metafile.isMetafile(file.name)) {
                    const r = await SIW.metafile.render(new Uint8Array(await file.arrayBuffer()));
                    if (!r || !r.drawn) { toast(`${file.name}: nothing could be drawn from this picture.`, 'error'); continue; }
                    const id = M.uid('fg'); await SIW.store.put(id, r.blob); out.push({ id, w: r.w, h: r.h });
                } else if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name || '')) {
                    for (const pg of await SIW.store.pdfPages(file)) { const id = M.uid('fg'); await SIW.store.put(id, pg.blob); out.push({ id, w: pg.w * 0.36, h: pg.h * 0.36 }); }
                } else if (/^image\//.test(file.type)) {
                    const r = await SIW.store.imageSize(file); URL.revokeObjectURL(r.url);
                    const id = M.uid('fg'); await SIW.store.put(id, file); out.push({ id, w: r.w * 0.75, h: r.h * 0.75 });
                } else toast(`${file.name}: not a picture.`, 'error');
            } catch (e) { toast(`${file.name}: ${e.message || e}`, 'error'); }
        }
        return out;
    }
    function pickPictures(scope) {
        const inp = doc.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = 'image/*,.emf,.wmf,.emz,.wmz,.pdf';
        inp.onchange = async () => { const t = figTarget(scope); if (!t) return; const got = await storePictures([...inp.files]); if (got.length) { t.imgs = (t.imgs || []).concat(got); S.keepScroll = true; changed(true); } };
        inp.click();
    }
    /** "Draw a Scheme": a new scheme picture for a figure or a compound, or the drawing of picture i again. */
    function openScheme(scope, i) {
        const t0 = figTarget(scope); if (!t0 || !SIW.scheme) return;
        const old = i >= 0 ? t0.imgs[i] : null, c = scope === 'cfig' ? selCompound() : null;
        const size = old ? (Number(old.dw) > 0 ? { unit: old.unit === 'px' ? 'px' : '%', lock: old.lock !== false, w: old.unit === 'px' ? Math.round(old.dw) : Math.round(old.dw / (old.w || 1) * 1000) / 10, h: old.unit === 'px' ? Math.round(old.dh) : Math.round(old.dh / (old.h || 1) * 1000) / 10 } : { unit: old.unit === 'px' ? 'px' : '%', lock: old.lock !== false, w: old.unit === 'px' ? Math.round(old.w) : 100, h: old.unit === 'px' ? Math.round(old.h) : 100 }) : null;
        SIW.scheme.open({
            label: c ? `Structure / Scheme of compound ${c.id}` : 'Figure', P: P(), compound: c, scheme: old && old.scheme, size, editing: !!old, fileName: c ? `scheme_${c.id}` : 'scheme',
            onInsert: async r => {
                const t = figTarget(scope); if (!t) return false;
                const id = M.uid('fg');
                try { await SIW.store.put(id, r.blob); } catch (e) { toast('Could not store the picture: ' + (e.message || e), 'error'); return false; }
                const im = Object.assign({ id, w: Math.round(r.w * 10) / 10, h: Math.round(r.h * 10) / 10, scheme: r.scheme }, r.size);
                if (!(Number(im.dw) > 0)) { delete im.dw; delete im.dh; }
                // a drawn scheme can go into the Word file as an editable ChemDraw object (built from the saved scheme at export); the picture stays as the preview
                if (SIW.cdxole && r.scheme && ((r.scheme.atoms || []).length || (r.scheme.objs || []).length)) im.ole = { prog: SIW.cdxole.PROG, bw: im.w, drawn: true };
                const k = old ? t.imgs.indexOf(old) : -1;
                if (k >= 0) t.imgs[k] = im; else t.imgs = (t.imgs || []).concat([im]);
                // the compound's name, formula and structure from the drawing (the structure, or the scheme's product)
                const nt = r.name, cc = scope === 'cfig' ? selCompound() : null;
                if (cc && nt && nt.ok && okToReplace([['Name', cc.name, nt.name], ['Formula', cc.formula, nt.formula]])) {
                    cc.name = nt.name;
                    if (has(nt.formula)) { if (!has(cc.data.hrms.formula) || cc.data.hrms.formula === cc.formula) cc.data.hrms.formula = nt.formula; cc.formula = nt.formula; autoCompound(cc, 'formula'); }
                    if (!cc.mol && nt.mol) cc.mol = nt.mol;
                }
                H.label = old ? 'editing a scheme' : 'adding a scheme'; S.keepScroll = true; changed(true);
                toast(old ? 'Scheme updated.' : 'Scheme added. ✎ Edit under the picture opens it again.');
                return true;
            },
            onFill: rx => {
                const cc = selCompound(); if (!cc) return false;
                if (!cc.rx && SIW.auto) cc.rx = SIW.auto.newReaction();
                const R = cc.rx, filled = (R.rows || []).some(r => has(r.name));
                if (rx.product && rx.product.id && rx.product.id !== cc.id && !root.confirm(`The product in the scheme is ${rx.product.id}, but this is the reaction table of ${cc.id}. Fill it anyway?`)) return false;
                if (filled && rx.rows.length && !root.confirm(`Replace the ${R.rows.filter(r => has(r.name)).length} reagent rows of ${cc.id} with the ${rx.rows.length} from the scheme?`)) return false;
                if (rx.rows.length) R.rows = rx.rows;
                Object.keys(rx.fields).forEach(k => { R[k] = rx.fields[k]; });
                if (rx.fields.vol) R.conc = ''; else if (rx.fields.conc) R.vol = '';
                H.label = 'filling the reaction table from the scheme'; S.keepScroll = true; changed(true);
                return true;
            }
        });
    }
    /** Every stored picture id the project uses: spectra, figures, table pictures and compound schemes. */
    /** Stored ids of a picture's embedded objects: its own (ChemDraw, MestReNova) and each ChemDraw structure floating on it (data and preview). */
    const oleIds = (id, m) => [id + '~ole', id + '~olepv'].concat(...((m && m.floats) || []).map((f, i) => [`${id}~f${i}ole`, `${id}~f${i}olepv`]));
    /** Map of image id -> saved scheme, for drawn schemes to be written as editable ChemDraw OLE objects in the Word export. */
    function drawnSchemes() {
        const map = {}, p = P();
        const fig = im => { if (im && im.scheme && im.ole && im.ole.drawn) map[im.id] = im.scheme; };
        p.compounds.forEach(c => (c.figs || []).forEach(f => (f.imgs || []).forEach(fig)));
        p.sections.forEach(s => s.blocks.forEach(b => { (b.imgs || []).forEach(fig); (b.rows || []).forEach(r => r.cells.forEach(c => (c.imgs || []).forEach(fig))); }));
        return map;
    }
    const spOleIds = sp => oleIds(sp.id, sp.ole);
    /** Stores the objects the importer kept for a picture; returns what the project keeps about them (no data). */
    async function storeOle(id, o) {
        if (o.data) await SIW.store.put(id + '~ole', o.data);
        if (o.preview) await SIW.store.put(id + '~olepv', o.preview);
        for (let i = 0; i < o.floats.length; i++) { await SIW.store.put(`${id}~f${i}ole`, o.floats[i].data); await SIW.store.put(`${id}~f${i}olepv`, o.floats[i].preview); }
        return { prog: o.prog, ext: o.ext, noBase: o.noBase || undefined, bw: o.bw, bh: o.bh, floats: o.floats.map(f => ({ prog: f.prog, ext: f.ext, dx: f.dx, dy: f.dy, w: f.w, h: f.h })) };
    }
    /** Deletes stored pictures the open project no longer uses (left behind when another project or a Word SI replaced it),
     *  so unpublished spectra do not linger in this browser. Run only when the whole project is in place, never mid-import. */
    async function pruneStore() {
        try {
            const keep = new Set(allImageIds(true)), all = await SIW.store.keys();
            for (const id of all || []) if (!keep.has(id)) await SIW.store.del(id).catch(() => {});
        } catch (e) { /* storage unavailable: nothing to clean */ }
    }
    function allImageIds(withOle) {
        const p = P(), ids = [];
        // withOle: also the data of embedded ChemDraw / MestReNova objects and their Word previews (kept for the Word export)
        const fig = im => { ids.push(im.id); if (withOle && im.ole) ids.push(...oleIds(im.id, im.ole)); };
        p.compounds.forEach(c => { (c.spectra || []).forEach(s => { ids.push(s.id); if (withOle && s.ole) ids.push(...spOleIds(s)); }); (c.figs || []).forEach(f => (f.imgs || []).forEach(fig)); });
        p.sections.forEach(s => s.blocks.forEach(b => {
            (b.imgs || []).forEach(fig);
            (b.rows || []).forEach(r => r.cells.forEach(c => (c.imgs || []).forEach(fig)));
        }));
        return ids;
    }

    /** The label of reference n in the list, as the chosen publisher style writes it: (1), 1, [1], 1. */
    const refLabel = n => (SIW.refimport ? SIW.refimport.numLabel(P().settings.refStyle, n) : `(${n})`);

    function refsHTML() {
        const p = P(), RI = SIW.refimport, cur = RI ? RI.styleOf(p.settings.refStyle) : 'acs';
        return `<div class="sw-grp"><div class="gh">References<span class="r">${p.references.length}</span></div><div class="gb">
          ${RI ? `<label class="sw-f" style="margin-bottom:6px">Reference Style<select data-sw-refstyle aria-label="Reference style">${Object.keys(RI.STYLES).map(k => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(RI.STYLES[k].label)}</option>`).join('')}</select></label>
          <p class="sw-help" style="margin:0 0 6px">Imported references, and references typed in ACS style (authors, title, *journal* **year**, *volume*, pages), are rewritten in the chosen style. Other text is left as typed.</p>` : ''}
          ${p.references.map((r, i) => `<div style="border-top:1px solid var(--sw-line);padding:6px 0">
            <div class="sw-row" style="margin-bottom:4px"><b>${esc(refLabel(i + 1))}</b><span class="sw-mini">cite as <code>{{ref:${esc(r.id)}}}</code></span><span style="margin-left:auto"></span>
              <button type="button" class="sw-bt sm" data-sw="ref-up" data-i="${i}" aria-label="Move up">↑</button><button type="button" class="sw-bt sm" data-sw="ref-down" data-i="${i}" aria-label="Move down">↓</button><button type="button" class="sw-bt sm danger" data-sw="ref-del" data-i="${i}" aria-label="Delete reference">✕</button></div>
            <textarea rows="2" data-b="ref:${esc(r.id)}|text" aria-label="Reference ${i + 1}">${esc(r.text)}</textarea>
            <input data-b="ref:${esc(r.id)}|doi" value="${esc(r.doi || '')}" placeholder="DOI, e.g. 10.1021/jo00408a041" style="width:100%;margin-top:4px" aria-label="DOI of reference ${i + 1}"></div>`).join('')}
          <div class="sw-row" style="margin-top:6px;gap:6px;flex-wrap:wrap"><button type="button" class="sw-bt sm" data-sw="ref-add">+ Reference</button><button type="button" class="sw-bt sm" data-sw="ref-import" title="Add references from a file exported by EndNote, Zotero, Mendeley, PubMed or a journal page">Import References…</button></div>
          <p class="sw-help" style="margin:6px 0 0">Import reads RIS (.ris), EndNote (.enw or XML), BibTeX (.bib) and PubMed (.nbib) files and writes each entry in the chosen reference style. References already in the list (same DOI) are skipped.</p>
          <div class="sw-gi" data-f="refs"></div></div></div>`;
    }

    /** Reference files from EndNote, Zotero, Mendeley, PubMed or a journal (RIS, .enw, EndNote XML, BibTeX, .nbib) → the reference list. */
    async function importReferences(files) {
        const RI = SIW.refimport, p = P();
        let added = 0, dup = 0, none = [], kinds = new Set();
        const have = new Set(p.references.map(RI.sameKey));
        for (const f of files) {
            if (f.size > 20 * 1024 * 1024) { none.push(f.name + ' (larger than 20 MB)'); continue; }
            let res;
            try { res = RI.parse(await f.text(), f.name, p.settings.refStyle); } catch (err) { none.push(f.name); continue; }
            if (!res.refs.length) { none.push(f.name); continue; }
            kinds.add(res.label);
            res.refs.forEach(r => {
                const k = RI.sameKey(r);
                if (have.has(k)) { dup++; return; }
                have.add(k);
                let n = p.references.length + 1; while (p.references.some(x => x.id === 'r' + n)) n++;
                p.references.push(Object.assign({ id: 'r' + n, text: r.text, doi: r.doi }, r.src ? { src: r.src } : {}));
                added++;
            });
        }
        if (added) {
            // show the References section so the new entries are in view
            const sec = p.sections.find(s => s.kind === 'refs');
            if (sec && S.sel && S.sel.kind !== 'refs') { try { select({ kind: 'refs', sid: sec.id }); } catch (err) { /* keep the current view */ } }
            S.keepScroll = true; changed(true);
        }
        const bits = [];
        if (added) bits.push(`${added} reference${added === 1 ? '' : 's'} added from ${[...kinds].join(' / ')}`);
        if (dup) bits.push(`${dup} already in the list, skipped`);
        if (none.length) bits.push(`nothing read from ${none.join(', ')}`);
        toast(bits.length ? bits.join('. ') + '.' : 'No references found.', added || (dup && !none.length) ? 'ok' : 'error');
        if (!added && none.length) toast('Export the references as RIS, EndNote (.enw or XML), BibTeX or PubMed (.nbib) and try again.', 'error');
    }

    // ------------------------------------------------------------------ reaction table (auto-written procedure)
    const RX_WORKUP = [['aq', 'Dilute, wash with water and brine, dry, concentrate'], ['nh4cl', 'Quench with sat. NH4Cl, extract ×3, dry, concentrate'], ['nahco3', 'Quench with sat. NaHCO3, extract ×3, dry, concentrate'], ['celite', 'Filter through Celite, concentrate'], ['conc', 'Concentrate only'], ['none', 'No work-up']];
    const RX_PURIF = [['fcc', 'Flash column chromatography'], ['ptlc', 'Preparative TLC'], ['recryst', 'Recrystallization'], ['none', 'None']];
    const RX_VESSEL = ['An oven-dried 10 mL Schlenk tube equipped with a magnetic stir bar', 'An oven-dried 25 mL round-bottom flask equipped with a magnetic stir bar', 'An oven-dried 8 mL screw-cap vial equipped with a magnetic stir bar', 'A flame-dried 50 mL two-necked round-bottom flask equipped with a magnetic stir bar'];
    function rowInfo(c, r) { const A = SIW.auto; return A && r && String(r.name || '').trim() ? (A.rows({ scale: c.rx.scale, scaleU: c.rx.scaleU, rows: [r] }, P())[0] || {}) : {}; }
    function rxCell(c, i) {
        const A = SIW.auto, x = rowInfo(c, c.rx.rows[i]);
        const mm = x.mmol !== null && x.mmol !== undefined ? A.fmtMmol(x.mmol) : '';
        if (x.amount) return `<b>${esc(x.amount)}</b><span class="sw-mini">${esc(x.eq !== null && x.eq !== undefined && x.eq < 0.5 ? A.fmtEquiv(x.eq) : mm)}</span>`;
        if (!String(c.rx.rows[i].name || '').trim()) return '';
        // a named row with no amount: say which input is missing (the scale, or the MW)
        return x.mw && x.mmol === null ? '<span class="sw-warnc" title="Set the reaction scale above">scale?</span>' : '<span class="sw-warnc" title="Type the MW (or the compound\'s formula)">MW?</span>';
    }
    function reactionHTML(c) {
        const A = SIW.auto; if (!A) return '';
        const p = P(); if (!c.rx) c.rx = A.newReaction();
        const rx = c.rx, gps = [].concat(...p.sections.map(s => s.blocks.filter(b => b.type === 'gp')));
        const rowsH = rx.rows.map((r, i) => { const x = rowInfo(c, r); return `<tr><td><span class="sw-rxn">${inp(`c|rx.rows.${i}.name`, r.name, `list="swReag" aria-label="Reagent ${i + 1}" placeholder="${i === 0 ? '1a' : 'Pd(OAc)2, Et3N …'}"`)}<button type="button" class="sw-bt sm" data-sw="draw-rx" data-i="${i}" title="Draw this reagent, or find it in PubChem: name, MW and CAS No." aria-label="Draw or find reagent ${i + 1}">✎</button></span></td>
            <td>${inp(`c|rx.rows.${i}.equiv`, r.equiv, 'aria-label="equiv" placeholder="1.0"')}</td><td>${inp(`c|rx.rows.${i}.conc`, r.conc, 'aria-label="Solution concentration (M)" placeholder="—" title="For a solution, e.g. 2.5 for n-BuLi (2.5 M)"')}</td>
            <td>${inp(`c|rx.rows.${i}.mw`, r.mw, `aria-label="MW" data-rxmw="${i}" placeholder="${x.mw ? x.mw.toFixed(2) : 'MW'}" title="${x.how === 'list' ? 'From the reagent list' : x.how === 'formula' ? 'From the formula' : x.how === 'compound' ? 'From the compound\'s formula' : 'Type the molar mass'}"`)}</td>
            <td class="amt" data-rxamt="${i}">${rxCell(c, i)}</td><td><button type="button" class="sw-bt sm" data-sw="rx-del" data-i="${i}" aria-label="Remove reagent ${i + 1}">✕</button></td></tr>`; }).join('');
        const modeOpts = [['own', 'Full procedure']].concat(gps.map(g => [g.id, `Following ${g.title || 'general procedure'}`]));
        const live = p.settings.rxLive !== false;
        return grp('Reaction table <span class="sw-mini" style="font-weight:400">→ writes the procedure</span>', 'rx', `
            <div class="sw-fl" style="--c:3;margin-bottom:6px"><label class="span2"><span class="lt">Written as</span>${sel('rxmode', rx.mode === 'gp' ? rx.gp : 'own', modeOpts, 'data-rr="1"')}</label><label><span class="lt">Reaction scale</span><span class="sw-ir">${inp('c|rx.scale', rx.scale, 'inputmode="decimal" aria-label="Reaction scale" placeholder=""')}${sel('c|rx.scaleU', rx.scaleU || 'mmol', [['µmol', 'µmol'], ['mmol', 'mmol'], ['mol', 'mol']], 'aria-label="Scale unit"')}</span></label></div>
            <table class="sw-pk sw-rx"><colgroup><col><col style="width:12%"><col style="width:10%"><col style="width:16%"><col style="width:21%"><col style="width:26px"></colgroup>
              <tr><th>Reagent or compound</th><th>equiv</th><th>M</th><th>MW</th><th>Amount</th><th></th></tr>${rowsH}</table>
            <div class="sw-row" style="margin:6px 0 8px"><button type="button" class="sw-bt sm" data-sw="rx-add">+ Reagent</button></div>
            <div class="sw-fl" style="--c:4">
              ${fld('Solvent', 'c|rx.solvent', rx.solvent, 'list="swRxSolv" placeholder="toluene"', 'span2')}${fld('Conc. (M)', 'c|rx.conc', rx.conc, 'placeholder="0.10"')}${fld('or volume (mL)', 'c|rx.vol', rx.vol, 'placeholder="auto"')}
              <label class="all"><span class="lt">Vessel</span>${inp('c|rx.vessel', rx.vessel, 'list="swVessel"')}</label>
              <label><span class="lt">Atmosphere</span>${sel('c|rx.atm', rx.atm, [['N2', 'N₂'], ['Ar', 'Ar'], ['air', 'Air']])}</label>
              ${fld('Temp. (°C or rt)', 'c|rx.temp', rx.temp, 'placeholder="rt"')}${fld('Time', 'c|rx.time', rx.time, 'placeholder="12 h"')}${fld('Light (nm)', 'c|rx.light', rx.light, 'placeholder="—"')}
              <label class="span2"><span class="lt">Work-up</span>${sel('c|rx.workup', rx.workup, RX_WORKUP)}</label>${fld('Extract with', 'c|rx.extract', rx.extract, 'list="swRxSolv"')}
              <label><span class="lt">Purification</span>${sel('c|rx.purif', rx.purif, RX_PURIF)}</label>
              ${fld('Eluent', 'c|rx.eluent', rx.eluent, `placeholder="${esc(c.data.tlc.eluent ? `${c.data.tlc.eluent.replace(/\s*:\s*/g, '/')}${c.data.tlc.ratio ? ', ' + c.data.tlc.ratio : ''} (from TLC)` : 'hexane/EtOAc, 10:1')}"`, 'all')}
            </div>
            <div class="sw-chk" style="margin-top:6px">${chk('Dry solvent', 'c|rx.dry', rx.dry)}${chk('Keep the procedure in step with this table', 'set|rxLive', live)}</div>
            <div class="sw-row" style="margin-top:6px"><button type="button" class="sw-bt sm pri" data-sw="rx-write">Write the Procedure</button></div>
            ${live && has(c.procedure) && c.procedure !== c.procAuto ? '<p class="sw-help" data-rxhand="1" style="margin:6px 0 0"><b>Write the Procedure</b> rewrites it from the table.</p>' : ''}`);
    }
    function refreshRx(c) {
        if (!c || !c.rx) return;
        c.rx.rows.forEach((r, i) => {
            const cell = $(`#swIns [data-rxamt="${i}"]`); if (cell) cell.innerHTML = rxCell(c, i);
            const mw = $(`#swIns [data-rxmw="${i}"]`), x = rowInfo(c, r); if (mw) mw.placeholder = x.mw ? x.mw.toFixed(2) : 'MW';
        });
    }
    const rxHasRows = c => c.rx && c.rx.rows.some(r => String(r.name || '').trim());
    /** Asks before a value already filled in is replaced; false when the person says no. */
    function okToReplace(list) {
        const clash = list.filter(([, old, nu]) => has(old) && has(nu) && String(old).trim() !== String(nu).trim());
        return !clash.length || confirm('Replace what is filled in?\n\n' + clash.map(([l, o, n]) => `${l}: "${String(o).slice(0, 80)}" → "${String(n).slice(0, 80)}"`).join('\n'));
    }
    /** The result of "Draw or Find a Structure" for compound c: name, formula, CAS No. and the drawing. */
    function useStructure(c, r) {
        if (!okToReplace([['Name', c.name, r.name], ['Formula', c.formula, r.formula], ['CAS No.', c.cas, r.cas]])) return false;
        if (has(r.name)) c.name = r.name;
        if (has(r.formula)) {
            if (!has(c.data.hrms.formula) || c.data.hrms.formula === c.formula) c.data.hrms.formula = r.formula;   // as when the formula is typed
            c.formula = r.formula; autoCompound(c, 'formula');
        }
        if (has(r.cas)) c.cas = r.cas;
        if (r.mol) c.mol = r.mol;
        changed(true);
        toast(`Compound ${c.id}: ${[has(r.name) && 'name', has(r.formula) && 'formula', has(r.cas) && 'CAS No.', r.mol && 'structure'].filter(Boolean).join(', ') || 'nothing'} updated.`, 'success');
        return true;
    }
    /** ... or for row i of its reaction table (i < 0: the first empty row, or a new one): name, MW and CAS No. */
    function useReagent(c, i, r) {
        const rows = c.rx.rows;
        if (i < 0) { i = rows.findIndex(x => !String(x.name || '').trim()); if (i < 0) { rows.push({ name: '', equiv: '', mw: '', conc: '', amount: '' }); i = rows.length - 1; } }
        const row = rows[i], name = has(r.name) ? r.name : r.formula;
        if (!okToReplace([['Reagent', row.name, name], ['MW', row.mw, r.mw]])) return false;
        if (has(name)) row.name = name;
        if (has(r.mw)) row.mw = r.mw;
        if (has(r.cas)) row.cas = r.cas;
        S.keepScroll = true; autoCompound(c, 'rx.rows'); changed(true);
        toast(`Reagent row ${i + 1}: ${row.name}${has(row.mw) ? ` (MW ${row.mw})` : ''}.`, 'success');
        return true;
    }
    const filled = new WeakMap();   // compound -> { placeholder: text put in its place }
    /** Keep the procedure and the yield in step with the data, unless they were written by hand. */
    function autoCompound(c, path) {
        const A = SIW.auto; if (!A || !c) return;
        const p = P();
        if (/^rx\./.test(path)) refreshRx(c);
        if ((/^rx\.|^data\.tlc|^formula$|^yield\./.test(path)) && p.settings.rxLive !== false && rxHasRows(c) && (!has(c.procedure) || c.procedure === c.procAuto)) {
            const t = A.procedure(c, p);
            if (t !== c.procedure) { c.procedure = c.procAuto = t; const ta = $('#swProc'); if (ta && ta !== doc.activeElement) ta.value = t; }
        } else if (has(c.procedure) && /^rx\.(eluent|purif)$|^data\.tlc/.test(path)) {
            // a procedure changed by hand no longer follows the table, but its blanks are still filled in
            // what was filled in last is remembered, so typing the eluent letter by letter keeps updating the same words
            const was = c.procedure, auto = c.procedure === c.procAuto, el = A.eluentText(c.rx || {}, c), mem = filled.get(c) || {};
            const fill = (ph, v, pre, post) => {
                const old = mem[ph];
                if (old && old !== v && c.procedure.includes(pre + old + post)) c.procedure = c.procedure.replace(pre + old + post, pre + v + post);
                else if (c.procedure.includes(ph)) c.procedure = c.procedure.split(ph).join(v);
                else return;
                mem[ph] = v; filled.set(c, mem);
            };
            if (el !== '‹eluent›') fill('‹eluent›', el, '(', ')');
            if (c.rx && c.rx.purif === 'recryst' && has(c.rx.eluent)) fill('‹solvent›', c.rx.eluent.trim(), 'recrystallized from ', '');
            if (c.procedure !== was) { if (auto) c.procAuto = c.procedure; const ta = $('#swProc'); if (ta && ta !== doc.activeElement) ta.value = c.procedure; }
        }
        if (/^yield\.|^formula$|^rx\.(scale|rows)|^procedure$/.test(path)) {
            const y = A.yieldFrom(c, p); if (!y) return;
            const a = c.yield.auto || {};
            ['mmol', 'pct'].forEach(k => {
                if (y[k] && (!has(c.yield[k]) || String(c.yield[k]) === String(a[k] || ''))) {
                    c.yield[k] = y[k];
                    const el = $(`#swIns [data-b="c|yield.${k}"]`); if (el && el !== doc.activeElement) el.value = y[k];
                }
            });
            c.yield.auto = { mmol: y.mmol, pct: y.pct };
        }
        if (path === 'data.mp.lo' && has(c.data.mp.lo)) c.solid = true;
        if (path === 'appearance') { if (/solid|crystal|powder|needles/i.test(c.appearance)) c.solid = true; else if (/\boil\b|liquid|gum/i.test(c.appearance)) c.solid = false; }
    }

    // ------------------------------------------------------------------ phrase suggestions (learned from published procedures)
    function updatePhrases(ta) {
        const box = $(`.sw-phr[data-for="${ta.id}"]`); if (!box) return;
        const SP = SIW.spell;
        if (!SP || !SIW.lexicon || ta.selectionStart !== ta.selectionEnd || doc.activeElement !== ta) { box.innerHTML = ''; return; }
        const before = ta.value.slice(0, ta.selectionStart), part = /([A-Za-z][A-Za-z\-]*)$/.exec(before);
        const partial = part && !/\s$/.test(before) ? part[1] : '', base = before.slice(0, before.length - partial.length);
        let list = SP.phrases(base.trimEnd());
        if (partial) list = list.filter(x => x.toLowerCase().startsWith(partial.toLowerCase()) && x.length > partial.length).map(x => x.slice(partial.length));
        S.phr = { id: ta.id, list, space: !partial && !/\s$/.test(before) };
        box.innerHTML = list.length ? `<span class="sw-mini">Suggest:</span>${list.map((x, i) => `<button type="button" class="sw-chip2" data-sw="phr" data-k="${i}" tabindex="-1">${esc(partial)}<b>${esc(x)}</b></button>`).join('')}<span class="sw-mini">Ctrl+Enter</span>` : '';
    }
    function acceptPhrase(k) {
        const ph = S.phr, ta = ph && $('#' + ph.id); if (!ta || !ph.list[k]) return;
        const pos = ta.selectionStart, add = (ph.space ? ' ' : '') + ph.list[k];
        ta.focus(); ta.setRangeText(add, pos, pos, 'end');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        updatePhrases(ta);
    }

    function compoundHTML(c) {
        if (!c) return '';
        const p = P(), d = c.data;
        const fp = has(c.formula) ? C.parseFormula(c.formula) : null;
        const mw = fp && !fp.error ? C.molarMass(fp.counts) : null;
        const sec = M.sectionOf(p, c.id);
        let h = `<div class="sw-idrow"><span class="sw-badge" title="Compound number"><input data-b="cid" value="${esc(c.id)}" aria-label="Compound number"></span><input data-b="c|name" value="${esc(c.name)}" placeholder="IUPAC name" style="flex:1" aria-label="Compound name"><button type="button" class="sw-bt sm" data-sw="draw" title="Draw the structure, or find it in PubChem by name, CAS No. or SMILES: formula, MW, IUPAC name and CAS No.">${c.mol ? 'Edit Structure' : 'Draw / Find Structure'}</button></div>${has(c.head) ? `<div class="sw-fl" style="--c:1;margin-top:6px">${fld('Printed heading (while the name is empty)', 'c|head', c.head)}</div>` : ''}
          <div class="sw-fl" style="--c:4">
            <label>Role${sel('c|role', c.role, M.ROLES)}</label>
            <label>Section${sel('csec', sec ? sec.id : '', p.sections.filter(s => !s.kind).map(s => [s.id, `${M.sectionNumber(p, s.id)}. ${s.title}`]))}</label>
            <label>Formula${inp('c|formula', c.formula, 'placeholder="C10H17BrO" data-rr="1"')}</label>
            <label>CAS No.${inp('c|cas', c.cas, 'placeholder="100-06-1" data-rr="1"')}</label>
          </div>
          <div class="sw-chk">${chk('Known compound', 'c|known', c.known, 'data-rr="1"')}${chk('Solid', 'c|solid', c.solid)}${chk('Enantioenriched', 'c|chiral', c.chiral, 'data-rr="1"')}${mw ? `<span class="sw-mini" style="margin-left:auto">MW ${mw.toFixed(2)}</span>` : ''}</div>
          <div class="sw-gi" data-f="id,name,formula,section" style="margin:-4px 0 8px"></div>`;
        // structure / scheme pictures printed under the name (ChemDraw from a Word file, or added here)
        const nf = (c.figs || []).reduce((a, f) => a + (f.imgs || []).length, 0);
        h += `<details class="sw-grp sw-det"${nf ? ' open' : ''}><summary class="gh">Structure / Scheme<span class="r">${nf ? nf + ' picture' + (nf === 1 ? '' : 's') : 'none'}</span></summary><div class="gb">${figEditor((c.figs && c.figs[0]) || { imgs: [] }, 'cfig')}</div></details>`;
        // reaction table: writes the procedure and the yield
        h += reactionHTML(c);
        // procedure and yield
        h += grp('Procedure &amp; yield', 'procedure,appearance,yield,dr,ee',
            `<textarea rows="6" data-b="c|procedure" id="swProc" aria-label="Procedure" data-phr="1" spellcheck="true" lang="en" placeholder="Fill in the reaction table above and the procedure writes itself, or type it here: suggestions learned from published procedures appear below as you type.">${esc(c.procedure)}</textarea><div class="sw-phr" data-for="swProc"></div>${tokenBar('swProc', true)}
            <div class="sw-fl" style="--c:4;margin-top:8px">${fld('Appearance', 'c|appearance', c.appearance, 'placeholder="colourless oil"', 'span2')}
              <label class="span2">Mass<span class="sw-row" style="flex-wrap:nowrap">${inp('c|yield.mass', c.yield.mass, 'style="flex:1;width:0"')}${sel('c|yield.massUnit', c.yield.massUnit, ['mg', 'g'], 'style="width:60px" aria-label="Mass unit"')}</span></label>
              ${fld('mmol', 'c|yield.mmol', c.yield.mmol)}
              ${fld('Yield %', 'c|yield.pct', c.yield.pct)}${fld('Yield note', 'c|yield.note', c.yield.note, 'placeholder="over two steps"', 'span2')}
              ${fld('dr', 'c|dr', c.dr, 'placeholder="5:1"')}${fld('dr determined by', 'c|drMethod', c.drMethod, 'placeholder="crude ¹H NMR"', 'span2')}${fld('ee %', 'c|ee', c.ee)}
            </div>`);
        if (c.known) {
            h += grp('Known compound', 'refs', `<p class="sw-help" style="margin:0 0 6px">Prints "The characterization data matched the reported values." with these references:</p>
              <div class="sw-chk">${p.references.length ? p.references.map((r, i) => chk(`${esc(refLabel(i + 1))} ${esc(r.text.slice(0, 38))}…`, 'cref|' + r.id, (c.refs || []).includes(r.id))).join('') : '<span class="sw-mini">No references yet: add them in the References section.</span>'}</div>`);
        }
        h += grp('Melting point', 'mp', `<div class="sw-fl" style="--c:3;margin:0">${fld('From °C', 'c|data.mp.lo', d.mp.lo)}${fld('To °C', 'c|data.mp.hi', d.mp.hi)}${fld('Solvent (optional)', 'c|data.mp.solvent', d.mp.solvent)}</div>`);
        h += grp('TLC', 'tlc', `<div class="sw-fl" style="--c:4;margin:0">${fld('Eluent', 'c|data.tlc.eluent', d.tlc.eluent, 'placeholder="EtOAc:Hexane"', 'span2')}${fld('Ratio', 'c|data.tlc.ratio', d.tlc.ratio, 'placeholder="1:9"')}${fld('R<sub>f</sub>', 'c|data.tlc.rf', d.tlc.rf)}${fld('Stain / visualization', 'c|data.tlc.stain', d.tlc.stain, 'placeholder="KMnO4, UV"', 'all')}</div>`);
        // ¹H table
        const rows = d.h1.peaks.map((pk, i) => `<tr><td>${inp(`c|data.h1.peaks.${i}.shift`, pk.shift, 'aria-label="δ"')}</td><td>${inp(`c|data.h1.peaks.${i}.shift2`, pk.shift2, 'aria-label="to δ (range)"')}</td><td>${inp(`c|data.h1.peaks.${i}.mult`, pk.mult, 'aria-label="multiplicity"')}</td><td>${inp(`c|data.h1.peaks.${i}.J`, (pk.J || []).join(', '), 'aria-label="J in Hz"')}</td><td>${inp(`c|data.h1.peaks.${i}.n`, pk.n, 'aria-label="number of H"')}</td><td class="x"><button type="button" data-sw="h1-del" data-i="${i}" aria-label="Delete peak">×</button></td></tr>`).join('');
        h += grp('<span><sup>1</sup>H NMR</span>', 'h1', `<div class="sw-fl" style="--c:2">${fld('MHz', 'c|data.h1.freq', d.h1.freq)}${fld('Solvent', 'c|data.h1.solvent', d.h1.solvent, 'list="swSolv"')}${fld('Note after the list', 'c|data.h1.tail', d.h1.tail || '', 'placeholder="e.g. Two carbons were not resolved at 101 MHz."', 'span2')}</div>
            <table class="sw-pk"><colgroup><col style="width:20%"><col style="width:20%"><col style="width:15%"><col><col style="width:12%"><col style="width:20px"></colgroup><tr><th>δ</th><th>to δ</th><th>mult</th><th>J (Hz)</th><th>nH</th><th></th></tr>${rows}</table>
            <div class="sw-row" style="margin-top:6px"><button type="button" class="sw-bt sm" data-sw="h1-add">+ Peak</button><button type="button" class="sw-bt sm" data-sw="paste" data-n="h1">Paste Peak List…</button><button type="button" class="sw-bt sm" data-sw="sort" data-n="h1">Sort High → Low</button></div>`);
        h += grp('<span><sup>13</sup>C NMR</span>', 'c13', `<div class="sw-fl" style="--c:2">${fld('MHz', 'c|data.c13.freq', d.c13.freq)}${fld('Solvent', 'c|data.c13.solvent', d.c13.solvent, 'list="swSolv"')}${fld('Note after the list', 'c|data.c13.tail', d.c13.tail || '', 'placeholder="e.g. Two carbons were not resolved at 101 MHz."', 'span2')}</div>
            <textarea rows="3" data-b="clist|c13" aria-label="13C peaks" placeholder="219.7, 52.7, 161.2 (d, J = 245.1 Hz)">${esc(nmrList(d.c13.peaks))}</textarea>
            <div class="sw-row" style="margin-top:6px"><button type="button" class="sw-bt sm" data-sw="paste" data-n="c13">Paste Peak List…</button><button type="button" class="sw-bt sm" data-sw="sort" data-n="c13">Sort High → Low</button></div>`);
        // other nuclei: shown when the formula has the element or there is data
        const counts = fp && !fp.error ? fp.counts : {};
        [['f19', 'F', '19', 'F'], ['p31', 'P', '31', 'P'], ['b11', 'B', '11', 'B'], ['si29', 'Si', '29', 'Si']].forEach(([key, el, mass, sym]) => {
            if (!counts[el] && !d[key].peaks.some(x => has(x.shift))) return;
            h += grp(`<span><sup>${mass}</sup>${sym} NMR</span>`, key, `<div class="sw-fl" style="--c:2">${fld('MHz', `c|data.${key}.freq`, d[key].freq)}${fld('Solvent', `c|data.${key}.solvent`, d[key].solvent, 'list="swSolv"')}${fld('Note after the list', `c|data.${key}.tail`, d[key].tail || '', '', 'span2')}</div>
              <textarea rows="2" data-b="clist|${key}" aria-label="${mass}${sym} peaks">${esc(nmrList(d[key].peaks))}</textarea>`);
        });
        h += grp('IR', 'ir', `<div class="sw-fl" style="--c:3;margin:0"><label>Mode${sel('c|data.ir.mode', d.ir.mode, ['Neat', 'ATR', 'KBr', 'film', 'CHCl3'])}</label>
            <label class="span2">Bands (cm⁻¹) with s / m / w${inp('irtext', d.ir.bands.map(b => b.v + (b.i ? ' ' + b.i : '')).join(', '), 'placeholder="2927 s, 1740 s, 1463 m"')}</label></div>`);
        const r = has(d.hrms.formula) ? C.hrms(d.hrms.formula, d.hrms.adduct, { electron: d.hrms.electron }) : null;
        const ppmV = r && r.ok && has(d.hrms.found) ? C.ppm(Number(d.hrms.found), has(d.hrms.calcd) ? Number(d.hrms.calcd) : Number(r.mz.toFixed(4))) : NaN;
        h += grp('HRMS', 'hrms', `<div class="sw-fl" style="--c:4;margin:0">
              <label>Source${sel('c|data.hrms.source', d.hrms.source, ['ESI', 'APCI', 'EI', 'CI', 'MALDI', 'FAB'])}</label>
              <label>Formula (M)<span class="sw-row" style="flex-wrap:nowrap">${inp('c|data.hrms.formula', d.hrms.formula, 'style="flex:1;width:0" data-rr="1"')}</span></label>
              <label>Ion${sel('c|data.hrms.adduct', d.hrms.adduct, Object.keys(C.ADDUCTS), 'data-rr="1"')}</label>
              ${fld('Found', 'c|data.hrms.found', d.hrms.found, 'data-rr="1"')}
            </div>
            <div class="sw-row" style="margin-top:6px">
              <span class="sw-mini">${r ? (r.ok ? `calcd. for ${esc(r.ion)} = <b>${r.mz.toFixed(4)}</b>${Number.isFinite(ppmV) ? ` · Δ ${ppmV.toFixed(1)} ppm` : ''}` : esc(r.error)) : 'Enter the formula of M; the ion is worked out from the adduct.'}</span>
              <label class="sw-mini" style="margin-left:auto;display:inline-flex;gap:4px;align-items:center"><input type="checkbox" data-b="c|data.hrms.electron"${d.hrms.electron ? ' checked' : ''} data-rr="1"> electron mass</label></div>`);
        const ea = C.analysis(c.formula) || {};
        h += grp('Elemental analysis', 'ea', `<div class="sw-fl" style="--c:4;margin:0">${['C', 'H', 'N', 'S'].map(el => fld(`${el} found${ea[el] !== undefined ? ` (calcd ${ea[el].toFixed(2)})` : ''}`, `c|data.ea.found.${el}`, d.ea.found[el])).join('')}</div>`);
        if (c.chiral || has(d.rot.value)) h += grp('Optical rotation [α]<sub>D</sub>', 'rot,ee', `<div class="sw-fl" style="--c:4;margin:0">${fld('Value', 'c|data.rot.value', d.rot.value, 'placeholder="+12.3"')}${fld('T (°C)', 'c|data.rot.temp', d.rot.temp)}${fld('c (g/100 mL)', 'c|data.rot.c', d.rot.c)}${fld('Solvent', 'c|data.rot.solvent', d.rot.solvent)}</div>`);
        if (c.chiral || has(d.er && d.er.ratio)) {
            const e = d.er || {};
            h += grp('Enantiomeric ratio (er)', 'er', `<div class="sw-fl" style="--c:4;margin:0">${fld('Ratio (major:minor)', 'c|data.er.ratio', e.ratio, 'placeholder="96:4"')}<label>Method${sel('c|data.er.method', e.method || 'HPLC', ['HPLC', 'SFC'])}</label>${fld('Column', 'c|data.er.column', e.column, 'list="swChiralCol" placeholder="Daicel Chiralcel OD-H"', 'w2')}</div>`
                + `<div class="sw-fl" style="--c:4;margin:8px 0 0">${fld('Eluent', 'c|data.er.eluent', e.eluent, 'placeholder="98:2 n-hexane/i-PrOH"', 'w2')}${fld('Flow (mL/min)', 'c|data.er.flow', e.flow, 'placeholder="1.0"')}${fld('T (°C)', 'c|data.er.temp', e.temp, 'placeholder="20"')}</div>`
                + `<div class="sw-fl" style="--c:4;margin:8px 0 0">${fld('λ (nm)', 'c|data.er.lambda', e.lambda, 'placeholder="254"')}${fld('τ<sub>minor</sub> (min)', 'c|data.er.tMinor', e.tMinor, 'placeholder="3.9"')}${fld('τ<sub>major</sub> (min)', 'c|data.er.tMajor', e.tMajor, 'placeholder="4.2"')}</div>`
                + `<datalist id="swChiralCol">${CHIRAL_COLUMNS.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`);
        }
        h += grp('Other data line', 'other', `<input data-b="c|data.other" value="${esc(d.other)}" style="width:100%" placeholder="e.g. UV-vis (MeCN): λmax 410 nm" aria-label="Other data line">`);
        h += `<datalist id="swReag">${P().compounds.map(x => `<option value="${esc(x.id)}">${esc(x.name || '')}</option>`).join('')}${(SIW.auto ? SIW.auto.NAMED : []).map(n => `<option value="${esc(n[0].split('|')[0])}">`).join('')}</datalist>`;
        h += `<datalist id="swRxSolv">${['toluene', 'THF', 'CH2Cl2', 'MeCN', 'DMF', 'DMSO', '1,4-dioxane', 'DCE', 'MeOH', 'EtOH', 'EtOAc', 'Et2O', 'DMA', 'acetone', 'HFIP', 'TFE', 'PhCF3', 'DMC', 'water'].map(x => `<option value="${x}">`).join('')}</datalist>`;
        h += `<datalist id="swVessel">${RX_VESSEL.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
        h += `<datalist id="swSolv">${['CDCl3', 'DMSO-d6', 'CD3OD', 'C6D6', 'acetone-d6', 'CD3CN', 'CD2Cl2', 'D2O', 'toluene-d8', 'THF-d8'].map(x => `<option value="${x}">`).join('')}</datalist>
          <div class="sw-row" style="margin-top:12px"><button type="button" class="sw-bt sm" data-sw="cmp-dup">Duplicate</button><button type="button" class="sw-bt sm danger" data-sw="cmp-del">Delete Compound</button></div>`;
        return h;
    }

    function issueRow(i, withCompound) {
        const sym = i.level === 'error' ? '✕' : i.level === 'warn' ? '!' : 'i';
        const idx = S.issues.indexOf(i);
        const ctx = i.ctx ? `<span class="sw-ctx">${esc(i.ctx.pre)}<mark>${esc(i.ctx.bad)}</mark>${esc(i.ctx.post)}</span>` : '';
        const fixes = i.fixes || (i.fix ? [i.fix] : []);
        const btns = fixes.map((f, j) => `<button type="button" class="sw-bt sm${j === fixes.length - 1 && /dictionary/i.test(f.label) ? ' ghost' : ''}" data-sw="fix" data-i="${idx}" data-j="${j}">${esc(f.label)}</button>`).join('');
        return `<div class="sw-iss ${i.level}${i.kind ? ' k-' + i.kind : ''}" data-iss="${idx}"><span class="ic2" aria-label="${i.level}">${sym}</span><span class="tx">${withCompound && i.cid ? `<b>${esc(i.cid)}</b> · ` : ''}${esc(i.msg)}${ctx}</span>${btns ? `<span class="sw-fixes">${btns}</span>` : ''}</div>`;
    }
    function renderInlineIssues() {
        const box = $('#swIns'); if (!box || S.tab !== 'edit') return;
        const c = selCompound();
        $$('.sw-gi', box).forEach(g => {
            const fields = g.dataset.f.split(',');
            const bsel = S.sel.kind === 'block' ? S.sel.bid : null, ssel = S.sel.kind === 'section' ? S.sel.sid : null;
            const list = S.issues.filter(i => fields.includes(i.field) && (c ? i.cid === c.id : bsel ? i.bid === bsel : ssel ? i.sid === ssel : fields.includes('refs') && !i.cid));
            g.innerHTML = list.map(i => issueRow(i)).join('');
        });
        $$('.sw-grp', box).forEach(gp => {
            const fields = (gp.dataset.grp || '').split(',');
            const list = c ? S.issues.filter(i => i.cid === c.id && fields.includes(i.field)) : [];
            const r = gp.querySelector('.gh .r .st') || (() => { const x = doc.createElement('span'); x.className = 'st'; const rr = gp.querySelector('.gh .r'); if (rr) rr.prepend(x); return x; })();
            const e = list.filter(i => i.level === 'error').length, w = list.filter(i => i.level === 'warn').length;
            r.innerHTML = !c ? '' : e ? `<span class="sw-errc">${e} missing</span>` : w ? `<span class="sw-warnc">${w} to check</span>` : '<span class="sw-ok">✓</span>';
        });
    }

    function checksHTML() {
        const p = P(), list = S.issues;
        const dict = p.settings.dict || [];
        const settings = grp('Limits', 'settings', `<div class="sw-fl" style="--c:2;margin:0">${fld('HRMS limit (ppm)', 'set|hrmsTolPpm', p.settings.hrmsTolPpm)}${fld('Elemental analysis limit (±%)', 'set|eaTol', p.settings.eaTol)}</div>`)
            + grp('Spelling &amp; style', 'spell', `<div class="sw-chk">${chk('Check spelling and SI style (units, °C, mL, J = … Hz, en dashes, CDCl3 …)', 'set|spell', p.settings.spell !== false, 'data-rr="1"')}</div>
              <p class="sw-help" style="margin:4px 0">The dictionary has 40 000 English words and ${SIW.lexicon ? SIW.lexicon.chem.split(' ').length.toLocaleString() : 'about 2 600'} chemistry words counted in the experimental sections of open-access papers; chemical names are split into their parts (bromo + aceto + phenone). ${SIW.spell && !SIW.spell.isReady() && p.settings.spell !== false ? '<b>Loading the dictionary…</b>' : ''}</p>
              ${dict.length ? `<div class="sw-mini" style="margin-top:4px">Project dictionary: ${dict.map(w => `<span class="sw-chip">${esc(w)} <button type="button" class="sw-x" data-sw="dict-del" data-w="${esc(w)}" aria-label="Remove ${esc(w)}">✕</button></span>`).join(' ')}</div>` : ''}`);
        const rep = S.importReport ? grp(`Imported from ${esc(S.importReport.name)}`, 'import', `<ul class="sw-rep">${S.importReport.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
              <p class="sw-help" style="margin:4px 0 0">Look through the pages: anything not recognised was kept as a paragraph (or under "Other data") so nothing is lost.</p>`, '<button type="button" class="sw-bt sm" data-sw="rep-close" aria-label="Hide the import report">✕</button>') : '';
        if (!list.length) return rep + '<div class="sw-empty">No problems found.<br>Every compound has the data and spectra it needs and the numbers agree.</div>' + settings;
        const counts = lv => list.filter(i => i.level === lv).length;
        const nAuto = list.filter(i => i.auto).length, nSpell = list.filter(i => i.kind === 'spell').length;
        const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
        let h = rep + `<div class="sw-row" style="margin-bottom:8px"><span class="sw-errc">${pl(counts('error'), 'error')}</span>·<span class="sw-warnc">${pl(counts('warn'), 'warning')}</span>·<span class="sw-mini">${pl(counts('info'), 'note')}</span>${nSpell ? `·<span class="sw-warnc">${nSpell} spelling</span>` : ''}${nAuto ? `<button type="button" class="sw-bt sm pri" data-sw="fix-style" style="margin-left:auto" title="Units, °C, mL, J = … Hz, en dashes, CDCl3 and other fixes with a single answer">Fix ${nAuto} Style Issue${nAuto === 1 ? '' : 's'}</button>` : ''}</div><div class="sw-check-list">`;
        const doc0 = list.filter(i => !i.cid);
        if (doc0.length) h += `<div class="sw-cgrp"><div class="h">Document</div>${doc0.map(i => issueRow(i)).join('')}</div>`;
        M.orderedCompounds(p).forEach(c => {
            const mine = list.filter(i => i.cid === c.id); if (!mine.length) return;
            const lv = mine.some(i => i.level === 'error') ? 'sw-errc' : mine.some(i => i.level === 'warn') ? 'sw-warnc' : 'sw-mini';
            h += `<div class="sw-cgrp"><div class="h" data-goc="${esc(c.id)}"><span class="cid" style="color:var(--sw-blue)">${esc(c.id)}</span><span class="${lv}" style="font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.name)}</span></div>${mine.map(i => issueRow(i)).join('')}</div>`;
        });
        return h + '</div>' + settings;
    }

    // ------------------------------------------------------------------ Review tab: comments for a reviewed (tracked) Word file
    const openComments = () => ((P().review || {}).comments || []).filter(c => !c.done);
    /** Where a preview key is, in words: "Compound 3a", "Paragraph in 2. General Information". */
    function whereOf(key) {
        const p = P();
        if (key === 'meta') return 'Title page';
        if (key === 'toc') return 'Table of Contents';
        if (key.startsWith('c:')) { const c = M.compoundById(p, key.slice(2)); return `Compound ${key.slice(2)}${c && c.name ? ' (' + String(c.name).slice(0, 50) + ')' : ''}`; }
        if (key.startsWith('s:')) { const i = p.sections.findIndex(x => x.id === key.slice(2)); return i < 0 ? 'Removed section' : `Section ${i + 1}. ${p.sections[i].title}`; }
        if (key.startsWith('b:')) {
            const f = findBlock(key.slice(2)); if (!f) return 'Removed text';
            const i = p.sections.indexOf(f.s), b = f.b;
            const kind = b.type === 'h2' ? 'Sub-heading' : b.type === 'gp' ? (b.title || 'General procedure') : b.type === 'fig' ? 'Figure' : b.type === 'table' ? 'Table' : b.type === 'coords' ? 'Coordinates' : 'Paragraph';
            return `${kind} in ${i + 1}. ${f.s.title}`;
        }
        return key;
    }
    /** The preview key a check result belongs to. */
    function issueKey(i) {
        const p = P();
        if (i.cid && M.compoundById(p, i.cid)) return 'c:' + i.cid;
        if (i.bid && findBlock(i.bid)) return 'b:' + i.bid;
        if (i.sid && p.sections.some(s => s.id === i.sid)) return 's:' + i.sid;
        if (i.field === 'refs') { const r = p.sections.find(s => s.kind === 'refs'); if (r) return 's:' + r.id; }
        return 'meta';
    }
    /** A check result as a comment; a text fix with one answer also becomes a tracked change in Word. */
    function issueComment(i) {
        const lvl = i.level === 'error' ? 'Error' : i.level === 'warn' ? 'Warning' : 'Note';
        const f = (i.fixes || [])[0] || i.fix;
        let fix = null;
        if (i.ctx && i.ctx.bad && f && (f.label === 'Remove' || /^→ /.test(f.label)) && ['style', 'spell'].includes(i.kind)) fix = { bad: i.ctx.bad, pre: String(i.ctx.pre || '').replace(/^…/, '').slice(-60), rep: f.label === 'Remove' ? '' : f.label.slice(2) };
        const hint = fix ? ` Suggested: “${fix.bad}” → “${fix.rep}”.` : f && f.label && !/dictionary/i.test(f.label) ? ` Suggested fix: ${f.label}.` : '';
        return { key: issueKey(i), text: `[Check · ${lvl}] ${i.msg}${hint}`, from: 'check', level: i.level, fix };
    }
    function addComments(list) {
        const p = P(), R = p.review, have = new Set(R.comments.map(c => c.key + '|' + c.text));
        let n = 0;
        list.forEach(c => {
            if (!c || !c.text || have.has(c.key + '|' + c.text)) return;
            have.add(c.key + '|' + c.text);
            let id; do { id = 'k' + Math.random().toString(36).slice(2, 9); } while (R.comments.some(x => x.id === id));
            R.comments.push(Object.assign({ id, where: whereOf(c.key), author: R.reviewer || 'Reviewer', date: new Date().toISOString(), done: false }, c));
            n++;
        });
        return n;
    }
    /** Open comments are shaded in the page while the Review tab is open (never in an export). */
    function markComments(host) {
        $$('.sw-cmt', host).forEach(e => e.classList.remove('sw-cmt'));
        if (S.tab !== 'review') return;
        const keys = new Set(openComments().map(c => c.key));
        keys.forEach(k => $$(`[data-k="${CSS.escape(k)}"]`, host).forEach(e => { if (!e.classList.contains('toc')) e.classList.add('sw-cmt'); }));
    }
    function reviewHTML() {
        const p = P(), R = p.review, list = S.issues, done = new Set(R.comments.map(c => c.key + '|' + c.text));
        const key = selKey(), where = S.sel.kind === 'meta' ? 'Title page' : whereOf(key);
        let h = `<p class="sw-help" style="margin:0 0 8px">Review the SI: turn check results into comments, add your own, then save a Word file with the comments and the suggested fixes as tracked changes (Review → Track Changes in Word).</p>`;
        h += grp('Reviewer', 'rev', `<label class="sw-f"><span class="lt">Name on the comments</span><input id="swReviewer" value="${esc(R.reviewer || '')}" placeholder="Reviewer" maxlength="80" aria-label="Reviewer name"></label>`);
        const rows = list.map((i, idx) => {
            const c = issueComment(i), isIn = done.has(c.key + '|' + c.text), sym = i.level === 'error' ? '✕' : i.level === 'warn' ? '!' : 'i';
            return `<label class="sw-iss ${i.level} sw-rvi"><input type="checkbox" data-revi="${idx}"${isIn ? ' disabled checked' : ''} aria-label="Add as a comment"><span class="ic2" aria-hidden="true">${sym}</span><span class="tx">${i.cid ? `<b>${esc(i.cid)}</b> · ` : ''}${esc(i.msg)}${c.fix ? `<span class="sw-ctx"><del>${esc(c.fix.bad)}</del> → <ins>${esc(c.fix.rep)}</ins></span>` : ''}${isIn ? '<span class="sw-mini"> · added</span>' : ''}</span></label>`;
        }).join('');
        h += grp('Check Results', 'revchk', `<div class="sw-row" style="margin-bottom:6px;gap:6px;flex-wrap:wrap"><button type="button" class="sw-bt sm" data-sw="rev-run">Run Checks</button>${list.length ? `<button type="button" class="sw-bt sm" data-sw="rev-sel">Add Selected</button><button type="button" class="sw-bt sm" data-sw="rev-all">Add All</button>` : ''}</div>
            ${list.length ? `<div class="sw-rvlist">${rows}</div>` : '<div class="sw-mini">No problems found by the checks.</div>'}`, `<span class="sw-mini">${list.length}</span>`);
        h += grp('Add a Comment', 'revadd', `<div class="sw-mini" style="margin-bottom:4px">On: <b>${esc(where)}</b> · select another part in the outline or the page to comment on it.</div>
            <textarea id="swRevText" rows="3" maxlength="5000" placeholder="Your comment" aria-label="Comment text"></textarea>
            <div class="sw-row" style="margin-top:6px"><button type="button" class="sw-bt sm pri" data-sw="rev-add">Add Comment</button></div>`);
        const cs = R.comments.map((c, i) => `<div class="sw-cm${c.done ? ' done' : ''}">
            <div class="sw-row" style="gap:6px;flex-wrap:nowrap"><a href="#" class="sw-chip" data-sw="rev-go" data-i="${i}" title="Show it in the page">${esc(c.where || whereOf(c.key))}</a><span class="sw-mini" style="margin-left:auto;white-space:nowrap">${esc(c.author || '')} · ${esc(String(c.date).slice(0, 10))}</span></div>
            <div class="tx">${esc(c.text)}</div>
            <div class="sw-row" style="gap:4px;margin-top:4px"><button type="button" class="sw-bt sm" data-sw="rev-done" data-i="${i}">${c.done ? 'Reopen' : 'Resolve'}</button><button type="button" class="sw-bt sm danger" data-sw="rev-del" data-i="${i}" aria-label="Delete comment">✕</button></div></div>`).join('');
        h += grp(`Comments`, 'revlist', R.comments.length ? cs + `<div class="sw-row" style="margin-top:6px"><button type="button" class="sw-bt sm" data-sw="rev-clear">Delete Resolved</button></div>` : '<div class="sw-mini">No comments yet.</div>', `<span class="sw-mini">${openComments().length} open</span>`);
        h += grp('Reviewed Word File', 'revexp', `<div class="sw-chk"><label><input type="checkbox" id="swRevFix"${S.revFix === false ? '' : ' checked'}> Show the suggested fixes as tracked changes</label></div>
            <div class="sw-row" style="margin-top:6px"><button type="button" class="sw-bt sm pri" data-sw="rev-docx">Export Tracked Word File</button></div>
            <p class="sw-help" style="margin:6px 0 0">The open comments appear in Word's margin. Accept or reject each suggested change in Word (Review → Accept / Reject); Track Changes is on, so further edits are tracked too.</p>`);
        return h;
    }

    // ------------------------------------------------------------------ Spectra tab
    const typeOpts = () => X.ORDER.map(t => [t, X.TYPES[t].label]);
    const pageRef = anchor => `<span data-pgof="${esc(anchor)}">${S.pageOf[anchor] ? S.pageLabel(S.pageOf[anchor]) : ''}</span>`;
    function refreshPageRefs() { $$('#swIns [data-pgof]').forEach(e => { const n = S.pageOf[e.dataset.pgof]; e.textContent = n ? S.pageLabel(n) : '—'; }); }
    function spectraHTML() {
        const p = P(), c = selCompound(), st = p.settings;
        let h = `<div class="sw-drop" id="swDrop">Drop NMR / HPLC files here (PNG, JPG or PDF): they are matched to compounds by file name
            <span class="sw-mini">1c_1H.png · 1c_13C.pdf · 3k_19F.png · 5a_HPLC.pdf · 5a_rac_HPLC.pdf</span>
            <span class="sw-row" style="justify-content:center;margin-top:6px"><button type="button" class="sw-bt sm" data-sw="sp-pick">Choose Files…</button></span>
            <span class="sw-mini">MestReNova / ChemDraw: copy the spectrum and press Ctrl+V (⌘V) with a compound selected.</span></div>`;
        if (S.busy) h += `<div class="sw-iss info"><span class="ic2">…</span><span class="tx">${esc(S.busy)}</span></div>`;
        if (S.unmatched.length) {
            h += grp('Files to assign', 'unm', S.unmatched.map((u, i) => `<div class="sw-unm"><img src="${u.url}" alt=""><div class="tx"><b>${esc(u.name)}</b><span class="sw-mini">${esc(u.why)}</span>
                <span class="sw-row" style="flex-wrap:nowrap;margin-top:4px"><select data-unm="${i}" data-f="cid" aria-label="Compound">${[['', 'Compound…'], ...p.compounds.map(x => [x.id, x.id])].map(([v, l]) => `<option value="${esc(v)}"${v === u.cid ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
                <select data-unm="${i}" data-f="type" aria-label="Spectrum type">${[['', 'Type…'], ...typeOpts()].map(([v, l]) => `<option value="${v}"${v === u.type ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
                <button type="button" class="sw-bt sm pri" data-sw="unm-add" data-i="${i}">Add</button><button type="button" class="sw-bt sm" data-sw="unm-del" data-i="${i}" aria-label="Discard">✕</button></span></div></div>`).join(''), `<span class="sw-warnc">${S.unmatched.length}</span>`);
        }
        if (c) {
            const sp = c.spectra || [], miss = X.expected(c).filter(t => !sp.some(s => s.type === t));
            const right = !sp.length ? '<span class="sw-mini">none yet</span>' : miss.length ? `<span class="sw-warnc">missing ${miss.map(t => X.TYPES[t].short).join(', ')}</span>` : `<span class="sw-ok">${sp.length} · linked both ways ✓</span>`;
            h += grp(`Compound ${esc(c.id)}`, 'spectra', `<div class="sw-thumbs">${sp.map((s, i) => `<div class="sw-th">
                  <img src="${SIW.store.url(s.id)}" alt="${esc(X.TYPES[s.type] ? X.TYPES[s.type].label : '')}" data-sw="sp-go" data-id="${esc(s.id)}" title="Show it in the page">
                  <div class="sw-row" style="flex-wrap:nowrap"><select data-b="sp:${esc(s.id)}|type" aria-label="Spectrum type">${typeOpts().map(([v, l]) => `<option value="${v}"${v === s.type ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select><span class="sw-mini">${pageRef('spectrum:' + s.id)}</span></div>
                  <input data-b="sp:${esc(s.id)}|caption" value="${esc(s.caption || '')}" placeholder="Caption: automatic" aria-label="Caption (leave empty for the automatic one)">
                  <div class="sw-row" style="gap:3px"><button type="button" class="sw-bt sm" data-sw="sp-left" data-id="${esc(s.id)}" aria-label="Move earlier"${i ? '' : ' disabled'}>◀</button><button type="button" class="sw-bt sm" data-sw="sp-right" data-id="${esc(s.id)}" aria-label="Move later"${i < sp.length - 1 ? '' : ' disabled'}>▶</button>
                    <button type="button" class="sw-bt sm" data-sw="sp-rot" data-id="${esc(s.id)}" title="Turn 90°">⟳</button><button type="button" class="sw-bt sm" data-sw="sp-trim" data-id="${esc(s.id)}" title="Cut away white margins">Trim</button>
                    <button type="button" class="sw-bt sm danger" data-sw="sp-del" data-id="${esc(s.id)}" aria-label="Remove spectrum" style="margin-left:auto">✕</button></div>
                  ${s.w < 1000 ? `<span class="sw-warnc sw-mini">Low resolution (${s.w} px wide): it may look blurred in print.</span>` : ''}</div>`).join('')}</div>
                <div class="sw-row" style="margin-top:8px"><span class="sw-mini">Add as</span><select id="swAddType" aria-label="Type of the next spectrum">${typeOpts().map(([v, l]) => `<option value="${v}"${v === (miss[0] || 'other') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
                  <button type="button" class="sw-bt sm" data-sw="sp-pick-c">Add File…</button><span class="sw-mini">or paste (Ctrl+V)</span></div>`, right);
        } else {
            const withSp = p.compounds.filter(x => (x.spectra || []).length);
            h += `<div class="sw-help" style="margin:6px 0 10px">Select a compound in the outline to see, add or edit its spectra.</div>`;
            if (p.compounds.length) h += grp('All compounds', 'all', `<div class="sw-chips">${M.orderedCompounds(p).map(x => { const n = (x.spectra || []).length, miss = X.expected(x).some(t => !(x.spectra || []).some(s => s.type === t)); return `<button type="button" class="sw-chip${miss ? ' warn' : ''}" data-goc="${esc(x.id)}"><b>${esc(x.id)}</b> ${n}</button>`; }).join('')}</div>`, `${withSp.length}/${p.compounds.length} with spectra`);
        }
        h += grp('Captions', 'cap', `<div class="sw-fl" style="--c:1;margin:0">${fld('NMR spectra', 'set|captionNMR', st.captionNMR)}${fld('HPLC, IR and others', 'set|captionOther', st.captionOther)}</div>
            <p class="sw-help">Fields: {type} {freq} {solvent} {id} {name}. Empty fields drop out, e.g. "(CDCl₃)" when the MHz is not given.</p>`);
        h += grp('Spectra pages', 'pages', `<div class="sw-fl" style="--c:2;margin:0"><label>Per page${sel('set|perPage', st.perPage, [[2, '2 spectra'], [1, '1 spectrum']], 'data-rr="1"')}</label>
            <label>Back link on each spectrum${sel('set|backLink', st.backLink ? '1' : '', [['1', 'Yes'], ['', 'No']], 'data-rr="1"')}</label></div>`);
        return h;
    }

    // ------------------------------------------------------------------ Links tab
    /** Every link in the document, read from the blocks the preview shows: { from, kind, target, ok, label }. */
    function linkInventory() {
        const out = [], items = S.items || [];
        items.forEach(it => {
            const re = /data-link="(compound|ref|spectrum):([^"]*)"[^>]*>([\s\S]*?)<\/a>/g; let m;
            while ((m = re.exec(it.html))) {
                const anchor = m[1] + ':' + m[2];
                out.push({ k: it.k, kind: it.kind === 'cap' ? 'back' : m[1], id: m[2], anchor, ok: !!S.pageOf[anchor], label: m[3].replace(/<[^>]+>/g, '') });
            }
        });
        return out;
    }
    const brokenLinks = () => linkInventory().filter(l => !l.ok);
    function linksHTML() {
        const p = P(), st = p.settings, L = linkInventory(), bad = L.filter(l => !l.ok);
        const fromLabel = k => { if (k.startsWith('c:')) return k.slice(2); if (k.startsWith('b:')) { const f = findBlock(k.slice(2)); return f ? (f.b.type === 'gp' ? f.b.title || 'General procedure' : 'Paragraph in ' + M.sectionNumber(p, f.s.id) + '. ' + f.s.title) : 'text'; } return 'text'; };
        const what = l => l.kind === 'spectrum' ? 'spectrum' : l.kind === 'back' ? 'procedure' : l.kind === 'ref' ? 'reference' : 'compound';
        let h = `<div class="sw-row" style="margin-bottom:8px"><b>${L.length}</b><span class="sw-mini">links in the document</span>·${bad.length ? `<span class="sw-errc">${bad.length} broken</span>` : '<span class="sw-ok">all working ✓</span>'}</div>`;
        h += grp('Spectra links', 'look', `<div class="sw-fl" style="--c:3;margin:0">
              <label>In each entry${sel('set|linkMode', st.linkMode, [['type', 'One per spectrum (¹H, ¹³C …)'], ['one', 'One "View Spectra"'], ['none', 'None']], 'data-rr="1"')}</label>
              <label>Look${sel('set|linkLook', st.linkLook, [['button', 'Button'], ['text', 'Text link']], 'data-rr="1"')}</label>
              ${fld('Label', 'set|linkLabel', st.linkLabel)}
              <label>Back link on spectra${sel('set|backLink', st.backLink ? '1' : '', [['1', 'Yes'], ['', 'No']], 'data-rr="1"')}</label>
              ${fld('Back link label', 'set|backLabel', st.backLabel, '', 'span2')}</div>
            <div class="sw-chk" style="margin:6px 0 2px">${chk('HPLC, IR and other spectra each in their own section, after the NMR spectra', 'set|hplcSection', !!st.hplcSection)}</div>
            <div class="sw-lkcol"><span class="sw-mini">Link colour</span>
              ${SIW.style.LINK_PRESETS.map(([v, l, c]) => `<button type="button" class="sw-lkdot" data-sw="link-col" data-v="${v}" style="--c:${c}" title="${esc(l)}" aria-label="${esc(l)}" aria-pressed="${String((st.linkColor || '') === v)}"></button>`).join('')}
              <label class="sw-lkcus${st.linkColor && !SIW.style.LINK_PRESETS.some(x => x[0] === st.linkColor) ? ' on' : ''}" title="Custom colour"><input type="color" data-b="set|linkColor" data-rr="1" value="${esc(SIW.style.linkColors(st.linkColor).bg)}" aria-label="Custom link colour"></label>
              <span class="sw-lkdemo" aria-hidden="true"><a class="${st.linkLook === 'text' ? 'sw-vt' : 'sw-vb'}" style="${(lc => st.linkLook === 'text' ? `color:${lc.ink}` : `background:${lc.bg};border-color:${lc.bd};color:${lc.tx}`)(SIW.style.linkColors(st.linkColor))}">${esc((st.linkLabel || 'View {type}').replace('{type}', '¹H'))}</a></span></div>
            <div class="sw-lkcol"><span class="sw-mini">Back link colour</span>
              <button type="button" class="sw-bt sm" data-sw="back-col" data-v="same" aria-pressed="${String(!st.backColor)}">Same</button>
              ${SIW.style.LINK_PRESETS.map(([v, l, c]) => [v || c, l, c]).map(([v, l, c]) => `<button type="button" class="sw-lkdot" data-sw="back-col" data-v="${v}" style="--c:${c}" title="${esc(l)}" aria-label="${esc(l)} back link" aria-pressed="${String((st.backColor || '') === v)}"></button>`).join('')}
              <label class="sw-lkcus${st.backColor && !SIW.style.LINK_PRESETS.some(x => x[0] === st.backColor) ? ' on' : ''}" title="Custom colour"><input type="color" data-b="set|backColor" data-rr="1" value="${esc(SIW.style.linkColors(st.backColor || st.linkColor).bg)}" aria-label="Custom back link colour"></label>
              <span class="sw-lkdemo" aria-hidden="true"><a class="${st.linkLook === 'text' ? 'sw-vt' : 'sw-vb'}" style="${(lc => st.linkLook === 'text' ? `color:${lc.ink}` : `background:${lc.bg};border-color:${lc.bd};color:${lc.tx}`)(SIW.style.linkColors(st.backColor || st.linkColor))}">${esc(st.backLabel || 'View Procedure')}</a></span></div>
            <p class="sw-help">The same links and colours are used in the Word file and in the PDF. Navy is the designed default.</p>`);
        if (bad.length) h += grp('Broken', 'bad', bad.map(l => `<div class="sw-iss error" data-lk="${esc(l.k)}"><span class="ic2">✕</span><span class="tx"><b>${esc(fromLabel(l.k))}</b> → ${what(l)} <b>${esc(l.id)}</b> does not exist.</span></div>`).join(''), `<span class="sw-errc">${bad.length}</span>`);
        const rows = [];
        M.orderedCompounds(p).forEach(c => {
            const mine = L.filter(l => l.k === 'c:' + c.id && l.ok);
            if (!mine.length) return;
            rows.push(`<div class="sw-lrow"><span class="cid">${esc(c.id)}</span><span class="lks">${mine.map(l => `<a href="#" class="sw-chip" data-jump="${esc(l.anchor)}" title="Go to ${what(l)}">${esc(l.kind === 'back' ? l.label : l.kind === 'ref' ? 'ref ' + l.label : l.label)} → ${S.pageLabel(S.pageOf[l.anchor])}</a>`).join('')}</span></div>`);
        });
        const textLinks = L.filter(l => l.ok && !l.k.startsWith('c:'));
        if (textLinks.length) rows.push(`<div class="sw-lrow"><span class="cid">text</span><span class="lks">${textLinks.map(l => `<a href="#" class="sw-chip" data-jump="${esc(l.anchor)}">${esc(l.label)} → ${S.pageLabel(S.pageOf[l.anchor])}</a>`).join('')}</span></div>`);
        h += grp('Working links', 'ok', rows.join('') || '<span class="sw-mini">No links yet: link compounds with {{compound:1c}}, cite with {{ref:…}}, and add spectra.</span>');
        return h;
    }

    // ------------------------------------------------------------------ Style tab
    function styleHTML() {
        const s = style(), E = s.el, cur = S.styleEl;
        const label = (SIW.style.ELEMENTS.find(e => e[0] === cur) || [])[1] || '';
        const count = (S.items || []).filter(it => EL_OF[it.kind] === cur && it.kind !== 'space').length;
        let h = cur ? `<div class="sw-stybar"><b>${esc(label)}</b><span class="sw-mini">· ${count} in the document, outlined in the page</span></div>` : '';
        h += `<div class="sw-row" style="margin-bottom:8px;flex-wrap:nowrap"><select data-sw-preset aria-label="Style preset" style="flex:1">${Object.entries(SIW.style.PRESETS).map(([k, v]) => `<option value="${k}"${s.preset === k ? ' selected' : ''}>${esc(v.label)}</option>`).join('')}${s.preset ? '' : '<option value="" selected>Custom</option>'}</select>
            <button type="button" class="sw-bt sm" data-sw="sty-save" title="Save this style as a file">Save…</button><button type="button" class="sw-bt sm" data-sw="sty-load" title="Load a saved style">Load…</button></div>`;
        h += grp('Page', 'page', `<div class="sw-fl" style="--c:4;margin:0">
              <label>Size${sel('sty|page.size', s.page.size, ['A4', 'Letter'])}</label>
              ${fld('Top / bottom (cm)', 'sty|page.mt', s.page.mt, 'type="number" step="0.1" min="0.5" max="5"')}${fld('Left / right (cm)', 'sty|page.ml', s.page.ml, 'type="number" step="0.1" min="0.5" max="5"')}
              ${fld('Numbers', 'sty|page.prefix', s.page.prefix, 'placeholder="S" title="Text before the page number"')}${fld('Start at', 'sty|page.start', s.page.start, 'type="number" min="1"')}</div>
            <div class="sw-chk" style="margin-top:6px">${chk('New page for every section', 'sty|sectionBreak', s.sectionBreak)}</div>`);
        h += grp('Fonts by element', 'fonts', `<table class="sw-pk sw-fonts"><colgroup><col style="width:30%"><col><col style="width:44px"><col style="width:22px"><col style="width:22px"><col style="width:32px"></colgroup>
              <tr><th>Element</th><th>Font</th><th>pt</th><th>B</th><th>I</th><th></th></tr>
              ${SIW.style.ELEMENTS.map(([k, l]) => `<tr data-elrow="${k}"${k === cur ? ' class="on"' : ''}><td><button type="button" class="sw-elbt" data-sw="sty-el" data-el="${k}">${esc(l)}</button></td>
                <td>${sel(`sty|el.${k}.font`, E[k].font, SIW.style.FONTS.includes(E[k].font) ? SIW.style.FONTS : [E[k].font, ...SIW.style.FONTS], `aria-label="${esc(l)} font"`)}</td>
                <td>${inp(`sty|el.${k}.size`, E[k].size, `type="number" step="0.5" min="6" max="30" aria-label="${esc(l)} size"`)}</td>
                <td><input type="checkbox" data-b="sty|el.${k}.b"${E[k].b ? ' checked' : ''} aria-label="${esc(l)} bold"></td>
                <td><input type="checkbox" data-b="sty|el.${k}.i"${E[k].i ? ' checked' : ''} aria-label="${esc(l)} italic"></td>
                <td><input type="color" data-b="sty|el.${k}.color" value="${esc(E[k].color)}" aria-label="${esc(l)} colour"></td></tr>`).join('')}</table>
            <p class="sw-help">Click any text in the page to pick its element.</p>`);
        h += grp('Spacing &amp; paragraphs', 'spacing', `<div class="sw-fl" style="--c:3;margin:0">
              ${fld('Line spacing', 'sty|line', s.line, 'type="number" step="0.05" min="1" max="3"')}${fld('After paragraph (pt)', 'sty|after', s.after, 'type="number" step="1" min="0" max="30"')}
              <label>Align${sel('sty|align', s.align, [['justify', 'Justify'], ['left', 'Left']])}</label></div>`);
        return h;
    }

    // ------------------------------------------------------------------ Export tab
    function exportHTML() {
        const p = P(), e = S.issues.filter(i => i.level === 'error').length, w = S.issues.filter(i => i.level === 'warn').length, bad = brokenLinks().length;
        const nSp = p.compounds.reduce((n, c) => n + (c.spectra || []).length, 0);
        const ready = !e && !bad;
        return `<div class="sw-iss ${ready ? (w ? 'warn' : 'info') : 'error'}" style="margin-bottom:10px"><span class="ic2">${ready ? (w ? '!' : '✓') : '✕'}</span><span class="tx">${ready ? (w ? `Ready, with ${w} warning${w === 1 ? '' : 's'} to look at.` : 'Ready: no errors, no warnings.') : `${e} error${e === 1 ? '' : 's'}${bad ? ` and ${bad} broken link${bad === 1 ? '' : 's'}` : ''} to fix first.`} ${S.pageCount} pages · ${p.compounds.length} compounds · ${nSp} spectra</span>${ready && !w ? '' : '<button type="button" class="sw-bt sm" data-tab="checks">Open Checks</button>'}</div>
          ${grp('Document', 'doc', `<div class="sw-exp">
              <button type="button" class="sw-bt pri" data-sw="exp-docx">${ic('M6 2h9l5 5v15H6zM15 2v5h5M8.5 12l1.5 6 2-4.5 2 4.5 1.5-6')} Word (.docx)</button>
              <span class="sw-mini">Bookmarks, links and S page numbers work in Word. When Word asks to update fields, say Yes: that fills in the contents page numbers.</span>
              <button type="button" class="sw-bt" data-sw="exp-pdf">${ic('M6 2h9l5 5v15H6zM15 2v5h5M8 17v-5h2a1.5 1.5 0 010 3H8')} PDF</button>
              <span class="sw-mini">Saves a PDF file with selectable text, bookmarks and working links (View buttons, references, contents, DOIs) in any PDF reader.</span></div>`)}
          ${grp('Data', 'data', `<div class="sw-row"><button type="button" class="sw-bt" data-sw="save">Save Project (.json)</button><button type="button" class="sw-bt" data-sw="open">Open Project…</button><button type="button" class="sw-bt" data-sw="exp-csv">Spectra List (.csv)</button></div>
            <p class="sw-help">The project file holds the text, data, style and the spectra pictures, so it opens complete on another computer.</p>`)}
          ${grp('Start again', 'new', `<button type="button" class="sw-bt danger" data-sw="new">New Empty SI</button><p class="sw-help">Replaces the current project: save it first if you need it.</p>`)}`;
    }

    // ------------------------------------------------------------------ editing
    function applyInput(t) {
        const b = t.dataset.b; if (!b) return false;
        histLabelFrom(t);
        const p = P(), val = t.type === 'checkbox' ? t.checked : t.value;
        const [scope, path] = b.split('|');
        if (scope === 'fimg') {
            // fimg|<figure scope>:<picture>:<w | h | unit>
            const [fs, pi, key] = path.split(':'), g = figTarget(fs), im = g && (g.imgs || [])[Number(pi)];
            if (!im) return false;
            const own = { w: im.w || 100, h: im.h || 100 }, pct = im.unit !== 'px', lock = im.lock !== false;
            if (key === 'unit') { im.unit = val === 'px' ? 'px' : '%'; return 'structural'; }
            const n = Number(val); if (!(n > 0)) return false;
            const x = pct ? own[key] * n / 100 : n;
            if (key === 'w') { im.dw = Math.round(x * 10) / 10; im.dh = lock ? Math.round(x * own.h / own.w * 10) / 10 : (Number(im.dh) > 0 ? im.dh : own.h); }
            else { im.dh = Math.round(x * 10) / 10; im.dw = lock ? Math.round(x * own.w / own.h * 10) / 10 : (Number(im.dw) > 0 ? im.dw : own.w); }
            // the other field follows at once; the field being typed in keeps its text and cursor
            const other = key === 'w' ? 'h' : 'w', o = $(`#swIns [data-b="fimg|${fs}:${pi}:${other}"]`);
            if (o) { const ov = other === 'w' ? im.dw : im.dh; o.value = pct ? Math.round(ov / own[other] * 1000) / 10 : Math.round(ov * 10) / 10; }
            S.keepScroll = true; return true;
        }
        if (scope === 'meta') p.meta[path] = val;
        else if (scope === 'set') { p.settings[path] = ['backLink', 'dftFromAnalyse', 'spell', 'rxLive', 'hplcSection'].includes(path) ? !!val : path === 'perPage' ? Number(val) : val; if (path === 'rxLive' && val) { const c = selCompound(); if (c && rxHasRows(c)) { c.procAuto = c.procedure; autoCompound(c, 'rx.scale'); } } if (path === 'spell' && val) loadSpell(); if (path === 'hplcSection') { M.syncHplcSection(p); return 'structural'; } }
        else if (scope === 'sty') {
            // font sizes, margins, first page number and spacing are numbers; the page size ("A4", "Letter") is not
            const st = p.style, num = /^el\.\w+\.size$|^page\.(mt|ml|start)$|^line$|^after$/.test(path);
            let v = val;
            if (num) { v = Number(val); if (!Number.isFinite(v) || val === '') return false; }
            setPath(st, path, v);
            if (path === 'page.mt') st.page.mb = v;
            if (path === 'page.ml') st.page.mr = v;
            st.preset = '';
            const pr = $('#swIns [data-sw-preset]'); if (pr && pr.value) { if (!pr.querySelector('option[value=""]')) pr.insertAdjacentHTML('beforeend', '<option value="">Custom</option>'); pr.value = ''; }
        }
        else if (scope.startsWith('sp:')) {
            const id = scope.slice(3), c = p.compounds.find(x => (x.spectra || []).some(y => y.id === id));
            if (!c) return false;
            const sp = c.spectra.find(y => y.id === id); sp[path] = val;
            return path === 'type' ? 'structural' : true;
        }
        else if (scope === 'sec') { const s = p.sections.find(x => x.id === S.sel.sid); if (s) s[path] = val; }
        else if (scope === 'blk') { const f = findBlock(S.sel.bid); if (f) f.b[path] = path === 'scale' ? Number(val) || 1 : path === 'perRow' ? (Number(val) || 0) : path === 'gap' ? (Number(val) >= 0 ? Number(val) : 12) : val; }
        else if (scope === 'tc') { const f = findBlock(S.sel.bid), [ri, ci] = path.split('.').map(Number); const c = f && f.b.rows && f.b.rows[ri] && f.b.rows[ri].cells[ci]; if (c) c.t = val; }
        else if (scope.startsWith('ref:')) { const r = p.references.find(x => x.id === scope.slice(4)); if (r) { r[path] = val; if (path === 'text') delete r.src; } }
        else {
            const c = selCompound(); if (!c) return false;
            if (scope === 'c') {
                // the HRMS formula follows the molecular formula until it is changed on its own (e.g. for a fragment)
                if (path === 'formula' && (!has(c.data.hrms.formula) || c.data.hrms.formula === c.formula)) {
                    c.data.hrms.formula = val;
                    const h = $('#swIns [data-b="c|data.hrms.formula"]'); if (h && h !== t) h.value = val;
                }
                // a calcd. value that matches the old electron-mass setting follows the checkbox (one written by hand stays)
                if (path === 'data.hrms.electron' && has(c.data.hrms.calcd) && has(c.data.hrms.formula)) {
                    const old = SIW.chem.hrms(c.data.hrms.formula, c.data.hrms.adduct, { electron: !val }), nu = SIW.chem.hrms(c.data.hrms.formula, c.data.hrms.adduct, { electron: !!val });
                    if (old.ok && nu.ok && Math.abs(Number(c.data.hrms.calcd) - old.mz) < 0.00006) c.data.hrms.calcd = nu.mz.toFixed(4);
                }
                if (/\.J$/.test(path)) setPath(c, path, String(val).split(/[,;\s]+/).filter(Boolean));
                else setPath(c, path, val);
                autoCompound(c, path);
            } else if (scope === 'rxmode') {
                c.rx.mode = val === 'own' ? 'own' : 'gp'; c.rx.gp = val === 'own' ? '' : val;
                autoCompound(c, 'rx.mode');
            } else if (scope === 'clist') {
                c.data[path].peaks = F.parsePeakList(val, path).peaks;
            } else if (scope === 'irtext') {
                c.data.ir.bands = String(val).split(',').map(x => x.trim()).filter(Boolean).map(x => { const m = /^(\d+(?:\.\d+)?)\s*\(?\s*(vs|s|m|w|br|vw|sh)?\s*\)?$/i.exec(x); return m ? { v: m[1], i: (m[2] || '').toLowerCase() } : { v: x, i: '' }; });
            } else if (scope === 'cref') {
                c.refs = c.refs || [];
                if (val && !c.refs.includes(path)) c.refs.push(path);
                if (!val) c.refs = c.refs.filter(x => x !== path);
            } else if (scope === 'csec') {
                const blk = (() => { for (const s of p.sections) { const x = s.blocks.find(y => y.type === 'compound' && y.cid === c.id); if (x) return { s, x }; } return null; })();
                const to = p.sections.find(s => s.id === val);
                if (to) { if (blk) blk.s.blocks.splice(blk.s.blocks.indexOf(blk.x), 1); to.blocks.push(blk ? blk.x : { id: M.uid('b'), type: 'compound', cid: c.id }); }
                return 'structural';
            } else return false;
        }
        return true;
    }

    function insertToken(targetId, token) {
        const ta = doc.getElementById(targetId); if (!ta) return;
        const a = ta.selectionStart || ta.value.length, b = ta.selectionEnd || a;
        ta.value = ta.value.slice(0, a) + token + ta.value.slice(b);
        ta.focus(); ta.selectionStart = ta.selectionEnd = a + token.length;
        applyInput(ta); changed(false);
    }

    function openPaste(nuc) {
        S.pasteNuc = nuc;
        const d = $('#swPasteDlg'); $('#swPasteText').value = '';
        if (d.showModal) d.showModal(); else d.setAttribute('open', '');
        $('#swPasteText').focus();
    }
    function applyPaste() {
        const c = selCompound(), d = $('#swPasteDlg');
        if (d.close) d.close(); else d.removeAttribute('open');
        if (!c) return;
        const res = F.parsePeakList($('#swPasteText').value, S.pasteNuc);
        const nuc = res.nuc && c.data[res.nuc] ? res.nuc : S.pasteNuc;
        if (!res.peaks.length) { toast('No peaks were found in the pasted text.', 'error'); return; }
        c.data[nuc].peaks = res.peaks;
        if (res.freq) c.data[nuc].freq = res.freq;
        if (res.solvent) c.data[nuc].solvent = res.solvent;
        if (res.tail) c.data[nuc].tail = res.tail;
        S.keepScroll = true;
        changed(true);
        const NL = { h1: '¹H', c13: '¹³C', f19: '¹⁹F', p31: '³¹P', b11: '¹¹B', si29: '²⁹Si' };
        toast(`Read ${res.peaks.length} ${NL[nuc] || nuc} peaks${nuc !== S.pasteNuc ? ` (put under ${NL[nuc] || nuc} NMR)` : ''}.${res.unread.length ? ` Not understood: ${res.unread.slice(0, 3).join('; ')}` : ''}`, res.unread.length ? 'error' : 'ok');
    }

    const ACT = {
        'add-compound': () => {
            const p = P();
            let sid = S.sel.sid || (S.sel.kind === 'compound' && (M.sectionOf(p, S.sel.cid) || {}).id);
            const s = p.sections.find(x => x.id === sid && !x.kind) || p.sections.find(x => /characteri/i.test(x.title)) || p.sections.find(x => !x.kind);
            const after = S.sel.kind === 'compound' ? (s.blocks.find(b => b.type === 'compound' && b.cid === S.sel.cid) || {}).id : null;
            const c = M.addCompound(p, s.id, nextId(), '', after);
            S.sel = { kind: 'compound', cid: c.id }; S.tab = 'edit';
            changed(true);
            const n = $('#swIns [data-b="c|name"]'); if (n) n.focus();
        },
        'add-block': t => {
            const s = P().sections.find(x => x.id === S.sel.sid); if (!s) return;
            const type = t.dataset.t, b = { id: M.uid('b'), type, text: '' };
            if (type === 'table') { delete b.text; b.cap = ''; b.rows = [0, 1, 2].map(r => ({ h: r === 0, cells: [0, 1, 2].map(() => ({ t: r === 0 ? '**Header**' : '' })) })); }
            if (type === 'fig') { delete b.text; b.cap = ''; b.imgs = []; b.scale = 1; b.perRow = 3; b.gap = 12; }
            if (type === 'gp') b.title = 'General Procedure ' + String.fromCharCode(65 + s.blocks.filter(x => x.type === 'gp').length);
            s.blocks.push(b);
            S.sel = { kind: 'block', bid: b.id, sid: s.id };
            changed(true);
            const ta = $('#swIns textarea, #swIns [data-b="blk|text"]'); if (ta) ta.focus();
        },
        // pictures of a figure block / compound
        'fig-add': t => pickPictures(t.dataset.s),
        'fig-lock': t => { const g = figTarget(t.dataset.s), im = g && g.imgs[Number(t.dataset.i)]; if (!im) return; im.lock = im.lock === false; if (im.lock && Number(im.dw) > 0) im.dh = Math.round(im.dw * (im.h || 100) / (im.w || 100) * 10) / 10; S.keepScroll = true; changed(true); },
        'fig-size0': t => { const g = figTarget(t.dataset.s), im = g && g.imgs[Number(t.dataset.i)]; if (!im) return; delete im.dw; delete im.dh; S.keepScroll = true; changed(true); },
        'fig-scheme': t => openScheme(t.dataset.s, t.dataset.i === undefined ? -1 : Number(t.dataset.i)),
        'fig-del': t => { const g = figTarget(t.dataset.s); if (!g) return; const [im] = g.imgs.splice(Number(t.dataset.i), 1); S.keepScroll = true; changed(true); },
        'fig-mv': t => { const g = figTarget(t.dataset.s); if (!g) return; const i = Number(t.dataset.i); const [im] = g.imgs.splice(i, 1); g.imgs.splice(i - 1, 0, im); S.keepScroll = true; changed(true); },
        // tables
        'tr-menu': t => { const r = Number(t.dataset.r); S.tabRow = S.tabRow === r ? undefined : r; S.keepScroll = true; renderInspector(); },
        'tr-op': t => {
            const f = findBlock(S.sel.bid); if (!f || S.tabRow === undefined) return;
            const rows = f.b.rows, i = S.tabRow, r = rows[i]; if (!r) return;
            const op = t.dataset.op;
            if (op === 'head') r.h = !r.h;
            else if (op === 'shade') { const on = !r.cells.some(c => c.fill); r.cells.forEach(c => { c.fill = on ? '#f2f2f2' : ''; }); }
            else if (op === 'up' && i > 0) { rows.splice(i, 1); rows.splice(i - 1, 0, r); S.tabRow = i - 1; }
            else if (op === 'ins') { rows.splice(i + 1, 0, { h: false, cells: r.cells.map(c => ({ t: '', span: c.span || 1 })) }); S.tabRow = i + 1; }
            else if (op === 'del') { if (rows.length > 1) { rows.splice(i, 1); S.tabRow = undefined; } }
            S.keepScroll = true; changed(true);
        },
        'tb-op': t => {
            const f = findBlock(S.sel.bid); if (!f) return;
            const b = f.b, n = Math.max(1, ...b.rows.map(r => r.cells.reduce((a, c) => a + (c.span || 1), 0)));
            if (t.dataset.op === 'row') b.rows.push({ h: false, cells: Array.from({ length: n }, () => ({ t: '' })) });
            if (t.dataset.op === 'col') { b.rows.forEach(r => r.cells.push({ t: r.h ? '**Header**' : '' })); b.cols = null; }
            if (t.dataset.op === 'delcol' && n > 1) { b.rows.forEach(r => { const c = r.cells[r.cells.length - 1]; if ((c.span || 1) > 1) c.span--; else if (r.cells.length > 1) r.cells.pop(); }); b.cols = null; }
            S.keepScroll = true; changed(true);
        },
        'sec-up': () => moveSection(-1), 'sec-down': () => moveSection(1),
        'sec-add': () => { const p = P(), i = p.sections.findIndex(x => x.id === S.sel.sid); const s = { id: M.uid('s'), title: 'New section', kind: '', blocks: [] }; p.sections.splice(i + 1, 0, s); S.sel = { kind: 'section', sid: s.id }; changed(true); const t = $('#swIns [data-b="sec|title"]'); if (t) { t.focus(); t.select(); } },
        'sec-del': () => {
            const p = P(), s = p.sections.find(x => x.id === S.sel.sid); if (!s) return;
            const n = s.blocks.filter(b => b.type === 'compound').length;
            if (!root.confirm(`Delete section "${s.title}"${n ? ` and its ${n} compound${n === 1 ? '' : 's'}` : ''}?`)) return;
            s.blocks.forEach(b => { if (b.type === 'compound') M.removeCompound(p, b.cid); });
            p.sections = p.sections.filter(x => x !== s); S.sel = { kind: 'meta' }; changed(true);
        },
        'blk-up': () => moveSel(-1), 'blk-down': () => moveSel(1),
        'blk-del': () => {
            const f = findBlock(S.sel.bid); if (!f) return;
            const b = f.b, pics = (b.imgs || []).concat(...(b.rows || []).map(r => [].concat(...r.cells.map(c => c.imgs || []))));
            if ((has(b.text) || pics.length || (b.rows || []).some(r => r.cells.some(c => has(c.t)))) && !root.confirm('Delete this block?')) return;
            f.s.blocks.splice(f.s.blocks.indexOf(f.b), 1); S.sel = { kind: 'section', sid: f.s.id }; changed(true); },
        'cmp-del': () => { const c = selCompound(); if (!c || !root.confirm(`Delete compound ${c.id}?`)) return; const s = M.sectionOf(P(), c.id); M.removeCompound(P(), c.id); S.sel = s ? { kind: 'section', sid: s.id } : { kind: 'meta' }; changed(true); },
        'cmp-dup': () => {
            const c = selCompound(); if (!c) return;
            const s = M.sectionOf(P(), c.id), copy = JSON.parse(JSON.stringify(c));
            copy.id = nextId(); P().compounds.push(copy);
            const i = s.blocks.findIndex(b => b.type === 'compound' && b.cid === c.id);
            s.blocks.splice(i + 1, 0, { id: M.uid('b'), type: 'compound', cid: copy.id });
            S.sel = { kind: 'compound', cid: copy.id }; changed(true); toast(`Copied ${c.id} as ${copy.id}.`, 'ok');
        },
        'h1-add': () => { const c = selCompound(); c.data.h1.peaks.push({ shift: '', shift2: '', mult: '', J: [], n: '', note: '' }); S.keepScroll = true; changed(true); const r = $$('#swIns [data-b^="c|data.h1.peaks."][data-b$=".shift"]').pop(); if (r) r.focus(); },
        'h1-del': t => { const c = selCompound(); c.data.h1.peaks.splice(Number(t.dataset.i), 1); S.keepScroll = true; changed(true); },
        'sort': t => { const c = selCompound(), n = t.dataset.n; const top = p => Math.max(Number(p.shift), has(p.shift2) ? Number(p.shift2) : -Infinity); c.data[n].peaks.sort((a, b) => top(b) - top(a)); S.keepScroll = true; changed(true); },
        'paste': t => openPaste(t.dataset.n), 'paste-apply': applyPaste,
        'paste-cancel': () => { const d = $('#swPasteDlg'); if (d.close) d.close(); else d.removeAttribute('open'); },
        'hrms-formula': () => { const c = selCompound(); c.data.hrms.formula = c.formula; S.keepScroll = true; changed(true); },
        'tok': t => insertToken(t.dataset.t, t.dataset.v),
        'fix': t => { const i = S.issues[Number(t.dataset.i)], f = i && (i.fixes || [i.fix])[Number(t.dataset.j || 0)]; if (f) { f.apply(P()); S.keepScroll = true; changed(true); toast(/dictionary/i.test(f.label) ? 'Added to the project dictionary.' : 'Fixed.', 'ok'); } },
        'draw': () => {
            const c = selCompound(); if (!c || !SIW.draw) return;
            SIW.draw.open({ mode: 'compound', id: c.id, label: `for compound ${c.id}`, query: has(c.cas) ? c.cas : '', mol: c.mol, adduct: c.data.hrms.adduct, reagentToo: true, onUse: (r, as) => as === 'reagent' ? useReagent(c, -1, r) : useStructure(c, r) });
        },
        'draw-rx': t => {
            const c = selCompound(), i = Number(t.dataset.i); if (!c || !SIW.draw || !c.rx.rows[i]) return;
            const row = c.rx.rows[i];
            SIW.draw.open({ mode: 'reagent', label: `for reagent row ${i + 1} of ${c.id}`, query: has(row.cas) ? row.cas : String(row.name || '').trim(), onUse: r => useReagent(c, i, r) });
        },
        'rx-add': () => { const c = selCompound(); if (!c) return; c.rx.rows.push({ name: '', equiv: '', mw: '', conc: '', amount: '' }); S.keepScroll = true; changed(true); const n = $(`#swIns [data-b="c|rx.rows.${c.rx.rows.length - 1}.name"]`); if (n) n.focus(); },
        'rx-del': t => { const c = selCompound(); if (!c) return; c.rx.rows.splice(Number(t.dataset.i), 1); autoCompound(c, 'rx.rows'); S.keepScroll = true; changed(true); },
        'rx-write': () => {
            const c = selCompound(); if (!c) return;
            if (!rxHasRows(c)) { toast('Add the reagents to the reaction table first.', 'error'); return; }
            if (has(c.procedure) && c.procedure !== c.procAuto && !confirm('Replace the procedure you wrote by hand?')) return;
            c.procedure = c.procAuto = SIW.auto.procedure(c, P()); autoCompound(c, 'procedure');
            S.keepScroll = true; changed(true); toast('Procedure written from the reaction table.', 'ok');
        },
        'phr': t => acceptPhrase(Number(t.dataset.k)),
        'write-gm': () => {
            const sec = P().sections.find(x => x.id === S.sel.sid); if (!sec || !SIW.auto) return;
            const old = sec.blocks.filter(b => b.auto === 'gm'), edited = old.filter(b => b.text !== b.autoText);
            if (edited.length && !confirm(`${edited.length} of the written paragraphs were edited by hand. Replace them too?`)) return;
            const parts = SIW.auto.generalMethods(P());
            const blocks = parts.map(x => { const text = `**${x.title}:** ${x.text}`; return { id: M.uid('b'), type: 'p', text, auto: 'gm', autoText: text }; });
            const at = old.length ? sec.blocks.indexOf(old[0]) : 0;
            sec.blocks = sec.blocks.filter(b => b.auto !== 'gm');
            sec.blocks.splice(Math.min(at, sec.blocks.length), 0, ...blocks);
            changed(true); toast(`${blocks.length} paragraphs written from the data. Fill in the ‹…› parts (they are listed in Checks).`, 'ok');
        },
        'rep-close': () => { S.importReport = null; S.keepScroll = true; renderInspector(); },
        'dict-del': t => { const p = P(); p.settings.dict = (p.settings.dict || []).filter(w => w !== t.dataset.w); S.keepScroll = true; changed(true); },
        'fix-style': () => { const n = K.fixAllStyle(P()); S.keepScroll = true; changed(true); toast(n ? `${n} style fix${n === 1 ? '' : 'es'} applied.` : 'Nothing to fix.', 'ok'); },
        'review': () => { S.tab = 'review'; renderInspector(); markPreviewSelection(false); const b = $('#swIns'); if (b) b.scrollTop = 0; },
        'rev-run': () => { S.issues = K.all(P()); renderTabs(); renderInspector(); toast(`Checks done: ${S.issues.length} result${S.issues.length === 1 ? '' : 's'}.`, 'ok'); },
        'rev-sel': () => {
            const picked = $$('#swIns input[data-revi]:checked:not(:disabled)').map(x => S.issues[Number(x.dataset.revi)]).filter(Boolean);
            if (!picked.length) { toast('Tick the check results to add as comments.', 'error'); return; }
            const n = addComments(picked.map(issueComment)); S.keepScroll = true; changed(true); toast(`${n} comment${n === 1 ? '' : 's'} added.`, 'ok');
        },
        'rev-all': () => { const n = addComments(S.issues.map(issueComment)); S.keepScroll = true; changed(true); toast(n ? `${n} comment${n === 1 ? '' : 's'} added.` : 'All check results are already comments.', 'ok'); },
        'rev-add': () => {
            const ta = $('#swRevText'), text = ta ? ta.value.trim() : '';
            if (!text) { toast('Write the comment first.', 'error'); if (ta) ta.focus(); return; }
            const key = S.sel.kind === 'meta' ? 'meta' : selKey();
            addComments([{ key: /^(meta|toc|[cbs]:.+)$/.test(key) ? key : 'meta', text, from: 'manual', level: '' }]);
            S.keepScroll = true; changed(true); toast('Comment added.', 'ok');
        },
        'rev-go': t => { const c = P().review.comments[Number(t.dataset.i)]; if (c) select(selFromKey(c.key), { keepTab: true }); },
        'rev-done': t => { const c = P().review.comments[Number(t.dataset.i)]; if (c) { c.done = !c.done; S.keepScroll = true; changed(true); } },
        'rev-del': t => { const R = P().review, i = Number(t.dataset.i); if (R.comments[i] && root.confirm('Delete this comment?')) { R.comments.splice(i, 1); S.keepScroll = true; changed(true); } },
        'rev-clear': () => { const R = P().review, n = R.comments.filter(c => c.done).length; if (!n) { toast('No resolved comments.', 'error'); return; } if (root.confirm(`Delete ${n} resolved comment${n === 1 ? '' : 's'}?`)) { R.comments = R.comments.filter(c => !c.done); S.keepScroll = true; changed(true); } },
        'rev-docx': () => { const f = $('#swRevFix'); S.revFix = f ? f.checked : true; exportDocx({ review: true, fixes: S.revFix }); },
        'tog-outline': () => setOutline(!$('#siwMain').classList.contains('sw-noout')),
        'ref-import': () => $('#swRefFile').click(),
        'ref-add': () => { const p = P(); let n = p.references.length + 1; while (p.references.some(r => r.id === 'r' + n)) n++; p.references.push({ id: 'r' + n, text: '', doi: '' }); S.keepScroll = true; changed(true); const t = $$('#swIns textarea[data-b^="ref:"]').pop(); if (t) t.focus(); },
        'ref-del': t => { const p = P(), r = p.references[Number(t.dataset.i)]; if (!r || !root.confirm(`Delete reference ${Number(t.dataset.i) + 1}? Citations of it will show as errors.`)) return; p.references.splice(Number(t.dataset.i), 1); S.keepScroll = true; changed(true); },
        'ref-up': t => { const a = P().references, i = Number(t.dataset.i); if (i > 0) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; S.keepScroll = true; changed(true); } },
        'ref-down': t => { const a = P().references, i = Number(t.dataset.i); if (i < a.length - 1) { [a[i + 1], a[i]] = [a[i], a[i + 1]]; S.keepScroll = true; changed(true); } },
        'zoom-in': () => setZoom(S.zoom + 0.1),
        'zoom-out': () => setZoom(S.zoom - 0.1),
        'zoom-fit': () => { const w = $('#swPages').clientWidth - 40; setZoom(w / 595); },
        'undo': () => undo(), 'redo': () => redo(),
        'save': () => saveProject(),
        'open': () => $('#swOpen').click(),
        'new': () => {
            if ((P().compounds.length || P().meta.title) && !root.confirm('Start a new, empty SI? The current project will be replaced.')) return;
            allImageIds(true).forEach(id => SIW.store.del(id).catch(() => {}));
            S.P = M.newProject(); S.sel = { kind: 'meta' }; S.tab = 'edit'; S.unmatched = []; changed(true); histReset();
        },
        // spectra
        'sp-pick': () => pickFiles(null),
        'sp-pick-c': () => { const c = selCompound(); if (c) pickFiles(c.id, ($('#swAddType') || {}).value); },
        'sp-go': t => jumpTo('spectrum:' + t.dataset.id),
        'sp-left': t => moveSpectrum(t.dataset.id, -1), 'sp-right': t => moveSpectrum(t.dataset.id, 1),
        'sp-del': t => {
            const f = findSpectrum(t.dataset.id); if (!f || !root.confirm('Remove this spectrum?')) return;
            f.c.spectra.splice(f.c.spectra.indexOf(f.sp), 1); S.keepScroll = true; changed(true);   // the picture stays stored until the project is reopened, so Undo can bring it back
        },
        'sp-rot': t => editPicture(t.dataset.id, SIW.store.rotate),
        'sp-trim': t => editPicture(t.dataset.id, SIW.store.trim, 'There is no white margin to cut away.'),
        'unm-add': t => assignUnmatched(Number(t.dataset.i)),
        'unm-del': t => { const u = S.unmatched.splice(Number(t.dataset.i), 1)[0]; if (u) URL.revokeObjectURL(u.url); S.keepScroll = true; renderInspector(); },
        // style
        'link-col': t => { P().settings.linkColor = t.dataset.v || ''; S.keepScroll = true; changed(true); },
        'back-col': t => { P().settings.backColor = t.dataset.v === 'same' ? '' : t.dataset.v || ''; S.keepScroll = true; changed(true); },
        'sty-el': t => { S.styleEl = t.dataset.el; S.keepScroll = true; renderInspector(); markStyleElement(); const e = $(`#swPages [data-el="${S.styleEl}"]`); if (e) { const host = $('#swPages'); host.scrollBy({ top: e.getBoundingClientRect().top - host.getBoundingClientRect().top - 60, behavior: 'instant' }); } },
        'sty-save': () => { download(JSON.stringify({ app: 'LogiDFT-SIWriter-style', style: style() }, null, 1), 'SI_style.json'); toast('Style saved as SI_style.json.', 'ok'); },
        'sty-load': () => { S.openKind = 'style'; $('#swOpen').click(); },
        // export
        'exp-docx': () => exportDocx(),
        'exp-pdf': () => exportPDF(),
        'exp-csv': () => {
            const rows = [['compound', 'name', 'type', 'file', 'page', 'caption']];
            M.orderedCompounds(P()).forEach(c => (c.spectra || []).forEach(sp => rows.push([c.id, c.name, (X.TYPES[sp.type] || X.TYPES.other).label, sp.file || '', S.pageOf['spectrum:' + sp.id] ? S.pageLabel(S.pageOf['spectrum:' + sp.id]) : '', sp.caption || 'automatic'])));
            download(rows.map(r => r.map(v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(',')).join('\n'), 'SI_spectra.csv', 'text/csv');
        },
        'open-analyse-si': () => { if (NS.AnalyseSI) NS.AnalyseSI.open(); },
        'page-prev': () => goPage(currentPage() - 1), 'page-next': () => goPage(currentPage() + 1)
    };
    // ------------------------------------------------------------------ spectra files
    const allSpectra = () => P().compounds.flatMap(c => c.spectra || []);
    const findSpectrum = id => { for (const c of P().compounds) { const sp = (c.spectra || []).find(x => x.id === id); if (sp) return { c, sp }; } return null; };
    function moveSpectrum(id, dir) {
        const f = findSpectrum(id); if (!f) return;
        const a = f.c.spectra, i = a.indexOf(f.sp), j = i + dir;
        if (j < 0 || j >= a.length) return;
        [a[i], a[j]] = [a[j], a[i]]; S.keepScroll = true; changed(true);
    }
    function insertSpectrum(c, sp) {
        c.spectra = c.spectra || [];
        const rank = t => X.ORDER.indexOf(t);
        const i = c.spectra.findIndex(x => rank(x.type) > rank(sp.type));
        if (i < 0) c.spectra.push(sp); else c.spectra.splice(i, 0, sp);
    }
    async function editPicture(id, fn, noChange) {
        const f = findSpectrum(id); if (!f) return;
        try {
            const blob = await SIW.store.get(id); if (!blob) throw new Error('The picture is missing from this browser.');
            const r = await fn(blob);
            if (!r) { toast(noChange || 'Nothing to change.'); return; }
            await SIW.store.put(id, r.blob); histBlob(id, blob, r.blob); H.label = 'editing a spectrum picture'; f.sp.w = r.w; f.sp.h = r.h; S.keepScroll = true;
            if (f.sp.ole) delete f.sp.ole;   // the edited picture no longer matches the embedded objects (their data goes with the next clean-up)
            changed(true);
        } catch (e) { toast(e.message || String(e), 'error'); }
    }
    function pickFiles(cid, type) {
        let inp = $('#swFiles');
        if (!inp) { inp = doc.createElement('input'); inp.type = 'file'; inp.id = 'swFiles'; inp.multiple = true; inp.accept = 'image/png,image/jpeg,image/gif,image/webp,application/pdf,.pdf'; inp.hidden = true; $('#siwMain').appendChild(inp); }
        inp.onchange = () => { const fs = Array.from(inp.files || []); inp.value = ''; if (fs.length) addFiles(fs, cid, type); };
        inp.click();
    }
    /** Adds picture / PDF files: to compound cid as type when given, else matched by file name; the rest wait in "Files to assign". */
    async function addFiles(files, cid, type) {
        const p = P(), ids = p.compounds.map(c => c.id);
        let added = 0, waiting = 0, low = 0;
        for (const file of files) {
            const isPdf = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name || '');
            if (!isPdf && !/^image\//.test(file.type)) { toast(`${file.name}: not a picture or PDF.`, 'error'); continue; }
            S.busy = `Reading ${file.name || 'pasted picture'}…`; if (S.tab === 'spectra') renderInspector();
            let pics;
            try {
                if (isPdf) pics = await SIW.store.pdfPages(file);
                else { const r = await SIW.store.imageSize(file); URL.revokeObjectURL(r.url); pics = [{ blob: file, w: r.w, h: r.h }]; }
            } catch (e) { toast(`${file.name}: ${e.message || e}`, 'error'); continue; }
            const guess = X.match(file.name || '', ids);
            const theCid = cid || guess.id, c = theCid && M.compoundById(p, theCid);
            for (let n = 0; n < pics.length; n++) {
                const pic = pics[n], name = (file.name || 'pasted picture') + (pics.length > 1 ? ` (page ${n + 1})` : '');
                let ty = type || guess.type;
                if (!ty && c) { const miss = X.expected(c).filter(t => !(c.spectra || []).some(s => s.type === t)); ty = miss[0] || ''; }
                if (c && ty) {
                    const sp = { id: M.uid('sp'), type: ty, file: name, w: pic.w, h: pic.h, caption: '' };
                    try { await SIW.store.put(sp.id, pic.blob); } catch (e) { toast('Could not store the picture: ' + (e.message || e), 'error'); continue; }
                    insertSpectrum(c, sp); added++; if (pic.w < 1000) low++;
                } else {
                    S.unmatched.push({ name, blob: pic.blob, w: pic.w, h: pic.h, url: URL.createObjectURL(pic.blob), cid: c ? c.id : (selCompound() || {}).id || '', type: ty || '', why: !c ? 'no compound number found in the name' : 'type not recognised' });
                    waiting++;
                }
            }
        }
        S.busy = '';
        if (added || waiting) { if (S.tab !== 'spectra') S.tab = 'spectra'; S.keepScroll = true; changed(true); }
        else renderInspector();
        if (added || waiting) toast(`${added ? `Added ${added} spectr${added === 1 ? 'um' : 'a'}.` : ''}${waiting ? ` ${waiting} file${waiting === 1 ? '' : 's'} to assign by hand.` : ''}${low ? ` ${low} low-resolution: may look blurred in print.` : ''}`.trim(), waiting || low ? '' : 'ok');
    }
    async function assignUnmatched(i) {
        const u = S.unmatched[i], c = u && M.compoundById(P(), u.cid);
        if (!c || !u.type) { toast('Choose the compound and the spectrum type first.', 'error'); return; }
        const sp = { id: M.uid('sp'), type: u.type, file: u.name, w: u.w, h: u.h, caption: '' };
        try { await SIW.store.put(sp.id, u.blob); } catch (e) { toast('Could not store the picture: ' + (e.message || e), 'error'); return; }
        insertSpectrum(c, sp); S.unmatched.splice(i, 1); URL.revokeObjectURL(u.url); S.keepScroll = true; changed(true);
    }

    // ------------------------------------------------------------------ project files
    async function saveProject() {
        const p = P(), images = {};
        for (const id of allImageIds(true)) { try { const b = await SIW.store.get(id); if (b) images[id] = await SIW.store.blobToDataURL(b); } catch (e) { /* missing picture: saved without it */ } }
        download(JSON.stringify(Object.assign({}, p, { images }), null, 1), (p.meta.title ? p.meta.title.replace(/[^\w-]+/g, '_').slice(0, 40) : 'SI') + '_SIWriter.json');
        toast('Project saved as a .json file' + (Object.keys(images).length ? ` with ${Object.keys(images).length} picture${Object.keys(images).length === 1 ? '' : 's'}.` : '.'), 'ok');
    }
    async function openProject(text, name) {
        const raw = JSON.parse(text);
        if (raw && raw.app === 'LogiDFT-SIWriter-style') { P().style = SIW.style.upgrade(raw.style); S.keepScroll = true; changed(true); toast('Style loaded.', 'ok'); return; }
        const np = M.fromJSON(text), images = raw.images || {};
        delete np.images;
        for (const [id, url] of Object.entries(images)) { try { await SIW.store.put(id, await SIW.store.dataURLToBlob(url)); } catch (e) { /* skip */ } }
        S.P = np; S.sel = { kind: 'meta' }; S.tab = 'edit'; S.unmatched = [];
        await SIW.store.warm(allImageIds());
        changed(true); histReset(); toast(`Opened ${name}.`, 'ok');
        pruneStore();
    }

    // ------------------------------------------------------------------ import from Word
    async function importWord(file) {
        const cur = P();
        if ((cur.compounds.length || cur.sections.some(x => x.blocks.length)) && !confirm(`Import "${file.name}" as a new project?\n\nThe current project is replaced: use Save Project first if you want to keep it.`)) return;
        toast(`Reading ${file.name}…`);
        try {
            const res = await SIW.importer.importDocx(await file.arrayBuffer());
            S.P = M.upgrade(res.project); S.sel = { kind: 'meta' }; S.unmatched = []; S.search = ''; const sb = $('#swSearch'); if (sb) sb.value = '';
            S.importReport = { name: file.name, lines: res.report };
            changed(true);
            // figures, ChemDraw drawings and pictures in tables, under the ids the project uses
            let lost = 0;
            for (const f of res.figures || []) {
                try {
                    await SIW.store.put(f.id, f.blob);
                    if (f.ole) await storeOle(f.id, f.ole);
                } catch (e) { lost++; }
            }
            // spectra: matched ones go straight to their compound with their caption as written, the rest wait in the Spectra tab
            const rest = [];
            for (const im of res.images) {
                const c = im.cid && im.type && M.compoundById(P(), im.cid);
                if (c && im.w) {
                    const sp = { id: M.uid('sp'), type: im.type, file: im.name, w: im.w, h: im.h, caption: im.capRich || '' };
                    try {
                        await SIW.store.put(sp.id, im.blob);
                        if (im.ole) sp.ole = await storeOle(sp.id, im.ole);   // the MestReNova spectrum and its ChemDraw structures, editable again in the Word export
                        insertSpectrum(c, sp);
                    } catch (e) { lost++; }
                } else rest.push(im);
            }
            for (const im of rest) {
                const f = new File([im.blob], im.name, { type: im.blob.type });
                await addFiles([f], im.cid || null, im.cid ? im.type || null : null);
            }
            if (lost) S.importReport.lines.push(`${lost} picture${lost === 1 ? '' : 's'} could not be stored in this browser (storage full?).`);
            await SIW.store.warm(allImageIds());
            changed(true); histReset();
            pruneStore();
            S.tab = 'checks'; S.keepScroll = false; renderAll();
            if (P().settings.spell !== false) loadSpell();
            const n = res.project.compounds.length;
            toast(`Imported ${file.name}: ${n} compound${n === 1 ? '' : 's'}. The Checks tab lists what to correct.`, 'ok');
        } catch (err) {
            console.error(err);
            toast(`Could not read ${file.name}: ${err.message || err}`, 'error');
        }
    }

    // ------------------------------------------------------------------ export
    /** On the Export tab the Word writer is fetched in the background (once), so the first Word export starts at once. */
    let wordPrefetched = false;
    function prefetchWord() {
        if (wordPrefetched || !SIW.store || !SIW.store.lib) return;
        wordPrefetched = true;
        (root.requestIdleCallback || (f => setTimeout(f, 300)))(() => { SIW.store.lib('docx').catch(() => { wordPrefetched = false; }); });
    }
    async function exportDocx(opts) {
        const o = opts || {};
        toast(o.review ? 'Making the reviewed Word file…' : 'Making the Word file…');
        try {
            const D = await SIW.store.lib('docx');
            const items = documentItems();
            let dftImgs = null;   // the profile figure and structure pictures, drawn by Analyse once per export
            const schemeOle = drawnSchemes();   // drawn schemes -> editable ChemDraw OLE objects, built on demand below
            const images = async id => {
                if (id.startsWith('dft:')) {
                    if (!dftImgs) dftImgs = NS.AnalyseSI ? await NS.AnalyseSI.images() : {};
                    const pic = id === 'dft:fig' ? dftImgs.figure : (dftImgs.structs || [])[Number(id.split(':')[2])];
                    return pic ? pic.png : null;
                }
                const mo = /^(.+)~ole$/.exec(id);
                if (mo && schemeOle[mo[1]]) { try { return SIW.cdxole.schemeToOle(schemeOle[mo[1]]) || null; } catch (e) { return null; } }   // null -> export falls back to the picture
                const mp = /^(.+)~olepv$/.exec(id);
                if (mp && schemeOle[mp[1]]) return null;   // no separate preview: the picture is used
                const b = await SIW.store.get(id); return b ? new Uint8Array(await b.arrayBuffer()) : null;
            };
            let review = null;
            if (o.review) {
                const R = P().review, open = openComments();
                if (!open.length) { toast('No open comments: add some in the Review tab first.', 'error'); return; }
                const ini = n => String(n || 'R').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 4).toUpperCase() || 'R';
                review = { fixes: o.fixes !== false, comments: open.map(c => ({ key: c.key, where: c.where || whereOf(c.key), text: c.text, author: (c.author && c.author !== 'Reviewer' ? c.author : R.reviewer) || 'Reviewer', initials: ini((c.author && c.author !== 'Reviewer' ? c.author : R.reviewer) || 'Reviewer'), date: c.date, fix: c.fix || null })) };
            }
            const docx = await SIW.exporter.buildDocx(items, style(), D, images, aid, Object.assign({}, P().meta, { linkColor: P().settings.linkColor, backColor: P().settings.backColor }), review);
            let blob = await D.Packer.toBlob(docx);
            if (docx.siwOle && docx.siwOle.length) blob = await SIW.exporter.embedOle(blob, docx.siwOle);   // ChemDraw / MestReNova objects stay editable
            const url = URL.createObjectURL(blob), a = doc.createElement('a');
            a.href = url; a.download = (P().meta.title ? P().meta.title.replace(/[^\w-]+/g, '_').slice(0, 40) : 'Supporting_Information') + (review ? '_reviewed' : '') + '.docx';
            doc.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
            toast(review ? `Reviewed Word file saved: ${review.comments.length} comment${review.comments.length === 1 ? '' : 's'}${docx.siwRev ? `, ${docx.siwRev} tracked change${docx.siwRev === 1 ? '' : 's'}` : ''}.` : 'Word file saved.', 'ok');
        } catch (e) { toast('Word export failed: ' + (e.message || e), 'error'); }
    }
    /** Puts the pages, without the app around them, into #swPrint for the browser's print / Save as PDF. */
    function preparePrint() {
        renderPreview();
        let box = $('#swPrint');
        if (!box) { box = doc.createElement('div'); box.id = 'swPrint'; doc.body.appendChild(box); }
        box.innerHTML = $('#swPages').innerHTML;
        ['is-sel', 'sw-stysel', 'flash', 'sw-cmt'].forEach(c => $$('.' + c, box).forEach(e => e.classList.toggle(c, false)));
        $$('.sw-page', box).forEach(pg => { pg.style.zoom = ''; });
        // the copy's SVG gradients would point at the ids of the hidden preview, so give them their own
        $$('svg', box).forEach((svg, n) => {
            if (!svg.querySelector('[id]')) return;
            const own = id => id + '_p' + n;
            svg.innerHTML = svg.innerHTML.replace(/\bid="([^"]+)"/g, (_, id) => `id="${own(id)}"`).replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${own(id)})`).replace(/href="#([^"]+)"/g, (_, id) => `href="#${own(id)}"`);
        });
        const G = geom();
        let pc = doc.getElementById('swPrintPage');
        if (!pc) { pc = doc.createElement('style'); pc.id = 'swPrintPage'; doc.head.appendChild(pc); }
        pc.textContent = `@page{size:${G.W}pt ${G.H}pt;margin:0}`;
        doc.documentElement.classList.add('sw-printing');
        return box;
    }
    function endPrint() { doc.documentElement.classList.toggle('sw-printing', false); const b = $('#swPrint'); if (b) b.innerHTML = ''; const pc = doc.getElementById('swPrintPage'); if (pc) pc.textContent = ''; }
    function printPDF() {
        preparePrint();
        root.addEventListener('afterprint', endPrint, { once: true });
        setTimeout(() => root.print(), 50);
    }

    /** Export > PDF: the pages as a PDF file, made in the browser (text, pictures, links and bookmarks). */
    async function exportPDF() {
        if (S.pdfBusy) return;
        S.pdfBusy = true;
        const btn = $('[data-sw="exp-pdf"]'); if (btn) btn.disabled = true;
        const zoom = S.zoom;
        try {
            toast('Making the PDF…', 'ok');
            S.zoom = 1; renderPreview();
            const host = $('#swPages');
            ['is-sel', 'sw-stysel', 'flash', 'sw-cmt'].forEach(c => $$('.' + c, host).forEach(e => e.classList.toggle(c, false)));
            const G = geom(), p = P();
            const blob = await SIW.pdf.make({
                pages: $$('.sw-page', host), W: G.W, H: G.H,
                info: { title: (p.meta && p.meta.title) || 'Supporting Information', subject: 'Supporting Information', author: (p.meta && p.meta.authors) || '' },
                progress: (i, n) => { if (i % 5 === 0 || i === n) toast(`Making the PDF… page ${i} of ${n}`, 'ok'); }
            });
            const url = URL.createObjectURL(blob), a = doc.createElement('a');
            a.href = url; a.download = (p.meta && p.meta.title ? p.meta.title.replace(/[^\w-]+/g, '_').slice(0, 40) : 'Supporting_Information') + '.pdf';
            doc.body.appendChild(a); a.click(); a.parentNode.removeChild(a); setTimeout(() => URL.revokeObjectURL(url), 4000);
            toast(`PDF saved (${S.pageCount} pages).`, 'ok');
        } catch (e) { toast('PDF export failed: ' + (e.message || e), 'error'); }
        finally {
            S.zoom = zoom; renderPreview(); markPreviewSelection(false);
            S.pdfBusy = false; if (btn) btn.disabled = false;
        }
    }

    // dry: only say whether the move is possible (the button is greyed out when it is not)
    function moveSection(dir, dry) {
        const a = P().sections, i = a.findIndex(x => x.id === S.sel.sid), j = i + dir;
        if (i < 0 || j < 0 || j >= a.length) return false;
        if (dry) return true;
        [a[i], a[j]] = [a[j], a[i]]; changed(true); return true;
    }
    function moveSel(dir, dry) {
        const bid = S.sel.kind === 'block' ? S.sel.bid : S.sel.kind === 'compound' ? (findBlockOfCompound(S.sel.cid) || {}).id : null;
        const f = bid && findBlock(bid); if (!f) return false;
        const i = f.s.blocks.indexOf(f.b), j = i + dir;
        if (j >= 0 && j < f.s.blocks.length) { if (dry) return true; [f.s.blocks[i], f.s.blocks[j]] = [f.s.blocks[j], f.s.blocks[i]]; changed(true); return true; }
        // past the end of the section: move into the neighbouring section
        const secs = P().sections, si = secs.indexOf(f.s), t = secs[si + dir];
        if (!t || t.kind === 'refs' || M.isSpecKind(t.kind)) return false;
        if (dry) return true;
        f.s.blocks.splice(i, 1);
        if (dir < 0) t.blocks.push(f.b); else t.blocks.unshift(f.b);
        changed(true); return true;
    }
    const findBlockOfCompound = cid => { for (const s of P().sections) { const b = s.blocks.find(x => x.type === 'compound' && x.cid === cid); if (b) return b; } return null; };

    // ------------------------------------------------------------------ editing on the page
    // Double-click a section title, sub-heading, paragraph, general procedure or procedure on the page and type there.
    // Bold / italic (Ctrl+B / Ctrl+I), sub- and superscript (Ctrl+= / Ctrl+Shift+=) and the compound, reference and
    // product tokens are kept; pasted text comes in as plain text. Enter or a click elsewhere keeps the change, Esc drops it.
    const edSource = ed => {
        const [kind, a, b] = ed.split(':'), p = P();
        if (kind === 'sec') { const s = p.sections.find(x => x.id === a); return s ? { plain: true, get: () => s.title || '', set: v => { s.title = v; } } : null; }
        if (kind === 'h2' || kind === 'blk' || kind === 'gp') { const f = findBlock(a); if (!f) return null; return { plain: kind === 'h2', get: () => f.b.text || '', set: v => { f.b.text = v; } }; }
        if (kind === 'proc') {
            const c = M.compoundById(p, a); if (!c) return null;
            const parts = () => String(c.procedure || '').split(/\n{2,}/).filter(x => x.trim());
            return { c, get: () => (parts()[Number(b)] || '').trim(), set: v => { const L = parts(); if (L.length) L[Number(b)] = v; else L.push(v); c.procedure = L.filter(x => x.trim()).join('\n\n'); } };
        }
        return null;
    };
    const escMark = t => String(t).replace(/\*/g, '\\*').replace(/([\^_])(?=\{)/g, '\\$1');
    /** The edited block back to SI Writer text: **bold**, *italic*, ^{sup}, _{sub}, {{compound:x}}, {{ref:a,b}}, {{product}}. */
    function markupOf(el) {
        const walk = (node, inFmt) => {
            let out = '';
            node.childNodes.forEach(n => {
                if (n.nodeType === 3) { out += inFmt ? n.nodeValue.replace(/\*/g, '\\*') : escMark(n.nodeValue); return; }
                if (n.nodeType !== 1) return;
                const t = n.tagName;
                if (n.dataset && n.dataset.tok) { out += `{{${n.dataset.tok}}}`; return; }
                if (t === 'A' && n.dataset && n.dataset.link) {
                    const i = n.dataset.link.indexOf(':'), kd = n.dataset.link.slice(0, i), id = n.dataset.link.slice(i + 1);
                    if (kd === 'compound') out += `{{compound:${id}}}`;
                    else if (kd === 'ref') out += `\u0001${id}\u0001`;
                    return;   // the View links of spectra are made again from the spectra
                }
                if (t === 'BR') { out += '\n'; return; }
                if (n.classList && n.classList.contains('swph')) return;   // "Procedure not written yet."
                if (t === 'DIV' || t === 'P') { const inner = walk(n, inFmt); if (inner.trim()) out += (out && !/\n$/.test(out) ? '\n' : '') + inner; return; }
                if (inFmt) { out += walk(n, true); return; }   // no nested formatting inside bold / italic
                const inner = walk(n, /^(B|STRONG|I|EM)$/.test(t));
                if (!inner) return;
                // spaces typed inside bold / italic go outside the markers: " **slowly**"
                const wrap = mk => { const m2 = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner); out += m2[2] ? m2[1] + mk + m2[2] + mk + m2[3] : inner; };
                if (t === 'B' || t === 'STRONG') wrap('**');
                else if (t === 'I' || t === 'EM') wrap('*');
                else if (t === 'SUP') out += inner === ',' ? '\u0002' : `^{${inner}}`;
                else if (t === 'SUB') out += `_{${inner}}`;
                else out += inner;
            });
            return out;
        };
        let m = walk(el, false).replace(/\u00a0/g, ' ');
        // reference numbers next to each other ("1,2") are one citation
        m = m.replace(/\u0001([^\u0001]+)\u0001(?:\u0002\u0001([^\u0001]+)\u0001)+/g, all => `{{ref:${all.split(/[\u0001\u0002]+/).filter(Boolean).join(',')}}}`)
             .replace(/\u0001([^\u0001]+)\u0001/g, '{{ref:$1}}').replace(/\u0002/g, '^{,}');
        return m.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    function startEdit(el, x, y) {
        if (S.editing) return;
        const src = edSource(el.dataset.ed); if (!src) return;
        const before = el.innerHTML;
        // the number of a heading and the View links of a procedure are not part of the text
        if (src.plain || /^(sec|h2):/.test(el.dataset.ed)) el.textContent = src.get();
        else if (/^gp:/.test(el.dataset.ed)) { const b0 = el.querySelector(':scope > b'); if (b0) { b0.remove(); if (el.firstChild && el.firstChild.nodeType === 3) el.firstChild.nodeValue = el.firstChild.nodeValue.replace(/^\s+/, ''); } }
        el.querySelectorAll('a[data-link^="spectrum:"], a.sw-vb, a.sw-vt').forEach(a => a.remove());
        el.querySelectorAll('.swph').forEach(x => x.remove());
        el.querySelectorAll('.sw-tok').forEach(x => x.setAttribute('contenteditable', 'false'));
        S.editing = { el, src, before, text: src.get() };
        el.contentEditable = 'true'; el.spellcheck = true; el.classList.add('sw-editing');
        el.focus();
        try { const r = doc.caretRangeFromPoint && doc.caretRangeFromPoint(x, y); if (r && el.contains(r.startContainer)) { const sel = root.getSelection(); sel.removeAllRanges(); sel.addRange(r); } } catch (e) { /* caret at the start */ }
    }
    function endEdit(keep) {
        const E = S.editing; if (!E) return;
        S.editing = null;
        E.el.contentEditable = 'false'; E.el.classList.remove('sw-editing');
        if (keep) {
            let v = E.src.plain ? E.el.textContent.replace(/\s+/g, ' ').trim() : markupOf(E.el);
            if (!E.src.plain) {
                // keep the text as it was written when the page would look the same, and plain formula digits where they are subscripted anyway
                const ctx = { refNumber: id => M.refNumber(P(), id), product: E.src.c ? F.productRuns(E.src.c) : null };
                const look = t => F.toHTML(F.richText(t, ctx));
                // each X_{2} that the formula rule subscripts anyway is written plainly (CH2Cl2), the others stay explicit (H_{2}O)
                const want = look(v);
                for (let pos = 0, rel; (rel = v.slice(pos).search(/[A-Za-z)\]]_\{\d+\}/)) >= 0; ) {
                    const i = pos + rel, m = /^([A-Za-z)\]])_\{(\d+)\}/.exec(v.slice(i)), cand = v.slice(0, i) + m[1] + m[2] + v.slice(i + m[0].length);
                    if (look(cand) === want) { v = cand; pos = i + 1; } else pos = i + m[0].length;
                }
                if (look(v) === look(E.text)) v = E.text;
            }
            if (v !== E.text) { H.label = 'editing on the page'; E.src.set(v); S.previewPending = false; S.keepScroll = true; changed(true); return; }
        }
        S.previewPending = false; renderPreview();
    }

    // ------------------------------------------------------------------ events
    function bind() {
        const main = $('#siwMain');
        main.addEventListener('click', e => {
            const a = e.target.closest('[data-sw]');
            if (a && ACT[a.dataset.sw]) { e.preventDefault(); if (!/^(undo|redo)$/.test(a.dataset.sw)) { if (H.timer) histCapture(); histLabelFrom(a); } ACT[a.dataset.sw](a); return; }
            const tab = e.target.closest('[data-tab]');
            if (tab) { S.tab = tab.dataset.tab; renderInspector(); markPreviewSelection(false); markStyleElement(); return; }
            const jmp = e.target.closest('[data-jump]');
            if (jmp) { e.preventDefault(); jumpTo(jmp.dataset.jump); return; }
            const lkrow = e.target.closest('[data-lk]');
            if (lkrow) { select(selFromKey(lkrow.dataset.lk), { keepTab: true }); return; }
            const row = e.target.closest('.sw-tr');
            if (row) {
                if (row.dataset.sid && row.classList.contains('sec') && e.target.closest('.car')) { toggleSection(row.dataset.sid); return; }
                select(selFromKey(row.dataset.key, row)); return;
            }
            const lk = e.target.closest('a.sw-lk');
            if (lk && S.tab !== 'style') { e.preventDefault(); jumpTo(lk.dataset.link); return; }
            if (lk) e.preventDefault();
            const go = e.target.closest('[data-goto]');
            if (go) { jumpTo(go.dataset.goto); return; }
            const pk = e.target.closest('.sw-page [data-k]');
            if (pk && S.tab === 'style') { S.styleEl = pk.dataset.el; S.keepScroll = true; renderInspector(); markStyleElement(); const r = $(`#swIns [data-elrow="${S.styleEl}"]`); if (r) r.scrollIntoView({ block: 'nearest' }); return; }
            if (pk) { select(selFromKey(pk.dataset.k), { scroll: false, keepTab: true }); return; }
            const iss = e.target.closest('[data-iss]');
            if (iss) { const i = S.issues[Number(iss.dataset.iss)]; if (i && i.cid) { select({ kind: 'compound', cid: i.cid }); focusField(i.field); } else if (i && i.field === 'refs') { const s = P().sections.find(x => x.kind === 'refs'); if (s) select({ kind: 'refs', sid: s.id }); } return; }
            const goc = e.target.closest('[data-goc]');
            if (goc) select({ kind: 'compound', cid: goc.dataset.goc }, { keepTab: S.tab === 'spectra' });
        });
        // Ctrl/Cmd + mouse wheel (and trackpad pinch) zooms the page preview.
        $('#swPages').addEventListener('wheel', e => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
            setZoom(S.zoom * Math.exp(-Math.max(-100, Math.min(100, d)) * 0.001), e.clientX, e.clientY);
        }, { passive: false });
        $('#swPages').addEventListener('scroll', () => { if (!S.navT) S.navT = root.requestAnimationFrame(() => { S.navT = 0; updatePageNav(); }); }, { passive: true });
        // spectra: drop files anywhere in the workspace, or paste a copied picture (MestReNova, ChemDraw)
        main.addEventListener('dragover', e => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; main.classList.add('sw-dropping'); } });
        main.addEventListener('dragleave', e => { if (!main.contains(e.relatedTarget)) main.classList.remove('sw-dropping'); });
        main.addEventListener('drop', e => {
            main.classList.remove('sw-dropping');
            const fs = e.dataTransfer && Array.from(e.dataTransfer.files || []);
            if (!fs || !fs.length) return;
            e.preventDefault();
            const word = fs.find(f => /\.docx$/i.test(f.name));
            if (word) { importWord(word); return; }
            if (fs.some(f => /\.doc$/i.test(f.name))) { toast('Old .doc files cannot be read: open it in Word and save as .docx.', 'error'); return; }
            const json = fs.find(f => /\.json$/i.test(f.name));
            if (json) { json.text().then(t => openProject(t, json.name)).catch(err => toast(err.message || 'Could not open that file.', 'error')); return; }
            const onCard = e.target.closest && e.target.closest('[data-grp="spectra"]');
            addFiles(fs, onCard && selCompound() ? selCompound().id : null);
        });
        doc.addEventListener('paste', e => {
            if ($('#app').dataset.mode !== 'siwriter' || $('#siwMain').hidden) return;
            const fs = Array.from((e.clipboardData && e.clipboardData.files) || []).filter(f => /^image\//.test(f.type));
            if (!fs.length) return;
            e.preventDefault();
            const c = selCompound();
            const named = fs.map((f, i) => new File([f], `pasted-${Date.now()}-${i}.png`, { type: f.type || 'image/png' }));
            addFiles(named, c ? c.id : null, c && S.tab === 'spectra' && $('#swAddType') ? $('#swAddType').value : null);
        });
        main.addEventListener('pointerdown', () => { S.ptrDown = true; }, true);
        doc.addEventListener('pointerup', () => {
            if (!S.ptrDown) return;
            setTimeout(() => { S.ptrDown = false; if (S.rrPending) { S.rrPending = false; S.keepScroll = true; renderAll(); } }, 0);
        }, true);
        const phrEv = e => { const t = e.target; if (t && t.dataset && t.dataset.phr) updatePhrases(t); };
        main.addEventListener('keyup', e => { if (/^Arrow|Home|End/.test(e.key)) phrEv(e); });
        main.addEventListener('click', phrEv);
        main.addEventListener('focusout', e => { const t = e.target; if (t && t.dataset && t.dataset.phr) setTimeout(() => { if (doc.activeElement !== t) { const b = $(`.sw-phr[data-for="${t.id}"]`); if (b && !b.matches(':hover')) b.innerHTML = ''; } }, 150); });
        main.addEventListener('keydown', e => {
            const t = e.target;
            if (t && t.dataset && t.dataset.phr && e.key === 'Enter' && (e.ctrlKey || e.metaKey) && S.phr && S.phr.id === t.id && S.phr.list.length) { e.preventDefault(); acceptPhrase(0); }
        });
        main.addEventListener('input', e => {
            const t = e.target;
            if (t.id === 'swSearch') { S.search = t.value; renderOutline(); return; }
            if (t.id === 'swReviewer') { P().review.reviewer = t.value.slice(0, 80); changed(false); return; }
            if (t.id === 'swRevText' || t.dataset.revi !== undefined || t.id === 'swRevFix') return;
            if (t.dataset && t.dataset.phr) setTimeout(() => updatePhrases(t), 0);
            if (t.dataset.b === 'cid') return;   // renamed on change
            if (t.dataset.swTok !== undefined) return;
            const r = applyInput(t);
            if (r === 'structural') { changed(true); return; }
            if (r) changed(false);
        });
        main.addEventListener('change', e => {
            const t = e.target;
            if (t.dataset.swTok !== undefined) { if (t.value) insertToken(t.dataset.swTok, t.dataset.kind === 'ref' ? `{{ref:${t.value}}}` : `{{compound:${t.value}}}`); t.value = ''; return; }
            if (t.dataset.b === 'cid') {
                const c = selCompound(), v = t.value.trim();
                if (!c || v === c.id) return;
                if (!v || /\s/.test(v)) { toast('A compound number cannot be empty or contain spaces.', 'error'); t.value = c.id; return; }
                if (!M.renameCompound(P(), c.id, v)) { toast(`Compound ${v} already exists.`, 'error'); t.value = c.id; return; }
                S.sel = { kind: 'compound', cid: v }; changed(true); return;
            }
            if (t.dataset.unm !== undefined) { const u = S.unmatched[Number(t.dataset.unm)]; if (u) u[t.dataset.f] = t.value; return; }
            if (t.dataset.swRefstyle !== undefined) {
                const p = P(), RI = SIW.refimport; p.settings.refStyle = RI.styleOf(t.value);
                const r = RI.restyle(p.references, p.settings.refStyle);
                S.keepScroll = true; changed(true);
                toast(`${RI.STYLES[p.settings.refStyle].label.replace(/ \(.*/, '')} style: ${r.changed} reference${r.changed === 1 ? '' : 's'} rewritten${r.kept ? `, ${r.kept} left as typed (not in a form that can be read back)` : ''}.`, 'ok');
                return;
            }
            if (t.dataset.swPreset !== undefined) { if (!t.value) return; P().style = SIW.style.preset(t.value); S.keepScroll = true; changed(true); return; }
            if (t.dataset.rr) rerenderSoon();
        });
        $('#swOpen').addEventListener('change', e => {
            const f = e.target.files && e.target.files[0]; e.target.value = '';
            if (!f) return;
            S.openKind = '';
            if (/\.docx$/i.test(f.name)) { importWord(f); return; }
            if (/\.doc$/i.test(f.name)) { toast('Old .doc files cannot be read: open it in Word and save as .docx.', 'error'); return; }
            f.text().then(txt => openProject(txt, f.name)).catch(err => toast(err.message || 'Could not open that file.', 'error'));
        });
        $('#swRefFile').addEventListener('change', e => {
            const files = [...(e.target.files || [])]; e.target.value = '';
            if (files.length) importReferences(files);
        });
        // outline keyboard: ↑/↓ move, ←/→ fold sections, Alt+↑/↓ reorder, Enter edit, Delete remove
        $('#swSearch').addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.preventDefault(); e.target.value = ''; S.search = ''; renderOutline(); return; }
            if (e.key === 'Enter' || e.key === 'ArrowDown') {
                e.preventDefault();
                const hits = $$('#swTree .sw-tr.hit'); if (!hits.length) return;
                const at = hits.findIndex(r => r.classList.contains('sel'));
                const r = e.key === 'ArrowDown' ? hits[0] : hits[e.shiftKey ? (at <= 0 ? hits.length - 1 : at - 1) : (at + 1) % hits.length];
                select(selFromKey(r.dataset.key, r));
                if (e.key === 'ArrowDown') { const n = $(`#swTree [data-key="${CSS.escape(r.dataset.key)}"]`); if (n) n.focus(); }
            }
        });
        doc.addEventListener('keydown', e => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !$('#siwMain').hidden) { e.preventDefault(); const i = $('#swSearch'); i.focus(); i.select(); }
        });
        $('#swTree').addEventListener('keydown', e => {
            const row = e.target.closest('.sw-tr'); if (!row) return;
            const rows = $$('#swTree .sw-tr'), i = rows.indexOf(row);
            const go = j => { const r = rows[Math.max(0, Math.min(rows.length - 1, j))]; if (r) { select(selFromKey(r.dataset.key, r)); const n = $(`#swTree [data-key="${CSS.escape(r.dataset.key)}"]`); if (n) n.focus(); } };
            if (e.key === 'ArrowDown' && !e.altKey) { e.preventDefault(); go(i + 1); }
            else if (e.key === 'ArrowUp' && !e.altKey) { e.preventDefault(); go(i - 1); }
            else if (e.key === 'Home') { e.preventDefault(); go(0); }
            else if (e.key === 'End') { e.preventDefault(); go(rows.length - 1); }
            else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && row.dataset.sid && row.classList.contains('sec')) { e.preventDefault(); toggleSection(row.dataset.sid, e.key === 'ArrowRight'); }
            else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); if (S.sel.kind === 'section') moveSection(e.key === 'ArrowUp' ? -1 : 1); else moveSel(e.key === 'ArrowUp' ? -1 : 1); }
            else if (e.key === 'Enter') { e.preventDefault(); const f = $('#swIns input, #swIns textarea, #swIns select'); if (f) f.focus(); }
            else if (e.key === 'Delete') { e.preventDefault(); if (S.sel.kind === 'compound') ACT['cmp-del'](); else if (S.sel.kind === 'block') ACT['blk-del'](); }
        });
        // drag to reorder blocks (and to move compounds between sections)
        const tree = $('#swTree');
        tree.addEventListener('dragstart', e => { const r = e.target.closest('.sw-tr[draggable]'); if (!r) return; S.dragBid = r.dataset.bid; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', r.dataset.key); } catch (x) { /* ignore */ } });
        tree.addEventListener('dragover', e => {
            if (!S.dragBid) return;
            const r = e.target.closest('.sw-tr'); $$('.drop-before,.drop-into', tree).forEach(x => x.classList.remove('drop-before', 'drop-into'));
            if (!r || !(r.dataset.bid || r.classList.contains('sec'))) return;
            e.preventDefault(); r.classList.add(r.dataset.bid ? 'drop-before' : 'drop-into');
        });
        tree.addEventListener('dragleave', e => { if (!tree.contains(e.relatedTarget)) $$('.drop-before,.drop-into', tree).forEach(x => x.classList.remove('drop-before', 'drop-into')); });
        tree.addEventListener('drop', e => {
            const r = e.target.closest('.sw-tr'), bid = S.dragBid; S.dragBid = null;
            $$('.drop-before,.drop-into', tree).forEach(x => x.classList.remove('drop-before', 'drop-into'));
            if (!r || !bid) return;
            e.preventDefault();
            if (r.dataset.bid) moveBlock(bid, { beforeBid: r.dataset.bid });
            else { const s = P().sections.find(x => x.id === r.dataset.sid); if (s && (s.kind === 'refs' || M.isSpecKind(s.kind))) { toast('Compounds and text cannot go into that section.', 'error'); return; } moveBlock(bid, { sid: r.dataset.sid }); }
        });
        tree.addEventListener('dragend', () => { S.dragBid = null; });
        // header actions
        $$('#swHdr [data-sw]').forEach(b => b.addEventListener('click', () => ACT[b.dataset.sw] && ACT[b.dataset.sw](b)));
        // editing on the page
        const pagesEl = $('#swPages');
        pagesEl.addEventListener('dblclick', e => {
            if (S.editing) return;
            const el = e.target.closest('[data-ed]'); if (!el || e.target.closest('a[data-link^="spectrum:"], a.sw-vb, a.sw-vt')) return;
            e.preventDefault(); startEdit(el, e.clientX, e.clientY);
        });
        pagesEl.addEventListener('keydown', e => {
            const E = S.editing; if (!E || !E.el.contains(e.target)) return;
            e.stopPropagation();
            if (e.key === 'Escape') { e.preventDefault(); endEdit(false); return; }
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); endEdit(true); return; }
            if (e.key === 'Enter' && e.shiftKey && E.src.plain) { e.preventDefault(); return; }
            if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) { e.preventDefault(); if (!E.src.plain) doc.execCommand(e.shiftKey ? 'superscript' : 'subscript'); return; }
            if ((e.ctrlKey || e.metaKey) && /^[biu]$/i.test(e.key) && E.src.plain) e.preventDefault();
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') e.preventDefault();   // no underline in SI Writer text
        }, true);
        pagesEl.addEventListener('paste', e => {
            const E = S.editing; if (!E || !E.el.contains(e.target)) return;
            e.preventDefault();
            const t = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
            doc.execCommand('insertText', false, E.src.plain ? t.replace(/\s+/g, ' ') : t);
        });
        pagesEl.addEventListener('drop', e => { if (S.editing && S.editing.el.contains(e.target)) { e.preventDefault(); e.stopPropagation(); } }, true);
        pagesEl.addEventListener('focusout', e => { const E = S.editing; if (E && e.target === E.el) setTimeout(() => { if (S.editing === E && !E.el.contains(doc.activeElement)) endEdit(true); }, 0); });
        // Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z): inside a text box the browser's own undo works on that box first
        doc.addEventListener('keydown', e => {
            if (!(e.ctrlKey || e.metaKey) || e.altKey || $('#siwMain').hidden) return;
            const k = e.key.toLowerCase();
            if (k === 's') { e.preventDefault(); if (doc.querySelector('dialog[open]')) return; if (S.editing) endEdit(true); saveProject(); return; }   // Ctrl+S: Save Project, as in Analyse
            if (k !== 'z' && k !== 'y') return;
            const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
            if (doc.querySelector('dialog[open]') || (t && t.closest && t.closest('dialog'))) return;   // a dialog (Draw or Find a Structure …) has its own undo
            e.preventDefault(); if (k === 'y' || e.shiftKey) redo(); else undo();
        });
        histButtons();
        $('#swPasteText').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) applyPaste(); });
    }
    // A field that rebuilds the inspector fires 'change' on blur, i.e. on the mousedown of the next click.
    // Rebuilding then would swallow that click, so wait until the pointer is released.
    function rerenderSoon() {
        if (S.ptrDown) { S.rrPending = true; return; }
        // after the focus has moved on (Tab), so the field it moved to can be focused again after the rebuild
        setTimeout(() => { if (S.ptrDown) { S.rrPending = true; return; } S.keepScroll = true; renderAll(); }, 0);
    }
    function toggleSection(sid, open) {
        const o = open === undefined ? S.collapsed.has(sid) : open;
        if (o) S.collapsed.delete(sid); else S.collapsed.add(sid);
        renderOutline();
    }
    function focusField(field) {
        const g = $(`#swIns [data-grp*="${CSS.escape(field)}"]`) || $(`#swIns [data-f*="${CSS.escape(field)}"]`);
        if (g) { g.scrollIntoView({ block: 'start' }); const f = g.querySelector('input, textarea, select'); if (f) f.focus({ preventScroll: true }); }
    }

    // ------------------------------------------------------------------ entry
    function show() {
        build();
        if (!S.P) {
            const saved = M.load();
            S.P = saved || M.newProject();
            histReset();
            // pictures live in IndexedDB: make them displayable, then redraw the pages; drop leftovers of earlier projects
            // (only when the saved project was read, so an unreadable save never costs its pictures)
            if (saved) pruneStore();
            SIW.store.warm(allImageIds()).then(missing => { renderPreview(); if (missing.length) toast(`${missing.length} picture${missing.length === 1 ? ' is' : 's are'} missing from this browser: add ${missing.length === 1 ? 'it' : 'them'} again or open the saved project.`, 'error'); }).catch(() => {});
        }
        renderAll();
        if (P().settings.spell !== false) loadSpell();
    }
    function loadSpell() {
        if (!SIW.spell || SIW.spell.isReady()) return;
        SIW.spell.ready().then(ok => { if (ok && S.P) { S.keepScroll = true; renderAll(); } });
    }
    SIW.ui = { show, state: S, render: renderAll, undo, redo, _hist: H, _preparePrint: preparePrint, _endPrint: endPrint, _addFiles: addFiles, _items: () => S.items };
})(typeof window !== 'undefined' ? window : globalThis);
