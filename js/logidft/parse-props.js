/*
 * LogiDFT - extra properties read from Gaussian / ORCA output:
 *   all vibrational frequencies + IR intensities, thermochemistry conditions (T, P, mass, rotational temperatures,
 *   symmetry number), ORCA thermochemistry and normal modes, frontier orbitals, atomic charges (Mulliken, APT,
 *   Hirshfeld, CM5, NBO, Loewdin), NMR shieldings, TD-DFT excitations, <S**2>, optimisation steps,
 *   IRC / NEB paths and relaxed scans.
 * Pure functions (no DOM) so they can be tested in Node.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});

    const HC_K = 1.438776877; // h*c/k in cm*K: rotational / vibrational temperature from a wavenumber
    const num = s => { const v = parseFloat(String(s).replace(/D/i, 'E')); return isFinite(v) ? v : null; };
    const sym = raw => { const t = String(raw).replace(/[^A-Za-z]/g, ''); return t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : 'X'; };

    function lastIndex(lines, test, from) {
        for (let i = lines.length - 1; i >= (from || 0); i--) if (test(lines[i])) return i;
        return -1;
    }

    // ------------------------------------------------------------------ frequencies

    function gaussianFrequencies(lines) {
        const start = lastIndex(lines, l => l.includes('Harmonic frequencies'));
        if (start < 0) return { freqs: [], ir: [] };
        const freqs = [], ir = [];
        // "Frequencies --" with exactly two dashes: the HPModes table ("---") repeats the same modes
        for (let i = start; i < lines.length; i++) {
            const l = lines[i];
            if (/^\s*Frequencies --\s/.test(l)) l.split('--')[1].trim().split(/\s+/).forEach(v => { const f = num(v); if (f !== null) freqs.push(f); });
            else if (/^\s*IR Inten\s+--\s/.test(l)) l.split('--')[1].trim().split(/\s+/).forEach(v => { const f = num(v); ir.push(f === null ? 0 : f); });
            else if (/^\s*- Thermochemistry -/.test(l)) break;
        }
        return { freqs, ir: ir.length === freqs.length ? ir : [] };
    }

    function orcaFrequencies(lines) {
        const start = lastIndex(lines, l => /^\s*VIBRATIONAL FREQUENCIES\s*$/.test(l));
        if (start < 0) return { freqs: [], ir: [], modeIndex: [] };
        const freqs = [], modeIndex = [];
        let seen = false;
        for (let i = start + 1; i < Math.min(lines.length, start + 4000); i++) {
            const m = lines[i].match(/^\s*(\d+):\s+(-?\d+\.\d+)\s+cm\*\*-1/);
            if (m) {
                seen = true;
                const f = parseFloat(m[2]);
                if (Math.abs(f) > 1e-3) { freqs.push(f); modeIndex.push(parseInt(m[1], 10)); }
            } else if (seen && /^\s*-{5,}/.test(lines[i])) break;
        }
        // IR intensities (km/mol) keyed by mode number
        const irStart = lastIndex(lines, l => /^\s*IR SPECTRUM\s*$/.test(l));
        const irBy = new Map();
        if (irStart >= 0) {
            for (let i = irStart + 1; i < Math.min(lines.length, irStart + 4000); i++) {
                const m = lines[i].match(/^\s*(\d+):\s+(-?\d+\.\d+)\s+(\S+)\s+(\S+)/);
                if (m) irBy.set(parseInt(m[1], 10), num(m[4]) || 0);
                else if (irBy.size && /^\s*$/.test(lines[i])) break;
            }
        }
        const ir = irBy.size ? modeIndex.map(k => irBy.get(k) || 0) : [];
        return { freqs, ir, modeIndex };
    }

    /** ORCA "NORMAL MODES" table -> displacement vectors of the requested mode numbers. */
    function orcaNormalModes(lines, nAtoms, wanted) {
        if (!wanted.length || !nAtoms) return [];
        const start = lastIndex(lines, l => /^\s*NORMAL MODES\s*$/.test(l));
        if (start < 0) return [];
        const n3 = 3 * nAtoms, cols = {};
        let header = null;
        for (let i = start + 1; i < Math.min(lines.length, start + 20 + n3 * (n3 / 6 + 2)); i++) {
            const l = lines[i];
            if (/^\s*\d+(\s+\d+)*\s*$/.test(l)) { header = l.trim().split(/\s+/).map(Number); continue; }
            const m = l.match(/^\s*(\d+)\s+(-?\d+\.\d+.*)$/);
            if (header && m) {
                const row = parseInt(m[1], 10), vals = m[2].trim().split(/\s+/).map(Number);
                header.forEach((c, k) => { if (wanted.includes(c)) { (cols[c] = cols[c] || [])[row] = vals[k]; } });
                if (row === n3 - 1) header = null;
            } else if (/IR SPECTRUM|^\s*-{5,}\s*$/.test(l) && Object.keys(cols).length && !header) break;
        }
        return wanted.map(c => {
            const v = cols[c];
            if (!v || v.length < n3) return null;
            const disp = [];
            for (let a = 0; a < nAtoms; a++) disp.push([v[3 * a] || 0, v[3 * a + 1] || 0, v[3 * a + 2] || 0]);
            return disp;
        });
    }

    // ------------------------------------------------------------------ thermochemistry conditions

    function thermoInfo(lines, program) {
        const out = { T: null, P: null, mass: null, rotTemps: [], symNumber: null, linear: false };
        if (program === 'Gaussian') {
            const ti = lastIndex(lines, l => /Temperature\s+\d+\.\d+\s+Kelvin\.\s+Pressure/.test(l));
            if (ti < 0) return out;
            const m = lines[ti].match(/Temperature\s+(\d+\.\d+)\s+Kelvin\.\s+Pressure\s+(\d+\.\d+)\s+Atm/);
            if (m) { out.T = parseFloat(m[1]); out.P = parseFloat(m[2]); }
            for (let i = ti; i < Math.min(lines.length, ti + 200); i++) {
                const l = lines[i];
                let k;
                if ((k = l.match(/Molecular mass:\s+(\d+\.\d+)\s+amu/))) out.mass = parseFloat(k[1]);
                else if ((k = l.match(/Rotational symmetry number\s+(\d+)/))) out.symNumber = parseInt(k[1], 10);
                else if ((k = l.match(/Rotational temperatures? \(Kelvin\)\s+(.*)$/))) {
                    out.rotTemps = k[1].trim().split(/\s+/).map(num).filter(v => v !== null && v > 0);
                    if (/temperature \(/.test(l) || out.rotTemps.length === 1) out.linear = true;
                } else if (/Zero-point vibrational energy/.test(l)) break;
            }
        } else if (program === 'ORCA') {
            const ti = lastIndex(lines, l => /^\s*Temperature\s+\.\.\.\s+\d/.test(l));
            if (ti < 0) return out;
            for (let i = Math.max(0, ti - 5); i < Math.min(lines.length, ti + 300); i++) {
                const l = lines[i];
                let k;
                if ((k = l.match(/^\s*Temperature\s+\.\.\.\s+(\d+\.\d+)\s*K/))) out.T = parseFloat(k[1]);
                else if ((k = l.match(/^\s*Pressure\s+\.\.\.\s+(\d+\.\d+)\s*atm/i))) out.P = parseFloat(k[1]);
                else if ((k = l.match(/^\s*Total Mass\s+\.\.\.\s+(\d+\.\d+)/i))) out.mass = parseFloat(k[1]);
                else if ((k = l.match(/Symmetry Number:\s+(\d+)/i))) out.symNumber = parseInt(k[1], 10);
                else if ((k = l.match(/Rotational constants in cm-1:\s+(.*)$/))) {
                    const b = k[1].trim().split(/\s+/).map(num).filter(v => v !== null);
                    const pos = b.filter(v => v > 1e-8);
                    out.rotTemps = pos.map(v => v * HC_K);
                    out.linear = pos.length === 2 || pos.length === 1;
                    if (out.linear) out.rotTemps = [out.rotTemps[out.rotTemps.length - 1]];
                } else if (/QRRHO/i.test(l)) out.baseQs = 'grimme';
                else if (/Final Gibbs free energy/.test(l)) break;
            }
        }
        return out;
    }

    /** ORCA thermochemistry block -> the same fields Gaussian prints. */
    function orcaThermo(lines) {
        const start = lastIndex(lines, l => /THERMOCHEMISTRY AT/.test(l));
        if (start < 0) return null;
        const v = {};
        const grab = (key, re) => { for (let i = start; i < Math.min(lines.length, start + 400); i++) { const m = lines[i].match(re); if (m) { v[key] = parseFloat(m[1]); return; } } };
        grab('eel', /^\s*Electronic energy\s+\.\.\.\s+(-?\d+\.\d+)\s+Eh/);
        grab('zpe', /^\s*Zero point energy\s+\.\.\.\s+(-?\d+\.\d+)\s+Eh/);
        grab('U', /^\s*Total thermal energy\s+(-?\d+\.\d+)\s+Eh/);
        grab('H', /^\s*Total [Ee]nthalpy\s+\.\.\.\s+(-?\d+\.\d+)\s+Eh/);
        grab('G', /^\s*Final Gibbs free energy\s+\.\.\.\s+(-?\d+\.\d+)\s+Eh/);
        grab('GmE', /^\s*G-E\(el\)\s+\.\.\.\s+(-?\d+\.\d+)\s+Eh/);
        if (v.eel === undefined || v.G === undefined) return null;
        return {
            zpeCorr: v.zpe !== undefined ? v.zpe : null,
            thermalEnergyCorr: v.U !== undefined ? v.U - v.eel : null,
            thermalEnthalpyCorr: v.H !== undefined ? v.H - v.eel : null,
            thermalGibbsCorr: v.GmE !== undefined ? v.GmE : v.G - v.eel,
            sumElecZpe: v.zpe !== undefined ? v.eel + v.zpe : null,
            sumElecThermalE: v.U !== undefined ? v.U : null,
            sumElecThermalH: v.H !== undefined ? v.H : null,
            sumElecThermalG: v.G,
            thermoElecEnergy: v.eel
        };
    }

    // ------------------------------------------------------------------ orbitals

    function eigenValues(line) {
        const at = line.indexOf('--');
        if (at < 0) return [];
        const body = line.slice(at + 2);
        // Gaussian writes 5F10.5 after the label, so glued numbers ("-10.12345-10.12340") are split by width
        const out = [];
        const rest = body.replace(/^ /, '');
        for (let k = 0; k + 10 <= rest.length + 1 && k < rest.length; k += 10) {
            const v = num(rest.substr(k, 10));
            if (v !== null) out.push(v);
        }
        if (out.length) return out;
        return (body.match(/-?\d+\.\d+/g) || []).map(Number);
    }

    function gaussianOrbitals(lines) {
        let block = null, cur = null, prevWasEig = false;
        for (let i = 0; i < lines.length; i++) {
            const l = lines[i];
            const m = l.match(/^\s*(Alpha|Beta)\s+(occ|virt)\. eigenvalues --/);
            if (m) {
                if (!prevWasEig) { cur = { aOcc: [], aVirt: [], bOcc: [], bVirt: [] }; block = cur; }
                const key = (m[1] === 'Alpha' ? 'a' : 'b') + (m[2] === 'occ' ? 'Occ' : 'Virt');
                cur[key].push(...eigenValues(l));
                prevWasEig = true;
            } else prevWasEig = false;
        }
        if (!block || !block.aOcc.length) return null;
        const homoA = Math.max(...block.aOcc), lumoA = block.aVirt.length ? Math.min(...block.aVirt) : null;
        const homoB = block.bOcc.length ? Math.max(...block.bOcc) : null, lumoB = block.bVirt.length ? Math.min(...block.bVirt) : null;
        return orbitalSummary(homoA, lumoA, homoB, lumoB, block.aOcc.length, block.bOcc.length || null);
    }

    function orcaOrbitals(lines) {
        const start = lastIndex(lines, l => /^\s*ORBITAL ENERGIES\s*$/.test(l));
        if (start < 0) return null;
        const sets = { a: [], b: [] };
        let cur = 'a', started = false;
        for (let i = start + 1; i < Math.min(lines.length, start + 20000); i++) {
            const l = lines[i];
            if (/SPIN UP ORBITALS/.test(l)) { cur = 'a'; continue; }
            if (/SPIN DOWN ORBITALS/.test(l)) { cur = 'b'; continue; }
            const m = l.match(/^\s*(\d+)\s+(\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)/);
            if (m) { started = true; sets[cur].push({ occ: parseFloat(m[2]), e: parseFloat(m[3]) }); continue; }
            if (started && /^\s*\*|MULLIKEN|^\s*-{10,}\s*$/.test(l) && !/SPIN/.test(lines[i + 1] || '')) break;
        }
        const pick = arr => {
            const occ = arr.filter(o => o.occ > 0.01).map(o => o.e), virt = arr.filter(o => o.occ <= 0.01).map(o => o.e);
            return { homo: occ.length ? Math.max(...occ) : null, lumo: virt.length ? Math.min(...virt) : null, n: occ.length };
        };
        const a = pick(sets.a), b = sets.b.length ? pick(sets.b) : { homo: null, lumo: null, n: null };
        if (a.homo === null) return null;
        return orbitalSummary(a.homo, a.lumo, b.homo, b.lumo, a.n, b.n);
    }

    function orbitalSummary(homoA, lumoA, homoB, lumoB, nA, nB) {
        const homo = homoB !== null ? Math.max(homoA, homoB) : homoA;
        const lumos = [lumoA, lumoB].filter(v => v !== null);
        return { homo, lumo: lumos.length ? Math.min(...lumos) : null, homoAlpha: homoA, lumoAlpha: lumoA, homoBeta: homoB, lumoBeta: lumoB, nOccAlpha: nA, nOccBeta: nB };
    }

    // ------------------------------------------------------------------ charges

    function readRows(lines, start, re, stop, nAtoms, pick) {
        const out = [];
        for (let i = start + 1; i < Math.min(lines.length, start + 20 + 3 * Math.max(nAtoms, 1) + 50); i++) {
            const l = lines[i];
            if (stop.test(l)) break;
            const m = l.match(re);
            if (m) out.push(pick(m));
            if (nAtoms && out.length >= nAtoms) break;
        }
        return nAtoms && out.length !== nAtoms ? null : out;
    }

    function gaussianCharges(lines, nAtoms) {
        const out = {};
        const row = /^\s*(\d+)\s+([A-Z][a-z]?)\s+(-?\d+\.\d+)/;
        let i = lastIndex(lines, l => /^\s*Mulliken charges( and spin densities)?:\s*$/.test(l));
        if (i >= 0) { const c = readRows(lines, i, row, /Sum of Mulliken/, nAtoms, m => parseFloat(m[3])); if (c) out.mulliken = c; }
        i = lastIndex(lines, l => /^\s*APT charges:\s*$/.test(l));
        if (i >= 0) { const c = readRows(lines, i, row, /Sum of APT/, nAtoms, m => parseFloat(m[3])); if (c) out.apt = c; }
        i = lastIndex(lines, l => /Hirshfeld charges, spin densities, dipoles, and CM5 charges/.test(l));
        if (i >= 0) {
            const rows = readRows(lines, i, /^\s*(\d+)\s+([A-Z][a-z]?)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)/, /^\s*Tot\s/, nAtoms, m => [parseFloat(m[3]), parseFloat(m[8])]);
            if (rows) { out.hirshfeld = rows.map(r => r[0]); out.cm5 = rows.map(r => r[1]); }
        }
        i = lines.findIndex(l => /Summary of Natural Population Analysis:/.test(l));
        if (i >= 0) { const c = readRows(lines, i, /^\s*([A-Z][a-z]?)\s+(\d+)\s+(-?\d+\.\d+)\s+-?\d+\.\d+/, /^\s*={10,}/, nAtoms, m => parseFloat(m[3])); if (c) out.nbo = c; }
        return out;
    }

    function orcaCharges(lines, nAtoms) {
        const out = {};
        const row = /^\s*(\d+)\s+([A-Z][a-z]?)\s*:\s+(-?\d+\.\d+)/;
        let i = lastIndex(lines, l => /^\s*MULLIKEN ATOMIC CHARGES/.test(l));
        if (i >= 0) { const c = readRows(lines, i, row, /Sum of atomic charges/, nAtoms, m => parseFloat(m[3])); if (c) out.mulliken = c; }
        i = lastIndex(lines, l => /^\s*LOEWDIN ATOMIC CHARGES/.test(l));
        if (i >= 0) { const c = readRows(lines, i, row, /^\s*$/, nAtoms, m => parseFloat(m[3])); if (c) out.loewdin = c; }
        i = lastIndex(lines, l => /^\s*HIRSHFELD ANALYSIS\s*$/.test(l));
        if (i >= 0) {
            const h = lines.slice(i, i + 30).findIndex(l => /^\s*ATOM\s+CHARGE/.test(l));
            if (h >= 0) { const c = readRows(lines, i + h, /^\s*(\d+)\s+([A-Z][a-z]?)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)/, /^\s*TOTAL/, nAtoms, m => parseFloat(m[3])); if (c) out.hirshfeld = c; }
        }
        i = lines.findIndex(l => /Summary of Natural Population Analysis:/.test(l));
        if (i >= 0) { const c = readRows(lines, i, /^\s*([A-Z][a-z]?)\s+(\d+)\s+(-?\d+\.\d+)\s+-?\d+\.\d+/, /^\s*={10,}/, nAtoms, m => parseFloat(m[3])); if (c) out.nbo = c; }
        return out;
    }

    // ------------------------------------------------------------------ NMR

    function gaussianNMR(lines, nAtoms) {
        const i = lastIndex(lines, l => /Magnetic shielding tensor \(ppm\)/.test(l));
        if (i < 0) return [];
        const out = [];
        for (let k = i + 1; k < Math.min(lines.length, i + 10 + 6 * Math.max(nAtoms, 1)); k++) {
            const m = lines[k].match(/^\s*(\d+)\s+([A-Z][a-z]?)\s+Isotropic =\s+(-?\d+\.\d+)\s+Anisotropy =\s+(-?\d+\.\d+)/);
            if (m) out.push({ atom: parseInt(m[1], 10), symbol: m[2], iso: parseFloat(m[3]), aniso: parseFloat(m[4]) });
            if (nAtoms && out.length >= nAtoms) break;
        }
        return out;
    }

    function orcaNMR(lines) {
        const i = lastIndex(lines, l => /CHEMICAL SHIELDING SUMMARY \(ppm\)/.test(l));
        if (i < 0) return [];
        const out = [];
        for (let k = i + 1; k < Math.min(lines.length, i + 5000); k++) {
            const m = lines[k].match(/^\s*(\d+)\s+([A-Z][a-z]?)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s*$/);
            if (m) out.push({ atom: parseInt(m[1], 10) + 1, symbol: sym(m[2]), iso: parseFloat(m[3]), aniso: parseFloat(m[4]) });
            else if (out.length && /^\s*$/.test(lines[k])) break;
        }
        return out;
    }

    // ------------------------------------------------------------------ TD-DFT

    function gaussianExcitations(lines) {
        let cur = [];
        lines.forEach(l => {
            const m = l.match(/Excited State\s+(\d+):\s+(\S+)\s+(-?\d+\.\d+)\s+eV\s+(-?\d+\.\d+)\s+nm\s+f=\s*(-?\d+\.\d+)/);
            if (!m) return;
            const n = parseInt(m[1], 10);
            if (n === 1) cur = [];
            cur.push({ n, label: m[2], eV: parseFloat(m[3]), nm: parseFloat(m[4]), f: parseFloat(m[5]) });
        });
        return cur;
    }

    function orcaExcitations(lines) {
        const i = lastIndex(lines, l => /ABSORPTION SPECTRUM VIA TRANSITION ELECTRIC DIPOLE MOMENTS/.test(l));
        if (i < 0) return [];
        const out = [];
        let n = 0;
        for (let k = i + 1; k < Math.min(lines.length, i + 2000); k++) {
            const l = lines[k];
            let m = l.match(/^\s*\S+\s+->\s+(\S+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)/);
            if (m) { out.push({ n: ++n, label: m[1], eV: parseFloat(m[2]), nm: parseFloat(m[4]), f: parseFloat(m[5]) }); continue; }
            m = l.match(/^\s*(\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)/);
            if (m) { out.push({ n: parseInt(m[1], 10), label: 'S' + m[1], eV: parseFloat(m[2]) / 8065.544, nm: parseFloat(m[3]), f: parseFloat(m[4]) }); continue; }
            if (out.length && /^\s*$/.test(l)) break;
        }
        return out;
    }

    // ------------------------------------------------------------------ <S**2>

    function spinContamination(lines, program, multiplicity) {
        let value = null;
        if (program === 'Gaussian') {
            const i = lastIndex(lines, l => /<S\*\*2>=\s*\d+\.\d+\s+S=\s*\d/.test(l));
            if (i >= 0) value = parseFloat(lines[i].match(/<S\*\*2>=\s*(\d+\.\d+)/)[1]);
        } else if (program === 'ORCA') {
            const i = lastIndex(lines, l => /Expectation value of <S\*\*2>\s*:/.test(l));
            if (i >= 0) value = parseFloat(lines[i].match(/:\s*(\d+\.\d+)/)[1]);
        }
        if (value === null) return null;
        const S = multiplicity ? (multiplicity - 1) / 2 : null;
        return { value, ideal: S === null ? null : S * (S + 1) };
    }

    // ------------------------------------------------------------------ optimisation steps

    function gaussianOptSteps(lines) {
        const steps = [];
        let lastE = null;
        for (let i = 0; i < lines.length; i++) {
            const l = lines[i];
            if (l.includes('SCF Done:')) { const m = l.match(/=\s*(-?\d+\.\d+)/); if (m) lastE = parseFloat(m[1]); continue; }
            if (!/^\s*Maximum Force\s/.test(l)) continue;
            const conv = [];
            const names = ['Maximum Force', 'RMS Force', 'Maximum Displacement', 'RMS Displacement'];
            for (let k = 0; k < 4; k++) {
                const m = (lines[i + k] || '').match(/^\s*(Maximum|RMS)\s+(Force|Displacement)\s+(-?\d+\.\d+|\*+)\s+(\d+\.\d+)\s+(YES|NO)/);
                if (m) conv.push({ name: names[k], value: num(m[3]), threshold: parseFloat(m[4]), ok: m[5] === 'YES' });
            }
            steps.push({ energy: lastE, conv });
            i += 3;
        }
        return steps;
    }

    function orcaOptSteps(lines) {
        const steps = [];
        let lastE = null, cur = null, lastRow = -2;
        for (let i = 0; i < lines.length; i++) {
            const l = lines[i];
            const e = l.match(/FINAL SINGLE POINT ENERGY\s+(-?\d+\.\d+)/);
            if (e) { lastE = parseFloat(e[1]); continue; }
            const m = l.match(/^\s*(Energy change|RMS gradient|MAX gradient|RMS step|MAX step)\s+(-?\d+\.\d+)\s+(\d+\.\d+)\s+(YES|NO)/);
            if (!m) continue;
            if (i !== lastRow + 1) { cur = { energy: lastE, conv: [] }; steps.push(cur); }
            cur.conv.push({ name: m[1], value: parseFloat(m[2]), threshold: parseFloat(m[3]), ok: m[4] === 'YES' });
            lastRow = i;
        }
        return steps;
    }

    // ------------------------------------------------------------------ geometry snapshots (IRC / scan)

    function readGaussianOrientation(lines, idx) {
        const atoms = [];
        let i = idx + 1, dashes = 0;
        while (i < lines.length && dashes < 2) { if (/^\s*-{20,}/.test(lines[i])) dashes++; i++; }
        for (; i < lines.length; i++) {
            if (/^\s*-{20,}/.test(lines[i])) break;
            const t = lines[i].trim().split(/\s+/);
            if (t.length >= 6) {
                const z = parseInt(t[1], 10), x = num(t[3]), y = num(t[4]), w = num(t[5]);
                if (!isNaN(z) && x !== null && y !== null && w !== null) atoms.push({ atomicNum: z, symbol: (NS.ELEMENT_MAP && NS.ELEMENT_MAP[z]) || 'X', x, y, z: w });
            }
        }
        return atoms;
    }

    /** Pairs every "SCF Done" energy with the orientation printed before it. */
    function gaussianEnergyGeoms(lines) {
        const out = [];
        let geomAt = -1;
        for (let i = 0; i < lines.length; i++) {
            const l = lines[i];
            if (l.includes('Standard orientation:') || l.includes('Input orientation:')) geomAt = i;
            else if (l.includes('SCF Done:')) { const m = l.match(/=\s*(-?\d+\.\d+)/); if (m) out.push({ energy: parseFloat(m[1]), geomAt, line: i }); }
        }
        return out;
    }

    function gaussianIRC(lines) {
        const s = lastIndex(lines, l => /Summary of reaction path following/.test(l));
        if (s < 0) return null;
        const rows = [];
        for (let i = s + 1; i < Math.min(lines.length, s + 2000); i++) {
            const m = lines[i].match(/^\s*(\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s*$/);
            if (m) rows.push({ n: parseInt(m[1], 10), e: parseFloat(m[2]), x: parseFloat(m[3]) });
            else if (rows.length && /^\s*-{10,}/.test(lines[i])) break;
        }
        if (rows.length < 2) return null;
        const eg = gaussianEnergyGeoms(lines);
        const absolute = rows.some(r => Math.abs(r.e) > 5);
        // the TS energy Gaussian reports the path relative to; the first SCF of the file is only a fallback
        // (with Opt=TS + Link1 IRC the first SCF belongs to the TS search)
        const rel = lastIndex(lines, l => /Energies reported relative to the TS energy of/.test(l));
        const relM = rel >= 0 ? lines[rel].match(/TS energy of\s*(-?\d+\.\d+)/) : null;
        const eTS = relM ? parseFloat(relM[1]) : (eg.length ? eg[0].energy : null);
        const points = rows.map(r => {
            const abs = absolute ? r.e : (eTS !== null ? eTS + r.e : null);
            let atoms = null;
            if (abs !== null) {
                let best = null, bd = 3e-5;
                eg.forEach(p => { const d = Math.abs(p.energy - abs); if (d < bd) { bd = d; best = p; } });
                if (best && best.geomAt >= 0) atoms = readGaussianOrientation(lines, best.geomAt);
            }
            return { x: r.x, energy: abs, atoms };
        }).sort((a, b) => a.x - b.x);
        return { kind: 'irc', xLabel: 'Reaction coordinate (amu½·bohr)', points };
    }

    function orcaIRC(lines) {
        const s = lastIndex(lines, l => /IRC PATH SUMMARY/.test(l));
        if (s < 0) return null;
        const pts = [];
        let ts = -1;
        for (let i = s + 1; i < Math.min(lines.length, s + 3000); i++) {
            const m = lines[i].match(/^\s*(\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)/);
            if (m) { pts.push({ step: parseInt(m[1], 10), energy: parseFloat(m[2]) }); if (/TS/.test(lines[i])) ts = pts.length - 1; }
            else if (pts.length && /^\s*$/.test(lines[i])) break;
        }
        if (pts.length < 2) return null;
        const t = ts >= 0 ? pts[ts].step : pts[0].step;
        return { kind: 'irc', xLabel: 'IRC step (TS = 0)', points: pts.map(p => ({ x: p.step - t, energy: p.energy, atoms: null })) };
    }

    function orcaNEB(lines) {
        const s = lastIndex(lines, l => /^\s*PATH SUMMARY\s*$/.test(l));
        if (s < 0) return null;
        const pts = [];
        for (let i = s + 1; i < Math.min(lines.length, s + 500); i++) {
            const m = lines[i].match(/^\s*(\d+)\s+(\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)/);
            if (m) pts.push({ x: parseFloat(m[2]), energy: parseFloat(m[3]), atoms: null });
            else if (pts.length && /^\s*$/.test(lines[i])) break;
        }
        return pts.length >= 2 ? { kind: 'neb', xLabel: 'Path length (Å)', points: pts } : null;
    }

    function gaussianScan(lines, route) {
        const pts = [];
        let lastE = null, geomAt = -1;
        for (let i = 0; i < lines.length; i++) {
            const l = lines[i];
            if (l.includes('Standard orientation:') || l.includes('Input orientation:')) geomAt = i;
            else if (l.includes('SCF Done:')) { const m = l.match(/=\s*(-?\d+\.\d+)/); if (m) lastE = parseFloat(m[1]); }
            else if (/--\s*Stationary point found/.test(l)) {
                let x = null, label = null;
                for (let k = i + 1; k < Math.min(lines.length, i + 3000); k++) {
                    const m = lines[k].match(/^\s*!\s*(\S+)\s+(\S+)\s+(-?\d+\.\d+)\s+Scan\b/);
                    if (m) { x = parseFloat(m[3]); label = m[2]; break; }
                    if (/GradGradGrad/.test(lines[k]) && k > i + 5) break;
                }
                pts.push({ x, energy: lastE, atoms: geomAt >= 0 ? readGaussianOrientation(lines, geomAt) : null, label });
            }
        }
        const scanned = pts.some(p => p.x !== null);
        if (pts.length < 2 || !(scanned || /modredundant|scan/i.test(route || ''))) return null;
        const lab = (pts.find(p => p.label) || {}).label;
        return { kind: 'scan', xLabel: lab ? `Scanned coordinate ${lab}` : 'Scan point', points: pts.map((p, i) => ({ x: p.x === null ? i + 1 : p.x, energy: p.energy, atoms: p.atoms })) };
    }

    function orcaScan(lines) {
        const s = lastIndex(lines, l => /The Calculated Surface using the 'Actual Energy'/.test(l));
        if (s < 0) return null;
        const pts = [];
        for (let i = s + 1; i < Math.min(lines.length, s + 2000); i++) {
            const m = lines[i].match(/^\s*(-?\d+\.\d+)\s+(-?\d+\.\d+)\s*$/);
            if (m) pts.push({ x: parseFloat(m[1]), energy: parseFloat(m[2]), atoms: null });
            else if (pts.length) break;
        }
        return pts.length >= 2 ? { kind: 'scan', xLabel: 'Scanned coordinate', points: pts } : null;
    }

    // ------------------------------------------------------------------ ORCA .hess

    /** ORCA .hess file -> {atoms, freqs, ir, modes} (frequencies in cm-1, coordinates converted to Å). */
    function parseOrcaHess(text) {
        const L = text.split(/\r?\n/);
        const block = name => L.findIndex(l => l.trim().toLowerCase() === '$' + name);
        const out = { atoms: [], freqs: [], ir: [], modes: [] };
        let i = block('atoms');
        if (i >= 0) {
            const n = parseInt(L[i + 1], 10);
            for (let k = 0; k < n; k++) {
                const t = (L[i + 2 + k] || '').trim().split(/\s+/);
                const s = sym(t[0]);
                out.atoms.push({ symbol: s, atomicNum: (NS.SYMBOL_TO_NUM || {})[s] || 0, x: num(t[2]) * 0.529177210903, y: num(t[3]) * 0.529177210903, z: num(t[4]) * 0.529177210903 });
            }
        }
        const all = [];
        i = block('vibrational_frequencies');
        if (i >= 0) { const n = parseInt(L[i + 1], 10); for (let k = 0; k < n; k++) { const t = (L[i + 2 + k] || '').trim().split(/\s+/); all.push(num(t[1]) || 0); } }
        const irAll = [];
        i = block('ir_spectrum');
        if (i >= 0) { const n = parseInt(L[i + 1], 10); for (let k = 0; k < n; k++) { const t = (L[i + 2 + k] || '').trim().split(/\s+/); irAll.push(num(t[2]) || 0); } }
        i = block('normal_modes');
        const cols = [];
        if (i >= 0) {
            const dims = L[i + 1].trim().split(/\s+/).map(Number);
            let k = i + 2, header = null;
            while (k < L.length && !/^\s*\$/.test(L[k])) {
                const t = L[k].trim().split(/\s+/);
                if (t.length && t.every(v => /^\d+$/.test(v))) header = t.map(Number);
                else if (header && t.length === header.length + 1) {
                    const r = parseInt(t[0], 10);
                    header.forEach((c, j) => { (cols[c] = cols[c] || [])[r] = num(t[j + 1]); });
                }
                k++;
            }
            if (dims[0] && cols.length === 0) { /* empty */ }
        }
        all.forEach((f, k) => {
            if (Math.abs(f) < 1e-3) return;
            out.freqs.push(f);
            out.ir.push(irAll[k] || 0);
            const v = cols[k];
            out.modes.push(v ? out.atoms.map((_, a) => [v[3 * a] || 0, v[3 * a + 1] || 0, v[3 * a + 2] || 0]) : null);
        });
        return out;
    }

    // ------------------------------------------------------------------ entry point

    /**
     * Reads everything beyond energies and geometry.
     * @returns {object} fields merged onto the parsed log
     */
    function parseExtras(lines, program, nAtoms, route, multiplicity) {
        const x = {};
        if (program === 'Gaussian') {
            const fr = gaussianFrequencies(lines);
            x.freqs = fr.freqs; x.irIntensities = fr.ir;
            x.orbitals = gaussianOrbitals(lines);
            x.charges = gaussianCharges(lines, nAtoms);
            x.nmr = gaussianNMR(lines, nAtoms);
            x.excitations = gaussianExcitations(lines);
            x.optSteps = gaussianOptSteps(lines);
            x.path = gaussianIRC(lines) || gaussianScan(lines, route);
        } else if (program === 'ORCA') {
            const fr = orcaFrequencies(lines);
            x.freqs = fr.freqs; x.irIntensities = fr.ir; x._orcaModeIndex = fr.modeIndex;
            x.orbitals = orcaOrbitals(lines);
            x.charges = orcaCharges(lines, nAtoms);
            x.nmr = orcaNMR(lines);
            x.excitations = orcaExcitations(lines);
            x.optSteps = orcaOptSteps(lines);
            x.path = orcaIRC(lines) || orcaNEB(lines) || orcaScan(lines);
        }
        x.thermoInfo = thermoInfo(lines, program);
        x.spin = spinContamination(lines, program, multiplicity);
        return x;
    }

    NS.parseExtras = parseExtras;
    NS.orcaThermo = orcaThermo;
    NS.orcaNormalModes = orcaNormalModes;
    NS.parseOrcaHess = parseOrcaHess;
    NS.HC_K = HC_K;
})(typeof window !== 'undefined' ? window : globalThis);
