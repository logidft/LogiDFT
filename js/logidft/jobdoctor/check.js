/*
 * LogiDFT Job Doctor - checks finished Gaussian / ORCA jobs.
 *
 * Per log: termination and error type, optimisation convergence, imaginary frequencies against the job type
 * (0 for a minimum, 1 for a transition state), bonds that changed during the optimisation, spin contamination,
 * and the level of theory.  Across the set: duplicate conformers, files computed at different levels,
 * optimisations without a frequency job, transition states without an IRC, IRC ends against the loaded minima.
 * Reads the logs with the Analyse parser (NS.parseDFTLog) without changing it; everything runs in the browser.
 *
 * Many checks and fixes follow QCORR from AQME (J. V. Alegre-Requena et al., MIT licence, github.com/jvalegre/aqme):
 * restart from the step with the lowest RMS force, SCF xqc -> qc, frequency jobs that are not at a stationary point,
 * linear molecules, basis sets that do not cover an element, spin contamination after annihilation (and the
 * singlet-diradical rule), duplicates by E, H and G within 0.0001 Eh and rotational constants within 0.1, and
 * isomerization judged by connectivity (d < 0.5 x sum of van der Waals radii or < 1.1 x sum of covalent radii)
 * against the original input.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const JD = (NS.JD = NS.JD || {});
    const C = () => NS.chem;
    const HARTREE_KCAL = 627.5094740631;

    // ------------------------------------------------------------------ small helpers
    const lc = s => String(s || '').toLowerCase();
    const atomList = atoms => (atoms || []).map(a => ({ el: a.symbol || a.el, x: a.x, y: a.y, z: a.z }));
    const label = (atoms, i) => (atoms[i] ? atoms[i].el : '?') + (i + 1);
    function bondSet(atoms) {
        const s = new Set();
        if (!atoms || !atoms.length || !C()) return s;
        C().perceiveBonds3D(atoms).forEach(b => s.add(b.a < b.b ? b.a + '-' + b.b : b.b + '-' + b.a));
        return s;
    }
    const pairText = (atoms, key) => key.split('-').map(Number).map(i => label(atoms, i)).join('–');
    function composition(atoms) {
        const m = {}; (atoms || []).forEach(a => { m[a.el] = (m[a.el] || 0) + 1; });
        return Object.keys(m).sort().map(k => k + m[k]).join('');
    }
    /** RMSD after the best superposition, same atom order; null if the atoms do not correspond. */
    function rmsd(a, b) {
        if (!a || !b || a.length !== b.length || !a.length) return null;
        for (let i = 0; i < a.length; i++) if (a[i].el !== b[i].el) return null;
        const M = NS.molmath;
        if (M && M.kabsch) return M.kabsch(a.map(p => [p.x, p.y, p.z]), b.map(p => [p.x, p.y, p.z])).rmsd;
        let s = 0; for (let i = 0; i < a.length; i++) s += (a[i].x - b[i].x) ** 2 + (a[i].y - b[i].y) ** 2 + (a[i].z - b[i].z) ** 2;
        return Math.sqrt(s / a.length);
    }

    // ------------------------------------------------------------------ raw-text readers (not in the shared parser)
    /** Route with its "#" prefix, Link 0 lines and the title of the first job of a Gaussian log. */
    function gaussianInput(lines) {
        const link0 = [];
        let route = '', i = 0;
        const n = Math.min(lines.length, 3000);
        for (; i < n; i++) {
            const l = lines[i];
            if (/^\s*%[a-z]/i.test(l) && !route) link0.push(l.trim());
            if (/^\s*#/.test(l)) {
                const parts = [l.trim()];
                for (let j = i + 1; j < n && !/^\s*-{5,}/.test(lines[j]); j++) parts.push(lines[j].trim());
                route = parts.join(' ').replace(/\s+/g, ' ').trim();
                break;
            }
        }
        // the title is the text between the next two dashed lines after the route
        let title = '';
        for (let j = i + 1, d = 0; j < Math.min(n, i + 40); j++) {
            if (/^\s*-{5,}\s*$/.test(lines[j])) { d++; if (d === 3) break; continue; }
            if (d === 2) title += (title ? ' ' : '') + lines[j].trim();
        }
        return { route, link0, title };
    }
    /** The input file as ORCA echoes it in the output ("|  1> ..."). */
    function orcaInput(lines) {
        const out = [];
        let on = false;
        for (let i = 0; i < Math.min(lines.length, 5000); i++) {
            const l = lines[i];
            if (/INPUT FILE/.test(l)) { on = true; continue; }
            if (on && /\*{3,}\s*END OF INPUT\s*\*{3,}/.test(l)) break;
            const m = on && /^\|\s*\d+>\s?(.*)$/.exec(l);
            if (m) out.push(m[1]);
        }
        return out;
    }
    /** First geometry of the job (before any optimisation step). */
    function firstGeometry(lines, program) {
        const Z = NS.ELEMENT_MAP || {};
        if (program === 'Gaussian') {
            for (let i = 0; i < lines.length; i++) {
                if (!/^\s*(Input|Standard) orientation:/.test(lines[i])) continue;
                const atoms = [];
                for (let j = i + 5; j < lines.length; j++) {
                    const p = lines[j].trim().split(/\s+/);
                    if (p.length < 6 || !/^\d+$/.test(p[0])) break;
                    atoms.push({ el: Z[parseInt(p[1], 10)] || 'X', x: +p[3], y: +p[4], z: +p[5] });
                }
                return atoms;
            }
        } else if (program === 'ORCA') {
            for (let i = 0; i < lines.length; i++) {
                if (!/CARTESIAN COORDINATES \(ANGSTROEM\)/.test(lines[i])) continue;
                const atoms = [];
                for (let j = i + 2; j < lines.length; j++) {
                    const p = lines[j].trim().split(/\s+/);
                    if (p.length !== 4 || !/^[A-Z][a-z]?$/.test(p[0])) break;
                    atoms.push({ el: p[0], x: +p[1], y: +p[2], z: +p[3] });
                }
                return atoms;
            }
        }
        return [];
    }

    /** Every optimisation step: [{atoms, rms}] - the geometry before each convergence table and its RMS force. */
    function optimisationSteps(lines, program) {
        const Z = NS.ELEMENT_MAP || {}, out = [];
        let cur = null;
        for (let i = 0; i < lines.length; i++) {
            const l = lines[i];
            if (program === 'Gaussian' && /^\s*(Input|Standard) orientation:/.test(l)) {
                const atoms = [];
                for (let j = i + 5; j < lines.length; j++) { const q = lines[j].trim().split(/\s+/); if (q.length < 6 || !/^\d+$/.test(q[0])) break; atoms.push({ el: Z[parseInt(q[1], 10)] || 'X', x: +q[3], y: +q[4], z: +q[5] }); }
                if (atoms.length) cur = atoms;
            } else if (program === 'ORCA' && /CARTESIAN COORDINATES \(ANGSTROEM\)/.test(l)) {
                const atoms = [];
                for (let j = i + 2; j < lines.length; j++) { const q = lines[j].trim().split(/\s+/); if (q.length !== 4 || !/^[A-Z][a-z]?$/.test(q[0])) break; atoms.push({ el: q[0], x: +q[1], y: +q[2], z: +q[3] }); }
                if (atoms.length) cur = atoms;
            } else {
                const m = program === 'Gaussian' ? /^\s*RMS\s+Force\s+(-?[\d.]+|\*+)\s+[\d.]+\s+(YES|NO)/.exec(l) : /^\s+RMS gradient\s+([\d.Ee+-]+)\s+[\d.Ee+-]+\s+(YES|NO)/.exec(l);
                if (m && cur) out.push({ atoms: cur, rms: /^\*/.test(m[1]) ? 1e4 : parseFloat(m[1]) });
            }
        }
        return out;
    }
    /** The step with the lowest RMS force (AQME QCORR restarts from it): {atoms, rms, step, of} or null. */
    function bestStep(steps) {
        if (!steps.length) return null;
        let k = 0; steps.forEach((s, i) => { if (s.rms <= steps[k].rms) k = i; });
        return { atoms: steps[k].atoms, rms: steps[k].rms, step: k + 1, of: steps.length };
    }
    /** Gaussian prints a convergence table after the frequencies: any NO means the frequency job is not at a stationary point. */
    function freqNotConverged(text, program) {
        if (program !== 'Gaussian') return false;
        const f = text.indexOf(' Frequencies --'); if (f < 0) return false;
        const t = text.lastIndexOf('Item               Value     Threshold  Converged?');
        if (t < f) return false;
        const block = text.slice(t, t + 600).split('\n').slice(1, 5).join('\n');
        return /\sNO\s*$/m.test(block);
    }
    /** Rotational constants in GHz (the last ones printed), or null. */
    function rotConstants(text, program) {
        const re = program === 'Gaussian' ? /Rotational constants \(GHZ\):\s+([-\d.*]+)\s+([-\d.*]+)\s+([-\d.*]+)/g : /Rotational constants in MHz\s*:\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/g;
        let m, last = null; while ((m = re.exec(text))) last = m;
        if (!last) return null;
        const v = [last[1], last[2], last[3]].map(Number).map(x => (program === 'ORCA' ? x / 1000 : x));
        return v.every(Number.isFinite) ? v : null;
    }
    /** Gaussian "S**2 before annihilation x, after y" (last one): {before, after} or null. */
    function annihilation(text) {
        const re = /S\*\*2 before annihilation\s+([\d.]+),\s+after\s+([\d.]+)/g;
        let m, last = null; while ((m = re.exec(text))) last = m;
        return last ? { before: +last[1], after: +last[2] } : null;
    }
    /** AQME QCORR connectivity: bonded when d < 0.5 (vdW_i + vdW_j) or d < 1.1 (cov_i + cov_j). */
    function aqmeBonds(atoms) {
        const s = new Set(), c = C();
        if (!atoms || !c) return s;
        const vdw = el => (c.vdwR ? c.vdwR(el) : 1.0) || 1.0, cov = el => (c.covR ? c.covR(el) : 1.0) || 1.0;
        for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) {
            const a = atoms[i], b = atoms[j], d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
            if (d < 0.5 * (vdw(a.el) + vdw(b.el)) || d < 1.1 * (cov(a.el) + cov(b.el))) s.add(i + '-' + j);
        }
        return s;
    }
    /** Charge, multiplicity and Cartesian geometry of an input file (.gjf/.com or ORCA .inp). */
    function parseInput(text) {
        const t = String(text || '').replace(/\r/g, '');
        const Z = NS.ELEMENT_MAP || {};
        const atomLine = l => {
            const q = l.trim().split(/[\s,]+/); if (q.length < 4) return null;
            let el = q[0].replace(/[(\-].*$/, ''); if (/^\d+$/.test(el)) el = Z[+el] || el;
            el = el.charAt(0).toUpperCase() + el.slice(1).toLowerCase();
            const nums = q.slice(1).map(Number); const xyz = nums.length >= 4 && [-1, 0].includes(nums[0]) && Number.isInteger(nums[0]) ? nums.slice(1, 4) : nums.slice(0, 3);
            return /^[A-Z][a-z]?$/.test(el) && xyz.length === 3 && xyz.every(Number.isFinite) ? { el, x: xyz[0], y: xyz[1], z: xyz[2] } : null;
        };
        const orca = /^\s*\*\s*xyz\s+(-?\d+)\s+(\d+)\s*$/im.exec(t);
        if (orca) {
            const rest = t.slice(orca.index + orca[0].length).split('\n'), atoms = [];
            for (const l of rest) { if (/^\s*\*/.test(l)) break; const a = atomLine(l); if (a) atoms.push(a); }
            return { charge: +orca[1], mult: +orca[2], atoms };
        }
        const blocks = t.split(/\n\s*\n/), r = blocks.findIndex(b => /^\s*#/m.test(b));
        if (r < 0 || !blocks[r + 2]) return null;
        const g = blocks[r + 2].split('\n').filter(l => l.trim());
        const cm = /^\s*(-?\d+)[\s,]+(\d+)/.exec(g[0] || '');
        if (!cm) return null;
        const atoms = g.slice(1).map(atomLine);
        return { charge: +cm[1], mult: +cm[2], atoms: atoms.every(Boolean) ? atoms : [] };
    }
    /** 3 or 4 atoms in (nearly) a straight line. */
    function isLinear(atoms) {
        if (!atoms || atoms.length < 3 || atoms.length > 4) return false;
        const a = atoms[0], b = atoms.reduce((m, p) => (Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) > Math.hypot(m.x - a.x, m.y - a.y, m.z - a.z) ? p : m), a);
        const u = [b.x - a.x, b.y - a.y, b.z - a.z], L = Math.hypot(...u) || 1;
        return atoms.every(p => { const v = [p.x - a.x, p.y - a.y, p.z - a.z]; const c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; return Math.hypot(...c) / L < 0.05; });
    }

    // ------------------------------------------------------------------ job type and level of theory
    function jobKind(p, raw) {
        const r = lc(raw.route || p.route);
        if (p.path && p.path.kind === 'irc') return 'irc';
        if (p.path && (p.path.kind === 'scan' || p.path.kind === 'neb')) return p.path.kind;
        if (p.program === 'ORCA') {
            if (/\boptts\b|\bneb-ts\b|\bscants\b/.test(r)) return 'ts';
            if (/\birc\b/.test(r)) return 'irc';
            if (/\bopt\b|\btightopt\b|\blooseopt\b|\bverytightopt\b|\bcopt\b/.test(r)) return 'min';
            if (/\bfreq\b|\bnumfreq\b|\banfreq\b/.test(r)) return 'freq';
            if (/\bnmr\b|\beprnmr\b/.test(r) || /%tddft|%eprnmr|%elprop/i.test(raw.input.join('\n'))) return 'prop';
            return 'sp';
        }
        if (/\birc\b/.test(r)) return 'irc';
        if (/\bopt\w*\s*[=(][^ ]*\b(ts|qst2|qst3)\b|\bqst[23]\b/.test(r)) return 'ts';
        if (/(^|[\s#])opt\b/.test(r)) return 'min';
        if (/\bfreq\b/.test(r)) return 'freq';
        if (/\bnmr\b|\btda?\b|\btd\s*[=(]|\bcis\b|\beom|\bpolar\b|\bstable\b/.test(r)) return 'prop';
        return 'sp';
    }
    const KIND_LABEL = { min: 'Optimisation', ts: 'TS search', freq: 'Frequencies', sp: 'Single point', prop: 'Property', irc: 'IRC', scan: 'Scan', neb: 'NEB', other: '—' };

    const ORCA_JOB = /^(opt|optts|tightopt|looseopt|verytightopt|copt|zopt|freq|numfreq|anfreq|sp|energy|irc|neb|neb-ts|scants|tightscf|verytightscf|loosescf|normalscf|slowconv|veryslowconv|kdiis|soscf|nososcf|miniprint|smallprint|normalprint|largeprint|printbasis|uks|rks|uhf|rhf|roks|rohf|usesym|nousesym|pal\d+|xyzfile|moread|noautostart|autostart|keepdens|nmr|largeprint)$/;
    function levelOf(p, raw, text) {
        const L = { method: '', basis: '', disp: '', solvent: '', grid: '', version: '' };
        if (p.program === 'Gaussian') {
            const r = raw.route.replace(/^#\w*\s*/, '');
            const mb = /(?:^|\s)(?:[ur]o?)?([a-z0-9()+\-,']+)\/([^\s]+)/i.exec(r);
            if (mb) { L.method = mb[1].toUpperCase(); L.basis = mb[2].toUpperCase(); }
            else { const m = /(?:^|\s)(?:[ur]o?)?(am1|pm[67]|pm3|hf|b3lyp|m06\w*|wb97\w*|pbe\w*)(\s|$)/i.exec(r); if (m) L.method = m[1].toUpperCase(); }
            const d = /empiricaldispersion\s*=\s*\(?(\w+)/i.exec(r); if (d) L.disp = d[1].toUpperCase();
            const s = /scrf\s*=\s*\(([^)]*)\)|scrf\s*=\s*(\w+)/i.exec(r);
            if (s) {
                const body = lc(s[1] || s[2]);
                const model = /\bsmd\b/.test(body) ? 'SMD' : /\bcpcm\b/.test(body) ? 'CPCM' : 'PCM';
                const sol = /solvent\s*=\s*([\w,-]+)/.exec(body);
                L.solvent = model + '(' + (sol ? sol[1] : 'water') + ')';
            }
            const g = /int(?:egral)?\s*=\s*\(?([^\s)]*grid[^\s)]*|ultrafine|superfine|finegrid)/i.exec(r); if (g) L.grid = g[1].toLowerCase();
            const head = text.slice(0, 20000);
            const v = /Gaussian (\d+):\s+\S*Rev([A-Z]\.\d+)/.exec(head) || /Gaussian (\d+), Revision ([A-Z]\.\d+)/.exec(head) || /Gaussian (\d+):/.exec(head);
            if (v) L.version = 'Gaussian ' + v[1] + (v[2] ? ' ' + v[2] : '');
            if (!L.grid) L.grid = v && v[1] === '09' ? 'fine (default)' : 'ultrafine (default)';
        } else if (p.program === 'ORCA') {
            const toks = lc(raw.keywords.join(' ')).split(/\s+/).filter(Boolean);
            const rest = toks.filter(t => !ORCA_JOB.test(t));
            const disp = rest.filter(t => /^d3(bj|zero)?$|^d4$|^d3bj$/.test(t));
            const solv = rest.filter(t => /^(cpcm|smd|cpcmc)\b/.test(t));
            const grid = rest.filter(t => /grid|^defgrid\d$/.test(t));
            const basisRe = /^(def2-|ma-def2|cc-p|aug-cc|6-3|6-31|3-21|sto-|pc-|x2c|sarc|dhf-)|^(def2\/j|def2\/jk|autoaux|rijcosx|ri-j|rij)$/;
            const basis = rest.filter(t => basisRe.test(t) && !/\/j|\/jk|autoaux|rij|ri-/.test(t));
            const method = rest.filter(t => !disp.includes(t) && !solv.includes(t) && !grid.includes(t) && !basisRe.test(t));
            L.method = (method[0] || '').toUpperCase(); L.basis = basis.join(' ').toUpperCase(); L.disp = disp.join(' ').toUpperCase();
            const solBlock = /%cpcm[\s\S]*?end|%solvator[\s\S]*?end/i.exec(raw.input.join('\n'));
            L.solvent = solv.join(' ').toUpperCase() + (solBlock && !solv.length ? 'CPCM' : '');
            L.grid = grid.join(' ') || 'default';
            const v = /Program Version (\d+\.\d+\.\d+)/.exec(text.slice(0, 20000)); if (v) L.version = 'ORCA ' + v[1];
        }
        return L;
    }
    const levelText = L => [L.method && L.basis ? L.method + '/' + L.basis : L.method || L.basis, L.disp, L.solvent].filter(Boolean).join(', ');

    // ------------------------------------------------------------------ errors
    const G_LINKS = {
        1: ['input', 'The input file could not be read (route, title, charge/multiplicity or a keyword).'],
        101: ['input', 'The molecule specification could not be read.'],
        103: ['formbx', 'The optimiser failed in internal coordinates (often a linear or near-linear angle).'],
        202: ['geom', 'Atoms are too close, or the distance matrix is bad.'],
        301: ['mult', 'Basis set or charge/multiplicity problem (for example an impossible spin for this electron count).'],
        302: ['input', 'One-electron integrals failed (basis or ECP problem).'],
        401: ['guess', 'The initial guess failed (check guess=read and the checkpoint file).'],
        502: ['scf', 'The SCF did not converge.'],
        508: ['scf', 'The quadratically convergent SCF did not converge.'],
        9999: ['steps', 'The job stopped at the end of a step limit.']
    };
    function errorOf(text, program, kind) {
        const tail = text.length > 400000 ? text.slice(-400000) : text;
        if (/Atomic number out of range|basis sets are only available|There are no basis functions for|No basis set for element|BASIS SET NOT AVAILABLE/i.test(tail)) return { code: 'basis', text: 'The basis set (or ECP) has no functions for an element in this molecule. Choose one that covers every element, or add an ECP for the heavy atoms.' };
        if (program === 'Gaussian') {
            const jobs = (text.match(/Initial command:/g) || []).length || 1;
            const normal = (tail.match(/Normal termination of Gaussian/g) || []).length;
            const err = /Error termination via Lnk1e in \S*l(\d+)\.exe/.exec(tail) || /Error termination via Lnk1e\s+(?:at|in)\s+\S*?l(\d+)/.exec(tail);
            if (/galloc:\s*could not allocate memory|Out-of-memory|could not allocate memory/i.test(tail)) return { code: 'memory', text: 'Not enough memory for this job (%mem).' };
            if (/Erroneous write|No space left on device/i.test(tail)) return { code: 'disk', text: 'The scratch disk ran out of space or could not be written.' };
            if (/Convergence failure -- run terminated/.test(tail)) return { code: 'scf', text: 'The SCF did not converge.' };
            if (/Number of steps exceeded|Optimization stopped\./.test(tail) && !/Optimization completed/.test(tail.slice(tail.lastIndexOf('Optimization stopped')))) return { code: 'steps', text: 'The optimisation used all its steps without converging.' };
            if (/Linear angle in (Bend|Tors)|FormBX had a problem|Tors failed for dihedral/.test(tail)) return { code: 'formbx', text: G_LINKS[103][1] };
            if (/The combination of multiplicity\s+\d+\s+and\s+\d+\s+electrons is impossible/.test(tail)) return { code: 'mult', text: 'This multiplicity is impossible for the number of electrons: check charge and multiplicity.' };
            if (/Small interatomic distances encountered|Problem with the distance matrix/.test(tail)) return { code: 'geom', text: G_LINKS[202][1] };
            if (err) { const k = +err[1], m = G_LINKS[k]; return { code: m ? m[0] : 'link', text: m ? m[1] : `Error termination in link ${k}.` }; }
            if (normal >= jobs) return null;
            if (normal > 0 && normal < jobs) return { code: 'incomplete', text: `Only ${normal} of ${jobs} linked jobs finished normally: the run stopped part-way.` };
            return { code: 'incomplete', text: 'No termination message: the job was stopped (time limit, killed) or is still running.' };
        }
        if (program === 'ORCA') {
            if (/ORCA TERMINATED NORMALLY/.test(tail)) {
                if (/The optimization did not converge but reached the maximum number of\s+optimization cycles/.test(tail)) return { code: 'steps', text: 'The optimisation used all its cycles without converging (ORCA continued with the last geometry).' };
                if (/SCF NOT CONVERGED AFTER/.test(tail) && !/SCF CONVERGED AFTER/.test(tail.slice(tail.lastIndexOf('SCF NOT CONVERGED')))) return { code: 'scf', text: 'The SCF did not converge (ORCA continued anyway; the energy is not reliable).' };
                return null;
            }
            if (/Please increase MaxCore|not enough memory|Not enough memory/i.test(tail)) return { code: 'memory', text: 'Not enough memory (%maxcore).' };
            if (/SCF NOT CONVERGED AFTER|ORCA finished by error termination in SCF/.test(tail)) return { code: 'scf', text: 'The SCF did not converge.' };
            if (/The optimization did not converge/.test(tail)) return { code: 'steps', text: 'The optimisation used all its cycles without converging.' };
            if (/multiplicity.*not possible|Error: multiplicity/i.test(tail)) return { code: 'mult', text: 'Impossible charge/multiplicity for this electron count.' };
            if (/INPUT ERROR|UNRECOGNIZED OR DUPLICATED KEYWORD|Unknown identifier/i.test(tail)) return { code: 'input', text: 'The input file has an error (keyword or block).' };
            const m = /ORCA finished by error termination in (\w+)/.exec(tail);
            if (m) return { code: 'link', text: `ORCA stopped with an error in ${m[1]}.` };
            if (/aborting the run/i.test(tail)) return { code: 'link', text: 'ORCA aborted the run.' };
            return { code: 'incomplete', text: 'No termination message: the job was stopped (time limit, killed) or is still running.' };
        }
        return null;
    }
    /** true / false / null (not an optimisation, or nothing printed). */
    function optConverged(text, program, kind) {
        if (kind !== 'min' && kind !== 'ts') return null;
        if (program === 'Gaussian') {
            const done = text.lastIndexOf('Optimization completed'), stat = text.lastIndexOf('Stationary point found'), stop = text.lastIndexOf('Optimization stopped');
            if (done < 0 && stat < 0 && stop < 0) return null;
            return Math.max(done, stat) > stop;
        }
        if (/THE OPTIMIZATION HAS CONVERGED/.test(text)) return true;
        if (/The optimization did not converge/.test(text)) return false;
        return null;
    }
    /** Energy going up and down in the last optimisation steps. */
    function oscillating(steps) {
        const e = (steps || []).map(s => s.energy).filter(v => typeof v === 'number');
        if (e.length < 12) return false;
        const t = e.slice(-12);
        let flips = 0;
        for (let i = 2; i < t.length; i++) if ((t[i] - t[i - 1]) * (t[i - 1] - t[i - 2]) < 0) flips++;
        const span = (Math.max(...t) - Math.min(...t)) * HARTREE_KCAL;
        return flips >= 6 && span < 1.5;
    }

    // ------------------------------------------------------------------ one log
    let seq = 0;
    /**
     * Checks one log.  Returns a record: {id, fileName, text, p (parsed), kind, raw, level, first, last, err, conv,
     * issues: [{sev: 'bad'|'warn'|'info'|'ok', code, title, detail, fix}], status}.
     */
    function check(fileName, text) {
        const p = NS.parseDFTLog(fileName, text);
        const lines = text.split(/\r?\n/);
        const raw = { route: '', link0: [], title: '', input: [], keywords: [] };
        if (p.program === 'Gaussian') Object.assign(raw, gaussianInput(lines));
        else if (p.program === 'ORCA') { raw.input = orcaInput(lines); raw.keywords = raw.input.filter(l => /^\s*!/.test(l)).map(l => l.replace(/^\s*!/, '').trim()); raw.route = raw.keywords.join(' '); }
        const kind = p.program === 'Unknown' ? 'other' : jobKind(p, raw);
        const rec = {
            id: 'jd' + (++seq), fileName, text, p, kind, raw,
            level: p.program === 'Unknown' ? {} : levelOf(p, raw, text),
            last: atomList(p.atoms), first: p.program === 'Unknown' ? [] : firstGeometry(lines, p.program),
            issues: [], status: 'ok'
        };
        const add = (sev, code, title, detail, fix) => rec.issues.push({ sev, code, title, detail: detail || '', fix: fix || null });
        if (p.program === 'Unknown') { add('bad', 'format', 'Not a Gaussian or ORCA output', 'The file was not recognised as a Gaussian log or an ORCA output.'); return finish(rec); }
        if (!rec.last.length) add('bad', 'nogeom', 'No geometry found', 'No Cartesian coordinates were read from this file.');

        // termination and errors
        rec.err = errorOf(text, p.program, kind);
        if (rec.err) {
            const fixFor = { scf: 'scf', steps: 'steps', formbx: 'formbx', incomplete: 'restart', memory: 'memory', guess: 'noguess' };
            add('bad', 'err-' + rec.err.code, rec.err.code === 'incomplete' ? 'Did not finish' : 'Error termination', rec.err.text, fixFor[rec.err.code] || null);
        }
        // optimisation convergence
        rec.conv = optConverged(text, p.program, kind);
        rec.steps = (kind === 'min' || kind === 'ts') ? optimisationSteps(lines, p.program) : [];
        rec.best = bestStep(rec.steps);
        rec.rot = rotConstants(text, p.program);
        rec.s2 = p.program === 'Gaussian' ? annihilation(text) : null;
        if (rec.conv === false && !(rec.err && rec.err.code === 'steps')) add('bad', 'notconv', 'Optimisation not converged', 'The geometry did not reach the convergence criteria.', 'steps');
        if ((kind === 'min' || kind === 'ts') && rec.conv !== false && oscillating(p.optSteps)) add('warn', 'osc', 'Energy oscillating in the last steps', 'The optimiser is going back and forth on a flat surface. A restart with a smaller step and computed force constants usually helps.', 'steps');
        else if (rec.conv === false && oscillating(p.optSteps)) rec.osc = true;

        // imaginary frequencies against the job type
        const nf = (p.freqs || []).length, imag = p.imaginaryFreqs || [];
        const hasFreq = nf > 0 || imag.length > 0;
        rec.hasFreq = hasFreq;
        const looksTS = kind === 'ts' || (kind === 'freq' && /(^|[^a-z])ts([^a-z]|$)/i.test(fileName.replace(/\.[^.]+$/, '')));
        rec.isTS = looksTS;
        if (hasFreq && !(rec.err && rec.err.code !== 'incomplete' && !nf)) {
            const list = imag.map(f => f.toFixed(1)).join(', ');
            if (looksTS) {
                if (imag.length === 0) add('bad', 'ts-none', 'No imaginary frequency', 'A transition state must have exactly one imaginary frequency; this structure is a minimum.', 'ts-none');
                else if (imag.length > 1) {
                    const small = imag.slice(1).every(f => Math.abs(f) < 50);
                    add(small ? 'warn' : 'bad', 'ts-many', `${imag.length} imaginary frequencies (${list} cm⁻¹)`, small ? 'The extra one is small and may be numerical noise, but a TS should have exactly one.' : 'This is a higher-order saddle point, not a transition state.', 'ts-many');
                } else if (Math.abs(imag[0]) < 100) add('warn', 'ts-small', `Small imaginary frequency (${list} cm⁻¹)`, 'Unusually small for a bond-forming/breaking TS: check that the mode is the reaction you intend (TS check below).');
                else add('ok', 'ts-one', `One imaginary frequency (${list} cm⁻¹)`, 'As expected for a transition state. Check that it moves the intended atoms (TS check below).');
            } else if (kind === 'min' || kind === 'freq') {
                if (imag.length) {
                    const real = imag.filter(f => Math.abs(f) >= 50);
                    if (real.length) add('bad', 'imag-min', `${imag.length} imaginary frequenc${imag.length === 1 ? 'y' : 'ies'} (${list} cm⁻¹)`, 'A minimum must have none: this is a saddle point. Push it along the mode and re-optimise.', 'imag-min');
                    else add('warn', 'imag-small', `Small imaginary frequenc${imag.length === 1 ? 'y' : 'ies'} (${list} cm⁻¹)`, 'Usually a methyl rotor or numerical noise from a loose optimisation or a coarse grid. Push along the mode and re-optimise with tighter criteria.', 'imag-min');
                } else add('ok', 'min-ok', 'No imaginary frequencies', 'As expected for a minimum.');
            }
        }
        // spin contamination (AQME QCORR: more than 10% off; singlets: after-annihilation value above 10% of the value before)
        if (p.spin && typeof p.spin.value === 'number' && typeof p.spin.ideal === 'number' && p.multiplicity) {
            const after = rec.s2 ? rec.s2.after : p.spin.value, ideal = p.spin.ideal;
            const bad = p.multiplicity === 1 ? (rec.s2 ? rec.s2.after > 0.1 * rec.s2.before && rec.s2.before > 0.05 : p.spin.value > 0.1) : Math.abs(after - ideal) > 0.1 * ideal;
            if (bad) add('warn', 'spin', `Spin contamination: ⟨S²⟩ = ${after.toFixed(4)}${rec.s2 ? ' after annihilation' : ''} (ideal ${ideal.toFixed(4)})`, p.multiplicity === 1 ? 'A singlet with spin density: a broken-symmetry (diradical) solution. Check whether a closed-shell or a triplet description is meant.' : 'More than 10% away from the pure-spin value: the energy may be unreliable. Compare with a restricted-open-shell calculation or another functional.');
        }
        // frequency job not at a stationary point (Gaussian prints NO in the table after the frequencies)
        if (rec.hasFreq && freqNotConverged(text, p.program)) add('warn', 'freq-noconv', 'Frequency job not at a stationary point', 'The convergence table after the frequencies has a NO: the geometry is not a true stationary point at this level (often a looser optimisation or a different grid). Re-optimise with computed force constants and smaller steps.', 'freq-noconv');
        // linear molecules need 3N-5 frequencies
        if (rec.hasFreq && (p.freqs || []).length && isLinear(rec.last) && (p.freqs || []).length === 3 * rec.last.length - 6) add('warn', 'linear', 'Linear molecule with the wrong number of frequencies', `A linear ${rec.last.length}-atom molecule has 3N-5 = ${3 * rec.last.length - 5} vibrations, but ${(p.freqs || []).length} were computed: the symmetry was not recognised.`, 'linear');
        if (kind === 'scan' && p.path && p.path.points && p.path.points.length > 2) {
            const e = p.path.points.map(q => q.energy), top = e.indexOf(Math.max(...e));
            if (top > 0 && top < e.length - 1 && p.path.points[top].atoms) add('info', 'scan-top', `Highest point: ${top + 1} of ${e.length}`, `${((e[top] - Math.min(...e)) * HARTREE_KCAL).toFixed(1)} kcal/mol above the lowest point: a TS guess. Write a TS search from it.`, 'ts-from-scan');
            else add('warn', 'scan-edge', 'The energy is highest at an end of the scan', 'There is no maximum inside the scan: extend it further to find the TS region.');
        }
        if (kind === 'irc' && p.path && p.path.points && p.path.points.length) {
            const e = p.path.points.map(q => q.energy);
            const top = e.indexOf(Math.max(...e));
            if (top === 0 || top === e.length - 1) add('warn', 'irc-top', 'The TS is not the highest point of the IRC', 'The energy rises towards one end: the IRC may not start from the right TS, or it needs more points.');
        }
        return finish(rec);
    }
    function finish(rec) {
        const sevs = rec.issues.map(i => i.sev);
        rec.status = sevs.includes('bad') ? 'bad' : sevs.includes('warn') ? 'warn' : 'ok';
        return rec;
    }

    // ------------------------------------------------------------------ the whole set
    const energyOf = r => (typeof r.p.sumElecThermalG === 'number' ? r.p.sumElecThermalG : r.p.elecEnergy);
    /** Adds the issues that need several logs; returns the records. */
    const stemOf = n => String(n || '').replace(/\.[^.]+$/, '').replace(/_(fix|freq|qrcF|qrcR|irc|scan|qst2|qst3|nebts|tsguess)$/, '');
    /** originals: optional Map of file stem -> original input text (.gjf/.com/.inp) */
    function checkSet(recs, originals) {
        recs.forEach(r => { r.issues = r.issues.filter(i => !i.set); r.dupOf = null; r.ircOf = null; r.tsIrc = null; r.input = null; });
        const add = (r, sev, code, title, detail, fix) => r.issues.push({ sev, code, title, detail: detail || '', fix: fix || null, set: true });
        // the original input, when it was added: does it match the log, and did the structure isomerize from it?
        recs.forEach(r => {
            const txt = originals && originals.get && originals.get(stemOf(r.fileName));
            const inp = txt ? parseInput(txt) : null;
            if (inp) {
                r.input = inp;
                const diff = [];
                if (r.p.charge !== null && r.p.charge !== undefined && inp.charge !== r.p.charge) diff.push(`charge ${inp.charge} in the input, ${r.p.charge} in the log`);
                if (r.p.multiplicity && inp.mult !== r.p.multiplicity) diff.push(`multiplicity ${inp.mult} in the input, ${r.p.multiplicity} in the log`);
                if (inp.atoms.length && r.last.length && (inp.atoms.length !== r.last.length || inp.atoms.some((a, i) => a.el !== r.last[i].el))) diff.push(inp.atoms.length !== r.last.length ? `${inp.atoms.length} atoms in the input, ${r.last.length} in the log` : 'the atoms are in a different order');
                if (diff.length) add(r, 'warn', 'input-mismatch', 'The log does not match its input file', diff.join('; ') + '. Check that the right input was added.');
            }
            // isomerization (AQME QCORR): bonds of the final structure against the input (or the first step)
            if ((r.kind === 'min' || r.kind === 'ts') && r.last.length) {
                const ref = inp && inp.atoms.length === r.last.length && inp.atoms.every((a, i) => a.el === r.last[i].el) ? inp.atoms : r.first;
                if (ref && ref.length === r.last.length) {
                    const a = aqmeBonds(ref), b = aqmeBonds(r.last);
                    let formed = [...b].filter(k => !a.has(k)), broken = [...a].filter(k => !b.has(k));
                    if (r.isTS) {   // the bonds the TS mode moves are allowed to change
                        const moving = new Set(modeBonds(r, 0, 0.3).slice(0, 3).map(o => o.i + '-' + o.j));
                        formed = formed.filter(k => !moving.has(k)); broken = broken.filter(k => !moving.has(k));
                    }
                    r.bondChange = { formed, broken, from: ref === r.first ? 'first step' : 'input' };
                    if (formed.length || broken.length) {
                        const txt = [formed.length ? 'formed ' + formed.map(k => pairText(r.last, k)).join(', ') : '', broken.length ? 'broken ' + broken.map(k => pairText(ref, k)).join(', ') : ''].filter(Boolean).join('; ');
                        add(r, r.isTS ? 'info' : 'warn', 'isomerized', r.isTS ? 'Bonds changed from the starting guess (besides the reacting bonds)' : 'Isomerized: bonds changed during the optimisation', `Compared with the ${r.bondChange.from}: ${txt}. The structure may have become a different species.`);
                    }
                }
            }
        });
        const geo = recs.filter(r => ['min', 'ts', 'freq'].includes(r.kind) && r.last.length && !(r.err && r.err.code !== 'incomplete'));
        // duplicates among minima: same atoms, energy within 0.25 kcal/mol, RMSD below 0.25 A
        const mins = geo.filter(r => !r.isTS && !r.err && typeof energyOf(r) === 'number');
        const EHG = r => [r.p.elecEnergy, r.p.sumElecThermalH, r.p.sumElecThermalG];
        for (let i = 0; i < mins.length; i++) for (let j = 0; j < i; j++) {
            const a = mins[i], b = mins[j];
            if (a.dupOf || composition(a.last) !== composition(b.last)) continue;
            // AQME QCORR: E, H and G all within 0.0001 Eh and rotational constants within 0.1 GHz
            const ea = EHG(a), eb = EHG(b);
            if (a.rot && b.rot && ea.every(Number.isFinite) && eb.every(Number.isFinite)) {
                const dmax = Math.max(...ea.map((v, k) => Math.abs(v - eb[k]))), dro = Math.hypot(...a.rot.map((v, k) => v - b.rot[k]));
                if (dmax < 1e-4 && dro < 0.1) { a.dupOf = b.id; add(a, 'warn', 'dup', `Duplicate of ${b.fileName}`, `E, H and G within ${(dmax * 1e4).toFixed(1)}×10⁻⁴ Eh and rotational constants within ${dro.toFixed(3)} GHz of the other file: the same conformer twice.`); }
                continue;
            }
            const dE = Math.abs(energyOf(a) - energyOf(b)) * HARTREE_KCAL;
            if (dE > 0.25) continue;
            const d = rmsd(a.last, b.last);
            if (d !== null && d < 0.25) { a.dupOf = b.id; add(a, 'warn', 'dup', `Duplicate of ${b.fileName}`, `Same structure (RMSD ${d.toFixed(2)} Å, ΔE ${dE.toFixed(2)} kcal/mol): counting both double-weights this conformer.`); }
        }
        // optimisations without a frequency job (in the same log or a separate one on the same geometry)
        geo.filter(r => (r.kind === 'min' || r.kind === 'ts') && !r.hasFreq).forEach(r => {
            const other = recs.find(o => o !== r && o.hasFreq && composition(o.last) === composition(r.last) && (rmsd(o.last, r.last) ?? 9) < 0.05);
            if (!other) add(r, 'warn', 'nofreq', 'No frequency calculation', `Without frequencies there is no proof that this is a ${r.kind === 'ts' ? 'transition state' : 'minimum'}, and no free energy.`, 'freq');
        });
        // IRCs: which TS they start from, and where their ends go
        const ircs = recs.filter(r => r.kind === 'irc' && r.p.path && r.p.path.points);
        const tss = geo.filter(r => r.isTS);
        ircs.forEach(irc => {
            const pts = irc.p.path.points;
            const ts0 = pts.reduce((m, q, k) => (q.energy > pts[m].energy ? k : m), 0);
            const tsGeo = irc.first.length ? irc.first : atomList(pts[ts0].atoms);
            const ts = tss.map(t => ({ t, d: rmsd(t.last, tsGeo) })).filter(o => o.d !== null && o.d < 0.15).sort((a, b) => a.d - b.d)[0];
            if (ts) { irc.ircOf = ts.t.id; ts.t.tsIrc = irc.id; }
            const ends = [pts[0], pts[pts.length - 1]].map(q => atomList(q.atoms)).filter(a => a.length);
            irc.ends = ends.map(e => {
                const bs = bondSet(e);
                const hit = geo.filter(m => !m.isTS && m.last.length === e.length && composition(m.last) === composition(e)).find(m => {
                    const mb = bondSet(m.last); if (mb.size !== bs.size) return false;
                    for (const k of bs) if (!mb.has(k)) return false;
                    return true;
                });
                return { atoms: e, match: hit ? hit.id : null };
            });
            if (ends.length === 2) {
                const miss = irc.ends.filter(e => !e.match).length;
                if (!miss) add(irc, 'ok', 'irc-ok', 'Both ends match loaded minima', irc.ends.map(e => recs.find(r => r.id === e.match).fileName).join(' ⇄ '));
                else add(irc, 'info', 'irc-ends', `${miss === 2 ? 'Neither end matches' : 'One end does not match'} a loaded minimum`, 'Compare by bonds with the optimised minima in this set. Optimise the IRC ends (or load the minima) to confirm the TS connects the intended species. Complexes split into separate molecules do not match single-molecule files.');
            }
        });
        tss.filter(t => !t.tsIrc && t.hasFreq && (t.p.imaginaryFreqs || []).length === 1).forEach(t => add(t, 'info', 'noirc', 'No IRC loaded for this TS', 'Optional: an IRC (or the QRC inputs below) confirms which minima this TS connects.'));
        // level-of-theory consistency, separately for geometry jobs and single points
        const groups = { geometry: geo, 'single point': recs.filter(r => r.kind === 'sp' && !r.err) };
        Object.entries(groups).forEach(([name, list]) => {
            if (list.length < 2) return;
            [['method', 'functional/method'], ['basis', 'basis set'], ['disp', 'dispersion'], ['solvent', 'solvent model'], ['grid', 'integration grid'], ['version', 'program version']].forEach(([k, txt]) => {
                const by = new Map();
                list.forEach(r => { const v = (r.level && r.level[k]) || '(none)'; if (!by.has(v)) by.set(v, []); by.get(v).push(r); });
                if (by.size < 2) return;
                const major = [...by.values()].sort((a, b) => b.length - a.length)[0];
                const majorVal = [...by.entries()].find(([, v]) => v === major)[0];
                list.filter(r => !major.includes(r)).forEach(r => add(r, 'warn', 'mixed-' + k, `Different ${txt} from the other ${name} jobs`, `This file: ${(r.level && r.level[k]) || '(none)'}; most others: ${majorVal}. Energies from different levels should not be compared in one profile.`));
            });
        });
        recs.forEach(r => { r.qcorr = qcorrType(r); finish(r); });
        return recs;
    }
    /** The AQME QCORR error type of a job (the name QCORR would sort it under). */
    function qcorrType(r) {
        const has = c => r.issues.some(i => i.code === c || i.code === 'err-' + c);
        if (r.p.program === 'Unknown' || has('format') || has('nogeom')) return 'no_data';
        if (has('basis')) return 'atomicbasiserror';
        if (has('scf')) return 'SCFerror';
        if (r.err) return 'not_specified';
        if (has('notconv')) return 'not_specified';
        if (r.kind === 'sp' || r.kind === 'prop') return has('spin') ? 'spin_contaminated' : 'sp_calc';
        if ((r.kind === 'min' || r.kind === 'ts') && !r.hasFreq) return 'no_freq';
        if (has('spin')) return 'spin_contaminated';
        if (has('dup')) return 'duplicate_calc';
        if (has('imag-min') || has('ts-many')) return 'extra_imag_freq';
        if (has('ts-none')) return 'ts_no_imag_freq';
        if (has('freq-noconv')) return 'freq_no_conv';
        if (has('linear')) return 'linear_mol_wrong';
        if (has('isomerized') && !r.isTS) return 'isomerization';
        return 'none';
    }

    // ------------------------------------------------------------------ transition-state check
    /**
     * Which atom pairs the imaginary mode moves most: [{i, j, d, change, bonded}] sorted by |change|.  change is the
     * difference in distance between the structure pushed +amp and -amp along the mode (largest atom move = amp, A).
     */
    function modeBonds(rec, modeIndex, amp) {
        const m = (rec.p.imaginaryModes || [])[modeIndex || 0];
        const at = rec.last;
        if (!m || !m.disp || m.disp.length !== at.length) return [];
        const v = m.disp, big = Math.max(...v.map(d => Math.hypot(d[0], d[1], d[2]))) || 1, s = (amp || 0.3) / big;
        const bonds = bondSet(at), out = [];
        const covR = el => (C() && C().covR ? C().covR(el) : 0.8);
        for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
            const dx = at[i].x - at[j].x, dy = at[i].y - at[j].y, dz = at[i].z - at[j].z;
            const d = Math.hypot(dx, dy, dz);
            if (d > (covR(at[i].el) + covR(at[j].el)) * 1.9 + 0.3) continue;
            const dp = Math.hypot(dx + s * (v[i][0] - v[j][0]), dy + s * (v[i][1] - v[j][1]), dz + s * (v[i][2] - v[j][2]));
            const dm = Math.hypot(dx - s * (v[i][0] - v[j][0]), dy - s * (v[i][1] - v[j][1]), dz - s * (v[i][2] - v[j][2]));
            out.push({ i, j, d, change: dp - dm, bonded: bonds.has(i + '-' + j), ratio: d / (covR(at[i].el) + covR(at[j].el)) });
        }
        return out.filter(o => !(at[o.i].el === 'H' && at[o.j].el === 'H')).sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 8);
    }
    /** Is the pair (i, j) (0-based) among the bonds the mode moves most?  {ok, rank, top} */
    function verifyBond(rec, i, j) {
        const list = modeBonds(rec, 0, 0.3);
        if (!list.length) return null;
        const k = list.findIndex(o => (o.i === i && o.j === j) || (o.i === j && o.j === i));
        const top = Math.abs(list[0].change) || 1;
        return { ok: k >= 0 && k < 3 && Math.abs(list[k].change) > 0.35 * top, rank: k < 0 ? null : k + 1, list };
    }

    Object.assign(JD, { check, checkSet, modeBonds, verifyBond, rmsd, composition, bondSet, aqmeBonds, parseInput, levelText, KIND_LABEL, energyOf, stemOf, _gaussianInput: gaussianInput, _orcaInput: orcaInput, _firstGeometry: firstGeometry, _levelOf: levelOf, _jobKind: jobKind });
    if (typeof module !== 'undefined' && module.exports) module.exports = JD;
})(typeof window !== 'undefined' ? window : globalThis);
