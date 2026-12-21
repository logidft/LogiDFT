/*
 * LogiDFT Builder - editing in the 3D view.
 * Tools (pill at the top right of the 3D view, controls in the card below it):
 *   Measure (the Builder's own bond / angle / dihedral picking), Pick (select atoms, lasso), Move (drag, exact
 *   shifts and rotations), Build (elements and fragments on hydrogens and atoms, My fragments), Link (make, change
 *   or break bonds) and Gauge (distance / angle / dihedral monitors).
 * Panels (3D tool bar): Coordinates (XYZ, Z-matrix, table), Symmetry (point group, elements, symmetrise) and
 * Layers (overlay structures, align, RMSD). Also: auto-optimise while editing, PubChem lookup by name, pasting
 * coordinates, and saving an opened Gaussian / ORCA input with only its structure replaced.
 * Every structural edit is one undo step. Everything runs in the browser.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const doc = root.document;
    if (!doc) return;
    const M = NS.molmath;
    const $ = (s, c) => (c || doc).querySelector(s);
    const $$ = (s, c) => Array.from((c || doc).querySelectorAll(s));
    const esc = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const RAD = Math.PI / 180;
    let A = null, B = null, C = null, E = null, F = null;

    const ACT_EXTRA = {};
    const S = {
        tool: 'measure', panel: null, min: false,
        pick: new Set(), pend: [], mon: [], fixed: new Set(),
        auto: false, kind: 'el', el: 'C', frag: 'g:0', order: 1, linkMode: 'bond', smaller: false,
        redo: [], redoAt: -1, orig: null, frags: [], fragCache: new Map(), gref: null, ver: 0,
        coordTab: 'xyz', coordText: null, tol: 0.1, sym: null, symShow: new Set(), symX: null,
        layers: [], heavyAlign: true, hover3d: false, opt: null,
        fold: false, hide: new Set(), lock: new Set(), hlN: -1, modal: null, mid: null, mx: 0, my: 0, fragOn: false, molStep: 0.5
    };
    const LAYER_TINTS = [['#a855f7', 'Purple'], ['#f97316', 'Orange'], ['#14b8a6', 'Teal'], ['#ec4899', 'Pink'], ['#64748b', 'Grey'], ['el', 'Element colours']];
    const PICK = '#22d3ee', PEND = '#a78bfa', MON = '#0ea5e9';
    const BUILD_EL = ['H', 'C', 'N', 'O', 'F', 'S', 'Cl', 'Br', 'I', 'P', 'B', 'Si'];
    const RING_FRAGS = [['Cyclopropyl', 'C1CC1'], ['Cyclobutyl', 'C1CCC1'], ['Cyclopentyl', 'C1CCCC1'], ['Cyclohexyl', 'C1CCCCC1'], ['Cycloheptyl', 'C1CCCCCC1']];
    const ICON = {
        measure: '<path d="M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2"/>',
        pick: '<path d="M5 11c0-4 3-7 7-7s8 2 8 5-3 6-8 6c-1 0-2 0-3-.4L7 20l.6-4.2C6 15 5 13 5 11z" stroke-dasharray="3 2.2"/>',
        move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
        build: '<circle cx="9" cy="14" r="5"/><path d="M18 3v8M14 7h8"/>',
        link: '<circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M8.2 15.8l7.6-7.6"/>',
        gauge: '<path d="M4 19a8 8 0 1116 0M12 19l4-6"/><path d="M7 12l1 1M12 9v1.5M17 12l-1 1"/>',
        tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
        undo: '<path d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3"/>', redo: '<path d="M15 14l5-5-5-5M20 9H9a5 5 0 000 10h3"/>'
    };
    const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
    const TOOLS = [
        ['measure', 'Measure', 'Measure: click 2, 3 or 4 atoms to set a bond, angle or dihedral (Edit geometry panel)'],
        ['pick', 'Pick', 'Pick: select atoms by clicking or with a loop; select by element, molecule or atom numbers'],
        ['move', 'Move', 'Move: drag the selection (Shift-drag rotates it), or shift and rotate by exact amounts'],
        ['build', 'Build', 'Build: put elements and fragments on hydrogens and atoms, grow atoms, add hydrogens'],
        ['link', 'Link', 'Link: bond two atoms, change a bond order or break a bond'],
        ['gauge', 'Gauge', 'Gauge: keep distance, angle and dihedral read-outs on screen and type new values']
    ];

    // ------------------------------------------------------------------ structure helpers
    const P = i => [B.x[3 * i], B.x[3 * i + 1], B.x[3 * i + 2]];
    const nAt = () => (B.g ? B.g.atoms.length : 0);
    const isH = (s, i) => s.atoms[i].el === 'H';
    function cur() {
        return {
            atoms: B.g.atoms.map(a => ({ el: a.el, charge: a.charge || 0, radical: a.radical || 0 })),
            bonds: B.g.bonds.map(b => ({ a: b.a, b: b.b, order: b.order || 1 })),
            X: B.g.atoms.map((_, i) => P(i))
        };
    }
    /** Graph with explicit atoms, in the form the Builder's force field reads (rings, aromaticity, hybridisation). */
    function mkGraph(atoms, bonds) {
        const g = {
            atoms: atoms.map(a => ({ el: a.el, charge: a.charge || 0, radical: a.radical || 0, heavy: a.el !== 'H', x2: 0, y2: 0, parent: -1 })),
            bonds: bonds.map((b, k) => ({ a: b.a, b: b.b, order: b.order || 1, stereo: 0, arom: false, k }))
        };
        g.adj = g.atoms.map(() => []);
        g.bonds.forEach(b => { g.adj[b.a].push(b.b); g.adj[b.b].push(b.a); });
        g.atoms.forEach((a, i) => { if (!a.heavy) { const p = g.adj[i].find(j => g.atoms[j].heavy); a.parent = p === undefined ? -1 : p; } });
        g.nHeavy = g.atoms.filter(a => a.heavy).length;
        C.perceive(g);
        g.ordersOK = true;
        return g;
    }
    const adjOf = s => { const adj = s.atoms.map(() => []); s.bonds.forEach(b => { adj[b.a].push(b.b); adj[b.b].push(b.a); }); return adj; };
    const bondIdx = (s, i, j) => s.bonds.findIndex(b => (b.a === i && b.b === j) || (b.a === j && b.b === i));

    /** Imported structures (xyz, logs) have single bonds only: work out double and triple bonds before editing. */
    function ensureOrders() {
        if (!B.g || B.g.ordersOK || B.source !== 'import') return;
        const s = cur();
        const bonds = M.assignOrders(s.atoms, s.X, s.bonds);
        const g = mkGraph(s.atoms, bonds);
        B.g = g; S.gref = g;
    }

    // ------------------------------------------------------------------ hydrogens and atom placement
    const H_LEN = el => M.bondLen(el, 'H');
    function geomOf(s, i, extra) {
        const a = s.atoms[i];
        let dbl = 0, trp = 0;
        s.bonds.forEach(b => { if (b.a !== i && b.b !== i) return; if (b.order === 3) trp++; else if (b.order === 2) dbl++; });
        if (trp || dbl >= 2) return 'lin';
        if (dbl) return 'tri';
        const n = adjOf(s)[i].length + (extra || 0);
        if (/^(B|Al|Ga)$/.test(a.el) && n <= 3) return 'tri';
        if (a.el === 'C' && (a.charge > 0 || a.radical === 1) && n <= 3) return 'tri';
        return 'tet';
    }
    /** Directions for k new bonds on atom i. */
    function freeDirs(s, i, k) {
        const adj = adjOf(s), have = adj[i].map(j => M.unit(M.sub(s.X[j], s.X[i])));
        let ref = null;
        if (adj[i].length === 1) { const j = adj[i][0], o = adj[j].find(t => t !== i); if (o !== undefined) ref = M.sub(s.X[o], s.X[j]); }
        return M.newDirections(have, k, geomOf(s, i, k), ref);
    }
    /** Hydrogens bonded only to atom i. */
    const hOf = (s, i) => adjOf(s)[i].filter(j => isH(s, j) && adjOf(s)[j].length === 1);
    /** Brings the number of hydrogens on atom i to what its valence asks for. mode: 'add', 'remove' or 'both'. towards: remove the H nearest this point first. */
    function fixH(s, i, mode, towards) {
        if (isH(s, i)) return;
        const heavy = { atoms: s.atoms, bonds: s.bonds.filter(b => !isH(s, b.a) && !isH(s, b.b)) };
        const want = C.implicitH(heavy, i);
        const hs = hOf(s, i);
        if (want > hs.length && mode !== 'remove') {
            const dirs = freeDirs(s, i, want - hs.length), L = H_LEN(s.atoms[i].el);
            dirs.forEach(d => { s.atoms.push({ el: 'H', charge: 0, radical: 0 }); s.X.push(M.add(s.X[i], M.mul(d, L))); s.bonds.push({ a: i, b: s.atoms.length - 1, order: 1 }); });
        } else if (want < hs.length && mode !== 'add') {
            const t = towards || s.X[i];
            const drop = hs.slice().sort((p, q) => M.dist(s.X[p], t) - M.dist(s.X[q], t)).slice(0, hs.length - want);
            removeAtoms(s, new Set(drop));
        }
    }
    /** Deletes atoms from a structure in place; returns the index map (old -> new, -1 for removed). */
    function removeAtoms(s, set) {
        const map = []; let k = 0;
        s.atoms.forEach((a, i) => { map[i] = set.has(i) ? -1 : k++; });
        s.atoms = s.atoms.filter((a, i) => !set.has(i));
        s.X = s.X.filter((p, i) => !set.has(i));
        s.bonds = s.bonds.filter(b => !set.has(b.a) && !set.has(b.b)).map(b => ({ a: map[b.a], b: map[b.b], order: b.order }));
        s.map = s.map ? s.map.map(v => (v < 0 ? -1 : map[v])) : map;
        return map;
    }
    const mapIdx = (s, i) => (s.map ? s.map[i] : i);
    /** No hydrogen on the atom and no room for one (elements with a single valence only). */
    function saturated(s, i) {
        if (!/^(H|B|C|N|O|F|Cl|Br|I)$/.test(s.atoms[i].el) || hOf(s, i).length) return false;
        const heavy = { atoms: s.atoms, bonds: s.bonds.filter(b => !isH(s, b.a) && !isH(s, b.b)) };
        const sum = heavy.bonds.reduce((t, b) => t + (b.a === i || b.b === i ? b.order : 0), 0);
        return C.implicitH(heavy, i) === 0 && sum >= 1;
    }
    /** Formal charge for an atom changed into el with its present heavy-atom bonds (ammonium, oxonium, borate). */
    function formalCharge(s, i, el) {
        const sum = s.bonds.reduce((t, b) => t + ((b.a === i || b.b === i) && !isH(s, b.a === i ? b.b : b.a) ? b.order : 0), 0);
        if ((el === 'N' || el === 'P') && sum === 4) return 1;
        if ((el === 'O' || el === 'S') && sum === 3) return 1;
        if (el === 'B' && sum === 4) return -1;
        return 0;
    }

    // ------------------------------------------------------------------ fragments
    function groupList() {
        const G = (A && A.GROUPS) || [], out = [];
        G.forEach((g, i) => out.push({ key: 'g:' + i, label: g[0], smiles: g[1], cat: g[2] }));
        RING_FRAGS.forEach((r, i) => out.push({ key: 'r:' + i, label: r[0], smiles: r[1], cat: 'Rings' }));
        S.frags.forEach(f => out.push({ key: 'u:' + f.id, label: f.name, smiles: f.smiles, cat: 'My fragments' }));
        return out;
    }
    const fragByKey = k => groupList().find(f => f.key === k);
    /** 3D model of a fragment SMILES (attachment = first atom; leaving H = an H on it). */
    function fragModel(smiles) {
        if (S.fragCache.has(smiles)) return S.fragCache.get(smiles);
        const mol = C.parseSMILES(smiles);
        NS.layout2D(mol);
        C.applyEZ(mol);
        const g = C.buildGraph(mol);
        const r = E.embed(g, { nConf: 1, seed: 1 });
        const x = r.conformers[0];
        const m = {
            atoms: g.atoms.map(a => ({ el: a.el, charge: a.charge || 0, radical: a.radical || 0 })),
            bonds: g.bonds.map(b => ({ a: b.a, b: b.b, order: b.order })),
            X: g.atoms.map((_, i) => [x[3 * i], x[3 * i + 1], x[3 * i + 2]]),
            attach: 0, leave: g.atoms.findIndex(a => !a.heavy && a.parent === 0)
        };
        S.fragCache.set(smiles, m);
        return m;
    }
    /** Puts fragment f on atom p in place of hydrogen h (h may be -1 for a free direction). */
    function attachFrag(s, p, h, f) {
        const L = M.bondLen(s.atoms[p].el, f.atoms[f.attach].el);
        let vt;
        if (h >= 0) vt = M.unit(M.sub(s.X[h], s.X[p]));
        else vt = freeDirs(s, p, 1)[0];
        const a = f.X[f.attach];
        const vf = f.leave >= 0 ? M.unit(M.sub(f.X[f.leave], a)) : (() => { const adj = adjOf(f), have = adj[f.attach].map(j => M.unit(M.sub(f.X[j], a))); return M.newDirections(have, 1, 'tet')[0]; })();
        // rotation taking vf onto -vt
        const tgt = M.mul(vt, -1), ax = M.cross(vf, tgt), c = M.dot(vf, tgt);
        let R1;
        if (M.norm(ax) < 1e-6) R1 = c > 0 ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : M.rotMat(M.perp(vf), Math.PI);
        else R1 = M.rotMat(ax, Math.acos(Math.max(-1, Math.min(1, c))));
        const base = M.add(s.X[p], M.mul(vt, L));
        const keepIdx = f.atoms.map((_, k) => k).filter(k => k !== f.leave);
        const others = s.atoms.map((_, j) => j).filter(j => j !== p && j !== h);
        let best = null;
        for (let t = 0; t < 24; t++) {
            const R = M.mm(M.rotMat(vt, t * 15 * RAD), R1);
            const pos = keepIdx.map(k => M.add(base, M.mv(R, M.sub(f.X[k], a))));
            let score = 0;
            pos.forEach((q, n) => {
                const ek = f.atoms[keepIdx[n]].el;
                others.forEach(j => { const d = M.dist(q, s.X[j]), r0 = 0.75 * (C.vdwR(ek) + C.vdwR(s.atoms[j].el)); if (d < r0) score += (r0 - d) * (r0 - d); });
            });
            if (!best || score < best.score - 1e-9) best = { score, pos };
        }
        const off = s.atoms.length, nmap = new Map();
        keepIdx.forEach((k, n) => { nmap.set(k, off + n); s.atoms.push(Object.assign({}, f.atoms[k])); s.X.push(best.pos[n]); });
        f.bonds.forEach(b => { if (nmap.has(b.a) && nmap.has(b.b)) s.bonds.push({ a: nmap.get(b.a), b: nmap.get(b.b), order: b.order }); });
        s.bonds.push({ a: p, b: nmap.get(f.attach), order: 1 });
        if (h >= 0) removeAtoms(s, new Set([h]));
        return best.score;
    }

    // ------------------------------------------------------------------ edits (one undo step each)
    function snapshot() {
        return {
            atoms: B.g.atoms.map(a => ({ el: a.el, charge: a.charge || 0, radical: a.radical || 0 })),
            bonds: B.g.bonds.map(b => ({ a: b.a, b: b.b, order: b.order })),
            x: Float64Array.from(B.x), x0: B.x0 ? Float64Array.from(B.x0) : null, src: B.source, ordersOK: !!B.g.ordersOK,
            sk: B.source === 'sketch' && B.sk ? JSON.stringify(B.sk.mol) : null,
            pick: Array.from(S.pick), mon: JSON.stringify(S.mon), fixed: Array.from(S.fixed)
        };
    }
    function pushHist(h) { B.hist.push(h); S.redo = []; S.redoAt = -1; }
    /** Restores a snapshot (used by Undo, also from the Edit geometry panel's Undo edit). */
    function restore(h) {
        const g = mkGraph(h.atoms, h.bonds);
        g.ordersOK = h.ordersOK || h.src === 'sketch';
        B.g = g; S.gref = g;
        B.x = Float64Array.from(h.x); B.x0 = h.x0 && h.x0.length === h.x.length ? Float64Array.from(h.x0) : Float64Array.from(h.x);
        B.confs = [B.x0]; B.confIdx = 0; B.source = h.src; B.sel = []; B.editBase = null; B.warnings = [];
        if (h.sk && B.sk) { B.suppress = true; try { B.sk.setMol(JSON.parse(h.sk), { keepHistory: true, fit: false }); } finally { B.suppress = false; } }
        S.pick = new Set(h.pick || []); S.mon = h.mon ? JSON.parse(h.mon) : []; S.fixed = new Set(h.fixed || []); S.pend = [];
        if (A.syncConfUI) A.syncConfUI();
        updateChargeMult();
        S.ver++;
    }
    function updateChargeMult() {
        if (!B.exp.chargeTouched) B.exp.charge = B.g ? B.g.atoms.reduce((t, a) => t + (a.charge || 0), 0) : 0;
        if (!B.exp.multTouched) B.exp.mult = A.autoMult();
    }
    /**
     * Runs fn on a copy of the structure; fn changes s (atoms, bonds, X) and returns a message to refuse, or nothing.
     * The result becomes the structure in one undo step; the 2D drawing follows.
     */
    function edit(fn, opts) {
        opts = opts || {};
        if (S.opt) S.opt.stop = true;
        let s, snap = null;
        if (B.g) { ensureOrders(); snap = snapshot(); s = cur(); }
        else s = { atoms: [], bonds: [], X: [] };
        const n0 = s.atoms.length;
        let msg;
        try { msg = fn(s); } catch (err) { A.toast(err.message, 'error'); return false; }
        if (typeof msg === 'string') { A.toast(msg, 'error'); return false; }
        if (!s.atoms.length) { A.toast('That would leave no atoms. Use Clear in the drawing to start again.', 'error'); return false; }
        if (snap) pushHist(snap);
        const map = s.map || null;
        const g = mkGraph(s.atoms, s.bonds);
        const x = new Float64Array(3 * s.atoms.length);
        s.X.forEach((p, i) => { x[3 * i] = p[0]; x[3 * i + 1] = p[1]; x[3 * i + 2] = p[2]; });
        if (!B.g) { B.source = 'sketch'; if (A.show3DMsg) A.show3DMsg(''); }
        B.g = g; S.gref = g; B.x = x; B.x0 = Float64Array.from(x); B.confs = [B.x0]; B.confIdx = 0;
        B.dirty3d = true; B.stale = false; B.warnings = []; B.editBase = null;
        // indices that survive the edit
        const remap = i => (map ? (i < map.length ? map[i] : -1) : (i < n0 ? i : -1));
        B.sel = []; S.pend = [];
        S.pick = new Set(Array.from(S.pick).map(remap).filter(i => i >= 0));
        if (opts.pick) S.pick = new Set(opts.pick(s).filter(i => i >= 0 && i < s.atoms.length));
        S.fixed = new Set(Array.from(S.fixed).map(remap).filter(i => i >= 0));
        S.mon = S.mon.map(m => Object.assign({}, m, { atoms: m.atoms.map(remap) })).filter(m => m.atoms.every(i => i >= 0));
        updateChargeMult();
        syncSketch();
        if (A.syncConfUI) A.syncConfUI();
        S.ver++;
        A.render3D(!!opts.zoom); A.updateAll();
        renderCard();
        if (S.auto && opts.relax !== false) relax({ silent: true });
        return true;
    }

    // ------------------------------------------------------------------ the 2D drawing follows the 3D structure
    function syncSketch() {
        if (B.source !== 'sketch' || !B.sk || !B.g) return;
        const g = B.g, heavy = g.atoms.map((a, i) => i).filter(i => g.atoms[i].heavy);
        const mi = new Map(); heavy.forEach((i, k) => mi.set(i, k));
        const X = heavy.map(P);
        // projection on the best plane, then the textbook layout turned to match it
        let flat;
        if (X.length >= 3) {
            const pa = M.principalAxes(X), u = pa.axes[2], v = pa.axes[1];
            flat = X.map(p => { const d = M.sub(p, pa.centre); return [M.dot(d, u), M.dot(d, v)]; });
        } else flat = X.map(p => [p[0], p[1]]);
        const sc = 1 / 1.45;
        const mol = {
            atoms: heavy.map((i, k) => ({ el: g.atoms[i].el, charge: g.atoms[i].charge || 0, radical: g.atoms[i].radical || 0, x: flat[k][0] * sc, y: -flat[k][1] * sc })),
            bonds: g.bonds.filter(b => mi.has(b.a) && mi.has(b.b)).map(b => ({ a: mi.get(b.a), b: mi.get(b.b), order: b.order, stereo: 0 }))
        };
        if (mol.atoms.length > 1) { try { NS.layout2D(mol, { keep: true }); } catch (e) { /* keep the projection */ } }
        stereoFrom3D(mol, heavy);
        B.suppress = true;
        try { B.sk.setMol(mol, { keepHistory: true }); } finally { B.suppress = false; }
    }
    /** cis / trans and wedges in the drawing as in the 3D structure (heavy: drawing atom k = 3D atom heavy[k]). */
    function stereoFrom3D(mol, heavy) {
        const n = mol.atoms.length, adj = Array.from({ length: n }, () => []);
        mol.bonds.forEach(b => { adj[b.a].push(b.b); adj[b.b].push(b.a); });
        const A2 = mol.atoms, X = i => P(heavy[i]);
        const ringBond = (i, j) => { const seen = new Set([i]), st = [i]; while (st.length) { const x = st.pop(); for (const y of adj[x]) { if (x === i && y === j) continue; if (y === j) return true; if (!seen.has(y)) { seen.add(y); st.push(y); } } } return false; };
        mol.bonds.forEach(b => {
            if (b.order !== 2 || ringBond(b.a, b.b)) return;
            const a = adj[b.a].find(x => x !== b.b), d = adj[b.b].find(x => x !== b.a);
            if (a === undefined || d === undefined) return;
            const cis3 = Math.abs(M.dihDeg(X(a), X(b.a), X(b.b), X(d))) < 90;
            const ux = A2[b.b].x - A2[b.a].x, uy = A2[b.b].y - A2[b.a].y;
            const s1 = ux * (A2[a].y - A2[b.a].y) - uy * (A2[a].x - A2[b.a].x), s2 = ux * (A2[d].y - A2[b.a].y) - uy * (A2[d].x - A2[b.a].x);
            if (((s1 >= 0) === (s2 >= 0)) === cis3) return;
            const seen = new Set([b.a, b.b]), st = [b.b], side = [];
            while (st.length) { const x = st.pop(); adj[x].forEach(y => { if (!seen.has(y)) { seen.add(y); st.push(y); side.push(y); } }); }
            const L2 = ux * ux + uy * uy || 1;
            side.forEach(k => { const t = ((A2[k].x - A2[b.a].x) * ux + (A2[k].y - A2[b.a].y) * uy) / L2, fx = A2[b.a].x + t * ux, fy = A2[b.a].y + t * uy; A2[k].x = 2 * fx - A2[k].x; A2[k].y = 2 * fy - A2[k].y; });
        });
        // stereocentres: four different neighbours (by bonding pattern), drawn with a wedge or hash on one bond
        const g = B.g, cls = M.atomClasses(g.atoms, g.bonds.map(b => ({ a: b.a, b: b.b })), 6);
        const used = new Set();
        heavy.forEach((gi, c) => {
            const nb = g.adj[gi];
            if (nb.length !== 4 || g.hyb[gi] !== 'sp3') return;
            if (new Set(nb.map(j => cls[j])).size !== 4) return;
            const hn = adj[c];
            if (hn.length < 3) return;
            const choose = hn.slice().sort((p, q) => (adj[p].length - adj[q].length))[0];
            const k = mol.bonds.findIndex(b => ((b.a === c && b.b === choose) || (b.b === c && b.a === choose)) && !used.has(b));
            if (k < 0) return;
            const t = [choose].concat(hn.filter(j => j !== choose).slice(0, 2));
            const lift = j => [A2[j].x - A2[c].x, -(A2[j].y - A2[c].y), j === choose ? 0.8 : 0];
            const V2 = M.dot(lift(t[0]), M.cross(lift(t[1]), lift(t[2])));
            const V3 = M.dot(M.sub(X(t[0]), X(c)), M.cross(M.sub(X(t[1]), X(c)), M.sub(X(t[2]), X(c))));
            const bd = mol.bonds[k];
            if (bd.a !== c) { bd.b = bd.a; bd.a = c; }
            bd.stereo = Math.sign(V2) === Math.sign(V3) ? 1 : -1;
            used.add(bd);
        });
    }

    // ------------------------------------------------------------------ force-field relaxation (auto-optimise)
    // MMFF94s (js/logidft/mmff.js) when it covers the molecule and no atom is held in place; otherwise the built-in force field
    function relax(o) {
        o = o || {};
        if (!B.g) return;
        ensureOrders();
        if (S.opt) S.opt.stop = true;
        const MF = NS.mmff, g = B.g;
        const c = MF ? MF.check(g) : { ok: false, why: '' };
        if (!c.ok || S.fixed.size || g.atoms.length > 400) {
            relaxBuiltIn(o, S.fixed.size ? '' : !c.ok && c.why && c.why !== 'no atoms' ? `MMFF94s has no parameters for ${c.why}` : g.atoms.length > 400 ? 'too many atoms for MMFF94s here' : '');
            return;
        }
        const job = { stop: false }, ref = B.x;
        S.opt = job;
        if (!o.silent) A.toast(MF.isWarm() ? 'Relaxing with MMFF94s…' : 'Loading MMFF94s (first time only), then relaxing…');
        MF.run('min', g, ref, { replace: true }).then(r => {
            if (S.opt === job) S.opt = null;
            if (job.stop || B.g !== g || B.x !== ref) return;
            B.x = r.x; B.editBase = null;
            A.render3D(false); A.updateAll(); renderCard();
            if (!o.silent) A.toast(`Relaxed with MMFF94s: E = ${r.E.toFixed(1)} kcal/mol (force-field estimate)`, 'success');
        }, err => {
            if (S.opt === job) S.opt = null;
            if (job.stop || B.g !== g || B.x !== ref || /superseded/.test(err.message)) return;
            relaxBuiltIn(o, /fetch|import|load|not found|worker/i.test(err.message) ? 'MMFF94s could not be loaded (offline?)' : `MMFF94s could not be used (${err.message})`);
        });
    }

    function relaxBuiltIn(o, why) {
        if (!B.g) return;
        const g = B.g;
        let fg0;
        try { const R = E.buildRestraints(g, B.x); fg0 = E.ffEnergy(E.buildFF(g, R)); } catch (err) { A.toast('Could not relax: ' + err.message, 'error'); return; }
        const fixed = Array.from(S.fixed);
        const fg = fixed.length ? (x, gr) => { const e = fg0(x, gr); fixed.forEach(i => { gr[3 * i] = gr[3 * i + 1] = gr[3 * i + 2] = 0; }); return e; } : fg0;
        const job = { stop: false };
        S.opt = job;
        const x = Float64Array.from(B.x);
        let it = 0, last = Infinity;
        const done = () => { if (S.opt === job) S.opt = null; A.updateAll(); renderCard(); if (!o.silent) A.toast((fixed.length ? `Relaxed with the built-in force field (${fixed.length} moved atom${fixed.length === 1 ? '' : 's'} held in place)` : 'Relaxed with the built-in force field') + (why ? `: ${why}` : ''), 'success'); };
        const step = () => {
            if (job.stop || B.g !== g) return;
            const e = E.minimize(fg, x, 12, 2e-3, 0.12);
            B.x = Float64Array.from(x); B.editBase = null;
            A.render3D(false);
            it++;
            if (Math.abs(last - e) < 2e-4 || it > 90) { done(); return; }
            last = e;
            root.requestAnimationFrame(step);
        };
        root.requestAnimationFrame(step);
    }

    // ------------------------------------------------------------------ the 3D view: screen <-> model
    function viewer() { return B && B.viewer; }
    function toScreen(pts) {
        const v = viewer(); if (!v || !pts.length) return [];
        const r = v.modelToScreen(pts.map(p => ({ x: p[0], y: p[1], z: p[2] })));
        return (Array.isArray(r) ? r : [r]).map(s => [s.x, s.y]);
    }
    /** Model-space displacement that moves point c by (dx, dy) screen pixels (in the screen plane). */
    function screenDelta(c, dx, dy) {
        const s = toScreen([c, M.add(c, [1, 0, 0]), M.add(c, [0, 1, 0]), M.add(c, [0, 0, 1])]);
        if (s.length < 4) return [0, 0, 0];
        const J = [[s[1][0] - s[0][0], s[2][0] - s[0][0], s[3][0] - s[0][0]], [s[1][1] - s[0][1], s[2][1] - s[0][1], s[3][1] - s[0][1]]];
        const a = M.dot(J[0], J[0]), b = M.dot(J[0], J[1]), d = M.dot(J[1], J[1]), det = a * d - b * b;
        if (Math.abs(det) < 1e-12) return [0, 0, 0];
        const u = (d * dx - b * dy) / det, w = (-b * dx + a * dy) / det;
        return M.add(M.mul(J[0], u), M.mul(J[1], w));
    }
    function towardViewer() {
        const v = viewer(); let q = [0, 0, 0, 1];
        try { const vw = v.getView(); q = [vw[4], vw[5], vw[6], vw[7]].map(Number); } catch (e) { /* default */ }
        const [qx, qy, qz, qw] = [-q[0], -q[1], -q[2], q[3]], x = 0, y = 0, z = 1;
        const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
        return M.unit([ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx]);
    }
    const shown = i => !(B.view.hideH && B.g.atoms[i].el === 'H') && !isHidden(i);
    function hitAtom(cx, cy) {
        if (!B.g || !viewer()) return -1;
        const n = nAt(), pts = []; for (let i = 0; i < n; i++) pts.push(P(i));
        const s = toScreen(pts);
        const sc = toScreen([pts[0], M.add(pts[0], [0, 0, 1])]);
        const pxA = Math.max(4, Math.hypot(sc[1][0] - sc[0][0], sc[1][1] - sc[0][1]) || 30);
        let best = -1, bd = Infinity;
        s.forEach((p, i) => {
            if (!shown(i)) return;
            const r = Math.max(9, (B.g.atoms[i].el === 'H' ? 0.3 : 0.45) * pxA);
            const d = Math.hypot(p[0] - cx, p[1] - cy);
            if (d < r && d < bd) { bd = d; best = i; }
        });
        return best;
    }
    function modelAt(cx, cy) {
        if (!B.g || !viewer()) return [0, 0, 0];
        const c = M.centroid(B.g.atoms.map((_, i) => P(i)));
        const s = toScreen([c])[0];
        return M.add(c, screenDelta(c, cx - s[0], cy - s[1]));
    }

    // ------------------------------------------------------------------ mouse
    function host() { return $('#b3d'); }
    function onDown(e) {
        if (!inBuilder()) return;
        if (S.modal) { e.preventDefault(); e.stopPropagation(); if (e.button === 0) modalEnd(true); else if (e.button === 2) modalEnd(false); return; }
        if (e.button === 1 && B.g) { e.preventDefault(); e.stopPropagation(); S.mid = { x: e.clientX, y: e.clientY, pan: e.shiftKey }; return; }
        if (e.button !== 0) return;
        S.down = { x: e.clientX, y: e.clientY, alt: e.altKey, shift: e.shiftKey };
        if (e.altKey && (S.tool === 'pick' || S.tool === 'move')) return;   // Alt-drag rotates the view
        if (S.tool === 'pick' && B.g) { e.stopPropagation(); e.preventDefault(); S.drag = { kind: 'lasso', pts: [[e.clientX, e.clientY]], add: e.shiftKey }; }
        else if (S.tool === 'move' && B.g) {
            e.stopPropagation(); e.preventDefault();
            const atoms = movable(S.pick.size ? Array.from(S.pick) : B.g.atoms.map((_, i) => i));
            if (!atoms.length) { A.toast('These atoms are locked (Molecules panel)', 'info'); return; }
            if (S.opt) S.opt.stop = true;
            S.drag = { kind: e.shiftKey ? 'rot' : 'move', atoms, x0: Float64Array.from(B.x), lx: e.clientX, ly: e.clientY, moved: false };
        }
    }
    function onMove(e) {
        S.mx = e.clientX; S.my = e.clientY;
        if (S.modal) { modalUpdate(); return; }
        if (S.mid) { midDrag(e); return; }
        const d = S.drag; if (!d) return;
        if (d.kind === 'lasso') { d.pts.push([e.clientX, e.clientY]); drawLasso(d.pts); return; }
        const dx = e.clientX - d.lx, dy = e.clientY - d.ly;
        if (!dx && !dy) return;
        d.lx = e.clientX; d.ly = e.clientY; d.moved = true;
        const c = M.centroid(d.atoms.map(P));
        if (d.kind === 'move') {
            const v = screenDelta(c, dx, dy);
            d.atoms.forEach(i => { B.x[3 * i] += v[0]; B.x[3 * i + 1] += v[1]; B.x[3 * i + 2] += v[2]; });
        } else {
            const mv = screenDelta(c, dx, dy), ax = M.cross(towardViewer(), mv), ang = Math.hypot(dx, dy) * 0.012;
            if (M.norm(ax) < 1e-9) return;
            const R = M.rotMat(ax, ang);
            d.atoms.forEach(i => { const p = M.add(c, M.mv(R, M.sub(P(i), c))); B.x[3 * i] = p[0]; B.x[3 * i + 1] = p[1]; B.x[3 * i + 2] = p[2]; });
        }
        A.render3D(false);
    }
    function onUp(e) {
        if (S.mid && e.button === 1) { S.mid = null; e.preventDefault(); return; }
        if (S.modal) return;
        const d = S.drag, dn = S.down;
        S.drag = null; S.down = null;
        if (d && d.kind === 'lasso') {
            drawLasso(null);
            const click = d.pts.length < 4 || Math.hypot(e.clientX - d.pts[0][0], e.clientY - d.pts[0][1]) < 4 && d.pts.length < 8;
            if (click) { clickAt(e.clientX, e.clientY, dn); return; }
            if (!d.add) S.pick.clear();
            const n = nAt(), s = toScreen(B.g.atoms.map((_, i) => P(i)));
            for (let i = 0; i < n; i++) if (shown(i) && inPoly(s[i], d.pts)) S.pick.add(i);
            afterPick(); return;
        }
        if (d && (d.kind === 'move' || d.kind === 'rot')) {
            if (d.moved) {
                pushHist(d.x0);
                if (S.pick.size) d.atoms.forEach(i => S.fixed.add(i));
                B.dirty3d = true; B.editBase = null; A.updateAll(); renderCard();
                if (S.auto) relax({ silent: true });
            }
            return;
        }
        if (!dn || Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 4) return;
        if (e.target && e.target.closest && !e.target.closest('#b3d')) return;
        clickAt(e.clientX, e.clientY, dn);
    }
    function inPoly(p, poly) {
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const [xi, yi] = poly[i], [xj, yj] = poly[j];
            if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi + 1e-12) + xi) inside = !inside;
        }
        return inside;
    }
    function drawLasso(pts) {
        const svg = $('#b3Lasso'); if (!svg) return;
        if (!pts) { svg.innerHTML = ''; return; }
        const r = svg.getBoundingClientRect();
        svg.innerHTML = `<path d="M${pts.map(p => (p[0] - r.left).toFixed(1) + ' ' + (p[1] - r.top).toFixed(1)).join('L')}Z" fill="rgba(34,211,238,.12)" stroke="${PICK}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
    }
    function clickAt(cx, cy, dn) {
        const t = S.tool;
        if (t === 'measure') return;
        const hit = hitAtom(cx, cy);
        if (t === 'pick') {
            if (hit < 0) { if (!(dn && dn.shift)) S.pick.clear(); }
            else if (S.pick.has(hit)) S.pick.delete(hit); else S.pick.add(hit);
            afterPick(); return;
        }
        if (t === 'build') return buildClick(hit, cx, cy, dn || {});
        if (t === 'link') return linkClick(hit, dn || {});
        if (t === 'gauge') {
            if (hit < 0) return;
            const k = S.pend.indexOf(hit);
            if (k >= 0) S.pend.splice(k, 1); else { if (S.pend.length >= 4) S.pend = []; S.pend.push(hit); }
            S.ver++; A.render3D(false); renderCard();
        }
    }
    function afterPick() { S.ver++; A.render3D(false); renderCard(); }
    function onDbl(e) {
        if (S.tool !== 'pick' || !B.g) return;
        const hit = hitAtom(e.clientX, e.clientY);
        if (hit < 0) return;
        e.stopPropagation();
        molOf(hit).forEach(i => S.pick.add(i)); afterPick();
    }
    function molOf(i) { return E.sideOf(B.g, i, -1, -1); }

    // ------------------------------------------------------------------ Build and Link clicks
    function buildClick(hit, cx, cy, dn) {
        if (S.kind === 'el') {
            const el = S.el;
            if (hit < 0) {
                const at = B.g ? modelAt(cx, cy) : [0, 0, 0];
                edit(s => { s.atoms.push({ el, charge: 0, radical: 0 }); s.X.push(at); fixH(s, s.atoms.length - 1, 'add'); }, { zoom: !B.g });
                return;
            }
            const a = B.g.atoms[hit];
            if (a.el === 'H') {
                if (el === 'H') return;
                edit(s => {
                    const p = adjOf(s)[hit][0];
                    s.atoms[hit] = { el, charge: 0, radical: 0 };
                    if (p !== undefined) s.X[hit] = M.add(s.X[p], M.mul(M.unit(M.sub(s.X[hit], s.X[p])), M.bondLen(s.atoms[p].el, el)));
                    fixH(s, hit, 'add');
                });
                return;
            }
            if (dn.alt || a.el === el) {   // grow a new atom (also when the clicked atom already is this element)
                edit(s => {
                    const hs = hOf(s, hit);
                    let k;
                    if (hs.length) { k = hs[0]; s.atoms[k] = { el, charge: 0, radical: 0 }; s.X[k] = M.add(s.X[hit], M.mul(M.unit(M.sub(s.X[k], s.X[hit])), M.bondLen(s.atoms[hit].el, el))); }
                    else {
                        if (el === 'H') return 'This atom has no free position.';
                        if (saturated(s, hit)) return `${s.atoms[hit].el}${hit + 1} has no free valence (no hydrogen to replace). Change it with a click, or break a bond first (Link tool).`;
                        const d = freeDirs(s, hit, 1)[0];
                        s.atoms.push({ el, charge: 0, radical: 0 }); s.X.push(M.add(s.X[hit], M.mul(d, M.bondLen(s.atoms[hit].el, el))));
                        k = s.atoms.length - 1; s.bonds.push({ a: hit, b: k, order: 1 });
                    }
                    fixH(s, k, 'add');
                    fixH(s, hit, 'remove');
                });
                return;
            }
            if (el === 'H') { A.toast('Hydrogen can only replace a terminal atom. Use Pick and Delete to remove atoms.', 'error'); return; }
            edit(s => {
                s.atoms[hit] = { el, charge: formalCharge(s, hit, el), radical: 0 };
                hOf(s, hit).forEach(h => { s.X[h] = M.add(s.X[hit], M.mul(M.unit(M.sub(s.X[h], s.X[hit])), H_LEN(el))); });
                fixH(s, hit, 'both');
            });
            return;
        }
        const f = fragByKey(S.frag);
        if (!f) return;
        let fm;
        try { fm = fragModel(f.smiles); } catch (err) { A.toast('Could not build ' + f.label + ': ' + err.message, 'error'); return; }
        if (hit < 0) {
            const at = B.g ? modelAt(cx, cy) : [0, 0, 0];
            edit(s => {
                const c = M.centroid(fm.X), off = s.atoms.length;
                fm.atoms.forEach((a, k) => { s.atoms.push(Object.assign({}, a)); s.X.push(M.add(at, M.sub(fm.X[k], c))); });
                fm.bonds.forEach(b => s.bonds.push({ a: b.a + off, b: b.b + off, order: b.order }));
            }, { zoom: !B.g });
            return;
        }
        edit(s => {
            let p = hit, h = -1;
            if (isH(s, hit)) { p = adjOf(s)[hit][0]; h = hit; if (p === undefined) return 'This hydrogen is not bonded to anything.'; }
            else { const hs = hOf(s, hit); if (!hs.length) return `${s.atoms[hit].el}${hit + 1} has no hydrogen to replace.`; h = hs[0]; }
            attachFrag(s, p, h, fm);
        });
    }
    function linkClick(hit, dn) {
        if (hit < 0) { S.pend = []; S.ver++; A.render3D(false); renderCard(); return; }
        if (!S.pend.length) { S.pend = [hit]; S.ver++; A.render3D(false); renderCard(); return; }
        const i = S.pend[0], j = hit;
        S.pend = [];
        if (i === j) { S.ver++; A.render3D(false); renderCard(); return; }
        const brk = dn.alt || S.linkMode === 'break';
        edit(s => {
            const k = bondIdx(s, i, j);
            if (brk) {
                if (k < 0) return 'These atoms are not bonded.';
                s.bonds.splice(k, 1);
                if (!isH(s, i)) fixH(s, i, 'add'); if (!isH(s, j)) fixH(s, mapIdx(s, j), 'add');
                return;
            }
            const order = S.order;
            if (isH(s, i) || isH(s, j)) {
                if (order !== 1) return 'Hydrogen takes single bonds only.';
                if (k >= 0) return 'These atoms are already bonded.';
                s.bonds.push({ a: i, b: j, order: 1 });
                return;
            }
            if (k >= 0) { if (s.bonds[k].order === order) return `Already a ${['', 'single', 'double', 'triple'][order]} bond.`; s.bonds[k].order = order; }
            else s.bonds.push({ a: i, b: j, order });
            const pj = s.X[j], pi = s.X[i];
            fixH(s, i, 'both', pj);
            const jj = mapIdx(s, j); fixH(s, jj, 'both', pi);
        });
    }

    // ------------------------------------------------------------------ Pick actions
    function deletePicked() {
        if (!S.pick.size) return;
        const del = new Set(S.pick);
        edit(s => {
            const adj = adjOf(s);
            // hydrogens on deleted heavy atoms go too; neighbours of deleted heavy atoms get hydrogens back
            del.forEach(i => { if (!isH(s, i)) adj[i].forEach(j => { if (isH(s, j) && adj[j].length === 1) del.add(j); }); });
            const refill = new Set();
            del.forEach(i => { if (!isH(s, i)) adj[i].forEach(j => { if (!del.has(j) && !isH(s, j)) refill.add(j); }); });
            if (del.size >= s.atoms.length) return 'That would delete every atom. Use Clear in the drawing to start again.';
            const map = removeAtoms(s, del);
            refill.forEach(j => fixH(s, map[j], 'add'));
        }, { pick: () => [] });
    }
    function parseNumbers(t) {
        const out = new Set(), n = nAt();
        String(t).split(/[,;\s]+/).filter(Boolean).forEach(tok => {
            const m = /^(\d+)\s*-\s*(\d+)$/.exec(tok);
            if (m) { for (let k = Math.min(+m[1], +m[2]); k <= Math.max(+m[1], +m[2]); k++) if (k >= 1 && k <= n) out.add(k - 1); }
            else if (/^\d+$/.test(tok)) { const k = +tok; if (k >= 1 && k <= n) out.add(k - 1); }
        });
        return out;
    }

    // ------------------------------------------------------------------ Move actions
    function moveAtoms(fn, label) {
        if (!B.g) return;
        if (S.opt) S.opt.stop = true;
        const atoms = movable(S.pick.size ? Array.from(S.pick) : B.g.atoms.map((_, i) => i));
        if (!atoms.length) { A.toast('These atoms are locked (Molecules panel)', 'info'); return; }
        pushHist(Float64Array.from(B.x));
        atoms.forEach(i => { const p = fn(P(i)); B.x[3 * i] = p[0]; B.x[3 * i + 1] = p[1]; B.x[3 * i + 2] = p[2]; });
        if (S.pick.size) atoms.forEach(i => S.fixed.add(i));
        B.dirty3d = true; B.editBase = null;
        A.render3D(false); A.updateAll(); renderCard();
        if (label) A.toast(label, 'success');
        if (S.auto && S.pick.size) relax({ silent: true });
    }
    function viewAlong(axis) {
        const v = viewer(); if (!v) return;
        let view; try { view = v.getView(); } catch (e) { return; }
        const q = { x: [0, -Math.SQRT1_2, 0, Math.SQRT1_2], y: [Math.SQRT1_2, 0, 0, Math.SQRT1_2], z: [0, 0, 0, 1] }[axis];
        view[4] = q[0]; view[5] = q[1]; view[6] = q[2]; view[7] = q[3];
        try { v.setView(view); v.render(); } catch (e) { /* ignore */ }
    }

    // ------------------------------------------------------------------ Gauge
    function monValue(m) {
        const t = m.atoms.length === 2 ? 'bond' : m.atoms.length === 3 ? 'angle' : 'dihedral';
        return E.currentValue(B.x, t, m.atoms);
    }
    function monLabel(m) { const names = m.atoms.map(i => B.g.atoms[i].el + (i + 1)).join('–'); return (m.atoms.length === 2 ? 'd(' : m.atoms.length === 3 ? '∠(' : 'τ(') + names + ')'; }
    const monText = m => { const v = monValue(m); return m.atoms.length === 2 ? v.toFixed(3) + ' Å' : v.toFixed(1) + '°'; };
    function smallerSide(type, atoms) {
        try {
            const a = E.editPlan(B.g, type, atoms, 'end'), b = E.editPlan(B.g, type, atoms, 'start');
            if (a.ring && !b.ring) return 'start';
            if (b.ring && !a.ring) return 'end';
            return b.atoms.size < a.atoms.size ? 'start' : 'end';
        } catch (e) { return 'end'; }
    }
    function setMonitor(m, value) {
        const type = m.atoms.length === 2 ? 'bond' : m.atoms.length === 3 ? 'angle' : 'dihedral';
        const side = smallerSide(type, m.atoms);
        const plan = E.editPlan(B.g, type, m.atoms, side);
        const res = E.editCoordinate(B.g, B.x, { type, atoms: m.atoms, value, side, relax: !!plan.ring });
        if (!res.ok) { A.toast(res.message || 'Could not set this value', 'error'); return; }
        pushHist(Float64Array.from(B.x));
        B.x = res.x; B.dirty3d = true; B.editBase = null;
        A.render3D(false); A.updateAll(); renderCard();
        if (res.message) A.toast(res.message, 'info');
    }

    // ------------------------------------------------------------------ Coordinates panel
    function xyzText() { return B.g.atoms.map((a, i) => { const p = P(i); return a.el.padEnd(3) + p.map(v => v.toFixed(6).padStart(13)).join(''); }).join('\n'); }
    function zmText() { const s = cur(); return M.zmatText(M.toZMatrix(s.atoms, s.X, s.bonds)); }
    /** Coordinate lines (XYZ, Gaussian or ORCA geometry blocks) -> {atoms, X}; throws with the line at fault. */
    function parseCoordLines(text) {
        const L = String(text).replace(/\r/g, '').split('\n');
        const atoms = [], X = [];
        let started = false;
        L.forEach((raw, k) => {
            const l = raw.replace(/[!#].*$/, '').trim();
            if (!l || /^\*/.test(l) || /^end$/i.test(l)) return;
            const t = l.split(/[\s,]+/);
            if (!started && t.length === 1 && /^\d+$/.test(t[0])) return;   // XYZ atom count
            const m = /^([A-Za-z]{1,2})/.exec(t[0]);
            let el = null;
            if (m) { const two = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase(); el = C.known(two) ? two : (C.known(two.charAt(0)) ? two.charAt(0) : null); }
            else if (/^\d+$/.test(t[0])) el = Object.keys(C.ELEMENTS).find(e => C.Z(e) === +t[0]) || null;
            const nums = t.slice(1).map(Number).filter(v => Number.isFinite(v));
            if (!el || nums.length < 3) {
                if (!started) return;   // XYZ title line, or a header before the coordinates
                throw new Error(`Line ${k + 1} is not "element x y z": ${raw.trim().slice(0, 40)}`);
            }
            started = true;
            const xyz = nums.length === 4 && Number.isInteger(nums[0]) && nums[0] <= 0 && nums[0] >= -3 ? nums.slice(1) : nums.slice(0, 3);
            atoms.push({ el, charge: 0, radical: 0 }); X.push(xyz);
        });
        if (!atoms.length) throw new Error('No coordinates found.');
        return { atoms, X };
    }
    /** New coordinates from the panel: same atoms move in place; other lines rebuild the structure. */
    function applyCoords(atoms, X, how) {
        if (!B.g) { A.import3D(atoms.map((a, i) => ({ el: a.el, x: X[i][0], y: X[i][1], z: X[i][2] })), null, null, 0); A.toast(`Built ${atoms.length} atoms from the coordinates`, 'success'); return; }
        const same = atoms.length === nAt() && atoms.every((a, i) => a.el === B.g.atoms[i].el);
        if (same) {
            if (how === 'zmat') { const f = M.kabsch(B.g.atoms.map((_, i) => P(i)), X); X = X.map(p => M.add(M.mv(f.R, p), f.t)); }
            pushHist(Float64Array.from(B.x));
            X.forEach((p, i) => { B.x[3 * i] = p[0]; B.x[3 * i + 1] = p[1]; B.x[3 * i + 2] = p[2]; });
            B.dirty3d = true; B.editBase = null; A.render3D(false); A.updateAll(); renderCard();
            A.toast('Coordinates applied', 'success');
            return;
        }
        edit(s => {
            s.atoms = atoms.map(a => ({ el: a.el, charge: 0, radical: 0 })); s.X = X.map(p => p.slice());
            s.bonds = M.assignOrders(s.atoms, s.X, M.bondsFrom(s.atoms, s.X));
            s.map = new Array(nAt()).fill(-1);
        }, { relax: false });
        A.toast(`Structure rebuilt from ${atoms.length} atoms`, 'success');
    }

    // ------------------------------------------------------------------ Symmetry
    function detectSym() {
        if (!B.g) { S.sym = null; return; }
        const atoms = B.g.atoms.map(a => ({ el: a.el })), X = B.g.atoms.map((_, i) => P(i));
        try { S.sym = M.pointGroup(atoms, X, S.tol); } catch (err) { S.sym = null; }
        S.symX = xSig();
        const keep = new Set();
        if (S.sym) S.sym.elements.forEach((e, k) => { if (S.symShow.has(elKey(e))) keep.add(elKey(e)); });
        S.symShow = keep;
        S.ver++;
    }
    const elKey = e => e.label + ':' + (e.axis || e.normal || [0, 0, 0]).map(v => Math.round(Math.abs(v) * 50)).join(',');
    const xSig = () => { if (!B.x) return ''; let s = 0; for (let i = 0; i < B.x.length; i++) s += B.x[i] * ((i % 7) + 1); return B.x.length + ':' + s.toFixed(5); };
    function symmetrise() {
        if (!B.g) return;
        detectSym();
        if (!S.sym || S.sym.name === 'C1') { A.toast('No symmetry found at this tolerance: nothing to snap. Try a looser tolerance.', 'info'); return; }
        const atoms = B.g.atoms.map(a => ({ el: a.el })), X = B.g.atoms.map((_, i) => P(i));
        const Y = M.symmetrise(atoms, X, S.sym);
        let worst = 0; Y.forEach((p, i) => { worst = Math.max(worst, M.dist(p, X[i])); });
        pushHist(Float64Array.from(B.x));
        Y.forEach((p, i) => { B.x[3 * i] = p[0]; B.x[3 * i + 1] = p[1]; B.x[3 * i + 2] = p[2]; });
        B.dirty3d = true; B.editBase = null;
        const name = S.sym.name;
        A.render3D(false); A.updateAll();
        detectSym(); renderCard();
        A.toast(`Symmetrised to ${name} (largest shift ${worst.toFixed(3)} Å)`, 'success');
    }

    // ------------------------------------------------------------------ Layers
    function splitFrames(name, text) {
        const t = String(text).replace(/\r/g, '');
        if (/\.xyz$/i.test(name)) {
            const L = t.split('\n'), out = [];
            let i = 0;
            while (i < L.length) {
                const n = parseInt(L[i], 10);
                if (!Number.isFinite(n) || n <= 0) { i++; continue; }
                const title = (L[i + 1] || '').trim(), block = L.slice(i + 2, i + 2 + n);
                try { const r = parseCoordLines(block.join('\n')); if (r.atoms.length === n) out.push({ title, atoms: r.atoms, X: r.X }); } catch (e) { /* skip a broken frame */ }
                i += 2 + n;
            }
            if (out.length) return out;
        }
        if (/\.sdf$/i.test(name) && /\$\$\$\$/.test(t)) {
            const out = [];
            t.split(/\n\$\$\$\$\s*\n?/).filter(b => /V2000|V3000/.test(b)).forEach((blk, k) => {
                try { const r = F.parseAny('x.mol', blk); if (r.type === '3d') out.push({ title: r.title || 'structure ' + (k + 1), atoms: r.atoms.map(a => ({ el: a.el })), X: r.atoms.map(a => [a.x, a.y, a.z]), bonds: r.bonds }); } catch (e) { /* skip */ }
            });
            if (out.length) return out;
        }
        const r = F.parseAny(name, t);
        if (r.type !== '3d') throw new Error('a layer needs 3D coordinates');
        return [{ title: r.title || name, atoms: r.atoms.map(a => ({ el: a.el })), X: r.atoms.map(a => [a.x, a.y, a.z]), bonds: r.bonds }];
    }
    function addLayer(name, atoms, X, bonds) {
        const k = S.layers.length;
        S.layers.push({ name, atoms, X, bonds: bonds || M.bondsFrom(atoms, X), vis: true, op: 0.45, tint: LAYER_TINTS[k % 5][0], rmsd: null, note: '' });
    }
    function alignLayer(L) {
        if (!B.g) return;
        const r = M.superpose(B.g.atoms.map(a => ({ el: a.el })), B.g.atoms.map((_, i) => P(i)), L.atoms, L.X, S.heavyAlign);
        if (!r.ok) { L.rmsd = null; L.note = r.reason; return; }
        L.X = L.X.map(p => M.add(M.mv(r.R, p), r.t));
        L.rmsd = r.rmsd; L.note = (S.heavyAlign ? 'heavy atoms' : 'all atoms') + (r.reordered ? ', matched through the bonds' : '');
    }

    // ------------------------------------------------------------------ PubChem
    async function pubchem(add) {
        const inp = $('#b3Name'), msg = $('#b3PcMsg');
        const q = (inp && inp.value || '').trim();
        if (!q) { inp && inp.focus(); return; }
        const say = (t, bad) => { if (msg) { msg.textContent = t; msg.hidden = !t; msg.classList.toggle('err', !!bad); } };
        say('Searching PubChem…');
        const url = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/' + encodeURIComponent(q) + '/SDF?record_type=2d';
        let text;
        try {
            const r = await root.fetch(url);
            if (r.status === 404) { say(`PubChem has no compound named "${q}". Check the spelling, or try the CAS number.`, true); return; }
            if (!r.ok) { say(`PubChem answered ${r.status}. Try again in a moment.`, true); return; }
            text = await r.text();
        } catch (err) { say('Could not reach PubChem (offline, or the network blocks it).', true); return; }
        let mol;
        try { mol = A.readPastedStructure(text.split(/\n\$\$\$\$/)[0]); } catch (err) { say('PubChem sent a structure that could not be read: ' + err.message, true); return; }
        if (!mol || !mol.atoms.length) { say('PubChem sent no structure.', true); return; }
        const d = $('#bSmilesDlg'); if (d && d.close) d.close();
        if (add && B.sk.mol.atoms.length) B.sk.addFragment(mol);
        else { B.sk.setMol(mol); B.exp.name = q.replace(/[^A-Za-z0-9_.-]+/g, '_').slice(0, 40) || 'molecule'; }
        say('');
        A.toast(`${add ? 'Added' : 'Loaded'} ${q} from PubChem (${mol.atoms.length} heavy atoms)`, 'success');
    }

    // ------------------------------------------------------------------ an opened input, saved with the new structure
    const num14 = v => v.toFixed(8).padStart(14);
    function isCart(l) { const t = l.trim().split(/\s+/); if (t.length < 4 || t.length > 5) return false; return t.slice(1).every(v => /^[-+]?(\d+\.?\d*|\.\d+)([eEdD][-+]?\d+)?$/.test(v)); }
    const labelEl = lab => { const m = /^([A-Za-z]{1,2})/.exec(lab); if (!m) return ''; const two = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase(); return C.known(two) ? two : two.charAt(0); };
    function gaussianWith(text, atoms, X) {
        const L = text.replace(/\r/g, '').split('\n'), warn = [];
        let i = 0;
        while (i < L.length && !L[i].trim()) i++;
        while (i < L.length && /^\s*%/.test(L[i])) i++;
        if (!/^\s*#/.test(L[i] || '')) throw new Error('No route (#) line found in the opened file.');
        const r0 = i; while (i < L.length && L[i].trim()) i++;
        const route = L.slice(r0, i).join(' ');
        if (/geom\s*=\s*\(?[^)\s]*check/i.test(route)) throw new Error('The opened file reads its geometry from the checkpoint (Geom=Check), so it has no structure to replace.');
        i++; while (i < L.length && L[i].trim()) i++;   // title
        i++;
        const cm = i; i++;
        const start = i; while (i < L.length && L[i].trim()) i++;
        const end = i, old = L.slice(start, end);
        const cart = old.length && old.every(isCart);
        let after = end;
        if (!cart && old.length) {
            let j = end + 1;
            if (j < L.length && /^\s*(variables|constants)\s*:|^\s*[A-Za-z]\w*\s*[=\s]\s*[-+]?\d/i.test(L[j] || '')) {
                while (j < L.length && L[j].trim()) j++;
                if (/^\s*constants\s*:/i.test(L[j + 1] || '')) { j++; while (j < L.length && L[j].trim()) j++; }
                after = j;
            }
            warn.push('The opened file used a Z-matrix; the new structure is written as Cartesian coordinates.');
        }
        const keepLabels = cart && old.length === atoms.length && old.every((l, k) => labelEl(l.trim().split(/\s+/)[0]) === atoms[k].el);
        const lines = atoms.map((a, k) => {
            if (keepLabels) { const t = old[k].trim().split(/\s+/); return ' ' + t[0].padEnd(14) + (t.length === 5 ? ' ' + t[1].padStart(2) : '') + X[k].map(num14).join(''); }
            return ' ' + a.el.padEnd(14) + X[k].map(num14).join('');
        });
        const cmT = (L[cm] || '').trim().split(/\s+/).map(Number);
        if (cmT.length >= 2 && (cmT[0] !== B.exp.charge || cmT[1] !== B.exp.mult)) warn.push(`The file's charge and multiplicity (${cmT[0]} ${cmT[1]}) are kept; the Input file panel has ${B.exp.charge} ${B.exp.mult}.`);
        return { text: L.slice(0, start).concat(lines, L.slice(after)).join('\n'), warnings: warn };
    }
    function orcaWith(text, atoms, X) {
        const L = text.replace(/\r/g, '').split('\n'), warn = [];
        const k = L.findIndex(l => /^\s*\*\s*(xyz|int|gzmt|xyzfile)\b/i.test(l));
        if (k < 0) throw new Error('No "* xyz" block found in the opened file.');
        const m = /^\s*\*\s*(xyz|int|gzmt|xyzfile)\s+(-?\d+)\s+(\d+)/i.exec(L[k]);
        const kind = m ? m[1].toLowerCase() : 'xyz', ch = m ? m[2] : String(B.exp.charge), mu = m ? m[3] : String(B.exp.mult);
        const block = X.map((p, n) => '  ' + atoms[n].el.padEnd(3) + p.map(num14).join(''));
        let out;
        if (kind === 'xyzfile') { out = L.slice(0, k).concat([`* xyz ${ch} ${mu}`], block, ['*'], L.slice(k + 1)); warn.push('The opened file read its structure from another file (xyzfile); the structure is now written in the input.'); }
        else {
            let e = k + 1; while (e < L.length && !/^\s*\*\s*$/.test(L[e])) e++;
            const old = L.slice(k + 1, e);
            let lines = block;
            if (kind === 'xyz' && old.length === atoms.length && old.every((l, n) => labelEl(l.trim().split(/\s+/)[0]) === atoms[n].el)) {
                lines = old.map((l, n) => { const t = l.trim().split(/\s+/); return '  ' + t[0].padEnd(3) + X[n].map(num14).join('') + (t.length > 4 ? ' ' + t.slice(4).join(' ') : ''); });
            }
            if (kind !== 'xyz') warn.push('The opened file used internal coordinates; the new structure is written as Cartesian coordinates.');
            out = L.slice(0, k).concat([kind === 'xyz' ? L[k] : `* xyz ${ch} ${mu}`], lines, L.slice(e));
        }
        if (+ch !== B.exp.charge || +mu !== B.exp.mult) warn.push(`The file's charge and multiplicity (${ch} ${mu}) are kept; the Input file panel has ${B.exp.charge} ${B.exp.mult}.`);
        return { text: out.join('\n'), warnings: warn };
    }
    function origFile(base) {
        if (!S.orig) throw new Error('No input file was opened.');
        if (!B.g) throw new Error('Draw or open a molecule first.');
        const atoms = B.g.atoms.map(a => ({ el: a.el })), X = B.g.atoms.map((_, i) => P(i));
        const r = S.orig.kind === 'gin' ? gaussianWith(S.orig.text, atoms, X) : orcaWith(S.orig.text, atoms, X);
        return { text: r.text.replace(/\n*$/, '\n') + (S.orig.kind === 'gin' && !/\n\s*\n\s*$/.test(r.text) ? '\n' : ''), filename: base + S.orig.ext, warnings: r.warnings, mime: 'text/plain' };
    }

    // ------------------------------------------------------------------ My fragments
    const FKEY = 'logidft.builder.frags';
    function loadFrags() { try { const v = JSON.parse(root.localStorage.getItem(FKEY) || '[]'); S.frags = Array.isArray(v) ? v.filter(f => f && f.smiles && f.name) : []; } catch (e) { S.frags = []; } }
    function saveFrags() { try { root.localStorage.setItem(FKEY, JSON.stringify(S.frags)); } catch (e) { A.toast('Could not save (browser storage is unavailable)', 'error'); } refreshGroupSelects(); }
    function addFrag(name, smiles) {
        const mol = C.parseSMILES(smiles);   // throws on bad SMILES
        if (!mol.atoms.length) throw new Error('Empty SMILES');
        S.frOpen = true;
        const id = Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
        S.frags.unshift({ id, name: name || smiles, smiles });
        saveFrags();
        return id;
    }
    /** SMILES of a set of heavy atoms of a molecule (sketch-like {atoms, bonds}), starting at `first`. */
    function smilesOf(mol, keep, first) {
        const idx = Array.from(keep); idx.sort((p, q) => (p === first ? -1 : q === first ? 1 : p - q));
        const map = new Map(); idx.forEach((i, k) => map.set(i, k));
        const m = { atoms: idx.map(i => ({ el: mol.atoms[i].el, charge: mol.atoms[i].charge || 0, radical: mol.atoms[i].radical || 0, x: 0, y: 0 })), bonds: mol.bonds.filter(b => map.has(b.a) && map.has(b.b)).map(b => ({ a: map.get(b.a), b: map.get(b.b), order: b.order >= 1 && b.order <= 3 ? b.order : 1, stereo: 0 })) };
        return F.toSMILES(m);
    }
    function fragFromPicked() {
        if (!B.g || !S.pick.size) { A.toast('Pick the atoms of the fragment first (Pick tool).', 'error'); return; }
        ensureOrders();
        const g = B.g, picked = Array.from(S.pick);
        const hs = picked.filter(i => g.atoms[i].el === 'H');
        const heavy = new Set(picked.filter(i => g.atoms[i].heavy));
        if (!heavy.size) { A.toast('Pick at least one heavy atom.', 'error'); return; }
        let first = null;
        if (hs.length === 1 && g.adj[hs[0]].length) first = g.adj[hs[0]][0];   // the picked H marks where it attaches
        if (first === null || !heavy.has(first)) first = Array.from(heavy).find(i => g.adj[i].some(j => g.atoms[j].heavy && !heavy.has(j)));   // cut point
        if (first === undefined || first === null) first = Array.from(heavy)[0];
        // a cut bond becomes a hydrogen on the fragment: the SMILES has implicit hydrogens, so just leave it out
        const smi = smilesOf({ atoms: g.atoms, bonds: g.bonds }, heavy, first);
        const name = root.prompt('Name of the fragment', smi.length <= 16 ? smi : 'Fragment ' + (S.frags.length + 1));
        if (name === null) return;
        try { addFrag(name.trim() || smi, smi); A.toast(`Saved "${name.trim() || smi}" to My fragments`, 'success'); renderCard(); } catch (err) { A.toast('Could not save: ' + err.message, 'error'); }
    }
    function fragFromSketchSel() {
        const sk = B.sk; if (!sk || !sk.sel || !sk.sel.size) { A.toast('Select part of the drawing first (lasso).', 'error'); return; }
        const sel = new Set(sk.sel), mol = sk.mol;
        let first = Array.from(sel).find(i => mol.bonds.some(b => (b.a === i && !sel.has(b.b)) || (b.b === i && !sel.has(b.a))));
        if (first === undefined) first = Array.from(sel)[0];
        const smi = smilesOf(mol, sel, first);
        const name = root.prompt('Name of the fragment', smi.length <= 16 ? smi : 'Fragment ' + (S.frags.length + 1));
        if (name === null) return;
        try { addFrag(name.trim() || smi, smi); A.toast(`Saved "${name.trim() || smi}" to My fragments (Group list and Build tool)`, 'success'); renderCard(); } catch (err) { A.toast('Could not save: ' + err.message, 'error'); }
    }
    function setAttach(id) {
        const f = S.frags.find(x => x.id === id); if (!f) return;
        const mol = C.parseSMILES(f.smiles);
        const list = mol.atoms.map((a, i) => `${i + 1} ${a.el}`).join(', ');
        const v = root.prompt(`Attach "${f.name}" at which atom? (${list})`, '1');
        if (v === null) return;
        const k = parseInt(v, 10) - 1;
        if (!(k >= 0 && k < mol.atoms.length)) { A.toast('No such atom', 'error'); return; }
        f.smiles = smilesOf(mol, new Set(mol.atoms.map((_, i) => i)), k);
        S.fragCache.delete(f.smiles);
        saveFrags(); renderCard();
        A.toast(`"${f.name}" now attaches at atom ${k + 1} (${mol.atoms[k].el})`, 'success');
    }
    /** Group list of the 2D drawing: My fragments as an extra option group. */
    function refreshGroupSelects() {
        const sel = $('#bGroup');
        if (sel) {
            let og = $('#bGroupMine');
            if (!S.frags.length) { if (og) og.remove(); }
            else {
                if (!og) { og = doc.createElement('optgroup'); og.id = 'bGroupMine'; og.label = 'My fragments'; sel.insertBefore(og, sel.firstChild); }
                const was = sel.value;
                og.innerHTML = S.frags.map(f => `<option value="u:${esc(f.id)}">${esc(f.name)}</option>`).join('');
                if (Array.from(sel.options).some(o => o.value === was)) sel.value = was;
            }
        }
        if (S.tool === 'build') renderCard();
    }
    const userSmiles = v => { const f = S.frags.find(x => 'u:' + x.id === v); return f ? f.smiles : null; };

    // ------------------------------------------------------------------ decorations: 3Dmol and the publication layer
    function sync() {
        if (B.g !== S.gref) {
            if (!B.g || !S.gref || B.g.atoms.length !== S.gref.atoms.length || B.g.atoms.some((a, i) => a.el !== S.gref.atoms[i].el)) {
                S.pick.clear(); S.pend = []; S.mon = []; S.fixed.clear(); S.sym = null; S.symShow.clear();
            }
            S.gref = B.g;
        }
        if (S.panel === 'sym' && B.g && S.symX !== xSig()) { clearTimeout(S.symT); S.symT = setTimeout(() => { detectSym(); renderCard(); A.render3D(false); }, 250); }
    }
    function symDraw() {
        if (!S.sym || !S.symShow.size || !B.g || S.panel !== 'sym') return [];
        const X = B.g.atoms.map((_, i) => P(i)), c = S.sym.centre;
        const R = Math.max(1.2, ...X.map(p => M.dist(p, c))) + 0.8;
        return S.sym.elements.filter(e => S.symShow.has(elKey(e))).map(e => ({ e, c, R }));
    }
    function decorate(v, atoms) {
        if (hiddenList().length) { try { v.setStyle({ index: hiddenList() }, {}); } catch (e) { /* older 3Dmol */ } }
        if (!B.g) return;
        sync();
        const at = i => ({ x: atoms[i].x, y: atoms[i].y, z: atoms[i].z });
        S.pick.forEach(i => { if (atoms[i] && shown(i)) v.addSphere({ center: at(i), radius: 0.5, color: PICK, alpha: 0.42 }); });
        S.pend.forEach(i => { if (atoms[i]) v.addSphere({ center: at(i), radius: 0.52, color: PEND, alpha: 0.6 }); });
        S.mon.forEach(m => {
            if (!m.atoms.every(i => atoms[i])) return;
            for (let k = 0; k + 1 < m.atoms.length; k++) v.addCylinder({ start: at(m.atoms[k]), end: at(m.atoms[k + 1]), radius: 0.035, color: MON, dashed: true, fromCap: 1, toCap: 1 });
            const pts = m.atoms.map(at), mid = m.atoms.length === 2 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2, z: (pts[0].z + pts[1].z) / 2 } : pts[1];
            v.addLabel(monText(m), { position: mid, fontSize: 12, fontColor: '#fff', backgroundColor: MON, backgroundOpacity: 0.92, borderThickness: 0, showBackground: true, inFront: true, alignment: 'center' });
        });
        symDraw().forEach(({ e, c, R }) => {
            const cc = { x: c[0], y: c[1], z: c[2] };
            if (e.kind === 'C' || e.kind === 'S') {
                const a = e.axis, p1 = M.add(c, M.mul(a, R)), p0 = M.sub(c, M.mul(a, R));
                v.addCylinder({ start: { x: p0[0], y: p0[1], z: p0[2] }, end: { x: p1[0], y: p1[1], z: p1[2] }, radius: 0.04, color: e.kind === 'S' ? '#a855f7' : '#f59e0b', fromCap: 1, toCap: 1 });
                v.addLabel(e.label, { position: { x: p1[0], y: p1[1], z: p1[2] }, fontSize: 12, fontColor: '#111827', backgroundColor: e.kind === 'S' ? '#d8b4fe' : '#fcd34d', backgroundOpacity: 0.95, borderThickness: 0, showBackground: true, inFront: true });
            } else if (e.kind === 's') {
                const nn = e.normal, a = M.add(c, M.mul(nn, 0.004)), b = M.sub(c, M.mul(nn, 0.004));
                v.addCylinder({ start: { x: a[0], y: a[1], z: a[2] }, end: { x: b[0], y: b[1], z: b[2] }, radius: R, color: '#3b82f6', alpha: 0.22, fromCap: 1, toCap: 1 });
            } else if (e.kind === 'i') v.addSphere({ center: cc, radius: 0.12, color: '#ef4444', alpha: 0.9 });
        });
        S.layers.forEach(L => {
            if (!L.vis) return;
            try {
                const m = v.addModel(C.toMol(L.atoms.map((a, i) => ({ el: a.el, x: L.X[i][0], y: L.X[i][1], z: L.X[i][2] })), L.bonds, 'layer'), 'sdf');
                const col = L.tint === 'el' ? { colorscheme: 'Jmol' } : { color: L.tint };
                const st = { stick: Object.assign({ radius: 0.1, opacity: L.op }, col), sphere: Object.assign({ radius: 0.2, opacity: L.op }, col) };
                if (B.view.hideH) { m.setStyle({}, st); m.setStyle({ elem: 'H' }, {}); } else m.setStyle({}, st);
            } catch (err) { /* a broken layer is skipped */ }
        });
        if (S.panel === 'gauge' || S.tool === 'gauge') root.requestAnimationFrame(refreshValues);
    }
    function pubDeco(proj, keep) {
        if (!B.g) return { under: '', over: '', defs: '' };
        sync();
        const f = x => x.toFixed(1), Pp = i => proj(P(i));
        let under = '', over = '', defs = '';
        const SD = NS.SIDoc;
        S.layers.forEach((L, k) => {
            if (!L.vis || !SD || !SD.pubDraw) return;
            const atoms = L.atoms.map((a, i) => ({ symbol: a.el, x: L.X[i][0], y: L.X[i][1], z: L.X[i][2] }));
            const kp = atoms.map(a => !(B.view.hideH && a.symbol === 'H'));
            try { const o = SD.pubDraw(atoms, kp, L.bonds.map(b => ({ a: b.a, b: b.b })), SD.pubRadius, proj, 'bl' + k + '_'); defs += o.defs; under += `<g opacity="${L.op}">${o.body}</g>`; } catch (e) { /* skip */ }
        });
        symDraw().forEach(({ e, c, R }) => {
            if (e.kind === 's') {
                const u = M.perp(e.normal), w = M.cross(e.normal, u), pts = [];
                for (let t = 0; t < 48; t++) { const a = t * 2 * Math.PI / 48; pts.push(proj(M.add(c, M.add(M.mul(u, R * Math.cos(a)), M.mul(w, R * Math.sin(a)))))); }
                under += `<path d="M${pts.map(p => f(p[0]) + ' ' + f(p[1])).join('L')}Z" fill="#3b82f6" fill-opacity="0.14" stroke="#3b82f6" stroke-opacity="0.5"/>`;
            } else if (e.kind === 'C' || e.kind === 'S') {
                const p0 = proj(M.sub(c, M.mul(e.axis, R))), p1 = proj(M.add(c, M.mul(e.axis, R))), col = e.kind === 'S' ? '#a855f7' : '#d97706';
                over += `<line x1="${f(p0[0])}" y1="${f(p0[1])}" x2="${f(p1[0])}" y2="${f(p1[1])}" stroke="${col}" stroke-width="2.5" stroke-linecap="round"/>` + tag(p1[0], p1[1] - 6, e.label, col);
            } else if (e.kind === 'i') { const p = proj(c); over += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="4" fill="#ef4444"/>`; }
        });
        S.pick.forEach(i => { if (i < nAt() && keep[i]) { const p = Pp(i); under += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(0.52 * p[3])}" fill="${PICK}" fill-opacity="0.35"/>`; } });
        S.pend.forEach(i => { if (i < nAt()) { const p = Pp(i); over += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(0.5 * p[3])}" fill="${PEND}" fill-opacity="0.45" stroke="#7c3aed" stroke-width="1.5"/>`; } });
        S.mon.forEach(m => {
            if (!m.atoms.every(i => i < nAt())) return;
            const pts = m.atoms.map(Pp);
            for (let k = 0; k + 1 < pts.length; k++) over += `<line x1="${f(pts[k][0])}" y1="${f(pts[k][1])}" x2="${f(pts[k + 1][0])}" y2="${f(pts[k + 1][1])}" stroke="${MON}" stroke-width="2" stroke-dasharray="5 4"/>`;
            const mid = pts.length === 2 ? [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2] : [pts[1][0], pts[1][1]];
            over += tag(mid[0], mid[1] - 8, monText(m), MON);
        });
        return { under, over, defs };
    }
    function tag(x, y, text, col) {
        return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="700" fill="#fff" stroke="${col}" stroke-width="5" stroke-linejoin="round" paint-order="stroke">${esc(text)}</text>`;
    }
    const sig = () => [S.ver, hiddenList().join(','), Array.from(S.pick).join(','), S.pend.join(','), S.mon.length, S.layers.map(l => l.vis + ':' + l.op).join(',')].join('|');

    // ------------------------------------------------------------------ the tool bar can fold away (T)
    const FOLD_KEY = 'logidft.builder3d.toolsHidden';
    function applyFold() {
        const wrap = $('.b3wrap'); if (wrap) wrap.classList.toggle('b3fold', S.fold);
        const t = $('#b3Pill [data-fold]');
        if (t) { const w = S.fold ? 'Show' : 'Hide'; t.title = `${w} the 3D tools (T)`; t.setAttribute('aria-label', `${w} the 3D tools`); t.setAttribute('aria-expanded', String(!S.fold)); }
    }
    function setFold(on) {
        S.fold = !!on; applyFold();
        try { root.localStorage.setItem(FOLD_KEY, S.fold ? '1' : '0'); } catch (e) { /* storage may be unavailable */ }
    }

    // ------------------------------------------------------------------ molecules: separate species, hidden and locked atoms
    /** Hidden and locked atoms belong to the structure they were set on: adding or deleting atoms clears them. */
    function syncHL() { const n = nAt(); if (S.hlN !== n) { S.hide.clear(); S.lock.clear(); S.hlN = n; } }
    function isHidden(i) { if (!B || !B.g) return false; syncHL(); return S.hide.has(i); }
    function hiddenList() { if (!B || !B.g) return []; syncHL(); return Array.from(S.hide).sort((a, b) => a - b); }
    function movable(list) { syncHL(); return list.filter(i => !S.lock.has(i)); }
    /** The separate molecules and ions, as lists of atom numbers, in the order their first atom was drawn. */
    function components() {
        if (!B || !B.g) return [];
        const n = nAt(), seen = new Uint8Array(n), out = [];
        for (let s0 = 0; s0 < n; s0++) {
            if (seen[s0]) continue;
            const c = [], st = [s0]; seen[s0] = 1;
            while (st.length) { const i = st.pop(); c.push(i); B.g.adj[i].forEach(j => { if (!seen[j]) { seen[j] = 1; st.push(j); } }); }
            out.push(c.sort((a, b) => a - b));
        }
        return out;
    }
    const subs = t => esc(t).replace(/(\d+)/g, '<sub>$1</sub>');
    function compCharge(c) { return c.reduce((q, i) => q + (B.g.atoms[i].charge || 0), 0); }
    function molsBody() {
        if (!B.g) return '<p class="b3h">Build or open a structure first.</p>';
        syncHL();
        const cs = components(), picked = new Set(S.pick);
        const rows = cs.map((c, k) => {
            const q = compCharge(c), hid = c.every(i => S.hide.has(i)), lk = c.every(i => S.lock.has(i)), on = c.every(i => picked.has(i));
            return `<div class="b3mol${on ? ' on' : ''}"><span class="b3mk">${k + 1}</span><span class="b3mf" title="${c.length} atoms">${subs(C.formulaOf(c.map(i => B.g.atoms[i])))}${q ? `<sup>${Math.abs(q) > 1 ? Math.abs(q) : ''}${q > 0 ? '+' : '−'}</sup>` : ''}</span>
<button type="button" class="b3b${on ? ' on' : ''}" data-x="mol-pick" data-k="${k}" title="Pick this molecule (Shift-click adds it)">Pick</button><button type="button" class="b3b${hid ? ' on' : ''}" data-x="mol-hide" data-k="${k}" title="${hid ? 'Show' : 'Hide'} this molecule">${hid ? 'Show' : 'Hide'}</button><button type="button" class="b3b${lk ? ' on' : ''}" data-x="mol-lock" data-k="${k}" title="${lk ? 'Unlock: it can be moved again' : 'Lock: moving and rotating leave it in place'}">${lk ? 'Locked' : 'Lock'}</button></div>`;
        }).join('');
        const two = pairAcross();
        const pk = pickedComps(cs);
        return `<p class="b3h">Each separate molecule or ion. Pick one, then move it on its own with the Move tool or with <b>G</b> / <b>R</b> over the view.</p>
<div class="b3mols">${rows}</div>
${cs.length < 2 ? '<p class="b3h">Only one molecule here. Add another with <b>SMILES… → Add to the Drawing</b>, or paste its coordinates.</p>' : `
<div class="b3sub">Distance between two molecules</div>
${two ? `<div class="b3r b3xyz"><span class="b3l">Atoms ${two[0] + 1} and ${two[1] + 1}</span><input type="number" id="b3MolD" step="0.05" min="0.5" value="${M.dist(P(two[0]), P(two[1])).toFixed(3)}" aria-label="Distance"><span class="b3u">Å</span>${btn('mol-dist', 'Set', 'Moves the molecule of the atom picked last along the line between the two atoms')}</div>`
        : '<p class="b3h">Pick one atom in each of two molecules (Pick tool) to set the distance between them, e.g. Pd···C for a pre-complex.</p>'}
<div class="b3sub">Spacing</div>
<div class="b3r b3xyz">${btn('mol-apart', 'Pull Apart', 'Move the picked molecule away from the others', pk.length ? '' : 'dis')}${btn('mol-closer', 'Push Together', 'Move the picked molecule towards the others', pk.length ? '' : 'dis')}<label>by<input type="number" id="b3MolStep" step="0.1" min="0.05" value="${S.molStep}"></label><span class="b3u">Å</span></div>
<div class="b3r">${btn('mol-arrange', 'Arrange Apart', 'Spread the molecules so that none are closer than 3 Å to another')}${btn('mol-showall', 'Show All', 'Show every hidden atom (Alt+H)', S.hide.size ? '' : 'dis')}</div>
<div class="b3sub">Input file</div>
${chk('b3FragOn', S.fragOn, 'Number the molecules as fragments', 'Gaussian: Fragment=n on each atom, counterpoise=N and a charge / multiplicity for each fragment. ORCA: atom(n) labels.')}
${S.fragOn ? '<p class="b3h">Fragment charges come from the drawn charges and multiplicities from the electron count; check them in the input.</p>' : ''}`}`;
    }
    /** Two picked atoms in different molecules, in the order they were picked. */
    function pairAcross() {
        if (S.pick.size !== 2 || !B.g) return null;
        const [a, b] = Array.from(S.pick), cs = components(), ka = cs.findIndex(c => c.includes(a)), kb = cs.findIndex(c => c.includes(b));
        return ka !== kb ? [a, b] : null;
    }
    function pickedComps(cs) { return cs.filter(c => c.some(i => S.pick.has(i))); }
    function shiftAtoms(list, d) { list.forEach(i => { B.x[3 * i] += d[0]; B.x[3 * i + 1] += d[1]; B.x[3 * i + 2] += d[2]; }); }
    function molDone(msg) { B.dirty3d = true; B.editBase = null; S.ver++; A.render3D(false); A.updateAll(); renderCard(); if (msg) A.toast(msg, 'success'); }
    function spaceBy(sign) {
        const cs = components(), mine = pickedComps(cs); if (!mine.length) return;
        const step = Math.max(0.05, Math.min(20, parseFloat(val('b3MolStep')) || S.molStep)); S.molStep = step;
        const rest = cs.filter(c => !mine.includes(c)).flat(); if (!rest.length) return;
        const moving = mine.map(c => movable(c)).filter(c => c.length);
        if (!moving.length) { A.toast('The picked molecule is locked', 'info'); return; }
        if (S.opt) S.opt.stop = true;
        pushHist(Float64Array.from(B.x));
        const cr = M.centroid(rest.map(P));
        moving.forEach(c => { let u = M.sub(M.centroid(c.map(P)), cr); if (M.norm(u) < 1e-6) u = [1, 0, 0]; shiftAtoms(c, M.mul(M.unit(u), sign * step)); });
        molDone();
    }
    function arrangeApart() {
        const cs = components(); if (cs.length < 2) return;
        if (S.opt) S.opt.stop = true;
        pushHist(Float64Array.from(B.x));
        const GAP = 3, order = cs.slice().sort((a, b) => b.length - a.length), placed = [];
        order.forEach((c, k) => {
            if (k === 0 || c.every(i => S.lock.has(i))) { placed.push(...c); return; }
            const atoms = movable(c); if (!atoms.length) { placed.push(...c); return; }
            let u = M.sub(M.centroid(c.map(P)), M.centroid(placed.map(P)));
            if (M.norm(u) < 1e-6) { const a = (k * 2.39996); u = [Math.cos(a), Math.sin(a), 0.3]; }
            u = M.unit(u);
            const near = () => { let m = Infinity; c.forEach(i => placed.forEach(j => { m = Math.min(m, M.dist(P(i), P(j))); })); return m; };
            for (let it = 0; it < 400 && near() < GAP; it++) shiftAtoms(atoms, M.mul(u, 0.25));
            placed.push(...c);
        });
        molDone('Molecules spread apart (at least 3 Å between them)');
    }
    Object.assign(ACT_EXTRA, {
        'mol-pick': (b, ev) => { const c = components()[+b.dataset.k]; if (!c) return; if (!(ev && ev.shiftKey)) S.pick.clear(); c.forEach(i => S.pick.add(i)); afterPick(); },
        'mol-hide': b => { const c = components()[+b.dataset.k]; if (!c) return; syncHL(); const all = c.every(i => S.hide.has(i)); c.forEach(i => { if (all) S.hide.delete(i); else { S.hide.add(i); S.pick.delete(i); } }); afterPick(); },
        'mol-lock': b => { const c = components()[+b.dataset.k]; if (!c) return; syncHL(); const all = c.every(i => S.lock.has(i)); c.forEach(i => { if (all) S.lock.delete(i); else S.lock.add(i); }); renderCard(); },
        'mol-showall': () => { S.hide.clear(); afterPick(); },
        'mol-apart': () => spaceBy(1), 'mol-closer': () => spaceBy(-1),
        'mol-arrange': () => arrangeApart(),
        'mol-dist': () => {
            const two = pairAcross(); if (!two) return;
            const d = parseFloat(val('b3MolD')); if (!(d > 0.3)) { A.toast('Type a distance in Å', 'error'); return; }
            const cs = components(); let [a, b] = two;
            let c = movable(cs.find(x => x.includes(b)));
            if (!c.length) { [a, b] = [b, a]; c = movable(cs.find(x => x.includes(b))); }
            if (!c.length) { A.toast('Both molecules are locked', 'info'); return; }
            let u = M.sub(P(b), P(a)); if (M.norm(u) < 1e-6) u = [1, 0, 0];
            if (S.opt) S.opt.stop = true;
            pushHist(Float64Array.from(B.x));
            shiftAtoms(c, M.mul(M.unit(u), d - M.norm(M.sub(P(b), P(a)))));
            molDone(`Atoms ${a + 1}···${b + 1} set to ${d.toFixed(3)} Å`);
        }
    });

    /** Gaussian / ORCA input from the Builder: the molecules numbered as fragments, when asked for in the Molecules panel. */
    function fragInput(text, prog) {
        if (!S.fragOn || !B || !B.g || typeof text !== 'string') return text;
        const cs = components(); if (cs.length < 2) return text;
        const n = nAt(), fr = new Array(n); cs.forEach((c, k) => c.forEach(i => { fr[i] = k + 1; }));
        const L = text.split('\n'), isAtom = l => /^\s*[A-Z][a-z]?\s+[-+]?\d/.test(l);
        const label = (l, i, f) => l.replace(/^(\s*)([A-Z][a-z]?)(\s+)/, (m, sp, el, gap) => { const t = f(el, fr[i]); return sp + t + ' '.repeat(Math.max(1, gap.length + el.length - t.length)); });
        if (prog === 'orca') {
            const s0 = L.findIndex(l => /^\*\s*xyz\s/i.test(l)); if (s0 < 0) return text;
            for (let i = 0; i < n; i++) if (!isAtom(L[s0 + 1 + i] || '')) return text;
            for (let i = 0; i < n; i++) L[s0 + 1 + i] = label(L[s0 + 1 + i], i, (el, k) => `${el}(${k})`);
            return L.join('\n');
        }
        const r0 = L.findIndex(l => /^\s*#/.test(l)); if (r0 < 0) return text;
        const ci = L.findIndex((l, i) => i > r0 && /^\s*-?\d+\s+\d+\s*$/.test(l)); if (ci < 0) return text;
        for (let i = 0; i < n; i++) if (!isAtom(L[ci + 1 + i] || '')) return text;
        const [q, m] = L[ci].trim().split(/\s+/).map(Number);
        const per = cs.map(c => { const qc = compCharge(c), ne = c.reduce((s, i) => s + C.Z(B.g.atoms[i].el), 0) - qc; return [qc, ne % 2 ? 2 : 1]; });
        const dq = q - per.reduce((s, p) => s + p[0], 0); if (dq) { per[0][0] += dq; per[0][1] = ((cs[0].reduce((s, i) => s + C.Z(B.g.atoms[i].el), 0) - per[0][0]) % 2) ? 2 : 1; }
        if (!/counterpoise/i.test(L[r0])) L[r0] = L[r0].replace(/\s*$/, '') + ` counterpoise=${cs.length}`;
        L[ci] = `${q} ${m} ` + per.map(p => `${p[0]} ${p[1]}`).join(' ');
        for (let i = 0; i < n; i++) L[ci + 1 + i] = label(L[ci + 1 + i], i, (el, k) => `${el}(Fragment=${k})`);
        return L.join('\n');
    }

    // ------------------------------------------------------------------ Blender-style keys: G grab, R rotate, X / Y / Z, typed values
    function hintEl() {
        let h = $('#b3Hint');
        if (!h) { const wrap = $('.b3wrap'); if (!wrap) return null; h = doc.createElement('div'); h.id = 'b3Hint'; h.className = 'b3hint'; h.setAttribute('role', 'status'); wrap.appendChild(h); }
        return h;
    }
    function modalStart(kind) {
        if (!B.g) return;
        const atoms = movable(S.pick.size ? Array.from(S.pick) : B.g.atoms.map((_, i) => i));
        if (!atoms.length) { A.toast('These atoms are locked (Molecules panel)', 'info'); return; }
        if (S.opt) S.opt.stop = true;
        const x0 = Float64Array.from(B.x);
        S.modal = { kind, atoms, x0, c: M.centroid(atoms.map(P)), m0: [S.mx, S.my], axis: null, local: false, num: '' };
        modalUpdate();
    }
    function modalAxis(md) {
        if (!md.axis) return null;
        const k = 'xyz'.indexOf(md.axis);
        if (!md.local) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]][k];
        const X = md.atoms.map(i => [md.x0[3 * i], md.x0[3 * i + 1], md.x0[3 * i + 2]]);
        if (X.length < 2) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]][k];
        return M.unit(M.principalAxes(X, X.map(() => 1)).axes[k]);
    }
    function modalUpdate() {
        const md = S.modal; if (!md || !B.g) return;
        B.x = Float64Array.from(md.x0);
        const ax = modalAxis(md), num = md.num !== '' && md.num !== '-' ? parseFloat(md.num) : null;
        const dx = S.mx - md.m0[0], dy = S.my - md.m0[1];
        let text;
        if (md.kind === 'grab') {
            let d;
            if (ax) {
                let t = num;
                if (t === null) { const s = toScreen([md.c, M.add(md.c, ax)]); const v = [s[1][0] - s[0][0], s[1][1] - s[0][1]], L2 = v[0] * v[0] + v[1] * v[1]; t = L2 < 1e-6 ? 0 : (dx * v[0] + dy * v[1]) / L2; }
                d = M.mul(ax, t);
            } else d = num !== null ? [num, 0, 0] : screenDelta(md.c, dx, dy);
            shiftAtoms(md.atoms, d);
            text = `Move${ax ? ' along ' + md.axis + (md.local ? ' (own axis)' : '') : ''}: ${ax || num !== null ? (ax ? M.dot(d, ax) : d[0]).toFixed(3) + ' Å' : M.norm(d).toFixed(3) + ' Å'}`;
        } else {
            const tv = towardViewer(), axis = ax || tv;
            let ang;
            if (num !== null) ang = num * RAD;
            else { const sc = toScreen([md.c])[0], a0 = Math.atan2(md.m0[1] - sc[1], md.m0[0] - sc[0]), a1 = Math.atan2(S.my - sc[1], S.mx - sc[0]); let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; ang = -da * (ax ? (M.dot(ax, tv) < 0 ? -1 : 1) : 1); }
            const R = M.rotMat(axis, ang);
            md.atoms.forEach(i => { const p = M.add(md.c, M.mv(R, M.sub([md.x0[3 * i], md.x0[3 * i + 1], md.x0[3 * i + 2]], md.c))); B.x[3 * i] = p[0]; B.x[3 * i + 1] = p[1]; B.x[3 * i + 2] = p[2]; });
            text = `Rotate${ax ? ' about ' + md.axis + (md.local ? ' (own axis)' : '') : ' about the view axis'}: ${(ang / RAD).toFixed(1)}°`;
        }
        A.render3D(false);
        const h = hintEl(); if (h) { h.hidden = false; h.innerHTML = `<b>${esc(text)}</b>${md.num !== '' ? ` <span class="b3hn">${esc(md.num)}</span>` : ''}<small>X / Y / Z: axis (twice: own axis) · type a value · Enter or click: apply · Esc or right-click: cancel</small>`; }
    }
    function modalEnd(ok) {
        const md = S.modal; if (!md) return;
        S.modal = null;
        const h = $('#b3Hint'); if (h) h.hidden = true;
        if (!ok) { B.x = Float64Array.from(md.x0); A.render3D(false); return; }
        let moved = false; for (let k = 0; k < B.x.length; k++) if (Math.abs(B.x[k] - md.x0[k]) > 1e-9) { moved = true; break; }
        if (!moved) return;
        pushHist(md.x0);
        if (S.pick.size) md.atoms.forEach(i => S.fixed.add(i));
        B.dirty3d = true; B.editBase = null; A.render3D(false); A.updateAll(); renderCard();
        if (S.auto) relax({ silent: true });
    }
    function modalKey(e) {
        const md = S.modal, k = e.key;
        e.preventDefault(); e.stopPropagation();
        if (k === 'Escape') { modalEnd(false); return; }
        if (k === 'Enter' || k === ' ') { modalEnd(true); return; }
        const kl = k.toLowerCase();
        if (kl === 'x' || kl === 'y' || kl === 'z') {
            if (md.axis !== kl) { md.axis = kl; md.local = false; }
            else if (!md.local && md.atoms.length >= 2) md.local = true;
            else { md.axis = null; md.local = false; }
        } else if (/^[0-9]$/.test(k) || (k === '.' && !md.num.includes('.'))) md.num += k;
        else if (k === '-') md.num = md.num.startsWith('-') ? md.num.slice(1) : '-' + md.num;
        else if (k === 'Backspace') md.num = md.num.slice(0, -1);
        else if (kl === 'g' || kl === 'r') { const kind = kl === 'g' ? 'grab' : 'rot'; if (kind !== md.kind) { md.kind = kind; md.num = ''; } }
        else return;
        modalUpdate();
    }
    /** The view from the far side: the current view turned 180° about the screen's vertical axis. */
    function viewFlip() { const v = viewer(); if (!v) return; try { v.rotate(180, 'vy'); v.render(); } catch (e) { /* ignore */ } }
    function frameAtoms() {
        const v = viewer(); if (!v || !B.g) return;
        const list = (S.pick.size ? Array.from(S.pick) : B.g.atoms.map((_, i) => i)).filter(i => !isHidden(i));
        try { v.zoomTo(list.length && list.length < nAt() ? { index: list } : {}, 250); } catch (e) { /* ignore */ }
    }
    function midDrag(e) {
        const v = viewer(), d = S.mid; if (!v || !d) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
        if (!dx && !dy) return;
        try {
            if (d.pan || e.shiftKey) v.translate(dx, -dy);
            else { if (dx) v.rotate(dx * 0.5, 'vy'); if (dy) v.rotate(dy * 0.5, 'vx'); }
            v.render();
        } catch (err) { /* ignore */ }
    }
    /** Single keys over the 3D view (no Ctrl). Returns true when the key was used. */
    function viewKey(e) {
        if (e.ctrlKey || e.metaKey) return false;
        const k = e.key, kl = k.length === 1 ? k.toLowerCase() : k;
        if (kl === 't' && !e.altKey) { setFold(!S.fold); return true; }
        if (!B.g) return false;
        if (e.altKey) {
            if (kl === 'a') { S.pick.clear(); afterPick(); return true; }
            if (kl === 'h') { S.hide.clear(); afterPick(); return true; }
            return false;
        }
        if (kl === 'g') { modalStart('grab'); return true; }
        if (kl === 'r') { modalStart('rot'); return true; }
        if (kl === 'a') { B.g.atoms.forEach((_, i) => { if (shown(i)) S.pick.add(i); }); afterPick(); return true; }
        if (kl === 'l') { const hit = hitAtom(S.mx, S.my); if (hit < 0) return true; molOf(hit).forEach(i => S.pick.add(i)); afterPick(); return true; }
        if (kl === 'h') { if (!S.pick.size) return true; syncHL(); S.pick.forEach(i => S.hide.add(i)); S.pick.clear(); afterPick(); return true; }
        if (k === '.' || kl === 'f') { frameAtoms(); return true; }
        if (k === '1') { viewAlong('x'); return true; }
        if (k === '3') { viewAlong('y'); return true; }
        if (k === '7') { viewAlong('z'); return true; }
        if (k === '9') { viewFlip(); return true; }
        return false;
    }

    // ------------------------------------------------------------------ markup: tool pill, card, panels
    function pillHTML() {
        return `<button type="button" class="b3tog" data-fold title="Hide the 3D tools (T)" aria-label="Hide the 3D tools" aria-expanded="true">${ic('tools')}</button><span class="b3sep" aria-hidden="true"></span>` + TOOLS.map(t => `<button type="button" class="b3t${S.tool === t[0] ? ' on' : ''}" data-t3="${t[0]}" title="${esc(t[2])}" aria-label="${esc(t[1])}" aria-pressed="${S.tool === t[0]}">${ic(t[0])}<span>${t[1]}</span></button>`).join('');
    }
    function fragOptions(selKey) {
        const cats = [];
        const list = groupList();
        list.forEach(f => { if (!cats.includes(f.cat)) cats.push(f.cat); });
        const order = ['My fragments'].concat(cats.filter(c => c !== 'My fragments'));
        return order.filter(c => cats.includes(c)).map(c => `<optgroup label="${esc(c)}">${list.filter(f => f.cat === c).map(f => `<option value="${esc(f.key)}"${f.key === selKey ? ' selected' : ''}>${esc(f.label)}</option>`).join('')}</optgroup>`).join('');
    }
    const chk = (id, on, label, title) => `<label class="b3chk"${title ? ` title="${esc(title)}"` : ''}><input type="checkbox" id="${id}"${on ? ' checked' : ''}> ${label}</label>`;
    const btn = (x, label, title, cls) => `<button type="button" class="b3b${cls ? ' ' + cls : ''}" data-x="${x}"${title ? ` title="${esc(title)}"` : ''}>${label}</button>`;
    function cardBody() {
        const t = S.panel || S.tool, has = !!B.g;
        if (t === 'measure') {
            const n = B.sel.length;
            return `<p class="b3h">Click 2, 3 or 4 atoms for a bond, angle or dihedral, then set its value under <b>Edit geometry</b> (right panel).</p>
${chk('b3Smaller', S.smaller, 'Move the smaller side automatically', 'When you pick atoms, the side with fewer atoms is the one that moves')}
<div class="b3r">${btn('keep-sel', 'Keep as Gauge', 'Keep this distance / angle / dihedral on screen', n >= 2 ? '' : 'dis')}</div>`;
        }
        if (t === 'pick') {
            const els = has ? Array.from(new Set(B.g.atoms.map(a => a.el))) : [];
            return `<p class="b3h">Click atoms, or drag a loop around them (Shift-drag adds). Double-click selects a whole molecule. Alt-drag turns the view.</p>
<div class="b3n"><b>${S.pick.size}</b> atom${S.pick.size === 1 ? '' : 's'} selected</div>
<div class="b3r">${btn('pk-all', 'All')}${btn('pk-none', 'None')}${btn('pk-inv', 'Invert')}${btn('pk-mol', 'Whole Molecule', 'Add every atom bonded (through any path) to the selection')}${btn('pk-grow', '+1 Bond', 'Add the atoms one bond further')}</div>
<div class="b3r"><select id="b3PkEl" aria-label="Element">${els.map(e => `<option>${esc(e)}</option>`).join('')}</select>${btn('pk-el', 'Select Element')}</div>
<div class="b3r"><input type="text" id="b3PkNum" placeholder="Atom numbers: 1-5, 8" aria-label="Atom numbers" spellcheck="false">${btn('pk-num', 'Select')}</div>
<div class="b3r">${btn('pk-del', 'Delete', 'Delete the selected atoms (Del)', 'warn' + (S.pick.size ? '' : ' dis'))}${btn('frag-pick', 'Save as Fragment…', 'Save the selected atoms to My fragments. Pick one hydrogen too to choose where the fragment attaches', S.pick.size ? '' : 'dis')}</div>`;
        }
        if (t === 'move') {
            const nfx = S.fixed.size;
            return `<p class="b3h">Drag to move ${S.pick.size ? `the <b>${S.pick.size} selected atoms</b>` : '<b>everything</b> (pick atoms first to move only some)'}; Shift-drag rotates. Alt-drag turns the view.</p>
<div class="b3sub">Shift by</div>
<div class="b3r b3xyz"><label>x<input type="number" id="b3Tx" value="0" step="0.1"></label><label>y<input type="number" id="b3Ty" value="0" step="0.1"></label><label>z<input type="number" id="b3Tz" value="0" step="0.1"></label><span class="b3u">Å</span>${btn('mv-t', 'Apply')}</div>
<div class="b3sub">Rotate by</div>
<div class="b3r b3xyz"><input type="number" id="b3Ra" value="90" step="5" aria-label="Angle"><span class="b3u">°</span><select id="b3Rax" aria-label="Axis"><option value="x">about x</option><option value="y">about y</option><option value="z" selected>about z</option><option value="v">about the view axis</option></select></div>
<div class="b3r b3xyz"><select id="b3Rc" aria-label="Centre"><option value="sel">through the selection centre</option><option value="o">through the origin</option><option value="atom">through atom</option></select><input type="number" id="b3Ratom" min="1" step="1" value="1" aria-label="Atom number" class="b3num">${btn('mv-r', 'Apply')}</div>
<div class="b3r">${btn('mv-centre', 'Centre at Origin', 'Move the centre of the structure to (0, 0, 0)')}${btn('mv-axes', 'Principal Axes → x, y, z', 'Turn the structure so that its principal axes lie along x, y and z')}</div>
<div class="b3r"><span class="b3l">View along</span>${btn('va-x', 'x')}${btn('va-y', 'y')}${btn('va-z', 'z')}</div>
${nfx ? `<p class="b3h">${nfx} moved atom${nfx === 1 ? ' stays' : 's stay'} in place when the structure is relaxed. ${btn('mv-free', 'Release')}</p>` : ''}`;
        }
        if (t === 'build') {
            const f = fragByKey(S.frag);
            const hint = S.kind === 'el'
                ? `Click a hydrogen to replace it with <b>${S.el}</b>, a heavy atom to change it into ${S.el} (click an atom that is already ${S.el}, or Alt-click, to grow a new ${S.el} on it), or empty space to place one.`
                : `Click a hydrogen, or an atom that has one, to attach <b>${esc(f ? f.label : '')}</b> in its place; click empty space to place it on its own.`;
            const mine = S.frags.map(fr => `<div class="b3fr"><button type="button" class="b3b${S.kind === 'frag' && S.frag === 'u:' + fr.id ? ' on' : ''}" data-x="fr-use" data-id="${esc(fr.id)}" title="${esc(fr.smiles)}">${esc(fr.name)}</button><code>${esc(fr.smiles)}</code><button type="button" class="b3i" data-x="fr-att" data-id="${esc(fr.id)}" title="Choose the attachment atom">⚓</button><button type="button" class="b3i" data-x="fr-del" data-id="${esc(fr.id)}" title="Remove">✕</button></div>`).join('');
            return `<div class="b3r b3els">${BUILD_EL.map(e => `<button type="button" class="b3e${S.kind === 'el' && S.el === e ? ' on' : ''}" data-x="el" data-el="${e}">${e}</button>`).join('')}<select id="b3ElMore" aria-label="Other element" title="Other element"><option value="">More…</option>${Object.keys(C.ELEMENTS).filter(e => !BUILD_EL.includes(e)).sort((p, q) => C.Z(p) - C.Z(q)).map(e => `<option${S.kind === 'el' && S.el === e ? ' selected' : ''}>${e}</option>`).join('')}</select></div>
<div class="b3r"><span class="b3l">Fragment</span><select id="b3Frag" class="${S.kind === 'frag' ? 'on' : ''}" aria-label="Fragment">${fragOptions(S.frag)}</select></div>
<p class="b3h">${hint}</p>
<div class="b3r">${btn('add-h', 'Add Hydrogens', 'Fill every open valence with hydrogens', has ? '' : 'dis')}${btn('relax', 'Relax', 'Relax the structure with MMFF94s, or the built-in force field for metals and when moved atoms stay put', has ? '' : 'dis')}</div>
${chk('b3Auto', S.auto, 'Auto-optimise while editing', 'Relax the structure after every edit (MMFF94s, or the built-in force field for metals); Undo takes back the edit and the relaxation together')}
<button type="button" class="b3sub b3tog" data-x="fr-tog" aria-expanded="${S.frOpen ? 'true' : 'false'}">My Fragments${S.frags.length ? ` (${S.frags.length})` : ''}<span>${S.frOpen ? '▾' : '▸'}</span></button>${S.frOpen ? `${mine || '<p class="b3h">None yet. Save one from SMILES, from atoms picked in 3D, or from a selection in the drawing.</p>'}
<div class="b3r b3fadd"><input type="text" id="b3FrName" placeholder="Name" aria-label="Fragment name" spellcheck="false"><input type="text" id="b3FrSmi" placeholder="SMILES, attaching atom first" aria-label="Fragment SMILES" spellcheck="false">${btn('fr-add', 'Add')}</div>` : ''}`;
        }
        if (t === 'link') {
            const seg = (x, v, cur, label) => `<button type="button" class="b3b${cur === v ? ' on' : ''}" data-x="${x}" data-v="${v}">${label}</button>`;
            return `<div class="b3r b3seg">${seg('ord', 1, S.order, 'Single')}${seg('ord', 2, S.order, 'Double')}${seg('ord', 3, S.order, 'Triple')}</div>
<div class="b3r b3seg">${seg('lmode', 'bond', S.linkMode, 'Bond')}${seg('lmode', 'break', S.linkMode, 'Break')}</div>
<p class="b3h">Click two atoms to ${S.linkMode === 'break' ? 'break the bond between them' : 'bond them, or to change their bond order'}. ${S.linkMode === 'break' ? '' : 'Alt-click the second atom to break a bond instead. '}Hydrogens are added or removed to keep valences.${S.pend.length ? ` First atom: <b>${B.g.atoms[S.pend[0]].el}${S.pend[0] + 1}</b>.` : ''}</p>
${chk('b3Auto', S.auto, 'Auto-optimise while editing')}`;
        }
        if (t === 'gauge') {
            const n = S.pend.length, kind = n === 2 ? 'distance' : n === 3 ? 'angle' : n === 4 ? 'dihedral' : '';
            const rows = S.mon.map((m, k) => `<div class="b3mon"><span title="${esc(monLabel(m))}">${esc(monLabel(m))}</span><input type="number" data-mon="${k}" step="${m.atoms.length === 2 ? 0.01 : 1}" value="${monValue(m).toFixed(m.atoms.length === 2 ? 3 : 1)}" aria-label="Value"><span class="b3u">${m.atoms.length === 2 ? 'Å' : '°'}</span><button type="button" class="b3i" data-x="mon-del" data-k="${k}" title="Remove">✕</button></div>`).join('');
            return `<p class="b3h">Click 2, 3 or 4 atoms, then Keep. Type a new value to move the smaller side.</p>
<div class="b3n">${n ? S.pend.map(i => B.g.atoms[i].el + (i + 1)).join(' – ') : 'No atoms picked'}</div>
<div class="b3r">${btn('mon-add', kind ? 'Keep ' + kind : 'Keep', '', kind ? '' : 'dis')}${btn('mon-clr', 'Clear Picks', '', n ? '' : 'dis')}</div>
${rows ? '<div class="b3sub">On screen</div>' + rows + `<div class="b3r">${btn('mon-all', 'Remove All')}</div>` : ''}`;
        }
        if (t === 'coords') {
            if (!has) return '<p class="b3h">Draw or open a molecule first, or paste coordinates (element x y z per line) here and Apply.</p><textarea id="b3Co" class="b3co" spellcheck="false"></textarea><div class="b3r">' + btn('co-apply', 'Apply') + '</div>';
            const seg = v => `<button type="button" class="b3b${S.coordTab === v[0] ? ' on' : ''}" data-x="co-tab" data-v="${v[0]}">${v[1]}</button>`;
            let body;
            if (S.coordTab === 'table') body = `<div class="b3tbl"><table><thead><tr><th>#</th><th></th><th>x</th><th>y</th><th>z</th></tr></thead><tbody>${B.g.atoms.map((a, i) => { const p = P(i); return `<tr><td>${i + 1}</td><td>${esc(a.el)}</td>${p.map((v, k) => `<td><input type="number" step="0.01" data-ti="${i}" data-tk="${k}" value="${v.toFixed(4)}"></td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`;
            else body = `<textarea id="b3Co" class="b3co" spellcheck="false" aria-label="Coordinates">${esc(S.coordText !== null ? S.coordText : S.coordTab === 'zmat' ? zmText() : xyzText())}</textarea>`;
            return `<div class="b3r b3seg">${[['xyz', 'XYZ'], ['zmat', 'Z-matrix'], ['table', 'Table']].map(seg).join('')}</div>${body}
<div class="b3r">${btn('co-apply', 'Apply', 'Apply the edited coordinates (one undo step)', 'pri')}${btn('co-copy', 'Copy')}${btn('co-revert', 'Revert', 'Back to the coordinates on screen')}</div>
<p class="b3h">${S.coordTab === 'zmat' ? 'Atom, then bonded atom and distance (Å), angle atom and angle, dihedral atom and dihedral (°); atoms numbered from 1.' : 'Same atoms in the same order move in place; added or removed lines rebuild the structure. Gaussian and ORCA geometry lines are accepted.'}</p>`;
        }
        if (t === 'sym') {
            if (!has) return '<p class="b3h">Draw or open a molecule first.</p>';
            if (!S.sym || S.symX !== xSig()) detectSym();
            const sym = S.sym;
            const list = sym ? sym.elements.map(e => `<label class="b3chk"><input type="checkbox" data-sym="${esc(elKey(e))}"${S.symShow.has(elKey(e)) ? ' checked' : ''}> ${esc(e.label)}</label>`).join('') : '';
            return `<div class="b3r"><span class="b3l">Tolerance</span><select id="b3Tol"><option value="0.03"${S.tol === 0.03 ? ' selected' : ''}>Tight (0.03 Å)</option><option value="0.1"${S.tol === 0.1 ? ' selected' : ''}>Normal (0.1 Å)</option><option value="0.3"${S.tol === 0.3 ? ' selected' : ''}>Loose (0.3 Å)</option></select></div>
<div class="b3pg">${sym ? esc(sym.name) : '–'}${sym && sym.order ? `<small>order ${sym.order}</small>` : ''}</div>
${list ? `<div class="b3sub">Elements <span class="b3lnk">${btn('sym-all', 'Show All')}${btn('sym-none', 'None')}</span></div><div class="b3syl">${list}</div>` : ''}
<div class="b3r">${btn('sym-snap', 'Symmetrise', 'Snap the coordinates to the exact point group (one undo step)', 'pri')}${btn('sym-re', 'Detect Again')}</div>
<p class="b3h">Symmetrise averages each atom over the group's operations, so a nearly symmetric structure becomes exactly ${sym ? esc(sym.name) : 'symmetric'} (useful before a frequency or TS job).</p>`;
        }
        if (t === 'layers') {
            const rows = S.layers.map((L, k) => `<div class="b3ly"><label class="b3chk"><input type="checkbox" data-lv="${k}"${L.vis ? ' checked' : ''}> <span title="${esc(L.name)}">${esc(L.name)}</span></label>
<div class="b3r"><input type="range" min="0.1" max="1" step="0.05" value="${L.op}" data-lo="${k}" aria-label="Opacity" title="Opacity"><select data-lt="${k}" aria-label="Colour">${LAYER_TINTS.map(c => `<option value="${c[0]}"${L.tint === c[0] ? ' selected' : ''}>${c[1]}</option>`).join('')}</select></div>
<div class="b3r"><span class="b3rm">${L.rmsd !== null ? `RMSD <b>${L.rmsd.toFixed(3)} Å</b> <small>${esc(L.note)}</small>` : esc(L.note || '')}</span>${btn('ly-align', 'Align', 'Superpose this layer on the structure and give the RMSD')}<button type="button" class="b3i" data-x="ly-del" data-k="${k}" title="Remove">✕</button></div></div>`.replace('data-x="ly-align"', `data-x="ly-align" data-k="${k}"`)).join('');
            return `<div class="b3r">${btn('ly-file', 'Add File…', 'Open structures as layers (.xyz with several frames and .sdf give one layer per structure)')}${btn('ly-snap', 'Copy Current', 'Keep the structure as it is now as a layer, to compare after editing', has ? '' : 'dis')}${btn('ly-conf', 'Conformers', 'Add the generated conformers as layers', B.confs && B.confs.length > 1 ? '' : 'dis')}</div>
<div class="b3r"><span class="b3l">Align on</span><select id="b3Al"><option value="h"${S.heavyAlign ? ' selected' : ''}>heavy atoms</option><option value="a"${S.heavyAlign ? '' : ' selected'}>all atoms</option></select>${btn('ly-alignall', 'Align All', '', S.layers.length && has ? '' : 'dis')}</div>
${rows || '<p class="b3h">Overlay conformers, optimisation frames or structures from other programs, superpose them and compare (RMSD). Atoms listed in another order are matched through the bonds.</p>'}`;
        }
        if (t === 'mols') return molsBody();
        return '';
    }
    const TITLES = { measure: 'Measure', pick: 'Pick', move: 'Move', build: 'Build', link: 'Link', gauge: 'Gauge', coords: 'Coordinates', sym: 'Symmetry', layers: 'Layers', mols: 'Molecules' };
    function renderCard() {
        const card = $('#b3Card'); if (!card || !B) return;
        const t = S.panel || S.tool;
        const canUndo = B.hist && B.hist.length, canRedo = S.redo.length && S.redoAt === B.hist.length;
        card.innerHTML = `<div class="b3ch"><b>${TITLES[t]}</b><span class="grow"></span>
<button type="button" class="b3i" data-x="undo" title="Undo the last 3D edit (Ctrl+Z over the 3D view)"${canUndo ? '' : ' disabled'}>${ic('undo')}</button><button type="button" class="b3i" data-x="redo" title="Redo (Ctrl+Y over the 3D view)"${canRedo ? '' : ' disabled'}>${ic('redo')}</button>
<button type="button" class="b3i" data-x="min" title="${S.min ? 'Show' : 'Hide'} the controls" aria-label="${S.min ? 'Show' : 'Hide'} the controls">${S.min ? '▾' : '▴'}</button>${S.panel ? '<button type="button" class="b3i" data-x="close" title="Close" aria-label="Close">✕</button>' : ''}</div>
${S.min ? '' : `<div class="b3cb">${cardBody()}</div>`}`;
        card.hidden = false;
        $$('#b3Pill .b3t').forEach(b => { const on = b.dataset.t3 === S.tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
        $$('.b3bar [data-x3]').forEach(b => b.setAttribute('aria-pressed', String(S.panel === b.dataset.x3)));
        const h = host(); if (h) h.dataset.t3 = S.tool;
    }
    function refreshValues() {
        $$('#b3Card [data-mon]').forEach(inp => { if (doc.activeElement === inp) return; const m = S.mon[+inp.dataset.mon]; if (m && B.g) inp.value = monValue(m).toFixed(m.atoms.length === 2 ? 3 : 1); });
    }

    // ------------------------------------------------------------------ card actions
    function setTool(t) {
        if (S.opt && t !== S.tool) { /* an animation keeps going */ }
        S.tool = t; S.panel = null; S.pend = []; S.min = false;
        S.ver++; if (B.g) A.render3D(false); renderCard();
    }
    function undo() {
        if (!B.hist.length) return;
        if (S.opt) S.opt.stop = true;
        const h = B.hist.pop();
        const state = h instanceof Float64Array ? Float64Array.from(B.x) : snapshot();
        if (h instanceof Float64Array) { if (h.length !== B.x.length) { A.toast('Nothing to undo here', 'info'); return; } B.x = Float64Array.from(h); }
        else restore(h);
        S.redo.push(state); S.redoAt = B.hist.length;
        B.editBase = null; A.render3D(false); A.updateAll(); renderCard();
    }
    function redo() {
        if (!S.redo.length || S.redoAt !== B.hist.length) return;
        const h = S.redo.pop();
        B.hist.push(h instanceof Float64Array ? Float64Array.from(B.x) : snapshot());
        if (h instanceof Float64Array) B.x = Float64Array.from(h); else restore(h);
        S.redoAt = B.hist.length;
        B.editBase = null; A.render3D(false); A.updateAll(); renderCard();
    }
    const val = id => { const e = $('#' + id); return e ? e.value : ''; };
    const ACT = {
        undo, redo,
        min: () => { S.min = !S.min; renderCard(); },
        close: () => { S.panel = null; S.ver++; renderCard(); if (B.g) A.render3D(false); },
        'keep-sel': () => { if (B.sel.length < 2) return; S.mon.push({ atoms: B.sel.slice() }); S.ver++; A.render3D(false); A.toast('Kept on screen (Gauge tool lists it)', 'success'); },
        'pk-all': () => { if (!B.g) return; B.g.atoms.forEach((_, i) => { if (shown(i)) S.pick.add(i); }); afterPick(); },
        'pk-none': () => { S.pick.clear(); afterPick(); },
        'pk-inv': () => { if (!B.g) return; const n = new Set(); B.g.atoms.forEach((_, i) => { if (!S.pick.has(i) && shown(i)) n.add(i); }); S.pick = n; afterPick(); },
        'pk-mol': () => { if (!B.g) return; Array.from(S.pick).forEach(i => molOf(i).forEach(j => S.pick.add(j))); afterPick(); },
        'pk-grow': () => { if (!B.g) return; Array.from(S.pick).forEach(i => B.g.adj[i].forEach(j => S.pick.add(j))); afterPick(); },
        'pk-el': () => { const el = val('b3PkEl'); if (!B.g || !el) return; B.g.atoms.forEach((a, i) => { if (a.el === el) S.pick.add(i); }); afterPick(); },
        'pk-num': () => { const s = parseNumbers(val('b3PkNum')); if (!s.size) { A.toast('Type atom numbers such as 1-5, 8', 'error'); return; } s.forEach(i => S.pick.add(i)); afterPick(); },
        'pk-del': () => deletePicked(),
        'frag-pick': () => fragFromPicked(),
        'mv-t': () => { const d = ['b3Tx', 'b3Ty', 'b3Tz'].map(id => parseFloat(val(id)) || 0); if (!d.some(Boolean)) return; moveAtoms(p => M.add(p, d), `Shifted by (${d.map(v => v.toFixed(2)).join(', ')}) Å`); },
        'mv-r': () => {
            if (!B.g) return;
            const ang = parseFloat(val('b3Ra')) || 0; if (!ang) return;
            const ax = val('b3Rax'), cen = val('b3Rc');
            const axis = ax === 'x' ? [1, 0, 0] : ax === 'y' ? [0, 1, 0] : ax === 'z' ? [0, 0, 1] : towardViewer();
            const atoms = S.pick.size ? Array.from(S.pick) : B.g.atoms.map((_, i) => i);
            let c = [0, 0, 0];
            if (cen === 'sel') c = M.centroid(atoms.map(P));
            else if (cen === 'atom') { const k = parseInt(val('b3Ratom'), 10) - 1; if (!(k >= 0 && k < nAt())) { A.toast('No such atom', 'error'); return; } c = P(k); }
            const R = M.rotMat(axis, ang * RAD);
            moveAtoms(p => M.add(c, M.mv(R, M.sub(p, c))), `Rotated ${ang}° ${ax === 'v' ? 'about the view axis' : 'about ' + ax}`);
        },
        'mv-centre': () => { if (!B.g) return; const saved = S.pick; S.pick = new Set(); const c = M.centroid(B.g.atoms.map((_, i) => P(i))); moveAtoms(p => M.sub(p, c), 'Centred at the origin'); S.pick = saved; renderCard(); },
        'mv-axes': () => {
            if (!B.g) return;
            const X = B.g.atoms.map((_, i) => P(i)), w = B.g.atoms.map(a => C.Z(a.el) * 2 || 1);
            const pa = M.principalAxes(X, w);
            let R = pa.axes.map(v => v.slice());   // rows: new x, y, z
            if (M.det3(R) < 0) R[2] = M.mul(R[2], -1);
            const saved = S.pick; S.pick = new Set();
            moveAtoms(p => M.mv(R, M.sub(p, pa.centre)), 'Principal axes turned onto x, y and z (centre at the origin)');
            S.pick = saved; renderCard();
            if (B.viewer) { B.viewer.zoomTo(); B.viewer.render(); }
        },
        'va-x': () => viewAlong('x'), 'va-y': () => viewAlong('y'), 'va-z': () => viewAlong('z'),
        'mv-free': () => { S.fixed.clear(); renderCard(); },
        el: b => { S.kind = 'el'; S.el = b.dataset.el; renderCard(); },
        'add-h': () => { if (!B.g) return; let n0 = nAt(); edit(s => { s.atoms.forEach((a, i) => { if (i < n0) fixH(s, i, 'add'); }); if (s.atoms.length === n0) return 'Every atom already has its hydrogens.'; }); },
        relax: () => { if (!B.g) return; pushHist(Float64Array.from(B.x)); relax({}); },
        'fr-use': b => { S.kind = 'frag'; S.frag = 'u:' + b.dataset.id; renderCard(); },
        'fr-del': b => { const f = S.frags.find(x => x.id === b.dataset.id); if (!f || !root.confirm(`Remove "${f.name}" from My fragments?`)) return; S.frags = S.frags.filter(x => x !== f); if (S.frag === 'u:' + f.id) S.frag = 'g:0'; saveFrags(); renderCard(); },
        'fr-att': b => setAttach(b.dataset.id),
        'fr-add': () => {
            const smi = val('b3FrSmi').trim(), name = val('b3FrName').trim();
            if (!smi) { A.toast('Type the SMILES of the fragment (the attaching atom first)', 'error'); return; }
            try { const id = addFrag(name || smi, smi); S.kind = 'frag'; S.frag = 'u:' + id; renderCard(); A.toast(`Saved "${name || smi}" to My fragments`, 'success'); } catch (err) { A.toast('Not a valid SMILES: ' + err.message, 'error'); }
        },
        ord: b => { S.order = +b.dataset.v; renderCard(); },
        lmode: b => { S.linkMode = b.dataset.v; S.pend = []; S.ver++; if (B.g) A.render3D(false); renderCard(); },
        'mon-add': () => { if (S.pend.length < 2) return; S.mon.push({ atoms: S.pend.slice() }); S.pend = []; S.ver++; A.render3D(false); renderCard(); },
        'mon-clr': () => { S.pend = []; S.ver++; A.render3D(false); renderCard(); },
        'mon-del': b => { S.mon.splice(+b.dataset.k, 1); S.ver++; A.render3D(false); renderCard(); },
        'mon-all': () => { S.mon = []; S.ver++; A.render3D(false); renderCard(); },
        'fr-tog': () => { S.frOpen = !S.frOpen; renderCard(); },
        'co-tab': b => { S.coordTab = b.dataset.v; S.coordText = null; renderCard(); },
        'co-copy': () => { const t = $('#b3Co') ? $('#b3Co').value : xyzText(); A.copy(t, 'Coordinates copied'); },
        'co-revert': () => { S.coordText = null; renderCard(); },
        'co-apply': () => {
            try {
                if (S.coordTab === 'table' && B.g) {
                    const X = B.g.atoms.map((_, i) => P(i));
                    $$('#b3Card [data-ti]').forEach(inp => { const v = parseFloat(inp.value); if (Number.isFinite(v)) X[+inp.dataset.ti][+inp.dataset.tk] = v; });
                    applyCoords(B.g.atoms.map(a => ({ el: a.el })), X);
                } else if (S.coordTab === 'zmat' && B.g) {
                    const r = M.parseZMatrix($('#b3Co').value);
                    applyCoords(r.atoms, r.P, 'zmat');
                } else {
                    const r = parseCoordLines($('#b3Co').value);
                    applyCoords(r.atoms, r.X);
                }
                S.coordText = null; renderCard();
            } catch (err) { A.toast(err.message, 'error'); }
        },
        'sym-all': () => { if (S.sym) S.sym.elements.forEach(e => S.symShow.add(elKey(e))); S.ver++; A.render3D(false); renderCard(); },
        'sym-none': () => { S.symShow.clear(); S.ver++; A.render3D(false); renderCard(); },
        'sym-snap': () => symmetrise(),
        'sym-re': () => { detectSym(); renderCard(); A.render3D(false); },
        'ly-file': () => { const f = $('#b3LyFile'); if (f) { f.value = ''; f.click(); } },
        'ly-snap': () => { if (!B.g) return; addLayer('Snapshot ' + (S.layers.length + 1), B.g.atoms.map(a => ({ el: a.el })), B.g.atoms.map((_, i) => P(i)), B.g.bonds.map(b => ({ a: b.a, b: b.b, order: b.order }))); S.ver++; A.render3D(false); renderCard(); },
        'ly-conf': () => {
            if (!B.confs || B.confs.length < 2) return;
            B.confs.forEach((x, k) => { if (k === B.confIdx) return; addLayer('Conformer ' + (k + 1), B.g.atoms.map(a => ({ el: a.el })), B.g.atoms.map((_, i) => [x[3 * i], x[3 * i + 1], x[3 * i + 2]]), B.g.bonds.map(b => ({ a: b.a, b: b.b, order: b.order }))); });
            S.layers.forEach(alignLayer); S.ver++; A.render3D(false); renderCard();
        },
        'ly-align': b => { const L = S.layers[+b.dataset.k]; if (!L) return; alignLayer(L); S.ver++; A.render3D(false); renderCard(); },
        'ly-alignall': () => { S.layers.forEach(alignLayer); S.ver++; A.render3D(false); renderCard(); },
        'ly-del': b => { S.layers.splice(+b.dataset.k, 1); S.ver++; A.render3D(false); renderCard(); },
        'pc-go': () => pubchem(false), 'pc-add': () => pubchem(true)
    };
    Object.assign(ACT, ACT_EXTRA);

    // ------------------------------------------------------------------ wiring
    const inBuilder = () => { const a = $('#app'); return a && a.dataset.mode === 'builder'; };
    function bindCard() {
        const card = $('#b3Card');
        card.addEventListener('click', e => {
            const b = e.target.closest('[data-x]');
            if (!b || b.disabled || b.classList.contains('dis')) return;
            const f = ACT[b.dataset.x]; if (f) f(b, e);
        });
        card.addEventListener('change', e => {
            const t = e.target;
            if (t.id === 'b3Smaller') { S.smaller = t.checked; if (S.smaller) chooseSmaller(); }
            else if (t.id === 'b3FragOn') { S.fragOn = t.checked; A.updateAll(); renderCard(); }
            else if (t.id === 'b3MolStep') { const v = parseFloat(t.value); if (v > 0) S.molStep = Math.min(20, v); }
            else if (t.id === 'b3Auto') { S.auto = t.checked; if (S.auto && B.g) A.toast('Auto-optimise is on: the structure relaxes after each edit', 'info'); }
            else if (t.id === 'b3Frag') { S.kind = 'frag'; S.frag = t.value; renderCard(); }
            else if (t.id === 'b3ElMore') { if (t.value) { S.kind = 'el'; S.el = t.value; renderCard(); } }
            else if (t.id === 'b3Tol') { S.tol = parseFloat(t.value) || 0.1; detectSym(); renderCard(); A.render3D(false); }
            else if (t.dataset.sym) { if (t.checked) S.symShow.add(t.dataset.sym); else S.symShow.delete(t.dataset.sym); S.ver++; A.render3D(false); }
            else if (t.id === 'b3Al') { S.heavyAlign = t.value === 'h'; }
            else if (t.dataset.lv !== undefined) { S.layers[+t.dataset.lv].vis = t.checked; S.ver++; A.render3D(false); }
            else if (t.dataset.lt !== undefined) { S.layers[+t.dataset.lt].tint = t.value; S.ver++; A.render3D(false); }
            else if (t.dataset.mon !== undefined) { const v = parseFloat(t.value), m = S.mon[+t.dataset.mon]; if (m && Number.isFinite(v)) setMonitor(m, v); }
        });
        card.addEventListener('input', e => {
            const t = e.target;
            if (t.dataset.lo !== undefined) { S.layers[+t.dataset.lo].op = parseFloat(t.value); S.ver++; A.render3D(false); }
            else if (t.id === 'b3Co') S.coordText = t.value;
        });
        card.addEventListener('keydown', e => {
            if (e.key !== 'Enter') return;
            const t = e.target;
            if (t.id === 'b3PkNum') ACT['pk-num']();
            else if (t.id === 'b3FrSmi' || t.id === 'b3FrName') ACT['fr-add']();
            else if (/^b3T[xyz]$/.test(t.id)) ACT['mv-t']();
            else if (t.id === 'b3Ra') ACT['mv-r']();
            else if (t.id === 'b3MolD') ACT['mol-dist']();
            else return;
            e.preventDefault();
        });
    }
    function chooseSmaller() {
        const t = { 2: 'bond', 3: 'angle', 4: 'dihedral' }[B.sel.length];
        if (!t || !B.g) return;
        const side = smallerSide(t, B.sel);
        if (side !== B.side) { B.side = side; B.editBase = null; A.render3D(false); if (A.updateEditPanel) A.updateEditPanel(); }
    }
    function init(api) {
        if (A) return;
        A = api; B = api.B; C = NS.chem; E = NS.embed; F = NS.formats;
        if (!M || !C || !E) return;
        loadFrags();
        const wrap = $('.b3wrap'); if (!wrap) return;
        const pill = doc.createElement('div'); pill.className = 'b3pill'; pill.id = 'b3Pill'; pill.setAttribute('role', 'toolbar'); pill.setAttribute('aria-label', '3D tools'); pill.innerHTML = pillHTML();
        const card = doc.createElement('div'); card.className = 'b3card'; card.id = 'b3Card'; card.setAttribute('aria-label', '3D tool controls');
        const lasso = doc.createElementNS('http://www.w3.org/2000/svg', 'svg'); lasso.setAttribute('class', 'b3lasso'); lasso.id = 'b3Lasso';
        wrap.appendChild(pill); wrap.appendChild(card); wrap.appendChild(lasso);
        pill.addEventListener('click', e => { if (e.target.closest('[data-fold]')) { setFold(!S.fold); return; } const b = e.target.closest('[data-t3]'); if (b) { if (S.fold) setFold(false); setTool(b.dataset.t3); } });
        try { S.fold = root.localStorage.getItem(FOLD_KEY) === '1'; } catch (e) { S.fold = false; }
        applyFold();
        bindCard();
        // 3D tool bar: Coordinates, Symmetry, Layers
        const bar = $('.b3bar');
        if (bar) {
            const g = doc.createElement('span'); g.className = 'b3g';
            g.innerHTML = '<button type="button" class="vf-b" data-x3="coords" aria-pressed="false" title="Coordinates: the structure as XYZ, a Z-matrix or a table; edit and apply">Coordinates</button><button type="button" class="vf-b" data-x3="sym" aria-pressed="false" title="Symmetry: point group, symmetry elements, symmetrise">Symmetry</button><button type="button" class="vf-b" data-x3="layers" aria-pressed="false" title="Layers: overlay other structures or conformers, align them and compare (RMSD)">Layers</button><button type="button" class="vf-b" data-x3="mols" aria-pressed="false" title="Molecules: each separate molecule or ion; pick, hide, lock, space them and number them as fragments">Molecules</button>';
            bar.appendChild(g);
            g.addEventListener('click', e => { const b = e.target.closest('[data-x3]'); if (!b) return; S.panel = S.panel === b.dataset.x3 ? null : b.dataset.x3; if (S.panel && S.fold) setFold(false); S.min = false; S.coordText = null; if (S.panel === 'sym') detectSym(); S.ver++; renderCard(); if (B.g) A.render3D(false); });
        }
        const file = doc.createElement('input'); file.type = 'file'; file.id = 'b3LyFile'; file.hidden = true; file.multiple = true; doc.body.appendChild(file);
        file.addEventListener('change', () => {
            Array.from(file.files || []).forEach(fl => {
                const r = new root.FileReader();
                r.onload = () => {
                    try { const frames = splitFrames(fl.name, String(r.result)); frames.forEach((fr, k) => addLayer(frames.length > 1 ? `${fl.name} ${k + 1}` : fl.name, fr.atoms, fr.X, fr.bonds)); if (B.g) S.layers.slice(-frames.length).forEach(alignLayer); S.ver++; A.render3D(false); renderCard(); A.toast(`Added ${frames.length} layer${frames.length === 1 ? '' : 's'} from ${fl.name}`, 'success'); }
                    catch (err) { A.toast(`Could not add ${fl.name}: ${err.message}`, 'error'); }
                };
                r.readAsText(fl);
            });
        });
        const h = host();
        h.addEventListener('mousedown', onDown, true);
        h.addEventListener('dblclick', onDbl, true);
        root.addEventListener('mousemove', onMove);
        root.addEventListener('mouseup', onUp, true);
        wrap.addEventListener('mouseenter', () => { S.hover3d = true; });
        wrap.addEventListener('mouseleave', () => { S.hover3d = false; });
        h.addEventListener('contextmenu', e => { if (S.modal) e.preventDefault(); }, true);
        doc.addEventListener('keydown', e => {
            if (!inBuilder()) return;
            if (S.modal) { modalKey(e); return; }
            if (!S.hover3d) return;
            const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
            if (viewKey(e)) { e.preventDefault(); e.stopPropagation(); return; }
            const mod = e.ctrlKey || e.metaKey;
            if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); undo(); }
            else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); e.stopPropagation(); redo(); }
            else if (!mod && (e.key === 'Delete' || e.key === 'Backspace') && S.pick.size) { e.preventDefault(); deletePicked(); }
            else if (e.key === 'Escape' && (S.pick.size || S.pend.length)) { S.pick.clear(); S.pend = []; afterPick(); }
        }, true);
        // PubChem in the SMILES dialog
        const form = $('#bSmilesForm');
        if (form) {
            const btns = form.querySelector('.dlg-btns');
            const box = doc.createElement('div'); box.className = 'b3pc';
            box.innerHTML = `<label class="df2">…or a name or CAS number, from PubChem<input type="text" id="b3Name" autocomplete="off" spellcheck="false" placeholder="ibuprofen, 50-78-2"></label>
<div class="b3r"><button type="button" class="btn" data-x="pc-go">Search PubChem</button><button type="button" class="btn" data-x="pc-add" title="Add it beside what is drawn">Add to the Drawing</button></div>
<p class="dlg-p b3pcmsg" id="b3PcMsg" hidden></p>`;
            form.insertBefore(box, btns);
            box.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b && ACT[b.dataset.x]) ACT[b.dataset.x](b); });
            $('#b3Name').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); pubchem(false); } });
            const sb = $('#bHdr [data-b=smiles]'); if (sb) sb.title = 'Import a structure from a SMILES string, or look one up by name or CAS number (PubChem)';
        }
        // 2D selection bar: save as fragment
        const bar2 = $('#bSelBar');
        if (bar2) {
            const b = doc.createElement('button'); b.type = 'button'; b.className = 'bi'; b.dataset.x = 'frag-sk'; b.title = 'Save the selection to My fragments (it attaches where it was cut from the drawing)'; b.textContent = 'Save as fragment';
            const del = bar2.querySelector('[data-b=sel-del]'); bar2.insertBefore(b, del);
            b.addEventListener('click', fragFromSketchSel);
        }
        refreshGroupSelects();
        renderCard();
    }

    /** Ctrl+V in the Builder: coordinate lines (or a Gaussian / ORCA geometry block) become 3D atoms. */
    function pasteCoords(text) {
        const t = String(text || '').trim();
        if (!t || !A) return false;
        const lines = t.split(/\r?\n/).filter(l => l.trim());
        const coordLines = lines.filter(l => /^\s*[A-Za-z]{1,2}\d*(\([^)]*\))?\s+(-?\d+\s+)?[-+]?\d*\.\d+\s+[-+]?\d*\.\d+\s+[-+]?\d*\.\d+/.test(l));
        if (!coordLines.length || coordLines.length < Math.max(1, lines.length - 3)) return false;
        let r;
        try { r = parseCoordLines(t); } catch (e) { return false; }
        if (!B.g) { applyCoords(r.atoms, r.X); return true; }
        // beside what is there, selected
        const X0 = B.g.atoms.map((_, i) => P(i)), xmax = Math.max(...X0.map(p => p[0])), c = M.centroid(r.X), xmin = Math.min(...r.X.map(p => p[0]));
        const shift = [xmax + 2.5 - xmin, M.centroid(X0)[1] - c[1], M.centroid(X0)[2] - c[2]];
        const n0 = nAt();
        edit(s => {
            const off = s.atoms.length;
            r.atoms.forEach((a, k) => { s.atoms.push({ el: a.el, charge: 0, radical: 0 }); s.X.push(M.add(r.X[k], shift)); });
            M.assignOrders(r.atoms, r.X, M.bondsFrom(r.atoms, r.X)).forEach(b => s.bonds.push({ a: b.a + off, b: b.b + off, order: b.order }));
        }, { pick: s => s.atoms.map((_, i) => i).filter(i => i >= n0), relax: false });
        A.toast(`Pasted ${r.atoms.length} atoms beside the structure (selected; Move tool shifts them)`, 'success');
        return true;
    }
    function fileLoaded(name, text, kind) {
        S.orig = (kind === 'gin' || kind === 'oin') ? { kind, text: String(text), name, ext: (/(\.[A-Za-z0-9]+)$/.exec(name) || ['', kind === 'gin' ? '.gjf' : '.inp'])[1] } : null;
    }
    function saveOptions(sel) {
        const old = sel.querySelector('#bSaveOrig'); if (old) old.remove();
        if (!S.orig) return;
        const og = doc.createElement('optgroup'); og.id = 'bSaveOrig'; og.label = 'Opened file';
        og.innerHTML = `<option value="orig">${esc(S.orig.name)} with this structure (route, settings and other sections kept)</option>`;
        sel.insertBefore(og, sel.firstChild);
    }

    NS.builder3d = {
        init, decorate, pubDeco, sig, restore, pasteCoords, fileLoaded, saveOptions, origFile, userSmiles,
        onPick: () => S.tool !== 'measure',
        afterMeasurePick: () => { if (S.smaller) chooseSmaller(); if (S.tool === 'measure') renderCard(); },
        isHidden, fragInput, comps: components,
        state: S, _edit: edit, _towardViewer: () => towardViewer(), _setTool: setTool, _undo: undo, _redo: redo, _act: ACT, _parseCoordLines: parseCoordLines, _relax: relax
    };
})(typeof window !== 'undefined' ? window : globalThis);
