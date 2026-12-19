/*
 * LogiDFT Builder - MMFF94s geometry optimisation through OpenChemLib (BSD-3-Clause, js/vendor/openchemlib).
 *
 * The library (about 1 MB) and its MMFF94 tables are loaded from this site the first time the Builder optimises,
 * so nothing is fetched from elsewhere and it keeps working offline once loaded.  MMFF94s has parameters for
 * organic molecules only (H C N O F Si P S Cl Br I).  For anything else (metals, boron, radicals ...) check()
 * says why, and the Builder uses its own built-in force field instead.
 * Atom order is kept: the Builder's graph is copied with heavy atoms first and hydrogens last, and mapped back.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const C = NS.chem || (typeof require !== 'undefined' ? require('./chem.js') : null);
    const E = () => NS.embed || (typeof require !== 'undefined' ? require('./embed.js') : null);

    const LIB = 'js/vendor/openchemlib/openchemlib.js';
    const TABLES = 'js/vendor/openchemlib/mmff94-resources.json';
    const OK_EL = new Set(['H', 'C', 'N', 'O', 'F', 'Si', 'P', 'S', 'Cl', 'Br', 'I']);
    const TABLE = 'MMFF94s';

    let OCL = null, loading = null;
    // the site root: the page's address, or two folders up from this worker script (js/logidft/)
    const siteBase = () => root.document ? root.document.baseURI : new URL('../../', root.location.href).href;

    /** Loads OpenChemLib and the MMFF94 tables once; resolves to the library. */
    function load() {
        if (OCL) return Promise.resolve(OCL);
        if (loading) return loading;
        const base = siteBase();
        loading = import(new URL(LIB, base).href).then(async mod => {
            const lib = mod.default || mod;
            const r = await root.fetch(new URL(TABLES, base).href);
            if (!r.ok) throw new Error('MMFF94 tables not found (' + r.status + ')');
            lib.Resources.register(await r.text());
            OCL = lib;
            return lib;
        }).catch(err => { loading = null; throw err; });
        return loading;
    }
    const ready = () => !!OCL;

    /** Can MMFF94s describe this molecule?  {ok:true} or {ok:false, why:'Pd'} with a short reason. */
    function check(g) {
        if (!g || !g.atoms.length) return { ok: false, why: 'no atoms' };
        const bad = [...new Set(g.atoms.map(a => a.el).filter(el => !OK_EL.has(el)))];
        if (bad.length) return { ok: false, why: bad.join(', ') };
        if (g.atoms.some(a => a.radical)) return { ok: false, why: 'radicals' };
        if (g.bonds.some(b => !(b.order >= 1 && b.order <= 3))) return { ok: false, why: 'unusual bonds' };
        return { ok: true };
    }

    // Builder graph + coordinates -> OpenChemLib molecule with 3D coordinates, and the atom order map.
    function toMolecule(g, x) {
        const n = g.atoms.length;
        const order = [];
        g.atoms.forEach((a, i) => { if (a.el !== 'H') order.push(i); });
        g.atoms.forEach((a, i) => { if (a.el === 'H') order.push(i); });
        const pos = new Int32Array(n); order.forEach((i, k) => { pos[i] = k; });
        const M = OCL.Molecule;
        const mol = new M(n, g.bonds.length);
        order.forEach(i => {
            const a = g.atoms[i], k = mol.addAtom(C.Z(a.el));
            mol.setAtomX(k, x[3 * i]); mol.setAtomY(k, x[3 * i + 1]); mol.setAtomZ(k, x[3 * i + 2]);
            if (a.charge) mol.setAtomCharge(k, a.charge);
        });
        g.bonds.forEach(b => {
            const k = mol.addBond(pos[b.a], pos[b.b]);
            mol.setBondType(k, b.order === 3 ? M.cBondTypeTriple : b.order === 2 ? M.cBondTypeDouble : M.cBondTypeSingle);
        });
        mol.ensureHelperArrays(M.cHelperRings);
        // the library may reorder atoms (hydrogens to the end): make sure it did not, by element and position
        if (mol.getAllAtoms() !== n) throw new Error('atom count changed');
        for (let k = 0; k < n; k++) {
            const i = order[k];
            if (mol.getAtomicNo(k) !== C.Z(g.atoms[i].el) || Math.abs(mol.getAtomX(k) - x[3 * i]) > 1e-9 || Math.abs(mol.getAtomZ(k) - x[3 * i + 2]) > 1e-9) throw new Error('atom order changed');
        }
        return { mol, order };
    }
    function readBack(mol, order, x) {
        const out = Float64Array.from(x);
        order.forEach((i, k) => { out[3 * i] = mol.getAtomX(k); out[3 * i + 1] = mol.getAtomY(k); out[3 * i + 2] = mol.getAtomZ(k); });
        return out;
    }
    function forceField(mol) {
        try { return new OCL.ForceFieldMMFF94(mol, TABLE); }
        catch (err) {
            const m = String((err && err.message) || err);
            const at = /atom (\d+)/.exec(m);
            throw new Error(at ? 'MMFF94s could not type an atom' : 'MMFF94s could not be set up');
        }
    }

    /** MMFF94s energy (kcal/mol) of a geometry, without moving it. */
    function energy(g, x) {
        const { mol } = toMolecule(g, x);
        return forceField(mol).getTotalEnergy();
    }

    /** Local MMFF94s minimisation from x.  Returns {x, E0, E}. */
    function minimize(g, x, opts) {
        opts = opts || {};
        const { mol, order } = toMolecule(g, x);
        const ff = forceField(mol);
        const E0 = ff.getTotalEnergy();
        ff.minimise({ maxIts: opts.maxIts || 4000, gradTol: opts.gradTol || 1e-4, funcTol: opts.funcTol || 1e-6 });
        const E = ff.getTotalEnergy();
        if (!Number.isFinite(E)) throw new Error('MMFF94s minimisation failed');
        return { x: readBack(mol, order, x), E0, E };
    }

    /**
     * Global search: minimise the current geometry, then try torsion changes about rotatable bonds and keep the
     * lowest MMFF94s minimum that kept every stereocentre.  Runs in short slices so the page stays responsive;
     * onProgress(done, total) is called between slices.  Resolves to {x, E0, E, tried, improved}.
     */
    function optimizeConformer(g, x0, opts) {
        opts = opts || {};
        const EM = E();
        const R = EM.buildRestraints(g, x0);
        const first = minimize(g, x0);
        let best = first.x, bestE = first.E;
        const rot = EM.rotatableBonds(g);
        const tries = rot.length ? (opts.tries || Math.min(40, 6 + 4 * rot.length)) : 0;
        const rnd = EM.rng32((opts.seed || 1) * 977 + 29);
        const pool = [best];
        const budget = opts.budgetMs || 6000, t0 = Date.now();
        let t = 0;
        return new Promise(resolve => {
            const finish = () => resolve({ x: best, E0: first.E0, E: bestE, Efirst: first.E, tried: t });
            const slice = () => {
                const ts = Date.now();
                while (t < tries && Date.now() - ts < 60) {
                    t++;
                    const x = Float64Array.from(pool[Math.floor(rnd() * pool.length)]);
                    const k = 1 + Math.floor(rnd() * Math.min(3, rot.length));
                    for (let q = 0; q < k; q++) {
                        const b = rot[Math.floor(rnd() * rot.length)];
                        const mover = EM.sideOf(g, b.b, b.a, b.b);
                        if (mover.has(b.a)) continue;
                        EM.rotateAbout(x, Array.from(mover), [x[3 * b.a], x[3 * b.a + 1], x[3 * b.a + 2]], [x[3 * b.b] - x[3 * b.a], x[3 * b.b + 1] - x[3 * b.a + 1], x[3 * b.b + 2] - x[3 * b.a + 2]], (60 + rnd() * 240) * Math.PI / 180);
                    }
                    let r;
                    try { r = minimize(g, x, { maxIts: 2000 }); } catch (e) { continue; }
                    if (!EM.chiralOK(R, r.x)) continue;
                    if (r.E < bestE - 1e-3) { best = r.x; bestE = r.E; pool.push(r.x); }
                }
                if (opts.onProgress) opts.onProgress(t, tries);
                if (t >= tries || Date.now() - t0 > budget) finish(); else root.setTimeout(slice, 0);
            };
            if (!tries) finish(); else root.setTimeout(slice, 0);
        });
    }

    // ------------------------------------------------------------------ background worker (page side)
    // The minimisation runs in js/logidft/mmff-worker.js so the page never freezes, even for 100+ atoms.
    // run('min' | 'search', g, x, opts) -> Promise of the result.  A job marked replace:true cancels an unfinished
    // replaceable job (a newer edit makes it stale).  Without workers it runs here instead.
    let worker = null, busy = null, seq = 0, warm = false;
    const pending = new Map();
    function startWorker() {
        const w = new root.Worker(new URL('js/logidft/mmff-worker.js?v=1', siteBase()).href);
        w.onmessage = e => {
            const d = e.data || {}, job = pending.get(d.id); if (!job) return;
            if (d.progress) { if (job.onProgress) job.onProgress(d.done, d.total); return; }
            pending.delete(d.id); if (busy === job) busy = pending.size ? pending.values().next().value : null;
            if (d.ok) { warm = true; const r = d.r; r.x = Float64Array.from(r.x); job.resolve(r); } else job.reject(new Error(d.msg || 'MMFF94s failed'));
        };
        w.onerror = e => { e.preventDefault && e.preventDefault(); stopWorker(new Error('MMFF94s worker failed')); };
        return w;
    }
    function stopWorker(err) {
        if (worker) worker.terminate();
        worker = null; busy = null;
        pending.forEach(j => j.reject(err)); pending.clear();
    }
    // the graph is plain data (atoms, bonds, rings, hybridisation); cached helpers (_D ...) are rebuilt in the worker
    const graphData = g => Object.fromEntries(Object.entries(g).filter(([k]) => k[0] !== '_'));
    function run(op, g, x, opts) {
        opts = opts || {};
        if (!root.Worker || !root.document) {   // no workers: same work on this thread
            return load().then(() => op === 'min' ? minimize(g, x, opts) : optimizeConformer(g, x, opts)).then(r => { warm = true; return r; });
        }
        if (opts.replace && busy && busy.replace) {
            // drop the unfinished, now stale job; jobs queued behind it go to a fresh worker
            const stale = busy, rest = [...pending.entries()].filter(([, j]) => j !== stale);
            worker.terminate(); worker = null; busy = null; pending.clear();
            stale.reject(new Error('superseded'));
            worker = startWorker();
            rest.forEach(([id, j]) => { pending.set(id, j); busy = busy || j; worker.postMessage(j.msg); });
        }
        if (!worker) worker = startWorker();
        const id = ++seq;
        return new Promise((resolve, reject) => {
            const msg = { id, op, g: graphData(g), x: Array.from(x), opts: { seed: opts.seed, maxIts: opts.maxIts, tries: opts.tries, budgetMs: opts.budgetMs } };
            const job = { resolve, reject, replace: !!opts.replace, onProgress: opts.onProgress, msg };
            pending.set(id, job); if (!busy) busy = job;
            worker.postMessage(msg);
        });
    }
    const isWarm = () => warm || !!OCL;

    NS.mmff = { load, ready, isWarm, check, energy, minimize, optimizeConformer, run, TABLE, _setLib: lib => { OCL = lib; } };
    if (typeof module !== 'undefined' && module.exports) module.exports = NS.mmff;
})(typeof window !== 'undefined' ? window : globalThis);
