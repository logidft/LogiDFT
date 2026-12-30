/*
 * LogiDFT Builder workspace: draw (2D) -> 3D structure -> edit bond / angle / dihedral -> Gaussian / ORCA input.
 * Lives inside logidft.2.0.html as a second workspace next to Analyse; shares the header, theme and 3Dmol library.
 * Everything runs in the browser; nothing is uploaded.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const doc = root.document;
    if (!doc || !NS.chem || !NS.embed || !NS.inputs || !NS.Sketcher || !NS.formats) return;
    const C = NS.chem, E = NS.embed, I = NS.inputs, F = NS.formats;
    const $ = (s, c) => (c || doc).querySelector(s);
    const $$ = (s, c) => Array.from((c || doc).querySelectorAll(s));
    const esc = NS.escapeHtml || (t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])));

    const MASS = { H: 1.008, Li: 6.94, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Na: 22.99, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, K: 39.098, Ca: 40.078, Ti: 47.867, Cr: 51.996, Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38, Ga: 69.723, Ge: 72.63, As: 74.922, Se: 78.971, Br: 79.904, Zr: 91.224, Mo: 95.95, Ru: 101.07, Rh: 102.91, Pd: 106.42, Ag: 107.87, Cd: 112.41, Sn: 118.71, Sb: 121.76, Te: 127.6, I: 126.904, Ir: 192.22, Pt: 195.08, Au: 196.97, Hg: 200.59, Pb: 207.2 };
    const ELEMENT_COLORS = { H: '#ffffff', C: '#8f8f8f', N: '#2f54eb', O: '#e5261f', B: '#f4a3b8', Ni: '#3cb043', F: '#7ed957', Cl: '#2fbf2f', Br: '#a62929', I: '#7a1fa2', S: '#f2d02c', P: '#ff8c1a', Si: '#e0b48c', Fe: '#e06633', Co: '#f090a0', Cu: '#c88033', Zn: '#7d80b0', Pd: '#006985', Pt: '#d0d0e0', Li: '#b27cf5' };
    const BALL_RADIUS = { H: 0.22, C: 0.32, N: 0.34, O: 0.34, B: 0.34, Ni: 0.48, default: 0.4 };
    const HIGHLIGHT = '#facc15';
    // Functional groups: [label, SMILES with the attachment atom first, category]
    const GROUPS = [
        ['Me', 'C', 'Alkyl'], ['Et', 'CC', 'Alkyl'], ['iPr', 'C(C)C', 'Alkyl'], ['tBu', 'C(C)(C)C', 'Alkyl'], ['Cy', 'C1CCCCC1', 'Alkyl'],
        ['CF₃', 'C(F)(F)F', 'Alkyl'], ['Vinyl', 'C=C', 'Alkyl'], ['Allyl', 'CC=C', 'Alkyl'], ['Ethynyl', 'C#C', 'Alkyl'],
        ['Ph', 'c1ccccc1', 'Aryl'], ['Bn', 'Cc1ccccc1', 'Aryl'], ['p-Tol', 'c1ccc(C)cc1', 'Aryl'], ['p-Anisyl (PMP)', 'c1ccc(OC)cc1', 'Aryl'],
        ['Mes', 'c1c(C)cc(C)cc1C', 'Aryl'], ['C₆F₅', 'c1c(F)c(F)c(F)c(F)c1F', 'Aryl'], ['2-Pyridyl', 'c1ccccn1', 'Aryl'],
        ['OH', 'O', 'Heteroatom'], ['OMe', 'OC', 'Heteroatom'], ['OPh', 'Oc1ccccc1', 'Heteroatom'], ['NH₂', 'N', 'Heteroatom'], ['NMe₂', 'N(C)C', 'Heteroatom'],
        ['NHAc', 'NC(C)=O', 'Heteroatom'], ['NO₂', '[N+](=O)[O-]', 'Heteroatom'], ['CN', 'C#N', 'Heteroatom'], ['SMe', 'SC', 'Heteroatom'],
        ['CHO', 'C=O', 'Carbonyl'], ['Ac', 'C(C)=O', 'Carbonyl'], ['CO₂H', 'C(=O)O', 'Carbonyl'], ['CO₂Me', 'C(=O)OC', 'Carbonyl'], ['CO₂Et', 'C(=O)OCC', 'Carbonyl'],
        ['CONMe₂', 'C(=O)N(C)C', 'Carbonyl'], ['OAc', 'OC(C)=O', 'Carbonyl'], ['Bz', 'C(=O)c1ccccc1', 'Carbonyl'],
        ['Boc', 'C(=O)OC(C)(C)C', 'Protecting / leaving'], ['Cbz', 'C(=O)OCc1ccccc1', 'Protecting / leaving'], ['Ts', 'S(=O)(=O)c1ccc(C)cc1', 'Protecting / leaving'],
        ['Ms', 'S(=O)(=O)C', 'Protecting / leaving'], ['OTf', 'OS(=O)(=O)C(F)(F)F', 'Protecting / leaving'], ['TMS', '[Si](C)(C)C', 'Protecting / leaving'],
        ['TBS', '[Si](C)(C)C(C)(C)C', 'Protecting / leaving'], ['TIPS', '[Si](C(C)C)(C(C)C)C(C)C', 'Protecting / leaving'], ['MOM', 'COC', 'Protecting / leaving'],
        ['Bpin', 'B1OC(C)(C)C(C)(C)O1', 'B, Si, P'], ['B(OH)₂', 'B(O)O', 'B, Si, P'], ['PPh₃', 'P(c1ccccc1)(c1ccccc1)c1ccccc1', 'B, Si, P'],
        ['PMe₃', 'P(C)(C)C', 'B, Si, P'], ['PCy₃', 'P(C1CCCCC1)(C1CCCCC1)C1CCCCC1', 'B, Si, P'], ['P(OMe)₃', 'P(OC)(OC)OC', 'B, Si, P']
    ];
    const RINGS = [[3, 'Cyclopropane', 0], [4, 'Cyclobutane', 0], [5, 'Cyclopentane', 0], [6, 'Cyclohexane', 0], [7, 'Cycloheptane', 0], [6, 'Benzene', 1]];

    const B = {
        inited: false, sk: null, viewer: null,
        g: null, x: null, x0: null, confs: [], confIdx: 0, hist: [], editBase: null,
        source: 'sketch', dirty3d: false, sel: [], side: 'end', relax: false,
        view: { style: 'pub', labels: 'none', hideH: false, bg: 'light', spin: false },
        exp: { program: 'gaussian', job: 'optfreq', functional: 'b3lyp', basis: 'def2svp', reference: 'auto', dispersion: 'd3bj', dispTouched: false, brokenSym: false, solvent: 'none', solvModel: 'smd', charge: 0, mult: 1, nproc: 8, memGB: 16, name: 'molecule', step: 10, n: 36, multTouched: false, chargeTouched: false,
               ecp: 'none', nstates: 10, ircPoints: 50, nbo: false, extra: '', spOn: false, spFn: 'm062x', spBasis: 'def2tzvp', spSolv: 'same' },
        stale: false, importCharge: 0, regenTimer: 0, seed: 1,
        clus: { genScript: false, seq: false, submission: 'chained', scheduler: 'pbspro', queue: '', walltime: '48:00:00', account: '', modules: '', separate: false },
        steps: [], selStep: 0, mainStep: 0, clusSel: '', clusFiles: null
    };

    const ICON = {
        undo: '<path d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3"/>', redo: '<path d="M15 14l5-5-5-5M20 9H9a5 5 0 000 10h3"/>',
        trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
        open: '<path d="M3 7h6l2 2h10v10H3z"/>', down: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>', copy: '<path d="M8 8h12v12H8zM4 4h12v3M4 4v12h3"/>',
        clean: '<path d="M4 20l8-8M13 5l6 6-5 5-6-6zM15 3l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>', smiles: '<path d="M4 8h4l2 8 3-12 2 8h5"/>',
        analyse: '<path d="M3 17l5-7 4 4 5-9 4 6"/>', builder: '<path d="M12 2l8 4.500v9L12 20l-8-4.500v-9zM12 11l8-4.500M12 11v9M12 11L4 6.500"/>',
        import: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', lasso: '<path d="M5 11c0-4 3-7 7-7s8 2 8 5-3 6-8 6c-1 0-2 0-3-.4L7 20l.6-4.200C6 15 5 13 5 11z" stroke-dasharray="3 2.200"/>', save: '<path d="M5 3h12l3 3v15H5zM8 3v6h8M8 21v-7h8v7"/>'
    };
    const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

    // ------------------------------------------------------------------ small helpers
    function toast(msg, kind) {
        const t = $('#toast'); if (!t) return;
        t.textContent = msg; t.className = 'toast' + (kind === 'error' ? ' err' : kind === 'success' ? ' ok' : ''); t.hidden = false;
        clearTimeout(B.toastTimer); B.toastTimer = setTimeout(() => { t.hidden = true; }, kind === 'error' ? 7000 : 3500);
    }
    function download(text, name, type) {
        const url = root.URL.createObjectURL(new root.Blob([text], { type: type || 'text/plain' }));
        const a = doc.createElement('a'); a.href = url; a.download = name; doc.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => root.URL.revokeObjectURL(url), 2000);
    }
    function copy(text, msg) {
        const done = () => toast(msg || 'Copied', 'success');
        if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) root.navigator.clipboard.writeText(text).then(done, () => fallback());
        else fallback();
        function fallback() { const ta = doc.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; doc.body.appendChild(ta); ta.select(); try { doc.execCommand('copy'); done(); } catch (e) { toast('Copy failed', 'error'); } ta.remove(); }
    }
    const fmt = (v, d) => (Number.isFinite(v) ? v.toFixed(d) : '–');
    const atomName = i => B.g.atoms[i].el + (i + 1);
    const heavyCount = g => g.atoms.filter(a => a.heavy).length;

    // ------------------------------------------------------------------ markup
    function groupOpts() {
        const cats = [];
        GROUPS.forEach(g => { if (!cats.includes(g[2])) cats.push(g[2]); });
        return cats.map(c => `<optgroup label="${esc(c)}">${GROUPS.map((g, i) => (g[2] === c ? `<option value="${i}"${g[0] === 'tBu' ? ' selected' : ''}>${esc(g[0])}</option>` : '')).join('')}</optgroup>`).join('');
    }
    function markup() {
        const tools = [
            ['bond', 'Single bond (click a bond to cycle 1-2-3)', '<path d="M5 19L19 5"/>'],
            ['double', 'Double bond', '<path d="M4 16L16 4M8 20L20 8"/>'],
            ['triple', 'Triple bond', '<path d="M3 15L15 3M7 19L19 7M11 23L23 11" transform="translate(-1 -1)"/>'],
            ['wedge', 'Wedge bond (towards you); click again to flip the narrow end', '<path d="M5 19L19 4v8z" fill="currentColor"/>'],
            ['hash', 'Hashed bond (away from you)', '<path d="M5 19l1-1M8 16l2-2M11 13l3-3M14 10l4-4M17 7l3-3" stroke-width="2.200"/>']
        ];
        const toolBtn = t => `<button type="button" class="bt2" data-tool="${t[0]}" title="${t[1]}" aria-label="${t[1]}"><svg class="ic" viewBox="0 0 24 24">${t[2]}</svg></button>`;
        const els = ['C', 'N', 'O', 'F', 'S', 'Cl', 'Br', 'I', 'P', 'B'].map(e => `<button type="button" class="bt2 el" data-tool="atom" data-el="${e}" title="Atom ${e}">${e}</button>`).join('');
        const grouped = (D) => { const g = {}; Object.keys(D).forEach(k => (g[D[k].group] = g[D[k].group] || []).push(k)); return Object.keys(g).map(n => `<optgroup label="${esc(n)}">${g[n].map(k => `<option value="${k}">${esc(D[k].label)}</option>`).join('')}</optgroup>`).join(''); };
        const fnOpts = grouped(I.FUNCTIONALS);
        const baOpts = grouped(I.BASES);
        const SHORT_JOBS = { sp: 'Single Point', opt: 'Opt', optfreq: 'Opt + Freq', freq: 'Freq', tsopt: 'TS Opt + Freq', freeze: 'Constrained Opt', scan: 'Relaxed Scan', irc: 'IRC', nmr: 'NMR (GIAO)', td: 'TD-DFT' };
        const jobOpts = Object.keys(I.JOBS).map(k => `<option value="${k}" title="${esc(I.JOBS[k])}">${esc(SHORT_JOBS[k] || I.JOBS[k])}</option>`).join('');
        const addJobOpts = '<option value="">Add a step…</option>' + Object.keys(SHORT_JOBS).map(k => `<option value="${k}">${esc(SHORT_JOBS[k])}</option>`).join('') + '<option value="crest">CREST Conformer Search</option>';
        const refOpts = Object.keys(I.REFERENCES).map(k => `<option value="${k}">${esc(I.REFERENCES[k])}</option>`).join('');
        const dispOpts = Object.keys(I.DISPERSIONS).map(k => `<option value="${k}">${esc(I.DISPERSIONS[k])}</option>`).join('');
        const solOpts = Object.keys(I.SOLVENTS).map(k => `<option value="${k}">${esc(I.SOLVENTS[k][0])}</option>`).join('');
        return `
<div class="bpanes">
  <section class="bp" aria-label="Draw">
    <div class="brail"><button type="button" class="bptog" data-b="tog-l" title="Show Draw (2D)" aria-label="Show Draw (2D)"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9.5 4v16"/></svg></button><span>Draw (2D)</span></div>
    <div class="bph"><b>Draw (2D)</b>
      <button type="button" class="bi" data-b="undo" title="Undo (Ctrl+Z)">${ic('undo')}Undo</button>
      <button type="button" class="bi" data-b="redo" title="Redo (Ctrl+Y)">${ic('redo')}Redo</button>
      <button type="button" class="bi danger" data-b="clear" title="Clear the sketch">${ic('trash')}Clear</button>
      <small id="b2dInfo"></small>
      <button type="button" class="bptog" data-b="tog-l" title="Hide the drawing panel ( [ )" aria-label="Hide the drawing panel"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9.5 4v16"/></svg></button></div>
    <div class="bpal">
      <div class="brow">${tools.map(toolBtn).join('')}<span class="bsep"></span>
        <button type="button" class="bt2" data-tool="move" title="Move atoms (drag). Right-drag or Alt-drag pans, wheel zooms" aria-label="Move atoms"><svg class="ic" viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg></button>
        <button type="button" class="bt2" data-tool="erase" title="Erase atom or bond" aria-label="Erase"><svg class="ic" viewBox="0 0 24 24"><path d="M5 15l8-9 6 6-6 7H8zM9 10l6 6"/></svg></button>
        <button type="button" class="bt2" data-tool="lasso" title="Lasso: drag a loop around part of the drawing to select it (Shift adds, double-click selects a whole molecule). Then move it by dragging, or copy, flip, rotate or delete it" aria-label="Lasso select"><svg class="ic" viewBox="0 0 24 24">${ICON.lasso}</svg></button>
        <button type="button" class="bt2" data-tool="charge+" title="Add positive charge (Shift: negative)">+</button>
        <button type="button" class="bt2" data-tool="charge-" title="Add negative charge (Shift: positive)">&minus;</button>
        <button type="button" class="bt2" data-tool="radical" title="Radical: click an atom to add an unpaired electron (once = one dot, twice = two dots, three times = none). Shortcut: . while hovering"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.200" fill="currentColor" stroke="none"/><path d="M5 12H3M21 12h-2" /></svg></button></div>
      <div class="brow">${els}
<button type="button" class="bt2" id="bPtBtn" data-b="ptable" title="Periodic table: pick any element" aria-label="Periodic table"><svg class="ic" viewBox="0 0 24 24"><path d="M3 4h18v16H3zM3 9h18M3 14h18M8 4v16M13 4v16M18 4v16"/></svg></button></div>
      <div class="brow"><button type="button" class="bt2 wide" data-tool="ring" id="bRingBtn" title="Place a ring (click empty space, an atom or a bond)"><svg class="ic" viewBox="0 0 24 24"><path d="M12 3l8 4.600v9.200L12 21l-8-4.200V7.600z"/></svg>Ring</button>
        <select id="bRing" class="bsel" aria-label="Ring type">${RINGS.map((r, i) => `<option value="${i}"${i === 5 ? ' selected' : ''}>${r[1]}</option>`).join('')}</select>
        <button type="button" class="bt2 wide" data-tool="group" id="bGroupBtn" title="Attach a functional group: click an atom to bond the group to it, or empty space to place it on its own"><svg class="ic" viewBox="0 0 24 24"><path d="M4 18l5-3 5 3 5-3M9 15V8M9 8l-3-3M9 8l3-3"/></svg>Group</button>
        <select id="bGroup" class="bsel" aria-label="Functional group">${groupOpts()}</select>
        <span class="bsep"></span>
        <button type="button" class="bt2 wide" data-b="cleanup2d" title="Tidy the 2D drawing">${ic('clean')}Clean-up</button>
        <button type="button" class="bt2 wide" data-b="fit2d" title="Fit the drawing to the window (double-click empty space)">${ic('fit')}Fit</button></div>
    </div>
    <div class="bcv"><canvas id="bCanvas" aria-label="2D structure editor"></canvas><div class="bnote2d" id="bNote2d" hidden></div>
      <div class="bselbar" id="bSelBar" hidden role="toolbar" aria-label="Selection"><b id="bSelN"></b>
        <button type="button" class="bi" data-b="sel-dup" title="Duplicate the selection (Ctrl+C then Ctrl+V)">${ic('copy')}Copy</button>
        <button type="button" class="bi" data-b="sel-fliph" title="Mirror left-right">Flip ↔</button>
        <button type="button" class="bi" data-b="sel-flipv" title="Mirror top-bottom">Flip ↕</button>
        <button type="button" class="bi" data-b="sel-rotl" title="Rotate 15° anticlockwise">Rotate −15°</button>
        <button type="button" class="bi" data-b="sel-rotr" title="Rotate 15° clockwise">Rotate +15°</button>
        <button type="button" class="bi danger" data-b="sel-del" title="Delete the selection (Del)">${ic('trash')}Delete</button>
        <button type="button" class="bi" data-b="sel-none" title="Deselect (Esc)">✕</button></div></div>
  </section>
  <section class="bp" aria-label="3D structure">
    <div class="bph"><b>3D structure</b><span class="bmock" id="bTag">force-field start geometry</span><small id="b3dInfo"></small></div>
    <div class="b3wrap bglight"><div id="b3d" class="b3d"></div>
      <div class="bstale" id="bStale" hidden><span>The sketch changed after you edited the 3D geometry.</span><button type="button" class="bt2 wide blue" data-b="regen">Rebuild 3D from Sketch</button></div>
      <div class="bmsg" id="b3dMsg" hidden></div></div>
    <div class="b3bar">
      <span class="b3g">
      <select id="bStyle" title="Style" aria-label="Style"><option value="ballstick">Ball &amp; Stick</option><option value="stick">Stick</option><option value="sphere">Spacefill</option><option value="wire">Wireframe</option><option value="pub">Publication</option></select>
      <select id="bLabels" title="Atom labels" aria-label="Atom labels"><option value="none">Labels: off</option><option value="symbol">Labels: symbol</option><option value="number">Labels: number</option><option value="both">Labels: both</option></select>
      <button type="button" class="vf-b" id="bHideH" aria-pressed="false" title="Show / hide hydrogens">Hide H</button>
      <select id="bBg" title="Viewer background" aria-label="Viewer background"><option value="light">Light bg</option><option value="dark">Dark bg</option></select>
      </span>
      <span class="b3g">
      <button type="button" class="vf-b blue" data-b="clean3d" title="Optimise the 3D structure with MMFF94s (the built-in force field for metals and other atoms MMFF94s does not cover): relaxes the geometry and searches for a lower-energy conformer (keeps stereochemistry)">Clean Up</button>
      <button type="button" class="vf-b" data-b="reset3d" title="Back to the geometry that was generated from the sketch">Reset</button>
      <select id="bConfN" title="Generate conformers" aria-label="Number of conformers"><option value="1">Conformers: 1</option><option value="5">Generate 5</option><option value="10">Generate 10</option><option value="20">Generate 20</option></select>
      <select id="bConfSel" title="Browse conformers" aria-label="Conformer" hidden></select>
      <button type="button" class="vf-b" data-b="frame" title="Frame structure">Frame</button>
      <button type="button" class="vf-b" data-b="png" title="Save image (PNG)">PNG</button>
      </span>
    </div>
  </section>
  <aside class="bp bside" aria-label="Edit geometry and export">
    <div class="brail"><button type="button" class="bptog" data-b="tog-r" title="Show Edit geometry · Input file" aria-label="Show Edit geometry · Input file"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M14.5 4v16"/></svg></button><span>Edit geometry · Input file</span></div>
    <div class="bph"><b>Edit geometry</b><small>moves the highlighted side</small><button type="button" class="bptog" data-b="tog-r" title="Hide the geometry and input panel ( ] )" aria-label="Hide the geometry and input panel"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M14.5 4v16"/></svg></button></div>
    <div class="bsec" id="bEdit"></div>
    <div class="bph"><b>Input file</b><small id="bxFile"></small></div>
    <div class="bsec bexp">
      <div class="seg2" role="group" aria-label="Program"><button type="button" data-prog="gaussian" class="on">Gaussian</button><button type="button" data-prog="orca">ORCA</button></div>
      <div class="bgrp" id="bxQmGroup">
        <label class="bf">Job Type<select id="bxJob">${jobOpts}</select></label>
        <div class="bf2"><label class="bf">Method<select id="bxFn">${fnOpts}</select></label><label class="bf">Basis<select id="bxBasis">${baOpts}</select></label></div>
        <div class="bf2"><label class="bf">Restricted / Unrestricted<select id="bxRef">${refOpts}</select></label><label class="bf">Dispersion<select id="bxDisp">${dispOpts}</select></label></div>
        <label class="bf bfc" id="bxBSrow" hidden><input type="checkbox" id="bxBS"> Broken-symmetry guess for an unrestricted singlet (guess=mix)</label>
        <div class="bf2"><label class="bf">Solvent<select id="bxSolv">${solOpts}</select></label><label class="bf">Model<select id="bxModel"><option value="smd">SMD</option><option value="cpcm">CPCM</option></select></label></div>
        <label class="bf" id="bxEcpRow" hidden>Basis for <span id="bxEcpEls"></span><select id="bxEcp">${Object.keys(I.ECPS).map(k => `<option value="${k}">${esc(I.ECPS[k][0])}</option>`).join('')}</select></label>
        <div class="bf2" id="bxJobOpt" hidden><label class="bf" id="bxNsRow">Excited states<input type="number" id="bxNs" min="1" step="1" value="10"></label><label class="bf" id="bxIrcRow">IRC points per direction<input type="number" id="bxIrc" min="5" step="1" value="50"></label></div>
        <label class="bf">Extra Keywords<input type="text" id="bxExtra" placeholder="added to the route / ! line, e.g. scf=xqc" autocomplete="off" spellcheck="false"></label>
        <label class="bf bfc"><input type="checkbox" id="bxNbo"> NBO Population Analysis</label>
      </div>
      <div class="bgrp" id="bxResGroup">
        <div class="bf2"><label class="bf">Charge<input type="number" id="bxCharge" step="1" value="0"></label><label class="bf">Multiplicity<input type="number" id="bxMult" step="1" min="1" value="1"></label></div>
        <div class="bf2"><label class="bf">Cores<input type="number" id="bxCores" min="1" step="1" value="8"></label><label class="bf">Memory (GB)<input type="number" id="bxMem" min="1" step="1" value="16"></label></div>
      </div>
      <div id="bxGroupsAnchor" hidden></div>
      <fieldset class="bclus" id="bxClus">
        <legend>Cluster Files (Any Job)</legend>
        <label class="bf bfc"><input type="checkbox" id="bxGenScript"><span>Generate Job Script<small>.job for the selected scheduler</small></span></label>
        <label class="bf bfc"><input type="checkbox" id="bxSeq"><span>Connect Jobs in Sequence<small>each step starts after the previous one succeeds</small></span></label>
        <div class="bseqwrap" id="bxSeqWrap" hidden>
          <div class="bseq">
            <div class="bseq-h">Job Sequence <small>— click a step to edit it below</small></div>
            <ol class="bseq-list" id="bxSeqList"></ol>
            <div class="bseq-add"><label class="bf">+ Add Job<select id="bxAddJob">${addJobOpts}</select></label></div>
          </div>
        </div>
        <div class="bcrest" id="bxCrest" hidden>
          <div class="bseq-h">CREST Settings <small>— for the selected step</small></div>
          <div class="bf2"><label class="bf">CREST Method<select id="bxCrestM"><option value="gfn2">GFN2-xTB</option><option value="gfnff">GFN-FF</option></select></label><label class="bf">Energy Window (kcal/mol)<input type="number" id="bxCrestEwin" min="0.5" step="0.5" value="6"></label></div>
          <div class="bf2"><label class="bf">ALPB Solvent<select id="bxCrestAlpb"><option value="none">None</option>${solOpts}</select></label><label class="bf">Threads<input type="number" id="bxCrestThreads" min="1" step="1" value="8"></label></div>
        </div>
        <div class="bbox" id="bxSettingsBox" hidden>
          <div class="bbox-h" id="bxSettingsHdr">Settings</div>
          <div class="bgrp" id="bxSettingsHost"></div>
        </div>
        <div class="bbox" id="bxMolResBox" hidden>
          <div class="bbox-h">Molecule &amp; Resources <small>— shared by every step</small></div>
          <div class="bgrp" id="bxMolResHost"></div>
        </div>
        <div class="bschedwrap bbox" id="bxSchedWrap" hidden>
          <div class="bbox-h">Scheduler &amp; Submission</div>
          <label class="bf" id="bxSubmitRow" hidden>Submission<select id="bxSubmit"><option value="chained">Chained jobs — one per step (afterok)</option><option value="single">Single job — all steps in one submission</option></select></label>
          <div class="bf2"><label class="bf">Scheduler<select id="bxSched"><option value="slurm">SLURM</option><option value="pbspro">PBS Pro</option><option value="pbstorque">PBS / Torque</option><option value="bash">Plain bash</option></select></label><label class="bf">Queue / Partition<input type="text" id="bxQueue" placeholder="(blank)" autocomplete="off" spellcheck="false"></label></div>
          <div class="bf2"><label class="bf" id="bxWallLbl">Walltime (Per Job)<input type="text" id="bxWall" value="48:00:00" autocomplete="off" spellcheck="false"></label><label class="bf">Account / Project<input type="text" id="bxAcct" placeholder="(optional)" autocomplete="off" spellcheck="false"></label></div>
          <label class="bf">Module / Environment Lines<textarea id="bxMods" rows="2" placeholder="(blank — add your 'module load …' / 'source …' lines)" autocomplete="off" spellcheck="false"></textarea></label>
        </div>
        <div class="bwarn" id="bxClusWarn" hidden></div>
        <div class="bclus-sum" id="bxClusSum" hidden></div>
      </fieldset>
      <div class="bscan" id="bxScan" hidden></div>
      <label class="bf">Job Name<input type="text" id="bxName" value="molecule" autocomplete="off" spellcheck="false"></label>
      <div class="bwarn" id="bxWarn" hidden></div>
      <div class="bfiles" id="bxFiles" hidden aria-label="Generated files"></div>
      <pre class="bout" id="bxOut" tabindex="0" aria-label="Input file preview"></pre>
      <label class="bf bfc" id="bxSepRow" hidden><input type="checkbox" id="bxSep"> Save Files Separately (Not a .zip)</label>
      <div class="brow"><button type="button" class="bt2 wide blue" data-b="copy-input">${ic('copy')}Copy</button><button type="button" class="bt2 wide gold" data-b="save">${ic('down')}Save as…</button></div>
    </div>
  </aside>
</div>
<dialog id="bSmilesDlg" class="dlg">
  <form method="dialog" id="bSmilesForm">
    <h3>Import from SMILES</h3>
    <label class="df2">SMILES<input type="text" id="bSmilesIn" autocomplete="off" spellcheck="false" placeholder="CC(=O)NCc1ccccc1"></label>
    <p class="dlg-p" id="bSmilesErr" hidden></p>
    <p class="dlg-p">Stereo marks (@, /, \\) are ignored; draw wedge / hashed bonds afterwards to fix a stereocentre. The 2D layout is generated automatically.</p>
    <div class="dlg-btns"><span class="grow"></span><button type="button" class="btn" data-b="smiles-cancel">Cancel</button><button type="submit" class="btn pri" id="bSmilesGo">Import</button></div>
  </form>
</dialog>
<dialog id="bPtDlg" class="dlg bpt">
  <h3>Periodic table</h3>
  <p class="dlg-p bpt-sub">Pick an element, then click or drag on the drawing. Greyed elements are not supported by the built-in geometry engine.</p>
  <div class="bptgrid" id="bPtGrid" role="grid" aria-label="Periodic table"></div>
  <div class="dlg-btns"><span class="grow"></span><button type="button" class="btn" data-b="pt-close">Close</button></div>
</dialog>
<dialog id="bSaveDlg" class="dlg bsave">
  <form method="dialog" id="bSaveForm">
    <h3>Save as</h3>
    <label class="df2">File format<select id="bSaveFmt" aria-label="File format"></select></label>
    <div class="bf2" id="bSaveCustom" hidden>
      <label class="df2">Extension<input type="text" id="bSaveExt" value="txt" maxlength="12" autocomplete="off" spellcheck="false"></label>
      <label class="df2">Content<select id="bSaveKind"><option value="gaussian">Gaussian input</option><option value="orca">ORCA input</option><option value="xyz">XYZ coordinates</option><option value="mol">MOL file</option><option value="smi">SMILES</option></select></label>
    </div>
    <label class="df2">File name<span class="bnamerow"><input type="text" id="bSaveName" autocomplete="off" spellcheck="false"><span id="bSaveSuffix" class="bsuf"></span></span></label>
    <div class="bwarn" id="bSaveWarn" hidden></div>
    <pre class="bout bsavep" id="bSavePrev" tabindex="0" aria-label="File preview"></pre>
    <p class="dlg-p" id="bSaveErr" hidden></p>
    <div class="dlg-btns"><span class="grow"></span><button type="button" class="btn" data-b="save-cancel">Cancel</button><button type="button" class="btn" data-b="save-copy">Copy</button><button type="submit" class="btn blue" id="bSaveGo">Save</button></div>
  </form>
</dialog>
<input type="file" id="bFile" hidden>`;
    }

    // ------------------------------------------------------------------ 3D model
    function graphFrom3D(atoms, bonds) {
        const g = { atoms: atoms.map(a => ({ el: a.el, charge: a.charge || 0, heavy: a.el !== 'H', x2: 0, y2: 0, parent: -1 })), bonds: bonds.map((b, k) => ({ a: b.a, b: b.b, order: b.order || 1, stereo: 0, arom: false, k })), nHeavy: 0 };
        g.adj = g.atoms.map(() => []);
        g.bonds.forEach(b => { g.adj[b.a].push(b.b); g.adj[b.b].push(b.a); });
        g.nHeavy = g.atoms.filter(a => a.heavy).length;
        g.rings = []; g.ringsOf = g.atoms.map(() => []); g.hyb = g.atoms.map(() => 'sp3');
        return g;
    }

    function modelAtoms() { return B.g.atoms.map((a, i) => ({ el: a.el, x: B.x[3 * i], y: B.x[3 * i + 1], z: B.x[3 * i + 2], charge: a.charge, radical: a.radical || 0 })); }

    function regen3D(nConf) {
        const mol = B.sk.mol;
        if (!mol.atoms.length) { clear3D(); return; }
        // when no 3D model can be made, drop the old one so the input file never shows the previous molecule
        if (mol.atoms.length > 150) { clear3D(); show3DMsg('Large structure (' + mol.atoms.length + ' heavy atoms): 3D generation is limited to 150 heavy atoms.'); return; }
        show3DMsg('');
        let res, g;
        try {
            g = C.buildGraph(mol);
            res = E.embed(g, { nConf: nConf || 1, seed: B.seed });
        } catch (err) { clear3D(); show3DMsg('Could not build 3D coordinates: ' + err.message); return; }
        B.source = 'sketch';
        B.g = g; B.confs = res.conformers; B.confIdx = 0;
        B.x = Float64Array.from(res.conformers[0]); B.x0 = Float64Array.from(B.x); B.hist = []; B.editBase = null;
        B.dirty3d = false; B.stale = false; B.sel = [];
        B.warnings = res.warnings;
        if (!B.exp.chargeTouched) B.exp.charge = mol.atoms.reduce((s, a) => s + (a.charge || 0), 0);
        if (!B.exp.multTouched) B.exp.mult = autoMult();
        syncConfUI();
        render3D(true); updateAll();
    }

    function clear3D() {
        B.g = null; B.x = null; B.confs = []; B.sel = [];
        if (B.viewer) { try { B.viewer.removeAllModels(); B.viewer.removeAllShapes(); B.viewer.removeAllLabels(); B.viewer.render(); } catch (e) { /* ignore */ } }
        if (B.pubLayer) B.pubLayer.style.display = 'none';
        show3DMsg('Draw a molecule to see it in 3D');
        updateAll();
    }

    function autoMult() {
        if (!B.g) return 1;
        const ne = C.electronCount(B.g.atoms, B.exp.charge);
        // a radical value counts missing H. Ground states: N/P atoms are quartets (3 unpaired); otherwise 3 or 4 missing H
        // pair up two electrons (CH and B doublets, C and Si triplets)
        const unpaired = B.g.atoms.reduce((s, a) => { const r = a.radical || 0; return s + (r <= 2 || /^(N|P|As|Sb|Bi)$/.test(a.el) ? r : r - 2); }, 0);
        if (unpaired && unpaired % 2 === ne % 2) return unpaired + 1;   // radicals drawn in the sketch
        return ne % 2 === 0 ? 1 : 2;
    }

    function show3DMsg(t) { const m = $('#b3dMsg'); if (!m) return; m.textContent = t; m.hidden = !t; }

    function syncConfUI() {
        const sel = $('#bConfSel');
        if (B.confs.length > 1) {
            sel.hidden = false;
            sel.innerHTML = B.confs.map((c, i) => `<option value="${i}">Conformer ${i + 1}${i === 0 ? ' (lowest)' : ''}</option>`).join('');
            sel.value = String(B.confIdx);
        } else sel.hidden = true;
    }

    // ------------------------------------------------------------------ 3Dmol rendering
    // Same look as the Analyse viewer: a transparent canvas over the panel colour (CSS), with the depth fog towards a matching grey.
    function viewerBg() {
        const T = NS.VIEWER_BACKGROUNDS || {}, b = T[B.view.bg === 'light' ? 'blenderlight' : 'blender'];
        return b ? { color: b.color, alpha: b.alpha === undefined ? 1 : b.alpha } : { color: B.view.bg === 'light' ? '0xf4f6f9' : '0x171b22', alpha: 1 };
    }
    function ensureViewer() {
        if (B.viewer) return B.viewer;
        if (!root.$3Dmol) { show3DMsg('The 3D library (3Dmol.js) did not load, so the 3D view is unavailable. The 2D sketch and the input-file generator still work.'); return null; }
        const bg = viewerBg();
        B.viewer = root.$3Dmol.createViewer($('#b3d'), { backgroundColor: bg.color, backgroundAlpha: bg.alpha, antialias: true });
        return B.viewer;
    }

    function styleFor(el) {
        const color = ELEMENT_COLORS[el];
        const col = color ? { color } : { colorscheme: 'Jmol' };
        const r = BALL_RADIUS[el] || BALL_RADIUS.default;
        const s = B.view.style;
        if (s === 'stick') return { stick: Object.assign({ radius: 0.2 }, col) };
        if (s === 'sphere') return { sphere: Object.assign({ scale: 0.8 }, col) };
        if (s === 'wire') return { stick: Object.assign({ radius: 0.06 }, col) };   // thin sticks: WebGL draws lines 1 px wide whatever linewidth says, too faint to read
        return { stick: { radius: 0.13, color: '#2b2b2b' }, sphere: Object.assign({ radius: r }, col) };
    }

    function render3D(zoom) {
        const v = ensureViewer();
        if (!v || !B.g) return;
        let view = null;
        if (!zoom) { try { view = v.getView(); } catch (e) { view = null; } }
        const atoms = modelAtoms();
        v.removeAllModels(); v.removeAllShapes(); v.removeAllLabels();
        v.addModel(C.toMol(atoms, B.g.bonds.map(b => ({ a: b.a, b: b.b, order: b.order })), 'LogiDFT Builder'), 'sdf');
        const els = Array.from(new Set(atoms.map(a => a.el)));
        els.forEach(el => v.setStyle({ elem: el }, styleFor(el)));
        if (B.view.hideH) v.setStyle({ elem: 'H' }, {});
        try { v.enableFog({ fogStart: 0.3, fogEnd: 2.5 }); } catch (e) { /* ignore */ }
        v.setClickable({}, true, atom => onPick3D(atom.index));
        decorate3D(v, atoms);
        if (zoom || !view) v.zoomTo(); else { try { v.setView(view); } catch (e) { /* ignore */ } }
        v.spin(false);
        v.render();
        B.pubVer = (B.pubVer || 0) + 1;
        syncPub();
    }

    // ------------------------------------------------------------------ publication style
    // Same look as the Structures panel (flat bonds, nearly flat balls, fade to white at the back): an SVG layer over
    // the 3Dmol canvas that follows its view every frame. Clicks pass through to the canvas, so picking atoms works;
    // the selection, the moving side and the value are drawn in the layer.
    function syncPub() {
        const host = $('#b3d');
        if (B.view.style !== 'pub' || !host) { stopPub(); return; }
        if (!B.pubLayer) {
            const d = doc.createElement('div');
            d.className = 'pub-layer';
            d.style.cssText = 'position:absolute;inset:0;background:#fff;pointer-events:none;z-index:1;overflow:hidden';
            host.appendChild(d);
            B.pubLayer = d;
        }
        B.pubSig = '';
        if (!B.pubRaf) { const tick = () => { B.pubRaf = root.requestAnimationFrame(tick); drawPub(); }; B.pubRaf = root.requestAnimationFrame(tick); }
        drawPub();
    }
    function stopPub() {
        if (B.pubRaf) { root.cancelAnimationFrame(B.pubRaf); B.pubRaf = 0; }
        if (B.pubLayer) { B.pubLayer.remove(); B.pubLayer = null; }
    }
    function rotQ(v, q) {
        const [x, y, z] = v, [qx, qy, qz, qw] = q;
        const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
        return [ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx];
    }
    /** SVG of the current 3D view in the publication style (W x H CSS pixels, drawn `scale` times larger), or ''. */
    function pubSVG(W, H, scale) {
        const v = B.viewer, SD = NS.SIDoc;
        if (!v || !B.g || !B.x || !SD || !SD.pubDraw || !v.modelToScreen) return '';
        let view; try { view = v.getView(); } catch (e) { return ''; }
        const q = [view[4], view[5], view[6], view[7]].map(Number);
        const box = $('#b3d').getBoundingClientRect();
        const ex = rotQ([0.5, 0, 0], [-q[0], -q[1], -q[2], q[3]]);
        const proj = p => {
            const s = v.modelToScreen([{ x: p[0], y: p[1], z: p[2] }, { x: p[0] + ex[0], y: p[1] + ex[1], z: p[2] + ex[2] }]);
            return [s[0].x - box.left, s[0].y - box.top, rotQ(p, q)[2], Math.hypot(s[1].x - s[0].x, s[1].y - s[0].y) / 0.5];
        };
        const atoms = modelAtoms().map(a => ({ symbol: a.el, x: a.x, y: a.y, z: a.z }));
        const t0 = atoms.length ? proj([atoms[0].x, atoms[0].y, atoms[0].z]) : null;
        if (!t0 || !t0.every(Number.isFinite)) return '';   // canvas has no size yet
        const keep = atoms.map((a, i) => !(B.view.hideH && a.symbol === 'H') && !(NS.builder3d && NS.builder3d.isHidden(i)));
        const out = SD.pubDraw(atoms, keep, B.g.bonds.map(b => ({ a: b.a, b: b.b })), SD.pubRadius, proj, 'bp' + B.pubVer + '_');
        const P = i => proj([atoms[i].x, atoms[i].y, atoms[i].z]);
        const f = x => x.toFixed(1);
        const tag = (x, y, text, size, anchor) => `<text x="${f(x)}" y="${f(y)}" text-anchor="${anchor || 'middle'}" font-family="Arial,sans-serif" font-size="${size}" font-weight="700" fill="#111827" stroke="#facc15" stroke-width="5" stroke-linejoin="round" paint-order="stroke">${esc(text)}</text>`;
        let deco = '', under = '';
        const plan = currentPlan();   // moving side: a soft glow drawn under the molecule so the atom colours stay true
        if (plan && plan.ok && plan.atoms && !plan.ring) plan.atoms.forEach(i => { if (!keep[i]) return; const p = P(i); under += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(0.5 * p[3])}" fill="#3b82f6" fill-opacity="0.22"/>`; });
        for (let k = 0; k + 1 < B.sel.length; k++) { const p = P(B.sel[k]), r = P(B.sel[k + 1]); deco += `<line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(r[0])}" y2="${f(r[1])}" stroke="#d4a106" stroke-width="2.5" stroke-dasharray="6 4"/>`; }
        B.sel.forEach((i, k) => { const p = P(i), r = 0.46 * p[3]; deco += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(r)}" fill="#facc15" fill-opacity="0.55" stroke="#d4a106" stroke-width="1.5"/>` + tag(p[0] + r * 0.8, p[1] - r * 0.8, String(k + 1), 11, 'start'); });
        const val = selValue();
        if (val) { const pts = B.sel.map(P); const m = pts.length === 2 ? [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2] : [pts[1][0], pts[1][1]]; deco += tag(m[0], m[1] - 10, val.text, 13); }
        const mode = B.view.labels;
        if (mode !== 'none' && atoms.length <= 400) atoms.forEach((a, i) => {
            if (!keep[i]) return;
            const p = P(i), text = mode === 'symbol' ? a.symbol : mode === 'number' ? String(i + 1) : a.symbol + (i + 1);
            deco += `<text x="${f(p[0])}" y="${f(p[1] + 4)}" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="600" fill="#0f172a" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(text)}</text>`;
        });
        const k = scale || 1;
        const ext = NS.builder3d ? NS.builder3d.pubDeco(proj, keep) : { under: '', over: '', defs: '' };
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(W * k)}" height="${Math.round(H * k)}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#fff"/><defs>${out.defs}${ext.defs}</defs>${ext.under}${under}${out.body}${deco}${ext.over}</svg>`;
    }
    function drawPub() {
        const d = B.pubLayer;
        if (!d) return;
        const on = !!(B.g && B.x && B.viewer);
        d.style.display = on ? '' : 'none';
        if (!on) { B.pubSig = ''; return; }
        const host = $('#b3d'), W = host.clientWidth, H = host.clientHeight;
        if (!W || !H) return;
        let view; try { view = B.viewer.getView(); } catch (e) { return; }
        let sx = 0; for (let i = 0; i < B.x.length; i += 7) sx += B.x[i];
        const sig = JSON.stringify([view, W, H, B.pubVer, sx, B.sel, B.side, B.view.hideH, B.view.labels, NS.builder3d ? NS.builder3d.sig() : '']);
        if (sig === B.pubSig) return;
        const svg = pubSVG(W, H);
        if (!svg) return;
        B.pubSig = sig;
        d.innerHTML = svg;
    }
    function savePubPNG() {
        const host = $('#b3d'), W = host.clientWidth, H = host.clientHeight;
        const svg = pubSVG(W, H, 3);
        if (!svg) return false;
        const img = new Image();
        img.onload = () => {
            const c = doc.createElement('canvas'); c.width = img.width; c.height = img.height;
            const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0);
            c.toBlob(b => { if (!b) return; const a = doc.createElement('a'); a.href = URL.createObjectURL(b); a.download = (B.exp.name || 'structure') + '.png'; doc.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');
        };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        return true;
    }

    function decorate3D(v, atoms) {
        const light = B.view.bg === 'light';
        // atom labels
        const mode = B.view.labels;
        if (mode !== 'none' && atoms.length <= 400) {
            atoms.forEach((a, i) => {
                if (B.view.hideH && a.el === 'H') return;
                if (NS.builder3d && NS.builder3d.isHidden(i)) return;
                const text = mode === 'symbol' ? a.el : mode === 'number' ? String(i + 1) : a.el + (i + 1);
                v.addLabel(text, { position: { x: a.x, y: a.y, z: a.z }, fontSize: 12, fontColor: light ? '#0f172a' : '#e2e8f0', backgroundColor: light ? '#f8fafc' : '#0f172a', backgroundOpacity: 0.6, borderThickness: 0, showBackground: true, inFront: true, alignment: 'center' });
            });
        }
        // atoms that will move
        const plan = currentPlan();
        if (plan && plan.ok && plan.atoms && !plan.ring) {
            plan.atoms.forEach(i => { if (B.view.hideH && atoms[i].el === 'H') return; v.addSphere({ center: { x: atoms[i].x, y: atoms[i].y, z: atoms[i].z }, radius: 0.5, color: '#3b82f6', alpha: 0.28 }); });
        }
        // selection
        B.sel.forEach((i, k) => {
            const a = atoms[i];
            v.addSphere({ center: { x: a.x, y: a.y, z: a.z }, radius: 0.46, color: HIGHLIGHT, alpha: 0.55 });
            v.addLabel(String(k + 1), { position: { x: a.x, y: a.y, z: a.z }, fontSize: 11, fontColor: '#111827', backgroundColor: HIGHLIGHT, backgroundOpacity: 0.95, borderThickness: 0, showBackground: true, inFront: true, alignment: 'topRight' });
        });
        for (let k = 0; k + 1 < B.sel.length; k++) {
            const p = atoms[B.sel[k]], q = atoms[B.sel[k + 1]];
            v.addCylinder({ start: { x: p.x, y: p.y, z: p.z }, end: { x: q.x, y: q.y, z: q.z }, radius: 0.045, color: HIGHLIGHT, dashed: true, fromCap: 1, toCap: 1 });
        }
        const val = selValue();
        if (val) {
            const pts = B.sel.map(i => atoms[i]);
            const mid = pts.length === 2 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2, z: (pts[0].z + pts[1].z) / 2 } : { x: pts[1].x, y: pts[1].y, z: pts[1].z };
            v.addLabel(val.text, { position: mid, fontSize: 13, fontColor: '#111827', backgroundColor: HIGHLIGHT, backgroundOpacity: 0.95, borderThickness: 0, showBackground: true, inFront: true, alignment: 'center' });
        }
        if (NS.builder3d) NS.builder3d.decorate(v, atoms);   // picks, gauges, symmetry elements, layers
    }

    // ------------------------------------------------------------------ selection and coordinate editing
    function onPick3D(idx) {
        if (!B.g || !Number.isInteger(idx) || idx < 0 || idx >= B.g.atoms.length) return;
        if (NS.builder3d && NS.builder3d.onPick(idx)) return;   // another 3D tool is active (builder3d.js handles the click)
        const at = B.sel.indexOf(idx);
        if (at >= 0) B.sel.splice(at, 1);
        else { if (B.sel.length >= 4) B.sel = []; B.sel.push(idx); }
        B.editBase = null; B.relax = false;
        render3D(false); updateEditPanel();
        if (NS.builder3d) NS.builder3d.afterMeasurePick();
    }

    function selType() { return { 2: 'bond', 3: 'angle', 4: 'dihedral' }[B.sel.length] || null; }
    function currentPlan() {
        const t = selType();
        if (!t || !B.g) return null;
        return E.editPlan(B.g, t, B.sel, B.side);
    }
    function selValue() {
        const t = selType();
        if (!t || !B.x) return null;
        const v = E.currentValue(B.x, t, B.sel);
        const names = B.sel.map(atomName).join('–');
        if (t === 'bond') return { type: t, value: v, text: `${fmt(v, 3)} Å`, label: `d(${names})`, unit: 'Å' };
        if (t === 'angle') return { type: t, value: v, text: `${fmt(v, 1)}°`, label: `∠(${names})`, unit: '°' };
        return { type: t, value: v, text: `${fmt(v, 1)}°`, label: `τ(${names})`, unit: '°' };
    }

    function updateEditPanel() {
        const box = $('#bEdit');
        if (!box) return;
        if (!B.g) { box.innerHTML = '<p class="bhint">Draw a molecule first.</p>'; return; }
        const chips = B.sel.length ? B.sel.map((i, k) => `<span class="bchip"><b>${k + 1}</b>${esc(atomName(i))}</span>`).join('') + '<button type="button" class="mini" data-b="sel-clear">Clear</button>' : '';
        const val = selValue();
        let body = '';
        if (!B.sel.length) body = '<p class="bhint">Click 2, 3 or 4 atoms in the 3D view to select a <b>bond</b>, <b>angle</b> or <b>dihedral</b>. The side you move is highlighted in blue.</p>';
        else if (B.sel.length === 1) body = '<p class="bhint">Pick more atoms: 2 = distance / bond, 3 = angle, 4 = dihedral. The atoms may belong to different molecules.</p>';
        else {
            const plan = currentPlan();
            const type = selType();
            const step = type === 'bond' ? 0.01 : 1, big = type === 'bond' ? 0.05 : 5;
            const min = type === 'bond' ? 0.7 : type === 'angle' ? 20 : -180, max = type === 'bond' ? (plan && plan.inter ? 12 : 3.2) : 180;
            const cur = val.value;
            const nMove = plan && plan.atoms ? plan.atoms.size : 0;
            const sideName = B.side === 'end' ? atomName(B.sel[B.sel.length - 1]) : atomName(B.sel[0]);
            const kind = plan && plan.inter ? (type === 'bond' ? 'Distance between molecules' : type === 'angle' ? 'Angle across molecules' : 'Dihedral across molecules') : '';
            body = `${kind ? `<div class="bhint btag">${kind}: the whole molecule on the moving side is shifted or rotated rigidly.</div>` : ''}<div class="bval"><span class="bl">${esc(val.label)}</span><b id="bCur">${esc(val.text)}</b></div>
<div class="bedit"><button type="button" class="bt2" data-b="step" data-d="${-big}" title="−${big}">«</button><button type="button" class="bt2" data-b="step" data-d="${-step}" title="−${step}">‹</button>
<input type="number" id="bVal" step="${step}" value="${cur.toFixed(type === 'bond' ? 3 : 1)}" aria-label="New value"><span class="bu">${val.unit}</span>
<button type="button" class="bt2" data-b="step" data-d="${step}" title="+${step}">›</button><button type="button" class="bt2" data-b="step" data-d="${big}" title="+${big}">»</button></div>
<input type="range" id="bRange" min="${min}" max="${max}" step="${type === 'bond' ? 0.005 : 0.5}" value="${Math.max(min, Math.min(max, cur))}" aria-label="Adjust value">
<div class="brow"><button type="button" class="bt2 wide" data-b="swap" title="Move the other side instead">⇄ Move the ${esc(sideName)} Side (${plan && plan.ring ? 'relaxed' : nMove + ' atoms'})</button></div>
${plan && plan.ring ? '<div class="bhint">The rest of the molecule is relaxed automatically to hold this value (ring, or atoms of one molecule that are not bonded).</div>' : ''}
<div class="bhint" id="bEditMsg">${plan && plan.ring ? 'Release the slider or press Enter to apply.' : ''}</div>`;
        }
        if (false) { /* keeps the structure of the old bonded-only branch out of the way */ }
        const undo = B.hist.length ? `<button type="button" class="mini" data-b="undo3d">Undo Edit</button>` : '';
        box.innerHTML = `<div class="bchips">${chips}${undo}</div>${body}`;
        updateScanSection();
    }

    function applyValue(val, commit) {
        const type = selType();
        if (!type || !B.g || !Number.isFinite(val)) return;
        const plan = currentPlan();
        if (plan && plan.ring && !commit) { const c = $('#bCur'); if (c) c.textContent = `target ${val.toFixed(type === 'bond' ? 3 : 1)}`; return; }
        if (!B.editBase) B.editBase = Float64Array.from(B.x);
        const res = E.editCoordinate(B.g, B.editBase, { type, atoms: B.sel, value: val, side: B.side, relax: !!(plan && plan.ring) });
        if (!res.ok) { const m = $('#bEditMsg'); if (m) m.textContent = res.message || ''; return; }
        B.x = res.x;
        const m = $('#bEditMsg');
        if (m) m.textContent = res.message || (res.clash < 0.62 ? 'Warning: atoms now overlap (closer than 62% of their van der Waals contact).' : '');
        if (commit) { B.hist.push(B.editBase); B.editBase = null; markDirty(); }
        render3D(false);
        const c = $('#bCur'); if (c) c.textContent = selValue().text;
        updateExport(); updateInfo();
    }

    function markDirty() { B.dirty3d = true; }

    // ------------------------------------------------------------------ export panel
    function exportCoord() {
        const t = selType();
        if (!t || !B.g) return null;
        const cur = E.currentValue(B.x, t, B.sel);
        return { type: t, atoms: B.sel.slice(), value: cur, step: Number(B.exp.step) || 0, n: Math.max(1, Math.floor(Number(B.exp.n) || 1)) };
    }

    function updateScanSection() {
        const box = $('#bxScan'); if (!box) return;
        const job = B.exp.job;
        if (job !== 'scan' && job !== 'freeze') { box.hidden = true; return; }
        box.hidden = false;
        const co = exportCoord();
        if (!co) { box.innerHTML = '<p class="bhint">Select a bond, angle or dihedral in the 3D view; it is used for the ' + (job === 'scan' ? 'scan' : 'constraint') + '.</p>'; return; }
        const names = co.atoms.map(atomName).join('–');
        const u = co.type === 'bond' ? 'Å' : '°';
        if (job === 'freeze') { box.innerHTML = `<div class="bval"><span class="bl">Held at</span><b>${esc(names)} = ${fmt(co.value, co.type === 'bond' ? 3 : 1)} ${u}</b></div>`; return; }
        const end = co.value + co.step * co.n;
        box.innerHTML = `<div class="bval"><span class="bl">Scan ${esc(names)}</span><b>${fmt(co.value, co.type === 'bond' ? 3 : 1)} → ${fmt(end, co.type === 'bond' ? 3 : 1)} ${u}</b></div>
<div class="bf2"><label class="bf">Step (${u})<input type="number" id="bxStep" step="${co.type === 'bond' ? 0.05 : 5}" value="${B.exp.step}"></label><label class="bf">Steps<input type="number" id="bxN" min="1" step="1" value="${B.exp.n}"></label></div>
<p class="bhint">The scan starts from the geometry shown now, so set the starting value under Edit geometry first.</p>`;
    }

    /** Molecules numbered as fragments (3D Builder, Molecules panel), when that is switched on. */
    const fragText = (text, prog) => (NS.builder3d && NS.builder3d.fragInput ? NS.builder3d.fragInput(text, prog) : text);
    function inputOptions() {
        const e = B.exp;
        return { program: e.program, job: e.job, functional: e.functional, basis: e.basis, dispersion: e.dispersion, solvent: e.solvent, solvModel: e.solvModel, charge: e.charge, mult: e.mult, nproc: e.nproc, memGB: e.memGB, name: e.name, reference: e.reference, brokenSym: e.brokenSym, ecp: e.ecp, nstates: e.nstates, ircPoints: e.ircPoints, nbo: e.nbo, extra: e.extra, title: (B.g ? C.formulaOf(B.g.atoms) : '') + ' | LogiDFT Builder', coord: exportCoord() };
    }

    function updateExport() {
        const out = $('#bxOut'); if (!out) return;
        const warn = $('#bxWarn');
        if (!B.g) { out.textContent = ''; warn.hidden = true; $('#bxFile').textContent = ''; updateClusterUI(); return; }
        const r = I.buildInput(inputOptions(), modelAtoms());
        r.text = fragText(r.text, B.exp.program);
        out.textContent = r.text;
        B.lastInput = r;
        $('#bxFile').textContent = r.filename;
        warn.hidden = !r.warnings.length;
        warn.innerHTML = r.warnings.map(w => '⚠ ' + esc(w)).join('<br>');
        // heavy-atom basis: only offered when the molecule has a transition metal or an element beyond Kr
        const heavy = [...new Set(B.g.atoms.map(a => a.el))].filter(el => I.isHeavy(C.Z(el)));
        $('#bxEcpRow').hidden = !heavy.length;
        $('#bxEcpEls').textContent = heavy.join(', ');
        const e = B.exp;
        $('#bxJobOpt').hidden = !(e.job === 'td' || e.job === 'irc');
        $('#bxNsRow').hidden = e.job !== 'td'; $('#bxIrcRow').hidden = e.job !== 'irc';
        updateClusterUI();   // shows the cluster output over the single input when Generate / Connect is on
    }

    // ------------------------------------------------------------------ cluster files (scheduler scripts + chained sequences)
    const CLUS_DEFAULT_SCHED = { gaussian: 'pbspro', orca: 'slurm' };
    const crestSolvOk = { water: 1, dmso: 1, mecn: 1, meoh: 1, dcm: 1, thf: 1, tol: 1, chcl3: 1, acetone: 1, dmf: 1 };
    function clusActive() { return B.clus.genScript || B.clus.seq; }
    function qmPick(e) { return { functional: e.functional, basis: e.basis, reference: e.reference, dispersion: e.dispersion, brokenSym: e.brokenSym, solvent: e.solvent, solvModel: e.solvModel, ecp: e.ecp, nbo: e.nbo, extra: e.extra, nstates: e.nstates, ircPoints: e.ircPoints }; }
    function newStep(job) {
        const e = B.exp;
        if (job === 'crest') return { job: 'crest', crestMethod: 'gfn2', ewin: 6, alpb: crestSolvOk[e.solvent] ? e.solvent : 'none', threads: Math.max(1, Math.floor(e.nproc) || 8) };
        const s = Object.assign({ job: job }, qmPick(e));
        if (job === 'sp') { s.functional = 'm062x'; s.basis = 'def2tzvp'; s.dispersion = 'none'; s.nbo = false; }
        return s;
    }
    function ensureSteps() { if (!B.steps.length) { B.steps = [Object.assign({ job: B.exp.job }, qmPick(B.exp))]; B.mainStep = 0; B.selStep = 0; } }
    function syncStepFromExp() { const s = B.steps[B.selStep]; if (!s || s.job === 'crest') return; Object.assign(s, { job: B.exp.job }, qmPick(B.exp)); }
    function selectStep(i) {
        const s = B.steps[i]; if (!s) return;
        if (s.job === 'crest') { const c = $('#bxCrest'); if (c) c.scrollIntoView({ block: 'nearest' }); return; }   // CREST is edited in its own box
        B.selStep = i;
        Object.assign(B.exp, { job: s.job, functional: s.functional, basis: s.basis, reference: s.reference, dispersion: s.dispersion, brokenSym: s.brokenSym, solvent: s.solvent, solvModel: s.solvModel, ecp: s.ecp, nbo: s.nbo, extra: s.extra, nstates: s.nstates, ircPoints: s.ircPoints });
        syncExportForm(); updateScanSection(); updateExport();
    }
    function addStep(job) {
        if (!job) return; ensureSteps();
        if (job === 'crest') {
            if (B.steps.some(s => s.job === 'crest')) { toast('Only one CREST step (step 1) is allowed.', 'error'); return; }
            B.steps.unshift(newStep('crest')); B.mainStep++; B.selStep++; updateExport();
        } else { B.steps.push(newStep(job)); selectStep(B.steps.length - 1); }
    }
    function delStep(i) {
        if (i === B.mainStep) return;
        B.steps.splice(i, 1);
        if (B.mainStep > i) B.mainStep--;
        if (B.selStep >= B.steps.length) B.selStep = B.steps.length - 1;
        if (B.steps[B.selStep] && B.steps[B.selStep].job === 'crest') B.selStep = B.mainStep;
        if (B.steps[B.selStep]) selectStep(B.selStep); else updateExport();
    }
    function renderSeqList() {
        const ol = $('#bxSeqList'); if (!ol) return;
        const SH = NS.cluster.SHORT, DE = NS.cluster.DESC, CM = NS.cluster.CREST_METHODS;
        ol.innerHTML = B.steps.map((s, i) => {
            const isMain = i === B.mainStep, isSel = i === B.selStep;
            const sub = s.job === 'crest' ? ((CM[s.crestMethod] || 'GFN2-xTB') + ' · ewin ' + (Number(s.ewin) > 0 ? Number(s.ewin) : 6) + ' kcal/mol') : (s.functional ? (s.functional + '/' + s.basis) : DE[s.job]);
            return `<li class="bseq-step${isSel ? ' is-sel' : ''}" data-step="${i}"><span class="bseq-n">${i + 1}</span><div class="bseq-main"><b>${esc(SH[s.job])}${isMain ? ' <span class="bseq-tag">main</span>' : ''}</b><small>${esc(sub)}</small></div>${isMain ? '' : `<button type="button" class="bt2 bseq-x" data-stepdel="${i}" title="Remove this step" aria-label="Remove">✕</button>`}</li>`;
        }).join('');
    }
    function clusterCfg() {
        const e = B.exp;
        let steps, mainIndex;
        if (B.clus.seq) { ensureSteps(); syncStepFromExp(); steps = B.steps; mainIndex = B.mainStep; }
        else { steps = [Object.assign({ job: e.job }, qmPick(e))]; mainIndex = 0; }
        return { program: e.program, scheduler: B.clus.scheduler, submission: B.clus.submission, queue: B.clus.queue, walltime: B.clus.walltime, account: B.clus.account, modules: B.clus.modules, separate: B.clus.separate, charge: e.charge, mult: e.mult, nproc: e.nproc, memGB: e.memGB, name: e.name, genScript: B.clus.genScript, sequence: B.clus.seq, coord: exportCoord(), steps: steps, mainIndex: mainIndex };
    }
    // when Connect is on, move the editor + resources below the sequence (SETTINGS / MOLECULE boxes), as a per-step editor
    function placeGroups() {
        const qm = $('#bxQmGroup'), res = $('#bxResGroup'); if (!qm || !res) return;
        if (B.clus.seq) {
            $('#bxSettingsBox').hidden = false; $('#bxMolResBox').hidden = false;
            const sh = $('#bxSettingsHost'), mh = $('#bxMolResHost');
            if (qm.parentElement !== sh) sh.appendChild(qm);
            if (res.parentElement !== mh) mh.appendChild(res);
            const s = B.steps[B.selStep];
            $('#bxSettingsHdr').innerHTML = s ? ('Settings · <b>step ' + (B.selStep + 1) + ' — ' + esc(NS.cluster.SHORT[s.job] || '') + '</b>') : 'Settings';
        } else {
            $('#bxSettingsBox').hidden = true; $('#bxMolResBox').hidden = true;
            if (qm.parentElement && qm.parentElement.id === 'bxSettingsHost') {
                const anchor = $('#bxGroupsAnchor');
                anchor.parentNode.insertBefore(qm, anchor);
                anchor.parentNode.insertBefore(res, anchor);
            }
        }
    }
    function updateClusterUI() {
        const clus = $('#bxClus'); if (!clus || !NS.cluster) return;
        if (B.exp.spOn) migrateSpOn();   // one-time: old single-point tick -> a Single Point step
        placeGroups();
        $('#bxSeqWrap').hidden = !B.clus.seq;
        $('#bxSchedWrap').hidden = !(B.clus.genScript || B.clus.seq);
        $('#bxGenScript').checked = B.clus.genScript; $('#bxSeq').checked = B.clus.seq;
        $('#bxSched').value = B.clus.scheduler; $('#bxQueue').value = B.clus.queue; $('#bxWall').value = B.clus.walltime; $('#bxAcct').value = B.clus.account; $('#bxMods').value = B.clus.modules; $('#bxSep').checked = B.clus.separate;
        $('#bxSubmit').value = B.clus.submission; $('#bxSubmitRow').hidden = !B.clus.seq;
        const wl = $('#bxWallLbl'); if (wl && wl.childNodes[0]) wl.childNodes[0].nodeValue = (B.clus.submission === 'single' && B.clus.seq) ? 'Walltime (Total)' : 'Walltime (Per Job)';
        const crestStep = B.clus.seq && B.steps[0] && B.steps[0].job === 'crest';
        $('#bxCrest').hidden = !crestStep;
        if (crestStep) { const s = B.steps[0]; $('#bxCrestM').value = s.crestMethod || 'gfn2'; $('#bxCrestEwin').value = s.ewin || 6; $('#bxCrestAlpb').value = s.alpb || 'none'; $('#bxCrestThreads').value = s.threads || B.exp.nproc; }
        if (B.clus.seq) renderSeqList();
        if (clusActive() && B.g) buildClusterNow();
        else { $('#bxFiles').hidden = true; $('#bxSepRow').hidden = true; $('#bxClusSum').hidden = true; $('#bxClusWarn').hidden = true; B.clusFiles = null; }
    }
    function buildClusterNow() {
        const cfg = clusterCfg();
        const r = NS.cluster.buildCluster(cfg, modelAtoms().map(a => ({ el: a.el, x: a.x, y: a.y, z: a.z })));
        B.clusFiles = r.files; B.clusMain = r.mainFile;
        const cw = $('#bxClusWarn'), msgs = r.errors.map(m => '⛔ ' + esc(m)).concat(r.warnings.map(m => '⚠ ' + esc(m)));
        cw.hidden = !msgs.length; cw.innerHTML = msgs.join('<br>');
        const sum = $('#bxClusSum'); sum.hidden = false;
        const chain = (cfg.submission === 'single' && cfg.sequence)
            ? ('one submission: <code>' + (cfg.scheduler === 'bash' ? 'bash run.job' : 'qsub run.job') + '</code>')
            : (cfg.scheduler === 'bash' ? 'run in order (set -e)' : 'chained with <code>afterok</code>');
        sum.innerHTML = r.errors.length ? 'Fix the problems above before the files can run.' : `Will write <b>${r.files.length} file${r.files.length > 1 ? 's' : ''}</b> — ${chain}.`;
        if (!B.clusSel || !r.files.some(f => f.name === B.clusSel)) B.clusSel = r.mainFile;
        const fb = $('#bxFiles');
        if (r.files.length > 1) { fb.hidden = false; fb.innerHTML = r.files.map(f => `<button type="button" class="bfile${f.name === B.clusSel ? ' on' : ''}" data-file="${esc(f.name)}">${esc(f.name)}</button>`).join(''); }
        else fb.hidden = true;
        const sel = r.files.find(f => f.name === B.clusSel) || r.files[0];
        $('#bxOut').textContent = sel ? sel.text : '';
        $('#bxFile').textContent = `${B.clusSel}  ·  ${r.files.length} file${r.files.length > 1 ? 's' : ''}`;
        $('#bxSepRow').hidden = r.files.length < 2;
    }
    function downloadBlob(blob, name) {
        const url = root.URL.createObjectURL(blob);
        const a = doc.createElement('a'); a.href = url; a.download = name; doc.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => root.URL.revokeObjectURL(url), 2000);
    }
    function saveCluster() {
        if (!B.clusFiles || !B.clusFiles.length) return;
        if (B.clusFiles.length === 1) { const f = B.clusFiles[0]; download(f.text, f.name, 'text/plain'); toast('Saved ' + f.name, 'success'); return; }
        if (B.clus.separate) { B.clusFiles.forEach(f => download(f.text, f.name, 'text/plain')); toast('Saved ' + B.clusFiles.length + ' files', 'success'); return; }
        const zip = NS.analysis.makeZip(B.clusFiles);
        const nm = (B.exp.name || 'molecule') + '_cluster.zip';
        downloadBlob(new root.Blob([zip], { type: 'application/zip' }), nm);
        toast('Saved ' + nm, 'success');
    }
    // migrate a saved/loaded setting with the old single-point tick into a Single Point step
    function migrateSpOn() {
        const e = B.exp;
        const sp = NS.cluster && NS.cluster.spStepFrom(e);
        if (!sp) return;
        ensureSteps();
        if (!B.steps.some(s => s.job === 'sp')) B.steps.push(sp);
        B.clus.seq = true; e.spOn = false;
    }

    function syncExportForm() {
        const e = B.exp;
        $$('#builderMain [data-prog]').forEach(b => b.classList.toggle('on', b.dataset.prog === e.program));
        $('#bxJob').value = e.job; $('#bxFn').value = e.functional; $('#bxBasis').value = e.basis; $('#bxSolv').value = e.solvent; $('#bxModel').value = e.solvModel;
        $('#bxCharge').value = e.charge; $('#bxMult').value = e.mult; $('#bxCores').value = e.nproc; $('#bxMem').value = e.memGB; $('#bxDisp').value = e.dispersion; $('#bxRef').value = e.reference; $('#bxBS').checked = e.brokenSym;
        $('#bxBSrow').hidden = !(e.reference === 'u' && e.mult === 1 && e.program === 'gaussian');
        $('#bxName').value = e.name;
        const bad = (d, k) => e.program === 'gaussian' ? !d[k].g : !d[k].o;
        Array.from($('#bxFn').options).forEach(o => { o.disabled = bad(I.FUNCTIONALS, o.value); });
        Array.from($('#bxBasis').options).forEach(o => { o.disabled = bad(I.BASES, o.value); });
        if (bad(I.FUNCTIONALS, e.functional)) { e.functional = 'b3lyp'; $('#bxFn').value = 'b3lyp'; }
        if (bad(I.BASES, e.basis)) { e.basis = 'def2svp'; $('#bxBasis').value = 'def2svp'; }
        $('#bxEcp').value = e.ecp; $('#bxNs').value = e.nstates; $('#bxIrc').value = e.ircPoints; $('#bxNbo').checked = e.nbo; $('#bxExtra').value = e.extra;
    }

    // ------------------------------------------------------------------ overall refresh
    function updateInfo() {
        const f = $('#bFormula'), i3 = $('#b3dInfo'), i2 = $('#b2dInfo');
        if (!B.g) { f.textContent = ''; i3.textContent = ''; i2.textContent = ''; return; }
        const formula = C.formulaOf(B.g.atoms);
        const mass = B.g.atoms.reduce((s, a) => s + (MASS[a.el] || 0), 0);
        f.textContent = `${formula} · ${mass.toFixed(2)} g/mol`;
        const nh = heavyCount(B.g);
        i3.textContent = `${B.g.atoms.length} atoms (${nh} heavy)` + (B.confs.length > 1 ? ` · conformer ${B.confIdx + 1}/${B.confs.length}` : '');
        const cl = E.worstClash(B.g, B.x);
        const tag = $('#bTag');
        let t = B.source === 'sketch' ? 'force-field start geometry' : 'imported geometry';
        if (B.dirty3d) t += ' · edited';
        if (cl < 0.6) t += ' · atoms overlap!';
        tag.textContent = t; tag.classList.toggle('bad', cl < 0.6);
        if (B.warnings && B.warnings.length && B.source === 'sketch') i3.textContent += ' · ' + B.warnings[0];
        i2.textContent = B.source === 'sketch' ? `${B.sk.mol.atoms.length} atoms` : '';
    }

    function updateAll() {
        syncExportForm(); updateInfo(); updateEditPanel(); updateExport(); updateStale();
        const n = $('#bNote2d');
        if (n) {
            const imp = B.source === 'import' && !B.sk.mol.atoms.length;
            n.hidden = !imp;
            if (imp) n.innerHTML = 'Imported 3D structure. The 2D sketch and the force-field clean-up need bond orders, so they are unavailable for this file. Draw something to start over, or open a .mol file to keep bond orders.';
        }
    }
    function updateStale() { const s = $('#bStale'); if (s) s.hidden = !B.stale; }

    // ------------------------------------------------------------------ file import
    function import3D(atoms, bonds, title, charge) {
        const at = atoms.map(a => ({ el: String(a.el).replace(/[^A-Za-z]/g, '').slice(0, 3) || 'X', x: a.x, y: a.y, z: a.z, charge: a.charge || 0 }));
        const bd = bonds || C.perceiveBonds3D(at);
        B.g = graphFrom3D(at, bd);
        B.x = new Float64Array(at.length * 3); at.forEach((a, i) => { B.x[3 * i] = a.x; B.x[3 * i + 1] = a.y; B.x[3 * i + 2] = a.z; });
        B.x0 = Float64Array.from(B.x); B.confs = [B.x0]; B.confIdx = 0; B.hist = []; B.sel = []; B.editBase = null;
        B.source = 'import'; B.dirty3d = false; B.stale = false; B.warnings = [];
        B.suppress = true; B.sk.setMol({ atoms: [], bonds: [] }); B.suppress = false;
        B.exp.charge = charge || 0; B.exp.chargeTouched = !!charge; B.exp.mult = autoMult(); B.exp.multTouched = false;
        if (title) B.exp.name = title.replace(/[^A-Za-z0-9_.-]+/g, '_').slice(0, 40) || 'molecule';
        show3DMsg(''); syncConfUI(); syncExportForm(); render3D(true); updateAll();
    }

    function loadText(name, text) {
        try {
            const r = F.parseAny(name, text);
            if (NS.builder3d) NS.builder3d.fileLoaded(name, text, r.kind);   // an opened input can be saved again with only its structure replaced
            const clean = (r.title || 'molecule').replace(/[^A-Za-z0-9_.-]+/g, '_').slice(0, 40) || 'molecule';
            const note = r.note ? ` (${r.note})` : '';
            if (r.type === 'smiles') {
                importSMILES(r.text);
                B.exp.name = clean;
                toast(`Read SMILES from ${name}`, 'success');
            } else if (r.type === '2d') {
                const m = r.mol;
                if (m.atoms.length > 600) throw new Error('Too many atoms (limit 600)');
                const mol = { atoms: m.atoms.map(a => ({ el: a.el, x: a.x, y: -a.y, charge: a.charge, radical: a.radical || 0 })), bonds: m.bonds };
                const hs = mol.atoms.filter(a => a.el === 'H').length;
                if (hs) toast('Explicit hydrogens in 2D molfiles are dropped; they are re-added from valence.', 'info');
                stripHydrogens(mol);
                normaliseBondLength(mol);
                B.exp.name = clean;
                B.sk.setMol(mol);
                if (!hs) toast(`Loaded 2D structure from ${name}${note}`, 'success');
            } else {
                import3D(r.atoms, r.bonds, r.title ? clean : null, r.charge);
                if (r.mult) { B.exp.mult = r.mult; B.exp.multTouched = true; }
                const st = applyFileSettings(r.kind, text);
                syncExportForm(); updateExport();
                toast(`Loaded ${r.atoms.length} atoms from ${name}${note}` + (st ? `. Input settings read from the file: ${st}` : ''), 'success');
            }
        } catch (err) { toast('Could not read ' + name + ': ' + err.message, 'error'); }
    }

    /** Input files and logs carry the method, basis, job, solvent, cores and memory: put them in the Input File panel. */
    function applyFileSettings(kind, text) {
        const program = kind === 'gin' || kind === 'glog' ? 'gaussian' : kind === 'oin' || kind === 'oout' ? 'orca' : null;
        if (!program || !I.readSettings) return '';
        let res;
        try { res = I.readSettings(text, program); } catch (e) { return ''; }
        const v = res.values;
        if (!v.program) return '';
        const e = B.exp;
        ['program', 'job', 'functional', 'basis', 'reference', 'solvent', 'solvModel', 'ecp', 'nstates', 'ircPoints', 'nbo', 'brokenSym'].forEach(k => { if (v[k] !== undefined) e[k] = v[k]; });
        if (v.dispersion !== undefined) { e.dispersion = v.dispersion; e.dispTouched = true; }
        if (v.nproc) e.nproc = Math.min(256, v.nproc);
        if (v.memGB) e.memGB = Math.min(2048, v.memGB);
        if (v.name) e.name = v.name;
        e.extra = v.extra || '';
        const parts = res.found.filter(Boolean);
        if (v.extra) parts.push(`extra keywords "${v.extra}"`);
        let msg = parts.join(', ');
        if (res.unknown.length) msg += ` (not in the Builder's lists, kept as before: ${res.unknown.join(', ')})`;
        return msg;
    }

    function stripHydrogens(mol) {
        // an H drawn with a wedge or hash carries the stereo of its centre: keep it, so the configuration is not lost
        const stereoH = new Set();
        mol.bonds.forEach(b => { if (b.stereo) [b.a, b.b].forEach(i => { if (mol.atoms[i].el === 'H') stereoH.add(i); }); });
        const keep = mol.atoms.map((a, i) => a.el !== 'H' || stereoH.has(i));
        const map = []; let k = 0;
        keep.forEach((v, i) => { map[i] = v ? k++ : -1; });
        mol.bonds = mol.bonds.filter(b => keep[b.a] && keep[b.b]).map(b => Object.assign({}, b, { a: map[b.a], b: map[b.b] }));
        mol.atoms = mol.atoms.filter((a, i) => keep[i]);
    }
    function normaliseBondLength(mol) {
        let s = 0, n = 0;
        mol.bonds.forEach(b => { s += Math.hypot(mol.atoms[b.a].x - mol.atoms[b.b].x, mol.atoms[b.a].y - mol.atoms[b.b].y); n++; });
        const f = n && s > 0 ? n / s : 1;
        mol.atoms.forEach(a => { a.x *= f; a.y *= f; });
    }

    // ------------------------------------------------------------------ clipboard (ChemDraw and other programs)
    // Browsers give a web page only the text (and pictures) on the clipboard, never ChemDraw's own CDX data, so a
    // structure is pasted from its text forms: ChemDraw > Edit > Copy As > MOL Text, SMILES or CDXML.

    /** Atom list + bonds (order 1, 2, 3 or 4 = aromatic; stereo 1 wedge, 6 hash) -> V2000 molfile text (y up). */
    function v2000(atoms, bonds, title) {
        const f = v => v.toFixed(4).padStart(10);
        const L = [title || '', '  LogiDFT          2D', ''];
        L.push(String(atoms.length).padStart(3) + String(bonds.length).padStart(3) + '  0  0  0  0  0  0  0  0999 V2000');
        atoms.forEach(a => L.push(f(a.x) + f(a.y) + f(0) + ' ' + a.el.padEnd(3) + ' 0  0  0  0  0  0  0  0  0  0  0  0'));
        bonds.forEach(b => L.push(String(b.a + 1).padStart(3) + String(b.b + 1).padStart(3) + String(b.order).padStart(3) + String(b.stereo || 0).padStart(3)));
        atoms.forEach((a, i) => { if (a.charge) L.push('M  CHG  1 ' + String(i + 1).padStart(3) + ' ' + String(a.charge).padStart(3)); });
        atoms.forEach((a, i) => { if (a.radical) L.push('M  RAD  1 ' + String(i + 1).padStart(3) + ' ' + String(a.radical >= 2 ? 3 : 2).padStart(3)); });
        L.push('M  END');
        return L.join('\n') + '\n';
    }

    /** What a copy in the drawing puts on the system clipboard: a V2000 molfile of the copied atoms (ChemDraw scale). */
    function clipToMolText(clip) {
        const k = 1.5;   // one drawing unit = one bond; written at a C-C bond length in A, y up
        return v2000(clip.atoms.map(a => ({ el: a.el, x: a.x * k, y: -a.y * k, charge: a.charge, radical: a.radical })),
            clip.bonds.map(b => ({ a: b.a, b: b.b, order: b.order >= 1 && b.order <= 3 ? b.order : 1, stereo: b.stereo === 1 ? 1 : b.stereo === -1 ? 6 : 0 })), 'LogiDFT');
    }

    /** V3000 molfile (CTAB block) -> V2000 text, so it is read like any other molfile. */
    function v3000ToV2000(text) {
        const raw = text.replace(/\r/g, '').split('\n');
        const L = [];
        raw.forEach(l => { const m = /^M  V30 (.*)$/.exec(l); if (!m) { L.push(null); return; } const prev = L.length ? L[L.length - 1] : null; if (prev && prev.cont) prev.t = prev.t.slice(0, -1) + m[1]; else L.push({ t: m[1] }); const cur = L[L.length - 1]; cur.cont = /-$/.test(cur.t); });
        const lines = L.filter(Boolean).map(o => o.t.trim());
        const atoms = [], bonds = [], ids = new Map();
        let blk = '';
        lines.forEach(l => {
            const be = /^(BEGIN|END)\s+(\w+)/.exec(l);
            if (be) { blk = be[1] === 'BEGIN' ? be[2] : ''; return; }
            const tok = l.match(/"[^"]*"|\S+/g) || [];
            const kv = k => { const t = tok.find(x => x.toUpperCase().startsWith(k + '=')); return t ? t.slice(k.length + 1) : null; };
            if (blk === 'ATOM' && tok.length >= 5) {
                const el = tok[1].replace(/"/g, '');
                ids.set(tok[0], atoms.length);
                const rad = parseInt(kv('RAD') || '0', 10);
                atoms.push({ el, x: parseFloat(tok[2]), y: parseFloat(tok[3]), charge: parseInt(kv('CHG') || '0', 10), radical: rad === 2 ? 1 : rad === 3 ? 2 : 0 });
            } else if (blk === 'BOND' && tok.length >= 4) {
                const cfg = parseInt(kv('CFG') || '0', 10), order = parseInt(tok[1], 10);
                bonds.push({ a: ids.get(tok[2]), b: ids.get(tok[3]), order: order >= 1 && order <= 4 ? order : 1, stereo: cfg === 1 ? 1 : cfg === 3 ? 6 : 0 });
            }
        });
        if (!atoms.length) throw new Error('No atoms in the V3000 molfile');
        if (bonds.some(b => b.a === undefined || b.b === undefined)) throw new Error('A bond in the V3000 molfile names an unknown atom');
        return v2000(atoms, bonds, 'V3000');
    }

    /** CDXML (ChemDraw XML) -> V2000 text. Nicknames such as Ph or OMe are expanded from the fragment ChemDraw stores in them. */
    function cdxmlToV2000(text) {
        if (!root.DOMParser) throw new Error('CDXML needs a browser');
        const xml = new root.DOMParser().parseFromString(text, 'application/xml');
        if (xml.getElementsByTagName('parsererror').length) throw new Error('The CDXML is not valid XML');
        const page = xml.getElementsByTagName('page')[0] || xml.documentElement;
        const tops = Array.from(page.getElementsByTagName('fragment')).filter(fr => !(fr.parentNode && fr.parentNode.nodeName === 'n'));
        if (!tops.length) throw new Error('No structure in the CDXML');
        const atoms = [], bonds = [], at = new Map();   // node id -> atom index
        let expanded = false;
        const SYM = C.ELEMENTS ? Object.keys(C.ELEMENTS) : [];
        const symOf = z => { const e = SYM.find(s => C.Z && C.Z(s) === z); return e || null; };
        function readFragment(fr) {
            const kids = Array.from(fr.childNodes).filter(n => n.nodeType === 1);
            kids.filter(n => n.nodeName === 'n').forEach(n => {
                const type = n.getAttribute('NodeType') || 'Element';
                const p = (n.getAttribute('p') || '0 0').split(/\s+/).map(Number);
                if (type === 'ExternalConnectionPoint') { at.set(n.getAttribute('id'), { ext: true }); return; }
                if (type === 'Fragment' || type === 'Nickname') {
                    const inner = Array.from(n.childNodes).find(c => c.nodeType === 1 && c.nodeName === 'fragment');
                    if (!inner) throw new Error('A label in the drawing has no structure behind it; expand it in ChemDraw first');
                    expanded = true;
                    const start = atoms.length;
                    const innerBonds = readFragment(inner);
                    // the outside bond reaches the atom bonded to the fragment's external connection point
                    let link = -1;
                    innerBonds.forEach(b => { const A = at.get(b.B), E = at.get(b.E); if (A && A.ext && E && E.i !== undefined) link = E.i; else if (E && E.ext && A && A.i !== undefined) link = A.i; });
                    if (link < 0 && atoms.length > start) link = start;
                    at.set(n.getAttribute('id'), { i: link });
                    return;
                }
                if (type !== 'Element') throw new Error('The drawing contains a generic group (' + type + '), which cannot be built');
                const z = parseInt(n.getAttribute('Element') || '6', 10), el = symOf(z);
                if (!el) throw new Error('Unsupported element number ' + z);
                const q = parseInt(n.getAttribute('Charge') || '0', 10);
                const rad = n.getAttribute('Radical') || '';
                at.set(n.getAttribute('id'), { i: atoms.length });
                atoms.push({ el, x: p[0] / 14.4 * 1.5, y: -p[1] / 14.4 * 1.5, charge: q, radical: /Doublet/i.test(rad) ? 1 : /Triplet|Singlet/i.test(rad) ? 2 : 0 });
            });
            const own = kids.filter(n => n.nodeName === 'b').map(b => ({ B: b.getAttribute('B'), E: b.getAttribute('E'), order: b.getAttribute('Order') || '1', disp: b.getAttribute('Display') || '' }));
            own.forEach(b => {
                const A = at.get(b.B), E = at.get(b.E);
                if (!A || !E || A.ext || E.ext || A.i < 0 || E.i < 0) return;
                const o = b.order === '1.5' ? 4 : parseInt(b.order, 10);
                let a = A.i, c = E.i, st = 0;
                if (/^Wedge(Begin|End)$/.test(b.disp)) st = 1; else if (/^WedgedHash(Begin|End)$/.test(b.disp)) st = 6;
                if (st && /End$/.test(b.disp)) { const t = a; a = c; c = t; }
                bonds.push({ a, b: c, order: o >= 1 && o <= 4 ? o : 1, stereo: st });
            });
            return own;
        }
        tops.forEach(readFragment);
        if (!atoms.length) throw new Error('No atoms in the CDXML');
        return { text: v2000(atoms, bonds, 'CDXML'), expanded };
    }

    /**
     * Text from the clipboard -> sketch molecule (model units, y down), or null when it is not a structure.
     * Throws (with a reason) when it is a structure that cannot be used.
     */
    function readPastedStructure(text) {
        const t = String(text || '').replace(/^\uFEFF/, '').trim();
        if (!t) return null;
        let molText = null, relayout = false, smiles = null;
        if (/^<\?xml|<CDXML/i.test(t)) { const r = cdxmlToV2000(t); molText = r.text; relayout = r.expanded; }
        else if (/V3000/.test(t) && !/V2000/.test(t)) molText = v3000ToV2000(t);
        else if (/V2000/.test(t)) molText = t.split(/\n\$\$\$\$/)[0];
        else if (/^InChI=/.test(t)) throw new Error('InChI cannot be pasted; in ChemDraw use Edit > Copy As > MOL Text or SMILES');
        else {
            const tok = t.split(/\s+/)[0];
            if (t.split('\n').length > 2 || !/^[A-Za-z0-9@+\-\[\]()=#$:\/\\.%*]+$/.test(tok) || !/[BCNOPSFIcnops]/.test(tok)) return null;
            smiles = tok;
        }
        let mol;
        if (smiles) {
            try { mol = C.parseSMILES(smiles); } catch (e) { return null; }   // ordinary text that is not SMILES
            if (!mol.atoms.length) return null;
            if (mol.atoms.length > 150) throw new Error('Limit is 150 heavy atoms');
            NS.layout2D(mol);
            C.applyEZ(mol);   // E/Z from / and \ in the SMILES
            return mol;
        }
        const m = C.parseMol(molText);
        if (m.atoms.length > 600) throw new Error('Too many atoms (limit 600)');
        mol = { atoms: m.atoms.map(a => ({ el: a.el, x: a.x, y: -a.y, charge: a.charge || 0, radical: a.radical || 0 })), bonds: m.bonds };
        stripHydrogens(mol);
        if (!mol.atoms.length) return null;
        normaliseBondLength(mol);
        if (relayout) NS.layout2D(mol, { keep: true });
        return mol;
    }

    function pasteResult(r) {
        if (r.mol) { toast(`Pasted ${r.mol.atoms.length} atom${r.mol.atoms.length === 1 ? '' : 's'}`, 'success'); return; }
        if (r.error) { toast('Could not paste: ' + r.error.message, 'error'); return; }
        toast(r.image || r.empty
            ? 'The clipboard holds only a picture of the structure (a plain ChemDraw copy). In ChemDraw use Edit ▸ Copy As ▸ MOL Text (or SMILES), then paste here.'
            : 'The clipboard text is not a structure. Copy from ChemDraw with Edit ▸ Copy As ▸ MOL Text, SMILES or CDXML.', 'info');
    }

    function importSMILES(text) {
        const mol = C.parseSMILES(text);
        if (mol.atoms.length > 150) throw new Error('Limit is 150 heavy atoms');
        NS.layout2D(mol);
        C.applyEZ(mol);   // E/Z from / and \ in the SMILES
        B.sk.setMol(mol);
    }

    // ------------------------------------------------------------------ actions
    const ACT = {
        undo: () => { B.sk.undo(); }, redo: () => { B.sk.redo(); },
        clear: () => { B.sk.clear(); },
        'fit2d': () => { B.sk.fit(); B.sk.draw(); },
        cleanup2d: () => { if (!B.sk.mol.atoms.length) return; const m = JSON.parse(JSON.stringify(B.sk.mol)); NS.layout2D(m, { keep: true }); B.sk.setMol(m, { keepHistory: true }); },
        smiles: () => { const d = $('#bSmilesDlg'); $('#bSmilesErr').hidden = true; if (d.showModal) d.showModal(); setTimeout(() => $('#bSmilesIn').focus(), 30); },
        'smiles-cancel': () => { const d = $('#bSmilesDlg'); if (d.close) d.close(); },
        open: () => { const f = $('#bFile'); f.value = ''; f.click(); },
        'tog-l': () => togglePane('l'),
        'tog-r': () => togglePane('r'),
        regen: () => { B.stale = false; B.dirty3d = false; regen3D(1); },
        clean3d: () => {
            if (!B.g) return;
            if (B.source !== 'sketch') { toast('Clean-up needs bond orders: draw the molecule or open a .mol file.', 'error'); return; }
            if (B.mmffBusy) return;
            const g = B.g, ref = B.x, MF = NS.mmff;
            // the built-in force field: metals, boron, radicals, or when MMFF94s cannot be loaded
            const builtIn = why => {
                toast('Optimising the geometry…');
                setTimeout(() => {
                    if (B.g !== g || B.x !== ref) return;
                    const r = E.optimizeConformer(B.g, B.x, { seed: B.seed || 1 });
                    B.hist.push(Float64Array.from(B.x));
                    B.x = r.x; markDirty(); render3D(false); updateAll();
                    const d = r.E0 - r.E;
                    toast((d > 0.05 ? `Geometry optimised: a conformer ${d.toFixed(1)} kcal/mol lower was found (built-in force-field estimate)` : 'Geometry optimised with the built-in force field') + (why ? `. ${why}` : ''));
                }, 30);
            };
            const c = MF ? MF.check(g) : { ok: false, why: '' };
            if (!c.ok) { builtIn(c.why && c.why !== 'no atoms' ? `MMFF94s has no parameters for ${c.why}` : ''); return; }
            B.mmffBusy = true;
            toast(MF.isWarm() ? 'Optimising with MMFF94s…' : 'Loading MMFF94s (first time only), then optimising…');
            MF.run('search', g, ref, { seed: B.seed || 1, onProgress: (n, t) => { if (B.mmffBusy && t) toast(`Optimising with MMFF94s: ${n} of ${t} conformers tried…`); } }).then(r => {
                B.mmffBusy = false;
                if (B.g !== g || B.x !== ref) { toast('The structure changed while optimising: result discarded. Click Clean Up again.', 'error'); return; }
                B.hist.push(Float64Array.from(B.x));
                B.x = r.x; markDirty(); render3D(false); updateAll();
                const d = r.Efirst - r.E;
                toast(`Optimised with MMFF94s: E = ${r.E.toFixed(1)} kcal/mol` + (d > 0.05 ? `, a conformer ${d.toFixed(1)} kcal/mol lower than the nearest minimum was found` : '') + ' (force-field estimate)', 'success');
            }).catch(err => { B.mmffBusy = false; if (B.g === g && B.x === ref) builtIn(/fetch|import|load|not found|worker/i.test(err.message) ? 'MMFF94s could not be loaded (offline?)' : `MMFF94s could not be used (${err.message})`); });
        },
        reset3d: () => { if (!B.g) return; B.x = Float64Array.from(B.x0); B.hist = []; B.editBase = null; B.dirty3d = false; render3D(false); updateAll(); },
        undo3d: () => {
            if (!B.hist.length) return;
            const h = B.hist.pop();
            if (h && !(h instanceof Float64Array) && NS.builder3d) NS.builder3d.restore(h);   // a structural 3D edit (builder3d.js)
            else B.x = h;
            B.editBase = null; render3D(false); updateAll();
        },
        'sel-clear': () => { B.sel = []; B.editBase = null; B.relax = false; render3D(false); updateEditPanel(); },
        swap: () => { B.side = B.side === 'end' ? 'start' : 'end'; B.editBase = null; render3D(false); updateEditPanel(); },
        frame: () => { if (B.viewer) { B.viewer.zoomTo(); B.viewer.render(); } },
        png: () => { if (!B.viewer) return; if (B.view.style === 'pub' && savePubPNG()) return; B.viewer.render();
            // the canvas is transparent: fill with the panel colour shown behind it, as the Analyse viewer does
            const img = new Image();
            img.onload = () => {
                const c = doc.createElement('canvas'); c.width = img.width; c.height = img.height;
                const x = c.getContext('2d'); x.fillStyle = getComputedStyle($('.b3wrap')).backgroundColor || '#f4f6f9'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0);
                c.toBlob(bl => { if (!bl) return; const a = doc.createElement('a'); a.href = URL.createObjectURL(bl); a.download = (B.exp.name || 'structure') + '.png'; doc.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');
            };
            img.src = B.viewer.pngURI(); },
        ptable: () => openPeriodic(),
        'pt-close': () => { const d = $('#bPtDlg'); if (d.close) d.close(); },
        save: () => { if (clusActive() && B.g && B.clusFiles && B.clusFiles.length) return saveCluster(); openSave(); },
        'save-cancel': () => { const d = $('#bSaveDlg'); if (d.close) d.close(); },
        'save-copy': () => { try { const f = makeFile(); copy(f.text, 'Copied ' + f.filename); } catch (err) { showSaveErr(err.message); } },
        'sel-dup': () => B.sk.duplicateSel(), 'sel-fliph': () => B.sk.flipSel('h'), 'sel-flipv': () => B.sk.flipSel('v'),
        'sel-rotl': () => B.sk.rotateSel(-15), 'sel-rotr': () => B.sk.rotateSel(15), 'sel-del': () => B.sk.deleteSel(), 'sel-none': () => B.sk.clearSel(),
        'copy-input': () => { if (!B.g) return toast('Draw a molecule first.', 'error'); updateExport(); if (clusActive() && B.clusFiles && B.clusFiles.length) { const f = B.clusFiles.find(ff => ff.name === B.clusSel) || B.clusFiles[0]; copy(f.text, 'Copied ' + f.name); } else copy(B.lastInput.text, 'Copied the input file'); },
        step: el => { const inp = $('#bVal'); if (!inp) return; const d = parseFloat(el.dataset.d); const v = parseFloat(inp.value) + d; inp.value = v.toFixed(selType() === 'bond' ? 3 : 1); applyValue(v, true); }
    };

    // ------------------------------------------------------------------ periodic table
    const PT_ROWS = [
        ['H', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 'He'],
        ['Li', 'Be', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 'B', 'C', 'N', 'O', 'F', 'Ne'],
        ['Na', 'Mg', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 'Al', 'Si', 'P', 'S', 'Cl', 'Ar'],
        ['K', 'Ca', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr'],
        ['Rb', 'Sr', 'Y', 'Zr', 'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn', 'Sb', 'Te', 'I', 'Xe'],
        ['Cs', 'Ba', '*', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg', 'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn']
    ];
    const PT_CLASS = (() => {
        const m = {};
        ['H', 'C', 'N', 'O', 'P', 'S', 'Se'].forEach(e => m[e] = 'nm');
        ['F', 'Cl', 'Br', 'I', 'At'].forEach(e => m[e] = 'hal');
        ['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn'].forEach(e => m[e] = 'ng');
        ['Li', 'Na', 'K', 'Rb', 'Cs'].forEach(e => m[e] = 'alk');
        ['Be', 'Mg', 'Ca', 'Sr', 'Ba'].forEach(e => m[e] = 'ae');
        ['B', 'Si', 'Ge', 'As', 'Sb', 'Te'].forEach(e => m[e] = 'mtl');
        ['Al', 'Ga', 'In', 'Sn', 'Tl', 'Pb', 'Bi', 'Po'].forEach(e => m[e] = 'pt');
        return m;
    })();
    function openPeriodic() {
        const grid = $('#bPtGrid');
        if (!grid.childElementCount) {
            grid.innerHTML = PT_ROWS.map(row => row.map(e => {
                if (!e) return '<span class="bpte gap"></span>';
                if (e === '*') return '<span class="bpte gap" title="Lanthanides are not supported">57-71</span>';
                const ok = C.known(e), z = C.Z(e);
                return `<button type="button" class="bpte ${PT_CLASS[e] || 'tm'}${ok ? '' : ' off'}" data-pt="${e}"${ok ? '' : ' disabled'} title="${ok ? e + ' (Z = ' + z + ')' : e + ': not supported by the built-in geometry engine'}"><small>${z || ''}</small><b>${e}</b></button>`;
            }).join('')).join('');
            grid.addEventListener('click', ev => {
                const b = ev.target.closest('[data-pt]'); if (!b) return;
                const el = b.dataset.pt;
                $$('#builderMain .bpal .bt2').forEach(x => x.classList.remove('on'));
                const btn = $('#bPtBtn'); btn.classList.add('on'); btn.title = 'Periodic table (current element: ' + el + ')';
                B.sk.setTool('atom', { element: el });
                $('#bPtDlg').close();
            });
        }
        $$('#bPtGrid .bpte').forEach(b => b.classList.toggle('cur', b.dataset.pt === B.sk.element && B.sk.tool === 'atom'));
        const d = $('#bPtDlg'); if (d.showModal) d.showModal();
    }

    // ------------------------------------------------------------------ saving (any format)
    const SAVE_FORMATS = [
        ['Input files', [['gjf', 'Gaussian input (.gjf)', 'gjf', 'gaussian'], ['com', 'Gaussian input (.com)', 'com', 'gaussian'], ['inp', 'ORCA input (.inp)', 'inp', 'orca']]],
        ['Structure files', [['xyz', 'XYZ coordinates (.xyz)', 'xyz', 'xyz'], ['mol', 'MDL molfile (.mol)', 'mol', 'mol'], ['sdf', 'SDF (.sdf)', 'sdf', 'sdf'], ['pdb', 'Protein Data Bank (.pdb)', 'pdb', 'pdb'], ['mol2', 'Tripos Mol2 (.mol2)', 'mol2', 'mol2'], ['smi', 'SMILES (.smi), from the 2D sketch', 'smi', 'smi']]],
        ['Other', [['custom', 'Other extension…', '', 'custom']]]
    ];
    const SAVE_FLAT = SAVE_FORMATS.reduce((a, g) => a.concat(g[1]), []);

    function makeFile() {
        if (!B.g) throw new Error('Draw or open a molecule first.');
        const key = $('#bSaveFmt').value;
        const base0 = ($('#bSaveName').value || B.exp.name || 'molecule').replace(/[\\/:*?"<>|\s]+/g, '_').replace(/\.+$/, '') || 'molecule';
        if (key === 'orig' && NS.builder3d) return NS.builder3d.origFile(base0);
        const fm = SAVE_FLAT.find(f => f[0] === key) || SAVE_FLAT[0];
        let kind = fm[3], ext = fm[2];
        if (key === 'custom') { kind = $('#bSaveKind').value; ext = ($('#bSaveExt').value || 'txt').replace(/^\.+/, '').replace(/[^A-Za-z0-9_-]/g, '') || 'txt'; }
        const base = ($('#bSaveName').value || B.exp.name || 'molecule').replace(/[\\/:*?"<>|\s]+/g, '_').replace(/\.+$/, '') || 'molecule';
        const atoms = modelAtoms(), bonds = B.g.bonds.map(b => ({ a: b.a, b: b.b, order: b.order })), title = base;
        let text, warnings = [], mime = 'text/plain';
        if (kind === 'gaussian' || kind === 'orca') {
            const r = I.buildInput(Object.assign(inputOptions(), { program: kind, name: base, ext }), atoms);
            text = fragText(r.text, kind); warnings = r.warnings;
        } else if (kind === 'xyz') text = C.toXYZ(atoms, `${C.formulaOf(B.g.atoms)} | LogiDFT Builder`);
        else if (kind === 'mol') text = C.toMol(atoms, bonds, title);
        else if (kind === 'sdf') text = F.toSDF(atoms, bonds, title);
        else if (kind === 'pdb') text = F.toPDB(atoms, bonds, title);
        else if (kind === 'mol2') text = F.toMol2(atoms, bonds, title);
        else if (kind === 'smi') {
            if (!B.sk.mol.atoms.length) throw new Error('SMILES is written from the 2D sketch. Draw the molecule (or import a SMILES / .mol file) first; imported 3D coordinates have no bond orders.');
            text = F.toSMILES(B.sk.mol) + ' ' + base + '\n';
        } else throw new Error('Unknown format');
        if ((kind === 'mol' || kind === 'sdf' || kind === 'mol2' || kind === 'pdb') && B.source === 'import' && !B.g.ordersOK) warnings.push('Bonds were perceived from the geometry and are all written as single bonds.');
        return { text, filename: base + '.' + ext, warnings, mime };
    }

    function showSaveErr(m) { const e = $('#bSaveErr'); e.textContent = m || ''; e.hidden = !m; }
    function refreshSave() {
        const key = $('#bSaveFmt').value;
        $('#bSaveCustom').hidden = key !== 'custom';
        const fm = SAVE_FLAT.find(f => f[0] === key);
        const prev = $('#bSavePrev'), warn = $('#bSaveWarn'), go = $('#bSaveGo');
        let f = null;
        try { f = makeFile(); showSaveErr(''); } catch (err) { showSaveErr(err.message); }
        $('#bSaveSuffix').textContent = f ? f.filename.slice(f.filename.lastIndexOf('.')) : (fm && fm[2] ? '.' + fm[2] : '');
        prev.textContent = f ? f.text.split('\n').slice(0, 60).join('\n') + (f.text.split('\n').length > 60 ? '\n…' : '') : '';
        warn.hidden = !(f && f.warnings.length); warn.innerHTML = f ? f.warnings.map(w => '⚠ ' + esc(w)).join('<br>') : '';
        go.disabled = !f;
    }
    function openSave(preKey) {
        if (!B.g) { toast('Draw or open a molecule first.', 'error'); return; }
        const sel = $('#bSaveFmt');
        if (!sel.options.length) sel.innerHTML = SAVE_FORMATS.map(g => `<optgroup label="${g[0]}">${g[1].map(f => `<option value="${f[0]}">${esc(f[1])}</option>`).join('')}</optgroup>`).join('');
        if (NS.builder3d) NS.builder3d.saveOptions(sel);   // "opened input with this structure", when an input file was opened
        sel.value = preKey || B.saveFmt || (B.exp.program === 'orca' ? 'inp' : 'gjf');
        if (!sel.value) sel.value = B.exp.program === 'orca' ? 'inp' : 'gjf';
        $('#bSaveName').value = B.exp.name || 'molecule';
        refreshSave();
        const d = $('#bSaveDlg'); if (d.showModal) d.showModal();
    }

    // ------------------------------------------------------------------ wiring
    function bind() {
        const main = $('#builderMain');
        const onClick = e => {
            const t = e.target.closest('[data-tool]');
            if (t) { selectTool(t); return; }
            const p = e.target.closest('[data-prog]');
            if (p) { B.exp.program = p.dataset.prog; if (!B.clus.schedTouched) B.clus.scheduler = CLUS_DEFAULT_SCHED[p.dataset.prog] || B.clus.scheduler; syncExportForm(); updateExport(); return; }
            const fd = e.target.closest('[data-file]');
            if (fd) { B.clusSel = fd.dataset.file; buildClusterNow(); return; }
            const sd = e.target.closest('[data-stepdel]');
            if (sd) { delStep(+sd.dataset.stepdel); return; }
            const st = e.target.closest('[data-step]');
            if (st) { selectStep(+st.dataset.step); return; }
            const a = e.target.closest('[data-b]');
            if (a && ACT[a.dataset.b]) { ACT[a.dataset.b](a); }
        };
        main.addEventListener('click', onClick);
        const hdr = $('#bHdr'); if (hdr) hdr.addEventListener('click', onClick);
        $('#bSaveFmt').addEventListener('change', () => { B.saveFmt = $('#bSaveFmt').value; refreshSave(); });
        ['#bSaveName', '#bSaveExt', '#bSaveKind'].forEach(id => $(id).addEventListener('input', refreshSave));
        $('#bSaveKind').addEventListener('change', refreshSave);
        $('#bSaveForm').addEventListener('submit', e => {
            e.preventDefault();
            try { const f = makeFile(); download(f.text, f.filename, f.mime); B.exp.name = f.filename.replace(/\.[^.]+$/, ''); $('#bSaveDlg').close(); toast('Saved ' + f.filename, 'success'); updateAll(); }
            catch (err) { showSaveErr(err.message); }
        });
        $('#bRing').addEventListener('change', () => { selectTool($('#bRingBtn')); });
        $('#bGroup').addEventListener('change', () => { selectTool($('#bGroupBtn')); });
        const edit = $('#bEdit');
        edit.addEventListener('input', e => {
            if (e.target.id === 'bRange') { const v = parseFloat(e.target.value); const n = $('#bVal'); if (n) n.value = v.toFixed(selType() === 'bond' ? 3 : 1); applyValue(v, false); }
            else if (e.target.id === 'bVal') { const v = parseFloat(e.target.value); if (Number.isFinite(v)) applyValue(v, false); }
        });
        edit.addEventListener('change', e => {
            if (e.target.id === 'bRange' || e.target.id === 'bVal') { const v = parseFloat(e.target.value); if (Number.isFinite(v)) { applyValue(v, true); updateEditPanel(); } }
        });
        edit.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'bVal') { const v = parseFloat(e.target.value); if (Number.isFinite(v)) { applyValue(v, true); updateEditPanel(); } } });
        // export form
        const num = (id, key, int) => $(id).addEventListener('input', e => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) { B.exp[key] = int ? Math.round(v) : v; if (key === 'charge') { B.exp.chargeTouched = true; if (!B.exp.multTouched) { B.exp.mult = autoMult(); $('#bxMult').value = B.exp.mult; } } if (key === 'mult') B.exp.multTouched = true; $('#bxBSrow').hidden = !(B.exp.reference === 'u' && B.exp.mult === 1 && B.exp.program === 'gaussian'); updateExport(); } });
        num('#bxCharge', 'charge', true); num('#bxMult', 'mult', true); num('#bxCores', 'nproc', true); num('#bxMem', 'memGB', true);
        const sel = (id, key) => $(id).addEventListener('change', e => { B.exp[key] = e.target.value; if (key === 'job') { updateScanSection(); } updateExport(); });
        sel('#bxJob', 'job'); sel('#bxBasis', 'basis'); sel('#bxSolv', 'solvent'); sel('#bxModel', 'solvModel');
        $('#bxFn').addEventListener('change', e => {
            B.exp.functional = e.target.value;
            if (!B.exp.dispTouched) { const f = I.FUNCTIONALS[e.target.value]; B.exp.dispersion = f && f.group === 'Minnesota' ? 'd3' : 'd3bj'; }   // Minnesota functionals have zero-damping D3 parameters only
            syncExportForm(); updateExport();
        });
        $('#bxRef').addEventListener('change', e => { B.exp.reference = e.target.value; syncExportForm(); updateExport(); });
        $('#bxDisp').addEventListener('change', e => { B.exp.dispersion = e.target.value; B.exp.dispTouched = true; updateExport(); });
        $('#bxBS').addEventListener('change', e => { B.exp.brokenSym = e.target.checked; updateExport(); });
        $('#bxName').addEventListener('input', e => { B.exp.name = e.target.value || 'molecule'; updateExport(); });
        sel('#bxEcp', 'ecp');
        num('#bxNs', 'nstates', true); num('#bxIrc', 'ircPoints', true);
        $('#bxExtra').addEventListener('input', e => { B.exp.extra = e.target.value; updateExport(); });
        $('#bxNbo').addEventListener('change', e => { B.exp.nbo = e.target.checked; updateExport(); });
        // cluster files
        $('#bxGenScript').addEventListener('change', e => { B.clus.genScript = e.target.checked; updateExport(); });
        $('#bxSeq').addEventListener('change', e => { B.clus.seq = e.target.checked; if (e.target.checked) { ensureSteps(); if (B.steps[B.selStep] && B.steps[B.selStep].job === 'crest') B.selStep = B.mainStep; selectStep(B.selStep); } else updateExport(); });
        $('#bxAddJob').addEventListener('change', e => { const v = e.target.value; e.target.value = ''; addStep(v); });
        $('#bxSched').addEventListener('change', e => { B.clus.scheduler = e.target.value; B.clus.schedTouched = true; updateExport(); });
        $('#bxSubmit').addEventListener('change', e => { B.clus.submission = e.target.value; updateExport(); });
        const cinp = (id, key) => $(id).addEventListener('input', e => { B.clus[key] = e.target.value; updateExport(); });
        cinp('#bxQueue', 'queue'); cinp('#bxWall', 'walltime'); cinp('#bxAcct', 'account'); cinp('#bxMods', 'modules');
        $('#bxSep').addEventListener('change', e => { B.clus.separate = e.target.checked; });
        const crestStep = () => (B.steps[0] && B.steps[0].job === 'crest' ? B.steps[0] : null);
        $('#bxCrestM').addEventListener('change', e => { const s = crestStep(); if (s) { s.crestMethod = e.target.value; updateExport(); } });
        $('#bxCrestEwin').addEventListener('input', e => { const s = crestStep(); if (s) { s.ewin = parseFloat(e.target.value) || 6; updateExport(); } });
        $('#bxCrestAlpb').addEventListener('change', e => { const s = crestStep(); if (s) { s.alpb = e.target.value; updateExport(); } });
        $('#bxCrestThreads').addEventListener('input', e => { const s = crestStep(); if (s) { s.threads = Math.max(1, Math.floor(parseFloat(e.target.value) || 8)); updateExport(); } });
        $('#bxScan').addEventListener('input', e => {
            if (e.target.id === 'bxStep') { B.exp.step = parseFloat(e.target.value) || 0; }
            else if (e.target.id === 'bxN') { B.exp.n = Math.max(1, Math.floor(parseFloat(e.target.value) || 1)); }
            else return;
            updateExport();
            const b = $('#bxScan .bval b'); const co = exportCoord();
            if (b && co) { const u = co.type === 'bond' ? 'Å' : '°'; const d = co.type === 'bond' ? 3 : 1; b.textContent = `${fmt(co.value, d)} → ${fmt(co.value + co.step * co.n, d)} ${u}`; }
        });
        // 3D toolbar
        $('#bStyle').addEventListener('change', e => { B.view.style = e.target.value; try { localStorage.setItem('logidft.builder.style', B.view.style); } catch (x) { /* storage may be unavailable */ } render3D(false); syncPub(); });
        try { if (localStorage.getItem('logidft.builder.bg') === 'dark') { B.view.bg = 'dark'; $('#bBg').value = 'dark'; $('.b3wrap').classList.remove('bglight'); } } catch (x) { /* ignore */ }
        $('#bStyle').value = B.view.style;   // Publication unless another style was chosen before (below)
        try { const st = localStorage.getItem('logidft.builder.style'); if (st && $('#bStyle').querySelector(`option[value="${st}"]`)) { B.view.style = st; $('#bStyle').value = st; } } catch (x) { /* ignore */ }
        $('#bLabels').addEventListener('change', e => { B.view.labels = e.target.value; render3D(false); });
        $('#bHideH').addEventListener('click', e => { B.view.hideH = !B.view.hideH; e.currentTarget.setAttribute('aria-pressed', String(B.view.hideH)); render3D(false); });
        $('#bBg').addEventListener('change', e => { B.view.bg = e.target.value; try { localStorage.setItem('logidft.builder.bg', B.view.bg); } catch (x) { /* storage may be unavailable */ } $('.b3wrap').classList.toggle('bglight', B.view.bg === 'light'); if (B.viewer) { const bg = viewerBg(); B.viewer.setBackgroundColor(bg.color, bg.alpha); } render3D(false); });
        $('#bConfN').addEventListener('change', e => {
            const n = parseInt(e.target.value, 10);
            if (B.source !== 'sketch' || !B.sk.mol.atoms.length) { e.target.value = '1'; if (n > 1) toast('Conformers are generated from a drawn structure.', 'error'); return; }
            if (B.dirty3d && !root.confirm('Generating conformers rebuilds the 3D structure from the sketch and discards geometry edits. Continue?')) { e.target.value = '1'; return; }
            regen3D(n);
        });
        $('#bConfSel').addEventListener('change', e => {
            B.confIdx = parseInt(e.target.value, 10) || 0; B.x = Float64Array.from(B.confs[B.confIdx]); B.x0 = Float64Array.from(B.x); B.hist = []; B.editBase = null;
            render3D(false); updateAll();
        });
        // dialogs and files
        $('#bSmilesForm').addEventListener('submit', e => {
            e.preventDefault();
            const v = $('#bSmilesIn').value.trim();
            if (!v) {   // no SMILES: a name or CAS number typed in the PubChem box is looked up instead
                const nm = $('#b3Name'), go = $('#bSmilesForm [data-x=pc-go]');
                if (nm && nm.value.trim() && go) { $('#bSmilesErr').hidden = true; go.click(); return; }
                const m = $('#bSmilesErr'); m.textContent = 'Type a SMILES string, or a name or CAS number.'; m.hidden = false; $('#bSmilesIn').focus(); return;
            }
            try { importSMILES(v); $('#bSmilesDlg').close(); $('#bSmilesIn').value = ''; }
            catch (err) { const m = $('#bSmilesErr'); m.textContent = err.message; m.hidden = false; }
        });
        $('#bFile').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const r = new root.FileReader(); r.onload = () => loadText(f.name, String(r.result)); r.readAsText(f); e.target.value = ''; });
        doc.addEventListener('dragover', e => { if (inBuilder() && e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault(); });
        doc.addEventListener('drop', e => {
            if (!inBuilder() || !e.dataTransfer || !e.dataTransfer.files.length) return;
            e.preventDefault();
            const f = e.dataTransfer.files[0]; const r = new root.FileReader(); r.onload = () => loadText(f.name, String(r.result)); r.readAsText(f);
        });
        // theme
        const applyTheme = () => { const light = doc.documentElement.getAttribute('data-theme') === 'light'; B.sk.setTheme(light ? 'light' : 'dark'); };
        try { new root.MutationObserver(applyTheme).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) { /* ignore */ }
        applyTheme();
    }

    function selectTool(btn) {
        $$('#builderMain .bpal .bt2').forEach(b => b.classList.remove('on'));
        if (btn.id !== 'bPtBtn') { const l = $('#bPtBtn'); if (l) l.title = 'Periodic table: pick any element'; }
        btn.classList.add('on');
        const tool = btn.dataset.tool;
        if (tool === 'atom') B.sk.setTool('atom', { element: btn.dataset.el });
        else if (tool === 'ring') { const r = RINGS[parseInt($('#bRing').value, 10)]; B.sk.setTool('ring', { ringN: r[0], arom: !!r[2] }); }
        else if (tool === 'group') {
            const v = $('#bGroup').value, mine = NS.builder3d && /^u:/.test(v) ? NS.builder3d.userSmiles(v) : null;   // My fragments
            B.sk.setTool('group', { group: mine || GROUPS[parseInt(v, 10)][1] });
        }
        else B.sk.setTool(tool);
    }

    const inBuilder = () => $('#app') && $('#app').dataset.mode === 'builder';

    function onSketchChange(mol) {
        if (B.suppress) return;
        if (!mol.atoms.length) { B.source = 'sketch'; clear3D(); updateAll(); return; }
        if (B.dirty3d && B.g && B.source === 'sketch') { B.stale = true; updateAll(); return; }
        clearTimeout(B.regenTimer);
        B.regenTimer = setTimeout(() => { $('#bConfN').value = '1'; regen3D(1); }, 160);
    }

    function init() {
        if (B.inited) return;
        B.inited = true;
        const main = $('#builderMain');
        main.innerHTML = markup();
        restorePanes();
        B.sk = new NS.Sketcher($('#bCanvas'), { onChange: onSketchChange, readPaste: readPastedStructure, writeClip: clipToMolText, onPasted: pasteResult, onSelect: n => { const bar = $('#bSelBar'); if (bar) { bar.hidden = !n; $('#bSelN').textContent = n + (n === 1 ? ' atom' : ' atoms') + ' selected'; } } });
        bind();
        // Ctrl+V anywhere in the Builder (not in a text box) pastes into the drawing
        doc.addEventListener('paste', e => {
            const t = e.target;
            if (!inBuilder() || e.defaultPrevented || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
            if (t && t.closest && t.closest('dialog[open]')) return;
            // coordinate lines (element x y z, or a Gaussian / ORCA geometry block) become 3D atoms
            if (NS.builder3d && e.clipboardData && NS.builder3d.pasteCoords(e.clipboardData.getData('text/plain') || '')) { e.preventDefault(); return; }
            B.sk.handlePaste(e);
        });
        selectTool($('#builderMain [data-tool="bond"]'));
        syncExportForm();
        updateAll();
        show3DMsg('Draw a molecule to see it in 3D');
        if (NS.builder3d) NS.builder3d.init({ B, GROUPS, RINGS, render3D, updateAll, updateEditPanel, toast, import3D, show3DMsg, syncConfUI, autoMult, copy, readPastedStructure });
        // start with a small example so the workspace is not blank
        const light = doc.documentElement.getAttribute('data-theme') === 'light';
        B.sk.setTheme(light ? 'light' : 'dark');
    }

    function setMode(mode) {
        const app = $('#app'); if (!app) return;
        app.dataset.mode = mode;
        $$('.modesw [data-mode]').forEach(b => { const on = b.dataset.mode === mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
        const main = $('#main'), bm = $('#builderMain'), sw = $('#siwMain');
        if (sw) sw.hidden = mode !== 'siwriter';
        if (mode === 'siwriter') {
            main.hidden = true; if (bm) bm.hidden = true;
            if (NS.SIW && NS.SIW.ui) NS.SIW.ui.show();
        } else if (mode === 'builder') {
            main.hidden = true; bm.hidden = false;
            init();
            root.requestAnimationFrame(() => { B.sk.resize(); if (B.viewer) { B.viewer.resize(); B.viewer.render(); } });
        } else {
            main.hidden = false; if (bm) bm.hidden = true;
            root.requestAnimationFrame(() => { try { root.dispatchEvent(new root.Event('resize')); } catch (e) { /* ignore */ } });
        }
    }

    // Ctrl+S in the Builder: Save as… (the structure or input file)
    doc.addEventListener('keydown', e => {
        if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 's') return;
        const app = $('#app'); if (!app || app.dataset.mode !== 'builder') return;
        e.preventDefault(); e.stopPropagation();
        const b = doc.querySelector('#bHdr [data-b="save"]'); if (b) b.click();
    }, true);
    doc.addEventListener('click', e => {
        const b = e.target.closest && e.target.closest('.modesw [data-mode]');
        if (b) setMode(b.dataset.mode);
    });
    doc.addEventListener('keydown', e => {
        if (!inBuilder()) return;
        if (e.key === 'Escape' && B.sel.length) { ACT['sel-clear'](); }
    });

    // ---- show / hide the side panels (remembered between visits)
    function togglePane(side, force) {
        const p = $('.bpanes'); if (!p) return;
        const cls = 'c-' + side;
        const on = force === undefined ? !p.classList.contains(cls) : !!force;
        p.classList.toggle(cls, on);
        try { localStorage.setItem('logidft.builder.hidden', ['l', 'r'].filter(k => p.classList.contains('c-' + k)).join('')); } catch (e) { /* storage may be unavailable */ }
        setTimeout(() => window.dispatchEvent(new Event('resize')), 30);
    }
    function restorePanes() {
        let v = ''; try { v = localStorage.getItem('logidft.builder.hidden') || ''; } catch (e) { /* ignore */ }
        ['l', 'r'].forEach(k => { if (v.includes(k)) { const p = $('.bpanes'); if (p) p.classList.add('c-' + k); } });
    }
    doc.addEventListener('keydown', e => {
        if (!inBuilder() || e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
        if (e.key === '[') togglePane('l'); else if (e.key === ']') togglePane('r');
    });
    // Ctrl+Z / Ctrl+Y for the drawing also after a toolbar button was clicked (the canvas then no longer has the focus).
    // On window, so it runs after the canvas and the 3D view, which mark the keys they handle with preventDefault.
    window.addEventListener('keydown', e => {
        if (e.defaultPrevented || !inBuilder() || !(e.ctrlKey || e.metaKey) || e.altKey || !B.sk) return;
        const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
        const p = $('.bpanes'); if (p && p.classList.contains('c-l')) return;   // drawing panel hidden
        const k = e.key.toLowerCase();
        if (k === 'z') { e.preventDefault(); if (e.shiftKey) B.sk.redo(); else B.sk.undo(); }
        else if (k === 'y') { e.preventDefault(); B.sk.redo(); }
    });

    NS.builder = { setMode, state: B, _loadText: loadText, _regen: regen3D, _import3D: import3D, _togglePane: togglePane, _restorePanes: restorePanes };
})(typeof window !== 'undefined' ? window : globalThis);
