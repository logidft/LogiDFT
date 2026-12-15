/*
 * LogiDFT Builder - 2D layout / clean-up of a sketch molecule (unit bond length).
 * A small force-field layout: bond springs, ideal 1-3 distances (ring-size aware) and repulsion, with
 * several restarts; the layout with no crossing bonds and the lowest energy is kept.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const C = NS.chem || (typeof require !== 'undefined' ? require('./chem.js') : null);
    const E = NS.embed || (typeof require !== 'undefined' ? require('./embed.js') : null);
    const RAD = Math.PI / 180;

    function bondCrossings(mol, x) {
        let n = 0;
        const B = mol.bonds;
        for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
            const a = B[i], b = B[j];
            if (a.a === b.a || a.a === b.b || a.b === b.a || a.b === b.b) continue;
            const p1 = [x[3 * a.a], x[3 * a.a + 1]], p2 = [x[3 * a.b], x[3 * a.b + 1]];
            const p3 = [x[3 * b.a], x[3 * b.a + 1]], p4 = [x[3 * b.b], x[3 * b.b + 1]];
            const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
            if (Math.abs(d) < 1e-9) continue;
            const t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
            const u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
            if (t > 0.02 && t < 0.98 && u > 0.02 && u < 0.98) n++;
        }
        return n;
    }

    function restraints2D(mol) {
        const n = mol.atoms.length;
        const g = C.buildGraph(mol);
        const adj = Array.from({ length: n }, () => []);
        mol.bonds.forEach(b => { adj[b.a].push(b.b); adj[b.b].push(b.a); });
        const dist = [];
        mol.bonds.forEach(b => dist.push({ i: b.a, j: b.b, lo: 1, hi: 1, w: 6 }));
        const topo = Array.from({ length: n }, () => new Int16Array(n).fill(99));
        for (let s = 0; s < n; s++) {
            topo[s][s] = 0;
            let fr = [s], d = 0;
            while (fr.length) { d++; const nx = []; fr.forEach(u => adj[u].forEach(v => { if (topo[s][v] === 99) { topo[s][v] = d; nx.push(v); } })); fr = nx; }
        }
        for (let c = 0; c < n; c++) {
            const nb = adj[c];
            if (nb.length < 2 || nb.length > 3) continue;
            const sp = g.hyb[c] === 'sp';
            const pairs = [];
            for (let i = 0; i < nb.length; i++) for (let j = i + 1; j < nb.length; j++) pairs.push([nb[i], nb[j]]);
            const ringAng = {};
            let sum = 0, nr = 0;
            pairs.forEach(([a, b]) => {
                let best = null;
                g.ringsOf[c].forEach(ri => { const r = g.rings[ri]; if (r.includes(a) && r.includes(b) && (!best || r.length < best.length)) best = r; });
                if (best) { ringAng[a + ':' + b] = (best.length - 2) * 180 / best.length; sum += ringAng[a + ':' + b]; nr++; }
            });
            pairs.forEach(([a, b]) => {
                let th = sp ? 180 : 120;
                const k = a + ':' + b;
                if (k in ringAng) th = ringAng[k];
                else if (nb.length === 3 && nr) th = Math.max(90, (360 - sum) / (pairs.length - nr));
                const d = 2 * Math.sin(th * RAD / 2);
                dist.push({ i: a, j: b, lo: d, hi: d, w: 2 });
            });
        }
        const nonb = [];
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (topo[i][j] >= 3) nonb.push({ i, j, lo: 1.25 });
        // 1-3 repulsion for crowded centres
        for (let c = 0; c < n; c++) if (adj[c].length >= 4) for (let p = 0; p < adj[c].length; p++) for (let q = p + 1; q < adj[c].length; q++) nonb.push({ i: adj[c][p], j: adj[c][q], lo: 1.3 });
        return { n, dist, chir: [], nonb, tors: [] };
    }

    function treeInit(mol, rnd) {
        const n = mol.atoms.length;
        const x = new Float64Array(3 * n);
        const adj = Array.from({ length: n }, () => []);
        mol.bonds.forEach(b => { adj[b.a].push(b.b); adj[b.b].push(b.a); });
        const placed = new Array(n).fill(false);
        let shift = 0;
        for (let root0 = 0; root0 < n; root0++) {
            if (placed[root0]) continue;
            x[3 * root0] = shift; x[3 * root0 + 1] = 0; placed[root0] = true;
            const q = [[root0, rnd() * 6.28]];
            let maxX = shift;
            while (q.length) {
                const [u, base] = q.shift();
                const kids = adj[u].filter(v => !placed[v]);
                kids.forEach((v, k) => {
                    const spread = kids.length === 1 ? 0 : (k - (kids.length - 1) / 2) * 2.1;
                    const ang = base + spread + (rnd() - 0.5) * 0.4 + (adj[u].length === 2 ? (rnd() < 0.5 ? 1 : -1) * 0.6 : 0);
                    x[3 * v] = x[3 * u] + Math.cos(ang); x[3 * v + 1] = x[3 * u + 1] + Math.sin(ang);
                    placed[v] = true; maxX = Math.max(maxX, x[3 * v]);
                    q.push([v, ang]);
                });
            }
            shift = maxX + 2.5;
        }
        return x;
    }

    /** The old force-field layout (fallback for cages).  opts.keep: refine the existing coordinates. */
    function forceField(mol, opts) {
        opts = opts || {};
        const n = mol.atoms.length;
        if (!n) return mol;
        if (n === 1) { mol.atoms[0].x = 0; mol.atoms[0].y = 0; return mol; }
        const R = restraints2D(mol);
        const fg0 = E.energyFn(R, { non: 0.4, tor: 0 });
        const fg = (x, g) => { const f = fg0(x, g); for (let i = 0; i < n; i++) g[3 * i + 2] = 0; return f; };
        const rnd = E.rng32(opts.seed || 12345);
        let best = null;
        const tries = opts.keep ? 4 : 14;
        for (let t = 0; t < tries; t++) {
            const x = new Float64Array(3 * n);
            if (opts.keep) {
                let sum = 0, cnt = 0;
                mol.bonds.forEach(b => { sum += Math.hypot(mol.atoms[b.a].x - mol.atoms[b.b].x, mol.atoms[b.a].y - mol.atoms[b.b].y); cnt++; });
                const s = cnt && sum > 0 ? cnt / sum : 1;
                mol.atoms.forEach((a, i) => { x[3 * i] = a.x * s + (t ? (rnd() - 0.5) * 0.3 * t : 0); x[3 * i + 1] = a.y * s + (t ? (rnd() - 0.5) * 0.3 * t : 0); });
            } else x.set(treeInit(mol, rnd));
            E.minimize(fg, x, 500, 1e-3, 0.3);
            const f = fg(x, new Float64Array(3 * n));
            const cr = bondCrossings(mol, x);
            const score = f + cr * 5;
            if (!best || score < best.score) best = { x: Float64Array.from(x), score, cr };
            if (cr === 0 && f < 0.05 * n && (opts.keep || t >= 3)) break;
        }
        // orient: longest axis horizontal, centre at origin; y is screen-down
        const x = best.x;
        let cx = 0, cy = 0;
        for (let i = 0; i < n; i++) { cx += x[3 * i]; cy += x[3 * i + 1]; }
        cx /= n; cy /= n;
        let sxx = 0, sxy = 0, syy = 0;
        for (let i = 0; i < n; i++) { const dx = x[3 * i] - cx, dy = x[3 * i + 1] - cy; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
        const rot = opts.keep ? 0 : -0.5 * Math.atan2(2 * sxy, sxx - syy);
        const c = Math.cos(rot), s = Math.sin(rot);
        mol.atoms.forEach((a, i) => {
            const dx = x[3 * i] - cx, dy = x[3 * i + 1] - cy;
            a.x = dx * c - dy * s; a.y = dx * s + dy * c;
        });
        mol._crossings = best.cr;
        return mol;
    }


    // ------------------------------------------------------------------ template depiction
    // Rings as regular polygons (fused rings share an edge, spiro rings meet at one atom), chains as a 120 degree
    // zigzag, substituents spread evenly round each atom; crowded branches are then flipped about single bonds.

    function ringsOf(n, adj, maxSize) {
        const rings = [], seen = new Set();
        for (let a = 0; a < n; a++) for (const b of adj[a]) {
            if (b < a) continue;
            const prev = new Map([[a, -1]]);
            let fr = [a], found = false, depth = 0;
            while (fr.length && !found && depth < maxSize) {
                const nx = [];
                for (const u of fr) {
                    for (const v of adj[u]) {
                        if (prev.has(v) || (u === a && v === b)) continue;
                        prev.set(v, u);
                        if (v === b) { found = true; break; }
                        nx.push(v);
                    }
                    if (found) break;
                }
                fr = nx; depth++;
            }
            if (!found) continue;
            const ring = [];
            for (let v = b; v !== -1; v = prev.get(v)) ring.push(v);
            const key = ring.slice().sort((p, q) => p - q).join(',');
            if (ring.length < 3 || seen.has(key)) continue;
            seen.add(key); rings.push(ring);
        }
        // drop rings that are just the sum of two smaller ones sharing a bond (envelopes of fused systems)
        const edges = r => r.map((v, i) => Math.min(v, r[(i + 1) % r.length]) + ':' + Math.max(v, r[(i + 1) % r.length]));
        rings.sort((p, q) => p.length - q.length);
        const keep = [], used = [];
        rings.forEach(r => {
            const E = edges(r);
            let covered = false;
            for (let i = 0; i < keep.length && !covered; i++) for (let j = i + 1; j < keep.length && !covered; j++) {
                const S = new Set(used[i].concat(used[j]).filter(e => !(used[i].includes(e) && used[j].includes(e))));
                if (S.size === E.length && E.every(e => S.has(e))) covered = true;
            }
            if (!covered) { keep.push(r); used.push(E); }
        });
        return keep;
    }

    const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };

    function depict(mol) {
        const n = mol.atoms.length;
        const adj = Array.from({ length: n }, () => []);
        mol.bonds.forEach(b => { if (b.a !== b.b) { adj[b.a].push(b.b); adj[b.b].push(b.a); } });
        const order = (i, j) => { const b = mol.bonds.find(t => (t.a === i && t.b === j) || (t.a === j && t.b === i)); return b ? b.order : 0; };
        const linear = i => adj[i].length === 2 && (adj[i].some(j => order(i, j) === 3) || adj[i].every(j => order(i, j) === 2));
        const rings = ringsOf(n, adj, 40);
        // ring systems: rings sharing a bond (two or more atoms)
        const sysOfRing = rings.map((r, i) => i);
        const find = i => (sysOfRing[i] === i ? i : (sysOfRing[i] = find(sysOfRing[i])));
        for (let i = 0; i < rings.length; i++) for (let j = i + 1; j < rings.length; j++)
            if (rings[i].filter(a => rings[j].includes(a)).length >= 2) sysOfRing[find(i)] = find(j);
        const sysMap = new Map();
        rings.forEach((r, i) => { const k = find(i); if (!sysMap.has(k)) sysMap.set(k, { rings: [], atoms: new Set() }); const S = sysMap.get(k); S.rings.push(r); r.forEach(a => S.atoms.add(a)); });
        const systems = [...sysMap.values()];
        const sysOf = Array.from({ length: n }, () => []);
        systems.forEach((S, k) => S.atoms.forEach(a => sysOf[a].push(k)));
        const inRingBond = (i, j) => rings.some(r => { const p = r.indexOf(i), q = r.indexOf(j); return p >= 0 && q >= 0 && (Math.abs(p - q) === 1 || Math.abs(p - q) === r.length - 1); });

        const local = new Map();
        function layoutSystem(k) {
            if (local.has(k)) return local.get(k);
            const S = systems[k], P = new Map(), done = new Set();
            const shared = r => S.rings.reduce((t, o) => t + (o !== r && o.filter(a => r.includes(a)).length >= 2 ? 1 : 0), 0);
            const first = S.rings.slice().sort((p, q) => shared(q) - shared(p) || Math.abs(p.length - 6) - Math.abs(q.length - 6))[0];
            const R0 = 0.5 / Math.sin(Math.PI / first.length);
            first.forEach((a, i) => { const t = Math.PI / 2 + 2 * Math.PI * i / first.length; P.set(a, [R0 * Math.cos(t), R0 * Math.sin(t)]); });
            done.add(first);
            let bridged = false;
            for (let guard = 0; guard < S.rings.length * 3 && done.size < S.rings.length; guard++) {
                let best = null, bc = 0;
                S.rings.forEach(r => { if (done.has(r)) return; const c = r.filter(a => P.has(a)).length; if (c > bc) { bc = c; best = r; } });
                if (!best || bc < 2) break;
                done.add(best);
                const r = best, L = r.length;
                let cx = 0, cy = 0; P.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= P.size; cy /= P.size;
                for (let s = 0; s < L; s++) {
                    if (!P.has(r[s]) || P.has(r[(s + 1) % L])) continue;
                    let e = (s + 1) % L, m = 0;
                    while (!P.has(r[e])) { e = (e + 1) % L; m++; }
                    const A = P.get(r[s]), B = P.get(r[e]), run = [];
                    for (let i = 1; i <= m; i++) run.push(r[(s + i) % L]);
                    const D = Math.hypot(B[0] - A[0], B[1] - A[1]), mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
                    let nx = -(B[1] - A[1]) / (D || 1), ny = (B[0] - A[0]) / (D || 1);
                    if (nx * (mx - cx) + ny * (my - cy) < 0) { nx = -nx; ny = -ny; }
                    const Rr = 0.5 / Math.sin(Math.PI / L), chord = 2 * Rr * Math.sin((m + 1) * Math.PI / L);
                    if (Math.abs(D - chord) < 0.3 && D <= 2 * Rr) {   // fused (shares an edge or a longer path): regular polygon
                        const h = Math.sqrt(Math.max(0, Rr * Rr - D * D / 4)) * ((m + 1) * 2 > L ? 1 : -1);
                        const c = [mx + nx * h, my + ny * h];
                        const aA = Math.atan2(A[1] - c[1], A[0] - c[0]), aB = Math.atan2(B[1] - c[1], B[0] - c[0]);
                        const st = 2 * Math.PI / L;
                        // walk from A away from the placed atoms: try both senses, keep the one that ends on B
                        let sg = 1;
                        const endAt = g => [c[0] + Rr * Math.cos(aA + g * st * (m + 1)), c[1] + Rr * Math.sin(aA + g * st * (m + 1))];
                        const e1 = endAt(1), e2 = endAt(-1);
                        if (Math.hypot(e2[0] - B[0], e2[1] - B[1]) < Math.hypot(e1[0] - B[0], e1[1] - B[1])) sg = -1;
                        run.forEach((a, i) => P.set(a, [c[0] + Rr * Math.cos(aA + sg * st * (i + 1)), c[1] + Rr * Math.sin(aA + sg * st * (i + 1))]));
                        void aB;
                    } else bridged = true;
                }
            }
            if (!bridged) {                                      // a cage can fit the polygons and still overlap itself
                const ids = [...S.atoms];
                for (let i = 0; i < ids.length && !bridged; i++) for (let j = i + 1; j < ids.length; j++) {
                    const p = P.get(ids[i]), q = P.get(ids[j]);
                    if (p && q && Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.55) { bridged = true; break; }
                }
                if (!bridged) {
                    const sb = mol.bonds.filter(b => S.atoms.has(b.a) && S.atoms.has(b.b)), x = new Float64Array(3 * mol.atoms.length);
                    P.forEach((p, a) => { x[3 * a] = p[0]; x[3 * a + 1] = p[1]; });
                    if (bondCrossings({ bonds: sb }, x) > 0) bridged = true;
                }
            }
            if (bridged) {                                       // cages / bridges: the force field draws the system
                const ids = [...S.atoms], idx = new Map(ids.map((a, i) => [a, i]));
                const sub = { atoms: ids.map(a => Object.assign({}, mol.atoms[a])), bonds: mol.bonds.filter(b => idx.has(b.a) && idx.has(b.b)).map(b => ({ a: idx.get(b.a), b: idx.get(b.b), order: b.order })) };
                const tryFF = keep => { const m2 = { atoms: sub.atoms.map(a => Object.assign({}, a)), bonds: sub.bonds }; forceField(m2, { keep }); return m2; };
                ids.forEach((a, i) => { const q = P.get(a); if (q) { sub.atoms[i].x = q[0]; sub.atoms[i].y = q[1]; } });
                const fA = tryFF(false), fB = P.size === ids.length ? tryFF(true) : null;
                const pick = fB && (fB._crossings || 0) < (fA._crossings || 0) ? fB : fA;
                sub.atoms = pick.atoms;
                let sum = 0; sub.bonds.forEach(b => { sum += Math.hypot(sub.atoms[b.a].x - sub.atoms[b.b].x, sub.atoms[b.a].y - sub.atoms[b.b].y); });
                const f = sub.bonds.length && sum > 0 ? sub.bonds.length / sum : 1;
                P.clear(); ids.forEach((a, i) => P.set(a, [sub.atoms[i].x * f, sub.atoms[i].y * f]));
            }
            // rings never reached (should not happen): put leftover atoms on a circle
            [...S.atoms].filter(a => !P.has(a)).forEach((a, i) => P.set(a, [3 + i, 3]));
            local.set(k, P);
            return P;
        }

        const pos = new Array(n).fill(null), turn = new Float64Array(n), sysDone = new Set();
        const size = new Map();
        const subtree = (u, from) => { // atoms reached from u without passing through `from`
            const key = u + ':' + from;
            if (size.has(key)) return size.get(key);
            const seen = new Set([from, u]), st = [u];
            while (st.length) { const x = st.pop(); adj[x].forEach(y => { if (!seen.has(y)) { seen.add(y); st.push(y); } }); }
            size.set(key, seen.size - 1); return seen.size - 1;
        };
        const clashAt = (pts) => { let c = 0; pts.forEach(p => pos.forEach(q => { if (q) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < 0.8) c += 0.8 - d; } })); return c; };
        function placeSystem(k, anchor, at, ang) { // anchor atom of system k goes to `at`, system centre in direction ang
            const P = layoutSystem(k), A = P.get(anchor);
            let cx = 0, cy = 0; P.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= P.size; cy /= P.size;
            let best = null;
            [1, -1].forEach(mir => {
                const vx = cx - A[0], vy = mir * (cy - A[1]);
                const rot = ang - Math.atan2(vy, vx), c = Math.cos(rot), s = Math.sin(rot);
                const out = new Map();
                P.forEach((p, a) => { const dx = p[0] - A[0], dy = mir * (p[1] - A[1]); out.set(a, [at[0] + dx * c - dy * s, at[1] + dx * s + dy * c]); });
                const pts = [...out].filter(([a]) => !pos[a]).map(([, p]) => p), cl = clashAt(pts);
                if (!best || cl < best.cl - 1e-9) best = { cl, out };
            });
            best.out.forEach((p, a) => { if (!pos[a]) pos[a] = p; });
            sysDone.add(k);
            return [...best.out.keys()];
        }

        let shiftX = 0;
        const comps = [];
        for (let s0 = 0; s0 < n; s0++) {
            if (pos[s0]) continue;
            // component atoms; start from its largest ring system
            const comp = [], seen = new Set([s0]), st = [s0];
            while (st.length) { const x = st.pop(); comp.push(x); adj[x].forEach(y => { if (!seen.has(y)) { seen.add(y); st.push(y); } }); }
            let startSys = -1;
            systems.forEach((S, k) => { if (seen.has([...S.atoms][0]) && (startSys < 0 || S.atoms.size > systems[startSys].atoms.size)) startSys = k; });
            const queue = [];
            if (startSys >= 0) {
                const P = layoutSystem(startSys);
                P.forEach((p, a) => { pos[a] = [p[0], p[1]]; queue.push(a); });
                sysDone.add(startSys);
            } else {
                const start = comp.reduce((b, a) => (adj[a].length > adj[b].length ? a : b), comp[0]);
                pos[start] = [0, 0]; queue.push(start);
            }
            while (queue.length) {
                const u = queue.shift();
                const placedNb = adj[u].filter(v => pos[v]);
                const items = [];
                const spiroHere = sysOf[u].filter(k => !sysDone.has(k));
                adj[u].forEach(v => { if (!pos[v] && !spiroHere.some(k => systems[k].atoms.has(v))) items.push({ v, w: subtree(v, u), sys: sysOf[v].find(k => !sysDone.has(k)) }); });
                spiroHere.forEach(k => items.push({ spiro: k, w: systems[k].atoms.size }));
                if (!items.length) continue;
                const pu = pos[u], occ = placedNb.map(v => Math.atan2(pos[v][1] - pu[1], pos[v][0] - pu[0]));
                const slots = items.reduce((t, it) => t + (it.spiro !== undefined ? 2 : 1), 0);
                let angles = [];
                if (!occ.length) {
                    for (let i = 0; i < slots; i++) angles.push(slots === 2 ? [-Math.PI / 6, Math.PI * 7 / 6][i] : 2 * Math.PI * i / slots);
                } else if (occ.length === 1 && slots === 1 && linear(u)) {
                    angles = [occ[0] + Math.PI];
                } else if (occ.length === 1 && slots === 1) {
                    const sg = turn[placedNb[0]] ? -turn[placedNb[0]] : 1;
                    angles = [occ[0] + Math.PI + sg * Math.PI / 3];
                    turn[u] = sg;
                } else {
                    const so = occ.slice().sort((p, q) => p - q);
                    let gs = so[0], gap = 2 * Math.PI;
                    if (so.length > 1) { gap = 0; for (let i = 0; i < so.length; i++) { const nx = i + 1 < so.length ? so[i + 1] : so[0] + 2 * Math.PI; if (nx - so[i] > gap) { gap = nx - so[i]; gs = so[i]; } } }
                    if (occ.length === 2 && slots === 2 && gap > Math.PI) {   // gem pair on a ring atom: +-30 deg about the bisector
                        const mid = gs + gap / 2;
                        angles = [mid - Math.PI / 6, mid + Math.PI / 6];
                    } else for (let i = 0; i < slots; i++) angles.push(gs + gap * (i + 1) / (slots + 1));
                }
                // biggest branches on the slots nearest the straight-through direction
                let mxv = 0, myv = 0; occ.forEach(a => { mxv -= Math.cos(a); myv -= Math.sin(a); });
                const straight = occ.length ? Math.atan2(myv, mxv) : 0;
                // spiro systems take two neighbouring slots; others one
                const slotList = angles.map((a, i) => ({ a, i }));
                const order2 = items.slice().sort((p, q) => q.w - p.w);
                const usedSlot = new Array(angles.length).fill(false);
                order2.forEach(it => {
                    if (it.spiro !== undefined) {
                        let bi = -1, bd = 1e9;
                        for (let i = 0; i + 1 < angles.length; i++) { if (usedSlot[i] || usedSlot[i + 1]) continue; const d = Math.abs(wrapA((angles[i] + angles[i + 1]) / 2 - straight)); if (d < bd) { bd = d; bi = i; } }
                        if (bi < 0) bi = usedSlot.indexOf(false);
                        usedSlot[bi] = true; if (bi + 1 < angles.length) usedSlot[bi + 1] = true;
                        it.ang = bi + 1 < angles.length ? (angles[bi] + angles[bi + 1]) / 2 : angles[bi];
                    } else {
                        let bi = -1, bd = 1e9;
                        slotList.forEach(sl => { if (usedSlot[sl.i]) return; const d = Math.abs(wrapA(sl.a - straight)); if (d < bd) { bd = d; bi = sl.i; } });
                        usedSlot[bi] = true; it.ang = angles[bi];
                    }
                });
                order2.forEach(it => {
                    if (it.spiro !== undefined) { placeSystem(it.spiro, u, pu, it.ang).forEach(a => queue.push(a)); return; }
                    if (pos[it.v]) return;
                    const at = [pu[0] + Math.cos(it.ang), pu[1] + Math.sin(it.ang)];
                    if (it.sys !== undefined) { placeSystem(it.sys, it.v, at, it.ang).forEach(a => queue.push(a)); return; }
                    pos[it.v] = at; queue.push(it.v);
                    if (!turn[it.v] && occ.length === 1 && slots === 1) turn[it.v] = turn[u];
                });
            }
            // move the component to the right of the previous one
            let x0 = Infinity, x1 = -Infinity;
            comp.forEach(a => { x0 = Math.min(x0, pos[a][0]); x1 = Math.max(x1, pos[a][0]); });
            comp.forEach(a => { pos[a][0] += shiftX - x0; });
            shiftX += x1 - x0 + 2;
            comps.push(comp);
        }

        // relieve clashes: reflect the smaller side of an acyclic single bond when that helps
        const score = () => {
            let c = 0;
            for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
                const d = Math.hypot(pos[i][0] - pos[j][0], pos[i][1] - pos[j][1]);
                if (d < 0.75 && !adj[i].includes(j)) c += (0.75 - d) * 4;
            }
            const x = new Float64Array(3 * n); pos.forEach((p, i) => { x[3 * i] = p[0]; x[3 * i + 1] = p[1]; });
            // atoms drawn inside a ring they do not belong to
            rings.forEach(r => {
                let rx0 = Infinity, rx1 = -Infinity, ry0 = Infinity, ry1 = -Infinity;
                r.forEach(a => { rx0 = Math.min(rx0, pos[a][0]); rx1 = Math.max(rx1, pos[a][0]); ry0 = Math.min(ry0, pos[a][1]); ry1 = Math.max(ry1, pos[a][1]); });
                for (let i = 0; i < n; i++) {
                    const p = pos[i];
                    if (p[0] < rx0 || p[0] > rx1 || p[1] < ry0 || p[1] > ry1 || r.includes(i)) continue;
                    let inside = false;
                    for (let k = 0, j = r.length - 1; k < r.length; j = k++) {
                        const A = pos[r[k]], B = pos[r[j]];
                        if ((A[1] > p[1]) !== (B[1] > p[1]) && p[0] < (B[0] - A[0]) * (p[1] - A[1]) / (B[1] - A[1]) + A[0]) inside = !inside;
                    }
                    if (inside) c += 2;
                }
            });
            return c + bondCrossings(mol, x) * 3;
        };
        let cur = score();
        for (let pass = 0; pass < 3 && cur > 1e-6; pass++) {
            let improved = false;
            mol.bonds.forEach(b => {
                if (cur <= 1e-6 || inRingBond(b.a, b.b)) return;
                const side = (u, from) => { const seen = new Set([from, u]), st = [u]; while (st.length) { const x = st.pop(); adj[x].forEach(y => { if (!seen.has(y)) { seen.add(y); st.push(y); } }); } seen.delete(from); return [...seen]; };
                let piv = b.a, sideAtoms = side(b.b, b.a);
                const other = side(b.a, b.b);
                if (other.length < sideAtoms.length) { piv = b.b; sideAtoms = other; }
                const A = pos[b.a], B = pos[b.b], dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy || 1;
                const save = sideAtoms.map(a => pos[a]);
                sideAtoms.forEach(a => {
                    const p = pos[a], t = ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / L2, fx = A[0] + t * dx, fy = A[1] + t * dy;
                    pos[a] = [2 * fx - p[0], 2 * fy - p[1]];
                });
                const sc = score();
                if (sc < cur - 1e-6) { cur = sc; improved = true; } else sideAtoms.forEach((a, i) => { pos[a] = save[i]; });
            });
            if (!improved) break;
        }
        // end groups (one bond) that still crowd something: turn them about their atom into free space
        for (let pass = 0; pass < 2 && cur > 1e-6; pass++) {
            for (let t = 0; t < n && cur > 1e-6; t++) {
                if (adj[t].length !== 1) continue;
                const p = adj[t][0], P0 = pos[p], save = pos[t];
                let near = false;
                for (let j = 0; j < n; j++) if (j !== t && j !== p && Math.hypot(pos[j][0] - save[0], pos[j][1] - save[1]) < 0.75) { near = true; break; }
                if (!near) continue;
                const a0 = Math.atan2(save[1] - P0[1], save[0] - P0[0]);
                let best = null;
                for (let k = 1; k < 36; k++) {
                    const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 18;
                    pos[t] = [P0[0] + Math.cos(a), P0[1] + Math.sin(a)];
                    const sc = score();
                    if (sc < cur - 1e-6 && (!best || sc < best.sc - 1e-6)) best = { sc, p: pos[t] };
                }
                if (best) { pos[t] = best.p; cur = best.sc; } else pos[t] = save;
            }
        }
        return { pos, score: cur };
    }

    // ------------------------------------------------------------------ stereo bookkeeping (as embed.js reads it)
    function stereoState(mol) {
        const n = mol.atoms.length, adj = Array.from({ length: n }, () => []);
        mol.bonds.forEach(b => { adj[b.a].push(b.b); adj[b.b].push(b.a); });
        const A = mol.atoms, chir = {}, ez = {};
        for (let c = 0; c < n; c++) {
            const z = {};
            mol.bonds.forEach(b => { if (b.stereo && b.a === c) z[b.b] = b.stereo > 0 ? 0.8 : -0.8; });
            if (!Object.keys(z).length || adj[c].length < 3) continue;
            const nb = adj[c], lift = j => [A[j].x - A[c].x, -(A[j].y - A[c].y), z[j] || 0];
            let bestV = 0, best = null;
            for (let p = 0; p < nb.length; p++) for (let q = p + 1; q < nb.length; q++) for (let r = q + 1; r < nb.length; r++) {
                const t = [nb[p], nb[q], nb[r]];
                if (!t.some(j => z[j] !== undefined)) continue;
                const a = lift(t[0]), b = lift(t[1]), d = lift(t[2]);
                const V = a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0]);
                if (Math.abs(V) > Math.abs(bestV)) { bestV = V; best = t; }
            }
            if (best && Math.abs(bestV) > 0.05) chir[c] = { t: best, s: Math.sign(bestV) };
        }
        mol.bonds.forEach((b, k) => {
            if (b.order !== 2) return;
            const a = adj[b.a].find(x => x !== b.b), d = adj[b.b].find(x => x !== b.a);
            if (a === undefined || d === undefined) return;
            const ux = A[b.b].x - A[b.a].x, uy = A[b.b].y - A[b.a].y;
            const s1 = ux * (A[a].y - A[b.a].y) - uy * (A[a].x - A[b.a].x), s2 = ux * (A[d].y - A[b.a].y) - uy * (A[d].x - A[b.a].x);
            ez[k] = { a, d, cis: (s1 >= 0) === (s2 >= 0) };
        });
        return { chir, ez, adj };
    }

    /** Puts back the cis/trans and wedge configurations of `before` after the atoms were moved. */
    function restoreStereo(mol, before) {
        const A = mol.atoms, adj = before.adj;
        const ringBond = (i, j) => { // is there another path from i to j?
            const seen = new Set([i]), st = [i];
            while (st.length) { const x = st.pop(); for (const y of adj[x]) { if (x === i && y === j) continue; if (y === j) return true; if (!seen.has(y)) { seen.add(y); st.push(y); } } }
            return false;
        };
        Object.entries(before.ez).forEach(([k, e]) => {
            const b = mol.bonds[k];
            const ux = A[b.b].x - A[b.a].x, uy = A[b.b].y - A[b.a].y;
            const s1 = ux * (A[e.a].y - A[b.a].y) - uy * (A[e.a].x - A[b.a].x), s2 = ux * (A[e.d].y - A[b.a].y) - uy * (A[e.d].x - A[b.a].x);
            if (((s1 >= 0) === (s2 >= 0)) === e.cis || ringBond(b.a, b.b)) return;
            const seen = new Set([b.a, b.b]), st = [b.b], side = [];
            while (st.length) { const x = st.pop(); adj[x].forEach(y => { if (!seen.has(y)) { seen.add(y); st.push(y); side.push(y); } }); }
            const L2 = ux * ux + uy * uy || 1;
            side.forEach(a => {
                const t = ((A[a].x - A[b.a].x) * ux + (A[a].y - A[b.a].y) * uy) / L2, fx = A[b.a].x + t * ux, fy = A[b.a].y + t * uy;
                A[a].x = 2 * fx - A[a].x; A[a].y = 2 * fy - A[a].y;
            });
        });
        const now = stereoState(mol);
        Object.entries(before.chir).forEach(([c, v]) => {
            c = +c;
            const nb = v.t, z = {};
            mol.bonds.forEach(b => { if (b.stereo && b.a === c) z[b.b] = b.stereo > 0 ? 0.8 : -0.8; });
            const lift = j => [A[j].x - A[c].x, -(A[j].y - A[c].y), z[j] || 0];
            const a = lift(nb[0]), b = lift(nb[1]), d = lift(nb[2]);
            const V = a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0]);
            if (Math.sign(V) !== v.s) mol.bonds.forEach(bd => { if (bd.stereo && bd.a === c) bd.stereo = -bd.stereo; });
        });
        return now;
    }

    /** Lays the molecule out in place.  opts.keep: tidy an existing drawing (keeps its orientation as far as possible). */
    function layout2D(mol, opts) {
        opts = opts || {};
        const n = mol.atoms.length;
        if (!n) return mol;
        if (n === 1) { mol.atoms[0].x = 0; mol.atoms[0].y = 0; return mol; }
        const before = stereoState(mol);
        const old = mol.atoms.map(a => [a.x, a.y]);
        let oldScale = 1;
        if (opts.keep) { let sum = 0, cnt = 0; mol.bonds.forEach(b => { sum += Math.hypot(old[b.a][0] - old[b.b][0], old[b.a][1] - old[b.b][1]); cnt++; }); oldScale = cnt && sum > 0 ? sum / cnt : 1; }
        let pos = null, cr = 0;
        try {
            const d = depict(mol);
            const x = new Float64Array(3 * n); d.pos.forEach((p, i) => { x[3 * i] = p[0]; x[3 * i + 1] = p[1]; });
            cr = bondCrossings(mol, x);
            pos = d.pos;
            if (cr > 0) {                                   // rare (cages): the force field may untangle it
                const m2 = { atoms: mol.atoms.map(a => Object.assign({}, a)), bonds: mol.bonds };
                forceField(m2, opts);
                if ((m2._crossings || 0) < cr) { pos = m2.atoms.map(a => [a.x, a.y]); cr = m2._crossings; }
            }
        } catch (e) {
            const m2 = { atoms: mol.atoms.map(a => Object.assign({}, a)), bonds: mol.bonds };
            forceField(m2, opts); pos = m2.atoms.map(a => [a.x, a.y]); cr = m2._crossings || 0;
        }
        // orientation
        let cx = 0, cy = 0; pos.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= n; cy /= n;
        let P = pos.map(p => [p[0] - cx, p[1] - cy]);
        {   // canonical: longest axis across
            let sxx = 0, sxy = 0, syy = 0;
            P.forEach(p => { sxx += p[0] * p[0]; sxy += p[0] * p[1]; syy += p[1] * p[1]; });
            const rot = -0.5 * Math.atan2(2 * sxy, sxx - syy), c = Math.cos(rot), s = Math.sin(rot);
            P = P.map(p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c]);
        }
        if (opts.keep) {
            // best rotation (or mirror image) onto the drawing as it was, so a tidy-up does not spin the molecule
            let ox = 0, oy = 0; old.forEach(p => { ox += p[0]; oy += p[1]; }); ox /= n; oy /= n;
            const Q = old.map(p => [(p[0] - ox) / oldScale, (p[1] - oy) / oldScale]);
            let best = null;
            [1, -1].forEach(mir => {
                let sxx = 0, sxy = 0;
                P.forEach((p, i) => { const px = p[0], py = mir * p[1]; sxx += px * Q[i][0] + py * Q[i][1]; sxy += px * Q[i][1] - py * Q[i][0]; });
                // turn to match the drawing, in 30 degree steps so ring edges stay level
                const th = Math.round(Math.atan2(sxy, sxx) / (Math.PI / 6)) * (Math.PI / 6), c = Math.cos(th), s = Math.sin(th);
                const R = P.map(p => { const px = p[0], py = mir * p[1]; return [px * c - py * s, px * s + py * c]; });
                const err = R.reduce((t, p, i) => t + (p[0] - Q[i][0]) ** 2 + (p[1] - Q[i][1]) ** 2, 0);
                if (!best || err < best.err) best = { err, R };
            });
            P = best.R;
        }
        mol.atoms.forEach((a, i) => { a.x = P[i][0]; a.y = P[i][1]; });
        restoreStereo(mol, before);
        mol._crossings = cr;
        return mol;
    }

    NS.layout2D = layout2D;
    NS.layout2DCrossings = (mol) => { const x = new Float64Array(3 * mol.atoms.length); mol.atoms.forEach((a, i) => { x[3 * i] = a.x; x[3 * i + 1] = a.y; }); return bondCrossings(mol, x); };
    if (typeof module !== 'undefined' && module.exports) module.exports = layout2D;
})(typeof window !== 'undefined' ? window : globalThis);
