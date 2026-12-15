/*
 * LogiDFT Builder - Gaussian and ORCA input-file writers (single points, optimisations, frequencies,
 * transition-state searches, constrained optimisations and relaxed scans).
 *
 * The syntax follows the Gaussian 16 and ORCA 5/6 manuals.  The files have been checked for structure,
 * but they have not been run through either program from here: always read the route / keyword lines once.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const C = NS.chem || (typeof require !== 'undefined' ? require('./chem.js') : null);

    // Functionals: [key, label, Gaussian keyword (null = not in Gaussian), ORCA keyword (null = not in ORCA), group, flags]
    // Flags: B = already contains dispersion, U = needs integral=ultrafine, C = composite method (no basis set)
    const FN_LIST = [
        ['b3lyp', 'B3LYP', 'b3lyp', 'B3LYP', 'Hybrid'], ['b3pw91', 'B3PW91', 'b3pw91', 'B3PW', 'Hybrid'],
        ['b3p86', 'B3P86', 'b3p86', null, 'Hybrid'], ['o3lyp', 'O3LYP', 'o3lyp', 'O3LYP', 'Hybrid'],
        ['b1lyp', 'B1LYP', 'b1lyp', 'B1LYP', 'Hybrid'], ['b1b95', 'B1B95', 'b1b95', null, 'Hybrid'],
        ['mpw1pw91', 'mPW1PW91', 'mpw1pw91', 'mPW1PW', 'Hybrid'], ['mpw1lyp', 'mPW1LYP', 'mpw1lyp', null, 'Hybrid'],
        ['mpw1pbe', 'mPW1PBE', 'mpw1pbe', null, 'Hybrid'], ['mpw3pbe', 'mPW3PBE', 'mpw3pbe', null, 'Hybrid'],
        ['b98', 'B98', 'b98', null, 'Hybrid'], ['b971', 'B97-1', 'b971', null, 'Hybrid'], ['b972', 'B97-2', 'b972', null, 'Hybrid'],
        ['pbe0', 'PBE0 (PBE1PBE)', 'pbe1pbe', 'PBE0', 'Hybrid'], ['pbeh1pbe', 'PBEh1PBE', 'pbeh1pbe', null, 'Hybrid'],
        ['hse06', 'HSE06 (HSEH1PBE)', 'hseh1pbe', 'HSE06', 'Hybrid'], ['ohse2pbe', 'OHSE2PBE', 'ohse2pbe', null, 'Hybrid'], ['ohse1pbe', 'OHSE1PBE', 'ohse1pbe', null, 'Hybrid'],
        ['x3lyp', 'X3LYP', 'x3lyp', 'X3LYP', 'Hybrid'], ['hissbpbe', 'HISSbPBE', 'hissbpbe', null, 'Hybrid'],
        ['bhandh', 'BHandH', 'bhandh', null, 'Hybrid'], ['bhandhlyp', 'BHandHLYP', 'bhandhlyp', 'BHandHLYP', 'Hybrid'],
        ['tpssh', 'TPSSh', 'tpssh', 'TPSSh', 'Hybrid meta-GGA'], ['thcthhyb', 'tHCTHhyb', 'thcthhyb', null, 'Hybrid meta-GGA'], ['bmk', 'BMK', 'bmk', null, 'Hybrid meta-GGA'],
        ['pw6b95', 'PW6B95', 'pw6b95', 'PW6B95', 'Hybrid meta-GGA'], ['pw6b95d3', 'PW6B95D3', 'pw6b95d3', null, 'Hybrid meta-GGA', 'B'],
        ['m05', 'M05', 'm05', null, 'Minnesota', 'U'], ['m052x', 'M05-2X', 'm052x', null, 'Minnesota', 'U'], ['m06', 'M06', 'm06', 'M06', 'Minnesota', 'U'],
        ['m062x', 'M06-2X', 'm062x', 'M062X', 'Minnesota', 'U'], ['m06hf', 'M06-HF', 'm06hf', 'M06HF', 'Minnesota', 'U'], ['m06l', 'M06-L', 'm06l', 'M06L', 'Minnesota', 'U'],
        ['m08hx', 'M08-HX', 'm08hx', null, 'Minnesota', 'U'], ['m11', 'M11', 'm11', null, 'Minnesota', 'U'], ['m11l', 'M11-L', 'm11l', null, 'Minnesota', 'U'],
        ['mn12l', 'MN12-L', 'mn12l', null, 'Minnesota', 'U'], ['mn12sx', 'MN12-SX', 'mn12sx', null, 'Minnesota', 'U'], ['mn15', 'MN15', 'mn15', 'MN15', 'Minnesota', 'U'],
        ['mn15l', 'MN15-L', 'mn15l', null, 'Minnesota', 'U'], ['n12', 'N12', 'n12', null, 'Minnesota', 'U'], ['n12sx', 'N12-SX', 'n12sx', null, 'Minnesota', 'U'],
        ['sogga11', 'SOGGA11', 'sogga11', null, 'Minnesota', 'U'], ['sogga11x', 'SOGGA11-X', 'sogga11x', null, 'Minnesota', 'U'],
        ['wb97xd', 'ωB97X-D', 'wb97xd', 'wB97X-D3', 'Range-separated', 'B'], ['wb97x', 'ωB97X', 'wb97x', 'wB97X', 'Range-separated'], ['wb97', 'ωB97', 'wb97', 'wB97', 'Range-separated'],
        ['camb3lyp', 'CAM-B3LYP', 'cam-b3lyp', 'CAM-B3LYP', 'Range-separated'], ['lcwpbe', 'LC-ωPBE', 'lc-wpbe', null, 'Range-separated'],
        ['lcwhpbe', 'LC-ωHPBE', 'lc-whpbe', null, 'Range-separated'], ['lcblyp', 'LC-BLYP', 'lc-blyp', 'LC-BLYP', 'Range-separated'], ['apfd', 'APFD', 'apfd', null, 'Range-separated', 'B'],
        ['b2plyp', 'B2PLYP (double hybrid)', 'b2plyp', 'B2PLYP', 'Double hybrid'], ['b2plypd3', 'B2PLYPD3', 'b2plypd3', null, 'Double hybrid', 'B'],
        ['mpw2plyp', 'mPW2PLYP', 'mpw2plyp', 'mPW2PLYP', 'Double hybrid'], ['mpw2plypd', 'mPW2PLYPD', 'mpw2plypd', null, 'Double hybrid', 'B'],
        ['blyp', 'BLYP', 'blyp', 'BLYP', 'Pure GGA'], ['bp86', 'BP86', 'bp86', 'BP86', 'Pure GGA'], ['bpbe', 'BPBE', 'bpbe', null, 'Pure GGA'],
        ['pbepbe', 'PBE (PBEPBE)', 'pbepbe', 'PBE', 'Pure GGA'], ['bpw91', 'BPW91', 'bpw91', 'BPW91', 'Pure GGA'], ['ohcth', 'HCTH/407', 'hcth407', 'HCTH407', 'Pure GGA'],
        ['hcth', 'HCTH', 'hcth', null, 'Pure GGA'], ['hcth93', 'HCTH93', 'hcth93', null, 'Pure GGA'], ['hcth147', 'HCTH147', 'hcth147', null, 'Pure GGA'],
        ['b97d', 'B97D', 'b97d', null, 'Pure GGA', 'B'], ['b97d3', 'B97D3', 'b97d3', 'B97-D3', 'Pure GGA', 'B'], ['g96lyp', 'G96LYP', 'g96lyp', null, 'Pure GGA'],
        ['mpwlyp', 'mPWLYP', 'mpwlyp', null, 'Pure GGA'], ['mpwpw91', 'mPWPW91', 'mpwpw91', null, 'Pure GGA'], ['vsxc', 'VSXC', 'vsxc', null, 'Pure meta-GGA'],
        ['tpsstpss', 'TPSS', 'tpsstpss', 'TPSS', 'Pure meta-GGA'], ['revtpss', 'revTPSS', 'revtpssrevtpss', 'revTPSS', 'Pure meta-GGA'], ['thcth', 'tHCTH', 'thcth', null, 'Pure meta-GGA'],
        ['bb95', 'BB95', 'bb95', null, 'Pure meta-GGA'], ['pkzb', 'PKZB', 'pkzb', null, 'Pure meta-GGA'],
        ['svwn', 'SVWN (LSDA)', 'svwn', null, 'LDA'], ['svwn5', 'SVWN5', 'svwn5', null, 'LDA'],
        ['mp2', 'MP2', 'mp2', 'MP2', 'Wavefunction'], ['hf', 'HF', 'hf', 'HF', 'Wavefunction'],
        ['r2scan3c', 'r2SCAN-3c (ORCA only)', null, 'r2SCAN-3c', 'Composite', 'BC']
    ];
    const FUNCTIONALS = {};
    FN_LIST.forEach(([k, label, g, o, group, fl]) => {
        fl = fl || '';
        const e = { label, g, o, group, disp: fl.includes('B') ? 'builtin' : (g === 'mp2' || g === 'hf' ? 'none' : 'bj') };
        if (fl.includes('U')) e.ultrafine = true;
        if (fl.includes('C')) e.composite = true;
        if (!g) e.orcaOnly = true;
        if (!o) e.gaussOnly = true;
        FUNCTIONALS[k] = e;
    });
    // Basis sets: [key, label, Gaussian name (null = not in Gaussian), ORCA name (null = not in ORCA), group, flags]; flag P = Pople (H-Kr only)
    const BS_LIST = [
        ['sto3g', 'STO-3G', 'STO-3G', 'STO-3G', 'Pople', 'P'], ['321g', '3-21G', '3-21G', '3-21G', 'Pople', 'P'],
        ['631g', '6-31G', '6-31G', '6-31G', 'Pople', 'P'], ['631gd', '6-31G(d)', '6-31G(d)', '6-31G*', 'Pople', 'P'],
        ['631gdp', '6-31G(d,p)', '6-31G(d,p)', '6-31G**', 'Pople', 'P'], ['631pgd', '6-31+G(d)', '6-31+G(d)', '6-31+G*', 'Pople', 'P'],
        ['631pgdp', '6-31+G(d,p)', '6-31+G(d,p)', '6-31+G**', 'Pople', 'P'], ['631ppgdp', '6-31++G(d,p)', '6-31++G(d,p)', '6-31++G**', 'Pople', 'P'],
        ['6311gdp', '6-311G(d,p)', '6-311G(d,p)', '6-311G**', 'Pople', 'P'], ['6311pgdp', '6-311+G(d,p)', '6-311+G(d,p)', '6-311+G**', 'Pople', 'P'],
        ['6311ppgdp', '6-311++G(d,p)', '6-311++G(d,p)', '6-311++G**', 'Pople', 'P'], ['6311ppg2d2p', '6-311++G(2d,2p)', '6-311++G(2d,2p)', '6-311++G(2d,2p)', 'Pople', 'P'],
        ['6311ppg2df2pd', '6-311++G(2df,2pd)', '6-311++G(2df,2pd)', '6-311++G(2df,2pd)', 'Pople', 'P'], ['6311ppg3df3pd', '6-311++G(3df,3pd)', '6-311++G(3df,3pd)', '6-311++G(3df,3pd)', 'Pople', 'P'],
        ['def2sv', 'def2-SV(P)', 'def2SV', 'def2-SV(P)', 'Karlsruhe def2'], ['def2svp', 'def2-SVP', 'def2SVP', 'def2-SVP', 'Karlsruhe def2'],
        ['def2svpd', 'def2-SVPD (ORCA only)', null, 'def2-SVPD', 'Karlsruhe def2'], ['def2tzvp', 'def2-TZVP', 'def2TZVP', 'def2-TZVP', 'Karlsruhe def2'],
        ['def2tzvpp', 'def2-TZVPP', 'def2TZVPP', 'def2-TZVPP', 'Karlsruhe def2'], ['def2tzvpd', 'def2-TZVPD (ORCA only)', null, 'def2-TZVPD', 'Karlsruhe def2'],
        ['def2tzvppd', 'def2-TZVPPD (ORCA only)', null, 'def2-TZVPPD', 'Karlsruhe def2'], ['def2qzvp', 'def2-QZVP', 'def2QZVP', 'def2-QZVP', 'Karlsruhe def2'],
        ['def2qzvpp', 'def2-QZVPP', 'def2QZVPP', 'def2-QZVPP', 'Karlsruhe def2'], ['def2qzvpd', 'def2-QZVPD (ORCA only)', null, 'def2-QZVPD', 'Karlsruhe def2'],
        ['def2qzvppd', 'def2-QZVPPD (ORCA only)', null, 'def2-QZVPPD', 'Karlsruhe def2'],
        ['madef2svp', 'ma-def2-SVP (ORCA only)', null, 'ma-def2-SVP', 'Karlsruhe def2'], ['madef2tzvp', 'ma-def2-TZVP (ORCA only)', null, 'ma-def2-TZVP', 'Karlsruhe def2'],
        ['ccpvdz', 'cc-pVDZ', 'cc-pVDZ', 'cc-pVDZ', 'Dunning'], ['ccpvtz', 'cc-pVTZ', 'cc-pVTZ', 'cc-pVTZ', 'Dunning'], ['ccpvqz', 'cc-pVQZ', 'cc-pVQZ', 'cc-pVQZ', 'Dunning'],
        ['ccpv5z', 'cc-pV5Z', 'cc-pV5Z', 'cc-pV5Z', 'Dunning'], ['augccpvdz', 'aug-cc-pVDZ', 'aug-cc-pVDZ', 'aug-cc-pVDZ', 'Dunning'],
        ['augccpvtz', 'aug-cc-pVTZ', 'aug-cc-pVTZ', 'aug-cc-pVTZ', 'Dunning'], ['augccpvqz', 'aug-cc-pVQZ', 'aug-cc-pVQZ', 'aug-cc-pVQZ', 'Dunning'],
        ['augccpv5z', 'aug-cc-pV5Z', 'aug-cc-pV5Z', 'aug-cc-pV5Z', 'Dunning'], ['ccpcvdz', 'cc-pCVDZ', 'cc-pCVDZ', 'cc-pCVDZ', 'Dunning'],
        ['ccpcvtz', 'cc-pCVTZ', 'cc-pCVTZ', 'cc-pCVTZ', 'Dunning'], ['ccpcvqz', 'cc-pCVQZ', 'cc-pCVQZ', 'cc-pCVQZ', 'Dunning'],
        ['ccpwcvtz', 'cc-pwCVTZ', 'cc-pwCVTZ', 'cc-pwCVTZ', 'Dunning'],
        ['lanl2dz', 'LANL2DZ', 'LANL2DZ', 'LANL2DZ', 'Effective core potential'], ['lanl2tz', 'LANL2TZ', 'LANL2TZ', null, 'Effective core potential'],
        ['sdd', 'SDD (Stuttgart-Dresden)', 'SDD', null, 'Effective core potential'],
        ['dgdzvp', 'DGDZVP', 'DGDZVP', null, 'Other'], ['dgdzvp2', 'DGDZVP2', 'DGDZVP2', null, 'Other'], ['dgtzvp', 'DGTZVP', 'DGTZVP', null, 'Other'],
        ['svp', 'SVP (Ahlrichs)', 'SVP', null, 'Other'], ['tzvp', 'TZVP (Ahlrichs)', 'TZVP', null, 'Other'],
        ['pc1', 'pc-1 (Jensen)', null, 'pc-1', 'Other'], ['pc2', 'pc-2 (Jensen)', null, 'pc-2', 'Other'],
        ['pcseg1', 'pcseg-1 (Jensen)', null, 'pcseg-1', 'Other'], ['pcseg2', 'pcseg-2 (Jensen)', null, 'pcseg-2', 'Other'],
        ['x2csvpall', 'x2c-SVPall (ORCA, relativistic)', null, 'x2c-SVPall', 'Other'], ['x2ctzvpall', 'x2c-TZVPall (ORCA, relativistic)', null, 'x2c-TZVPall', 'Other']
    ];
    const BASES = {};
    BS_LIST.forEach(([k, label, g, o, group, fl]) => {
        const e = { label, g, o, group };
        if ((fl || '').includes('P')) e.pople = true;
        if (!g) e.orcaOnly = true;
        if (!o) e.gaussOnly = true;
        BASES[k] = e;
    });
    const JOBS = {
        sp:      'Single point',
        opt:     'Optimisation',
        optfreq: 'Optimisation + frequencies',
        freq:    'Frequencies only',
        tsopt:   'Transition-state optimisation + frequencies',
        freeze:  'Constrained optimisation (hold the selected coordinate)',
        scan:    'Relaxed scan of the selected coordinate',
        irc:     'IRC from a transition state (both directions)',
        nmr:     'NMR shieldings (GIAO)',
        td:      'TD-DFT excited states (UV-Vis)'
    };
    // Basis set + ECP for transition metals and elements beyond Kr: [label, Gaussian name, ORCA basis, ORCA ECP, lowest Z with an ECP]
    const ECPS = {
        none:     ['Same as the main basis', null, null, null, 0],
        lanl2dz:  ['LANL2DZ (Hay-Wadt ECP)', 'LANL2DZ', 'LANL2DZ', 'HayWadt', 11],
        sdd:      ['SDD (Stuttgart-Dresden ECP)', 'SDD', null, null, 19],
        def2svp:  ['def2-SVP (+ def2 ECP beyond Kr)', 'Def2SVP', 'def2-SVP', 'def2-ECP', 37],
        def2tzvp: ['def2-TZVP (+ def2 ECP beyond Kr)', 'Def2TZVP', 'def2-TZVP', 'def2-ECP', 37]
    };
    /** Transition metals and anything heavier than Kr: the atoms a mixed basis / ECP is meant for. */
    const isHeavy = z => (z >= 21 && z <= 30) || z > 36;
    // [label, Gaussian SMD/PCM name, ORCA CPCM name, ORCA SMD name]
    const SOLVENTS = {
        none:  ['Gas phase', null, null, null],
        water: ['Water', 'water', 'Water', 'water'],
        dmso:  ['DMSO', 'dimethylsulfoxide', 'DMSO', 'dimethylsulfoxide'],
        mecn:  ['Acetonitrile', 'acetonitrile', 'Acetonitrile', 'acetonitrile'],
        meoh:  ['Methanol', 'methanol', 'Methanol', 'methanol'],
        dcm:   ['Dichloromethane', 'dichloromethane', 'CH2Cl2', 'dichloromethane'],
        thf:   ['THF', 'tetrahydrofuran', 'THF', 'tetrahydrofuran'],
        tol:   ['Toluene', 'toluene', 'Toluene', 'toluene'],
        chcl3: ['Chloroform', 'chloroform', 'Chloroform', 'chloroform'],
        acetone: ['Acetone', 'acetone', 'Acetone', 'acetone'],
        dmf:   ['DMF', 'n,n-dimethylformamide', 'DMF', 'n,n-dimethylformamide']
    };

    const REFERENCES = { auto: 'Auto', r: 'Restricted (RKS / RHF)', u: 'Unrestricted (UKS / UHF)', ro: 'Restricted open-shell (RO)' };
    const DISPERSIONS = { none: 'None', d3: 'D3 (zero damping)', d3bj: 'D3BJ' };
    // output formats: [label, extension, program or null for structure files]
    const INPUT_FORMATS = {
        gjf: ['Gaussian input (.gjf)', 'gjf', 'gaussian'],
        com: ['Gaussian input (.com)', 'com', 'gaussian'],
        inp: ['ORCA input (.inp)', 'inp', 'orca']
    };

    const f = (v) => v.toFixed(6).padStart(12);
    const coordLines = atoms => atoms.map(a => `${a.el.padEnd(2)} ${f(a.x)} ${f(a.y)} ${f(a.z)}`);

    function coordSpec(type, at, base) {
        // base 1 for Gaussian, 0 for ORCA
        return at.map(i => i + base).join(' ');
    }

    /**
     * opts: {program, job, functional, basis, dispersion, solvent, solvModel, charge, mult, nproc, memGB, title, name,
     *        coord:{type, atoms (0-based), value (current), step, n},
 *        ecp (key of ECPS), nstates (TD-DFT), ircPoints, nbo (bool), extra (keywords appended to the route / ! line),
 *        fromCheck: name of the optimisation job to read the geometry from (single point on a converged structure)}
     * atoms: [{el,x,y,z}]
     */
    function buildInput(opts, atoms) {
        const warnings = [];
        const fn = FUNCTIONALS[opts.functional] || FUNCTIONALS.b3lyp;
        const bs = BASES[opts.basis] || BASES.def2svp;
        const solv = SOLVENTS[opts.solvent] || SOLVENTS.none;
        const name = (opts.name || 'molecule').replace(/[^A-Za-z0-9_.-]/g, '_');
        const nproc = Math.max(1, Math.floor(opts.nproc || 8));
        const mem = Math.max(1, Math.floor(opts.memGB || 16));
        const title = (opts.title || name).replace(/[\r\n]+/g, ' ');
        const charge = Math.round(opts.charge || 0);
        const mult = Math.max(1, Math.round(opts.mult || 1));
        const job = opts.job || 'opt';
        const ref = REFERENCES[opts.reference] ? opts.reference : 'auto';
        let disp = opts.dispersion === true ? 'd3bj' : (DISPERSIONS[opts.dispersion] ? opts.dispersion : 'none');
        let dispUsed = disp;
        if (disp !== 'none') {
            if (fn.disp === 'builtin') { dispUsed = 'none'; warnings.push(`${fn.label} already contains its own dispersion correction; no D3 keyword was added.`); }
            else if (fn.g === 'mp2') { dispUsed = 'none'; warnings.push('Empirical dispersion is not applicable to MP2; no D3 keyword was added.'); }
            else if (fn.group === 'Minnesota' && disp === 'd3bj') warnings.push(`${fn.label} is normally used with D3 (zero damping); D3BJ parameters may not exist for it in your program version.`);
        }
        const needsCoord = job === 'scan' || job === 'freeze';
        const co = opts.coord;
        if (needsCoord && !(co && co.atoms && co.atoms.length)) warnings.push('Select a bond, angle or dihedral in the 3D view first.');
        const ne = C.electronCount(atoms, charge);
        if ((ne % 2 === 0) !== (mult % 2 === 1)) warnings.push(`Charge ${charge} and multiplicity ${mult} are inconsistent with ${ne} electrons.`);
        const heavyZ = Math.max(...atoms.map(a => C.Z(a.el)));
        const elems = [];
        atoms.forEach(a => { if (!elems.includes(a.el)) elems.push(a.el); });
        const heavyEls = elems.filter(e => isHeavy(C.Z(e)));
        let ecp = ECPS[opts.ecp] && opts.ecp !== 'none' ? ECPS[opts.ecp] : null;
        if (ecp && !heavyEls.length) ecp = null;
        if (ecp && (bs.group === 'Karlsruhe def2' || fn.composite)) { warnings.push(`${fn.composite ? fn.label : bs.label} already covers every element (with its own ECPs beyond Kr), so no separate heavy-atom basis was written.`); ecp = null; }
        if (ecp && opts.program === 'orca' && !ecp[2]) { warnings.push(`${ecp[0]} is not written for ORCA here; add a %basis block by hand or choose LANL2DZ or def2.`); ecp = null; }
        const ecpEls = ecp ? heavyEls.filter(e => C.Z(e) >= ecp[4]) : [];
        if (bs.pople && heavyZ > 36 && !ecp) warnings.push(`${bs.label} is not defined for elements beyond Kr; choose a def2 basis set, or a heavy-atom basis (LANL2DZ, SDD or def2) for ${heavyEls.filter(e => C.Z(e) > 36).join(', ')}.`);
        if (!ecp && heavyEls.length && bs.pople && opts.program !== 'orca' && heavyZ <= 36) warnings.push(`${heavyEls.join(', ')} with ${bs.label}: many studies use LANL2DZ or SDD for the metal instead (Heavy atoms option).`);
        const pg = opts.program === 'gaussian';
        if (pg && (fn.orcaOnly || !fn.g)) warnings.push(`${fn.label} exists only in ORCA.`);
        if (!pg && (fn.gaussOnly || !fn.o)) warnings.push(`${fn.label} has no ORCA keyword in this tool; edit the ! line by hand.`);
        if (pg && !bs.g) warnings.push(`${bs.label} exists only in ORCA.`);
        if (!pg && !bs.o) warnings.push(`${bs.label} has no ORCA keyword in this tool; edit the ! line by hand.`);
        if (ref === 'r' && mult > 1) warnings.push(`A restricted reference needs a closed shell (multiplicity 1); with multiplicity ${mult} choose Unrestricted or Restricted open-shell.`);
        if (ref === 'ro' && mult === 1) warnings.push('Restricted open-shell is meant for open-shell systems; multiplicity 1 is a closed shell.');
        if (ref === 'u' && mult === 1 && !opts.brokenSym) warnings.push('Unrestricted with a singlet usually collapses to the restricted solution; tick the broken-symmetry guess (Gaussian) if you want a diradical-type solution.');
        if (opts.brokenSym && opts.program === 'orca') warnings.push('Broken-symmetry starting guesses are not written for ORCA; add %scf FlipSpin / BrokenSym by hand.');
        if (job === 'tsopt') warnings.push('A TS search needs a starting geometry close to the saddle point; scan the reaction coordinate first.');
        if (job === 'scan' && co && (co.step === 0 || !co.n)) warnings.push('Give a non-zero step and number of steps for the scan.');
        if (job === 'irc') warnings.push('Start the IRC from an optimised transition state (one imaginary frequency), at the same level of theory.');
        if (job === 'nmr') warnings.push('Compute TMS (or your reference) at the same level; the Analysis tab converts shieldings to shifts.');
        if (opts.program === 'orca' && /=/.test(String(opts.extra || ''))) warnings.push('The extra keywords look like Gaussian syntax (key=value); ORCA keywords on the ! line have no "=".');
        if (opts.nbo && opts.program === 'orca') warnings.push('The NBO keyword needs a separate NBO 6/7 installation linked to ORCA.');
        const nstates = Math.max(1, Math.floor(Number(opts.nstates) || 10));
        const ircPts = Math.max(5, Math.floor(Number(opts.ircPoints) || 50));
        const extra = String(opts.extra || '').replace(/[\r\n]+/g, ' ').trim();
        const fromCheck = opts.fromCheck ? String(opts.fromCheck).replace(/[^A-Za-z0-9_.-]/g, '_') : '';

        let text;
        if (opts.program === 'orca') text = orcaText();
        else text = gaussianText();
        const ext = String(opts.ext || (opts.program === 'orca' ? 'inp' : 'gjf')).replace(/^\./, '').replace(/[^A-Za-z0-9]/g, '') || 'txt';
        return { text, filename: name + '.' + ext, warnings };

        function gaussianText() {
            const lines = [];
            lines.push(`%nprocshared=${nproc}`, `%mem=${mem}GB`);
            if (fromCheck) lines.push(`%oldchk=${fromCheck}.chk`);
            lines.push(`%chk=${name}.chk`);
            const route = ['#p'];
            const pre = { auto: '', r: 'r', u: 'u', ro: 'ro' }[ref];
            route.push(`${pre}${fn.g || fn.label}/${ecp ? (ecpEls.length ? 'genecp' : 'gen') : (bs.g || bs.label)}`);
            const kw = [];
            if (job === 'opt') kw.push('opt');
            else if (job === 'optfreq') kw.push('opt', 'freq');
            else if (job === 'freq') kw.push('freq');
            else if (job === 'tsopt') kw.push('opt=(ts,calcfc,noeigentest)', 'freq');
            else if (job === 'freeze' || job === 'scan') kw.push('opt=modredundant');
            else if (job === 'irc') kw.push(`irc=(calcfc,maxpoints=${ircPts},stepsize=10)`);
            else if (job === 'nmr') kw.push('nmr=giao');
            else if (job === 'td') kw.push(`td=(nstates=${nstates})`);
            if (/freq|opt/.test(job) || job === 'freeze' || job === 'scan' || job === 'irc') { if (fn.ultrafine) kw.push('integral=ultrafine'); }
            if (fromCheck) kw.push('geom=check', 'guess=read');
            if (opts.nbo) kw.push('pop=nbo');
            if (dispUsed === 'd3bj') kw.push('empiricaldispersion=gd3bj');
            else if (dispUsed === 'd3') kw.push('empiricaldispersion=gd3');
            if (opts.brokenSym && ref === 'u' && mult === 1) { const gi = kw.indexOf('guess=read'); if (gi >= 0) kw[gi] = 'guess=(read,mix)'; else kw.push('guess=mix'); }
            if (solv[1]) kw.push(`scrf=(${opts.solvModel === 'cpcm' ? 'cpcm' : 'smd'},solvent=${solv[1]})`);
            if (extra) kw.push(extra);
            if (!kw.length) kw.push('');
            route.push(kw.filter(Boolean).join(' '));
            lines.push(route.filter(Boolean).join(' '), '', title, '', `${charge} ${mult}`);
            if (!fromCheck) lines.push(...coordLines(atoms));
            if (needsCoord && co && co.atoms && co.atoms.length) {
                lines.push('');
                const code = { bond: 'B', angle: 'A', dihedral: 'D' }[co.type];
                const idx = coordSpec(co.type, co.atoms, 1);
                if (job === 'freeze') lines.push(`${code} ${idx} F`);
                else lines.push(`${code} ${idx} S ${co.n} ${co.step}`);
            }
            if (ecp) {
                // gen basis: light elements, then the heavy atoms; then the ECP section
                lines.push('');
                const light = elems.filter(e => !heavyEls.includes(e));
                if (light.length) lines.push(`${light.join(' ')} 0`, bs.g || bs.label, '****');
                lines.push(`${heavyEls.join(' ')} 0`, ecp[1], '****');
                if (ecpEls.length) lines.push('', `${ecpEls.join(' ')} 0`, ecp[1]);
            }
            lines.push('', '');
            return lines.join('\n');
        }

        function orcaText() {
            const lines = [];
            const bang = ['!'];
            bang.push(fn.o || fn.label);
            if (!fn.composite) bang.push(bs.o || bs.label);
            if (ref !== 'auto') {
                const hfLike = /^(HF|MP2)$/.test(fn.o || '');
                bang.push({ r: hfLike ? 'RHF' : 'RKS', u: hfLike ? 'UHF' : 'UKS', ro: hfLike ? 'ROHF' : 'ROKS' }[ref]);
            }
            if (!fn.composite) { if (dispUsed === 'd3bj') bang.push('D3BJ'); else if (dispUsed === 'd3') bang.push('D3ZERO'); }
            if (job === 'opt' || job === 'freeze' || job === 'scan') bang.push('Opt');
            else if (job === 'optfreq') bang.push('Opt', 'Freq');
            else if (job === 'freq') bang.push('Freq');
            else if (job === 'tsopt') bang.push('OptTS', 'Freq');
            else if (job === 'irc') bang.push('IRC');
            else if (job === 'nmr') bang.push('NMR');
            if (opts.nbo) bang.push('NBO');
            if (!fn.composite) bang.push('TightSCF');
            if (!fn.composite && !/^(HF|MP2)$/.test(fn.o || '')) bang.push('RIJCOSX', 'def2/J');
            if (solv[2] && opts.solvModel === 'cpcm') bang.push(`CPCM(${solv[2]})`);
            else if (solv[3]) bang.push('CPCM');
            if (extra) bang.push(extra);
            lines.push(bang.join(' '));
            // ORCA can use more than %maxcore per core, so ask for about 75 % of the memory per core
            lines.push(`%pal nprocs ${nproc} end`, `%maxcore ${Math.max(100, Math.floor(0.75 * mem * 1024 / nproc))}`);
            if (solv[3] && opts.solvModel !== 'cpcm') lines.push('%cpcm', '  smd true', `  SMDsolvent "${solv[3]}"`, 'end');
            if (job === 'irc') lines.push('%irc', `  MaxIter ${ircPts}`, '  Direction both', 'end');
            if (job === 'td') lines.push('%tddft', `  nroots ${nstates}`, 'end');
            if (ecp) {
                lines.push('%basis');
                heavyEls.forEach(e => {
                    lines.push(`  NewGTO ${e} "${ecp[2]}" end`);
                    if (ecpEls.includes(e)) lines.push(`  NewECP ${e} "${ecp[3]}" end`);
                });
                lines.push('end');
            }
            if (needsCoord && co && co.atoms && co.atoms.length) {
                const code = { bond: 'B', angle: 'A', dihedral: 'D' }[co.type];
                const idx = coordSpec(co.type, co.atoms, 0);
                lines.push('%geom');
                if (job === 'freeze') lines.push('  Constraints', `    { ${code} ${idx} ${fmtVal(co)} C }`, '  end');
                else lines.push('  Scan', `    ${code} ${idx} = ${fmtVal({ type: co.type, value: co.value })}, ${fmtVal({ type: co.type, value: co.value + co.step * co.n })}, ${co.n + 1}`, '  end');
                lines.push('end');
            }
            if (fromCheck) lines.push(`* xyzfile ${charge} ${mult} ${fromCheck}.xyz`, '');
            else {
                lines.push(`* xyz ${charge} ${mult}`);
                lines.push(...coordLines(atoms));
                lines.push('*', '');
            }
            return lines.join('\n');
        }
        function fmtVal(c) { return c.type === 'bond' ? c.value.toFixed(4) : c.value.toFixed(2); }
    }

    /**
     * Companion single point on the optimised structure: reads the geometry from <name>.chk (Gaussian) or
     * <name>.xyz (ORCA) and is called <name>_sp, the pairing the Analyse workspace expects (name.log + name_sp.log).
     * sp: {functional, basis, solvent}
     */
    function buildSPInput(opts, atoms, sp) {
        const base = (opts.name || 'molecule').replace(/[^A-Za-z0-9_.-]/g, '_');
        const o = Object.assign({}, opts, {
            job: 'sp', functional: sp.functional, basis: sp.basis, solvent: sp.solvent === 'same' || !sp.solvent ? opts.solvent : sp.solvent,
            name: base + '_sp', fromCheck: base, coord: null, nbo: false, extra: sp.extra || '', title: (opts.title || base) + ' | single point'
        });
        if (FUNCTIONALS[sp.functional] && FUNCTIONALS[sp.functional].group === 'Minnesota' && o.dispersion === 'd3bj') o.dispersion = 'd3';
        // a def2 (or composite) single point covers every element itself: no heavy-atom basis, and no note about it
        const spBs = BASES[o.basis], spFn = FUNCTIONALS[o.functional];
        if ((spBs && spBs.group === 'Karlsruhe def2') || (spFn && spFn.composite)) o.ecp = 'none';
        return buildInput(o, atoms);
    }


    // ------------------------------------------------------------------ reading settings back from a file
    // Normalised basis-set name, so 6-31G* = 6-31G(d), def2-SVP = def2svp, etc.
    const normBasis = b => String(b || '').toLowerCase().replace(/^def2-/, 'def2').replace(/\*\*/, '(d,p)').replace(/\*/, '(d)').replace(/\s+/g, '');
    const lookup = (D, field, name, norm) => {
        const n = norm ? norm(name) : String(name || '').toLowerCase();
        return Object.keys(D).find(k => D[k][field] && (norm ? norm(D[k][field]) : D[k][field].toLowerCase()) === n) || null;
    };
    const solventKey = (name, col) => {
        const n = String(name || '').toLowerCase().replace(/^["']|["']$/g, '');
        const alias = { ch2cl2: 'dcm', dichloromethane: 'dcm', dmso: 'dmso', dimethylsulfoxide: 'dmso', acetonitrile: 'mecn', mecn: 'mecn', ch3cn: 'mecn', thf: 'thf', tetrahydrofuran: 'thf', dmf: 'dmf', 'n,n-dimethylformamide': 'dmf', chcl3: 'chcl3', chloroform: 'chloroform', methanol: 'meoh', meoh: 'meoh', h2o: 'water' };
        if (alias[n] && SOLVENTS[alias[n]]) return alias[n];
        if (n === 'chloroform') return 'chcl3';
        return Object.keys(SOLVENTS).find(k => SOLVENTS[k].slice(1).some(v => v && v.toLowerCase() === n)) || null;
    };
    const looksLikeBasis = t => /^(\d-\d+\+*g|def2|ma-def2|(aug-)?cc-p|sto-\d|pcs?e?g?-\d|x2c|lanl|sdd|tzvp|svp|qzvp|gen$|genecp$)/i.test(t);
    // split a Gaussian route at spaces that are not inside parentheses
    const routeTokens = r => { const out = []; let cur = '', depth = 0; for (const c of r) { if (c === '(') depth++; if (c === ')') depth = Math.max(0, depth - 1); if (/\s/.test(c) && !depth) { if (cur) out.push(cur); cur = ''; } else cur += c; } if (cur) out.push(cur); return out; };

    /**
     * Reads the calculation settings (program, method, basis, job, dispersion, solvent, cores, memory, ...) from a
     * Gaussian input / log or an ORCA input / output, in the form of the Builder's export options.
     * Returns { values, found: [labels], unknown: [tokens] }; values holds only what the file states.
     */
    function readSettings(text, program) {
        const v = {}, found = [], unknown = [], extra = [];
        const T = String(text || '').replace(/\r/g, '');
        if (program === 'gaussian') {
            const L = T.split('\n');
            const isLog = /Entering Gaussian System|Gaussian, Inc\./.test(T);
            let route = '', link0 = [];
            if (isLog) {
                // the last route echo (a Link1 log's final job), wrapped at a fixed width
                let at = -1;
                for (let i = 0; i < L.length; i++) if (/^ #/.test(L[i]) && /^ -{5,}/.test(L[i - 1] || '')) at = i;
                if (at >= 0) { const parts = [L[at]]; for (let j = at + 1; j < L.length && !/^ -{5,}/.test(L[j]); j++) parts.push(L[j]); route = parts.map(x => x.replace(/^ /, '')).join(''); }
                for (let i = 0; i < L.length && i < 400; i++) { const m = /^ (%\w+=\S+)/.exec(L[i]); if (m) link0.push(m[1]); }
            } else {
                let i = 0;
                for (; i < L.length && (/^\s*%/.test(L[i]) || !L[i].trim()); i++) if (/^\s*%/.test(L[i])) link0.push(L[i].trim());
                const parts = []; for (; i < L.length && L[i].trim(); i++) parts.push(L[i].trim());
                route = parts.join(' ');
            }
            if (!route) return { values: v, found, unknown };
            v.program = 'gaussian';
            link0.forEach(l => {
                let m;
                if ((m = /^%nproc(?:shared)?=(\d+)/i.exec(l))) { v.nproc = parseInt(m[1], 10); found.push(`${v.nproc} cores`); }
                else if ((m = /^%mem=(\d+(?:\.\d+)?)\s*(gb|mb|gw|mw|kb|kw)?/i.exec(l))) {
                    const unit = (m[2] || 'mw').toLowerCase(), x = parseFloat(m[1]);
                    const gb = unit === 'gb' ? x : unit === 'mb' ? x / 1024 : unit === 'gw' ? x * 8 : unit === 'mw' ? x * 8 / 1024 : unit === 'kw' ? x * 8 / 1048576 : x / 1048576;
                    v.memGB = Math.max(1, Math.round(gb)); found.push(`${v.memGB} GB`);
                } else if ((m = /^%chk=(.+)$/i.exec(l))) { const n = m[1].trim().split(/[\\/]/).pop().replace(/\.chk$/i, '').replace(/[^A-Za-z0-9_.-]+/g, '_'); if (n) v.name = n.slice(0, 40); }
            });
            const toks = routeTokens(route.replace(/^#[pPnNtT]?(?=\s|$)/, '').replace(/^#/, ''));
            let opt = null, freq = false, job = null;
            toks.forEach(raw => {
                const t = raw.toLowerCase();
                let m;
                const asLevel = (meth, bas) => {
                    let ref = null;
                    const mm = /^(ro|r|u)(?=[a-z])/.exec(meth);
                    if (mm && !/^(rev|rpbe|rpw)/.test(meth) && !lookup(FUNCTIONALS, 'g', meth)) { ref = mm[1]; meth = meth.slice(ref.length); }
                    const fk = lookup(FUNCTIONALS, 'g', meth);
                    if (!fk) return false;
                    v.functional = fk; found.push(FUNCTIONALS[fk].label);
                    if (ref) { v.reference = ref; found.push(REFERENCES[ref]); }
                    if (bas) {
                        if (/^gen(ecp)?$/.test(bas)) v._gen = bas;
                        else { const bk = lookup(BASES, 'g', bas, normBasis); if (bk) { v.basis = bk; found.push(BASES[bk].label); } else unknown.push(bas); }
                    }
                    return true;
                };
                if (t.includes('/') && !/^(opt|freq|scrf|empiricaldispersion|geom|guess|irc|scan|pop|td|nmr|int|integral|scf|iop)\b/.test(t)) {
                    const [a, b] = t.split('/');
                    if (!asLevel(a, b)) unknown.push(raw);
                } else if ((m = /^opt(?:=?\(?(.*?)\)?)?$/.exec(t))) opt = m[1] || '';
                else if (/^freq\b/.test(t)) freq = true;
                else if ((m = /^irc(?:=?\(?(.*?)\)?)?$/.exec(t))) { job = 'irc'; const mp = /maxpoints=(\d+)/.exec(m[1] || ''); if (mp) v.ircPoints = parseInt(mp[1], 10); }
                else if (/^nmr\b/.test(t)) job = 'nmr';
                else if ((m = /^td(?:dft)?(?:=?\(?(.*?)\)?)?$/.exec(t))) { job = 'td'; const ns = /nstates=(\d+)/.exec(m[1] || ''); if (ns) v.nstates = parseInt(ns[1], 10); }
                else if ((m = /^empiricaldispersion=\(?(\w+)/.exec(t))) { v.dispersion = m[1] === 'gd3bj' ? 'd3bj' : m[1] === 'gd3' ? 'd3' : 'none'; found.push(DISPERSIONS[v.dispersion]); }
                else if ((m = /^scrf(?:=?\(?(.*?)\)?)?$/.exec(t))) {
                    m[1] = m[1] || '';
                    const opts = m[1].split(',');
                    v.solvModel = opts.includes('smd') ? 'smd' : 'cpcm';
                    const sv = (opts.find(o => /^solvent=/.test(o)) || 'solvent=water').split('=')[1];
                    const sk = solventKey(sv);
                    if (sk) { v.solvent = sk; found.push(`${SOLVENTS[sk][0]} (${v.solvModel === 'smd' ? 'SMD' : 'PCM'})`); } else unknown.push(raw);
                }
                else if (/^pop=.*nbo/.test(t)) { v.nbo = true; found.push('NBO'); }
                else if (/^guess=.*mix/.test(t)) { v.brokenSym = true; if (!/read/.test(t)) return; }
                else if (/^(int|integral)=|^geom=(check|allcheck)|^guess=read$|^(sp|p|n|t)$/.test(t)) { /* the Builder writes these itself */ }
                else if (!asLevel(t, null)) {
                    const bk = lookup(BASES, 'g', t, normBasis);
                    if (bk) { v.basis = bk; found.push(BASES[bk].label); } else if (looksLikeBasis(t)) unknown.push(raw); else extra.push(raw);
                }
            });
            if (opt !== null) {
                if (/\bts\b/.test(opt)) job = 'tsopt';
                else if (/modredundant/.test(opt)) job = /^\s*[BADL](\s+\d+)+\s+S\s+\d+/m.test(T) ? 'scan' : 'freeze';
                else job = freq ? 'optfreq' : 'opt';
            } else if (!job) job = freq ? 'freq' : 'sp';
            v.job = job; found.unshift(JOBS[job]);
            if (v.dispersion === undefined && v.functional) v.dispersion = 'none';
            // gen / genecp: the basis names written in the basis-set section
            if (v._gen) {
                const names = T.split('\n').map(l => l.trim()).filter(l => /^[A-Za-z0-9+*(),-]+$/.test(l) && !/^\*{4}$/.test(l) && !/^-?\d+(\s|$)/.test(l));
                const bk = names.map(n => lookup(BASES, 'g', n, normBasis)).find(Boolean);
                if (bk) { v.basis = bk; found.push(BASES[bk].label); }
                const ek = Object.keys(ECPS).find(k => ECPS[k][1] && names.some(n => n.toLowerCase() === ECPS[k][1].toLowerCase()));
                if (ek) { v.ecp = ek; found.push(ECPS[ek][0]); }
                delete v._gen;
            }
        } else if (program === 'orca') {
            // an output echoes its input as "|  12> ..." lines
            const echo = T.split('\n').map(l => /^\|\s*\d+>\s?(.*)$/.exec(l)).filter(Boolean).map(m => m[1]);
            const inp = /O\s+R\s+C\s+A|ORCA TERMINATED|Program Version/.test(T) && echo.length ? echo.join('\n') : T;
            const bang = inp.split('\n').filter(l => /^\s*!/.test(l)).map(l => l.replace(/^\s*!/, '').replace(/#.*/, '')).join(' ');
            if (!bang.trim()) return { values: v, found, unknown };
            v.program = 'orca';
            let opt = false, freq = false, job = null;
            bang.split(/\s+/).filter(Boolean).forEach(raw => {
                const t = raw.toLowerCase();
                let m, fk, bk;
                if ((fk = lookup(FUNCTIONALS, 'o', t))) { v.functional = fk; found.push(FUNCTIONALS[fk].label); }
                else if ((bk = lookup(BASES, 'o', t, normBasis))) { v.basis = bk; found.push(BASES[bk].label); }
                else if (/^(uks|uhf)$/.test(t)) { v.reference = 'u'; found.push(REFERENCES.u); }
                else if (/^(rks|rhf)$/.test(t)) { v.reference = 'r'; found.push(REFERENCES.r); }
                else if (/^(roks|rohf)$/.test(t)) { v.reference = 'ro'; found.push(REFERENCES.ro); }
                else if (t === 'd3bj' || t === 'd3') { v.dispersion = 'd3bj'; found.push(DISPERSIONS.d3bj); }
                else if (t === 'd3zero') { v.dispersion = 'd3'; found.push(DISPERSIONS.d3); }
                else if (/^(opt|tightopt|looseopt|verytightopt|copt|zopt)$/.test(t)) opt = true;
                else if (t === 'optts') { opt = true; job = 'tsopt'; }
                else if (/^(freq|numfreq|anfreq)$/.test(t)) freq = true;
                else if (t === 'irc') job = 'irc';
                else if (t === 'nmr') job = 'nmr';
                else if (t === 'nbo') { v.nbo = true; found.push('NBO'); }
                else if ((m = /^(c?pcm|smd)\((.+)\)$/.exec(t))) {
                    const sk = solventKey(m[2]);
                    if (sk) { v.solvent = sk; v.solvModel = m[1] === 'smd' ? 'smd' : 'cpcm'; } else unknown.push(raw);
                }
                else if (/^(tightscf|verytightscf|rijcosx|rij|ri|def2\/j|def2\/jk|autoaux|normalprint|miniprint|largeprint|nopop|keepdens|moread|noautostart|sp|energy|cpcm|defgrid\d)$/.test(t)) { /* the Builder writes these itself */ }
                else if (looksLikeBasis(t)) unknown.push(raw);
                else extra.push(raw);
            });
            if (/%cpcm[\s\S]*?\bsmd\s+true/i.test(inp)) {
                v.solvModel = 'smd';
                const sm = /SMDsolvent\s+"([^"]+)"/i.exec(inp);
                const sk = sm && solventKey(sm[1]);
                if (sk) v.solvent = sk;
            }
            if (v.solvent) found.push(`${SOLVENTS[v.solvent][0]} (${v.solvModel === 'smd' ? 'SMD' : 'CPCM'})`);
            let m;
            if ((m = /%pal[\s\S]*?nprocs\s+(\d+)/i.exec(inp))) { v.nproc = parseInt(m[1], 10); found.push(`${v.nproc} cores`); }
            if ((m = /%maxcore\s+(\d+)/i.exec(inp))) { v.memGB = Math.max(1, Math.round(parseInt(m[1], 10) * (v.nproc || 1) / (0.75 * 1024))); found.push(`${v.memGB} GB`); }
            if ((m = /%tddft[\s\S]*?nroots\s+(\d+)/i.exec(inp))) { job = job || 'td'; v.nstates = parseInt(m[1], 10); }
            if ((m = /%irc[\s\S]*?maxiter\s+(\d+)/i.exec(inp))) v.ircPoints = parseInt(m[1], 10);
            if (/%geom[\s\S]*?\bscan\b/i.test(inp)) job = 'scan';
            else if (/%geom[\s\S]*?\bconstraints\b/i.test(inp) && opt && !job) job = 'freeze';
            const ecpLine = /NewECP\s+\w+\s+"([^"]+)"/i.exec(inp), gtoLine = /NewGTO\s+\w+\s+"([^"]+)"/i.exec(inp);
            if (gtoLine) { const ek = Object.keys(ECPS).find(k => ECPS[k][2] && ECPS[k][2].toLowerCase() === gtoLine[1].toLowerCase() && (!ecpLine || (ECPS[k][3] || '').toLowerCase() === ecpLine[1].toLowerCase())); if (ek) { v.ecp = ek; found.push(ECPS[ek][0]); } }
            if (!job) job = opt ? (freq ? 'optfreq' : 'opt') : (freq ? 'freq' : 'sp');
            v.job = job; found.unshift(JOBS[job]);
            if (v.dispersion === undefined && v.functional) v.dispersion = 'none';
        }
        if (v.program) {
            if (v.solvent === undefined && !unknown.some(u => /scrf|pcm|smd/i.test(u))) v.solvent = 'none';   // gas phase
            if (v.ecp === undefined) v.ecp = 'none';
        }
        if (extra.length) v.extra = extra.join(' ');
        return { values: v, found, unknown };
    }

    NS.inputs = { FUNCTIONALS, BASES, JOBS, SOLVENTS, REFERENCES, DISPERSIONS, INPUT_FORMATS, ECPS, isHeavy, buildInput, buildSPInput, readSettings };
    if (typeof module !== 'undefined' && module.exports) module.exports = NS.inputs;
})(typeof window !== 'undefined' ? window : globalThis);
