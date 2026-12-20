/*
 * LogiDFT Job Doctor - TS guess from two structures (Int1 -> Int2) with automatic atom matching.
 *
 * Gaussian QST2/QST3, ORCA NEB-TS and any interpolation pair atom k of the reactant with atom k of the product, so the
 * two structures must list the same atom in the same place.  Built separately, they rarely do.  matchAtoms() finds
 * which atom of Int2 is which atom of Int1:
 *   1. bonding environments (element, then neighbours out to three bonds) recognise the parts the reaction leaves alone;
 *   2. atoms with a unique, identical environment in both anchor a 3D superposition (Kabsch);
 *   3. principle of minimum chemical distance: per element, an optimal assignment (Hungarian algorithm) as a start,
 *      then swaps of same-element atoms that change fewer bonds (random restarts), distance after superposition
 *      breaking ties; hydrogens follow the atom they are bonded to;
 *   4. atoms whose environment changed or that move far are flagged, so the user can confirm or correct them.
 * guessTS() then builds a TS guess by IDPP interpolation (image-dependent pair potential, Smidstrup et al.,
 * J. Chem. Phys. 2014, 140, 214106), taken where the forming and breaking bonds are closest to typical TS lengths.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const JD = (NS.JD = NS.JD || {});
    const M = () => NS.molmath;
    const P3 = a => [a.x, a.y, a.z];
    const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

    // ------------------------------------------------------------------ bonding environments
    function adjacency(atoms) {
        const adj = atoms.map(() => []);
        JD.aqmeBonds(atoms).forEach(k => { const [i, j] = k.split('-').map(Number); adj[i].push(j); adj[j].push(i); });
        return adj;
    }
    /** Environment labels at depth 0..D, comparable between the two structures (shared dictionary). */
    function envLabels(A, adjA, B, adjB, D) {
        const dict = new Map(), id = s => { if (!dict.has(s)) dict.set(s, dict.size); return dict.get(s); };
        let la = A.map(a => id(a.el)), lb = B.map(a => id(a.el));
        const out = { a: [la], b: [lb] };
        for (let d = 1; d <= D; d++) {
            const step = (L, adj, atoms) => atoms.map((a, i) => id(L[i] + ':' + adj[i].map(j => L[j]).sort((x, y) => x - y).join(',')));
            la = step(la, adjA, A); lb = step(lb, adjB, B);
            out.a.push(la); out.b.push(lb);
        }
        return out;
    }
    const depthOf = (lab, i, j) => { let d = -1; for (let k = 0; k < lab.a.length; k++) { if (lab.a[k][i] === lab.b[k][j]) d = k; else break; } return d; };

    // ------------------------------------------------------------------ optimal assignment (Hungarian algorithm)
    /** cost: n x n array; returns col[i] for each row i minimising the total cost. */
    function hungarian(cost) {
        const n = cost.length, INF = 1e18;
        const u = new Float64Array(n + 1), v = new Float64Array(n + 1), p = new Int32Array(n + 1), way = new Int32Array(n + 1);
        for (let i = 1; i <= n; i++) {
            p[0] = i; let j0 = 0;
            const minv = new Float64Array(n + 1).fill(INF), used = new Uint8Array(n + 1);
            do {
                used[j0] = 1; const i0 = p[j0]; let delta = INF, j1 = 0;
                for (let j = 1; j <= n; j++) if (!used[j]) {
                    const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
                    if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
                    if (minv[j] < delta) { delta = minv[j]; j1 = j; }
                }
                for (let j = 0; j <= n; j++) { if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta; }
                j0 = j1;
            } while (p[j0] !== 0);
            do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
        }
        const col = new Array(n);
        for (let j = 1; j <= n; j++) col[p[j] - 1] = j - 1;
        return col;
    }

    // ------------------------------------------------------------------ superposition
    function fit(pa, pb) {   // R, t taking pb onto pa
        const k = M().kabsch(pa, pb);
        return { R: k.R, t: k.t };
    }
    const apply = (T, p) => { const m = M(); return m.add(m.mv(T.R, p), T.t); };

    // ------------------------------------------------------------------ the matching
    /**
     * A, B: [{el, x, y, z}] (Int1 and Int2).  Returns {ok, reason, map (A index -> B index), B2 (B in A's order, superposed
     * on A), rows [{i, j, depth, moved, flag}], formed, broken (pairs of A indices), rmsd, sameOrder}.
     * fixed: optional {A index: B index} pairs set by the user.
     *
     * Principle of minimum chemical distance: of all ways to pair the atoms, the one that changes the fewest bonds is
     * taken (heavy atoms: swaps of same-element atoms from a good start, with random restarts); among equally good
     * pairings, the one with the smallest movement after superposition.  Hydrogens then follow their heavy atom.
     */
    function matchAtoms(A, B, fixed, mine) {
        const comp = X => X.map(a => a.el).sort().join(',');
        if (A.length > JD.MAX_MATCH_ATOMS) return { ok: false, reason: `Too many atoms (${A.length}); automatic matching handles up to ${JD.MAX_MATCH_ATOMS}.` };
        const finite = X => X.every(a => a && isFinite(a.x) && isFinite(a.y) && isFinite(a.z));
        if (!finite(A) || !finite(B)) return { ok: false, reason: 'A structure has missing or invalid coordinates.' };
        if (!A.length || A.length !== B.length || comp(A) !== comp(B)) return { ok: false, reason: `The two structures do not have the same atoms (${A.length} and ${B.length}${A.length === B.length ? ', different elements' : ''}).` };
        const n = A.length, pa = A.map(P3), pb = B.map(P3);
        const adjA = adjacency(A), adjB = adjacency(B), D = 3;
        const lab = envLabels(A, adjA, B, adjB, D);
        const lock = fixed || {};
        for (const [i, j] of Object.entries(lock)) if (!A[i] || !B[j] || A[i].el !== B[j].el) return { ok: false, reason: `Atom ${+i + 1} of Int1 cannot be atom ${+j + 1} of Int2 (different elements).` };
        const HA = A.map((a, i) => i).filter(i => A[i].el !== 'H'), HB = B.map((b, j) => j).filter(j => B[j].el !== 'H');
        const isEdgeB = new Set(); adjB.forEach((l, j) => l.forEach(k => isEdgeB.add(j * n + k)));
        const edgeB = (x, y) => isEdgeB.has(x * n + y);
        const heavyAdjA = adjA.map((l, i) => l.filter(k => A[k].el !== 'H'));
        const nEB = HB.reduce((s, j) => s + adjB[j].filter(k => B[k].el !== 'H').length, 0) / 2;
        const nEA = HA.reduce((s, i) => s + heavyAdjA[i].length, 0) / 2;
        // superposition from the current heavy-atom pairing (atoms whose bonds are kept weigh most)
        const fitFrom = p => {
            const use = HA.filter(i => p[i] >= 0);
            if (use.length < 3) { const m = M(), ca = m.centroid(pa), cb = m.centroid(pb); return { R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: m.sub(ca, cb) }; }
            const w = use.map(i => (heavyAdjA[i].every(k => edgeB(p[i], p[k])) ? 1 : 0.2));
            const k = M().kabsch(use.map(i => pa[i]), use.map(i => pb[p[i]]), w);
            return { R: k.R, t: k.t };
        };
        // bonds kept between heavy atoms under pairing p
        const kept = p => { let c = 0; HA.forEach(i => heavyAdjA[i].forEach(k => { if (k > i && edgeB(p[i], p[k])) c++; })); return c; };
        const keptAt = (p, i) => heavyAdjA[i].reduce((c, k) => c + (edgeB(p[i], p[k]) ? 1 : 0), 0);
        // hydrogens on each heavy atom: every H that changes its heavy atom breaks one bond and makes another
        const nHA = A.map((a, i) => adjA[i].filter(k => A[k].el === 'H').length), nHB = B.map((b, j) => adjB[j].filter(k => B[k].el === 'H').length);
        const hDiff = p => HA.reduce((s2, i) => s2 + Math.abs(nHA[i] - nHB[p[i]]), 0);
        // 1. start: per element, environment similarity (and distance if there are anchors)
        let p = new Array(n).fill(-1);
        const els = [...new Set(HA.map(i => A[i].el))];
        let T0 = null;
        {
            const count = L => { const c = new Map(); L.forEach(v => c.set(v, (c.get(v) || 0) + 1)); return c; };
            for (let d = D; d >= 1 && !T0; d--) {
                const ca = count(lab.a[d]), cb = count(lab.b[d]), anchors = [];
                HA.forEach(i => { if (ca.get(lab.a[d][i]) !== 1) return; const j = lab.b[d].indexOf(lab.a[d][i]); if (j >= 0 && cb.get(lab.b[d][j]) === 1) anchors.push([i, j]); });
                if (anchors.length >= 3) T0 = fit(anchors.map(([i]) => pa[i]), anchors.map(([, j]) => pb[j]));
            }
        }
        const pbT0 = T0 ? pb.map(q => apply(T0, q)) : null;
        els.forEach(el => {
            const I = HA.filter(i => A[i].el === el), J = HB.filter(j => B[j].el === el);
            const cost = I.map(i => J.map(j => {
                if (lock[i] !== undefined) return lock[i] === j ? 0 : 1e6;
                if (Object.values(lock).includes(j)) return 1e6;
                return (D - depthOf(lab, i, j)) * 2 + (pbT0 ? d3(pa[i], pbT0[j]) * 0.3 : 0);
            }));
            const col = hungarian(cost);
            I.forEach((i, k) => { p[i] = J[col[k]]; });
        });
        // 2. improve by swaps of same-element heavy atoms: fewest bond changes, then least movement
        const groups = els.map(el => HA.filter(i => A[i].el === el && lock[i] === undefined)).filter(g => g.length > 1);
        const geo = (p2, T) => HA.reduce((s, i) => s + d3(pa[i], apply(T, pb[p2[i]])), 0);
        const score = (p2, T) => (nEA + nEB - 2 * kept(p2) + hDiff(p2)) * 1000 + geo(p2, T);
        const descend = (p2, bondOnly) => {
            if (bondOnly) {   // fewest bond changes only: equal moves are not taken, so each start keeps its own pairing
                let improved = true, rounds = 0;
                while (improved && rounds++ < 80) {
                    improved = false;
                    for (const g of groups) for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) {
                        const i = g[a], k = g[b];
                        const local = () => 2 * (keptAt(p2, i) + keptAt(p2, k) - (heavyAdjA[i].includes(k) && edgeB(p2[i], p2[k]) ? 1 : 0)) - Math.abs(nHA[i] - nHB[p2[i]]) - Math.abs(nHA[k] - nHB[p2[k]]);
                        const before = local(); [p2[i], p2[k]] = [p2[k], p2[i]];
                        if (local() > before) improved = true; else [p2[i], p2[k]] = [p2[k], p2[i]];
                    }
                }
                return { p: p2, s: score(p2, fitFrom(p2)) };
            }
            let T = fitFrom(p2), cur = score(p2, T), improved = true, rounds = 0;
            while (improved && rounds++ < 60) {
                improved = false;
                for (const g of groups) for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) {
                    const i = g[a], k = g[b];
                    const local = () => 2 * (keptAt(p2, i) + keptAt(p2, k) - (heavyAdjA[i].includes(k) && edgeB(p2[i], p2[k]) ? 1 : 0)) - Math.abs(nHA[i] - nHB[p2[i]]) - Math.abs(nHA[k] - nHB[p2[k]]);
                    const before = local();
                    [p2[i], p2[k]] = [p2[k], p2[i]];
                    const after = local();
                    if (after > before) { cur = score(p2, T); improved = true; continue; }
                    if (after === before) { const s2 = score(p2, T); if (s2 < cur - 1e-6) { cur = s2; improved = true; continue; } }
                    [p2[i], p2[k]] = [p2[k], p2[i]];
                }
                const T2 = fitFrom(p2), s3 = score(p2, T2);
                if (s3 < cur - 1e-6) { T = T2; cur = s3; improved = true; } else T = T2;
            }
            return { p: p2, s: score(p2, fitFrom(p2)) };
        };
        // which heavy-atom bonds a pairing changes, as a key (Int1 numbering)
        const changeKey = p2 => {
            const inv = new Map(); HA.forEach(i => inv.set(p2[i], i));
            const out = [];
            HA.forEach(i => heavyAdjA[i].forEach(k => { if (k > i && !edgeB(p2[i], p2[k])) out.push('-' + i + '_' + k); }));
            HB.forEach(j => adjB[j].forEach(l => { if (l > j && B[l].el !== 'H') { const i = inv.get(j), k = inv.get(l); if (!heavyAdjA[i].includes(k)) out.push('+' + Math.min(i, k) + '_' + Math.max(i, k)); } }));
            HA.forEach(i => { if (nHA[i] !== nHB[p2[i]]) out.push('h' + i + ':' + (nHB[p2[i]] - nHA[i])); });
            return out.sort().join(' ');
        };
        const bondCost = c => Math.round((c.s - (c.s % 1000)) / 1000);
        const pool = new Map();
        const keep = c => { const key = changeKey(c.p), old = pool.get(key); if (!old || c.s < old.s) pool.set(key, { p: c.p.slice(), s: c.s, key }); };
        // a start that follows the bonds: from atoms that are unique in both, walk outward pairing neighbours with
        // neighbours (keeps chains and rings threaded the right way; plain swaps cannot untangle a crossed chain)
        const growStart = () => {
            const q = new Array(n).fill(-1), usedB = new Set(), queue = [];
            Object.entries(lock).forEach(([i, j]) => { if (A[i].el !== 'H') { q[i] = j; usedB.add(j); queue.push([+i, j]); } });
            const heavyAdjB = adjB.map(l => l.filter(k => B[k].el !== 'H'));
            const seedPairs = () => {
                for (let d = D; d >= 0; d--) {
                    const ca = new Map(), cb = new Map();
                    HA.forEach(i => { if (q[i] < 0) ca.set(lab.a[d][i], (ca.get(lab.a[d][i]) || 0) + 1); });
                    HB.forEach(j => { if (!usedB.has(j)) cb.set(lab.b[d][j], (cb.get(lab.b[d][j]) || 0) + 1); });
                    for (const i of HA) { if (q[i] >= 0 || ca.get(lab.a[d][i]) !== 1) continue; const j = HB.find(x => !usedB.has(x) && lab.b[d][x] === lab.a[d][i]); if (j !== undefined && cb.get(lab.b[d][j]) === 1) return [i, j]; }
                }
                return null;
            };
            for (let guard = 0; guard < n; guard++) {
                if (!queue.length) { const sp = seedPairs(); if (!sp) break; q[sp[0]] = sp[1]; usedB.add(sp[1]); queue.push(sp); }
                while (queue.length) {
                    const [a, b] = queue.shift();
                    const na = heavyAdjA[a].filter(k => q[k] < 0), nb = heavyAdjB[b].filter(k => !usedB.has(k));
                    if (!na.length || !nb.length) continue;
                    const m = Math.max(na.length, nb.length);
                    const cost = Array.from({ length: m }, (_, x) => Array.from({ length: m }, (_, y) => {
                        if (x >= na.length || y >= nb.length) return 50;
                        const i = na[x], j = nb[y]; if (A[i].el !== B[j].el) return 1e5;
                        return (D - depthOf(lab, i, j)) + Math.abs(nHA[i] - nHB[j]) * 0.5;
                    }));
                    const col = hungarian(cost);
                    na.forEach((i, x) => { const y = col[x]; if (y < nb.length && cost[x][y] < 1e4) { q[i] = nb[y]; usedB.add(nb[y]); queue.push([i, nb[y]]); } });
                }
            }
            // whatever is left (atoms of the reacting centre, or with no unique start): per element, environment then distance
            const T = fitFrom(q), pbT = pb.map(v => apply(T, v));
            els.forEach(el => {
                const I = HA.filter(i => A[i].el === el && q[i] < 0), J = HB.filter(j => B[j].el === el && !usedB.has(j));
                if (!I.length) return;
                const col = hungarian(I.map(i => J.map(j => (D - depthOf(lab, i, j)) * 2 + d3(pa[i], pbT[j]) * 0.3)));
                I.forEach((i, k) => { q[i] = J[col[k]]; });
            });
            return q;
        };
        // explore: the bond-following start, the environment start and many random starts, each brought to its fewest
        // bond changes and kept
        let seed = 12345; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        keep(descend(growStart(), true));
        keep(descend(p.slice(), true));
        const t0 = Date.now();
        for (let r = 0; r < 200 && groups.length && Date.now() - t0 < 2500; r++) {
            const q = p.slice();
            groups.forEach(g => { for (let k = g.length - 1; k > 0; k--) { const m2 = Math.floor(rnd() * (k + 1)); [q[g[k]], q[g[m2]]] = [q[g[m2]], q[g[k]]]; } });
            keep(descend(q, true));
        }
        // the default: among the fewest-change pairings, the one that moves the atoms least, polished with distance
        const fewest = Math.min(...[...pool.values()].map(bondCost));
        let best = [...pool.values()].filter(c => bondCost(c) === fewest).sort((a, b) => a.s - b.s)[0];
        const polished = descend(best.p.slice(), false);
        if (bondCost(polished) === fewest) { keep(polished); best = polished; }
        // other pairings that change just as few bonds (a real ambiguity: only the user, or the geometry, can decide)
        const minCost = bondCost(best);
        const others = [...pool.values()].filter(c => c.key !== changeKey(best.p) && bondCost(c) === minCost).sort((a, b) => a.s - b.s).slice(0, 4);
        p = best.p;
        const res = finish(p);
        res.alternatives = others.map(c => { const r2 = finish(c.p.slice()); return { map: r2.map, formed: r2.formed, broken: r2.broken, rmsd: r2.rmsd }; })
            .filter((r2, k, arr) => !(r2.formed.length === res.formed.length && r2.broken.length === res.broken.length && JSON.stringify(r2.formed) === JSON.stringify(res.formed) && JSON.stringify(r2.broken) === JSON.stringify(res.broken)) && arr.findIndex(x => JSON.stringify([x.formed, x.broken]) === JSON.stringify([r2.formed, r2.broken])) === k);
        return res;

        function finish(p) {
        // 3. hydrogens: on the heavy atom they were on, else nearest after the superposition
        let T = fitFrom(p);
        const IH = A.map((a, i) => i).filter(i => A[i].el === 'H'), JH = B.map((b, j) => j).filter(j => B[j].el === 'H');
        if (IH.length) {
            const pbT = pb.map(q => apply(T, q));
            const parA = i => adjA[i].find(k => A[k].el !== 'H'), parB = j => adjB[j].find(k => B[k].el !== 'H');
            const cost = IH.map(i => JH.map(j => {
                if (lock[i] !== undefined) return lock[i] === j ? 0 : 1e6;
                if (Object.values(lock).includes(j)) return 1e6;
                const a = parA(i), b = parB(j);
                return (a !== undefined && b !== undefined && p[a] === b ? 0 : 50) + d3(pa[i], pbT[j]);
            }));
            const col = hungarian(cost);
            IH.forEach((i, k) => { p[i] = JH[col[k]]; });
        }
        const map = p;
        T = fitFrom(map);
        const pbT = pb.map(q => apply(T, q));
        const B2 = A.map((a, i) => { const q = pbT[map[i]]; return { el: a.el, x: q[0], y: q[1], z: q[2] }; });
        // which bonds change (in Int1's numbering)
        const bA = JD.aqmeBonds(A), bB = JD.aqmeBonds(B2);
        // H...H contacts are not bonds here (two hydrogens of neighbouring molecules can come close in a complex)
        const real = k => { const [i, j] = k.split('-').map(Number); return !(A[i].el === 'H' && A[j].el === 'H'); };
        const formed = [...bB].filter(k => !bA.has(k) && real(k)).map(k => k.split('-').map(Number));
        const broken = [...bA].filter(k => !bB.has(k) && real(k)).map(k => k.split('-').map(Number));
        const reacting = new Set([].concat(...formed, ...broken));
        const rows = A.map((a, i) => {
            const j = map[i], dep = depthOf(lab, i, j), moved = d3(pa[i], pbT[j]);
            let flag = '';
            if (lock[i] !== undefined && (!mine || mine.has(i))) flag = 'set by you';
            else if (reacting.has(i)) flag = 'reacting';
            else if (moved > 2.5) flag = 'moves far';
            return { i, j, depth: dep, moved, flag };
        });
        let s = 0; rows.forEach(r => { s += r.moved * r.moved; });
        const sameOrder = map.every((j, i) => j === i);
        return { ok: true, map, B2, rows, formed, broken, rmsd: Math.sqrt(s / n), sameOrder };
        }
    }
    /** The result of matchAtoms for a pairing given in full (an alternative the user chose): every pair locked. */
    function matchWithMap(A, B, map, mine) {
        const fixed = {}; map.forEach((j, i) => { fixed[i] = j; });
        return matchAtoms(A, B, fixed, mine || new Set());
    }

    // ------------------------------------------------------------------ TS guess by IDPP interpolation
    /** One IDPP image at fraction t between A and B2 (same order, superposed): steepest descent on the pair potential. */
    function idpp(A, B2, t, pins) {
        const n = A.length, pa = A.map(P3), pb = B2.map(P3);
        const target = new Float64Array(n * n);
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) target[i * n + j] = (1 - t) * d3(pa[i], pa[j]) + t * d3(pb[i], pb[j]);
        // reacting bonds held near their typical TS length (stronger weight)
        const boost = new Map();
        (pins || []).forEach(([i, j, d]) => { const a = Math.min(i, j), b = Math.max(i, j); target[a * n + b] = d; boost.set(a * n + b, 50); });
        const x = pa.map((p, i) => [(1 - t) * p[0] + t * pb[i][0], (1 - t) * p[1] + t * pb[i][1], (1 - t) * p[2] + t * pb[i][2]]);
        let step = 0.02;
        const energy = g => {
            let E = 0;
            if (g) g.forEach(v => { v[0] = v[1] = v[2] = 0; });
            for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
                const dx = x[i][0] - x[j][0], dy = x[i][1] - x[j][1], dz = x[i][2] - x[j][2], d = Math.hypot(dx, dy, dz) || 1e-6;
                const w = (boost.get(i * n + j) || 1) / Math.pow(d, 4), diff = d - target[i * n + j];
                E += w * diff * diff;
                if (g) { const f = (2 * w * diff - 4 * w * diff * diff / d) / d; g[i][0] += f * dx; g[i][1] += f * dy; g[i][2] += f * dz; g[j][0] -= f * dx; g[j][1] -= f * dy; g[j][2] -= f * dz; }
            }
            return E;
        };
        const g = x.map(() => [0, 0, 0]);
        let E = energy(g);
        for (let it = 0; it < 400; it++) {
            const gmax = Math.max(...g.map(v => Math.hypot(v[0], v[1], v[2]))) || 1;
            if (gmax < 1e-4) break;
            const old = x.map(p => p.slice());
            const s = step / gmax;
            x.forEach((p, i) => { p[0] -= s * g[i][0]; p[1] -= s * g[i][1]; p[2] -= s * g[i][2]; });
            const g2 = x.map(() => [0, 0, 0]), E2 = energy(g2);
            if (E2 < E) { E = E2; g.forEach((v, i) => { v[0] = g2[i][0]; v[1] = g2[i][1]; v[2] = g2[i][2]; }); step = Math.min(step * 1.2, 0.1); }
            else { x.forEach((p, i) => { p[0] = old[i][0]; p[1] = old[i][1]; p[2] = old[i][2]; }); step *= 0.5; if (step < 1e-5) break; }
        }
        return A.map((a, i) => ({ el: a.el, x: x[i][0], y: x[i][1], z: x[i][2] }));
    }
    /** TS guess: the IDPP image (with the reacting bonds pulled to typical TS lengths) at the fraction where they are closest
     *  to them anyway.  {atoms, t, bonds:[{i,j,d,target}]} */
    function guessTS(A, m) {
        const pairs = m.formed.concat(m.broken);
        if (!pairs.length) return { atoms: idpp(A, m.B2, 0.5), t: 0.5, bonds: [] };
        const tsLen = (i, j) => JD.tsLength(A[i].el, A[j].el);
        let best = null;
        for (let t = 0.3; t <= 0.701; t += 0.05) {
            const pa = A.map(P3), pb = m.B2.map(P3);
            const err = pairs.reduce((s, [i, j]) => { const d = (1 - t) * d3(pa[i], pa[j]) + t * d3(pb[i], pb[j]); return s + (d - tsLen(i, j)) ** 2; }, 0);
            if (!best || err < best.err) best = { t, err };
        }
        const atoms = idpp(A, m.B2, best.t, pairs.map(([i, j]) => [i, j, tsLen(i, j)]));
        const bonds = pairs.map(([i, j]) => ({ i, j, d: d3(P3(atoms[i]), P3(atoms[j])), target: tsLen(i, j) }));
        return { atoms, t: Math.round(best.t * 100) / 100, bonds };
    }

    // ------------------------------------------------------------------ a structure from an input file
    /** Something JD.fix can write inputs from: a parsed log record, or an input file (.gjf/.com/.inp). */
    function recFromInput(name, text) {
        const t = String(text || '').replace(/\r/g, '');
        const inp = JD.parseInput(t);
        if (!inp || !inp.atoms.length) return null;
        const orca = /^\s*\*\s*xyz/im.test(t);
        const raw = { route: '', link0: [], title: '', input: [], keywords: [] };
        if (orca) { raw.input = t.split('\n'); raw.keywords = raw.input.filter(l => /^\s*!/.test(l)).map(l => l.replace(/^\s*!/, '').trim()); raw.route = raw.keywords.join(' '); }
        else {
            const lines = t.split('\n'), r = lines.findIndex(l => /^\s*#/.test(l));
            raw.link0 = lines.slice(0, Math.max(0, r)).filter(l => /^\s*%/.test(l)).map(l => l.trim());
            const route = []; for (let k = r; k >= 0 && k < lines.length && lines[k].trim(); k++) route.push(lines[k].trim());
            raw.route = route.join(' ');
            const blocks = t.split(/\n\s*\n/), b = blocks.findIndex(x => /^\s*#/m.test(x));
            raw.title = b >= 0 && blocks[b + 1] ? blocks[b + 1].trim().split('\n')[0] : '';
        }
        return {
            id: 'in:' + name, fileName: name, text: t, kind: 'input', isTS: false, raw,
            p: { program: orca ? 'ORCA' : 'Gaussian', charge: inp.charge, multiplicity: inp.mult, imaginaryModes: [], route: raw.route },
            level: {}, last: inp.atoms, first: inp.atoms, issues: [], status: 'ok'
        };
    }

    Object.assign(JD, { MAX_MATCH_ATOMS: 600, matchAtoms, matchWithMap, guessTS, idpp, hungarian, recFromInput });
    if (typeof module !== 'undefined' && module.exports) module.exports = JD;
})(typeof window !== 'undefined' ? window : globalThis);
