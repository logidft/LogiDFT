/*
 * LogiDFT SI Writer - the workspace: outline (left), page preview (centre), inspector (right).
 * Lives in index.html as a third workspace next to Analyse and Builder. Everything stays in this browser.
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT, doc = root.document;
    if (!doc || !NS || !NS.SIW || !NS.SIW.model) return;
    const SIW = NS.SIW, F = SIW.fmt, M = SIW.model, K = SIW.checks, C = SIW.chem;
    const $ = (s, c) => (c || doc).querySelector(s);
    const $$ = (s, c) => Array.from((c || doc).querySelectorAll(s));
    const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const has = v => v !== undefined && v !== null && String(v).trim() !== '';
    const ic = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

    const PAGE_H = 842, PAGE_TOP = 72, PAGE_BOTTOM = 72, BODY_H = PAGE_H - PAGE_TOP - PAGE_BOTTOM;
    const S = { P: null, sel: { kind: 'meta' }, tab: 'edit', zoom: 1, built: false, issues: [], saveT: 0, prevT: 0, search: '', collapsed: new Set(), pageOf: {}, saveWarned: false };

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
    function changed(structural) {
        clearTimeout(S.saveT);
        S.saveT = setTimeout(() => { if (!M.save(P()) && !S.saveWarned) { S.saveWarned = true; toast('This browser did not let the SI Writer save its data (storage full or blocked). Use Save project to keep a copy.', 'error'); } }, 400);
        if (structural) renderAll(); else soft();
    }
    function soft() {
        S.issues = K.all(P());
        renderOutline(); renderTabs(); renderInlineIssues(); renderHeader();
        clearTimeout(S.prevT); S.prevT = setTimeout(renderPreview, 180);
    }
    function renderAll() {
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
    <div class="sw-ph">Outline<span class="r"><button type="button" class="sw-bt sm" data-sw="add-compound" title="Add a compound to the selected section">+ Compound</button></span></div>
    <div class="sw-search"><input type="search" id="swSearch" placeholder="Search compounds, sections, text…" aria-label="Search the outline"></div>
    <div class="sw-tree" id="swTree" role="tree" aria-label="Sections and compounds"></div>
    <div class="sw-legend"><span><i style="background:#22c55e"></i>procedure</span><span><i style="background:#38bdf8"></i>data complete</span><span><i style="background:#c084fc"></i>spectra</span><span><i style="background:#f59e0b"></i>needs attention</span></div>
    <div class="sw-stats" id="swStats"></div>
  </aside>
  <section class="sw-col sw-mid" aria-label="Page preview">
    <div class="sw-ctb">
      <button type="button" class="sw-bt sm" data-sw="zoom-out" title="Zoom out" aria-label="Zoom out">−</button><span id="swZoom" class="sw-mini">100%</span><button type="button" class="sw-bt sm" data-sw="zoom-in" title="Zoom in" aria-label="Zoom in">+</button>
      <button type="button" class="sw-bt sm" data-sw="zoom-fit" title="Fit the page width">Fit</button>
      <span class="r"><span id="swPageInfo"></span></span>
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
    <div class="sw-row" style="justify-content:flex-end;margin-top:8px"><button type="button" class="sw-bt" data-sw="paste-cancel">Cancel</button><button type="button" class="sw-bt pri" data-sw="paste-apply">Read peaks</button></div>
  </dialog>
  <input type="file" id="swOpen" accept=".json,application/json" hidden>`;
        bind();
    }

    function renderHeader() {
        const t = $('#swTitle'); if (!t) return;
        const p = P();
        const pages = S.pageCount ? ` · ${S.pageCount} pages` : '';
        t.textContent = (p.meta.title || 'Untitled SI') + pages + ` · ${p.compounds.length} compound${p.compounds.length === 1 ? '' : 's'}`;
    }

    // ------------------------------------------------------------------ outline
    function rowsForOutline() {
        const p = P(), rows = [], q = S.search.trim().toLowerCase();
        const match = (...t) => !q || t.some(x => String(x || '').toLowerCase().includes(q));
        if (match('title page', p.meta.title)) rows.push({ key: 'meta', d: 0, html: `<span class="car"></span><span class="num"></span><span class="nm">Title page</span>` });
        if (match('table of contents')) rows.push({ key: 'toc', d: 0, html: `<span class="car"></span><span class="num"></span><span class="nm">Table of Contents</span><span class="swtag">auto</span>` });
        p.sections.forEach((s, si) => {
            const open = !S.collapsed.has(s.id) || !!q;
            const kids = [];
            let sub = 0;
            s.blocks.forEach(b => {
                if (b.type === 'compound') {
                    const c = M.compoundById(p, b.cid); if (!c) return;
                    if (!match(c.id, c.name, c.formula)) return;
                    const st = K.status(p, c, S.issues);
                    const dots = `<span class="sw-dots" aria-hidden="true"><i class="p ${st.procedure}"></i><i class="d ${st.data}"></i><i class="s ${st.spectra}"></i></span>`;
                    kids.push({ key: 'c:' + c.id, bid: b.id, sid: s.id, d: 1, drag: true, label: `${c.id} ${c.name}`, html: `<span class="cid">${esc(c.id || '?')}</span><span class="nm">${esc(c.name || 'unnamed compound')}</span>${dots}` });
                } else if (b.type === 'h2') {
                    sub++;
                    if (match(b.text)) kids.push({ key: 'b:' + b.id, bid: b.id, sid: s.id, d: 1, drag: true, html: `<span class="num">${si + 1}.${sub}</span><span class="nm">${esc(b.text || 'Sub-heading')}</span>` });
                } else if (b.type === 'gp') {
                    if (match(b.title, b.text)) kids.push({ key: 'b:' + b.id, bid: b.id, sid: s.id, d: 1, drag: true, html: `<span class="num">GP</span><span class="nm">${esc(b.title || 'General procedure')}</span>` });
                } else if (match(b.text)) {
                    kids.push({ key: 'b:' + b.id, bid: b.id, sid: s.id, d: 1, drag: true, cls: 'dim', html: `<span class="num">¶</span><span class="nm">${esc(String(b.text || 'Empty paragraph').replace(/\{\{[^}]*\}\}|\*\*|[*^_{}]/g, '').slice(0, 80))}</span>` });
                }
            });
            const tag = s.kind === 'refs' ? `<span class="swtag">${p.references.length}</span>` : s.kind === 'spectra' ? '<span class="swtag">auto</span>' : s.kind === 'dft' ? '<span class="swtag">from Analyse</span>' : '';
            if (!q || kids.length || match(s.title)) {
                rows.push({ key: 's:' + s.id, sid: s.id, d: 0, cls: 'sec', sec: true, open, html: `<span class="car">${s.blocks.length ? (open ? '▼' : '▶') : ''}</span><span class="num">${si + 1}</span><span class="nm">${esc(s.title)}</span>${tag}` });
                if (open) rows.push(...kids);
            }
        });
        return rows;
    }
    function renderOutline() {
        const tree = $('#swTree'); if (!tree) return;
        const rows = rowsForOutline(), cur = selKey();
        const focusKey = doc.activeElement && doc.activeElement.closest && doc.activeElement.closest('#swTree') ? doc.activeElement.dataset.key : null;
        tree.innerHTML = rows.map(r => `<div class="sw-tr ${r.cls || ''}${r.key === cur ? ' sel' : ''}" role="treeitem" style="--d:${r.d}" data-key="${esc(r.key)}"${r.bid ? ` data-bid="${esc(r.bid)}"` : ''}${r.sid ? ` data-sid="${esc(r.sid)}"` : ''}${r.sec ? ` aria-expanded="${r.open}"` : ''} aria-selected="${r.key === cur}" tabindex="${r.key === cur ? 0 : -1}"${r.drag ? ' draggable="true"' : ''}>${r.html}</div>`).join('')
            || '<div class="sw-empty">Nothing matches the search.</div>';
        if (!tree.querySelector('[tabindex="0"]')) { const f = tree.querySelector('.sw-tr'); if (f) f.tabIndex = 0; }
        if (focusKey) { const r = tree.querySelector(`[data-key="${CSS.escape(focusKey)}"]`); if (r) r.focus(); }
        const p = P(), st = $('#swStats');
        const errs = S.issues.filter(i => i.level === 'error').length, warns = S.issues.filter(i => i.level === 'warn').length;
        st.innerHTML = `<b>${p.compounds.length}</b> compounds · <b>${p.references.length}</b> references · ${errs ? `<span class="sw-errc">${errs} error${errs === 1 ? '' : 's'}</span>` : '<span class="sw-ok">no errors</span>'}${warns ? ` · <span class="sw-warnc">${warns} warning${warns === 1 ? '' : 's'}</span>` : ''}`;
    }

    function select(sel, opts) {
        S.sel = sel;
        if (S.tab !== 'edit' && !(opts && opts.keepTab)) S.tab = 'edit';
        renderOutline(); renderTabs(); renderInspector(); markPreviewSelection(opts && opts.scroll !== false);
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
    function compoundItems(p, c, refNum) {
        const k = 'c:' + c.id, g = 'g:' + c.id, out = [];
        const exists = id => !!M.compoundById(p, id);
        const mark = runs => runs.map(r => (r.link && r.link.kind === 'compound' && !exists(r.link.id) ? Object.assign({}, r, { cls: 'bad' }) : r));
        out.push({ k, g, keepNext: true, anchor: 'compound:' + c.id, cls: 'blk cn', html: `${esc(c.name || 'Unnamed compound')} (${esc(c.id)})` });
        if (has(c.procedure)) {
            const runs = mark(F.richText(c.procedure, { refNumber: refNum, product: F.productRuns(c) }));
            out.push({ k, g, cls: 'blk', html: F.toHTML(runs) });
        } else out.push({ k, g, cls: 'blk', html: '<span class="ph">Procedure not written yet.</span>' });
        const d = c.data, bullets = [
            F.tlcRuns(d.tlc), F.nmrRuns('h1', d.h1), F.nmrRuns('c13', d.c13), F.nmrRuns('f19', d.f19), F.nmrRuns('p31', d.p31),
            F.nmrRuns('b11', d.b11), F.nmrRuns('si29', d.si29), F.irRuns(d.ir), F.hrmsRuns(d.hrms, C), F.eaRuns(d.ea, C, c.formula),
            F.mpRuns(d.mp), F.rotationRuns(d.rot), has(d.other) ? F.richText(d.other, { refNumber: refNum }) : null
        ].filter(Boolean);
        bullets.forEach(r => out.push({ k, g, cls: 'blk bl tight', html: F.toHTML(r) }));
        if (c.known) {
            const refs = (c.refs || []).map(id => ({ id, n: refNum(id) }));
            const sup = refs.map(r => `<a class="sw-lk sw-lk-ref" data-link="ref:${esc(r.id)}" href="#"><sup>${r.n === null ? '?' : r.n}</sup></a>`).join('<sup>,</sup>');
            out.push({ k, g, cls: 'blk bl cont', html: `The characterization data matched the reported values.${sup}` });
        }
        out[out.length - 1].cls += ' last';
        return out;
    }

    function documentItems() {
        const p = P(), items = [];
        const refNum = id => M.refNumber(p, id);
        // title page
        items.push({ k: 'meta', cls: 'blk ttl', html: '<div style="height:120px"></div><div style="font-size:16px">Supporting Information</div><div style="font-size:12px;margin:4px 0 18px">for</div>' });
        items.push({ k: 'meta', cls: 'blk ttl', html: `<div style="font-size:17px;font-weight:700;line-height:1.35">${esc(p.meta.title || 'Title of the paper')}</div>` });
        items.push({ k: 'meta', cls: 'blk ttl', html: `<div style="font-size:12.5px;margin-top:6px">${esc(p.meta.authors || 'Authors')}</div><div style="height:60px"></div><div>${esc(p.meta.affiliation || '')}</div><div>${p.meta.email ? 'Email: ' + esc(p.meta.email) : ''}</div>` });
        // table of contents
        items.push({ k: 'toc', breakBefore: true, cls: 'blk h1', html: 'Table of Contents' });
        p.sections.forEach((s, i) => items.push({ k: 's:' + s.id, cls: 'blk toc', html: `<span>${i + 1}. ${esc(s.title)}</span><span class="dots"></span><span data-pg="${esc(s.id)}">S?</span>`, link: s.id }));
        // sections
        p.sections.forEach((s, si) => {
            const n = si + 1;
            items.push({ k: 's:' + s.id, breakBefore: si === 0, keepNext: true, anchor: 'section:' + s.id, cls: 'blk h1', html: `${n}. ${esc(s.title)}` });
            if (s.kind === 'refs') {
                if (!p.references.length) items.push({ k: 's:' + s.id, cls: 'blk', html: '<span class="ph">No references yet. Select this section to add them.</span>' });
                p.references.forEach((r, i) => items.push({ k: 's:' + s.id, anchor: 'ref:' + r.id, cls: 'blk ref', html: `(${i + 1})&nbsp;&nbsp;${F.toHTML(F.richText(r.text))}${r.doi ? ` DOI: ${esc(r.doi)}` : ''}` }));
                return;
            }
            if (s.kind === 'spectra') { items.push({ k: 's:' + s.id, cls: 'blk', html: '<span class="ph">The spectra pages are built here from the spectra attached to each compound (next stage: spectra manager).</span>' }); return; }
            if (s.kind === 'dft') { items.push({ k: 's:' + s.id, cls: 'blk', html: '<span class="ph">This section is filled from the Analyse workspace (the DFT SI) when the document is exported.</span>' }); }
            let sub = 0;
            s.blocks.forEach(b => {
                if (b.type === 'compound') { const c = M.compoundById(p, b.cid); if (c) items.push(...compoundItems(p, c, refNum)); return; }
                const k = 'b:' + b.id;
                if (b.type === 'h2') { sub++; items.push({ k, keepNext: true, anchor: 'block:' + b.id, cls: 'blk h2', html: `${n}.${sub} ${esc(b.text || '')}` }); return; }
                if (b.type === 'gp') { items.push({ k, anchor: 'block:' + b.id, cls: 'blk', html: `<b>${esc(b.title || 'General Procedure')}:</b> ${F.toHTML(F.richText(b.text, { refNumber: refNum }))}` }); return; }
                items.push({ k, cls: 'blk', html: has(b.text) ? F.toHTML(F.richText(b.text, { refNumber: refNum })) : '<span class="ph">Empty paragraph</span>' });
            });
            if (!s.blocks.length && !s.kind) items.push({ k: 's:' + s.id, cls: 'blk', html: '<span class="ph">Empty section.</span>' });
        });
        return items;
    }

    /** Lays the items out on A4 pages (whole blocks; a compound entry is kept on one page when it fits). */
    function paginate(items) {
        const meas = $('#swMeasure');
        meas.innerHTML = items.map(it => `<div class="${it.cls}">${it.html}</div>`).join('');
        const hs = Array.from(meas.children).map(e => e.offsetHeight);
        const groupH = {};
        items.forEach((it, i) => { if (it.g) groupH[it.g] = (groupH[it.g] || 0) + hs[i]; });
        const pages = [[]]; let used = 0;
        const newPage = () => { if (pages[pages.length - 1].length) { pages.push([]); used = 0; } };
        items.forEach((it, i) => {
            const h = hs[i];
            if (it.breakBefore) newPage();
            if (it.g && (i === 0 || items[i - 1].g !== it.g)) { const gh = groupH[it.g]; if (gh <= BODY_H && used + gh > BODY_H) newPage(); }
            if (it.keepNext && i + 1 < items.length && used + h + Math.min(hs[i + 1], 60) > BODY_H) newPage();
            if (used + h > BODY_H) newPage();
            pages[pages.length - 1].push(it); used += h;
        });
        meas.innerHTML = '';
        return pages;
    }

    function renderPreview() {
        const host = $('#swPages'); if (!host || $('#siwMain').hidden) return;
        const scroll = host.scrollTop;
        const pages = paginate(documentItems());
        const pageOf = {};
        pages.forEach((pg, i) => pg.forEach(it => { if (it.anchor && !(it.anchor in pageOf)) pageOf[it.anchor] = i + 1; }));
        S.pageOf = pageOf; S.pageCount = pages.length;
        host.innerHTML = pages.map((pg, i) => `<div class="sw-page" data-page="${i + 1}" style="zoom:${S.zoom}"><div class="sw-flow">${pg.map(it =>
            `<div class="${it.cls}" data-k="${esc(it.k)}"${it.anchor ? ` data-anchor="${esc(it.anchor)}"` : ''}${it.link ? ` data-goto="section:${esc(it.link)}"` : ''}>${it.html}</div>`).join('')}</div><div class="pf">S${i + 1}</div></div>`).join('');
        $$('[data-pg]', host).forEach(e => { const n = pageOf['section:' + e.dataset.pg]; e.textContent = n ? 'S' + n : ''; });
        host.scrollTop = scroll;
        $('#swPageInfo').textContent = `${pages.length} page${pages.length === 1 ? '' : 's'}`;
        $('#swZoom').textContent = Math.round(S.zoom * 100) + '%';
        renderHeader();
        markPreviewSelection(!!S.scrollNext); S.scrollNext = false;
    }
    function markPreviewSelection(scroll) {
        const host = $('#swPages'); if (!host) return;
        const key = selKey();
        $$('.is-sel', host).forEach(e => e.classList.remove('is-sel'));
        const els = $$(`[data-k="${CSS.escape(key)}"]`, host).filter(e => !e.classList.contains('toc') || key === 'toc');
        els.forEach(e => e.classList.add('is-sel'));
        if (scroll && els.length) {
            const e = els[0], hr = host.getBoundingClientRect(), er = e.getBoundingClientRect();
            if (er.top < hr.top + 10 || er.top > hr.bottom - 60) host.scrollTop += er.top - hr.top - 40;
        }
    }
    function jumpTo(anchor) {
        const host = $('#swPages');
        const e = host.querySelector(`[data-anchor="${CSS.escape(anchor)}"]`);
        if (!e) { toast('That link points to something that is not in the document.', 'error'); return; }
        const hr = host.getBoundingClientRect(), er = e.getBoundingClientRect();
        host.scrollTop += er.top - hr.top - 30;
        e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash');
        if (e.dataset.k && e.dataset.k !== 'toc') select(selFromKey(e.dataset.k), { scroll: false });
    }

    // ------------------------------------------------------------------ inspector
    function renderTabs() {
        const t = $('#swTabs'); if (!t) return;
        const errs = S.issues.filter(i => i.level === 'error').length, warns = S.issues.filter(i => i.level === 'warn').length;
        const n = errs + warns;
        t.innerHTML = [['edit', 'Edit'], ['checks', `Checks${n ? `<span class="cnt${errs ? ' err' : ''}">${n}</span>` : ''}`], ['project', 'Project']]
            .map(([k, l]) => `<button type="button" role="tab" aria-selected="${S.tab === k}" class="${S.tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('');
    }
    function renderInspector() {
        renderTabs();
        const box = $('#swIns'); if (!box) return;
        const top = box.scrollTop;
        if (S.tab === 'checks') box.innerHTML = checksHTML();
        else if (S.tab === 'project') box.innerHTML = projectHTML();
        else box.innerHTML = editHTML();
        renderInlineIssues();
        if (S.keepScroll) box.scrollTop = top;
        S.keepScroll = false;
    }

    const inp = (bind, val, attrs) => `<input data-b="${esc(bind)}" value="${esc(val)}" ${attrs || ''}>`;
    const fld = (label, bind, val, attrs, cls) => `<label class="${cls || ''}"><span class="lt">${label}</span>${inp(bind, val, attrs)}</label>`;
    const sel = (bind, val, opts, attrs) => `<select data-b="${esc(bind)}" ${attrs || ''}>${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
    const chk = (label, bind, on, attrs) => `<label><input type="checkbox" data-b="${esc(bind)}"${on ? ' checked' : ''} ${attrs || ''}> ${label}</label>`;
    const grp = (title, fields, body, right) => `<div class="sw-grp" data-grp="${fields}"><div class="gh">${title}<span class="r">${right || ''}</span></div><div class="gb">${body}<div class="sw-gi" data-f="${fields}"></div></div></div>`;
    const tokenBar = (target, withProduct) => {
        const p = P();
        return `<div class="sw-row" style="margin-top:5px">
          ${withProduct ? `<button type="button" class="sw-bt sm" data-sw="tok" data-t="${target}" data-v="{{product}}" title="Inserts: 3c as a colourless oil (24 mg, 0.15 mmol, 72%)">Product clause</button>` : ''}
          <select data-sw-tok="${target}" data-kind="compound" aria-label="Insert a link to a compound"><option value="">Link compound…</option>${p.compounds.map(c => `<option value="${esc(c.id)}">${esc(c.id)} ${esc((c.name || '').slice(0, 30))}</option>`).join('')}</select>
          <select data-sw-tok="${target}" data-kind="ref" aria-label="Insert a citation"><option value="">Cite reference…</option>${p.references.map((r, i) => `<option value="${esc(r.id)}">(${i + 1}) ${esc(r.text.slice(0, 40))}</option>`).join('')}</select>
        </div><p class="sw-help"><code>**bold**</code> <code>*italic*</code> <code>^{sup}</code> <code>_{sub}</code> · formulas such as CH2Cl2 or KMnO4 get subscripts automatically</p>`;
    };
    const nmrList = peaks => peaks.filter(p => has(p.shift)).map(p => F.plainText(F.xPeakRuns(p))).join(', ');

    function editHTML() {
        const p = P(), s = S.sel;
        if (s.kind === 'meta') return `${!p.compounds.length ? `<div class="sw-start" style="margin:6px auto 16px"><h3>Start your Supporting Information</h3>Fill in the title page here, then add sections and compounds from the outline.<br>To see a finished entry first, load the example.<div class="sw-row"><button type="button" class="sw-bt pri" data-sw="example">Load the example</button><button type="button" class="sw-bt" data-sw="add-compound">+ First compound</button></div></div>` : ''}
          <div class="sw-ph" style="padding:0;border:0;height:24px">Title page</div>
          <div class="sw-fl" style="--c:1">${fld('Title of the paper', 'meta|title', p.meta.title)}${fld('Authors (mark the corresponding author with *)', 'meta|authors', p.meta.authors)}${fld('Affiliation', 'meta|affiliation', p.meta.affiliation)}${fld('Email of the corresponding author', 'meta|email', p.meta.email)}</div>
          <p class="sw-help">Pages are numbered S1, S2 … The Table of Contents is made from the sections.</p>`;
        if (s.kind === 'toc') return '<div class="sw-empty">The Table of Contents is generated from the section titles, with their page numbers.<br>Rename or reorder sections in the outline.</div>';
        if (s.kind === 'compound') return compoundHTML(selCompound());
        if (s.kind === 'section' || s.kind === 'refs') {
            const sec = p.sections.find(x => x.id === s.sid); if (!sec) return '';
            const i = p.sections.indexOf(sec);
            let body = `<div class="sw-fl" style="--c:1">${fld(`Section ${i + 1} title`, 'sec|title', sec.title)}</div>`;
            if (sec.kind === 'refs') body += refsHTML();
            else if (sec.kind === 'spectra') body += '<p class="sw-help">Spectra pages are generated from the spectra attached to each compound (spectra manager comes in the next stage).</p>';
            else {
                if (sec.kind === 'dft') body += '<p class="sw-help">The DFT section is filled from the Analyse workspace when you export. Paragraphs added here come before it.</p>';
                body += `<div class="sw-row" style="margin:4px 0 10px"><button type="button" class="sw-bt sm" data-sw="add-block" data-t="p">+ Paragraph</button><button type="button" class="sw-bt sm" data-sw="add-block" data-t="h2">+ Sub-heading</button><button type="button" class="sw-bt sm" data-sw="add-block" data-t="gp">+ General procedure</button><button type="button" class="sw-bt sm" data-sw="add-compound">+ Compound</button></div>`;
            }
            body += `<div class="sw-row" style="margin-top:6px"><button type="button" class="sw-bt sm" data-sw="sec-up">Move up</button><button type="button" class="sw-bt sm" data-sw="sec-down">Move down</button><button type="button" class="sw-bt sm" data-sw="sec-add">+ New section after</button>${sec.kind ? '' : '<button type="button" class="sw-bt sm danger" data-sw="sec-del">Delete section</button>'}</div>`;
            return body;
        }
        if (s.kind === 'block') {
            const f = findBlock(s.bid); if (!f) return '';
            const b = f.b;
            const kind = b.type === 'h2' ? 'Sub-heading' : b.type === 'gp' ? 'General procedure' : 'Paragraph';
            let body = `<div class="sw-ph" style="padding:0;border:0;height:24px">${kind} · section ${M.sectionNumber(p, f.s.id)}</div>`;
            if (b.type === 'h2') body += `<div class="sw-fl" style="--c:1">${fld('Sub-heading', 'blk|text', b.text)}</div>`;
            else {
                if (b.type === 'gp') body += `<div class="sw-fl" style="--c:1">${fld('Name', 'blk|title', b.title, 'placeholder="General Procedure A"')}</div>`;
                body += `<textarea rows="9" data-b="blk|text" id="swBlkText" aria-label="Text">${esc(b.text)}</textarea>${tokenBar('swBlkText', false)}`;
            }
            body += `<div class="sw-row" style="margin-top:10px"><button type="button" class="sw-bt sm" data-sw="blk-up">Move up</button><button type="button" class="sw-bt sm" data-sw="blk-down">Move down</button><button type="button" class="sw-bt sm danger" data-sw="blk-del">Delete</button></div>`;
            return body;
        }
        return '';
    }

    function refsHTML() {
        const p = P();
        return `<div class="sw-grp"><div class="gh">References<span class="r">${p.references.length}</span></div><div class="gb">
          ${p.references.map((r, i) => `<div style="border-top:1px solid var(--sw-line);padding:6px 0">
            <div class="sw-row" style="margin-bottom:4px"><b>(${i + 1})</b><span class="sw-mini">cite as <code>{{ref:${esc(r.id)}}}</code></span><span style="margin-left:auto"></span>
              <button type="button" class="sw-bt sm" data-sw="ref-up" data-i="${i}" aria-label="Move up">↑</button><button type="button" class="sw-bt sm" data-sw="ref-down" data-i="${i}" aria-label="Move down">↓</button><button type="button" class="sw-bt sm danger" data-sw="ref-del" data-i="${i}" aria-label="Delete reference">✕</button></div>
            <textarea rows="2" data-b="ref:${esc(r.id)}|text" aria-label="Reference ${i + 1}">${esc(r.text)}</textarea>
            <input data-b="ref:${esc(r.id)}|doi" value="${esc(r.doi || '')}" placeholder="DOI, e.g. 10.1021/jo00408a041" style="width:100%;margin-top:4px" aria-label="DOI of reference ${i + 1}"></div>`).join('')}
          <button type="button" class="sw-bt sm" data-sw="ref-add" style="margin-top:6px">+ Reference</button>
          <div class="sw-gi" data-f="refs"></div></div></div>`;
    }

    function compoundHTML(c) {
        if (!c) return '';
        const p = P(), d = c.data;
        const fp = has(c.formula) ? C.parseFormula(c.formula) : null;
        const mw = fp && !fp.error ? C.molarMass(fp.counts) : null;
        const sec = M.sectionOf(p, c.id);
        let h = `<div class="sw-idrow"><span class="sw-badge" title="Compound number"><input data-b="cid" value="${esc(c.id)}" aria-label="Compound number"></span><input data-b="c|name" value="${esc(c.name)}" placeholder="IUPAC name" style="flex:1" aria-label="Compound name"></div>
          <div class="sw-fl" style="--c:3">
            <label>Role${sel('c|role', c.role, M.ROLES)}</label>
            <label>Section${sel('csec', sec ? sec.id : '', p.sections.filter(s => !s.kind).map(s => [s.id, `${M.sectionNumber(p, s.id)}. ${s.title}`]))}</label>
            <label>Formula${inp('c|formula', c.formula, 'placeholder="C10H17BrO" data-rr="1"')}</label>
          </div>
          <div class="sw-chk">${chk('Known compound', 'c|known', c.known, 'data-rr="1"')}${chk('Solid', 'c|solid', c.solid)}${chk('Enantioenriched', 'c|chiral', c.chiral, 'data-rr="1"')}${mw ? `<span class="sw-mini" style="margin-left:auto">MW ${mw.toFixed(2)}</span>` : ''}</div>
          <div class="sw-gi" data-f="id,name,formula,section" style="margin:-4px 0 8px"></div>`;
        // procedure and yield
        h += grp('Procedure &amp; yield', 'procedure,appearance,yield,dr,ee',
            `<textarea rows="6" data-b="c|procedure" id="swProc" aria-label="Procedure" placeholder="Following general procedure A, using … to obtain the pure product {{product}}.">${esc(c.procedure)}</textarea>${tokenBar('swProc', true)}
            <div class="sw-fl" style="--c:4;margin-top:8px">${fld('Appearance', 'c|appearance', c.appearance, 'placeholder="colourless oil"', 'span2')}
              <label class="span2">Mass<span class="sw-row" style="flex-wrap:nowrap">${inp('c|yield.mass', c.yield.mass, 'style="flex:1;width:0"')}${sel('c|yield.massUnit', c.yield.massUnit, ['mg', 'g'], 'style="width:60px" aria-label="Mass unit"')}</span></label>
              ${fld('mmol', 'c|yield.mmol', c.yield.mmol)}
              ${fld('Yield %', 'c|yield.pct', c.yield.pct)}${fld('Limiting reagent (mmol)', 'c|limitingMmol', c.limitingMmol, 'title="mmol of the limiting starting material, for the yield check"')}${fld('Yield note', 'c|yield.note', c.yield.note, 'placeholder="over two steps"', 'span2')}
              ${fld('dr', 'c|dr', c.dr, 'placeholder="5:1"')}${fld('dr determined by', 'c|drMethod', c.drMethod, 'placeholder="crude ¹H NMR"', 'span2')}${fld('ee %', 'c|ee', c.ee)}
            </div>`);
        if (c.known) {
            h += grp('Known compound', 'refs', `<p class="sw-help" style="margin:0 0 6px">Prints "The characterization data matched the reported values." with these references:</p>
              <div class="sw-chk">${p.references.length ? p.references.map((r, i) => chk(`(${i + 1}) ${esc(r.text.slice(0, 38))}…`, 'cref|' + r.id, (c.refs || []).includes(r.id))).join('') : '<span class="sw-mini">No references yet: add them in the References section.</span>'}</div>`);
        }
        h += grp('TLC', 'tlc', `<div class="sw-fl" style="--c:4;margin:0">${fld('Eluent', 'c|data.tlc.eluent', d.tlc.eluent, 'placeholder="EtOAc:Hexane"', 'span2')}${fld('Ratio', 'c|data.tlc.ratio', d.tlc.ratio, 'placeholder="1:9"')}${fld('R<sub>f</sub>', 'c|data.tlc.rf', d.tlc.rf)}${fld('Stain / visualization', 'c|data.tlc.stain', d.tlc.stain, 'placeholder="KMnO4, UV"', 'all')}</div>`);
        // ¹H table
        const rows = d.h1.peaks.map((pk, i) => `<tr><td>${inp(`c|data.h1.peaks.${i}.shift`, pk.shift, 'aria-label="δ"')}</td><td>${inp(`c|data.h1.peaks.${i}.shift2`, pk.shift2, 'aria-label="to δ (range)"')}</td><td>${inp(`c|data.h1.peaks.${i}.mult`, pk.mult, 'aria-label="multiplicity"')}</td><td>${inp(`c|data.h1.peaks.${i}.J`, (pk.J || []).join(', '), 'aria-label="J in Hz"')}</td><td>${inp(`c|data.h1.peaks.${i}.n`, pk.n, 'aria-label="number of H"')}</td><td class="x"><button type="button" data-sw="h1-del" data-i="${i}" aria-label="Delete peak">×</button></td></tr>`).join('');
        h += grp('<span><sup>1</sup>H NMR</span>', 'h1', `<div class="sw-fl" style="--c:2">${fld('MHz', 'c|data.h1.freq', d.h1.freq)}${fld('Solvent', 'c|data.h1.solvent', d.h1.solvent, 'list="swSolv"')}</div>
            <table class="sw-pk"><colgroup><col style="width:20%"><col style="width:20%"><col style="width:15%"><col><col style="width:12%"><col style="width:20px"></colgroup><tr><th>δ</th><th>to δ</th><th>mult</th><th>J (Hz)</th><th>nH</th><th></th></tr>${rows}</table>
            <div class="sw-row" style="margin-top:6px"><button type="button" class="sw-bt sm" data-sw="h1-add">+ Peak</button><button type="button" class="sw-bt sm" data-sw="paste" data-n="h1">Paste peak list…</button><button type="button" class="sw-bt sm" data-sw="sort" data-n="h1">Sort high → low</button></div>`);
        h += grp('<span><sup>13</sup>C NMR</span>', 'c13', `<div class="sw-fl" style="--c:2">${fld('MHz', 'c|data.c13.freq', d.c13.freq)}${fld('Solvent', 'c|data.c13.solvent', d.c13.solvent, 'list="swSolv"')}</div>
            <textarea rows="3" data-b="clist|c13" aria-label="13C peaks" placeholder="219.7, 52.7, 161.2 (d, J = 245.1 Hz)">${esc(nmrList(d.c13.peaks))}</textarea>
            <div class="sw-row" style="margin-top:6px"><button type="button" class="sw-bt sm" data-sw="paste" data-n="c13">Paste peak list…</button><button type="button" class="sw-bt sm" data-sw="sort" data-n="c13">Sort high → low</button></div>`);
        // other nuclei: shown when the formula has the element or there is data
        const counts = fp && !fp.error ? fp.counts : {};
        [['f19', 'F', '19', 'F'], ['p31', 'P', '31', 'P'], ['b11', 'B', '11', 'B'], ['si29', 'Si', '29', 'Si']].forEach(([key, el, mass, sym]) => {
            if (!counts[el] && !d[key].peaks.some(x => has(x.shift))) return;
            h += grp(`<span><sup>${mass}</sup>${sym} NMR</span>`, key, `<div class="sw-fl" style="--c:2">${fld('MHz', `c|data.${key}.freq`, d[key].freq)}${fld('Solvent', `c|data.${key}.solvent`, d[key].solvent, 'list="swSolv"')}</div>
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
            <div class="sw-row" style="margin-top:6px">${has(c.formula) && !has(d.hrms.formula) ? `<button type="button" class="sw-bt sm" data-sw="hrms-formula">Use ${esc(c.formula)}</button>` : ''}
              <span class="sw-mini">${r ? (r.ok ? `calcd. for ${esc(r.ion)} = <b>${r.mz.toFixed(4)}</b>${Number.isFinite(ppmV) ? ` · Δ ${ppmV.toFixed(1)} ppm` : ''}` : esc(r.error)) : 'Enter the formula of M; the ion is worked out from the adduct.'}</span>
              <label class="sw-mini" style="margin-left:auto;display:inline-flex;gap:4px;align-items:center"><input type="checkbox" data-b="c|data.hrms.electron"${d.hrms.electron ? ' checked' : ''} data-rr="1"> electron mass</label></div>`);
        const ea = C.analysis(c.formula) || {};
        h += grp('Elemental analysis', 'ea', `<div class="sw-fl" style="--c:4;margin:0">${['C', 'H', 'N', 'S'].map(el => fld(`${el} found${ea[el] !== undefined ? ` (calcd ${ea[el].toFixed(2)})` : ''}`, `c|data.ea.found.${el}`, d.ea.found[el])).join('')}</div>`);
        h += grp('Melting point', 'mp', `<div class="sw-fl" style="--c:3;margin:0">${fld('From °C', 'c|data.mp.lo', d.mp.lo)}${fld('To °C', 'c|data.mp.hi', d.mp.hi)}${fld('Solvent (optional)', 'c|data.mp.solvent', d.mp.solvent)}</div>`);
        if (c.chiral || has(d.rot.value)) h += grp('Optical rotation [α]<sub>D</sub>', 'rot,ee', `<div class="sw-fl" style="--c:4;margin:0">${fld('Value', 'c|data.rot.value', d.rot.value, 'placeholder="+12.3"')}${fld('T (°C)', 'c|data.rot.temp', d.rot.temp)}${fld('c (g/100 mL)', 'c|data.rot.c', d.rot.c)}${fld('Solvent', 'c|data.rot.solvent', d.rot.solvent)}</div>`);
        h += grp('Other data line', 'other', `<input data-b="c|data.other" value="${esc(d.other)}" style="width:100%" placeholder="e.g. UV-vis (MeCN): λmax 410 nm" aria-label="Other data line">`);
        h += `<datalist id="swSolv">${['CDCl3', 'DMSO-d6', 'CD3OD', 'C6D6', 'acetone-d6', 'CD3CN', 'CD2Cl2', 'D2O', 'toluene-d8', 'THF-d8'].map(x => `<option value="${x}">`).join('')}</datalist>
          <div class="sw-row" style="margin-top:12px"><button type="button" class="sw-bt sm" data-sw="cmp-dup">Duplicate</button><button type="button" class="sw-bt sm danger" data-sw="cmp-del">Delete compound</button></div>`;
        return h;
    }

    function issueRow(i, withCompound) {
        const sym = i.level === 'error' ? '✕' : i.level === 'warn' ? '!' : 'i';
        const idx = S.issues.indexOf(i);
        return `<div class="sw-iss ${i.level}" data-iss="${idx}"><span class="ic2" aria-label="${i.level}">${sym}</span><span class="tx">${withCompound && i.cid ? `<b>${esc(i.cid)}</b> · ` : ''}${esc(i.msg)}</span>${i.fix ? `<button type="button" class="sw-bt sm" data-sw="fix" data-i="${idx}">${esc(i.fix.label)}</button>` : ''}</div>`;
    }
    function renderInlineIssues() {
        const box = $('#swIns'); if (!box || S.tab !== 'edit') return;
        const c = selCompound();
        $$('.sw-gi', box).forEach(g => {
            const fields = g.dataset.f.split(',');
            const list = S.issues.filter(i => fields.includes(i.field) && (c ? i.cid === c.id : fields.includes('refs') && !i.cid));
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
        if (!list.length) return '<div class="sw-empty">No problems found.<br>Every compound has the data it needs and the numbers agree.</div>';
        const counts = lv => list.filter(i => i.level === lv).length;
        const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
        let h = `<div class="sw-row" style="margin-bottom:8px"><span class="sw-errc">${pl(counts('error'), 'error')}</span>·<span class="sw-warnc">${pl(counts('warn'), 'warning')}</span>·<span class="sw-mini">${pl(counts('info'), 'note')}</span></div><div class="sw-check-list">`;
        const doc0 = list.filter(i => !i.cid);
        if (doc0.length) h += `<div class="sw-cgrp"><div class="h">Document</div>${doc0.map(i => issueRow(i)).join('')}</div>`;
        M.orderedCompounds(p).forEach(c => {
            const mine = list.filter(i => i.cid === c.id); if (!mine.length) return;
            const lv = mine.some(i => i.level === 'error') ? 'sw-errc' : mine.some(i => i.level === 'warn') ? 'sw-warnc' : 'sw-mini';
            h += `<div class="sw-cgrp"><div class="h" data-goc="${esc(c.id)}"><span class="cid" style="color:var(--sw-blue)">${esc(c.id)}</span><span class="${lv}" style="font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.name)}</span></div>${mine.map(i => issueRow(i)).join('')}</div>`;
        });
        return h + '</div>';
    }

    function projectHTML() {
        const p = P();
        return `${grp('Checks', 'settings', `<div class="sw-fl" style="--c:2;margin:0">
              <label>Journal rules${sel('set|journal', p.settings.journal, [['acs', 'ACS (J. Org. Chem., Org. Lett., ACS Catal.)'], ['rsc', 'RSC'], ['wiley', 'Wiley / Angew. Chem.']])}</label>
              ${fld('HRMS limit (ppm)', 'set|hrmsTolPpm', p.settings.hrmsTolPpm)}${fld('Elemental analysis limit (±%)', 'set|eaTol', p.settings.eaTol)}</div>`)}
          ${grp('Project file', 'file', `<p class="sw-help" style="margin:0 0 8px">The project is kept in this browser automatically. Save a copy as a .json file to move it to another computer or to keep versions.</p>
            <div class="sw-row"><button type="button" class="sw-bt" data-sw="save">Save project (.json)</button><button type="button" class="sw-bt" data-sw="open">Open project…</button></div>`)}
          ${grp('Start again', 'new', `<div class="sw-row"><button type="button" class="sw-bt" data-sw="example">Load the example</button><button type="button" class="sw-bt danger" data-sw="new">New empty SI</button></div>
            <p class="sw-help">Both replace the current project (save it first if you need it).</p>`)}`;
    }

    // ------------------------------------------------------------------ editing
    function applyInput(t) {
        const b = t.dataset.b; if (!b) return false;
        const p = P(), val = t.type === 'checkbox' ? t.checked : t.value;
        const [scope, path] = b.split('|');
        if (scope === 'meta') p.meta[path] = val;
        else if (scope === 'set') p.settings[path] = val;
        else if (scope === 'sec') { const s = p.sections.find(x => x.id === S.sel.sid); if (s) s[path] = val; }
        else if (scope === 'blk') { const f = findBlock(S.sel.bid); if (f) f.b[path] = val; }
        else if (scope.startsWith('ref:')) { const r = p.references.find(x => x.id === scope.slice(4)); if (r) r[path] = val; }
        else {
            const c = selCompound(); if (!c) return false;
            if (scope === 'c') {
                if (/\.J$/.test(path)) setPath(c, path, String(val).split(/[,;\s]+/).filter(Boolean));
                else setPath(c, path, val);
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
            if (type === 'gp') b.title = 'General Procedure ' + String.fromCharCode(65 + s.blocks.filter(x => x.type === 'gp').length);
            s.blocks.push(b);
            S.sel = { kind: 'block', bid: b.id, sid: s.id };
            changed(true);
            const ta = $('#swIns textarea, #swIns [data-b="blk|text"]'); if (ta) ta.focus();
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
        'blk-del': () => { const f = findBlock(S.sel.bid); if (!f) return; if (has(f.b.text) && !root.confirm('Delete this block?')) return; f.s.blocks.splice(f.s.blocks.indexOf(f.b), 1); S.sel = { kind: 'section', sid: f.s.id }; changed(true); },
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
        'fix': t => { const i = S.issues[Number(t.dataset.i)]; if (i && i.fix) { i.fix.apply(P()); S.keepScroll = true; changed(true); toast('Fixed.', 'ok'); } },
        'ref-add': () => { const p = P(); let n = p.references.length + 1; while (p.references.some(r => r.id === 'r' + n)) n++; p.references.push({ id: 'r' + n, text: '', doi: '' }); S.keepScroll = true; changed(true); const t = $$('#swIns textarea[data-b^="ref:"]').pop(); if (t) t.focus(); },
        'ref-del': t => { const p = P(), r = p.references[Number(t.dataset.i)]; if (!r || !root.confirm(`Delete reference ${Number(t.dataset.i) + 1}? Citations of it will show as errors.`)) return; p.references.splice(Number(t.dataset.i), 1); S.keepScroll = true; changed(true); },
        'ref-up': t => { const a = P().references, i = Number(t.dataset.i); if (i > 0) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; S.keepScroll = true; changed(true); } },
        'ref-down': t => { const a = P().references, i = Number(t.dataset.i); if (i < a.length - 1) { [a[i + 1], a[i]] = [a[i], a[i + 1]]; S.keepScroll = true; changed(true); } },
        'zoom-in': () => { S.zoom = Math.min(2, +(S.zoom + 0.1).toFixed(2)); renderPreview(); },
        'zoom-out': () => { S.zoom = Math.max(0.4, +(S.zoom - 0.1).toFixed(2)); renderPreview(); },
        'zoom-fit': () => { const w = $('#swPages').clientWidth - 40; S.zoom = Math.max(0.4, Math.min(2, +(w / 595).toFixed(2))); renderPreview(); },
        'save': () => { const p = P(); download(M.toJSON(p), (p.meta.title ? p.meta.title.replace(/[^\w-]+/g, '_').slice(0, 40) : 'SI') + '_SIWriter.json'); toast('Project saved as a .json file.', 'ok'); },
        'open': () => $('#swOpen').click(),
        'example': () => { if (P().compounds.length && !root.confirm('Replace the current project with the example?')) return; S.P = M.example(); S.sel = { kind: 'compound', cid: '1c' }; S.tab = 'edit'; S.scrollNext = true; changed(true); },
        'new': () => { if (P().compounds.length && !root.confirm('Start a new, empty SI? The current project will be replaced.')) return; S.P = M.newProject(); S.sel = { kind: 'meta' }; S.tab = 'edit'; changed(true); }
    };
    function moveSection(dir) {
        const a = P().sections, i = a.findIndex(x => x.id === S.sel.sid), j = i + dir;
        if (i < 0 || j < 0 || j >= a.length) return;
        [a[i], a[j]] = [a[j], a[i]]; changed(true);
    }
    function moveSel(dir) {
        const bid = S.sel.kind === 'block' ? S.sel.bid : S.sel.kind === 'compound' ? (findBlockOfCompound(S.sel.cid) || {}).id : null;
        const f = bid && findBlock(bid); if (!f) return;
        const i = f.s.blocks.indexOf(f.b), j = i + dir;
        if (j >= 0 && j < f.s.blocks.length) { [f.s.blocks[i], f.s.blocks[j]] = [f.s.blocks[j], f.s.blocks[i]]; changed(true); return; }
        // past the end of the section: move into the neighbouring section
        const secs = P().sections, si = secs.indexOf(f.s), t = secs[si + dir];
        if (!t || t.kind === 'refs' || t.kind === 'spectra') return;
        f.s.blocks.splice(i, 1);
        if (dir < 0) t.blocks.push(f.b); else t.blocks.unshift(f.b);
        changed(true);
    }
    const findBlockOfCompound = cid => { for (const s of P().sections) { const b = s.blocks.find(x => x.type === 'compound' && x.cid === cid); if (b) return b; } return null; };

    // ------------------------------------------------------------------ events
    function bind() {
        const main = $('#siwMain');
        main.addEventListener('click', e => {
            const a = e.target.closest('[data-sw]');
            if (a && ACT[a.dataset.sw]) { e.preventDefault(); ACT[a.dataset.sw](a); return; }
            const tab = e.target.closest('[data-tab]');
            if (tab) { S.tab = tab.dataset.tab; renderInspector(); return; }
            const row = e.target.closest('.sw-tr');
            if (row) {
                if (row.dataset.sid && row.classList.contains('sec') && e.target.closest('.car')) { toggleSection(row.dataset.sid); return; }
                select(selFromKey(row.dataset.key, row)); return;
            }
            const lk = e.target.closest('a.sw-lk');
            if (lk) { e.preventDefault(); const [kind, id] = lk.dataset.link.split(':'); jumpTo(kind === 'ref' ? 'ref:' + id : 'compound:' + id); return; }
            const go = e.target.closest('[data-goto]');
            if (go) { jumpTo(go.dataset.goto); return; }
            const pk = e.target.closest('.sw-page [data-k]');
            if (pk) { select(selFromKey(pk.dataset.k), { scroll: false }); return; }
            const iss = e.target.closest('[data-iss]');
            if (iss) { const i = S.issues[Number(iss.dataset.iss)]; if (i && i.cid) { select({ kind: 'compound', cid: i.cid }); focusField(i.field); } else if (i && i.field === 'refs') { const s = P().sections.find(x => x.kind === 'refs'); if (s) select({ kind: 'refs', sid: s.id }); } return; }
            const goc = e.target.closest('[data-goc]');
            if (goc) select({ kind: 'compound', cid: goc.dataset.goc });
        });
        main.addEventListener('pointerdown', () => { S.ptrDown = true; }, true);
        doc.addEventListener('pointerup', () => {
            if (!S.ptrDown) return;
            setTimeout(() => { S.ptrDown = false; if (S.rrPending) { S.rrPending = false; S.keepScroll = true; renderAll(); } }, 0);
        }, true);
        main.addEventListener('input', e => {
            const t = e.target;
            if (t.id === 'swSearch') { S.search = t.value; renderOutline(); return; }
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
            if (t.dataset.rr) rerenderSoon();
        });
        $('#swOpen').addEventListener('change', e => {
            const f = e.target.files && e.target.files[0]; e.target.value = '';
            if (!f) return;
            f.text().then(txt => { S.P = M.fromJSON(txt); S.sel = { kind: 'meta' }; S.tab = 'edit'; changed(true); toast(`Opened ${f.name}.`, 'ok'); }).catch(err => toast(err.message || 'Could not open that file.', 'error'));
        });
        // outline keyboard: ↑/↓ move, ←/→ fold sections, Alt+↑/↓ reorder, Enter edit, Delete remove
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
            else { const s = P().sections.find(x => x.id === r.dataset.sid); if (s && (s.kind === 'refs' || s.kind === 'spectra')) { toast('Compounds and text cannot go into that section.', 'error'); return; } moveBlock(bid, { sid: r.dataset.sid }); }
        });
        tree.addEventListener('dragend', () => { S.dragBid = null; });
        // header actions
        $$('#swHdr [data-sw]').forEach(b => b.addEventListener('click', () => ACT[b.dataset.sw] && ACT[b.dataset.sw](b)));
        $('#swPasteText').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) applyPaste(); });
    }
    // A field that rebuilds the inspector fires 'change' on blur, i.e. on the mousedown of the next click.
    // Rebuilding then would swallow that click, so wait until the pointer is released.
    function rerenderSoon() {
        if (S.ptrDown) { S.rrPending = true; return; }
        S.keepScroll = true; renderAll();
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
        if (!S.P) S.P = M.load() || M.newProject();
        renderAll();
    }
    SIW.ui = { show, state: S, render: renderAll };
})(typeof window !== 'undefined' ? window : globalThis);
