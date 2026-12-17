/*
 * LogiDFT Builder - geometry helpers for the 3D editing tools (no external library):
 *   eigenvectors (Jacobi), best-fit superposition (Kabsch / Horn quaternion) and RMSD with atom matching,
 *   point-group detection and symmetrisation, bond orders from a 3D structure, hydrogen positions,
 *   Z-matrix writing and reading.
 * Every function works on plain arrays: atoms [{el}] and coordinates [[x, y, z], ...] in Angstrom.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const C = NS.chem || (typeof require !== 'undefined' ? require('./chem.js') : null);
    const RAD = Math.PI / 180;

    // ------------------------------------------------------------------ vectors
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = a => Math.sqrt(dot(a, a));
    const unit = a => { const l = norm(a); return l > 1e-12 ? mul(a, 1 / l) : [0, 0, 0]; };
    const dist = (a, b) => norm(sub(a, b));
    /** Any unit vector perpendicular to a. */
    function perp(a) { const u = unit(a); const t = Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; return unit(cross(u, t)); }
    /** Rotation matrix (row-major 3x3) about a unit axis by angle (radians). */
    function rotMat(axis, ang) {
        const [x, y, z] = unit(axis), c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
        return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
    }
    const mv = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];
    const mm = (A, B) => A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
    const tr = A => [[A[0][0], A[1][0], A[2][0]], [A[0][1], A[1][1], A[2][1]], [A[0][2], A[1][2], A[2][2]]];
    const det3 = A => dot(A[0], cross(A[1], A[2]));
    /** Reflection through the plane with unit normal n. */
    function reflMat(n) { const [a, b, c] = unit(n); return [[1 - 2 * a * a, -2 * a * b, -2 * a * c], [-2 * a * b, 1 - 2 * b * b, -2 * b * c], [-2 * a * c, -2 * b * c, 1 - 2 * c * c]]; }

    /** Eigen-decomposition of a symmetric matrix (Jacobi). Returns {vals, vecs} with vecs[k] the k-th eigenvector, sorted by value. */
    function jacobi(M) {
        const n = M.length, A = M.map(r => r.slice()), V = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
        for (let sweep = 0; sweep < 100; sweep++) {
            let off = 0;
            for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] * A[p][q];
            if (off < 1e-22) break;
            for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
                if (Math.abs(A[p][q]) < 1e-300) continue;
                const th = (A[q][q] - A[p][p]) / (2 * A[p][q]);
                const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
                for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
                for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
                for (let k = 0; k < n; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
            }
        }
        const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => A[a][a] - A[b][b]);
        return { vals: idx.map(i => A[i][i]), vecs: idx.map(i => V.map(r => r[i])) };
    }

    const centroid = (P, w) => { let s = [0, 0, 0], t = 0; P.forEach((p, i) => { const k = w ? w[i] : 1; s = add(s, mul(p, k)); t += k; }); return t ? mul(s, 1 / t) : s; };

    /** Principal axes of a point set (rows of the returned matrix, smallest moment first), about its centre. */
    function principalAxes(P, w) {
        const c = centroid(P, w), I = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        P.forEach((p0, k) => {
            const m = w ? w[k] : 1, p = sub(p0, c), r2 = dot(p, p);
            for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) I[i][j] += m * ((i === j ? r2 : 0) - p[i] * p[j]);
        });
        const e = jacobi(I);
        return { centre: c, moments: e.vals, axes: e.vecs };
    }

    /** Best rotation R and translation (R*mov + t ~ ref) for matched point lists; returns {R, t, rmsd}. */
    function kabsch(ref, mov, w) {
        const cr = centroid(ref, w), cm = centroid(mov, w);
        const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        ref.forEach((r0, k) => { const r = sub(r0, cr), m = sub(mov[k], cm), wk = w ? w[k] : 1; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) S[i][j] += wk * m[i] * r[j]; });
        const [[Sxx, Sxy, Sxz], [Syx, Syy, Syz], [Szx, Szy, Szz]] = S;
        const N = [[Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx], [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz],
            [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy], [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz]];
        const e = jacobi(N), q = e.vecs[3];
        const [q0, q1, q2, q3] = q;
        const R = [[q0 * q0 + q1 * q1 - q2 * q2 - q3 * q3, 2 * (q1 * q2 - q0 * q3), 2 * (q1 * q3 + q0 * q2)],
            [2 * (q1 * q2 + q0 * q3), q0 * q0 - q1 * q1 + q2 * q2 - q3 * q3, 2 * (q2 * q3 - q0 * q1)],
            [2 * (q1 * q3 - q0 * q2), 2 * (q2 * q3 + q0 * q1), q0 * q0 - q1 * q1 - q2 * q2 + q3 * q3]];
        const t = sub(cr, mv(R, cm));
        let s = 0, tw = 0;
        mov.forEach((m, k) => { const d = sub(add(mv(R, m), t), ref[k]), wk = w ? w[k] : 1; s += wk * dot(d, d); tw += wk; });
        return { R, t, rmsd: Math.sqrt(s / (tw || 1)) };
    }

    // ------------------------------------------------------------------ bonds and atom classes
    function bondsFrom(atoms, P) {
        const b = [];
        for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) {
            const d = dist(P[i], P[j]), lim = (C.covR(atoms[i].el) + C.covR(atoms[j].el)) * 1.2 + 0.05;
            if (d > 0.4 && d < lim) b.push({ a: i, b: j, order: 1 });
        }
        return b;
    }
    /** Topological classes (extended connectivity) as strings: equal strings = equivalent by the bonding pattern. */
    function atomClasses(atoms, bonds, iters) {
        const n = atoms.length, adj = atoms.map(() => []);
        bonds.forEach(b => { adj[b.a].push(b.b); adj[b.b].push(b.a); });
        let inv = atoms.map((a, i) => a.el + adj[i].length);
        const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
        for (let it = 0; it < (iters || 5); it++) inv = inv.map((v, i) => hash(v + '|' + adj[i].map(j => inv[j]).sort().join(',')));
        return inv.slice(0, n);
    }

    /**
     * Superposes `mov` on `ref` and returns {rmsd, map (ref index -> mov index), R, t, n}. Atoms are matched through
     * their bonding pattern when the two files list them in different orders; heavyOnly uses heavy atoms only.
     */
    function superpose(refAtoms, refP, movAtoms, movP, heavyOnly) {
        const pick = A => A.map((a, i) => i).filter(i => !heavyOnly || A[i].el !== 'H');
        const ri = pick(refAtoms), mi = pick(movAtoms);
        if (ri.length !== mi.length || !ri.length) return { ok: false, reason: `The structures have different atoms (${ri.length} and ${mi.length}${heavyOnly ? ' heavy atoms' : ' atoms'}).` };
        const sameOrder = ri.every((i, k) => refAtoms[i].el === movAtoms[mi[k]].el);
        const comp = A => A.map(a => a.el).sort().join(',');
        if (!sameOrder && comp(ri.map(i => refAtoms[i])) !== comp(mi.map(i => movAtoms[i]))) return { ok: false, reason: 'The structures have different formulas.' };
        const fit = map => { const r = ri.map(i => refP[i]), m = ri.map((i, k) => movP[map[k]]); return Object.assign(kabsch(r, m), { map }); };
        let best = null;
        if (sameOrder) best = fit(mi.slice());
        // atoms in another order (or a symmetric group listed differently): match by class and nearest position
        const rc = atomClasses(refAtoms, bondsFrom(refAtoms, refP)), mc = atomClasses(movAtoms, bondsFrom(movAtoms, movP));
        const classOK = ri.every(i => mi.some(j => mc[j] === rc[i]));
        const key = classOK ? (i, j) => rc[i] === mc[j] : (i, j) => refAtoms[i].el === movAtoms[j].el;
        const assign = (R, t) => {
            const pairs = [];
            ri.forEach((i, k) => mi.forEach(j => { if (key(i, j)) pairs.push([dist(refP[i], add(mv(R, movP[j]), t)), k, j]); }));
            pairs.sort((a, b) => a[0] - b[0]);
            const used = new Set(), map = new Array(ri.length).fill(-1);
            pairs.forEach(([, k, j]) => { if (map[k] < 0 && !used.has(j)) { map[k] = j; used.add(j); } });
            return map.every(j => j >= 0) ? map : null;
        };
        const pa = principalAxes(ri.map(i => refP[i])), pb = principalAxes(mi.map(j => movP[j]));
        const A = pa.axes, Bv = pb.axes;
        const starts = [];
        [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].forEach(s => {
            const Bs = Bv.map((v, k) => mul(v, s[k]));
            const R = mm(tr(A), Bs);   // columns: maps mov axes onto ref axes
            starts.push({ R, t: sub(pa.centre, mv(R, pb.centre)) });
        });
        if (best) starts.push({ R: best.R, t: best.t });
        starts.forEach(s0 => {
            let R = s0.R, t = s0.t, cur = null;
            for (let it = 0; it < 6; it++) {
                const map = assign(R, t); if (!map) break;
                const f = fit(map);
                if (cur && f.rmsd >= cur.rmsd - 1e-9) { cur = cur.rmsd <= f.rmsd ? cur : f; break; }
                cur = f; R = f.R; t = f.t;
            }
            if (cur && (!best || cur.rmsd < best.rmsd - 1e-9)) best = cur;
        });
        if (!best) return { ok: false, reason: 'The atoms could not be matched.' };
        const full = new Map(); ri.forEach((i, k) => full.set(i, best.map[k]));
        return { ok: true, rmsd: best.rmsd, R: best.R, t: best.t, map: full, n: ri.length, reordered: !sameOrder || best.map.some((j, k) => j !== mi[k]) };
    }

    // ------------------------------------------------------------------ point groups
    const MASS = el => (C.Z(el) || 1) * 2;   // mass-like weight; only the centre needs it

    /** Matches each atom to its image under op (a function on vectors); returns the permutation or null. */
    function permFor(atoms, P, op, tol) {
        const n = P.length, perm = new Array(n), used = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
            const q = op(P[i]);
            let bj = -1, bd = tol;
            for (let j = 0; j < n; j++) { if (used[j] || atoms[j].el !== atoms[i].el) continue; const d = dist(q, P[j]); if (d < bd) { bd = d; bj = j; } }
            if (bj < 0) return null;
            perm[i] = bj; used[bj] = 1;
        }
        return perm;
    }

    /**
     * Point group of a structure. Returns {name, centre, elements:[{kind:'C'|'S'|'s'|'i', n, axis|normal, label, sub}], ops:[{M, perm}]}.
     * tol: largest distance (A) between an atom and its image.
     */
    function pointGroup(atoms, P0, tol) {
        tol = tol || 0.1;
        const n = atoms.length;
        const w = atoms.map(a => MASS(a.el));
        const c = centroid(P0, w), P = P0.map(p => sub(p, c));
        const out = { centre: c, elements: [], ops: [] };
        if (n === 1) { out.name = 'Kh'; return out; }
        const pa = principalAxes(P0, w);
        const test = (M) => permFor(atoms, P, v => mv(M, v), tol);
        const ops = [];
        const addOp = (M, perm) => { ops.push({ M, perm }); };
        const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
        addOp(I3, atoms.map((a, i) => i));
        // linear molecule
        const span = Math.max(...P.map(p => norm(p))) || 1;
        const ax0 = pa.axes[0];
        const linear = P.every(p => norm(cross(p, ax0)) < tol);
        if (linear) {
            const inv = test([[-1, 0, 0], [0, -1, 0], [0, 0, -1]]);
            out.name = inv ? 'D∞h' : 'C∞v';
            out.elements.push({ kind: 'C', n: 0, axis: ax0, label: 'C∞' });
            if (inv) { out.elements.push({ kind: 'i', label: 'i' }); out.elements.push({ kind: 's', normal: ax0, label: 'σh', sub: 'h' }); }
            // symmetrise along the line: inversion (if any) plus projection onto the axis
            if (inv) addOp([[-1, 0, 0], [0, -1, 0], [0, 0, -1]], inv);
            out.ops = ops; out.linear = true; out.axis = ax0;
            return out;
        }
        // candidate directions
        const dirs = [];
        const pushDir = v => { const u = unit(v); if (norm(u) < 0.5) return; if (dirs.some(d => Math.abs(dot(d, u)) > 0.9995)) return; dirs.push(u); };
        pa.axes.forEach(pushDir);
        // atoms grouped by element and distance from the centre: images of an atom are in its own group
        const groups = new Map();
        P.forEach((p, i) => { const k = atoms[i].el + ':' + Math.round(norm(p) / (2 * tol)); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
        const gl = Array.from(groups.values()).sort((a, b) => a.length - b.length);
        const small = gl.filter(g => g.length >= 1).slice(0, 3);
        small.forEach(g => {
            g.forEach(i => { if (norm(P[i]) > tol) pushDir(P[i]); });
            for (let a = 0; a < g.length && a < 40; a++) for (let b = a + 1; b < g.length && b < 40; b++) {
                const pi = P[g[a]], pj = P[g[b]];
                pushDir(add(pi, pj)); pushDir(cross(pi, pj)); pushDir(sub(pi, pj));
            }
            // normals of planes through three equivalent atoms (the 3-fold axes of cubic groups)
            if (g.length <= 14) for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) for (let d = b + 1; d < g.length; d++) {
                pushDir(cross(sub(P[g[b]], P[g[a]]), sub(P[g[d]], P[g[a]])));
            }
        });
        // proper rotations
        const axes = [];
        dirs.forEach(d => {
            for (let k = 8; k >= 2; k--) {
                const perm = test(rotMat(d, 2 * Math.PI / k));
                if (perm) { axes.push({ axis: d, n: k }); break; }
            }
        });
        // inversion
        const invM = [[-1, 0, 0], [0, -1, 0], [0, 0, -1]];
        const invP = test(invM);
        // mirror planes: normals from candidate directions, plus planes that hold a found axis and an atom
        const nrm = dirs.slice();
        const pushN = v => { const u = unit(v); if (norm(u) < 0.5) return; if (nrm.some(d => Math.abs(dot(d, u)) > 0.9995)) return; nrm.push(u); };
        axes.forEach(a => { P.forEach(p => pushN(cross(a.axis, p))); axes.forEach(b => pushN(cross(a.axis, b.axis))); });
        const planes = [];
        nrm.forEach(d => { const perm = test(reflMat(d)); if (perm && !planes.some(p => Math.abs(dot(p.normal, d)) > 0.9995)) planes.push({ normal: d, perm }); });
        // improper rotations S2n along each axis (and principal axes)
        const imp = [];
        const sCand = axes.map(a => a.axis).concat(pa.axes);
        sCand.forEach(d => {
            if (imp.some(s => Math.abs(dot(s.axis, d)) > 0.9995)) return;
            for (let k = 12; k >= 4; k -= 2) {
                const M = mm(reflMat(d), rotMat(d, 2 * Math.PI / k));
                if (test(M)) { imp.push({ axis: d, n: k }); break; }
            }
        });
        // ---- classify
        const nMax = axes.reduce((m, a) => Math.max(m, a.n), 1);
        const cnt = k => axes.filter(a => a.n === k).length;
        const c3 = axes.filter(a => a.n >= 3).length;
        let name = 'C1', main = null;
        if (c3 >= 2 && cnt(3) + cnt(5) >= 4) {   // cubic groups
            if (cnt(5)) name = invP ? 'Ih' : 'I';
            else if (cnt(4) >= 3) name = invP ? 'Oh' : 'O';
            else name = invP ? 'Th' : planes.length ? 'Td' : 'T';
        } else if (nMax < 2) {
            name = planes.length ? 'Cs' : invP ? 'Ci' : 'C1';
        } else {
            const top = axes.filter(a => a.n === nMax);
            main = top[0];
            if (top.length > 1) {   // D2-type: prefer the axis that the most planes contain
                main = top.map(a => ({ a, k: planes.filter(p => Math.abs(dot(p.normal, a.axis)) < 0.02).length })).sort((x, y) => y.k - x.k)[0].a;
            }
            const m = main.axis;
            const perpC2 = axes.filter(a => a !== main && a.n === 2 && Math.abs(dot(a.axis, m)) < 0.02).length;
            const sh = planes.some(p => Math.abs(Math.abs(dot(p.normal, m)) - 1) < 0.02);
            const sv = planes.filter(p => Math.abs(dot(p.normal, m)) < 0.02).length;
            const nn = nMax;
            if (perpC2 >= nn || (nn === 2 && perpC2 >= 2)) name = sh ? `D${nn}h` : sv >= nn ? `D${nn}d` : `D${nn}`;
            else if (sh) name = `C${nn}h`;
            else if (sv >= nn) name = `C${nn}v`;
            else if (imp.some(s => Math.abs(Math.abs(dot(s.axis, m)) - 1) < 0.02 && s.n === 2 * nn)) name = `S${2 * nn}`;
            else name = `C${nn}`;
        }
        out.name = name;
        // ---- elements (for the list and the drawing)
        const mAxis = main ? main.axis : null;
        axes.forEach(a => out.elements.push({ kind: 'C', n: a.n, axis: a.axis, label: 'C' + a.n }));
        planes.forEach(p => {
            let sub2 = '';
            if (mAxis) sub2 = Math.abs(Math.abs(dot(p.normal, mAxis)) - 1) < 0.02 ? 'h' : Math.abs(dot(p.normal, mAxis)) < 0.02 ? (/^D/.test(name) && /d$/.test(name) ? 'd' : 'v') : '';
            out.elements.push({ kind: 's', normal: p.normal, label: 'σ' + sub2, sub: sub2 });
        });
        if (invP) out.elements.push({ kind: 'i', label: 'i' });
        imp.forEach(s => { if (!axes.some(a => Math.abs(dot(a.axis, s.axis)) > 0.9995 && a.n === s.n)) out.elements.push({ kind: 'S', n: s.n, axis: s.axis, label: 'S' + s.n }); });
        // ---- all operations of the group (closed under products), each with its atom permutation
        const gens = [];
        axes.forEach(a => gens.push(rotMat(a.axis, 2 * Math.PI / a.n)));
        planes.forEach(p => gens.push(reflMat(p.normal)));
        if (invP) gens.push(invM);
        imp.forEach(s => gens.push(mm(reflMat(s.axis), rotMat(s.axis, 2 * Math.PI / s.n))));
        const same = (A, B) => A.every((r, i) => r.every((v, j) => Math.abs(v - B[i][j]) < 0.02));
        const mats = [I3];
        const addM = M => { if (!mats.some(X => same(X, M))) { mats.push(M); return true; } return false; };
        gens.forEach(addM);
        for (let grow = true, guard = 0; grow && guard < 6 && mats.length <= 120; guard++) {
            grow = false;
            const cur = mats.slice();
            for (const A of cur) for (const B2 of cur) { if (addM(mm(A, B2))) grow = true; if (mats.length > 120) break; }
        }
        out.ops = [];
        const seenOp = new Set();
        mats.forEach(M => {
            const perm = permFor(atoms, P, v => mv(M, v), tol * 1.5); if (!perm) return;
            // one operation per (permutation, proper/improper): near-duplicate matrices from the closure collapse here
            const key = (det3(M) > 0 ? '+' : '-') + perm.join(',');
            if (seenOp.has(key)) return; seenOp.add(key); out.ops.push({ M, perm });
        });
        out.order = out.ops.length;
        return out;
    }

    /** Coordinates snapped to the exact point group found by pointGroup (same tolerance). */
    function symmetrise(atoms, P0, pg) {
        if (!pg || !pg.ops || !pg.ops.length) return P0.map(p => p.slice());
        const c = pg.centre;
        let P = P0.map(p => sub(p, c));
        if (pg.linear) {   // put every atom on the axis
            const a = pg.axis;
            P = P.map(p => mul(a, dot(p, a)));
        }
        for (let it = 0; it < 3; it++) {
            const next = P.map(() => [0, 0, 0]);
            pg.ops.forEach(o => {
                const Mt = tr(o.M);
                // the image of atom i is atom perm[i]: so atom j = perm[i] is approximated by M p_i, and p_i by M^T p_perm[i]
                P.forEach((_, i) => { next[i] = add(next[i], mv(Mt, P[o.perm[i]])); });
            });
            P = next.map(p => mul(p, 1 / pg.ops.length));
        }
        return P.map(p => add(p, c));
    }

    // ------------------------------------------------------------------ bond orders from geometry
    const VAL = { C: 4, N: 3, O: 2, S: 2, P: 3, B: 3, Si: 4, Se: 2, F: 1, Cl: 1, Br: 1, I: 1, H: 1 };
    /**
     * Single / double / triple bonds for a 3D structure whose bonds have no orders (xyz, logs): each atom gets the
     * multiple bonds its valence asks for, using only bonds short enough to be multiple. Bonds to metals are left single.
     * Returns a new bond list.
     */
    function assignOrders(atoms, P, bonds) {
        const n = atoms.length, out = bonds.map(b => ({ a: b.a, b: b.b, order: 1 }));
        const organic = i => VAL[atoms[i].el] !== undefined;
        const deg = new Array(n).fill(0);
        out.forEach(b => { if (organic(b.a) && organic(b.b)) { deg[b.a]++; deg[b.b]++; } });
        const cap = atoms.map((a, i) => {
            if (!organic(i)) return 0;
            const v = VAL[a.el] - (a.charge ? Math.abs(a.charge) * (a.el === 'N' ? -1 : 1) : 0);
            return Math.max(0, v - deg[i]);
        });
        const ratio = b => dist(P[b.a], P[b.b]) / (C.covR(atoms[b.a].el) + C.covR(atoms[b.b].el));
        const cand = out.filter(b => organic(b.a) && organic(b.b) && atoms[b.a].el !== 'H' && atoms[b.b].el !== 'H');
        // triple bonds first (very short, both atoms need two more)
        cand.forEach(b => { if (cap[b.a] >= 2 && cap[b.b] >= 2 && ratio(b) < 0.84) { b.order = 3; cap[b.a] -= 2; cap[b.b] -= 2; } });
        const dbl = cand.filter(b => b.order === 1 && ratio(b) < 0.955).sort((p, q) => ratio(p) - ratio(q));
        // b-matching by depth-first search with backtracking (Kekule structures of fused rings need it)
        const atomsNeed = Array.from(new Set(dbl.flatMap(b => [b.a, b.b]))).filter(i => cap[i] > 0);
        const opts = new Map(); atomsNeed.forEach(i => opts.set(i, dbl.filter(b => b.a === i || b.b === i)));
        atomsNeed.sort((p, q) => opts.get(p).length - opts.get(q).length);
        let steps = 0, bestSet = null, bestLeft = Infinity, skipped = 0;
        const chosen = new Set();
        const left = () => atomsNeed.reduce((s, i) => s + cap[i], 0);
        function go(k) {
            if (++steps > 40000) return true;
            while (k < atomsNeed.length && cap[atomsNeed[k]] <= 0) k++;
            const l = left() + skipped;
            if (l < bestLeft) { bestLeft = l; bestSet = new Set(chosen); }
            if (k >= atomsNeed.length || l === 0) return l === 0;
            const i = atomsNeed[k];
            for (const b of opts.get(i)) {
                const j = b.a === i ? b.b : b.a;
                if (chosen.has(b) || cap[j] <= 0) continue;
                chosen.add(b); cap[i]--; cap[j]--;
                if (go(k)) return true;
                chosen.delete(b); cap[i]++; cap[j]++;
            }
            // leave this atom unsatisfied (radical, charge, metal complex) and go on
            const save = cap[i]; cap[i] = 0; skipped += save;
            const r = go(k + 1);
            cap[i] = save; skipped -= save;
            return r;
        }
        go(0);
        (bestSet || chosen).forEach(b => { b.order = 2; });
        return out;
    }

    // ------------------------------------------------------------------ hydrogen (and new-atom) positions
    const XH = { C: 1.09, N: 1.01, O: 0.96, S: 1.34, P: 1.42, B: 1.19, Si: 1.48, Se: 1.46, F: 0.92, Cl: 1.27, Br: 1.41, I: 1.61, Ge: 1.53, Sn: 1.70 };
    const bondLen = (a, b) => (a === 'H' ? XH[b] : b === 'H' ? XH[a] : null) || (C.covR(a) + C.covR(b));

    /**
     * Unit directions for `k` new substituents on a centre that already has bonds along `have` (unit vectors).
     * geom: 'lin', 'tri' or 'tet' (total coordination 2, 3 or 4); ref: an optional direction to stagger against.
     */
    function newDirections(have, k, geom, ref) {
        const m = have.length, total = m + k, out = [];
        if (!k) return out;
        const fallback = () => {   // spread as far as possible from what is there (any coordination)
            const pts = [], N = 400, cur = have.slice();
            for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), t = i * 2.399963; pts.push([r * Math.cos(t), y, r * Math.sin(t)]); }
            for (let q = 0; q < k; q++) {
                let best = null, bs = -9;
                pts.forEach(p => { const s = cur.length ? Math.min(...cur.map(u => Math.acos(Math.max(-1, Math.min(1, dot(p, u)))))) : 1; if (s > bs) { bs = s; best = p; } });
                out.push(best); cur.push(best);
            }
            return out;
        };
        if (geom === 'lin' || total <= 2 && geom !== 'tri' && geom !== 'tet') {
            if (m === 0) { out.push([1, 0, 0]); if (k > 1) out.push([-1, 0, 0]); return out; }
            if (m === 1) { out.push(mul(have[0], -1)); return out.slice(0, k); }
            return fallback();
        }
        const pick = (cands) => { const c = cands.slice(0, k); return c.length === k ? c : fallback(); };
        if (geom === 'tri') {
            if (m === 0) return pick([[1, 0, 0], [-0.5, Math.sqrt(3) / 2, 0], [-0.5, -Math.sqrt(3) / 2, 0]]);
            if (m === 1) {
                const u = have[0];
                let p = ref ? unit(sub(ref, mul(u, dot(ref, u)))) : perp(u);
                if (norm(p) < 0.5) p = perp(u);
                const c = Math.cos(120 * RAD), s = Math.sin(120 * RAD);
                return pick([add(mul(u, c), mul(p, s)), add(mul(u, c), mul(p, -s))]);
            }
            if (m === 2) return pick([unit(mul(add(have[0], have[1]), -1))]);
            return fallback();
        }
        // tetrahedral
        if (m === 0) return pick([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(unit));
        if (m === 1) {
            const u = have[0];
            let p = ref ? unit(sub(ref, mul(u, dot(ref, u)))) : perp(u);
            if (norm(p) < 0.5) p = perp(u);
            const q = cross(u, p), c = -1 / 3, s = Math.sqrt(8 / 9), res = [];
            for (let t = 0; t < 3; t++) { const ph = (180 + 120 * t) * RAD; res.push(add(mul(u, c), mul(add(mul(p, Math.cos(ph)), mul(q, Math.sin(ph))), s))); }
            return pick(res);
        }
        if (m === 2) {
            const b = unit(mul(add(have[0], have[1]), -1)), nn = unit(cross(have[0], have[1]));
            if (norm(b) < 0.5 || norm(nn) < 0.5) return fallback();
            const h = 54.75 * RAD;
            return pick([add(mul(b, Math.cos(h)), mul(nn, Math.sin(h))), add(mul(b, Math.cos(h)), mul(nn, -Math.sin(h)))]);
        }
        if (m === 3) { const v = unit(mul(add(add(have[0], have[1]), have[2]), -1)); return norm(v) > 0.5 ? pick([v]) : fallback(); }
        return fallback();
    }

    // ------------------------------------------------------------------ Z-matrix
    function angDeg(a, b, c) { const u = unit(sub(a, b)), v = unit(sub(c, b)); return Math.acos(Math.max(-1, Math.min(1, dot(u, v)))) / RAD; }
    function dihDeg(a, b, c, d) {
        const b1 = sub(b, a), b2 = sub(c, b), b3 = sub(d, c), n1 = cross(b1, b2), n2 = cross(b2, b3);
        const m1 = cross(n1, unit(b2));
        return Math.atan2(dot(m1, n2), dot(n1, n2)) / RAD;
    }
    /** Z-matrix rows [{el, r:[atom, value], a:[atom, value], d:[atom, value]}] (atoms 0-based); references follow the bonds when possible. */
    function toZMatrix(atoms, P, bonds) {
        const n = atoms.length, adj = atoms.map(() => []);
        (bonds || []).forEach(b => { adj[b.a].push(b.b); adj[b.b].push(b.a); });
        const rows = [];
        const nearestBefore = (i, not) => {
            const prev = adj[i].filter(j => j < i && !not.includes(j));
            if (prev.length) return prev[0];
            let best = -1, bd = 1e9;
            for (let j = 0; j < i; j++) { if (not.includes(j)) continue; const d = dist(P[i], P[j]); if (d < bd) { bd = d; best = j; } }
            return best;
        };
        for (let i = 0; i < n; i++) {
            const row = { el: atoms[i].el };
            if (i >= 1) { const a = nearestBefore(i, []); row.r = [a, dist(P[i], P[a])]; }
            if (i >= 2) {
                const a = row.r[0];
                let b = nearestBefore(a, [i]); if (b < 0 || b >= i || b === a) b = nearestBefore(i, [a]);
                // avoid a straight line (the dihedral would be undefined)
                let ang = angDeg(P[i], P[a], P[b]);
                if (ang > 178 || ang < 2) { for (let j = 0; j < i; j++) if (j !== a) { const t = angDeg(P[i], P[a], P[j]); if (t < 178 && t > 2) { b = j; ang = t; break; } } }
                row.a = [b, ang];
            }
            if (i >= 3) {
                const a = row.r[0], b = row.a[0];
                let c = -1;
                const tries = adj[b].filter(j => j < i && j !== a).concat(Array.from({ length: i }, (_, j) => j));
                for (const j of tries) { if (j === a || j === b) continue; const t = angDeg(P[a], P[b], P[j]); if (t > 2 && t < 178) { c = j; break; } }
                if (c < 0) c = [0, 1, 2].find(j => j !== a && j !== b);
                row.d = [c, dihDeg(P[i], P[a], P[b], P[c])];
            }
            rows.push(row);
        }
        return rows;
    }
    function zmatText(rows) {
        const f = (v, d) => v.toFixed(d);
        return rows.map(r => {
            let s = r.el.padEnd(3);
            if (r.r) s += ' ' + String(r.r[0] + 1).padStart(4) + ' ' + f(r.r[1], 6).padStart(11);
            if (r.a) s += ' ' + String(r.a[0] + 1).padStart(4) + ' ' + f(r.a[1], 4).padStart(10);
            if (r.d) s += ' ' + String(r.d[0] + 1).padStart(4) + ' ' + f(r.d[1], 4).padStart(10);
            return s;
        }).join('\n');
    }
    /** Z-matrix text (Gaussian style, numeric values, atoms numbered from 1) -> {atoms:[{el}], P}. Throws with the line at fault. */
    function parseZMatrix(text) {
        const lines = String(text).replace(/\r/g, '').split('\n').map(l => l.replace(/[!#].*$/, '').trim()).filter(Boolean);
        const atoms = [], P = [];
        lines.forEach((l, i) => {
            const t = l.split(/[\s,]+/);
            const el = (t[0].match(/^[A-Z][a-z]?/) || [''])[0];
            if (!el || !C.known(el)) throw new Error(`Line ${i + 1}: "${t[0]}" is not an element`);
            const num = k => { const v = parseFloat(t[k]); if (!Number.isFinite(v)) throw new Error(`Line ${i + 1}: "${t[k] === undefined ? '' : t[k]}" is not a number (variables are not supported; write the values)`); return v; };
            const ref = k => { const v = Math.round(num(k)) - 1; if (v < 0 || v >= i) throw new Error(`Line ${i + 1}: atom ${t[k]} must come earlier`); return v; };
            const need = Math.min(i, 3) * 2 + 1;
            if (t.length < need) throw new Error(`Line ${i + 1}: needs ${need - 1} numbers after the element`);
            let p;
            if (i === 0) p = [0, 0, 0];
            else if (i === 1) p = [0, 0, num(2)];
            else {
                const a = ref(1), r = num(2), b = ref(3), th = num(4) * RAD;
                let c = null, ph = 0;
                if (i >= 3) { c = ref(5); ph = -num(6) * RAD; }   // NeRF turns the other way from the IUPAC sign
                const A = P[a], Bp = P[b];
                let Cp = c !== null ? P[c] : add(Bp, perp(sub(A, Bp)));
                if (i === 2) Cp = add(Bp, [1, 0, 0]).map((v, k) => (k === 1 ? v + 1 : v));
                // NeRF: place the atom at distance r from a, angle th to b, dihedral ph to c
                const bc = unit(sub(A, Bp)), nn = unit(cross(sub(Bp, Cp), bc));
                const nnUse = norm(nn) < 0.5 ? perp(bc) : nn;
                const m = [bc, cross(nnUse, bc), nnUse];
                const d2 = [-r * Math.cos(th), r * Math.sin(th) * Math.cos(ph), r * Math.sin(th) * Math.sin(ph)];
                p = add(A, add(add(mul(m[0], d2[0]), mul(m[1], d2[1])), mul(m[2], d2[2])));
            }
            atoms.push({ el }); P.push(p);
        });
        return { atoms, P };
    }

    NS.molmath = {
        add, sub, mul, dot, cross, norm, unit, dist, perp, rotMat, reflMat, mv, mm, tr, det3, jacobi, centroid, principalAxes, kabsch,
        bondsFrom, atomClasses, superpose, pointGroup, symmetrise, assignOrders, newDirections, bondLen, toZMatrix, zmatText, parseZMatrix, angDeg, dihDeg
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = NS.molmath;
})(typeof window !== 'undefined' ? window : globalThis);
