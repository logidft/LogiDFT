/*
 * Tests for the Cluster-files generator (js/logidft/cluster.js).
 * Run:  node --test tests/inputs-cluster.test.js
 *
 * The scheduler scripts are structure-checked only; they have not been run on a
 * cluster, CREST, Gaussian or ORCA.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const BASE = path.join(__dirname, '..', 'js', 'logidft');
for (const f of ['data.js', 'chem.js', 'inputs.js', 'analysis.js', 'cluster.js']) require(path.join(BASE, f));
const NS = globalThis.LogiDFT;
const CL = NS.cluster, I = NS.inputs;

const ATOMS = [
  { el: 'C', x: 0, y: 0, z: 0 }, { el: 'O', x: 1.21, y: 0, z: 0 },
  { el: 'H', x: -0.6, y: 0.9, z: 0 }, { el: 'H', x: -0.6, y: -0.9, z: 0 }
];
const base = (over) => Object.assign({
  program: 'gaussian', scheduler: 'pbspro', queue: '', walltime: '48:00:00', account: '', modules: '',
  charge: 0, mult: 1, nproc: 8, memGB: 16, name: 'molecule', genScript: true, sequence: true, separate: false,
  coord: { type: 'bond', atoms: [0, 1], value: 1.8 }, mainIndex: 1,
  steps: [
    { job: 'crest', crestMethod: 'gfn2', ewin: 6, alpb: 'none', threads: 8 },
    { job: 'tsopt', functional: 'b3lyp', basis: 'def2svp', dispersion: 'd3bj', solvent: 'none', solvModel: 'smd' },
    { job: 'irc', functional: 'b3lyp', basis: 'def2svp', dispersion: 'd3bj', solvent: 'none', solvModel: 'smd', ircPoints: 50 },
    { job: 'sp', functional: 'm062x', basis: 'def2tzvp', dispersion: 'none', solvent: 'none', solvModel: 'smd' }
  ]
}, over);
const names = r => r.files.map(f => f.name);
const get = (r, n) => (r.files.find(f => f.name === n) || {}).text || '';

test('file set for a CREST -> TS -> IRC -> SP sequence', () => {
  const r = CL.buildCluster(base(), ATOMS);
  assert.deepStrictEqual(r.errors, []);
  for (const n of ['mol.xyz', '01_crest.job', 'constraints.inp', '02_tsopt.job', '02_tsopt.gjf.tpl', '03_irc.job', '03_irc.gjf', '04_sp.job', '04_sp.gjf', 'submit_all.sh', 'README.txt'])
    assert.ok(names(r).includes(n), 'missing ' + n);
});

test('SLURM dependency lines', () => {
  const r = CL.buildCluster(base({ scheduler: 'slurm' }), ATOMS);
  const s = get(r, 'submit_all.sh');
  assert.match(s, /ID1=\$\(sbatch --parsable 01_crest\.job\)/);
  assert.match(s, /ID2=\$\(sbatch --parsable --dependency=afterok:\$ID1 02_tsopt\.job\)/);
  assert.match(get(r, '02_tsopt.job'), /#SBATCH --cpus-per-task=8/);
});

test('PBS Pro dependency lines', () => {
  const r = CL.buildCluster(base({ scheduler: 'pbspro' }), ATOMS);
  const s = get(r, 'submit_all.sh');
  assert.match(s, /ID1=\$\(qsub 01_crest\.job\)/);
  assert.match(s, /ID2=\$\(qsub -W depend=afterok:\$ID1 02_tsopt\.job\)/);
  assert.match(get(r, '02_tsopt.job'), /#PBS -l select=1:ncpus=8:mem=16gb/);
});

test('plain bash writes run_all.sh, not .job / submit_all', () => {
  const r = CL.buildCluster(base({ scheduler: 'bash' }), ATOMS);
  assert.ok(names(r).includes('run_all.sh'));
  assert.ok(!names(r).includes('submit_all.sh'));
  assert.match(get(r, 'run_all.sh'), /set -e/);
});

test('@@COORDS@@ placeholder present exactly once in the CREST-fed template', () => {
  const r = CL.buildCluster(base(), ATOMS);
  const tpl = get(r, '02_tsopt.gjf.tpl');
  assert.strictEqual((tpl.match(/@@COORDS@@/g) || []).length, 1);
  assert.ok(!/@@COORDS@@/.test(get(r, '03_irc.gjf')));
});

test('geometry hand-off: IRC and SP read the TS optimisation (not the IRC)', () => {
  const r = CL.buildCluster(base(), ATOMS);
  assert.match(get(r, '03_irc.gjf'), /%oldchk=02_tsopt\.chk/);
  assert.match(get(r, '03_irc.gjf'), /geom=check/);
  assert.match(get(r, '04_sp.gjf'), /%oldchk=02_tsopt\.chk/);   // SP on the TS geometry, not the IRC
});

test('constraints.inp only for a CREST before a TS / constrained job', () => {
  const withTs = CL.buildCluster(base(), ATOMS);
  assert.ok(names(withTs).includes('constraints.inp'));
  assert.match(get(withTs, 'constraints.inp'), /\$constrain[\s\S]*distance: 1, 2,/);
  // CREST before a plain Opt: no constraint file
  const noTs = CL.buildCluster(base({
    steps: [{ job: 'crest', crestMethod: 'gfn2', ewin: 6, alpb: 'none', threads: 8 }, { job: 'opt', functional: 'b3lyp', basis: 'def2svp' }], mainIndex: 1
  }), ATOMS);
  assert.ok(!names(noTs).includes('constraints.inp'));
});

test('validation: IRC needs a TS; one CREST at step 1; duplicate SP; CREST-before-TS needs a constraint', () => {
  assert.ok(CL.buildCluster(base({ steps: [{ job: 'irc', functional: 'b3lyp', basis: 'def2svp' }], mainIndex: 0 }), ATOMS).errors.some(e => /IRC/.test(e)));
  assert.ok(CL.buildCluster(base({ steps: [{ job: 'opt', functional: 'b3lyp', basis: 'def2svp' }, { job: 'crest' }], mainIndex: 0 }), ATOMS).errors.some(e => /CREST/.test(e)));
  const dupSp = base({ steps: [{ job: 'sp', functional: 'b3lyp', basis: 'def2svp', dispersion: 'none', solvent: 'none', solvModel: 'smd' }, { job: 'sp', functional: 'b3lyp', basis: 'def2svp', dispersion: 'none', solvent: 'none', solvModel: 'smd' }], mainIndex: 0 });
  assert.ok(CL.buildCluster(dupSp, ATOMS).errors.some(e => /identical/i.test(e)));
  assert.ok(CL.buildCluster(base({ coord: null }), ATOMS).errors.some(e => /constrain|collapse/i.test(e)));
});

test('validation: numbers must be numbers', () => {
  assert.ok(CL.buildCluster(base({ charge: 'x' }), ATOMS).errors.some(e => /Charge/.test(e)));
  assert.ok(CL.buildCluster(base({ walltime: 'later' }), ATOMS).errors.some(e => /Walltime/.test(e)));
});

test('migrate an old spOn setting into a Single Point step', () => {
  const sp = CL.spStepFrom({ spOn: true, spFn: 'wb97xd', spBasis: 'def2tzvp', solvent: 'tol', solvModel: 'smd', spSolv: 'same' });
  assert.strictEqual(sp.job, 'sp');
  assert.strictEqual(sp.functional, 'wb97xd');
  assert.strictEqual(sp.basis, 'def2tzvp');
  assert.strictEqual(sp.solvent, 'tol');
  assert.strictEqual(CL.spStepFrom({ spOn: false }), null);
});

test('ORCA hand-off goes through an xyz file', () => {
  const r = CL.buildCluster(base({ program: 'orca', coord: null, steps: [{ job: 'optfreq', functional: 'b3lyp', basis: 'def2svp', dispersion: 'd3bj', solvent: 'none', solvModel: 'smd' }, { job: 'sp', functional: 'm062x', basis: 'def2tzvp', dispersion: 'none', solvent: 'none', solvModel: 'smd' }], mainIndex: 0 }), ATOMS);
  assert.deepStrictEqual(r.errors, []);
  assert.match(get(r, '02_sp.inp'), /\* xyzfile 0 1 01_optfreq\.xyz/);
});

test('single-job mode (Gaussian): one run.job + one --Link1-- input, submitted once', () => {
  const r = CL.buildCluster(base({ submission: 'single' }), ATOMS);
  assert.deepStrictEqual(r.errors, []);
  for (const n of ['mol.xyz', 'constraints.inp', 'all.gjf.tpl', 'run.job', 'README.txt']) assert.ok(names(r).includes(n), 'missing ' + n);
  assert.ok(!names(r).includes('submit_all.sh') && !names(r).includes('02_tsopt.job'), 'no per-step jobs / submit_all.sh');
  const comb = get(r, 'all.gjf.tpl');
  assert.strictEqual((comb.match(/--Link1--/g) || []).length, 2, 'two --Link1-- separators for 3 QM steps');
  assert.strictEqual((comb.match(/@@COORDS@@/g) || []).length, 1, 'placeholder once');
  assert.match(comb, /%oldchk=all\.chk[\s\S]*geom=check/, 'later sections read the previous geometry');
  assert.match(get(r, 'run.job'), /\$GAUSSIAN all\.gjf/, 'run.job runs the combined input once');
  assert.strictEqual(r.mainFile, 'run.job');
});

test('single-job mode (ORCA): one run.job + one $new_job input with xyz hand-off', () => {
  const r = CL.buildCluster(base({ program: 'orca', submission: 'single', coord: null, steps: [
    { job: 'optfreq', functional: 'b3lyp', basis: 'def2svp', dispersion: 'd3bj', solvent: 'none', solvModel: 'smd' },
    { job: 'sp', functional: 'm062x', basis: 'def2tzvp', dispersion: 'none', solvent: 'none', solvModel: 'smd' }
  ], mainIndex: 0 }), ATOMS);
  assert.deepStrictEqual(r.errors, []);
  assert.ok(names(r).includes('all.inp') && names(r).includes('run.job'), 'all.inp + run.job present');
  const comb = get(r, 'all.inp');
  assert.strictEqual((comb.match(/\$new_job/g) || []).length, 1, 'one $new_job for 2 steps');
  assert.match(comb, /\* xyzfile 0 1 all\.xyz/, 'ORCA reads the previous geometry via xyzfile');
  assert.match(get(r, 'run.job'), /\$ORCA all\.inp > all\.out/, 'run.job runs ORCA once');
});

test('BYTE-FOR-BYTE: the input text cluster writes equals buildInput directly (no change to existing output)', () => {
  // for a single job, the .gjf cluster writes must be identical to I.buildInput with the same options
  for (const job of ['opt', 'optfreq', 'freq', 'tsopt', 'sp', 'nmr', 'td']) {
    const cfg = base({ sequence: false, genScript: true, steps: [{ job, functional: 'b3lyp', basis: 'def2svp', dispersion: 'd3bj', solvent: 'none', solvModel: 'smd', nbo: false, extra: '', nstates: 10, ircPoints: 50 }], mainIndex: 0 });
    const r = CL.buildCluster(cfg, ATOMS);
    const gjf = get(r, '01_' + CL.KEY[job] + '.gjf');
    const direct = I.buildInput({
      program: 'gaussian', job, functional: 'b3lyp', basis: 'def2svp', dispersion: 'd3bj', solvent: 'none', solvModel: 'smd',
      reference: 'auto', brokenSym: false, ecp: 'none', nbo: false, extra: '', nstates: 10, ircPoints: 50,
      charge: 0, mult: 1, nproc: 8, memGB: 16, name: '01_' + CL.KEY[job], title: 'molecule | ' + CL.SHORT[job], ext: 'gjf',
      coord: { type: 'bond', atoms: [0, 1], value: 1.8 }, fromCheck: ''
    }, ATOMS).text;
    assert.strictEqual(gjf, direct, 'cluster must not alter the ' + job + ' input text');
  }
});
