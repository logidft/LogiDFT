/*
 * LogiDFT - analysis engine (pure functions, no DOM):
 *   - RRHO thermochemistry with Grimme / Truhlar quasi-harmonic entropy, Head-Gordon enthalpy, temperature change,
 *     frequency scaling and the 1 atm -> 1 M (or any concentration) standard-state correction
 *   - Boltzmann weighting of conformers
 *   - energetic span model (Kozuch & Shaik): TOF, TDTS / TDI, degree of TOF control
 *   - broadened IR and UV-Vis spectra, conceptual-DFT indices, NMR shifts and statistics
 *   - Kabsch (quaternion) superposition and RMSD
 *   - job health checks
 *   - LaTeX / HTML tables, SDF / CIF writers, ZIP archive, input-file writer for follow-up jobs
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});

    // CODATA 2018
    const KB = 1.380649e-23, H = 6.62607015e-34, C_CM = 2.99792458e10, AMU = 1.66053906660e-27;
    const R = 8.314462618, EH_JMOL = 2625499.6394799, ATM = 101325;
    const HC_K = 1.438776877;              // cm K
    const R_EH = R / EH_JMOL;              // Hartree / K
    const BAV = 1e-44;                     // kg m^2, Grimme's average moment of inertia

    // ------------------------------------------------------------------ thermochemistry

    /**
     * Thermal corrections (Hartree) from the rigid-rotor / harmonic-oscillator model.
     * info: {mass (amu), rotTemps (K), symNumber, linear}; freqs in cm-1 (imaginary ones are skipped).
     * opts: {qs:'none'|'grimme'|'truhlar', cutoff (cm-1), qh (Head-Gordon enthalpy), scale}
     * Translational / rotational parts are included only when mass and rotational data are known (`full`).
     */
    function rrho(info, freqs, T, mult, opts) {
        opts = opts || {};
        const scale = opts.scale || 1, v0 = opts.cutoff || 100, qs = opts.qs || 'none';
        const RT = R * T;
        let zpe = 0, Ev = 0, Sv = 0;
        (freqs || []).forEach(f0 => {
            if (!(f0 > 0)) return;
            const f = f0 * scale;
            const th = HC_K * f, x = th / T;
            const zp = 0.5 * R * th;
            const eHarm = zp + R * th / Math.expm1(x);
            const sHarm = R * (x / Math.expm1(x) - Math.log(-Math.expm1(-x)));
            zpe += zp;
            let s = sHarm, e = eHarm;
            if (qs === 'grimme') {
                const mu = H / (8 * Math.PI * Math.PI * C_CM * f);
                const mup = mu * BAV / (mu + BAV);
                const sRot = R * (0.5 + Math.log(Math.sqrt(8 * Math.PI ** 3 * mup * KB * T / (H * H))));
                const w = 1 / (1 + Math.pow(v0 / f, 4));
                s = w * sHarm + (1 - w) * sRot;
                if (opts.qh) e = w * eHarm + (1 - w) * 0.5 * RT;
            } else if (qs === 'truhlar') {
                if (f < v0) { const xt = HC_K * v0 / T; s = R * (xt / Math.expm1(xt) - Math.log(-Math.expm1(-xt))); }
                if (opts.qh) { const w = 1 / (1 + Math.pow(v0 / f, 4)); e = w * eHarm + (1 - w) * 0.5 * RT; }
            } else if (opts.qh) {
                const w = 1 / (1 + Math.pow(v0 / f, 4)); e = w * eHarm + (1 - w) * 0.5 * RT;
            }
            Ev += e; Sv += s;
        });
        const full = !!(info && info.mass > 0 && info.rotTemps && info.rotTemps.length && info.symNumber > 0);
        let Et = 0, Er = 0, St = 0, Sr = 0;
        const P = ((info && info.P) || 1) * ATM;
        if (full) {
            const m = info.mass * AMU;
            Et = 1.5 * RT;
            St = R * (Math.log(Math.pow(2 * Math.PI * m * KB * T / (H * H), 1.5) * KB * T / P) + 2.5);
            const lin = info.linear || info.rotTemps.length === 1;
            if (lin) { Er = RT; Sr = R * (Math.log(T / (info.symNumber * info.rotTemps[0])) + 1); }
            else {
                const [a, b, c] = info.rotTemps;
                Er = 1.5 * RT;
                Sr = R * (Math.log(Math.sqrt(Math.PI) / info.symNumber * Math.pow(T, 1.5) / Math.sqrt(a * b * c)) + 1.5);
            }
        }
        const Se = R * Math.log(Math.max(1, mult || 1));
        const U = Et + Er + Ev, Hh = U + (full ? RT : 0), S = St + Sr + Sv + Se;
        const toEh = v => v / EH_JMOL;
        return { full, zpe: toEh(zpe), U: toEh(U), H: toEh(Hh), S: S / EH_JMOL, G: toEh(Hh - T * S), Svib: Sv / EH_JMOL };
    }

    /** RT ln(c R' T / P): free-energy change from the gas-phase standard state (P atm) to concentration c (mol/L). Hartree. */
    function standardStateCorr(T, conc, P) {
        if (!(conc > 0)) return 0;
        return R_EH * T * Math.log(conc * 0.082057366080960 * T / (P || 1));
    }

    const isDefaultThermo = s => (!s.T || Math.abs(s.T - (s.logT || 298.15)) < 1e-6) && (!s.qs || s.qs === 'none') && !s.qh && (!s.scale || s.scale === 1);

    /**
     * Applies the thermochemistry settings to one frequency log.
     * settings: {T (K, '' = log value), qs, cutoff, qh, scale, ss (boolean), conc (mol/L)}; concOverride per species.
     * Returns corrected {zpeCorr, thermalEnergyCorr, thermalEnthalpyCorr, thermalGibbsCorr, ssCorr, T, notes[]} or null.
     */
    function correctThermo(log, settings, mult, concOverride) {
        if (!log || log.thermalGibbsCorr === null || log.thermalGibbsCorr === undefined) return null;
        const info = log.thermoInfo || {};
        const logT = info.T || 298.15;
        let T = Number(settings.T) > 0 ? Number(settings.T) : logT;
        const notes = [];
        const out = { zpeCorr: log.zpeCorr, thermalEnergyCorr: log.thermalEnergyCorr, thermalEnthalpyCorr: log.thermalEnthalpyCorr, thermalGibbsCorr: log.thermalGibbsCorr, ssCorr: 0, T: logT, qhDelta: 0, notes };
        const freqs = log.freqs || [];
        const s = Object.assign({}, settings, { T, logT });
        if (!isDefaultThermo(s)) {
            const full = !!(info.mass > 0 && info.rotTemps && info.rotTemps.length && info.symNumber > 0);
            if (Math.abs(T - logT) > 1e-6 && !full) { notes.push(`Temperature kept at ${logT} K: the log has no mass / rotational data.`); T = logT; }
            if (!freqs.length) notes.push('No frequency list in the log: quasi-harmonic and scaling corrections skipped.');
            else {
                // the reference reproduces what the program printed (ORCA already uses Grimme's qRRHO entropy)
                const ref = rrho(info, freqs, logT, mult, { qs: info.baseQs || 'none', cutoff: info.baseCutoff || 100 });
                // "none" keeps the entropy model the program printed (harmonic in Gaussian, Grimme qRRHO in ORCA)
                const keep = !settings.qs || settings.qs === 'none';
                const neu = rrho(info, freqs, T, mult, { qs: keep ? (info.baseQs || 'none') : settings.qs, cutoff: keep ? (info.baseCutoff || 100) : (Number(settings.cutoff) || 100), qh: !!settings.qh, scale: Number(settings.scale) || 1 });
                const add = (k, d) => { if (out[k] !== null && out[k] !== undefined) out[k] += d; };
                add('zpeCorr', neu.zpe - ref.zpe);
                add('thermalEnergyCorr', neu.U - ref.U);
                add('thermalEnthalpyCorr', neu.H - ref.H);
                add('thermalGibbsCorr', neu.G - ref.G);
                out.qhDelta = neu.G - ref.G;
                out.T = T;
            }
        }
        if (settings.ss) {
            const c = concOverride > 0 ? concOverride : (Number(settings.conc) > 0 ? Number(settings.conc) : 1);
            out.ssCorr = standardStateCorr(out.T, c, info.P || 1);
            out.thermalGibbsCorr += out.ssCorr;
            out.conc = c;
        }
        return out;
    }

    function thermoLabel(settings) {
        const parts = [];
        if (settings.qs === 'grimme') parts.push(`Grimme qRRHO (ν₀ = ${Number(settings.cutoff) || 100} cm⁻¹)`);
        else if (settings.qs === 'truhlar') parts.push(`Truhlar quasi-harmonic (${Number(settings.cutoff) || 100} cm⁻¹)`);
        if (settings.qh) parts.push('Head-Gordon enthalpy');
        if (Number(settings.scale) && Number(settings.scale) !== 1) parts.push(`freq. scale ${settings.scale}`);
        if (Number(settings.T) > 0) parts.push(`${settings.T} K`);
        if (settings.ss) parts.push(`${Number(settings.conc) > 0 ? settings.conc : 1} M standard state`);
        return parts.join(', ');
    }

    // ------------------------------------------------------------------ Boltzmann

    /** Boltzmann weights for energies (Hartree) at T (K). */
    function boltzmannWeights(E, T) {
        const ok = E.filter(v => v !== null && v !== undefined && isFinite(v));
        if (!ok.length) return E.map(() => null);
        const min = Math.min(...ok), rt = R_EH * (T || 298.15);
        const raw = E.map(v => (v === null || v === undefined || !isFinite(v) ? 0 : Math.exp(-(v - min) / rt)));
        const sum = raw.reduce((a, b) => a + b, 0);
        return raw.map(v => v / sum);
    }

    /** Combined energy of a conformer ensemble: 'lowest' | 'boltzmann' (weighted mean) | 'ensemble' (-RT ln Σ e^-G/RT). */
    function ensembleEnergy(E, T, mode) {
        const ok = E.filter(v => v !== null && v !== undefined && isFinite(v));
        if (!ok.length || ok.length !== E.length) return null;
        const min = Math.min(...ok);
        if (mode === 'lowest') return min;
        const w = boltzmannWeights(E, T);
        if (mode === 'ensemble') { const rt = R_EH * (T || 298.15); return min - rt * Math.log(E.reduce((t, v) => t + Math.exp(-(v - min) / rt), 0)); }
        return E.reduce((t, v, i) => t + w[i] * v, 0);
    }

    // ------------------------------------------------------------------ energetic span model

    /**
     * states: [{label, isTS, G}] in cycle order (Hartree); the last state closes the cycle (start + ΔGr).
     * Returns {dGr, tof (s-1), dE (eff. span, Hartree), tdts, tdi, simpleSpan, xTS[], xI[], terms}
     */
    function energeticSpan(states, T) {
        T = T || 298.15;
        if (!states || states.length < 3) return { error: 'Need at least three states (start, one TS, end).' };
        const rt = R_EH * T;
        const dGr = states[states.length - 1].G - states[0].G;
        const cyc = states.slice(0, -1).map((s, i) => Object.assign({ pos: i }, s));
        const ts = cyc.filter(s => s.isTS), ints = cyc.filter(s => !s.isTS);
        if (!ts.length) return { error: 'The cycle has no transition state.' };
        if (!ints.length) return { error: 'The cycle has no intermediate.' };
        const terms = [];
        ts.forEach(t => ints.forEach(i => {
            // Kozuch-Shaik (Acc. Chem. Res. 2011, 44, 101): TOF = kT/h (e^(-ΔGr/RT) - 1) / Σ e^((Ti - Ij - δG'ij)/RT),
            // δG'ij = ΔGr when the TS comes after the intermediate, 0 otherwise
            const d = t.pos > i.pos ? dGr : 0;
            terms.push({ t, i, e: (t.G - i.G - d) / rt });
        }));
        const mx = Math.max(...terms.map(x => x.e));
        const sum = terms.reduce((a, x) => a + Math.exp(x.e - mx), 0);
        const lnDen = mx + Math.log(sum);
        const xTS = ts.map(t => ({ label: t.label, x: terms.filter(q => q.t === t).reduce((a, q) => a + Math.exp(q.e - lnDen), 0) }));
        const xI = ints.map(i => ({ label: i.label, x: terms.filter(q => q.i === i).reduce((a, q) => a + Math.exp(q.e - lnDen), 0) }));
        const best = terms.reduce((a, b) => (b.e > a.e ? b : a));
        const pre = KB * T / H;
        const xr = -dGr / rt;                       // numerator e^{-ΔGr/RT} - 1
        const num = xr > 30 ? Infinity : Math.expm1(xr);
        const lnNum = xr > 30 ? xr : (num > 0 ? Math.log(num) : null);
        const tof = lnNum === null ? null : Math.exp(Math.log(pre) + lnNum - lnDen);
        const dE = tof ? -rt * Math.log(tof / pre) : null;
        return {
            dGr, tof, dE, tdts: best.t.label, tdi: best.i.label,
            // energetic span: T - I, plus ΔGr when the TDTS comes before the TDI
            simpleSpan: best.t.G - best.i.G + (best.t.pos < best.i.pos ? dGr : 0),
            tdtsBeforeTdi: best.t.pos < best.i.pos, xTS, xI, endergonic: num <= 0
        };
    }

    // ------------------------------------------------------------------ spectra

    /** Lorentzian-broadened IR spectrum. Returns {x[], y[] (relative, max 1), sticks[{x,y}]}. */
    function irSpectrum(freqs, ints, opts) {
        opts = opts || {};
        const scale = opts.scale || 1, g = (opts.fwhm || 10) / 2;
        const lo = opts.min || 400, hi = opts.max || 4000, step = opts.step || 2;
        const sticks = [];
        (freqs || []).forEach((f, k) => { if (f > 0) sticks.push({ x: f * scale, y: (ints && ints[k]) || 0 }); });
        const x = [], y = [];
        for (let v = lo; v <= hi; v += step) {
            let s = 0;
            sticks.forEach(p => { s += p.y * g / Math.PI / ((v - p.x) ** 2 + g * g); });
            x.push(v); y.push(s);
        }
        const m = Math.max(...y, 1e-30), ms = Math.max(...sticks.map(p => p.y), 1e-30);
        return { x, y: y.map(v => v / m), sticks: sticks.map(p => ({ x: p.x, y: p.y / ms, raw: p.y })) };
    }

    /** Gaussian-broadened UV-Vis spectrum (molar absorptivity, L mol-1 cm-1) vs wavelength (nm). σ in eV. */
    function uvSpectrum(exc, opts) {
        opts = opts || {};
        const sigCm = (opts.sigma || 0.4) * 8065.544;
        const lo = opts.min || 180, hi = opts.max || 800, step = opts.step || 1;
        const sticks = (exc || []).filter(e => e.nm > 0).map(e => ({ x: e.nm, f: e.f, cm: 1e7 / e.nm }));
        const x = [], y = [];
        for (let nm = lo; nm <= hi; nm += step) {
            const v = 1e7 / nm;
            let s = 0;
            sticks.forEach(p => { s += 1.3062974e8 * p.f / sigCm * Math.exp(-(((v - p.cm) / sigCm) ** 2)); });
            x.push(nm); y.push(s);
        }
        return { x, y, sticks };
    }

    // ------------------------------------------------------------------ conceptual DFT (eV)

    const EV = 27.211386245988;
    /** Global reactivity indices (Parr / Domingo convention: η = εL − εH, ω = μ² / 2η). Input in Hartree. */
    function reactivityIndices(homo, lumo) {
        if (homo === null || homo === undefined || lumo === null || lumo === undefined) return null;
        const h = homo * EV, l = lumo * EV;
        const mu = (h + l) / 2, eta = l - h;
        return { homo: h, lumo: l, gap: eta, mu, chi: -mu, eta, softness: eta ? 1 / eta : null, omega: eta ? mu * mu / (2 * eta) : null };
    }

    // ------------------------------------------------------------------ NMR

    /**
     * shieldings [{atom, symbol, iso}], refs {C:{mode:'ref', sigma}|{mode:'scale', slope, intercept}}, groups [[atom,...]]
     * Returns rows [{atoms:[..], symbol, sigma, delta}] (equivalent atoms averaged).
     */
    function nmrShifts(shieldings, refs, groups) {
        const byAtom = new Map((shieldings || []).map(s => [s.atom, s]));
        const used = new Set(), rows = [];
        (groups || []).forEach(g => {
            const ms = g.map(a => byAtom.get(a)).filter(Boolean);
            if (ms.length < 2 || new Set(ms.map(m => m.symbol)).size !== 1) return;
            ms.forEach(m => used.add(m.atom));
            rows.push({ atoms: ms.map(m => m.atom), symbol: ms[0].symbol, sigma: ms.reduce((t, m) => t + m.iso, 0) / ms.length });
        });
        (shieldings || []).forEach(s => { if (!used.has(s.atom)) rows.push({ atoms: [s.atom], symbol: s.symbol, sigma: s.iso }); });
        rows.forEach(r => {
            const ref = refs && refs[r.symbol];
            r.delta = null;
            if (ref && ref.mode === 'scale' && ref.slope) r.delta = (ref.intercept - r.sigma) / -ref.slope;
            else if (ref && ref.mode !== 'scale' && ref.sigma !== null && ref.sigma !== undefined && isFinite(ref.sigma)) r.delta = ref.sigma - r.sigma;
        });
        return rows.sort((a, b) => a.atoms[0] - b.atoms[0]);
    }

    function linreg(x, y) {
        const n = x.length;
        const mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
        let sxy = 0, sxx = 0, syy = 0;
        for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
        const slope = sxx ? sxy / sxx : 0, intercept = my - slope * mx;
        return { slope, intercept, r2: sxx && syy ? (sxy * sxy) / (sxx * syy) : null };
    }

    /** Matches calculated and experimental shifts by rank (both sorted high to low) and returns error statistics. */
    function compareShifts(calc, exp) {
        const c = calc.filter(v => v !== null && isFinite(v)).slice().sort((a, b) => b - a);
        const e = exp.filter(v => isFinite(v)).slice().sort((a, b) => b - a);
        const n = Math.min(c.length, e.length);
        if (n < 2) return null;
        const cc = c.slice(0, n), ee = e.slice(0, n);
        const err = cc.map((v, i) => v - ee[i]);
        const fit = linreg(cc, ee);                 // δexp = a·δcalc + b
        const corr = cc.map(v => fit.slope * v + fit.intercept);
        const cerr = corr.map((v, i) => v - ee[i]);
        const mae = err.reduce((t, v) => t + Math.abs(v), 0) / n;
        return {
            n, pairs: cc.map((v, i) => ({ calc: v, exp: ee[i], err: err[i], corr: corr[i] })),
            mae, cmae: cerr.reduce((t, v) => t + Math.abs(v), 0) / n, maxErr: Math.max(...err.map(Math.abs)),
            slope: fit.slope, intercept: fit.intercept, r2: fit.r2, unmatched: Math.abs(c.length - e.length)
        };
    }

    // ------------------------------------------------------------------ superposition

    function jacobiMaxEigen(A) {
        const n = 4, a = A.map(r => r.slice()), v = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
        for (let sweep = 0; sweep < 60; sweep++) {
            let off = 0;
            for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p][q] * a[p][q];
            if (off < 1e-22) break;
            for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
                if (Math.abs(a[p][q]) < 1e-30) continue;
                const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
                const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
                const c = 1 / Math.sqrt(t * t + 1), s = t * c;
                for (let k = 0; k < n; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
                for (let k = 0; k < n; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
                for (let k = 0; k < n; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; }
            }
        }
        let best = 0;
        for (let i = 1; i < n; i++) if (a[i][i] > a[best][best]) best = i;
        return [v[0][best], v[1][best], v[2][best], v[3][best]];
    }

    /**
     * Best-fit superposition of B onto A (Horn's quaternion method). `use` = indices used for the fit (default all).
     * Returns {rmsd (fit atoms), rmsdAll, aligned (B moved onto A), perAtom[], maxIdx}
     */
    function superpose(A, B, use) {
        if (!A || !B || A.length !== B.length || !A.length) return null;
        const idx = use && use.length >= 3 ? use : A.map((_, i) => i);
        const cen = (P) => { const c = [0, 0, 0]; idx.forEach(i => { c[0] += P[i].x; c[1] += P[i].y; c[2] += P[i].z; }); return c.map(v => v / idx.length); };
        const ca = cen(A), cb = cen(B);
        let Sxx = 0, Sxy = 0, Sxz = 0, Syx = 0, Syy = 0, Syz = 0, Szx = 0, Szy = 0, Szz = 0;
        idx.forEach(i => {
            const ax = A[i].x - ca[0], ay = A[i].y - ca[1], az = A[i].z - ca[2];
            const bx = B[i].x - cb[0], by = B[i].y - cb[1], bz = B[i].z - cb[2];
            Sxx += bx * ax; Sxy += bx * ay; Sxz += bx * az; Syx += by * ax; Syy += by * ay; Syz += by * az; Szx += bz * ax; Szy += bz * ay; Szz += bz * az;
        });
        const N = [
            [Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx],
            [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz],
            [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy],
            [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz]
        ];
        const [q0, q1, q2, q3] = jacobiMaxEigen(N);
        const Rm = [
            [q0 * q0 + q1 * q1 - q2 * q2 - q3 * q3, 2 * (q1 * q2 - q0 * q3), 2 * (q1 * q3 + q0 * q2)],
            [2 * (q1 * q2 + q0 * q3), q0 * q0 - q1 * q1 + q2 * q2 - q3 * q3, 2 * (q2 * q3 - q0 * q1)],
            [2 * (q1 * q3 - q0 * q2), 2 * (q2 * q3 + q0 * q1), q0 * q0 - q1 * q1 - q2 * q2 + q3 * q3]
        ];
        const aligned = B.map(p => {
            const x = p.x - cb[0], y = p.y - cb[1], z = p.z - cb[2];
            return Object.assign({}, p, {
                x: Rm[0][0] * x + Rm[0][1] * y + Rm[0][2] * z + ca[0],
                y: Rm[1][0] * x + Rm[1][1] * y + Rm[1][2] * z + ca[1],
                z: Rm[2][0] * x + Rm[2][1] * y + Rm[2][2] * z + ca[2]
            });
        });
        const perAtom = A.map((p, i) => Math.hypot(p.x - aligned[i].x, p.y - aligned[i].y, p.z - aligned[i].z));
        const rms = list => Math.sqrt(list.reduce((t, i) => t + perAtom[i] ** 2, 0) / list.length);
        let maxIdx = 0; perAtom.forEach((d, i) => { if (d > perAtom[maxIdx]) maxIdx = i; });
        return { rmsd: rms(idx), rmsdAll: rms(A.map((_, i) => i)), aligned, perAtom, maxIdx, nFit: idx.length };
    }

    // ------------------------------------------------------------------ health checks

    function levelOf(route, program) {
        const r = String(route || '').trim();
        if (!r) return '';
        const toks = splitRoute(r);
        if (program === 'Gaussian') {
            const t = toks.find(x => x.includes('/') && !/^(opt|freq|scrf|empiricaldispersion|geom|guess|irc|scan)/i.test(x));
            return t ? t.replace(/^(?!rev|rpbe|rpw)(?:ro|r|u)(?=[a-z])/i, '').toLowerCase() : '';
        }
        const skip = /^(opt|optts|freq|numfreq|anfreq|sp|ts|irc|neb.*|scan|tightscf|verytightscf|normalprint|miniprint|largeprint|nopop|keepdens|rijcosx|rij|ri|d3bj|d3zero|d4|defgrid\d|printbasis|moread|noautostart|tightopt|looseopt|veryTightOpt|uks|rks|uhf|rhf|nmr|cpcm.*|smd.*|def2\/j.*|def2\/jk.*|autoaux|ri-jk)$/i;
        const t = toks.filter(x => !skip.test(x));
        return (t.length >= 2 ? t[0] + '/' + t[1] : (t[0] || '')).toLowerCase();
    }

    function solventOf(route) {
        const r = String(route || '');
        let m = r.match(/scrf\s*=\s*\(?([^)\s]*)\)?/i);
        if (m) { const s = m[1].match(/solvent\s*=\s*([\w,-]+)/i); return (s ? s[1] : (m[1] || 'pcm')).toLowerCase(); }
        m = r.match(/\b(cpcm|smd)\s*\(\s*([\w-]+)\s*\)/i);
        if (m) return m[2].toLowerCase();
        return 'gas';
    }

    /**
     * species: built species with logs (freqLog/spLog attached as _freq/_sp), returns [{level:'error'|'warn'|'info', who, msg}]
     */
    function healthChecks(species, logs) {
        const out = [];
        const add = (level, who, msg) => out.push({ level, who, msg });
        species.forEach(sp => {
            const f = sp._freq, s = sp._sp, who = sp.title;
            const nim = sp.imaginaryFreqCount || 0;
            const tsLike = /(^|[^a-z])ts|transition/i.test(sp.title + ' ' + (sp.stageLabel || ''));
            if (f) {
                if (nim > 1) add('error', who, `${nim} imaginary frequencies (${sp.imaginaryFreqs.map(v => v.toFixed(0)).join(', ')} cm⁻¹): higher-order saddle point.`);
                if (nim === 1 && Math.abs(sp.imaginaryFreqs[0]) < 50) add('warn', who, `Small imaginary frequency (${sp.imaginaryFreqs[0].toFixed(1)} cm⁻¹): may be numerical noise rather than a real TS.`);
                if (nim === 1 && !tsLike && sp.role !== 'balance') add('info', who, 'Has one imaginary frequency but its name does not say TS: check that it is meant to be a transition state.');
                if (nim === 0 && tsLike) add('error', who, 'Named as a transition state but has no imaginary frequency (it is a minimum).');
                const low = (f.freqs || []).filter(v => v > 0 && v < 50).length;
                if (low) add('info', who, `${low} real frequenc${low === 1 ? 'y' : 'ies'} below 50 cm⁻¹: a quasi-harmonic correction is advisable.`);
                if (f.optSteps && f.optSteps.length) {
                    const last = f.optSteps[f.optSteps.length - 1];
                    if (last.conv.length && !last.conv.every(c => c.ok)) add('warn', who, `${f.fileName}: the last optimisation step did not meet every convergence criterion.`);
                }
            }
            [f, s].filter(Boolean).forEach(l => {
                if (l.terminatedNormally === false) add('error', who, `${l.fileName}: no normal-termination message.`);
                if (l.spin && l.spin.ideal !== null && l.spin.ideal > 0) {
                    const dev = (l.spin.value - l.spin.ideal) / l.spin.ideal;
                    if (dev > 0.1) add('error', who, `${l.fileName}: spin contamination ⟨S²⟩ = ${l.spin.value.toFixed(3)} (ideal ${l.spin.ideal.toFixed(3)}, +${(dev * 100).toFixed(0)}%).`);
                    else if (dev > 0.05) add('warn', who, `${l.fileName}: mild spin contamination ⟨S²⟩ = ${l.spin.value.toFixed(3)} (ideal ${l.spin.ideal.toFixed(3)}).`);
                }
                if (l.spin && l.spin.ideal === 0 && l.spin.value > 0.1) add('warn', who, `${l.fileName}: open-shell singlet with ⟨S²⟩ = ${l.spin.value.toFixed(3)} (broken-symmetry solution).`);
            });
            if (sp.multiplicity && sp.atoms && sp.atoms.length) {
                const ne = sp.atoms.reduce((t, a) => t + (a.atomicNum || 0), 0) - (sp.charge || 0);
                if ((ne % 2 === 0) !== (sp.multiplicity % 2 === 1)) add('error', who, `Charge ${sp.charge} and multiplicity ${sp.multiplicity} do not fit ${ne} electrons.`);
            }
        });
        // consistency across the set
        const consistent = (pick, what) => {
            const groups = new Map();
            species.forEach(sp => { const v = pick(sp); if (v) { if (!groups.has(v)) groups.set(v, []); groups.get(v).push(sp.title); } });
            if (groups.size > 1) {
                const list = Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length);
                add('warn', 'All structures', `Different ${what}: ` + list.map(([k, v]) => `${k} (${v.length}: ${v.slice(0, 4).join(', ')}${v.length > 4 ? '…' : ''})`).join('; ') + '.');
            }
        };
        consistent(sp => sp._sp ? levelOf(sp._sp.route, sp._sp.program) : null, 'single-point methods');
        consistent(sp => sp._freq ? levelOf(sp._freq.route, sp._freq.program) : null, 'optimisation / frequency methods');
        consistent(sp => sp._sp ? solventOf(sp._sp.route) : (sp._freq ? solventOf(sp._freq.route) : null), 'solvation settings');
        consistent(sp => (sp._freq && sp._freq.thermoInfo && sp._freq.thermoInfo.T ? sp._freq.thermoInfo.T.toFixed(2) + ' K' : null), 'temperatures in the frequency logs');
        consistent(sp => sp.program, 'programs');
        (logs || []).filter(l => l.aux && l.terminatedNormally === false).forEach(l => add('warn', l.fileName, 'No normal-termination message.'));
        return out;
    }

    // ------------------------------------------------------------------ route handling and input writer

    function splitRoute(r) {
        const out = []; let depth = 0, cur = '';
        for (const ch of String(r)) {
            if (ch === '(') depth++; else if (ch === ')') depth = Math.max(0, depth - 1);
            if (/\s/.test(ch) && depth === 0) { if (cur) out.push(cur); cur = ''; } else cur += ch;
        }
        if (cur) out.push(cur);
        return out;
    }

    const G_JOB = /^(opt|freq|irc|ircmax|scan|nmr|td|tda|cis|stable|guess|geom|pop|polar|output|test|sp|force|volume|density)\b/i;
    const O_JOB = /^(opt|optts|copt|zopt|tightopt|verytightopt|looseopt|freq|numfreq|anfreq|irc|neb|neb-ts|neb-ci|nebts|scan|sp|nmr|engrad|numgrad|moread|noautostart|normalprint|miniprint|largeprint|printbasis|allpop|nopop|keepdens|xyzfile|pdbfile)$/i;

    /** Method part of a route (functional, basis, dispersion, solvent, grid...) without the job keywords. */
    function routeLevel(route, program) {
        const toks = splitRoute(String(route || '').replace(/^#[pPnNtT]?\s*/, ''));
        return toks.filter(t => !(program === 'ORCA' ? O_JOB : G_JOB).test(t.replace(/^!/, ''))).join(' ');
    }

    const IRC_KW = (dir, n, step) => `irc=(calcfc,${dir},maxpoints=${n},stepsize=${step})`;

    /** Writes a Gaussian or ORCA input. job: 'sp'|'freq'|'opt'|'optfreq'|'irc-f'|'irc-r'|'irc'|'custom'. */
    function writeInput(o) {
        const atoms = o.atoms || [];
        const coord = atoms.map(a => `${(a.symbol || a.el).padEnd(2)} ${a.x.toFixed(6).padStart(12)} ${a.y.toFixed(6).padStart(12)} ${a.z.toFixed(6).padStart(12)}`);
        const name = String(o.name || 'job').replace(/[^\w.-]+/g, '_');
        const nproc = Math.max(1, o.nproc | 0 || 8), mem = Math.max(1, o.mem | 0 || 16);
        const n = o.ircPoints || 50, stp = o.ircStep || 10;
        if (o.program === 'ORCA') {
            const kw = { sp: '', freq: 'Freq', opt: 'Opt', optfreq: 'Opt Freq', 'irc-f': 'IRC', 'irc-r': 'IRC', irc: 'IRC', tsfreq: 'OptTS Freq' }[o.job] || '';
            const L = [`! ${o.level}${kw ? ' ' + kw : ''}`.replace(/\s+/g, ' ').trim(), `%pal nprocs ${nproc} end`, `%maxcore ${Math.max(500, Math.floor(mem * 1000 / nproc))}`];
            if (/^irc/.test(o.job)) L.push('%irc', `  MaxIter ${n}`, `  Direction ${o.job === 'irc-f' ? 'forward' : o.job === 'irc-r' ? 'backward' : 'both'}`, 'end');
            if (o.extra) L.push(o.extra.trim());
            L.push(`* xyz ${o.charge | 0} ${o.mult || 1}`, ...coord, '*', '');
            return { name: name + '.inp', text: L.join('\n') };
        }
        const kw = { sp: '', freq: 'freq', opt: 'opt', optfreq: 'opt freq', 'irc-f': IRC_KW('forward', n, stp), 'irc-r': IRC_KW('reverse', n, stp), irc: `irc=(calcfc,maxpoints=${n},stepsize=${stp})`, tsfreq: 'opt=(ts,calcfc,noeigentest) freq' }[o.job] || '';
        const L = [`%nprocshared=${nproc}`, `%mem=${mem}GB`, `%chk=${name}.chk`, `#p ${o.level}${kw ? ' ' + kw : ''}`.replace(/\s+/g, ' ').trim(), '', String(o.title || name).replace(/[\r\n]+/g, ' '), '', `${o.charge | 0} ${o.mult || 1}`, ...coord, ''];
        if (o.extra) L.push(o.extra.trim(), '');
        L.push('');
        return { name: name + '.gjf', text: L.join('\n') };
    }

    /** "1-5, 9, 12-14" -> [1,2,3,4,5,9,12,13,14] (1-based, sorted, unique). */
    function parseAtomList(text, max) {
        const set = new Set();
        String(text || '').split(/[,;\s]+/).forEach(p => {
            const m = p.match(/^(\d+)(?:-(\d+))?$/);
            if (!m) return;
            const a = parseInt(m[1], 10), b = m[2] ? parseInt(m[2], 10) : a;
            // capped, so a typo such as 1-100000000 cannot freeze the page
            const hi = Math.min(Math.max(a, b), max || 100000);
            for (let i = Math.max(1, Math.min(a, b)); i <= hi; i++) set.add(i);
        });
        return Array.from(set).sort((x, y) => x - y);
    }

    /** Splits a structure into covalently bonded fragments (1-based atom lists, largest first). */
    function fragments(atoms) {
        const C = NS.chem;
        const n = atoms.length, parent = atoms.map((_, i) => i);
        const find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
        const rad = el => (C ? C.covR(el) : 0.8);
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
            const d = Math.hypot(atoms[i].x - atoms[j].x, atoms[i].y - atoms[j].y, atoms[i].z - atoms[j].z);
            if (d < (rad(atoms[i].symbol) + rad(atoms[j].symbol)) * 1.2 + 0.05) parent[find(i)] = find(j);
        }
        const g = new Map();
        atoms.forEach((_, i) => { const r = find(i); if (!g.has(r)) g.set(r, []); g.get(r).push(i + 1); });
        return Array.from(g.values()).sort((a, b) => b.length - a.length);
    }

    // ------------------------------------------------------------------ exports

    const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+' };
    const SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
    const GREEK = { '‡': '^{\\ddagger}', '→': '\\rightarrow', '≥': '\\geq', '≤': '\\leq', '±': '\\pm', '×': '\\times', '−': '-', '°': '^{\\circ}', 'ε': '\\varepsilon', 'µ': '\\mu' };
    // every Greek letter (α-ω, and the capitals LaTeX has commands for)
    ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta', 'iota', 'kappa', 'lambda', 'mu', 'nu', 'xi', 'omicron', 'pi', 'rho', 'varsigma', 'sigma', 'tau', 'upsilon', 'phi', 'chi', 'psi', 'omega']
        .forEach((n, k) => { const c = String.fromCharCode(0x3B1 + k); if (!GREEK[c]) GREEK[c] = n === 'omicron' ? 'o' : '\\' + n; });
    ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa', 'Lambda', 'Mu', 'Nu', 'Xi', 'Omicron', 'Pi', 'Rho', '', 'Sigma', 'Tau', 'Upsilon', 'Phi', 'Chi', 'Psi', 'Omega']
        .forEach((n, k) => { if (n) GREEK[String.fromCharCode(0x391 + k)] = /^(Gamma|Delta|Theta|Lambda|Xi|Pi|Sigma|Upsilon|Phi|Psi|Omega)$/.test(n) ? '\\' + n : '\\mathrm{' + n[0] + '}'; });
    /** Escapes text for LaTeX and puts the Unicode symbols used in labels (Greek, super/subscripts, ‡) in math mode, so pdflatex compiles it.
     *  Each symbol gets its own \ensuremath group, so neighbours (x²‡) never become a double superscript. */
    function latexEscape(s) {
        return String(s).replace(/[\\&%$#_{}~^]|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+|[₀₁₂₃₄₅₆₇₈₉]+|[Α-Ωα-ω‡→≥≤±×−°µ]/g, m => {
            if (m === '\\') return '\\textbackslash{}';
            if (m === '~') return '\\textasciitilde{}';
            if (m === '^') return '\\textasciicircum{}';
            if (/^[&%$#_{}]$/.test(m)) return '\\' + m;
            if (SUP[m[0]]) return '\\ensuremath{^{' + [...m].map(c => SUP[c]).join('') + '}}';
            if (SUB[m[0]]) return '\\ensuremath{_{' + [...m].map(c => SUB[c]).join('') + '}}';
            return GREEK[m] ? '\\ensuremath{' + GREEK[m] + '}' : m;
        });
    }

    /** rows: array of arrays of strings; header: array; returns a booktabs table. */
    function latexTable(header, rows, caption, label) {
        const align = header.map((_, i) => (i === 0 ? 'l' : 'r')).join('');
        const L = ['% requires \\usepackage{booktabs}', '\\begin{table}[htbp]', '  \\centering', `  \\caption{${latexEscape(caption || 'Computed energies')}}`, `  \\label{${label || 'tab:energies'}}`, `  \\begin{tabular}{${align}}`, '    \\toprule',
            '    ' + header.map(latexEscape).join(' & ') + ' \\\\', '    \\midrule'];
        rows.forEach(r => L.push('    ' + r.map(c => latexEscape(c === null || c === undefined ? '' : c)).join(' & ') + ' \\\\'));
        L.push('    \\bottomrule', '  \\end{tabular}', '\\end{table}', '');
        return L.join('\n');
    }

    function htmlTable(header, rows, caption) {
        const e = s => String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const cell = 'border-top:1px solid #000;border-bottom:1px solid #000;padding:2pt 6pt;font-family:Times New Roman,serif;font-size:10pt';
        return `<table style="border-collapse:collapse">${caption ? `<caption style="text-align:left;font-family:Times New Roman,serif;font-size:10pt;padding-bottom:4pt"><b>${e(caption)}</b></caption>` : ''}`
            + `<thead><tr>${header.map((h, i) => `<th style="${cell};text-align:${i ? 'right' : 'left'}">${e(h)}</th>`).join('')}</tr></thead>`
            + `<tbody>${rows.map((r, j) => `<tr>${r.map((c, i) => `<td style="padding:2pt 6pt;font-family:Times New Roman,serif;font-size:10pt;text-align:${i ? 'right' : 'left'}${j === rows.length - 1 ? ';border-bottom:1px solid #000' : ''}">${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    }

    function toAtomsEl(atoms) { return atoms.map(a => ({ el: a.symbol, x: a.x, y: a.y, z: a.z })); }

    function molBlock(sp) {
        const C = NS.chem;
        const at = toAtomsEl(sp.atoms);
        const bonds = C ? C.perceiveBonds3D(at) : [];
        return C.toMol(at, bonds, sp.title || 'structure');
    }

    function sdfFile(list) { return list.map(sp => molBlock(sp) + (sp.props ? Object.entries(sp.props).map(([k, v]) => `> <${k}>\n${v}\n`).join('\n') + '\n' : '') + '$$$$\n').join(''); }

    /** Molecule in a P1 box (10 Å padding) as CIF. */
    function cifFile(sp) {
        const xs = sp.atoms.map(a => a.x), ys = sp.atoms.map(a => a.y), zs = sp.atoms.map(a => a.z);
        const pad = 10;
        const lo = [Math.min(...xs), Math.min(...ys), Math.min(...zs)], hi = [Math.max(...xs), Math.max(...ys), Math.max(...zs)];
        const cell = hi.map((h, i) => +(h - lo[i] + 2 * pad).toFixed(4));
        const name = String(sp.title || 'structure').replace(/[^\w.-]+/g, '_');
        const counts = {};
        const L = [`data_${name}`, `_audit_creation_method 'LogiDFT (computed structure)'`, `_chemical_formula_sum '${(NS.hillFormula ? NS.hillFormula(sp.atoms) : '').replace(/([A-Z][a-z]?)(\d*)/g, '$1$2 ').trim()}'`,
            `_cell_length_a ${cell[0]}`, `_cell_length_b ${cell[1]}`, `_cell_length_c ${cell[2]}`,
            '_cell_angle_alpha 90', '_cell_angle_beta 90', '_cell_angle_gamma 90',
            "_symmetry_space_group_name_H-M 'P 1'", '_symmetry_Int_Tables_number 1', '',
            'loop_', '_symmetry_equiv_pos_as_xyz', "'x, y, z'", '',
            'loop_', '_atom_site_label', '_atom_site_type_symbol', '_atom_site_fract_x', '_atom_site_fract_y', '_atom_site_fract_z'];
        sp.atoms.forEach(a => {
            counts[a.symbol] = (counts[a.symbol] || 0) + 1;
            const f = [a.x, a.y, a.z].map((v, i) => ((v - lo[i] + pad) / cell[i]).toFixed(6));
            L.push(`${a.symbol}${counts[a.symbol]} ${a.symbol} ${f.join(' ')}`);
        });
        return L.join('\n') + '\n';
    }

    // minimal ZIP (stored, no compression)
    const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

    /** files [{name, text}] -> Uint8Array of a .zip archive. */
    function makeZip(files) {
        const enc = new TextEncoder();
        const parts = [], central = [];
        let offset = 0;
        const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
        files.forEach(f => {
            const name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
            const local = [].concat([0x50, 0x4b, 0x03, 0x04], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
            parts.push(Uint8Array.from(local), name, data);
            central.push(Uint8Array.from([].concat([0x50, 0x4b, 0x01, 0x02], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset))), name);
            offset += local.length + name.length + data.length;
        });
        const cSize = central.reduce((t, a) => t + a.length, 0);
        const end = Uint8Array.from([].concat([0x50, 0x4b, 0x05, 0x06], u16(0), u16(0), u16(files.length), u16(files.length), u32(cSize), u32(offset), u16(0)));
        const all = parts.concat(central, [end]);
        const out = new Uint8Array(all.reduce((t, a) => t + a.length, 0));
        let p = 0; all.forEach(a => { out.set(a, p); p += a.length; });
        return out;
    }

    NS.analysis = {
        R_EH, EV, rrho, standardStateCorr, correctThermo, thermoLabel, boltzmannWeights, ensembleEnergy, energeticSpan,
        irSpectrum, uvSpectrum, reactivityIndices, nmrShifts, compareShifts, linreg, superpose, healthChecks,
        levelOf, solventOf, splitRoute, routeLevel, writeInput, parseAtomList, fragments,
        latexTable, htmlTable, sdfFile, cifFile, molBlock, makeZip, crc32
    };
})(typeof window !== 'undefined' ? window : globalThis);
