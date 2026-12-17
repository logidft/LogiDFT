/*
 * LogiDFT SI Writer - molecular formulas, molar mass and HRMS m/z.
 * Monoisotopic masses (most abundant isotope) and standard atomic weights. The calculated m/z follows the usual
 * convention of SI documents: the neutral-atom mass of the ion formula, without removing or adding an electron
 * (an option `electron: true` applies the 0.000549 Da correction for journals that ask for it).
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const SIW = (NS.SIW = NS.SIW || {});

    const MONO = {
        H: 1.00782503207, D: 2.0141017778, B: 11.0093054, C: 12, N: 14.0030740048, O: 15.99491461956, F: 18.99840322,
        Na: 22.9897692809, Mg: 23.985041700, Al: 26.98153863, Si: 27.9769265325, P: 30.97376163, S: 31.97207100,
        Cl: 34.96885268, K: 38.96370668, Ca: 39.96259098, Ti: 47.9479463, Cr: 51.9405075, Mn: 54.9380451, Fe: 55.9349375,
        Co: 58.9331950, Ni: 57.9353429, Cu: 62.9295975, Zn: 63.9291422, Ga: 68.9255736, Ge: 73.9211778, As: 74.9215965,
        Se: 79.9165213, Br: 78.9183371, Rb: 84.911789738, Ru: 101.9043493, Rh: 102.905504, Pd: 105.903486, Ag: 106.905097,
        Cd: 113.9033585, In: 114.903878, Sn: 119.9021947, Sb: 120.9038157, Te: 129.9062244, I: 126.904473, Cs: 132.905451933,
        Ir: 192.9629264, Pt: 194.9647911, Au: 196.9665687, Hg: 201.970643, Pb: 207.9766521, Bi: 208.9803987, Li: 7.01600455,
        Be: 9.0121822, Sc: 44.9559119, V: 50.9439595, Zr: 89.9047044, Mo: 97.9054082, W: 183.9509312, Os: 191.9614807,
        Re: 186.9557531, Tl: 204.9744275, Ba: 137.9052472, Sr: 87.9056121, Y: 88.9058483, Ce: 139.9054387, La: 138.9063533
    };
    const AVG = {
        H: 1.008, D: 2.014, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Na: 22.990, Mg: 24.305, Al: 26.982,
        Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, K: 39.098, Ca: 40.078, Ti: 47.867, Cr: 51.996, Mn: 54.938, Fe: 55.845,
        Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38, Ga: 69.723, Ge: 72.630, As: 74.922, Se: 78.971, Br: 79.904,
        Rb: 85.468, Ru: 101.07, Rh: 102.91, Pd: 106.42, Ag: 107.87, Cd: 112.41, In: 114.82, Sn: 118.71, Sb: 121.76,
        Te: 127.60, I: 126.90, Cs: 132.91, Ir: 192.22, Pt: 195.08, Au: 196.97, Hg: 200.59, Pb: 207.2, Bi: 208.98,
        Li: 6.94, Be: 9.0122, Sc: 44.956, V: 50.942, Zr: 91.224, Mo: 95.95, W: 183.84, Os: 190.23, Re: 186.21, Tl: 204.38,
        Ba: 137.33, Sr: 87.62, Y: 88.906, Ce: 140.12, La: 138.91
    };
    const ELECTRON = 0.00054857990946;

    /**
     * Parses a molecular formula such as "C10H17BrO", "C6H5(CH2)2OH", "[Ir(ppy)2]PF6" or "CuSO4·5H2O".
     * Returns { counts: {el: n}, order: [el in first-seen order], error } (error is '' when it parsed).
     */
    function parseFormula(str) {
        const s = String(str || '').replace(/\s+/g, '').replace(/[₀-₉]/g, d => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(d)));
        const out = { counts: {}, order: [], error: '' };
        if (!s) { out.error = 'empty'; return out; }
        const add = (into, el, n) => { into[el] = (into[el] || 0) + n; if (!out.order.includes(el)) out.order.push(el); };
        // dot / middle dot separates hydrate parts: "CuSO4·5H2O"
        const parts = s.split(/[·•.*]/);
        for (const part of parts) {
            const m0 = /^(\d+)(.*)$/.exec(part);
            const mult = m0 ? Number(m0[1]) : 1, body = m0 ? m0[2] : part;
            const stack = [{}];
            let i = 0;
            while (i < body.length) {
                const ch = body[i];
                if (ch === '(' || ch === '[' || ch === '{') { stack.push({}); i++; continue; }
                if (ch === ')' || ch === ']' || ch === '}') {
                    i++;
                    const m = /^\d+/.exec(body.slice(i)); const n = m ? Number(m[0]) : 1; if (m) i += m[0].length;
                    const top = stack.pop(); if (!stack.length) { out.error = 'unbalanced brackets'; return out; }
                    Object.keys(top).forEach(el => add(stack[stack.length - 1], el, top[el] * n));
                    continue;
                }
                const m = /^([A-Z][a-z]?)(\d*)/.exec(body.slice(i));
                if (!m) { out.error = `cannot read "${body.slice(i, i + 4)}"`; return out; }
                if (!(m[1] in AVG)) { out.error = `unknown element ${m[1]}`; return out; }
                add(stack[stack.length - 1], m[1], m[2] ? Number(m[2]) : 1);
                i += m[0].length;
            }
            if (stack.length !== 1) { out.error = 'unbalanced brackets'; return out; }
            Object.keys(stack[0]).forEach(el => { out.counts[el] = (out.counts[el] || 0) + stack[0][el] * mult; });
        }
        return out;
    }

    /** Formula text from counts, keeping `order` (the way the author wrote it), then any new elements. */
    function formulaText(counts, order) {
        const els = (order || []).filter(e => counts[e]).concat(Object.keys(counts).filter(e => counts[e] && !(order || []).includes(e)));
        return els.map(e => e + (counts[e] === 1 ? '' : counts[e])).join('');
    }

    /** Standard formula in Hill order (C, H, then alphabetical; alphabetical when there is no carbon). */
    function hill(counts) {
        const els = Object.keys(counts).filter(e => counts[e]);
        const order = counts.C ? ['C'].concat(counts.H ? ['H'] : [], els.filter(e => e !== 'C' && e !== 'H').sort()) : els.sort();
        return formulaText(counts, order);
    }

    const sumMass = (counts, table) => Object.keys(counts).reduce((s, el) => s + table[el] * counts[el], 0);
    const molarMass = counts => sumMass(counts, AVG);
    const monoMass = counts => sumMass(counts, MONO);

    // adducts: what is added to / removed from M, and the charge
    const ADDUCTS = {
        '[M+H]+': { add: { H: 1 }, z: 1 }, '[M+Na]+': { add: { Na: 1 }, z: 1 }, '[M+K]+': { add: { K: 1 }, z: 1 },
        '[M+NH4]+': { add: { N: 1, H: 4 }, z: 1 }, '[M+Li]+': { add: { Li: 1 }, z: 1 }, '[M+Ag]+': { add: { Ag: 1 }, z: 1 },
        '[M]+': { add: {}, z: 1 }, '[M-H]-': { add: { H: -1 }, z: -1 }, '[M+Cl]-': { add: { Cl: 1 }, z: -1 },
        '[M+HCOO]-': { add: { H: 1, C: 1, O: 2 }, z: -1 }, '[M]-': { add: {}, z: -1 }, '[M-Br]+': { add: { Br: -1 }, z: 1 },
        '[M-OH]+': { add: { O: -1, H: -1 }, z: 1 }, '[M+2H]2+': { add: { H: 2 }, z: 2 }, '[M+H-H2O]+': { add: { H: -1, O: -1 }, z: 1 }
    };

    /**
     * HRMS of `formula` (the neutral M) as `adduct`. Returns { ok, ion (formula text of the ion), counts, mz, error }.
     * opts.electron: subtract (cations) / add (anions) the electron mass.
     */
    function hrms(formula, adduct, opts) {
        const f = parseFormula(formula), a = ADDUCTS[adduct];
        if (f.error) return { ok: false, error: 'Formula: ' + f.error };
        if (!a) return { ok: false, error: 'Unknown ion ' + adduct };
        const c = Object.assign({}, f.counts);
        Object.keys(a.add).forEach(el => { c[el] = (c[el] || 0) + a.add[el]; });
        if (Object.values(c).some(n => n < 0)) return { ok: false, error: `${adduct} removes an atom the formula does not have` };
        let mz = monoMass(c);
        if (opts && opts.electron) mz -= a.z * ELECTRON;
        mz /= Math.abs(a.z);
        return { ok: true, ion: formulaText(c, f.order), counts: c, mz, z: a.z };
    }

    const ppm = (found, calc) => (Number.isFinite(found) && calc ? (found - calc) / calc * 1e6 : NaN);

    /** Elemental analysis (mass %) of the main elements. */
    function analysis(formula) {
        const f = parseFormula(formula); if (f.error) return null;
        const M = molarMass(f.counts), out = {};
        ['C', 'H', 'N', 'S'].forEach(el => { if (f.counts[el]) out[el] = 100 * AVG[el] * f.counts[el] / M; });
        return out;
    }

    SIW.chem = { MONO, AVG, ADDUCTS, parseFormula, formulaText, hill, molarMass, monoMass, hrms, ppm, analysis };
})(typeof window !== 'undefined' ? window : globalThis);
