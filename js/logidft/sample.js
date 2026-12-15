/*
 * LogiDFT - demo data. Builds small synthetic Gaussian-style logs so the "Load demo" button
 * works offline and shows every feature (minima, transition states with an animatable mode,
 * relative energies and an energy profile).
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});

    const f6 = v => v.toFixed(6);

    const BASE_COORDS = [
        [6, -1.647929, -1.162909, -0.111088],
        [6, -2.113841, 0.290889, -0.226723],
        [6, -1.132052, 1.243658, 0.476536],
        [6, 0.302572, 1.048921, 0.000418],
        [6, 0.837525, -0.413761, -0.012972]
    ];

    // Displacement vectors of the imaginary mode (atoms 4 and 5 move towards each other)
    const TS_MODE = [
        [0.02, 0.01, 0.00], [0.03, -0.02, 0.01], [-0.05, 0.04, 0.02], [-0.45, -0.30, 0.05], [0.52, 0.35, -0.06]
    ];
    const OTHER_MODE = [
        [0.10, 0.00, 0.05], [0.00, 0.12, 0.00], [-0.08, 0.00, 0.10], [0.00, -0.14, 0.00], [0.07, 0.02, -0.09]
    ];

    function vecRow(idx, a, b, c) {
        const cell = v => v.toFixed(2).padStart(7);
        return `${String(idx).padStart(6)}${String(6).padStart(4)}   ${cell(a[0])}${cell(a[1])}${cell(a[2])}     ` +
            `${cell(b[0])}${cell(b[1])}${cell(b[2])}     ${cell(c[0])}${cell(c[1])}${cell(c[2])}`;
    }

    function makeLog(spec) {
        const sumZpe = spec.scf + spec.zpe;
        const sumE = spec.scf + spec.tE;
        const sumH = spec.scf + spec.tH;
        const sumG = spec.scf + spec.tG;
        const first = spec.imag ? -spec.imag : 120.45;
        const modeA = spec.imag ? TS_MODE : OTHER_MODE;

        const base = spec.coords || BASE_COORDS.slice(0, spec.n || 5);
        const coords = base.map((c, i) => {
            const dx = (spec.shift || 0) * (i % 2 ? 1 : -1);
            return `${String(i + 1).padStart(7)}${String(c[0]).padStart(11)}${'0'.padStart(11)}` +
                `${(c[1] + dx).toFixed(6).padStart(16)}${(c[2] - dx / 2).toFixed(6).padStart(12)}${(c[3] + dx / 3).toFixed(6).padStart(12)}`;
        }).join('\n');

        const modeRows = modeA.slice(0, base.length).map((v, i) => vecRow(i + 1, v, OTHER_MODE[(i + 1) % 5], OTHER_MODE[(i + 2) % 5])).join('\n');

        const n = base.length;
        const optSteps = [0.0123, 0.0031, 0.00021].map((fmax, k) => ` SCF Done:  E(RB3LYP) =  ${(spec.scf + [0.0042, 0.0007, 0.0000][k]).toFixed(9)}     A.U. after   11 cycles
         Item               Value     Threshold  Converged?
 Maximum Force            ${fmax.toFixed(6)}     0.000450     ${fmax < 0.00045 ? 'YES' : 'NO '}
 RMS     Force            ${(fmax / 3).toFixed(6)}     0.000300     ${fmax / 3 < 0.0003 ? 'YES' : 'NO '}
 Maximum Displacement     ${(fmax * 4).toFixed(6)}     0.001800     ${fmax * 4 < 0.0018 ? 'YES' : 'NO '}
 RMS     Displacement     ${(fmax * 1.3).toFixed(6)}     0.001200     ${fmax * 1.3 < 0.0012 ? 'YES' : 'NO '}`).join('\n');
        const charges = base.map((c, i) => `${String(i + 1).padStart(6)}  C   ${(((i % 2) ? 0.08 : -0.11) + (spec.shift || 0) * 0.1 * (i - 2)).toFixed(6).padStart(10)}`).join('\n');
        const homo = -0.2312 + (spec.shift || 0) * 0.05, lumo = -0.0245 - (spec.shift || 0) * 0.04;
        void n;
        return ` Entering Gaussian System, Link 0=g16
 %chk=${spec.name}.chk
 ----------------------------------------------------------------------
 # B3LYP/6-31G(d) ${spec.imag ? 'Opt=(TS,NoEigenTest,CalcFreq) Freq' : 'Opt Freq'}
 ----------------------------------------------------------------------
 Charge =  0 Multiplicity = 1

${optSteps}
 Optimization completed.
    -- Stationary point found.

 SCF Done:  E(RB3LYP) =  ${spec.scf.toFixed(9)}     A.U. after   11 cycles

 Alpha  occ. eigenvalues --  -10.18745 -10.18712  -0.79811  -0.61234${homo.toFixed(5).padStart(10)}
 Alpha virt. eigenvalues --${lumo.toFixed(5).padStart(10)}   0.04512   0.11873   0.15632   0.19821
 Mulliken charges:
               1
${charges}
 Sum of Mulliken charges =   0.00000

 Harmonic frequencies (cm**-1), IR intensities (KM/Mole), Raman scattering
 activities (A**4/AMU), depolarization ratios for plane and unpolarized
 incident light, reduced masses (AMU), force constants (mDyne/A),
 and normal coordinates:
                      1                      2                      3
                      A                      A                      A
 Frequencies --   ${first.toFixed(4).padStart(9)}   ${(spec.low || 185.3).toFixed(4).padStart(20)}               290.1000
 Red. masses --      5.1000                 3.2000                 2.9000
 Frc consts  --      0.7000                 0.0700                 0.1400
 IR Inten    --     50.0000                 5.0000                 1.0000
  Atom  AN      X      Y      Z        X      Y      Z        X      Y      Z
${modeRows}

 -------------------
 - Thermochemistry -
 -------------------
 Temperature   298.150 Kelvin.  Pressure   1.00000 Atm.
 Molecular mass:    ${(12 * base.length).toFixed(5)} amu.
 Rotational symmetry number  1.
 Rotational temperatures (Kelvin)      0.25000     0.08000     0.07000
 Zero-point vibrational energy     ${(spec.zpe * 2625499.64).toFixed(1)} (Joules/Mol)
 Zero-point correction=                 ${f6(spec.zpe)} (Hartree/Particle)
 Thermal correction to Energy=          ${f6(spec.tE)}
 Thermal correction to Enthalpy=        ${f6(spec.tH)}
 Thermal correction to Gibbs Free Energy= ${f6(spec.tG)}
 Sum of electronic and zero-point Energies=   ${f6(sumZpe)}
 Sum of electronic and thermal Energies=      ${f6(sumE)}
 Sum of electronic and thermal Enthalpies=    ${f6(sumH)}
 Sum of electronic and thermal Free Energies=  ${f6(sumG)}

 Standard orientation:
 ---------------------------------------------------------------------
 Center     Atomic      Atomic             Coordinates (Angstroms)
 Number     Number       Type             X           Y           Z
 ---------------------------------------------------------------------
${coords}
 ---------------------------------------------------------------------
 Normal termination of Gaussian 16 at Mon Jan  1 00:00:00 2026.
`;
    }

    /** Single-point log (higher level of theory): energy + geometry, no thermochemistry. */
    function makeSpLog(spec) {
        const base = spec.coords || BASE_COORDS.slice(0, spec.n || 5);
        const coords = base.map((c, i) => {
            const dx = (spec.shift || 0) * (i % 2 ? 1 : -1);
            return `${String(i + 1).padStart(7)}${String(c[0]).padStart(11)}${'0'.padStart(11)}` +
                `${(c[1] + dx).toFixed(6).padStart(16)}${(c[2] - dx / 2).toFixed(6).padStart(12)}${(c[3] + dx / 3).toFixed(6).padStart(12)}`;
        }).join('\n');
        return ` Entering Gaussian System, Link 0=g16
 ----------------------------------------------------------------------
 # M06/def2TZVP geom=check guess=read
 ----------------------------------------------------------------------
 Charge =  0 Multiplicity = 1

 Standard orientation:
 ---------------------------------------------------------------------
 Center     Atomic      Atomic             Coordinates (Angstroms)
 Number     Number       Type             X           Y           Z
 ---------------------------------------------------------------------
${coords}
 ---------------------------------------------------------------------

 SCF Done:  E(RM06) =  ${spec.sp.toFixed(9)}     A.U. after   10 cycles
 Normal termination of Gaussian 16 at Mon Jan  1 00:00:00 2026.
`;
    }

    // `scf`/thermal values belong to the frequency job; `sp` is the single-point HF/SCF energy.
    const SPECS = [
        { name: 'Int-I',   scf: -387.598184, sp: -387.801250, zpe: 0.190989, tE: 0.200771, tH: 0.201715, tG: 0.156195, shift: 0 },
        { name: 'TS-1',    scf: -387.562100, sp: -387.769420, zpe: 0.188500, tE: 0.199100, tH: 0.200044, tG: 0.152100, imag: 482.15, shift: 0.06 },
        { name: 'Int-II',  scf: -387.589000, sp: -387.793800, zpe: 0.190200, tE: 0.200300, tH: 0.201244, tG: 0.155000, shift: 0.12, low: 28.4 },
        { name: 'Int-II_conf2', scf: -387.588100, sp: -387.792900, zpe: 0.190150, tE: 0.200250, tH: 0.201194, tG: 0.154600, shift: 0.125, low: 41.7 },
        { name: 'TS-2',    scf: -387.571500, sp: -387.779100, zpe: 0.188900, tE: 0.199400, tH: 0.200344, tG: 0.153400, imag: 395.80, shift: 0.18 },
        // Product lost two carbons (C3 instead of C5): the profile adds "Reagent B" (C2) to balance atoms and electrons.
        { name: 'Product', scf: -311.650000, sp: -311.784000, zpe: 0.110000, tE: 0.118000, tH: 0.118944, tG: 0.080500, shift: 0.24, n: 3 },
        { name: 'Reagent-B', scf: -75.920000, sp: -75.990000, zpe: 0.045000, tE: 0.048000, tH: 0.048944, tG: 0.020500, shift: 0,
          coords: [[6, 0.0, 0.0, 0.0], [6, 1.34, 0.0, 0.0]] }
    ];

    /** IRC through TS-1: summary table plus one converged geometry per point. */
    function makeIrcLog() {
        const spec = SPECS[1], base = BASE_COORDS;
        const pts = [];
        for (let k = -6; k <= 6; k++) pts.push({ x: k * 0.3, e: -0.0185 * (1 - Math.exp(-((k * 0.3) ** 2) / 0.9)) + (k > 0 ? -0.004 * k / 6 : 0) });
        const geom = sh => base.map((c, i) => `${String(i + 1).padStart(7)}${String(c[0]).padStart(11)}${'0'.padStart(11)}${(c[1] + sh * (i % 2 ? 1 : -1)).toFixed(6).padStart(16)}${(c[2] - sh / 2).toFixed(6).padStart(12)}${(c[3] + sh / 3).toFixed(6).padStart(12)}`).join('\n');
        const block = (sh, e) => ` Input orientation:
 ---------------------------------------------------------------------
 Center     Atomic      Atomic             Coordinates (Angstroms)
 Number     Number       Type             X           Y           Z
 ---------------------------------------------------------------------
${geom(sh)}
 ---------------------------------------------------------------------
 SCF Done:  E(RB3LYP) =  ${e.toFixed(9)}     A.U. after    9 cycles`;
        const order = [6].concat([7, 8, 9, 10, 11, 12], [5, 4, 3, 2, 1, 0]);
        const body = order.map(k => block(0.06 + pts[k].x * 0.05, spec.scf + pts[k].e)).join('\n');
        const summary = pts.map((p, k) => `${String(k + 1).padStart(4)}${p.e.toFixed(5).padStart(24)}${p.x.toFixed(5).padStart(11)}`).join('\n');
        return ` Entering Gaussian System, Link 0=g16
 ----------------------------------------------------------------------
 # B3LYP/6-31G(d) IRC=(CalcFC,MaxPoints=6,StepSize=30)
 ----------------------------------------------------------------------
 Charge =  0 Multiplicity = 1
${body}
 Energies reported relative to the TS energy of    ${spec.scf.toFixed(6)}
 Summary of reaction path following
 --------------------------------------------------------------------------
                         Energy    RxCoord
${summary}
 --------------------------------------------------------------------------
 Normal termination of Gaussian 16 at Mon Jan  1 00:00:00 2026.
`;
    }

    /** GIAO NMR of the product (C shieldings) at the frequency geometry. */
    function makeNmrLog() {
        const spec = SPECS[5], base = BASE_COORDS.slice(0, 3);
        const coords = base.map((c, i) => {
            const dx = spec.shift * (i % 2 ? 1 : -1);
            return `${String(i + 1).padStart(7)}${String(c[0]).padStart(11)}${'0'.padStart(11)}${(c[1] + dx).toFixed(6).padStart(16)}${(c[2] - dx / 2).toFixed(6).padStart(12)}${(c[3] + dx / 3).toFixed(6).padStart(12)}`;
        }).join('\n');
        const iso = [52.31, 61.85, 160.42];
        return ` Entering Gaussian System, Link 0=g16
 ----------------------------------------------------------------------
 # mPW1PW91/6-311+G(2d,p) NMR=GIAO
 ----------------------------------------------------------------------
 Charge =  0 Multiplicity = 1

 Standard orientation:
 ---------------------------------------------------------------------
 Center     Atomic      Atomic             Coordinates (Angstroms)
 Number     Number       Type             X           Y           Z
 ---------------------------------------------------------------------
${coords}
 ---------------------------------------------------------------------
 SCF Done:  E(RmPW1PW91) =  -311.912345678     A.U. after   12 cycles
 SCF GIAO Magnetic shielding tensor (ppm):
${iso.map((v, i) => `      ${i + 1}  C    Isotropic =   ${v.toFixed(4).padStart(9)}   Anisotropy =   ${(80 + 10 * i).toFixed(4).padStart(9)}`).join('\n')}
 Normal termination of Gaussian 16 at Mon Jan  1 00:00:00 2026.
`;
    }

    NS.buildSampleLogs = function () {
        const out = [];
        SPECS.forEach(spec => {
            out.push({ fileName: spec.name + '.log', text: makeLog(spec) });
            out.push({ fileName: spec.name + '_sp.log', text: makeSpLog(spec) });
        });
        out.push({ fileName: 'TS-1_irc.log', text: makeIrcLog() });
        out.push({ fileName: 'Product_nmr.log', text: makeNmrLog() });
        return out;
    };
})(typeof window !== 'undefined' ? window : globalThis);
