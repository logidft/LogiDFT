/*
 * LogiDFT - "Cluster files": scheduler job scripts and chained job sequences
 * (e.g. CREST Conformer Search -> TS Opt + Freq -> IRC -> Single Point).
 * Every file is written as text in the browser; LogiDFT never runs CREST,
 * Gaussian or ORCA. Pure functions (no DOM) so they can be unit-tested.
 *
 * The scripts are structure-checked only - they have not been run on a cluster.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});

    const I = () => NS.inputs;

    // Short Title-Case labels (the Job dropdown and the step list share these).
    const SHORT = {
        crest: 'CREST Conformer Search',
        sp: 'Single Point', opt: 'Opt', optfreq: 'Opt + Freq', freq: 'Freq',
        tsopt: 'TS Opt + Freq', freeze: 'Constrained Opt', scan: 'Relaxed Scan',
        irc: 'IRC', nmr: 'NMR (GIAO)', td: 'TD-DFT'
    };
    // one-line description shown under a step
    const DESC = {
        crest: 'conformer/rotamer ensemble',
        sp: 'energy on the optimised geometry', opt: 'geometry optimisation',
        optfreq: 'optimisation + frequencies', freq: 'frequencies at a fixed geometry',
        tsopt: 'transition-state optimisation + frequencies',
        freeze: 'optimisation with the selected coordinate held',
        scan: 'relaxed scan of the selected coordinate',
        irc: 'intrinsic reaction coordinate', nmr: 'NMR shieldings (GIAO)', td: 'TD-DFT excited states'
    };
    // short file-name key for each job
    const KEY = { crest: 'crest', sp: 'sp', opt: 'opt', optfreq: 'optfreq', freq: 'freq', tsopt: 'tsopt', freeze: 'freeze', scan: 'scan', irc: 'irc', nmr: 'nmr', td: 'td' };
    const OPT_JOBS = { opt: 1, optfreq: 1, tsopt: 1, freeze: 1, scan: 1 };   // produce a new geometry
    const NEEDS_OPT = { irc: 1, nmr: 1, td: 1 };                              // must follow an optimisation
    const CONSTRAINED = { tsopt: 1, freeze: 1, scan: 1 };                     // a CREST before one of these needs a constraint

    const SCHED = {
        slurm: 'SLURM', pbspro: 'PBS Pro', pbstorque: 'PBS / Torque', bash: 'Plain bash'
    };
    const CREST_METHODS = { gfn2: 'GFN2-xTB', gfnff: 'GFN-FF' };
    const CREST_VERSION = 'CREST 3.x';

    function safeName(s) { return (String(s == null ? '' : s).replace(/[^A-Za-z0-9_.-]/g, '_') || 'molecule'); }
    function pad2(n) { return (n < 10 ? '0' : '') + n; }
    function el(a) { return a.el || a.symbol || 'X'; }
    const f6 = v => Number(v).toFixed(6).padStart(12);
    function coordBlock(atoms) { return atoms.map(a => `${String(el(a)).padEnd(2)} ${f6(a.x)} ${f6(a.y)} ${f6(a.z)}`).join('\n'); }

    // ---- scheduler headers -------------------------------------------------
    // Blank optional fields (queue, account) are left out, never guessed.
    function header(cfg, jobname, outbase) {
        const n = Math.max(1, Math.floor(cfg.nproc || 8));
        const mem = Math.max(1, Math.floor(cfg.memGB || 16));
        const wt = String(cfg.walltime || '').trim();
        const q = String(cfg.queue || '').trim();
        const acc = String(cfg.account || '').trim();
        const L = ['#!/bin/bash'];
        if (cfg.scheduler === 'slurm') {
            L.push(`#SBATCH --job-name=${jobname}`);
            if (q) L.push(`#SBATCH --partition=${q}`);
            L.push(`#SBATCH --cpus-per-task=${n}`, `#SBATCH --mem=${mem}gb`);
            if (wt) L.push(`#SBATCH --time=${wt}`);
            if (acc) L.push(`#SBATCH --account=${acc}`);
            L.push(`#SBATCH --output=${outbase}-%j.out`, '', 'cd $SLURM_SUBMIT_DIR');
        } else if (cfg.scheduler === 'pbspro') {
            L.push(`#PBS -N ${jobname}`);
            if (q) L.push(`#PBS -q ${q}`);
            L.push(`#PBS -l select=1:ncpus=${n}:mem=${mem}gb`);
            if (wt) L.push(`#PBS -l walltime=${wt}`);
            if (acc) L.push(`#PBS -A ${acc}`);
            L.push(`#PBS -o ${outbase}.o`, `#PBS -e ${outbase}.e`, '', 'cd $PBS_O_WORKDIR');
        } else if (cfg.scheduler === 'pbstorque') {
            L.push(`#PBS -N ${jobname}`);
            if (q) L.push(`#PBS -q ${q}`);
            L.push(`#PBS -l nodes=1:ppn=${n}`, `#PBS -l mem=${mem}gb`);
            if (wt) L.push(`#PBS -l walltime=${wt}`);
            if (acc) L.push(`#PBS -A ${acc}`);
            L.push(`#PBS -o ${outbase}.o`, `#PBS -e ${outbase}.e`, '', 'cd $PBS_O_WORKDIR');
        } else {
            L.push('set -e');   // plain bash
        }
        const mods = String(cfg.modules || '').replace(/\r/g, '').split('\n').map(s => s.trimEnd()).filter(s => s.length);
        if (mods.length) { L.push(''); L.push('# --- modules / environment (edit for your site) ---'); mods.forEach(m => L.push(m)); }
        return L;
    }

    // Gaussian: write the final geometry of a log to <base>.xyz (last Standard orientation).
    // awk only, no Open Babel / formchk. The checkpoint (%oldchk, kept in the submit dir) is
    // the primary hand-off; this xyz is a scratch-independent fallback and for inspection.
    function gaussianXyzAwk(logfile, xyzfile) {
        const SYM = 'X H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn';
        return `awk 'BEGIN{split("${SYM}",S," ")}
/Standard orientation/{g=1;d=0;n=0;delete A;next}
g&&/----/{d++; if(d==3){g=0}; next}
g&&d==2{n++; A[n]=S[$2+1]" "$4" "$5" "$6}
END{if(n>0){print n; print "final geometry (from ${logfile})"; for(i=1;i<=n;i++) print A[i]}}' ${logfile} > ${xyzfile}`;
    }

    // CREST command line (CREST 3.x CLI).
    function crestCmd(cfg, step, withConstraints) {
        const q = Math.round(cfg.charge || 0), uhf = Math.max(0, Math.round((cfg.mult || 1) - 1));
        const method = step.crestMethod === 'gfnff' ? '--gfnff' : '--gfn2';
        const ewin = Number(step.ewin); const ew = isFinite(ewin) && ewin > 0 ? ewin : 6.0;
        const thr = Math.max(1, Math.floor(step.threads || cfg.nproc || 8));
        const parts = ['crest', 'mol.xyz', method];
        const alpb = step.alpb && step.alpb !== 'none' ? crestSolvent(step.alpb) : null;
        if (alpb) parts.push(`--alpb ${alpb}`);
        parts.push(`--chrg ${q}`, `--uhf ${uhf}`, `--ewin ${ew.toFixed(1)}`, `-T ${thr}`);
        if (withConstraints) parts.push('--cinp constraints.inp');
        return parts.join(' ');
    }
    // map a LogiDFT solvent key to an ALPB solvent name; null if not available
    function crestSolvent(key) {
        const m = { water: 'water', dmso: 'dmso', mecn: 'acetonitrile', meoh: 'methanol', dcm: 'dichloromethane', thf: 'thf', tol: 'toluene', chcl3: 'chcl3', acetone: 'acetone', dmf: 'dmf' };
        return m[key] || null;
    }
    // xtb/CREST constraint file from the selected coordinate (1-based atom numbers).
    function constraintsFile(coord) {
        const idx = coord.atoms.map(i => i + 1);
        const L = ['$constrain', '  force constant=0.5'];
        if (coord.type === 'bond') L.push(`  distance: ${idx[0]}, ${idx[1]}, ${Number(coord.value).toFixed(4)}`);
        else if (coord.type === 'angle') L.push(`  angle: ${idx[0]}, ${idx[1]}, ${idx[2]}, ${Number(coord.value).toFixed(2)}`);
        else if (coord.type === 'dihedral') L.push(`  dihedral: ${idx[0]}, ${idx[1]}, ${idx[2]}, ${idx[3]}, ${Number(coord.value).toFixed(2)}`);
        L.push('$end', '');
        return L.join('\n');
    }

    // ---- validation --------------------------------------------------------
    function validate(cfg) {
        const errs = [];
        const steps = cfg.steps || [];
        const num = (v, label) => { if (v === '' || v === null || v === undefined || !isFinite(Number(v))) errs.push(`${label} must be a number.`); };
        num(cfg.charge, 'Charge'); num(cfg.mult, 'Multiplicity'); num(cfg.nproc, 'Cores'); num(cfg.memGB, 'Memory');
        if (cfg.scheduler !== 'bash' && cfg.walltime && !/^\d{1,3}:\d{2}:\d{2}$/.test(String(cfg.walltime).trim()))
            errs.push('Walltime must look like HH:MM:SS (e.g. 48:00:00).');
        if (!cfg.sequence) return errs;
        if (!steps.length) { errs.push('Add at least one job to the sequence.'); return errs; }
        const crestCount = steps.filter(s => s.job === 'crest').length;
        if (crestCount > 1) errs.push('Only one CREST Conformer Search is allowed.');
        if (crestCount === 1 && steps[0].job !== 'crest') errs.push('CREST Conformer Search can only be step 1.');
        let seenOpt = false, seenTsOpt = false;
        steps.forEach((s, i) => {
            if (OPT_JOBS[s.job]) { seenOpt = true; if (s.job === 'tsopt') seenTsOpt = true; }
            if (NEEDS_OPT[s.job] && !seenOpt) errs.push(`Step ${i + 1} (${SHORT[s.job]}) must come after an optimisation step.`);
            if (s.job === 'irc' && !seenTsOpt) errs.push(`Step ${i + 1} (IRC) needs a TS Opt + Freq before it.`);
        });
        // two identical Single Point steps
        const spSig = steps.filter(s => s.job === 'sp').map(s => [s.functional, s.basis, s.dispersion, s.solvent, s.solvModel].join('|'));
        if (new Set(spSig).size !== spSig.length) errs.push('Two Single Point steps have identical settings; change or remove one.');
        // CREST before a TS / constrained job needs the atom constraint selection
        if (crestCount === 1 && steps[1] && CONSTRAINED[steps[1].job]) {
            const co = cfg.coord;
            if (!(co && co.atoms && co.atoms.length))
                errs.push('CREST before a TS / constrained job needs a bond, angle or dihedral selected in the 3D view — an unconstrained CREST run on a transition state collapses it to a minimum.');
        }
        return errs;
    }

    // ---- one QM step -> {input or template, jobBody lines, isOpt} ----------
    function qmStep(cfg, step, filebase, jobname, fromCrest, sourceName, atoms) {
        const Inp = I();
        const ext = cfg.program === 'orca' ? 'inp' : 'gjf';
        const opts = {
            program: cfg.program, job: step.job,
            functional: step.functional, basis: step.basis, dispersion: step.dispersion,
            solvent: step.solvent, solvModel: step.solvModel, reference: step.reference || 'auto',
            ecp: step.ecp || 'none', nbo: !!step.nbo, extra: step.extra || '',
            nstates: step.nstates, ircPoints: step.ircPoints, coord: step.coord || cfg.coord,
            brokenSym: !!step.brokenSym,
            charge: cfg.charge, mult: cfg.mult, nproc: cfg.nproc, memGB: cfg.memGB,
            name: filebase, title: `${safeName(cfg.name)} | ${SHORT[step.job]}`, ext: ext,
            fromCheck: (!fromCrest && sourceName) ? sourceName : ''
        };
        const built = Inp.buildInput(opts, atoms);
        const warnings = built.warnings || [];
        const files = [];
        const run = [];
        const isGauss = cfg.program !== 'orca';
        const exe = isGauss ? 'g16' : 'orca';
        run.push('', '# --- edit this line for your site ---');
        if (fromCrest) {
            // template with a @@COORDS@@ placeholder; the job fills it from the lowest CREST conformer
            const tpl = built.text.replace(coordBlock(atoms), '@@COORDS@@');
            files.push({ name: `${filebase}.${ext}.tpl`, text: tpl });
            run.push(`${isGauss ? 'GAUSSIAN' : 'ORCA'}="${exe}"`, '',
                '# lowest-energy conformer (first structure) from CREST',
                'N=$(head -1 crest_conformers.xyz)',
                `awk -v n="$N" 'NR>=3 && NR<=n+2' crest_conformers.xyz > ${filebase}_geom.xyz`,
                `awk -v f=${filebase}_geom.xyz 'BEGIN{while((getline l < f)>0) c=c l ORS} /@@COORDS@@/{printf "%s",c; next} {print}' ${filebase}.${ext}.tpl > ${filebase}.${ext}`);
            if (isGauss) run.push(`$GAUSSIAN < ${filebase}.gjf > ${filebase}.log`);
            else run.push(`$ORCA ${filebase}.inp > ${filebase}.out`);
        } else {
            files.push({ name: `${filebase}.${ext}`, text: built.text });
            run.push(`${isGauss ? 'GAUSSIAN' : 'ORCA'}="${exe}"`, '');
            if (isGauss) run.push(`$GAUSSIAN < ${filebase}.gjf > ${filebase}.log`);
            else run.push(`$ORCA ${filebase}.inp > ${filebase}.out`);
        }
        // write the final geometry to xyz so later steps work even if scratch is cleaned
        if (OPT_JOBS[step.job]) {
            if (isGauss) run.push('', '# final geometry -> xyz (fallback; the checkpoint is the primary hand-off)', gaussianXyzAwk(`${filebase}.log`, `${filebase}.xyz`));
            else run.push('', `# ORCA writes ${filebase}.xyz automatically after the optimisation`);
        }
        return { files, run, warnings };
    }

    // ---- single-job mode: combine the QM steps into one input --------------
    // Gaussian uses --Link1--, ORCA uses $new_job. Geometry is handed forward
    // sequentially (each step starts from the previous step's final geometry).
    function buildCombined(cfg, qmSteps, atoms, fromCrest) {
        const Inp = I();
        const ext = cfg.program === 'orca' ? 'inp' : 'gjf';
        const sep = cfg.program === 'orca' ? '\n$new_job\n' : '\n--Link1--\n';
        const base = safeName(cfg.name);
        const warnings = [];
        const sections = qmSteps.map((step, i) => {
            const opts = {
                program: cfg.program, job: step.job, functional: step.functional, basis: step.basis, dispersion: step.dispersion,
                solvent: step.solvent, solvModel: step.solvModel, reference: step.reference || 'auto', ecp: step.ecp || 'none',
                nbo: !!step.nbo, extra: step.extra || '', nstates: step.nstates, ircPoints: step.ircPoints, coord: step.coord || cfg.coord, brokenSym: !!step.brokenSym,
                charge: cfg.charge, mult: cfg.mult, nproc: cfg.nproc, memGB: cfg.memGB,
                name: 'all', title: `${base} | ${SHORT[step.job]}`, ext: ext, fromCheck: i === 0 ? '' : 'all'
            };
            const built = Inp.buildInput(opts, atoms);
            (built.warnings || []).forEach(w => warnings.push(`${SHORT[step.job]}: ${w}`));
            return built.text.replace(/\n+$/, '');
        });
        let text = sections.join(sep) + '\n';
        let isTpl = false;
        if (fromCrest) { text = text.replace(coordBlock(atoms), '@@COORDS@@'); isTpl = true; }
        return { text: text, ext: ext, name: `all.${ext}${isTpl ? '.tpl' : ''}`, isTpl: isTpl, warnings: warnings };
    }
    function buildSingleJob(cfg, atoms, base, files, warnings) {
        const steps = (cfg.steps || []).filter(Boolean);
        const crest = steps[0] && steps[0].job === 'crest' ? steps[0] : null;
        const qmSteps = crest ? steps.slice(1) : steps;
        const ext = cfg.program === 'orca' ? 'inp' : 'gjf';
        const comb = buildCombined(cfg, qmSteps, atoms, !!crest);
        comb.warnings.forEach(w => warnings.push(w));
        files.push({ name: comb.name, text: comb.text });
        const nextConstrained = crest && qmSteps[0] && CONSTRAINED[qmSteps[0].job];
        const haveCoord = cfg.coord && cfg.coord.atoms && cfg.coord.atoms.length;
        const withC = !!(nextConstrained && haveCoord);
        if (withC) files.push({ name: 'constraints.inp', text: constraintsFile(cfg.coord) });
        const isGauss = cfg.program !== 'orca';
        const L = header(cfg, base, 'run');
        if (cfg.scheduler !== 'bash') L.push('', 'set -e            # stop at the first failed step');
        L.push('', '# --- edit these lines for your site ---');
        if (crest) L.push('CREST="crest"');
        L.push(`${isGauss ? 'GAUSSIAN' : 'ORCA'}="${isGauss ? 'g16' : 'orca'}"`, '');
        if (crest) {
            L.push('# 1) CREST conformer search on mol.xyz',
                crestCmd(cfg, crest, withC).replace(/^crest /, '$CREST '), '',
                '# 2) lowest conformer -> fill the combined input',
                'N=$(head -1 crest_conformers.xyz)',
                `awk -v n="$N" 'NR>=3 && NR<=n+2' crest_conformers.xyz > geom.xyz`,
                `awk -v f=geom.xyz 'BEGIN{while((getline l < f)>0) c=c l ORS} /@@COORDS@@/{printf "%s",c; next} {print}' all.${ext}.tpl > all.${ext}`, '',
                `# 3) all QM steps in one run (${isGauss ? '--Link1--' : '$new_job'})`);
        } else {
            L.push(`# all QM steps in one run (${isGauss ? '--Link1--' : '$new_job'})`);
        }
        if (isGauss) L.push('$GAUSSIAN all.gjf');
        else L.push('$ORCA all.inp > all.out');
        L.push('', 'echo "all steps finished"', '');
        files.push({ name: 'run.job', text: L.join('\n') + '\n' });
        return { mainFile: 'run.job' };
    }

    // ---- build everything --------------------------------------------------
    /**
     * cfg: {program, scheduler, queue, walltime, account, modules, charge, mult, nproc, memGB,
     *       name, genScript, sequence, separate, coord, steps:[{job, ...}], mainIndex}
     * atoms: [{el,x,y,z}] (the Builder geometry)
     * -> {files:[{name,text}], warnings, errors, mainFile}
     */
    function buildCluster(cfg, atoms) {
        const errors = validate(cfg);
        const warnings = [];
        const files = [];
        const base = safeName(cfg.name);
        const bash = cfg.scheduler === 'bash';
        atoms = atoms || [];

        // initial geometry
        const q = Math.round(cfg.charge || 0), mult = Math.max(1, Math.round(cfg.mult || 1));
        files.push({ name: 'mol.xyz', text: `${atoms.length}\ncharge ${q} multiplicity ${mult}\n${coordBlock(atoms)}\n` });

        const steps = (cfg.sequence ? cfg.steps : [cfg.steps[cfg.mainIndex] || cfg.steps[0]]).filter(Boolean);

        // single-job mode: one run.job that runs every step in sequence (one submission)
        if (cfg.sequence && cfg.submission === 'single' && steps.length) {
            const r = buildSingleJob(cfg, atoms, base, files, warnings);
            files.push({ name: 'README.txt', text: readme(cfg, steps, files, warnings) });
            return { files, warnings, errors, mainFile: r.mainFile };
        }

        const jobFiles = [];          // {file, key} for submit_all / run_all, in order
        let sourceName = '';          // last optimisation's base name (checkpoint/xyz hand-off)
        let crestPending = false;     // a CREST step produced crest_conformers.xyz for the next QM step

        steps.forEach((step, i) => {
            const n = pad2(i + 1);
            const key = KEY[step.job] || 'job';
            const filebase = `${n}_${key}`;
            const jobname = `${base}_${key}`;
            const outbase = filebase;

            if (step.job === 'crest') {
                const nextConstrained = steps[i + 1] && CONSTRAINED[steps[i + 1].job];
                const haveCoord = cfg.coord && cfg.coord.atoms && cfg.coord.atoms.length;
                const withC = !!(nextConstrained && haveCoord);
                const L = header(cfg, jobname, outbase);
                L.push('', `# ${CREST_VERSION} CLI. LogiDFT does not run CREST; this script was not run on a cluster.`,
                    '# --- edit this line for your site ---', 'CREST="crest"', '',
                    crestCmd(cfg, step, withC).replace(/^crest /, '$CREST '));
                const text = L.join('\n') + '\n';
                files.push({ name: `${filebase}.job`, text });
                if (withC) files.push({ name: 'constraints.inp', text: constraintsFile(cfg.coord) });
                jobFiles.push({ file: `${filebase}.job`, step: 'crest' });
                crestPending = true;
                return;
            }

            // QM step
            const fromCrest = crestPending;
            const src = fromCrest ? '' : (i === 0 ? '' : sourceName);
            const out = qmStep(cfg, step, filebase, jobname, fromCrest, src, atoms);
            out.warnings.forEach(w => warnings.push(`${SHORT[step.job]} (step ${i + 1}): ${w}`));
            const L = header(cfg, jobname, outbase).concat(out.run);
            const text = L.join('\n') + '\n';
            files.push({ name: `${filebase}.job`, text });
            out.files.forEach(ff => files.push(ff));
            jobFiles.push({ file: `${filebase}.job`, step: step.job });
            crestPending = false;
            if (OPT_JOBS[step.job]) sourceName = filebase;
        });

        // submit_all.sh / run_all.sh (only when there is more than one job to chain)
        if (jobFiles.length >= 2) {
            if (!bash) files.push({ name: 'submit_all.sh', text: submitAll(cfg, jobFiles) });
            else files.push({ name: 'run_all.sh', text: runAll(cfg, jobFiles) });
        }

        files.push({ name: 'README.txt', text: readme(cfg, steps, files, warnings) });

        const mainIdx = cfg.sequence ? (cfg.mainIndex || 0) : 0;
        const mainStep = steps[Math.min(mainIdx, steps.length - 1)] || steps[0];
        const mainKey = mainStep ? KEY[mainStep.job] : 'job';
        const mainBase = cfg.sequence ? `${pad2(Math.min(mainIdx, steps.length - 1) + 1)}_${mainKey}` : `${pad2(1)}_${mainKey}`;
        const mainFile = (files.find(ff => ff.name === `${mainBase}.${cfg.program === 'orca' ? 'inp' : 'gjf'}`)
            || files.find(ff => ff.name === `${mainBase}.${cfg.program === 'orca' ? 'inp' : 'gjf'}.tpl`)
            || files[0]).name;

        return { files, warnings, errors, mainFile };
    }

    function submitAll(cfg, jobFiles) {
        const slurm = cfg.scheduler === 'slurm';
        const L = ['#!/bin/bash',
            '# submit_all.sh - chains every step; each starts only after the',
            '# previous one finishes with exit code 0 (dependency=afterok).',
            'set -e', ''];
        jobFiles.forEach((jf, i) => {
            const id = `ID${i + 1}`;
            if (slurm) {
                if (i === 0) L.push(`${id}=$(sbatch --parsable ${jf.file})`);
                else L.push(`${id}=$(sbatch --parsable --dependency=afterok:$ID${i} ${jf.file})`);
            } else {
                if (i === 0) L.push(`${id}=$(qsub ${jf.file})`);
                else L.push(`${id}=$(qsub -W depend=afterok:$ID${i} ${jf.file})`);
            }
        });
        L.push('', `echo "submitted: ${jobFiles.map((_, i) => '$ID' + (i + 1)).join(' ')}"`, '');
        return L.join('\n');
    }
    function runAll(cfg, jobFiles) {
        const L = ['#!/bin/bash',
            '# run_all.sh - runs every step in order on this machine and stops',
            '# at the first failure (set -e). No scheduler is used.',
            'set -e', ''];
        const mods = String(cfg.modules || '').replace(/\r/g, '').split('\n').map(s => s.trimEnd()).filter(s => s.length);
        if (mods.length) { L.push('# --- modules / environment (edit for your site) ---'); mods.forEach(m => L.push(m)); L.push(''); }
        jobFiles.forEach(jf => L.push(`echo "=== ${jf.file} ==="`, `bash ${jf.file}`));
        L.push('', 'echo "all steps finished"', '');
        return L.join('\n');
    }

    function readme(cfg, steps, files, warnings) {
        const L = [];
        L.push('LogiDFT - Cluster files', '=======================', '',
            'These files were written in your browser by LogiDFT. LogiDFT never runs',
            'CREST, Gaussian or ORCA; the scripts are structure-checked only and have',
            'NOT been run on a cluster. Read them and edit the marked lines before use.', '');
        L.push('Program          : ' + (cfg.program === 'orca' ? 'ORCA 5/6' : 'Gaussian 16'));
        L.push('Scheduler        : ' + (SCHED[cfg.scheduler] || cfg.scheduler));
        if (cfg.sequence) L.push('Submission        : ' + (cfg.submission === 'single'
            ? 'single job - every step runs inside run.job (submit once: qsub run.job). The QM steps are combined into one input (' + (cfg.program === 'orca' ? 'ORCA $new_job' : 'Gaussian --Link1--') + '); each step starts from the previous step\'s final geometry, so order the steps accordingly.'
            : 'chained jobs - one .job per step, submitted with submit_all.sh and chained with afterok.'));
        L.push('Cores / Memory   : ' + Math.max(1, Math.floor(cfg.nproc || 8)) + ' cores, ' + Math.max(1, Math.floor(cfg.memGB || 16)) + ' GB (per job)');
        if (cfg.scheduler !== 'bash') L.push('Walltime per job : ' + (String(cfg.walltime || '').trim() || '(not set)'));
        L.push('Queue/partition  : ' + (String(cfg.queue || '').trim() || '(blank)'));
        L.push('Account/project  : ' + (String(cfg.account || '').trim() || '(blank)'));
        L.push('Charge / Mult    : ' + Math.round(cfg.charge || 0) + ' / ' + Math.max(1, Math.round(cfg.mult || 1)));
        L.push('');
        L.push('Run order', '---------');
        steps.forEach((s, i) => {
            let line = '  ' + pad2(i + 1) + '. ' + SHORT[s.job] + '  -  ' + DESC[s.job];
            if (s.job === 'crest') line += ' (' + (CREST_METHODS[s.crestMethod] || 'GFN2-xTB') + ', ewin ' + (Number(s.ewin) > 0 ? Number(s.ewin).toFixed(1) : '6.0') + ' kcal/mol, ' + CREST_VERSION + ')';
            else if (s.functional) line += ' (' + s.functional + '/' + s.basis + ')';
            L.push(line);
        });
        L.push('');
        L.push('Geometry hand-off', '-----------------',
            '  - CREST runs on mol.xyz; the next job takes the first (lowest-energy)',
            '    structure of crest_conformers.xyz via a short awk in its .job, filling',
            '    the @@COORDS@@ placeholder in the .' + (cfg.program === 'orca' ? 'inp' : 'gjf') + '.tpl template.',
            cfg.program === 'orca'
                ? '  - Between QM steps ORCA reads the previous step\'s .xyz (written after Opt).'
                : '  - Between QM steps Gaussian reads the previous step\'s checkpoint (%oldchk,',
            cfg.program === 'orca' ? '' : '    Geom=Check Guess=Read); each Opt job also writes <name>.xyz (awk on the',
            cfg.program === 'orca' ? '' : '    last Standard orientation) as a scratch-independent fallback.',
            '  - A Freq / SP / NMR / TD-DFT / IRC step reads the last optimisation\'s geometry.');
        L.push('');
        L.push('Files to edit before running', '----------------------------',
            '  - The executable line in every .job (GAUSSIAN="g16" / ORCA="orca" / CREST="crest").',
            '  - Module / environment lines (left blank here).',
            cfg.scheduler === 'bash' ? '  - run_all.sh runs the steps in order on this machine.' : '  - Queue/partition and account/project headers if your cluster needs them.');
        L.push('');
        L.push('What to check in the output', '---------------------------',
            '  - Each job terminated normally before the next one starts (afterok handles this).',
            '  - An optimisation converged; a TS has exactly one imaginary frequency that',
            '    moves the intended bond; an IRC connects the expected minima.');
        if (warnings.length) { L.push('', 'Warnings', '--------'); warnings.forEach(w => L.push('  - ' + w)); }
        L.push('');
        L.push('Defaults used (change in the panel):',
            '  Scheduler default PBS Pro for Gaussian / SLURM for ORCA; CREST ' + CREST_VERSION + ', GFN2-xTB, window 6.0 kcal/mol;',
            '  Gaussian call g16 < input.gjf > input.log; module lines blank.');
        L.push('');
        return L.join('\n').replace(/\n{3,}/g, '\n\n');
    }

    // migrate the old "also write a single point (name_sp)" tick into a Single Point step
    function spStepFrom(exp) {
        if (!exp || !exp.spOn) return null;
        return {
            job: 'sp', functional: exp.spFn || 'm062x', basis: exp.spBasis || 'def2tzvp', reference: exp.reference || 'auto',
            dispersion: 'none', brokenSym: false, solvent: (exp.spSolv && exp.spSolv !== 'same') ? exp.spSolv : (exp.solvent || 'none'),
            solvModel: exp.solvModel || 'smd', ecp: 'none', nbo: false, extra: '', nstates: 10, ircPoints: 50
        };
    }

    NS.cluster = { buildCluster, validate, spStepFrom, SHORT, DESC, KEY, SCHED, CREST_METHODS, OPT_JOBS, NEEDS_OPT, CONSTRAINED };
    if (typeof module !== 'undefined' && module.exports) module.exports = NS.cluster;
})(typeof window !== 'undefined' ? window : globalThis);
