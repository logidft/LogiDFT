/*
 * LogiDFT Job Doctor - the workspace.
 *
 * A fourth workspace next to Analyse, Builder and SI Writer.  It does not change their code: the mode button is
 * handled after the shared switcher (builder.js setMode), which shows the Analyse area for unknown modes, and
 * this file then hides it and shows the Job Doctor.  While the Job Doctor is open, file drops and shortcut keys
 * are caught at the page level first, so Analyse never sees them.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const JD = NS.JD;
    const doc = root.document;
    const $ = (s, el) => (el || doc).querySelector(s);
    const $$ = (s, el) => Array.from((el || doc).querySelectorAll(s));
    const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const MODE = 'jobdoctor';
    const MAX_BYTES = 300 * 1024 * 1024;
    const S = { recs: [], originals: new Map(), inputs: [], sel: null, filter: 'all', built: false, viewer: null, pick: [], fixOpen: null, busy: false, prog: '', t2last: null, ts2: { a: '', b: '', m: null, locks: {} } };
    const isOn = () => { const a = $('#app'); return !!a && a.dataset.mode === MODE; };
    const ic = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    const SEV = { bad: ['Problem', 'jd-bad'], warn: ['Check', 'jd-warn'], info: ['Note', 'jd-info'], ok: ['OK', 'jd-ok'] };

    function toast(msg, kind) {
        const t = $('#toast'); if (!t) return;
        t.textContent = msg; t.className = 'toast' + (kind === 'error' ? ' err' : kind === 'success' ? ' ok' : ''); t.hidden = false;
        clearTimeout(S.toastT); S.toastT = setTimeout(() => { t.hidden = true; }, kind === 'error' ? 7000 : 3500);
    }
    function download(name, data, type) {
        const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain' });
        const a = doc.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
        doc.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }

    // ------------------------------------------------------------------ markup
    function build() {
        if (S.built) return;
        S.built = true;
        const main = $('#jdMain');
        main.innerHTML = `
<div class="jd-bar">
  <button type="button" class="jd-b" data-jd="ts2" title="Two structures (Int1 and Int2, logs or input files) in, a TS guess input out: atoms matched automatically">TS Guess from Two Structures</button>
  <button type="button" class="jd-b" data-jd="analyse" title="Open the logs without problems in the Analyse workspace">Send OK Logs to Analyse</button>
  <span class="jd-sep"></span>
  <div class="jd-filt" role="tablist" aria-label="Show">
    <button type="button" class="on" data-jdf="all" role="tab">All</button><button type="button" data-jdf="bad" role="tab">Problems</button><button type="button" data-jdf="warn" role="tab">To Check</button><button type="button" data-jdf="ok" role="tab">OK</button>
  </div>
  <span class="jd-sep"></span>
  <label class="jd-prog" title="The program the corrected inputs and TS guesses are written for. Same as Log keeps each job's own program; Gaussian or ORCA converts the method, basis, dispersion, solvent, cores and memory.">Write For <select id="jdProg" aria-label="Write inputs for"><option value="">Same as Log</option><option value="Gaussian">Gaussian (.gjf)</option><option value="ORCA">ORCA (.inp)</option></select></label>
  <span class="jd-grow"></span>
  <span class="jd-sum" id="jdSum"></span>
  <input type="file" id="jdFile" multiple hidden accept=".log,.out,.txt,.gjf,.com,.inp,.gau">
</div>
<div class="jd-body">
  <section class="jd-left" aria-label="Jobs">
    <div class="jd-tablewrap"><table class="jd-table"><thead><tr><th></th><th>File</th><th>Job</th><th>Level of theory</th><th>Finished</th><th>Converged</th><th>Imag. freq. (cm⁻¹)</th><th>Messages</th></tr></thead><tbody id="jdRows"></tbody></table>
      <div class="jd-empty" id="jdEmpty">
        <div class="dz jd-dz" id="jdDz" role="button" tabindex="0" aria-label="Open Gaussian or ORCA output files, or drop them here">
          <svg class="ic big" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>
          <h2>Drop Gaussian or ORCA output files</h2>
          <p>.log / .out — a whole project at once. Add the original inputs (<code>.gjf</code>, <code>.com</code>, <code>.inp</code>) too if your jobs use gen basis sets, ECPs or modredundant sections.</p>
          <div class="dz-btns"><button type="button" class="btn pri" data-jd="add">Open Log Files…</button></div>
          <small>Parsed in your browser. Nothing is uploaded.</small>
        </div>
      </div>
    </div>
  </section>
  <aside class="jd-right" id="jdDetail" aria-label="Details"></aside>
</div>`;
    }

    // ------------------------------------------------------------------ files
    const isInput = n => /\.(gjf|com|inp|gau)$/i.test(n);
    const stemOf = n => n.replace(/\.[^.]+$/, '').replace(/_(fix|freq|qrcF|qrcR|irc)$/, '');
    function addTexts(list) {
        let n = 0, skipped = 0;
        list.forEach(({ name, text }) => {
            if (isInput(name)) { S.originals.set(stemOf(name), text); S.inputs = S.inputs.filter(x => x.name !== name).concat([{ name, text }]); n++; return; }
            try {
                const r = JD.check(name, text);
                const old = S.recs.findIndex(x => x.fileName === name);
                if (old >= 0) S.recs.splice(old, 1, r); else S.recs.push(r);
                n++;
            } catch (e) { skipped++; }
        });
        JD.checkSet(S.recs, S.originals);
        if (S.sel !== 'ts2' && (!S.sel || !S.recs.some(r => r.id === S.sel))) S.sel = (S.recs.find(r => r.status === 'bad') || S.recs[0] || {}).id || null;
        render();
        if (n) toast(`Checked ${n} log${n === 1 ? '' : 's'}` + (skipped ? `, ${skipped} could not be read` : ''), 'success');
        else if (skipped) toast('Could not read these files as Gaussian or ORCA output.', 'error');
    }
    function readFiles(files) {
        const fl = Array.from(files || []);
        if (!fl.length) return;
        const big = fl.filter(f => f.size > MAX_BYTES);
        if (big.length) toast(`${big.length} file${big.length === 1 ? ' is' : 's are'} larger than 300 MB and were skipped.`, 'error');
        const ok = fl.filter(f => f.size <= MAX_BYTES);
        toast(`Reading ${ok.length} file${ok.length === 1 ? '' : 's'}…`);
        Promise.all(ok.map(f => f.text().then(text => ({ name: f.name, text }), () => null))).then(r => addTexts(r.filter(Boolean)));
    }

    // ------------------------------------------------------------------ table
    const imagCell = r => {
        const im = r.p.imaginaryFreqs || [];
        if (!r.hasFreq) return '<span class="jd-dim">—</span>';
        return im.length ? im.map(v => v.toFixed(0)).join(', ') : '0';
    };
    const yesNo = v => v === true ? '<span class="jd-y">Yes</span>' : v === false ? '<span class="jd-n">No</span>' : '<span class="jd-dim">—</span>';
    function summaryText() {
        const c = { bad: 0, warn: 0, ok: 0 };
        S.recs.forEach(r => { c[r.status]++; });
        return S.recs.length ? `<span class="jd-pill jd-bad">${c.bad} problem${c.bad === 1 ? '' : 's'}</span><span class="jd-pill jd-warn">${c.warn} to check</span><span class="jd-pill jd-ok">${c.ok} OK</span>` : '';
    }
    function render() {
        if (!S.built) return;
        $('#jdSum').innerHTML = summaryText();
        $('#jdEmpty').hidden = S.recs.length > 0;
        $$('[data-jdf]').forEach(b => { const on = b.dataset.jdf === S.filter; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
        const rows = S.recs.filter(r => S.filter === 'all' || r.status === S.filter);
        $('#jdRows').innerHTML = rows.map(r => {
            const msgs = r.issues.filter(i => i.sev === 'bad' || i.sev === 'warn');
            return `<tr data-id="${r.id}" class="${r.id === S.sel ? 'sel' : ''}" tabindex="-1">
<td><span class="jd-dot ${SEV[r.status][1]}" title="${SEV[r.status][0]}"></span></td>
<td class="jd-fn" title="${esc(r.fileName)}">${esc(r.fileName)}</td>
<td>${esc(JD.KIND_LABEL[r.kind] || r.kind)}${r.isTS && r.kind !== 'ts' ? ' (TS)' : ''}</td>
<td class="jd-lv" title="${esc(r.level.version || '')}">${esc(JD.levelText(r.level || {}) || '—')}</td>
<td>${yesNo(r.err ? false : r.p.program === 'Unknown' ? null : true)}</td>
<td>${yesNo(r.conv)}</td>
<td>${imagCell(r)}</td>
<td class="jd-msg" title="${esc(msgs.map(i => i.title).join(' · '))}">${msgs.length ? `<span class="jd-clamp">${esc(msgs.map(i => i.title).join(' · '))}</span>` : '<span class="jd-dim">—</span>'}</td></tr>`;
        }).join('');
        renderDetail();
    }

    // ------------------------------------------------------------------ details of one job
    const rec = id => S.recs.find(r => r.id === id);
    function renderDetail() {
        const box = $('#jdDetail');
        if (S.sel === 'ts2') { dropViewer(); box.innerHTML = ts2Panel(); if (S.ts2.m && S.ts2.m.ok) drawGuess(); return; }
        const r = rec(S.sel);
        dropViewer();
        if (!r) { box.innerHTML = `<div class="jd-hint"><b>How it works</b><ol><li>Add the output files of a project (all of them).</li><li>Each job is checked: finished, converged, imaginary frequencies for its type, bonds changed, spin, duplicates, mixed levels of theory, missing frequency or IRC jobs.</li><li>Pick a job to see what is wrong and download a corrected input.</li></ol></div>`; return; }
        const p = r.p, lv = r.level || {};
        const fixable = r.issues.filter(i => i.fix);
        const orig = S.originals.get(stemOf(r.fileName));
        box.innerHTML = `
<div class="jd-dh"><span class="jd-dot ${SEV[r.status][1]}"></span><b title="${esc(r.fileName)}">${esc(r.fileName)}</b></div>
<dl class="jd-meta">
  <dt>Program</dt><dd>${esc(lv.version || p.program)}</dd>
  <dt>Job</dt><dd>${esc(JD.KIND_LABEL[r.kind] || r.kind)}${r.isTS ? ' — transition state' : ''}</dd>
  <dt>Level</dt><dd>${esc(JD.levelText(lv) || '—')}${lv.grid ? ` <span class="jd-dim">grid ${esc(lv.grid)}</span>` : ''}</dd>
  <dt>Charge, mult.</dt><dd>${esc(p.charge ?? '?')}, ${esc(p.multiplicity ?? '?')}</dd>
  <dt>Atoms</dt><dd>${r.last.length}${r.last.length ? ' (' + esc(JD.composition(r.last)) + ')' : ''}</dd>
  ${typeof p.elecEnergy === 'number' ? `<dt>E(elec)</dt><dd>${p.elecEnergy.toFixed(6)} Eh</dd>` : ''}
  ${typeof p.sumElecThermalG === 'number' ? `<dt>G</dt><dd>${p.sumElecThermalG.toFixed(6)} Eh</dd>` : ''}
  <dt>Route</dt><dd class="jd-route">${esc(r.raw.route || p.route || '—')}</dd>
  ${r.qcorr ? `<dt>QCORR type</dt><dd><code>${esc(r.qcorr)}</code> <span class="jd-dim">(AQME)</span></dd>` : ''}
  ${orig ? '<dt>Input</dt><dd>original input added</dd>' : ''}
</dl>
<h4>Checks</h4>
<ul class="jd-issues">${r.issues.map((i, k) => `<li class="${SEV[i.sev][1]}"><span class="jd-tag">${SEV[i.sev][0]}</span><div><b>${esc(i.title)}</b>${i.detail ? `<p>${esc(i.detail)}</p>` : ''}${i.fix ? `<button type="button" class="jd-b sm" data-jd="fix" data-code="${esc(i.fix)}">${esc(JD.FIX_LABEL[i.fix] || 'Write a Fixed Input')}</button>` : ''}</div></li>`).join('') || '<li class="jd-ok"><span class="jd-tag">OK</span><div><b>Nothing to report</b></div></li>'}</ul>
<div id="jdFix"></div>
${r.isTS && (p.imaginaryModes || []).length ? tsSection(r) : ''}
${r.isTS && r.last.length ? guessSection(r) : ''}
${r.kind === 'irc' && p.path && p.path.points && p.path.points.length > 1 ? ircSection(r) : ''}
${fixable.length ? '' : ''}`;
        if (S.fixOpen && S.fixOpen.id === r.id) showFix(r, S.fixOpen.code, S.fixOpen.opts);
        if (r.isTS && r.last.length) guessDistance(r);
        if (r.isTS && (p.imaginaryModes || []).length) drawTS(r);
    }

    // ------------------------------------------------------------------ corrected inputs
    function showFix(r, code, extra) {
        const out = JD.fix(r, code, Object.assign({ original: S.originals.get(stemOf(r.fileName)) || '', program: S.prog || null }, extra || {}));
        S.fixOpen = { id: r.id, code, opts: extra };
        const box = $('#jdFix'); if (!box) return;
        if (out.error) { box.innerHTML = `<div class="jd-fixbox"><p class="jd-n">${esc(out.error)}</p></div>`; return; }
        showOut(out);
    }
    function showOut(out) {
        const box = $('#jdFix'); if (!box) return;
        if (out.error) { box.innerHTML = `<div class="jd-fixbox"><p class="jd-n">${esc(out.error)}</p></div>`; return; }
        S.lastFix = out;
        box.innerHTML = `<div class="jd-fixbox"><div class="jd-fixh"><b>${esc(out.name)}</b><span class="jd-dim">${esc(out.note)}</span></div>
${out.warn ? `<p class="jd-warnline">${esc(out.warn)}</p>` : ''}
<textarea readonly spellcheck="false" rows="12" aria-label="Corrected input">${esc(out.text)}</textarea>
<div class="jd-row"><button type="button" class="jd-b pri sm" data-jd="dl-fix">${ic('M12 3v12M7 10l5 5 5-5M5 21h14')} Download</button><button type="button" class="jd-b sm" data-jd="copy-fix">Copy</button><button type="button" class="jd-b sm" data-jd="close-fix">Close</button></div></div>`;
    }

    // ------------------------------------------------------------------ transition state check
    function tsSection(r) {
        const list = JD.modeBonds(r, 0, 0.3);
        const at = r.last, lab = i => esc(at[i].el + (i + 1));
        const rows = list.slice(0, 6).map((o, k) => `<tr class="${k < 2 ? 'jd-top' : ''}"><td>${lab(o.i)}–${lab(o.j)}</td><td>${o.d.toFixed(2)} Å</td><td>${o.change > 0 ? '+' : '−'}${Math.abs(o.change).toFixed(2)} Å</td><td>${o.ratio < 1.25 ? 'bond' : o.ratio < 1.9 ? 'forming / breaking' : 'contact'}</td></tr>`).join('');
        const f = (r.p.imaginaryFreqs || [])[0];
        return `<h4>Transition-state check</h4>
<p class="jd-small">The imaginary mode (${f ? f.toFixed(1) : '?'} cm⁻¹) moves these atom pairs most (distance change over ±0.3 Å along the mode). The first one or two should be the bonds of your reaction.</p>
<table class="jd-modes"><thead><tr><th>Atoms</th><th>Distance</th><th>Change</th><th></th></tr></thead><tbody>${rows}</tbody></table>
<div class="jd-vbar"><label>Style <select id="jdStyle" aria-label="3D style"><option value="pub">Publication</option><option value="ballstick">Ball &amp; Stick</option><option value="stick">Stick</option><option value="sphere">Spacefill</option></select></label><label>Labels <select id="jdLabels" aria-label="Atom labels"><option value="symnum">Element + number</option><option value="number">Number</option><option value="none">None</option></select></label><button type="button" class="jd-b sm" data-jd="vib" id="jdVib" aria-pressed="false">Animate Mode</button></div>
<div class="jd-vwrap"><div class="jd-viewer" id="jdViewer" aria-label="Transition state with the imaginary mode"></div><span class="jd-vcap">Animate Mode shows the imaginary mode. Click two atoms (when not animating) to check your intended bond.</span></div>
<div class="jd-row jd-expect"><label>Intended bond: atoms <input type="number" id="jdA1" min="1" max="${at.length}" inputmode="numeric"> and <input type="number" id="jdA2" min="1" max="${at.length}" inputmode="numeric"></label><button type="button" class="jd-b sm" data-jd="verify">Check</button></div>
<p id="jdVerdict" class="jd-small" aria-live="polite"></p>
<div class="jd-row"><button type="button" class="jd-b sm" data-jd="fix" data-code="qrc-f">QRC Forward</button><button type="button" class="jd-b sm" data-jd="fix" data-code="qrc-r">QRC Backward</button><button type="button" class="jd-b sm" data-jd="fix" data-code="irc">IRC Input</button></div>
<p class="jd-small jd-dim">QRC: the TS pushed along its mode both ways and optimised; the two minima it falls into show what it connects (a quick alternative to an IRC).</p>`;
    }
    // the TS in Analyse's 3D viewer (NS.MolViewer, used as it is): the Publication style by default, mode animation
    const VIEW = { style: 'pub', labels: 'symnum', hideH: false, bg: 'blender', spin: false, measure: false };
    function dropViewer() {
        if (S.viewer) { try { S.viewer.destroy(); } catch (e) { /* ignore */ } S.viewer = null; }
    }
    function drawTS(r) {
        const el = $('#jdViewer');
        if (!el || !root.$3Dmol || !NS.MolViewer) { if (el) el.innerHTML = '<p class="jd-small jd-dim">3D view unavailable (the 3D library did not load).</p>'; return; }
        dropViewer();
        VIEW.bg = doc.documentElement.getAttribute('data-theme') === 'light' ? 'blenderlight' : 'blender';
        const file = { title: r.fileName, atoms: r.p.atoms, imaginaryModes: r.p.imaginaryModes || [] };
        const pickable = () => {
            if (!S.viewer || S.viewer.vibrating) return;
            S.viewer.viewer.setClickable({}, true, atom => {
                const i = S.viewer.matchAtom(atom); if (i < 0) return;
                S.pick = S.pick.concat([i]).slice(-2);
                const a1 = $('#jdA1'), a2 = $('#jdA2');
                if (a1 && S.pick[0] !== undefined) a1.value = S.pick[0] + 1;
                if (a2 && S.pick[1] !== undefined) a2.value = S.pick[1] + 1;
                if (S.pick.length === 2) verify(r);
            });
        };
        try {
            S.viewer = new NS.MolViewer(file, el, VIEW, {
                onVibrationChange: on => { const b = $('#jdVib'); if (b) { b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Stop' : 'Animate Mode'; } if (!on) pickable(); }
            });
        } catch (e) { el.innerHTML = '<p class="jd-small jd-dim">3D view unavailable.</p>'; return; }
        const st = $('#jdStyle'), lb = $('#jdLabels');
        if (st) st.value = VIEW.style;
        if (lb) lb.value = VIEW.labels;
        pickable();
        S.pick = [];
    }
    function verify(r) {
        const i = parseInt(($('#jdA1') || {}).value, 10) - 1, j = parseInt(($('#jdA2') || {}).value, 10) - 1;
        const out = $('#jdVerdict'); if (!out) return;
        if (!(i >= 0 && j >= 0 && i < r.last.length && j < r.last.length) || i === j) { out.textContent = 'Give two different atom numbers.'; out.className = 'jd-small jd-n'; return; }
        const res = JD.verifyBond(r, i, j);
        if (!res) { out.textContent = 'The imaginary mode is not in this log.'; return; }
        const lab = k => r.last[k].el + (k + 1);
        out.className = 'jd-small ' + (res.ok ? 'jd-y' : 'jd-n');
        out.textContent = res.ok
            ? `Yes: ${lab(i)}–${lab(j)} is ${res.rank === 1 ? 'the pair the mode moves most' : 'among the pairs the mode moves most (#' + res.rank + ')'}. The imaginary mode belongs to this bond.`
            : `No: ${lab(i)}–${lab(j)} ${res.rank ? 'moves only a little (#' + res.rank + ')' : 'is hardly moved by the mode'}. The mode mainly moves ${lab(res.list[0].i)}–${lab(res.list[0].j)}: this TS may belong to another step (often a rotation or a different bond).`;
    }

    // ------------------------------------------------------------------ TS guess from two structures
    let inputRecs = new Map();
    /** Structures to choose from: logs with a geometry (not property jobs) and the input files added. */
    function structures() {
        const list = S.recs.filter(r => r.last.length && ['min', 'freq', 'ts', 'sp', 'irc', 'scan'].includes(r.kind));
        S.inputs.forEach(f => {
            if (!inputRecs.has(f.name) || inputRecs.get(f.name).text !== f.text) { const r = JD.recFromInput(f.name, f.text); if (r) inputRecs.set(f.name, r); }
            const r = inputRecs.get(f.name); if (r) list.push(r);
        });
        return list;
    }
    const srec = id => structures().find(r => r.id === id);
    function ts2Panel() {
        const list = structures(), T = S.ts2;
        // a structure that is gone (files reloaded or removed): start the choice again
        if ((T.a && !list.some(r => r.id === T.a)) || (T.b && !list.some(r => r.id === T.b))) { T.a = ''; T.b = ''; T.m = null; T.g = null; T.locks = {}; T.mine = new Set(); }
        if (!T.a && list[0]) T.a = list[0].id;
        if (!T.b && list[1]) T.b = list[1].id;
        const opt = (id) => list.map(r => `<option value="${esc(r.id)}"${r.id === id ? ' selected' : ''}>${esc(r.fileName)}${r.kind === 'input' ? ' (input file)' : ''}</option>`).join('');
        let h = `<div class="jd-dh"><b>TS guess from two structures</b></div>
<p class="jd-small">Pick the structure before (Int1) and after (Int2) the step: optimised logs or input files (.gjf, .com, .inp). They may list their atoms in any order: the atoms are matched automatically, by the pairing that changes the fewest bonds, then the smallest movement.</p>
${list.length < 2 ? '<p class="jd-small jd-n">Add at least two structures (logs or input files) of the same molecule.</p>' : `<div class="jd-guess">
  <div class="jd-row jd-expect"><label>Int1 <select id="jdT2a">${opt(T.a)}</select></label><label>Int2 <select id="jdT2b">${opt(T.b)}</select></label></div>
  <div class="jd-row"><button type="button" class="jd-b pri sm" data-jd="t2match">Match Atoms</button>${Object.keys(T.locks).length ? `<button type="button" class="jd-b sm" data-jd="t2reset">Forget My Changes</button>` : ''}</div>
</div>`}`;
        const m = T.m;
        if (m && !m.ok) h += `<p class="jd-small jd-n">${esc(m.reason)}</p>`;
        if (m && m.ok) {
            const A = srec(T.a).last, lab = i => esc(A[i].el + (i + 1));
            const bond = ([i, j]) => `${lab(i)}–${lab(j)}`;
            const flagged = m.rows.filter(r => r.flag && r.flag !== 'reacting');
            h += `<h4>Atom matching</h4>
<p class="jd-small">${m.sameOrder ? 'Both structures list their atoms in the same order.' : '<b>Int2 lists its atoms in a different order:</b> matched automatically; the inputs below use Int1\'s order.'} ${A.length} atoms, RMSD after superposition ${m.rmsd.toFixed(2)} Å.</p>
<p class="jd-small"><b>Forms:</b> ${m.formed.map(bond).join(', ') || 'nothing'} · <b>Breaks:</b> ${m.broken.map(bond).join(', ') || 'nothing'}</p>
${m.formed.length + m.broken.length === 0 ? '<p class="jd-small jd-warnline">No bond changes between the two: are these two conformers rather than two steps?</p>' : ''}
${(m.alternatives || []).length ? `<div class="jd-alt"><p class="jd-small"><b>Other pairings change just as few bonds.</b> Pick the one that is your reaction (for pericyclic steps, the fewest changes is not always the real path):</p>${m.alternatives.map((a, k) => `<div class="jd-row"><span class="jd-small">forms ${a.formed.map(bond).join(', ') || '–'}; breaks ${a.broken.map(bond).join(', ') || '–'}</span><button type="button" class="jd-b sm" data-jd="t2alt" data-k="${k}">Use This Pairing</button></div>`).join('')}</div>` : ''}
<h4>TS guess</h4>
<p class="jd-small">An interpolated structure (IDPP) at ${Math.round(T.g.t * 100)}% of the way from Int1 to Int2, where the reacting bonds are closest to typical TS lengths: ${T.g.bonds.map(b => `${lab(b.i)}–${lab(b.j)} ${b.d.toFixed(2)} Å (typical ${b.target})`).join(', ') || '—'}.</p>
<div class="jd-vwrap"><div class="jd-viewer" id="jdViewer" aria-label="The TS guess"></div><span class="jd-vcap">The TS guess, Publication style, Int1's numbering.</span></div>
<div class="jd-row">
  <button type="button" class="jd-b pri sm" data-jd="t2out" data-code="ts-from-geom">TS Guess Input</button>
  ${(S.prog || srec(T.a).p.program) === 'ORCA' ? '<button type="button" class="jd-b sm" data-jd="t2out" data-code="nebts">NEB-TS Input</button>' : '<button type="button" class="jd-b sm" data-jd="t2out" data-code="qst2">QST2 Input</button><button type="button" class="jd-b sm" data-jd="t2out" data-code="qst3">QST3 Input</button>'}
  ${m.formed.length || m.broken.length ? '<button type="button" class="jd-b sm" data-jd="t2out" data-code="scan">Relaxed Scan from Int1</button>' : ''}
</div>
<p class="jd-small jd-dim">TS Guess Input: a TS search from the interpolated structure (opt=(ts,calcfc,noeigentest) freq, Int1's level of theory). ${(S.prog || srec(T.a).p.program) === 'ORCA' ? 'NEB-TS: the path between Int1 and Int2 with the TS on it.' : 'QST2: Int1 and Int2; QST3: also the interpolated guess.'} Relaxed scan: the first ${m.formed.length ? 'forming' : 'breaking'} bond from Int1 to a typical TS length.</p>
<div id="jdFix"></div>
<h4>Matched atoms</h4>
${flagged.length ? `<p class="jd-small jd-warnline">${flagged.length} atom${flagged.length === 1 ? '' : 's'} to check (moving far or set by you): highlighted below.</p>` : ''}
<details class="jd-map"${(T.mine && T.mine.size) ? ' open' : ''}><summary>Matched atoms (Int1 → Int2) — change any Int2 number and press Apply</summary>
<table class="jd-modes"><thead><tr><th>Int1</th><th>Int2</th><th>Moves</th><th></th></tr></thead><tbody>${m.rows.map(r => `<tr class="${r.flag && r.flag !== 'reacting' ? 'jd-flag' : r.flag === 'reacting' ? 'jd-top' : ''}"><td>${lab(r.i)}</td><td><input type="number" class="jd-mapin" data-i="${r.i}" min="1" max="${A.length}" value="${r.j + 1}" aria-label="Int2 atom for ${lab(r.i)}"></td><td>${r.moved.toFixed(2)} Å</td><td>${esc(r.flag)}</td></tr>`).join('')}</tbody></table>
<div class="jd-row"><button type="button" class="jd-b sm" data-jd="t2apply">Apply</button></div></details>`;
        }
        return h + (m && m.ok ? '' : '<div id="jdFix"></div>');
    }
    function runMatch() {
        const T = S.ts2, a = srec(T.a), b = srec(T.b);
        if (!a || !b) return;
        if (a === b) { T.m = { ok: false, reason: 'Int1 and Int2 are the same file: choose two different structures.' }; return; }
        T.m = Object.keys(T.locks).length ? JD.matchAtoms(a.last, b.last, T.locks, T.mine) : JD.matchAtoms(a.last, b.last);
        if (T.m.ok) T.g = JD.guessTS(a.last, T.m);
    }
    function drawGuess() {
        const el = $('#jdViewer'); const T = S.ts2;
        if (!el || !root.$3Dmol || !NS.MolViewer || !T.g) return;
        VIEW.bg = doc.documentElement.getAttribute('data-theme') === 'light' ? 'blenderlight' : 'blender';
        const atoms = T.g.atoms.map(a => ({ symbol: a.el, x: a.x, y: a.y, z: a.z }));
        try { S.viewer = new NS.MolViewer({ title: 'TS guess', atoms, imaginaryModes: [] }, el, Object.assign({}, VIEW, { style: 'pub', labels: 'symnum' }), {}); } catch (e) { /* no 3D */ }
    }
    function t2Output(code) {
        const T = S.ts2, a = srec(T.a), b = srec(T.b), m = T.m;
        if (!a || !b || !m || !m.ok) return;
        const base = `${stemOf(a.fileName)}_${stemOf(b.fileName)}`;
        const prod = { id: 'p', fileName: b.fileName, last: m.B2 };
        const o = { base, original: S.originals.get(stemOf(a.fileName)) || (a.kind === 'input' ? a.text : ''), program: S.prog || null };
        T.t2last = code;
        if (code === 'ts-from-geom') Object.assign(o, { atoms: T.g.atoms, note: `TS search from the structure interpolated ${Math.round(T.g.t * 100)}% of the way from ${a.fileName} to ${b.fileName} (atoms matched)` });
        else if (code === 'scan') { const [i, j] = m.formed[0] || m.broken[0]; Object.assign(o, { i, j, n: 10 }); }
        else Object.assign(o, { react: a, prod, guess: code === 'qst3' ? T.g.atoms : null });
        showOut(JD.fix(a, code, o));
        const bx = $('#jdFix'); if (bx && bx.scrollIntoView) bx.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    // ------------------------------------------------------------------ TS guess
    /** Which bond is reacting: the pair the imaginary mode moves most, else a bond that changed, else none. */
    function guessBond(r) {
        const m = JD.modeBonds(r, 0, 0.3)[0];
        if (m) return [m.i, m.j];
        const c = r.bondChange && (r.bondChange.formed[0] || r.bondChange.broken[0]);
        if (c) return c.split('-').map(Number);
        const top = JD.modeBonds(Object.assign({}, r, { p: Object.assign({}, r.p, { imaginaryModes: [] }) }), 0, 0.3)[0];
        return top ? [top.i, top.j] : [null, null];
    }
    function guessSection(r) {
        const [i, j] = guessBond(r), at = r.last;
        const tgt = i !== null ? JD.tsLength(at[i].el, at[j].el) : '';
        const mins = S.recs.filter(m => m !== r && !m.isTS && (m.kind === 'min' || m.kind === 'freq') && m.last.length === at.length && m.last.every((a, k) => a.el === at[k].el));
        const opts = mins.map(m => `<option value="${m.id}">${esc(m.fileName)}</option>`).join('');
        const orca = (S.prog || r.p.program) === 'ORCA', bad = r.status === 'bad' || r.issues.some(x => /ts-none|ts-many|notconv|err-/.test(x.code));
        return `<h4>Build a TS guess</h4>
<p class="jd-small">${bad ? 'This TS job failed. ' : ''}Two ways to a better starting structure. The reacting bond is filled in from ${i !== null ? (JD.modeBonds(r, 0, 0.3).length ? 'the imaginary mode' : 'the bonds that changed') : 'nothing yet: type it'}.</p>
<div class="jd-guess">
  <b>1. Relaxed scan along the reacting bond</b>
  <div class="jd-row jd-expect"><label>Atoms <input type="number" id="jdGi" min="1" max="${at.length}" value="${i !== null ? i + 1 : ''}"> – <input type="number" id="jdGj" min="1" max="${at.length}" value="${j !== null ? j + 1 : ''}"></label><span class="jd-small jd-dim" id="jdGd"></span></div>
  <div class="jd-row jd-expect"><label>Scan to <input type="number" id="jdGt" step="0.05" min="0.8" max="5" value="${tgt}"> Å in <input type="number" id="jdGn" min="2" max="40" value="10"> steps</label><button type="button" class="jd-b sm" data-jd="guess" data-code="scan">Relaxed Scan Input</button></div>
  <p class="jd-small jd-dim">Each point is optimised with the bond held fixed. The highest point is the TS guess: add the finished scan log here and use <i>TS Input from the Highest Point</i>. The target is a typical TS length (about 1.45 × the single bond, 1.25 × with H).</p>
  <b>2. From the reactant and the product</b>
  ${mins.length >= 2 ? `<div class="jd-row jd-expect"><label>Reactant <select id="jdGr">${opts}</select></label><label>Product <select id="jdGp">${mins.map((m, k) => `<option value="${m.id}"${k === 1 ? ' selected' : ''}>${esc(m.fileName)}</option>`).join('')}</select></label></div>
  <div class="jd-row">${orca ? '<button type="button" class="jd-b sm" data-jd="guess" data-code="nebts">NEB-TS Input</button>' : '<button type="button" class="jd-b sm" data-jd="guess" data-code="qst2">QST2 Input</button><button type="button" class="jd-b sm" data-jd="guess" data-code="qst3">QST3 Input</button>'}</div>
  <p class="jd-small jd-dim">${orca ? 'NEB-TS finds the path between the two minima and optimises the TS on it (a product .xyz is written with the input).' : 'QST2 interpolates between reactant and product; QST3 also uses this structure as the TS guess.'} The structures need the same atoms in the same order.</p>`
            : `<p class="jd-small jd-dim">Needs at least two optimised minima here with the same atoms in the same order as this TS (${mins.length} found). Add the reactant and product logs.</p>`}
</div>`;
    }
    function guessDistance(r) {
        const out = $('#jdGd'); if (!out) return;
        const i = parseInt(($('#jdGi') || {}).value, 10) - 1, j = parseInt(($('#jdGj') || {}).value, 10) - 1, at = r.last;
        out.textContent = i >= 0 && j >= 0 && at[i] && at[j] && i !== j ? `now ${at[i].el}${i + 1}–${at[j].el}${j + 1} = ${Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y, at[i].z - at[j].z).toFixed(2)} Å` : '';
    }

    // ------------------------------------------------------------------ IRC
    function ircSection(r) {
        const pts = r.p.path.points, E = pts.map(q => q.energy), xs = pts.map(q => q.x);
        const e0 = Math.max(...E), kc = 627.5094740631;
        const ys = E.map(e => (e - e0) * kc);
        const W = 380, H = 170, L = 44, B = 26, T = 10, R = 10;
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = 0;
        const X = x => L + (x - x0) / ((x1 - x0) || 1) * (W - L - R), Y = y => T + (y1 - y) / ((y1 - y0) || 1) * (H - T - B);
        const path = pts.map((q, k) => `${k ? 'L' : 'M'}${X(q.x).toFixed(1)},${Y(ys[k]).toFixed(1)}`).join(' ');
        const ticks = [y0, y0 / 2, 0].map(v => `<text x="${L - 4}" y="${Y(v) + 3}" text-anchor="end">${v.toFixed(1)}</text><line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="g"/>`).join('');
        const ends = (r.ends || []).map((e, k) => {
            const m = e.match && rec(e.match);
            return `<li>${k ? 'Last' : 'First'} point: ${m ? `matches <b>${esc(m.fileName)}</b> (same bonds)` : '<span class="jd-n">no loaded minimum with the same bonds</span>'}</li>`;
        }).join('');
        const ts = r.ircOf && rec(r.ircOf);
        return `<h4>IRC</h4>
<p class="jd-small">${pts.length} points${ts ? `, starting from <b>${esc(ts.fileName)}</b>` : ''}. Energy relative to the highest point (kcal/mol).</p>
<svg class="jd-plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="IRC energy profile">${ticks}<path d="${path}" class="c"/><text x="${(L + W - R) / 2}" y="${H - 4}" text-anchor="middle">${esc(r.p.path.xLabel || 'Reaction coordinate')}</text></svg>
${ends ? `<ul class="jd-ends">${ends}</ul>` : ''}`;
    }

    // ------------------------------------------------------------------ bulk actions
    function allFixes() {
        const out = [];
        S.recs.forEach(r => {
            const i = r.issues.find(x => x.fix && (x.sev === 'bad' || x.sev === 'warn'));
            if (!i) return;
            const f = JD.fix(r, i.fix, { original: S.originals.get(stemOf(r.fileName)) || '', program: S.prog || null });
            if (!f.error) (f.files || [f]).forEach(x => out.push(x));
        });
        return out;
    }
    function report() {
        const lines = [`LogiDFT Job Doctor report, ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`, ''];
        S.recs.forEach(r => {
            lines.push(`${r.fileName}  [${SEV[r.status][0]}]  QCORR: ${r.qcorr || '-'}  ${JD.KIND_LABEL[r.kind] || r.kind}  ${JD.levelText(r.level || {})}  ${r.level.version || ''}`.trim());
            r.issues.forEach(i => lines.push(`  - ${SEV[i.sev][0]}: ${i.title}${i.detail ? ' — ' + i.detail : ''}`));
            lines.push('');
        });
        return lines.join('\n');
    }
    function sendToAnalyse() {
        const ok = S.recs.filter(r => r.status !== 'bad');
        if (!ok.length) { toast('No logs without problems to send.', 'error'); return; }
        const dt = new root.DataTransfer();
        ok.forEach(r => dt.items.add(new root.File([r.text], r.fileName, { type: 'text/plain' })));
        const b = $('.modesw [data-mode="analyse"]'); if (b) b.click();
        root.setTimeout(() => {
            doc.dispatchEvent(new root.DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
        }, 30);
    }

    // ------------------------------------------------------------------ events
    const ACT = {
        add: () => $('#jdFile').click(),
        clear: () => { if (S.recs.length && !root.confirm(`Remove all ${S.recs.length} logs from the Job Doctor?`)) return; S.recs = []; S.originals.clear(); S.inputs = []; S.ts2 = { a: '', b: '', m: null, locks: {} }; S.sel = null; S.fixOpen = null; render(); },
        zip: () => { const f = allFixes(); if (!f.length) { toast('No fixes to download: nothing that needs a new input.', 'info'); return; } download(`job-doctor-fixes-${new Date().toISOString().slice(0, 10)}.zip`, new Blob([JD.zip(f)], { type: 'application/zip' })); toast(`${f.length} corrected input${f.length === 1 ? '' : 's'} in the .zip`, 'success'); },
        report: () => { if (!S.recs.length) return; download(`job-doctor-report-${new Date().toISOString().slice(0, 10)}.txt`, report()); },
        analyse: sendToAnalyse,
        fix: t => { const r = rec(S.sel); if (r) showFix(r, t.dataset.code); const b = $('#jdFix'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
        'dl-fix': () => { if (!S.lastFix) return; if (S.lastFix.files && S.lastFix.files.length > 1) download(S.lastFix.name.replace(/\.[^.]+$/, '') + '.zip', new Blob([JD.zip(S.lastFix.files)], { type: 'application/zip' })); else download(S.lastFix.name, S.lastFix.text); },
        guess: t => {
            const r = rec(S.sel); if (!r) return;
            const n = id => parseFloat(($('#' + id) || {}).value);
            const code = t.dataset.code, o = {};
            if (code === 'scan') { o.i = n('jdGi') - 1; o.j = n('jdGj') - 1; o.target = n('jdGt'); o.n = n('jdGn'); }
            else { o.react = rec(($('#jdGr') || {}).value); o.prod = rec(($('#jdGp') || {}).value); }
            showFix(r, code, o);
            const b = $('#jdFix'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        },
        'copy-fix': () => { if (!S.lastFix) return; const ta = $('#jdFix textarea'); try { root.navigator.clipboard.writeText(S.lastFix.text).then(() => toast('Copied', 'success'), () => { ta.select(); doc.execCommand('copy'); }); } catch (e) { ta.select(); doc.execCommand('copy'); } },
        'close-fix': () => { S.fixOpen = null; $('#jdFix').innerHTML = ''; },
        verify: () => { const r = rec(S.sel); if (r) verify(r); },
        ts2: () => { S.sel = 'ts2'; S.fixOpen = null; render(); },
        t2match: () => { S.ts2.a = $('#jdT2a').value; S.ts2.b = $('#jdT2b').value; S.ts2.locks = {}; S.ts2.mine = new Set(); runMatch(); renderDetail(); },
        t2reset: () => { S.ts2.locks = {}; S.ts2.mine = new Set(); runMatch(); renderDetail(); },
        t2alt: t => { const T = S.ts2, alt = T.m && T.m.alternatives[+t.dataset.k]; if (!alt) return; T.locks = {}; T.mine = new Set(); alt.map.forEach((j, i) => { T.locks[i] = j; }); runMatch(); renderDetail(); },
        t2apply: () => {
            const T = S.ts2; if (!T.m || !T.m.ok) return;
            const locks = {}; let bad = '';
            const used = new Map();
            const mine = new Set(T.mine || []);
            $$('.jd-mapin').forEach(inp => { const i = +inp.dataset.i, j = parseInt(inp.value, 10) - 1; if (j !== T.m.map[i]) mine.add(i); if (j !== T.m.map[i] || T.locks[i] !== undefined) locks[i] = j; if (used.has(j)) bad = `Int2 atom ${j + 1} is used twice.`; used.set(j, i); });
            if (bad) { toast(bad, 'error'); return; }
            T.locks = locks; T.mine = mine; runMatch(); renderDetail();
            if (T.m && !T.m.ok) toast(T.m.reason, 'error');
        },
        t2out: t => t2Output(t.dataset.code),
        vib: () => { if (S.viewer) S.viewer.toggleVibration(); }
    };
    function bind() {
        const main = $('#jdMain');
        const hdr = $('#jdHdr');
        if (hdr) hdr.addEventListener('click', e => { const b = e.target.closest('[data-jd]'); if (b && ACT[b.dataset.jd]) ACT[b.dataset.jd](b); });
        main.addEventListener('click', e => {
            if (e.target.closest('#jdDz') && !e.target.closest('[data-jd]')) { ACT.add(); return; }
            const a = e.target.closest('[data-jd]'); if (a && ACT[a.dataset.jd]) { ACT[a.dataset.jd](a); return; }
            const f = e.target.closest('[data-jdf]'); if (f) { S.filter = f.dataset.jdf; render(); return; }
            const tr = e.target.closest('#jdRows tr[data-id]'); if (tr) { S.sel = tr.dataset.id; S.fixOpen = null; render(); }
        });
        $('#jdFile').addEventListener('change', e => { readFiles(e.target.files); e.target.value = ''; });
        main.addEventListener('input', e => {
            if (!/^jdG[ij]$/.test(e.target.id)) return;
            const r = rec(S.sel); if (!r) return;
            guessDistance(r);
            const i = parseInt($('#jdGi').value, 10) - 1, j = parseInt($('#jdGj').value, 10) - 1;
            if (r.last[i] && r.last[j] && i !== j) $('#jdGt').value = JD.tsLength(r.last[i].el, r.last[j].el);
        });
        main.addEventListener('change', e => {
            if (e.target.id === 'jdStyle' && S.viewer) { VIEW.style = e.target.value; S.viewer.set('style', VIEW.style); S.viewer.syncPub(); }
            if (e.target.id === 'jdLabels' && S.viewer) { VIEW.labels = e.target.value; S.viewer.set('labels', VIEW.labels); }
            if (e.target.id === 'jdProg') {
                S.prog = e.target.value;
                const open = S.fixOpen, t2 = S.sel === 'ts2' && S.ts2.t2last && $('#jdFix') && $('#jdFix').innerHTML;
                renderDetail();
                if (t2) t2Output(S.ts2.t2last);
                else if (open && open.id === S.sel) { const r = rec(open.id); if (r) showFix(r, open.code, open.opts); }
                toast(S.prog ? `Inputs are now written for ${S.prog}` : 'Inputs are written for the program of each log', 'info');
            }
        });
    }
    function step(d) {
        const rows = $$('#jdRows tr[data-id]'); if (!rows.length) return;
        const k = rows.findIndex(r => r.dataset.id === S.sel);
        const n = rows[Math.max(0, Math.min(rows.length - 1, (k < 0 ? 0 : k + d)))];
        S.sel = n.dataset.id; S.fixOpen = null; render();
        const now = $(`#jdRows tr[data-id="${S.sel}"]`); if (now && now.scrollIntoView) now.scrollIntoView({ block: 'nearest' });
    }

    // the page-level guard: in the Job Doctor, drops and shortcut keys stop here (Analyse listens on the page too)
    const hasFiles = e => !!(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files'));
    // anywhere on the page, as in Analyse: a full-window overlay while files are dragged over it
    let depth = 0;
    const veil = on => {
        let v = $('#jdVeil');
        if (!v && on) { v = doc.createElement('div'); v.id = 'jdVeil'; v.className = 'drag-veil'; v.innerHTML = '<div>Drop Gaussian or ORCA output files (and their inputs)</div>'; doc.body.appendChild(v); }
        if (v) v.hidden = !on;
    };
    doc.addEventListener('dragenter', e => { if (isOn() && hasFiles(e)) { e.preventDefault(); e.stopPropagation(); depth++; veil(true); } }, true);
    doc.addEventListener('dragover', e => { if (isOn() && hasFiles(e)) { e.preventDefault(); e.stopPropagation(); } }, true);
    doc.addEventListener('dragleave', e => { if (isOn() && hasFiles(e)) { e.stopPropagation(); depth = Math.max(0, depth - 1); if (!depth || !e.relatedTarget) { depth = 0; veil(false); } } }, true);
    doc.addEventListener('drop', e => {
        if (!isOn() || !hasFiles(e)) return;
        e.preventDefault(); e.stopPropagation();
        depth = 0; veil(false);
        readFiles(e.dataTransfer.files);
    }, true);
    doc.addEventListener('keydown', e => {
        if (!isOn() || e.key === 'Escape') return;
        e.stopPropagation();                                   // keep Analyse's shortcuts (Ctrl+O, Ctrl+S, arrows, letters) out
        const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
        const mod = e.ctrlKey || e.metaKey;
        if (mod && e.key.toLowerCase() === 'o') { e.preventDefault(); $('#jdFile').click(); return; }
        if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); ACT.report(); return; }   // Ctrl+S: Save Report (the Job Doctor has no project file)
        if (typing) { if (e.key === 'Enter' && /^jdA[12]$/.test(t.id)) { e.preventDefault(); ACT.verify(); } return; }
        if (t && t.id === 'jdDz' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ACT.add(); return; }
        if (mod || e.altKey || doc.querySelector('dialog[open]')) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
    }, true);

    // the mode button: runs after the shared switcher, which shows the Analyse area for a mode it does not know
    function show(on) {
        const jm = $('#jdMain'); if (!jm) return;
        jm.hidden = !on;
        if (!on) return;
        const main = $('#main'); if (main) main.hidden = true;
        build(); if (!S.bound) { S.bound = true; bind(); }
        render();
    }
    doc.addEventListener('click', e => {
        const b = e.target.closest && e.target.closest('.modesw [data-mode]');
        if (b) show(b.dataset.mode === MODE);
    });

    NS.jobDoctor = { state: S, addTexts, render, _show: show };
})(window);
