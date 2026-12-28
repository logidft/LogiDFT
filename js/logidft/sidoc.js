/*
 * LogiDFT - SI document builder.
 * Builds a Supporting-Information "DFT Calculations" section in the layout of a journal SI:
 *   heading + methods paragraph, energy-profile figure with caption, single-point energy table,
 *   then one block per optimised geometry (imaginary frequencies, energies, thermal corrections,
 *   Cartesian coordinates). Pure functions only: the model is built here, and the Word / PDF writers
 *   receive the `docx` / `jsPDF` libraries as arguments so the same code runs in the browser and in Node tests.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});

    const f6 = v => (v === null || v === undefined || isNaN(v) ? 'N/A' : v.toFixed(6));
    const f7 = v => (v === null || v === undefined || isNaN(v) ? 'N/A' : v.toFixed(7));

    // ------------------------------------------------------------------ methods paragraph

    /** Pull "method/basis", dispersion and solvent out of a Gaussian route line. Returns null when nothing usable is found. */
    function parseLevel(route, program) {
        if (!route || program !== 'Gaussian') return null;
        const low = route.toLowerCase();
        // R / U / RO reference prefix (rob3lyp, ub3lyp) - but not the r of revTPSS, revPBE, RPBE, rPW86
        const mb = low.match(/(?:^|\s)(?:(?!rev|rpbe|rpw)(?:ro|r|u)(?=[a-z]))?([a-z0-9\-+*()]+)\/([a-z0-9\-+*(),]+)/);
        if (!mb) return null;
        let method = mb[1].toUpperCase(), basis = mb[2];
        if (/^def2/.test(basis)) basis = 'def2' + basis.slice(4).toUpperCase();
        else basis = basis.replace(/[a-z]+/g, m => m.toUpperCase()).replace(/\(([A-Z,]+)\)/g, (x, g) => '(' + g.toLowerCase() + ')');
        const disp = low.match(/empiricaldispersion\s*=\s*\(?\s*(gd3bj|gd3|gd2)/);
        if (disp) method += disp[1] === 'gd3bj' ? '-D3(BJ)' : disp[1] === 'gd3' ? '-D3' : '-D2';
        let solvent = null;
        const sm = low.match(/scrf\s*=\s*\(([^)]*)\)/) || low.match(/scrf\s*=\s*([a-z0-9,=\-]+)/);
        if (sm) {
            const parts = sm[1].split(',').map(x => x.trim());
            const model = (parts.find(p => /^(smd|pcm|cpcm|iefpcm|ipcm|sciprcm)$/.test(p)) || 'PCM').toUpperCase();
            const sv = parts.find(p => /^solvent\s*=/.test(p));
            solvent = { model, name: sv ? sv.split('=')[1].trim() : '' };
        }
        return { method, basis, solvent };
    }

    function levelText(lv) {
        if (!lv) return '[level of theory]';
        const core = `${lv.method}/${lv.basis}`;
        return lv.solvent ? `${lv.solvent.model}${lv.solvent.name ? '(' + lv.solvent.name + ')' : ''}/${core}` : core;
    }

    function programName(files) {
        const p = (files.find(f => f.program) || {}).program || '';
        return p === 'Gaussian' ? 'Gaussian 16' : p || '[program]';
    }

    /** Default, editable methods paragraph assembled from what the logs say. */
    function methodsText(files, unitLabel) {
        const withFreq = files.find(f => f.freqRoute), withSp = files.find(f => f.energySource === 'sp');
        const prog = programName(files);
        const optLv = withFreq ? parseLevel(withFreq.freqRoute, withFreq.program) : null;
        const spLv = withSp ? parseLevel(withSp.route, withSp.program) : null;
        const optSolv = optLv && optLv.solvent;
        const parts = [];
        parts.push(`All calculations were performed with ${prog}.`);
        parts.push(`Geometries were optimized ${optSolv ? 'in solution' : 'in the gas phase'} at the ${levelText(optLv)} level of theory.`);
        parts.push('Harmonic vibrational frequency analyses were performed at the same level to characterize the stationary points as minima (no imaginary frequency) or transition states (one imaginary frequency), and to obtain the enthalpy and free-energy contributions at 298.15 K and 1 atm.');
        if (withSp) {
            parts.push(`Single-point energies were computed at the ${levelText(spLv)} level of theory, and the Gibbs free-energy corrections from the frequency calculations were added to these single-point energies.`);
        }
        const corr = files.find(f => f.rawThermo && f.thermoLabel);
        if (corr) parts.push(`The thermal corrections were then recomputed with ${corr.thermoLabel}.`);
        parts.push(`Relative energies in the energy profile are given in ${unitLabel}.`);
        return parts.join(' ');
    }

    // ------------------------------------------------------------------ 3D structure picture (drawn like the Structures viewer)

    const CPK = { H: '#f4f4f4', C: '#8c8c8c', N: '#3050f8', O: '#e8191c', B: '#ffb5b5', F: '#90e050', Si: '#f0c8a0', P: '#ff8000', S: '#ffd22e',
        Cl: '#1ff01f', Br: '#a62929', I: '#940094', Ni: '#50d050', Pd: '#006985', Pt: '#d0d0e0', Cu: '#c88033', Fe: '#e06633', Co: '#f090a0', Zn: '#7d80b0',
        Ru: '#248f8f', Rh: '#0a7d8c', Ir: '#175487', Au: '#ffd123', Ag: '#c0c0c0', Mn: '#9c7ac7', Ti: '#bfc2c7', Li: '#cc80ff', Na: '#ab5cf2', K: '#8f40d4', Mg: '#8aff00', Ca: '#3dff00' };
    let svgSeq = 0;

    function shade(hex, t) { // t>0 lightens, t<0 darkens
        const n = parseInt(hex.slice(1), 16), tgt = t >= 0 ? 255 : 0, a = Math.abs(t);
        const c = v => Math.round(v + (tgt - v) * a);
        return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(c).map(v => v.toString(16).padStart(2, '0')).join('');
    }

    // van der Waals radii (Å) for the spacefill style, as in 3Dmol
    const VDW = { H: 1.2, C: 1.7, N: 1.55, O: 1.52, F: 1.47, P: 1.8, S: 1.8, Cl: 1.75, Br: 1.85, I: 1.98, B: 1.92, Si: 2.1, Li: 1.82, Na: 2.27, K: 2.75, Mg: 1.73 };

    /** Rotates v by the unit quaternion q = [x, y, z, w] (as three.js applyQuaternion). */
    function rotateQ(v, q) {
        const [x, y, z] = v, [qx, qy, qz, qw] = q;
        const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
        return [ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx];
    }

    // ------------------------------------------------------------------ SI view
    // Learned from hand-made SI pictures (GaussView ball-and-stick, eight structures from a published SI):
    //  * the camera looks down the thinnest principal axis of the heavy atoms (the molecule seen flat-on),
    //    with the upright molecule then tipped 25 degrees (top-right edge away) so the picture keeps some depth;
    //  * of the two faces the one hiding fewer atoms is shown (on a tie the metal nearer the reader, or an organic
    //    molecule's heteroatoms farther); when the two short axes are nearly equal
    //    (a roughly round complex) both are tried;
    //  * in the picture plane: organic molecules have their heteroatoms up; a metal complex with a free
    //    substrate oxygen (> 2.6 A from the metal) has the substrate above the metal; any other complex
    //    lies with its long axis across and the metal on the right;
    //  * the picture's longest side is about 0.55 in + 0.16 in per A of molecule, between 1.2 and 2.6 in.

    /** Eigen-decomposition of a symmetric 3x3 matrix (Jacobi). Returns {w:[...], v:[[col0],[col1],[col2]]} ascending. */
    function eig3(A) {
        const a = A.map(r => r.slice()), V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
        for (let it = 0; it < 50; it++) {
            let p = 0, q = 1;
            if (Math.abs(a[0][2]) > Math.abs(a[p][q])) { p = 0; q = 2; }
            if (Math.abs(a[1][2]) > Math.abs(a[p][q])) { p = 1; q = 2; }
            if (Math.abs(a[p][q]) < 1e-12) break;
            const th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]), c = Math.cos(th), s = Math.sin(th);
            for (let k = 0; k < 3; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
            for (let k = 0; k < 3; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
            for (let k = 0; k < 3; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
        }
        const idx = [0, 1, 2].sort((i, j) => a[i][i] - a[j][j]);
        return { w: idx.map(i => a[i][i]), v: idx.map(i => [V[0][i], V[1][i], V[2][i]]) };
    }
    const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const mul3 = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
    const rotZ = d => { const c = Math.cos(d), s = Math.sin(d); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
    /** Rotation by t about the in-screen axis at right angles to screen direction dir. */
    function tiltM(t, dir) {
        const k = [-Math.sin(dir), Math.cos(dir), 0], c = Math.cos(t), s = Math.sin(t), C = 1 - c;
        return [[c + k[0] * k[0] * C, k[0] * k[1] * C - k[2] * s, k[0] * k[2] * C + k[1] * s],
            [k[1] * k[0] * C + k[2] * s, c + k[1] * k[1] * C, k[1] * k[2] * C - k[0] * s],
            [k[2] * k[0] * C - k[1] * s, k[2] * k[1] * C + k[0] * s, c + k[2] * k[2] * C]];
    }
    /** Unit quaternion [x, y, z, w] of a rotation matrix (rows = screen axes). */
    function quatOf(R) {
        const t = R[0][0] + R[1][1] + R[2][2];
        let x, y, z, w;
        if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); w = 0.25 / s; x = (R[2][1] - R[1][2]) * s; y = (R[0][2] - R[2][0]) * s; z = (R[1][0] - R[0][1]) * s; }
        else if (R[0][0] > R[1][1] && R[0][0] > R[2][2]) { const s = 2 * Math.sqrt(1 + R[0][0] - R[1][1] - R[2][2]); w = (R[2][1] - R[1][2]) / s; x = 0.25 * s; y = (R[0][1] + R[1][0]) / s; z = (R[0][2] + R[2][0]) / s; }
        else if (R[1][1] > R[2][2]) { const s = 2 * Math.sqrt(1 + R[1][1] - R[0][0] - R[2][2]); w = (R[0][2] - R[2][0]) / s; x = (R[0][1] + R[1][0]) / s; y = 0.25 * s; z = (R[1][2] + R[2][1]) / s; }
        else { const s = 2 * Math.sqrt(1 + R[2][2] - R[0][0] - R[1][1]); w = (R[1][0] - R[0][1]) / s; x = (R[0][2] + R[2][0]) / s; y = (R[1][2] + R[2][1]) / s; z = 0.25 * s; }
        const n = Math.hypot(x, y, z, w) || 1;
        return [x / n, y / n, z / n, w / n];
    }
    const METAL = /^(Li|Be|Na|Mg|Al|K|Ca|Sc|Ti|V|Cr|Mn|Fe|Co|Ni|Cu|Zn|Ga|Rb|Sr|Y|Zr|Nb|Mo|Tc|Ru|Rh|Pd|Ag|Cd|In|Sn|Cs|Ba|La|Ce|Pr|Nd|Sm|Eu|Gd|Tb|Dy|Ho|Er|Tm|Yb|Lu|Hf|Ta|W|Re|Os|Ir|Pt|Au|Hg|Tl|Pb|Bi)$/;

    /** In-picture turn (radians, about the view axis) that sets the molecule upright by the rules above. */
    function uprightAngle(atoms, U) {
        const n = U.length, mean = idx => { const m = [0, 0, 0]; idx.forEach(i => { m[0] += U[i][0]; m[1] += U[i][1]; m[2] += U[i][2]; }); return m.map(v => v / Math.max(1, idx.length)); };
        const all = atoms.map((a, i) => i), c = mean(all);
        const up = v => Math.PI / 2 - Math.atan2(v[1], v[0]); // turn that points v straight up
        const longAxis = () => {
            let sxx = 0, syy = 0, sxy = 0;
            U.forEach(p => { const x = p[0] - c[0], y = p[1] - c[1]; sxx += x * x; syy += y * y; sxy += x * y; });
            return 0.5 * Math.atan2(2 * sxy, sxx - syy); // direction of the long axis
        };
        const metals = all.filter(i => METAL.test(atoms[i].symbol));
        if (metals.length) {
            const M = mean(metals);
            const free = all.filter(i => atoms[i].symbol === 'O' && Math.hypot(U[i][0] - M[0], U[i][1] - M[1], U[i][2] - M[2]) > 2.6);
            if (free.length) { const F = mean(free); return up([F[0] - M[0], F[1] - M[1]]); }
            let d = -longAxis();
            const xOf = dd => Math.cos(dd) * (M[0] - c[0]) - Math.sin(dd) * (M[1] - c[1]);
            return xOf(d) >= xOf(d + Math.PI) ? d : d + Math.PI;
        }
        const het = all.filter(i => !['H', 'C'].includes(atoms[i].symbol));
        if (het.length && het.length < n) { const h = mean(het); if (Math.hypot(h[0] - c[0], h[1] - c[1]) > 1e-3) return up([h[0] - c[0], h[1] - c[1]]); }
        return -longAxis();
    }

    /**
     * View for the SI picture of a geometry, as a quaternion [x, y, z, w] in the viewer's convention
     * (rotateQ(v, q) gives screen coordinates: x right, y up, z towards the reader). null for fewer than 3 atoms.
     */
    function siView(atoms) {
        if (!atoms || atoms.length < 3) return null;
        const P = atoms.map(a => [a.x, a.y, a.z]);
        const c = P.reduce((t, p) => [t[0] + p[0], t[1] + p[1], t[2] + p[2]], [0, 0, 0]).map(v => v / P.length);
        const X = P.map(p => [p[0] - c[0], p[1] - c[1], p[2] - c[2]]);
        let heavy = atoms.map((a, i) => i).filter(i => atoms[i].symbol !== 'H');
        if (heavy.length < 3) heavy = atoms.map((a, i) => i);
        const hc = [0, 1, 2].map(k => heavy.reduce((t, i) => t + X[i][k], 0) / heavy.length);
        const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        heavy.forEach(i => { const d = [0, 1, 2].map(k => X[i][k] - hc[k]); for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) C[r][s] += d[r] * d[s]; });
        const { w, v } = eig3(C);
        const T = tiltM(25 * Math.PI / 180, 60 * Math.PI / 180);
        const hidden = R => { // pairs of heavy atoms that sit on top of each other in the picture
            const U = heavy.map(i => [dot3(R[0], X[i]), dot3(R[1], X[i]), dot3(R[2], X[i])]);
            let n = 0;
            for (let a = 0; a < U.length; a++) for (let b = a + 1; b < U.length; b++) {
                const dx = U[a][0] - U[b][0], dy = U[a][1] - U[b][1], dz = U[a][2] - U[b][2];
                if (dx * dx + dy * dy < 0.64 && dx * dx + dy * dy + dz * dz > 2.56) n++;
            }
            return n;
        };
        // depth cue for a tie: the metal leans towards the reader, heteroatoms of an organic molecule away
        const centre = idx => [0, 1, 2].map(k => idx.reduce((t, i) => t + X[i][k], 0) / Math.max(1, idx.length));
        const metals = heavy.filter(i => METAL.test(atoms[i].symbol)), hets = heavy.filter(i => atoms[i].symbol !== 'C');
        const F = metals.length ? centre(metals).map((t, k) => t - hc[k]) : hets.length ? centre(hets).map((t, k) => hc[k] - t) : [0, 0, 0];
        const axes = w[1] > 0 && w[0] / w[1] > 0.85 ? [0, 1] : [0];
        let best = null;
        axes.forEach(k => [1, -1].forEach(f => {
            const e1 = v[k].map(t => f * t), e3 = k === 0 ? v[2] : v[0], e2 = cross3(e1, e3);
            const R0 = [e3, e2, e1];
            const U = X.map(p => [dot3(R0[0], p), dot3(R0[1], p), dot3(R0[2], p)]);
            const R = mul3(T, mul3(rotZ(uprightAngle(atoms, U)), R0));
            const key = [hidden(R), k, -dot3(R[2], F)];
            if (!best || key[0] < best.key[0] || (key[0] === best.key[0] && (key[1] < best.key[1] || (key[1] === best.key[1] && key[2] < best.key[2] - 1e-9)))) best = { key, R };
        }));
        return quatOf(best.R);
    }

    /** Printed size (inches) of the SI picture: longest side 0.55 in + 0.16 in/A of molecule, 1.2-2.6 in. */
    function siPictureSize(atoms, rot) {
        if (!atoms || !atoms.length) return { w: 1.7, h: 1.2 };
        const Q = atoms.map(a => { const p = [a.x, a.y, a.z]; return rot ? rotateQ(p, rot) : p; });
        const ext = k => Math.max(...Q.map(p => p[k])) - Math.min(...Q.map(p => p[k]));
        const ex = ext(0), ey = ext(1), L = Math.max(1.2, Math.min(2.6, 0.55 + 0.16 * Math.max(ex, ey)));
        const pad = 1.0; // ball radii on both sides
        const r = (Math.min(ex, ey) + pad) / (Math.max(ex, ey) + pad);
        return ex >= ey ? { w: L, h: Math.max(0.6, L * r) } : { w: Math.max(0.6, L * r), h: L };
    }

    // "Publication" ball-and-stick, measured from reference renders (CYLview-like): flat colours with a soft
    // light from the upper right and a thin black outline, one dark bond colour, thinner bonds to metals,
    // and depth cueing (bonds and balls fade towards white with depth: black in front, light grey at the back).  Radii in A.
    const PUB_R = { H: 0.18, C: 0.35, N: 0.29, O: 0.28, B: 0.30, F: 0.27, Si: 0.42, P: 0.38, S: 0.38, Cl: 0.36, Br: 0.40, I: 0.45, metal: 0.48, default: 0.38 };
    const PUB_COL = { H: '#e6e6e6', C: '#888888', N: '#3a52dc', O: '#e2262a', B: '#ecb2b3', F: '#8fd36a', Si: '#d8b28a', P: '#f08a2a', S: '#e8c33c', Cl: '#3fbf3f', Br: '#a5492a', I: '#8a3fa0', Ni: '#5dc25c', Pd: '#5b8fbf', Pt: '#a8a8b8', Cu: '#c88033', Fe: '#d9762b', Co: '#e88ba0', Rh: '#3a9a9a', Ir: '#2d6cb0', Ru: '#2b8f8f', Au: '#e0b030', Ag: '#b8b8c8', Zn: '#7d80b0', Mn: '#9c7ac7', Cr: '#8a99c7', Ti: '#a0a0a8', Li: '#c080ff', Na: '#ab5cf2', K: '#8f40d4', Mg: '#8aff00' };
    const PUB_BOND = '#181818', PUB_BOND_R = 0.11;
    const PUB_METAL = /^(Li|Be|Na|Mg|Al|K|Ca|Sc|Ti|V|Cr|Mn|Fe|Co|Ni|Cu|Zn|Ga|Rb|Sr|Y|Zr|Nb|Mo|Tc|Ru|Rh|Pd|Ag|Cd|In|Sn|Cs|Ba|La|Hf|Ta|W|Re|Os|Ir|Pt|Au|Hg|Tl|Pb|Bi)$/;
    const mixWhite = (hex, t) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (255 - v) * t)); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };

    /**
     * Publication ball-and-stick (the look of the reference renders) for any projection.
     * proj(v) takes a point [x, y, z] in the structure's own coordinates and returns [screen x, screen y, depth
     * (larger = nearer), pixels per Angstrom there]. Bonds are flat cylinders from ball surface to ball surface,
     * cut into short pieces that are depth-sorted with the balls, so a bond coming towards the reader lies over its
     * ball and one going away disappears behind it. Depth cue: towards white with the square of the depth, 0.5 at the back.
     * Returns {defs, body} (SVG markup); ids start with `id`. Atoms that are not drawn have keep[i] false.
     */
    function pubDraw(atoms, keep, bonds, rad, proj, id, fogTo) {
        // the back fades towards white (paper), or towards fogTo [r, g, b] when drawn over another background colour
        const mix = !fogTo ? mixWhite : (hex, t) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v, k) => Math.round(v + (fogTo[k] - v) * t)); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
        // over a dark background the near-black bonds would vanish: draw them light grey there
        const bondCol = fogTo && (0.3 * fogTo[0] + 0.59 * fogTo[1] + 0.11 * fogTo[2]) < 110 ? '#a3a8b0' : PUB_BOND;
        const f = v => v.toFixed(1), P = atoms.map((a, i) => (keep[i] ? proj([a.x, a.y, a.z]) : null));
        let zF = -1e9, zB = 1e9;
        P.forEach(p => { if (p) { zF = Math.max(zF, p[2]); zB = Math.min(zB, p[2]); } });
        const items = [];
        P.forEach((p, i) => { if (p) items.push({ z: p[2] + 0.02, atom: i }); });
        bonds.forEach(bd => {
            if (!keep[bd.a] || !keep[bd.b]) return;
            const A = atoms[bd.a], B = atoms[bd.b], d = [B.x - A.x, B.y - A.y, B.z - A.z], L = Math.hypot(d[0], d[1], d[2]);
            const ra = rad(A), rb = rad(B);
            if (L <= (ra + rb) * 0.9) return;
            const u = d.map(v => v / L), t0 = ra * 0.97, t1 = L - rb * 0.97;
            const metal = PUB_METAL.test(A.symbol) || PUB_METAL.test(B.symbol);
            const N = Math.max(4, Math.ceil((t1 - t0) / 0.12));
            const at = s => proj([A.x + u[0] * s, A.y + u[1] * s, A.z + u[2] * s]);
            let prev = at(t0);
            for (let k = 0; k < N; k++) {
                const next = at(t0 + (t1 - t0) * (k + 1) / N);
                items.push({ z: (prev[2] + next[2]) / 2, a: prev, b: next, s: (prev[3] + next[3]) / 2, metal });
                prev = next;
            }
        });
        items.sort((p1, p2) => p1.z - p2.z);
        const fog = z => { if (zF - zB < 1e-6) return 0; const t = Math.min(1, Math.max(0, (zF - z) / (zF - zB))); return Math.round(24 * 0.5 * t * t) / 24; };
        const used = {};
        const body = items.map(it => {
            const fg = fog(it.z);
            if (it.atom === undefined) {
                const w = Math.max(1, 2 * PUB_BOND_R * it.s * (it.metal ? 0.85 : 1));
                return `<line x1="${f(it.a[0])}" y1="${f(it.a[1])}" x2="${f(it.b[0])}" y2="${f(it.b[1])}" stroke="${mix(bondCol, fg)}" stroke-width="${w.toFixed(2)}" stroke-linecap="round"/>`;
            }
            const a = atoms[it.atom], p = P[it.atom], key = idSafe(a.symbol) + '_' + Math.round(fg * 24);
            used[key] = { sym: a.symbol, fog: fg };
            const r = Math.max(2, rad(a) * p[3]);
            return `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r.toFixed(2)}" fill="url(#${id}${key})" stroke="${mix('#111111', fg)}" stroke-width="${Math.max(0.6, 0.045 * r).toFixed(2)}"/>`;
        }).join('');
        const defs = Object.keys(used).map(key => {
            const { sym, fog: fg } = used[key], c = PUB_COL[sym] || CPK[sym] || '#c070d0';
            return `<radialGradient id="${id}${key}" cx="64%" cy="42%" r="72%"><stop offset="0" stop-color="${mix(shade(c, 0.06), fg)}"/><stop offset="0.55" stop-color="${mix(c, fg)}"/><stop offset="1" stop-color="${mix(shade(c, -0.12), fg)}"/></radialGradient>`;
        }).join('');
        return { defs, body };
    }
    /** Radius (Angstrom) of an atom's ball in the publication look. */
    const pubRadius = a => PUB_R[a.symbol] || (PUB_METAL.test(a.symbol) ? PUB_R.metal : PUB_R.default);

    /**
     * Picture of a geometry as an SVG string (viewBox 0 0 W H), drawn like the Structures viewer: its element
     * colours, ball and bond sizes and display style, seen from the same direction.
     * opts: {rot: view quaternion [x,y,z,w] from the viewer (none = the file orientation, as the viewer opens it),
     *        style: 'ballstick' | 'stick' | 'sphere' | 'wire', hideH, inches: {w, h} printed size (optional),
     *        look: 'pub' for the publication ball-and-stick (SI pictures)}
     */
    function structureSVG(atoms, W, H, opts) {
        W = W || 300; H = H || 212; opts = opts || {};
        if (!atoms || !atoms.length) return '';
        const chem = NS.chem, VS = NS.VIEW_STYLE || {};
        const colours = VS.ELEMENT_COLORS || {}, balls = VS.BALL_RADIUS || { default: 0.4 };
        const bondCol = VS.BOND_COLOR || '#2b2b2b', bondR = VS.BOND_RADIUS || 0.13;
        const style = ['ballstick', 'stick', 'sphere', 'wire'].includes(opts.style) ? opts.style : 'ballstick';
        const colourOf = el => colours[el] || CPK[el] || '#c070d0';
        const keep = atoms.map(a => !(opts.hideH && a.symbol === 'H'));
        const cx = atoms.reduce((t, a) => t + a.x, 0) / atoms.length, cy = atoms.reduce((t, a) => t + a.y, 0) / atoms.length, cz = atoms.reduce((t, a) => t + a.z, 0) / atoms.length;
        const q = Array.isArray(opts.rot) && opts.rot.length === 4 && opts.rot.every(Number.isFinite) ? opts.rot : null;
        // camera looks down -z: x to the right, y up, larger z nearer
        const Q0 = atoms.map(a => { const v = [a.x - cx, a.y - cy, a.z - cz]; return q ? rotateQ(v, q) : v; });
        // perspective as in the Structures viewer (3Dmol after zoomTo: 20 degree field of view, camera at
        // R / tan(10 deg) from the centre, R = farthest atom, at least 2.5 A); opts.perspective === false draws it flat
        const Rmax = Math.max(2.5, ...Q0.map(p => Math.hypot(p[0], p[1], p[2])));
        const camD = opts.perspective === false ? Infinity : Rmax / Math.tan(Math.PI / 18);
        const persp = z => (isFinite(camD) ? camD / (camD - z) : 1);
        const Q = Q0.map(p => { const k = persp(p[2]); return [p[0] * k, p[1] * k, p[2], k]; });
        const pub = opts.look === 'pub' && style === 'ballstick';
        const rad = a => (style === 'sphere' ? 0.8 * (VDW[a.symbol] || 2.0) : style === 'stick' ? 0.2 : style === 'wire' ? 0.05
            : pub ? (PUB_R[a.symbol] || (PUB_METAL.test(a.symbol) ? PUB_R.metal : PUB_R.default)) : (balls[a.symbol] || balls.default));
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        Q.forEach((p, i) => { if (!keep[i]) return; const r = rad(atoms[i]) * p[3]; x0 = Math.min(x0, p[0] - r); x1 = Math.max(x1, p[0] + r); y0 = Math.min(y0, p[1] - r); y1 = Math.max(y1, p[1] + r); });
        const pad = 8, sc = Math.min((W - 2 * pad) / Math.max(x1 - x0, 0.5), (H - 2 * pad) / Math.max(y1 - y0, 0.5));
        const ox = W / 2 - sc * (x0 + x1) / 2, oy = H / 2 + sc * (y0 + y1) / 2;
        const X = p => ox + sc * p[0], Y = p => oy - sc * p[1];
        const bonds = style === 'sphere' ? [] : (chem && chem.perceiveBonds3D ? chem.perceiveBonds3D(atoms.map(a => ({ el: a.symbol, x: a.x, y: a.y, z: a.z }))) : []).filter(bd => keep[bd.a] && keep[bd.b]);
        const items = [];
        if (style !== 'wire') Q.forEach((p, i) => { if (keep[i]) items.push({ z: p[2], atom: i }); });
        bonds.forEach(bd => {
            const A = Q[bd.a], B = Q[bd.b], mz = (A[2] + B[2]) / 2, mk = persp(mz);
            const M = [(Q0[bd.a][0] + Q0[bd.b][0]) / 2 * mk, (Q0[bd.a][1] + Q0[bd.b][1]) / 2 * mk, mz, mk];
            const toMetal = PUB_METAL.test(atoms[bd.a].symbol) || PUB_METAL.test(atoms[bd.b].symbol);
            items.push({ z: (A[2] + M[2]) / 2 - 0.001, seg: [A, M], el: atoms[bd.a].symbol, k: (A[3] + mk) / 2, m: toMetal }, { z: (B[2] + M[2]) / 2 - 0.001, seg: [B, M], el: atoms[bd.b].symbol, k: (B[3] + mk) / 2, m: toMetal });
        });
        items.sort((p1, p2) => p1.z - p2.z);
        const id = 'sg' + (++svgSeq), used = {};
        const f = v => v.toFixed(1);
        const bw = style === 'wire' ? 1.6 : style === 'stick' ? Math.max(1.6, 0.4 * sc) : Math.max(1.4, 2 * bondR * sc);
        if (pub) {
            const proj = v => { const r = rotateQ([v[0] - cx, v[1] - cy, v[2] - cz], q || [0, 0, 0, 1]); const k = persp(r[2]); return [X([r[0] * k]), Y([0, r[1] * k]), r[2], sc * k]; };
            const out = pubDraw(atoms, keep, bonds, rad, proj, id);
            const size = opts.inches ? `width="${(+opts.inches.w).toFixed(2)}in" height="${(+opts.inches.h).toFixed(2)}in"` : `width="${W}" height="${H}"`;
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${size}><defs>${out.defs}</defs>${out.body}</svg>`;
        }
        const body = items.map(it => {
            if (it.seg) {
                const [p1, p2] = it.seg, col = style === 'ballstick' ? bondCol : colourOf(it.el);
                return `<line x1="${f(X(p1))}" y1="${f(Y(p1))}" x2="${f(X(p2))}" y2="${f(Y(p2))}" stroke="${col}" stroke-width="${(style === 'wire' ? bw : bw * it.k).toFixed(1)}" stroke-linecap="${style === 'ballstick' ? 'round' : 'butt'}"/>`;
            }
            const a = atoms[it.atom], p = Q[it.atom], sym = idSafe(a.symbol);
            used[sym] = true;
            const r = Math.max(style === 'stick' ? bw * p[3] / 2 : 2, rad(a) * sc * p[3]);
            return `<circle cx="${f(X(p))}" cy="${f(Y(p))}" r="${r.toFixed(1)}" fill="url(#${id}${sym})"${style === 'stick' ? '' : ' stroke="#303030" stroke-width="0.4"'}/>`;
        }).join('');
        const defs = Object.keys(used).map(sym => {
            const c = colourOf(sym);
            return `<radialGradient id="${id}${sym}" cx="35%" cy="32%" r="75%"><stop offset="0" stop-color="${shade(c, 0.6)}"/><stop offset="0.45" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.4)}"/></radialGradient>`;
        }).join('');
        const size = opts.inches ? `width="${(+opts.inches.w).toFixed(2)}in" height="${(+opts.inches.h).toFixed(2)}in"` : `width="${W}" height="${H}"`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${size}><defs>${defs}</defs>${body}</svg>`;
    }

    // ------------------------------------------------------------------ model
    // Layout follows the reference SI (Arial; bold shaded species bar; thermochemistry lines; dotted
    // "Cartesian Coordinates" rule; atomic number + x y z rows). Page: US Letter, 0.7 in side margins.

    function energyLabel(fmt) { return fmt === 'E_DFT' ? 'E(DFT)=' : fmt === 'PLAIN' ? '' : 'HF='; }

    /** One structure block: name, imaginary-frequency line, labelled value rows and coordinate rows. */
    function blockFor(file, opts) {
        const coordFormat = (opts && opts.coordFormat) || 'atomic';
        const ef = file.freqLevelEnergy !== null && file.freqLevelEnergy !== undefined ? file.freqLevelEnergy : file.elecEnergy;
        const add = c => (ef !== null && ef !== undefined && c !== null && c !== undefined ? ef + c : null);
        // Thermochemistry rows mirror the program output; corrections made in LogiDFT are added as labelled extra rows.
        const corrected = file.rawThermo ? file : null;
        if (corrected) file = Object.assign({}, file, file.rawThermo);
        const extra = corrected ? [
            [`Corrected thermal correction to Gibbs Free Energy (${corrected.thermoLabel})=`, f6(corrected.thermalGibbsCorr)],
            ['Corrected sum of electronic and thermal Free Energies=', f6(add(corrected.thermalGibbsCorr))]
        ].concat(Math.abs((corrected.thermalEnthalpyCorr || 0) - (file.thermalEnthalpyCorr || 0)) > 5e-7 ? [['Corrected sum of electronic and thermal Enthalpies=', f6(add(corrected.thermalEnthalpyCorr))]] : []) : [];
        return {
            name: file.title || 'Structure',
            imag: `Number of imaginary frequencies: ${file.imaginaryFreqCount}`,
            energy: ['Electronic energy:', energyLabel(opts && opts.energyFormat) + f6(ef)],
            rows: [
                ['Zero-point correction=', f6(file.zpeCorr), ' (Hartree/Particle)'],
                ['Thermal correction to Energy=', f6(file.thermalEnergyCorr)],
                ['Thermal correction to Enthalpy=', f6(file.thermalEnthalpyCorr)],
                ['Thermal correction to Gibbs Free Energy=', f6(file.thermalGibbsCorr)],
                ['Sum of electronic and zero-point Energies=', f6(add(file.zpeCorr))],
                ['Sum of electronic and thermal Energies=', f6(add(file.thermalEnergyCorr))],
                ['Sum of electronic and thermal Enthalpies=', f6(add(file.thermalEnthalpyCorr))],
                ['Sum of electronic and thermal Free Energies=', f6(add(file.thermalGibbsCorr))]
            ].concat(extra),
            coords: (file.atoms || []).map(a => [coordFormat === 'symbol' ? a.symbol : String(a.atomicNum), a.x.toFixed(6), a.y.toFixed(6), a.z.toFixed(6)])
        };
    }

    /**
     * o = { files, heading, methods, caption, figure:{png:Uint8Array,w,h}|null, includeSP, firstPage, prefix, opts }
     */
    function buildModel(o) {
        const files = o.files || [];
        // single-point energy with the Gibbs correction it is combined with (the corrected one when LogiDFT recomputed it)
        const spRows = o.includeSP === false ? [] : files.filter(f => (f.energySource === 'sp' || f.energySource === 'composite') && f.elecEnergy !== null)
            .map(f => [f.title || 'Structure', f7(f.elecEnergy), f6(f.thermalGibbsCorr)]);
        const spHead = ['Intermediate/Transition State', 'E (a.u.)', 'Thermal correction to Gibbs Free Energy (a.u.)'];
        return {
            spHead,
            heading: o.heading || 'DFT Calculations',
            methods: o.methods || '',
            figure: o.figure || null,
            caption: o.caption || '',
            spRows,
            coordTitle: 'Coordinates of optimized geometries',
            dots: '.'.repeat(72),
            blocks: files.map((f, i) => Object.assign(blockFor(f, o.opts || {}), { svg: o.structSvgs ? o.structSvgs[i] || '' : '', img: o.structPngs ? o.structPngs[i] || null : null })),
            firstPage: Math.max(1, parseInt(o.firstPage, 10) || 1),
            prefix: o.prefix === undefined ? 'S' : String(o.prefix)
        };
    }

    // ------------------------------------------------------------------ HTML preview

    /** An element symbol as it may appear inside an SVG id / url(#…) reference. */
    const idSafe = s => String(s).replace(/[^A-Za-z0-9]/g, '') || 'X';
    function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

    function previewHTML(m, figureSvg) {
        const h = [];
        h.push(`<h2 class="sid-h">${esc(m.heading)}</h2>`);
        if (m.methods) m.methods.split(/\n+/).forEach(p => h.push(`<p class="sid-p">${esc(p)}</p>`));
        if (figureSvg) h.push(`<div class="sid-fig">${figureSvg}</div>`);
        if (m.caption) h.push(`<p class="sid-cap">${esc(m.caption)}</p>`);
        if (m.spRows.length) {
            h.push('<ul class="sid-ul"><li>Single-point energies</li></ul>');
            h.push('<table class="sid-t"><thead><tr>' + m.spHead.map(t => `<th>${esc(t)}</th>`).join('') + '</tr></thead><tbody>' +
                m.spRows.map(r => '<tr>' + r.map(c => `<td>${esc(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
        }
        if (m.blocks.length) {
            h.push(`<ul class="sid-ul"><li>${esc(m.coordTitle)}</li></ul>`);
            m.blocks.forEach(b => {
                const row = (l, v, t) => `<div class="sid-r"><span class="sid-l">${esc(l)}</span><span>${esc(v)}${t ? esc(t) : ''}</span></div>`;
                h.push('<div class="sid-blk">' +
                    `<div class="sid-nm">${esc(b.name)}</div>` + (b.svg ? `<div class="sid-st">${b.svg}</div>` : '') +
                    `<div class="sid-r sid-i">${esc(b.imag)}</div>` +
                    `<div class="sid-r"><span class="sid-l sid-l2">${esc(b.energy[0])}</span><span>${esc(b.energy[1])}</span></div>` +
                    b.rows.map(r => row(r[0], r[1], r[2])).join('') +
                    `<div class="sid-dots">${m.dots}</div><div class="sid-cc">Cartesian Coordinates</div><div class="sid-dots">${m.dots}</div>` +
                    '<div class="sid-co">' + b.coords.map(c => `<span class="a">${esc(c[0])}</span><span>${c[1]}</span><span>${c[2]}</span><span>${c[3]}</span>`).join('') + '</div></div>');
            });
        }
        return h.join('');
    }

    // ------------------------------------------------------------------ Word (.docx)

    const TW = 1440; // twips per inch
    const SIDE = Math.round(0.7 * TW), TEXTW = 12240 - 2 * SIDE; // 10224 twips = 7.1 in

    function buildDocx(m, D) {
        const FONT = 'Arial';
        const run = (text, o) => new D.TextRun(Object.assign({ text, font: FONT, size: 22 }, o));
        const para = (children, o) => new D.Paragraph(Object.assign({ children }, o));
        const kids = [];
        kids.push(para([run(m.heading, { bold: true })], { spacing: { after: 160 }, keepNext: true }));
        if (m.methods) m.methods.split(/\n+/).forEach(t => kids.push(para([run(t)], { alignment: D.AlignmentType.JUSTIFIED, spacing: { line: 360, after: 160 } })));
        if (m.figure) {
            const w = Math.min(500, m.figure.w), h = Math.round(w * m.figure.h / m.figure.w);
            kids.push(para([new D.ImageRun({ data: m.figure.png, transformation: { width: w, height: h } })], { alignment: D.AlignmentType.CENTER, spacing: { before: 120, after: 60 }, keepNext: !!m.caption }));
        }
        if (m.caption) kids.push(para([run(m.caption, { size: 18, bold: true })], { alignment: D.AlignmentType.JUSTIFIED, spacing: { line: 240, after: 240 } }));
        const bullet = t => new D.Paragraph({ children: [run(t, { bold: true })], bullet: { level: 0 }, spacing: { before: 120, after: 120 }, keepNext: true });
        if (m.spRows.length) {
            kids.push(bullet('Single-point energies'));
            const none = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
            const rule = { style: D.BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
            const borders = { top: rule, bottom: rule, left: none, right: none };
            const cw = Math.floor(10200 / m.spHead.length);
            const cell = (t, head) => new D.TableCell({
                borders, width: { size: cw, type: D.WidthType.DXA }, margins: { top: 50, bottom: 50, left: 100, right: 100 },
                shading: head ? { type: D.ShadingType.CLEAR, fill: 'DAE9F7', color: 'auto' } : undefined,
                children: [para([run(t, { size: 20, bold: !!head })], { alignment: D.AlignmentType.CENTER })]
            });
            kids.push(new D.Table({
                width: { size: 10200, type: D.WidthType.DXA }, columnWidths: m.spHead.map(() => cw),
                rows: [new D.TableRow({ tableHeader: true, children: m.spHead.map(t => cell(t, true)) })]
                    .concat(m.spRows.map(r => new D.TableRow({ cantSplit: true, children: r.map(c => cell(c)) })))
            }));
        }
        if (m.blocks.length) {
            kids.push(bullet(m.coordTitle));
            const T = D.TabStopType, tabs = (...a) => a;
            const line = { line: 259, after: 160 };
            const cols = tabs({ type: T.CENTER, position: 374 }, { type: T.RIGHT, position: 2074 }, { type: T.RIGHT, position: 3269 }, { type: T.RIGHT, position: 4421 });
            m.blocks.forEach(b => {
                kids.push(para([run(b.name, { bold: true })], {
                    alignment: D.AlignmentType.CENTER, keepNext: true, spacing: { before: 240, after: 160 },
                    shading: { type: D.ShadingType.CLEAR, fill: 'DAE9F7', color: 'auto' },
                    border: { top: { style: D.BorderStyle.SINGLE, size: 6, color: '7F7F7F', space: 1 } }
                }));
                const imgRun = b.img ? [new D.ImageRun({ data: b.img.png, transformation: { width: Math.round(96 * (b.img.w || 1.7)), height: Math.round(96 * (b.img.h || 1.2)) }, floating: {
                    horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.MARGIN, align: D.HorizontalPositionAlign.RIGHT },
                    verticalPosition: { relative: D.VerticalPositionRelativeFrom.PARAGRAPH, offset: 0 },
                    wrap: { type: D.TextWrappingType.NONE }, allowOverlap: true } })] : [];
                kids.push(para([run(b.imag)].concat(imgRun), { keepNext: true, spacing: line }));
                kids.push(para([run(b.energy[0]), new D.TextRun({ children: [new D.Tab(), b.energy[1]], font: FONT, size: 22 })], { keepNext: true, spacing: line, tabStops: [{ type: T.LEFT, position: 2300 }] }));
                b.rows.forEach(r => kids.push(para([run(r[0]), new D.TextRun({ children: [new D.Tab(), r[1] + (r[2] || '')], font: FONT, size: 22 })], { keepNext: true, spacing: line, tabStops: [{ type: T.LEFT, position: 4896 }] })));
                kids.push(para([run(m.dots)], { keepNext: true, spacing: line }));
                kids.push(para([new D.TextRun({ children: [new D.Tab(), 'Cartesian Coordinates'], font: FONT, size: 22 })], { keepNext: true, spacing: line, tabStops: [{ type: T.LEFT, position: 980 }] }));
                kids.push(para([run(m.dots)], { keepNext: b.coords.length > 0, spacing: line }));
                b.coords.forEach((c, i) => kids.push(para([new D.TextRun({ children: [new D.Tab(), c[0], new D.Tab(), c[1], new D.Tab(), c[2], new D.Tab(), c[3]], font: FONT, size: 22 })],
                    { keepNext: i < 2, keepLines: true, spacing: line, tabStops: cols })));
            });
        }
        const footer = new D.Footer({ children: [para([new D.TextRun({ font: FONT, size: 22, bold: true, children: [m.prefix, D.PageNumber.CURRENT] })], { alignment: D.AlignmentType.CENTER })] });
        return new D.Document({
            creator: 'LogiDFT', title: m.heading,
            styles: { default: { document: { run: { font: FONT, size: 22 } } } },
            sections: [{
                properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: SIDE, right: SIDE }, pageNumbers: { start: m.firstPage } } },
                footers: { default: footer },
                children: kids
            }]
        });
    }

    // ------------------------------------------------------------------ PDF (jsPDF)

    // jsPDF's built-in fonts cover Latin-1 + a few Windows-1252 symbols; map or drop everything else.
    function pdfSafe(s) {
        return String(s).replace(/−/g, '-').replace(/[‐‑]/g, '-').replace(/⁻¹/g, '^-1').replace(/→/g, '->')
            .replace(/[^\x20-\x7E -ÿ–—‘’“”•…]/g, '?');
    }

    function buildPdf(m, JsPDF) {
        const pdf = new JsPDF({ unit: 'pt', format: 'letter', compress: true });
        const PW = pdf.internal.pageSize.getWidth(), PH = pdf.internal.pageSize.getHeight();
        const ML = 0.7 * 72, CW = PW - 2 * ML, MT = 72, MB = 72;
        const FONT = 'helvetica';
        let y = MT, page = 1;
        const font = (style, size) => { pdf.setFont(FONT, style); pdf.setFontSize(size); };
        const footer = () => { font('bold', 11); pdf.text(pdfSafe(m.prefix + (m.firstPage + page - 1)), PW / 2, PH - 44, { align: 'center' }); };
        const newPage = () => { footer(); pdf.addPage(); page++; y = MT; };
        const need = h => { if (y + h > PH - MB) newPage(); };
        const wrapped = (text, style, size, lead, after, justify) => {
            font(style, size);
            const lines = pdf.splitTextToSize(pdfSafe(text), CW);
            lines.forEach((ln, i) => {
                need(lead);
                if (justify && i < lines.length - 1) pdf.text(ln, ML, y + size, { maxWidth: CW, align: 'justify' });
                else pdf.text(ln, ML, y + size);
                y += lead;
            });
            y += after;
        };

        wrapped(m.heading, 'bold', 11, 18, 4);
        if (m.methods) m.methods.split(/\n+/).forEach(t => wrapped(t, 'normal', 11, 18, 8, true));

        if (m.figure) {
            const w = Math.min(CW, m.figure.w), h = w * m.figure.h / m.figure.w;
            const k = Math.min(1, (PH - MT - MB - 60) / h);
            need(h * k + 30);
            pdf.addImage(m.figure.png, 'PNG', ML + (CW - w * k) / 2, y, w * k, h * k, undefined, 'FAST');
            y += h * k + 6;
        }
        if (m.caption) wrapped(m.caption, 'bold', 9, 12, 12);

        const bullet = (t, extra) => {
            need(40 + (extra || 0));
            y += 6;
            font('bold', 11);
            pdf.text('•', ML + 4, y + 11); pdf.text(pdfSafe(t), ML + 22, y + 11);
            y += 22;
        };
        if (m.spRows.length) {
            bullet('Single-point energies');
            const rh = 20, nc = m.spHead.length, colW = CW / nc;
            const row = (cells, head) => {
                // header cells may wrap onto several lines
                font(head ? 'bold' : 'normal', 10);
                const lines = cells.map(t => (head ? pdf.splitTextToSize(pdfSafe(t), colW - 10) : [pdfSafe(t)]));
                const nl = Math.max(...lines.map(l => l.length)), h = rh + (nl - 1) * 12;
                need(h);
                if (head) { pdf.setFillColor(218, 233, 247); pdf.rect(ML, y, CW, h, 'F'); }
                pdf.setDrawColor(191); pdf.setLineWidth(0.6);
                pdf.line(ML, y, ML + CW, y); pdf.line(ML, y + h, ML + CW, y + h);
                font(head ? 'bold' : 'normal', 10);
                lines.forEach((l, k) => l.forEach((t, j) => pdf.text(t, ML + colW * (k + 0.5), y + 13.5 + j * 12 + (nl - l.length) * 6, { align: 'center' })));
                y += h;
            };
            row(m.spHead, true);
            m.spRows.forEach(r => {
                if (y + rh > PH - MB) { newPage(); row(m.spHead, true); }
                row(r, false);
            });
            y += 8;
        }
        if (m.blocks.length) {
            const L = 21; // 12.95 pt line + 8 pt after, as in the reference
            bullet(m.coordTitle, 20 + 13 * L + 3 * L);
            const xs = [ML + 0.26 * 72, ML + 1.44 * 72, ML + 2.27 * 72, ML + 3.07 * 72];
            m.blocks.forEach(b => {
                need(20 + 13 * L + Math.min(3, b.coords.length) * L);
                y += 6;
                pdf.setFillColor(218, 233, 247); pdf.rect(ML, y, CW, 17, 'F');
                pdf.setDrawColor(127); pdf.setLineWidth(0.8); pdf.line(ML, y, ML + CW, y);
                font('bold', 11); pdf.text(pdfSafe(b.name), PW / 2, y + 12.5, { align: 'center' });
                y += 17 + 8;
                const line = fn => { need(L); font('normal', 11); fn(y + 11); y += L; };
                if (b.img) { const iw = 72 * (b.img.w || 1.7), ih = 72 * (b.img.h || 1.2); pdf.addImage(b.img.png, 'PNG', ML + CW - iw, y, iw, ih, undefined, 'FAST'); }
                line(by => pdf.text(b.imag, ML + 2, by));
                line(by => { pdf.text(b.energy[0], ML + 2, by); pdf.text(pdfSafe(b.energy[1]), ML + 2 + 1.6 * 72, by); });
                // long labels (the corrected-thermo rows) wrap so they never run into the value column
                b.rows.forEach(r => {
                    const lab = pdf.splitTextToSize(pdfSafe(r[0]), 3.4 * 72 - 8);
                    lab.forEach((t, k) => line(by => { pdf.text(t, ML + 2, by); if (k === lab.length - 1) pdf.text(pdfSafe(r[1] + (r[2] || '')), ML + 2 + 3.4 * 72, by); }));
                });
                line(by => pdf.text(m.dots, ML + 2, by));
                line(by => pdf.text('Cartesian Coordinates', ML + 2 + 0.68 * 72, by));
                line(by => pdf.text(m.dots, ML + 2, by));
                b.coords.forEach(c => line(by => {
                    pdf.text(pdfSafe(c[0]), xs[0], by, { align: 'center' });
                    pdf.text(c[1], xs[1], by, { align: 'right' }); pdf.text(c[2], xs[2], by, { align: 'right' }); pdf.text(c[3], xs[3], by, { align: 'right' });
                }));
            });
        }
        footer();
        return pdf;
    }

    NS.SIDoc = { pubDraw, pubRadius, parseLevel, levelText, methodsText, blockFor, structureSVG, siView, siPictureSize, buildModel, previewHTML, buildDocx, buildPdf, pdfSafe };
    if (typeof module !== 'undefined' && module.exports) module.exports = NS.SIDoc;
})(typeof window !== 'undefined' ? window : globalThis);
