# Checking jobs with Job Doctor

The **Job Doctor** workspace (clipboard icon in the top bar, between Analyse and SI Writer) checks a folder of finished Gaussian and ORCA jobs, shows what went wrong with each one, and writes corrected input files. It reads the outputs on your computer; nothing is uploaded, and it never runs or submits calculations.

## Adding jobs

- Drop the output files (`.log`, `.out`) anywhere on the window, or click the upload area or **Add Logs…** in the top header (<kbd>Ctrl</kbd>+<kbd>O</kbd>). A whole project at once is best: some checks compare jobs with each other.
- The top header also holds **Download All Fixes**, **Save Report** and **Clear**; the row below holds **TS Guess from Two Structures**, **Send OK Logs to Analyse**, the filters and **Write For**.
- If your jobs use a gen basis set, ECPs or a modredundant section, add the original input files (`.gjf`, `.com`) too. These sections are not in the log, and the corrected inputs copy them from the original.

## The table

Each job gets a row with a coloured mark (green: OK, amber: to check, red: problem); the filters **All**, **Problems**, **To Check** and **OK** sit next to **Send OK Logs to Analyse**. <kbd>↑</kbd> / <kbd>↓</kbd> move through the jobs.

| Check | What it finds |
| --- | --- |
| Finished | Normal termination, or the error: SCF not converged, optimisation out of steps, linear angle in internal coordinates, impossible charge/multiplicity, atoms too close, out of memory or disk, input errors, or a job that was stopped part-way. |
| Converged | Whether the optimisation met its criteria; an energy that oscillates in the last steps is flagged too. |
| Imaginary frequencies | Counted against the job type: none for a minimum, exactly one for a transition state. Small ones (below 50 cm⁻¹) on a minimum are told apart from real saddle points; a TS frequency below 100 cm⁻¹ is flagged for checking. |
| Isomerized | Bonds formed or broken between the original input (or, without it, the first step) and the optimised structure, by AQME's rule: bonded when the distance is below 0.5 × the sum of van der Waals radii or 1.1 × the sum of covalent radii. For a TS, the bonds its imaginary mode moves are allowed to change. |
| Input file | When the original input is added: the same charge, multiplicity and atoms (in the same order) as the log. |
| Frequency job | Gaussian's table after the frequencies says NO: the structure is not a stationary point at this level. |
| Linear molecules | A linear 3- or 4-atom molecule with 3N−6 instead of 3N−5 vibrations. |
| Basis set | A basis set or ECP that has no functions for an element in the molecule. |
| Spin | ⟨S²⟩ (after annihilation, for Gaussian) more than 10% away from the pure-spin value; for a singlet, more than 10% of the value before annihilation (a broken-symmetry diradical). |
| Duplicates | AQME's rule: E, H and G all within 0.0001 Eh and rotational constants within 0.1 GHz; without rotational constants, energies within 0.25 kcal/mol and RMSD below 0.25 Å. |
| Level of theory | Functional, basis set, dispersion, solvent model, integration grid and program version, compared among the geometry jobs and among the single points. |
| Missing jobs | Optimisations without a frequency calculation, and transition states without an IRC. |

Property jobs (NMR, TD-DFT) are listed but not compared with the single points.

Each job's details also give its **QCORR type**, the category AQME's QCORR would sort it under (`none`, `extra_imag_freq`, `ts_no_imag_freq`, `SCFerror`, `no_freq`, `freq_no_conv`, `spin_contaminated`, `duplicate_calc`, `isomerization`, `linear_mol_wrong`, `atomicbasiserror`, `not_specified` …); **Save Report** lists it for every job.

## Corrected inputs

Pick a job to see its checks. A check with a fix has a button that writes the corrected input next to it, ready to **Download** or **Copy**:

| Problem | Corrected input |
| --- | --- |
| Imaginary frequency on a minimum | Every imaginary mode pushed 0.2 × its displacement and optimised again with `opt=(calcfc,maxstep=5)` (ORCA: `Calc_Hess true`, `MaxStep 0.05`). |
| TS without an imaginary frequency | TS search again from the last structure, `opt=(ts,calcfc,noeigentest)`. |
| TS with two or more | The extra modes pushed the same way, then `opt=(ts,noeigentest,calcfc,maxstep=5)`. |
| Optimisation out of steps | Restart from the step with the **lowest RMS force** (not simply the last one) with `opt=(calcfc,maxcycles=200)`, and `maxstep=5` if it was oscillating. |
| SCF not converged | `scf=(xqc,maxcycle=512)`; if the job already used `xqc`, `scf=(qc,maxcycle=512)` (ORCA: `SlowConv`, `TightSCF`, `MaxIter 500`). Restarted from the lowest-RMS-force step. |
| Linear angle | `opt=cartesian` (ORCA: `COpt`). |
| Stopped part-way | Restart from the last structure. |
| Out of memory | The same job with twice the `%mem` (ORCA: 1.5 × `%maxcore`). |
| No frequency job | A frequency job on the optimised structure (`opt` removed). |
| Frequency job not at a stationary point | Re-optimised from the frequency geometry with `opt=(calcfc,maxstep=5)`, then frequencies. |
| Linear molecule | `symmetry=(PG=Cinfv)`, so it gets 3N−5 vibrations. |

The corrected input keeps your Link 0 lines, route, charge and multiplicity; only the geometry and the keywords of the fix change. The checkpoint file gets the new job's name, and `geom=check` and `guess=read` are removed because the geometry is written out. For ORCA, the input printed at the top of the output is the starting point, with all its `%` blocks.

### Gaussian or ORCA

**Write For** (in the row below the header) chooses the program every corrected input and TS guess is written for:

- **Same as Log** (the default): a Gaussian log gives a Gaussian input (`.gjf`), an ORCA output gives an ORCA input (`.inp`).
- **Gaussian (.gjf)** or **ORCA (.inp)**: every input is written for that program, whichever program the log came from. The method, basis set, dispersion correction, solvent model, number of cores and memory are carried across (for example `M062X/def2TZVP empiricaldispersion=gd3bj scrf=(smd,solvent=toluene)` becomes `M06-2X def2-TZVP D3BJ CPCM(toluene)` with an SMD block). A converted file says so above the text: check its keywords before you run it. A general basis (gen/genecp) cannot be carried across and is replaced by def2-SVP, with a note.

With ORCA chosen, the TS guesses offer NEB-TS instead of QST2/QST3; with Gaussian, QST2/QST3 instead of NEB-TS.

**Download All Fixes** saves one corrected input for every job that needs one, in a `.zip`. **Save Report** writes the table and every message as a text file.

## Checking a transition state

For a TS with its imaginary mode in the log, the details show:

- the atom pairs the mode moves most, with their distance and how much it changes over ±0.3 Å along the mode — the first one or two should be the bonds of your reaction;
- the TS in 3D with the mode drawn as arrows and numbered atoms;
- **Intended bond**: type two atom numbers (or click two atoms in 3D) and **Check** says whether the mode belongs to that bond;
- **QRC Forward** / **QRC Backward**: the TS pushed 0.3 Å each way along the mode and optimised to the minimum it falls into, a quick alternative to an IRC;
- **IRC Input**: an IRC in both directions from the TS.

## Building a TS guess

For any transition-state job (and above all one that failed, found no imaginary frequency or more than one), **Build a TS guess** offers two ways to a better starting structure:

1. **Relaxed scan along the reacting bond.** The bond is filled in from the imaginary mode, or from the bonds that changed, or typed in; the current distance is shown and the target is a typical TS length (about 1.45 × the single-bond length, 1.25 × with hydrogen: 2.2 Å for C–C, 2.06 Å for C–O, 1.34 Å for C–H). **Relaxed Scan Input** writes an `opt=(modredundant,calcfc)` scan (ORCA: a `%geom Scan` block). Add the finished scan log to the Job Doctor: it marks the highest point and **TS Input from the Highest Point** writes the TS search from it.
2. **From the reactant and the product.** Choose two optimised minima with the same atoms in the same order: **QST2 Input** (reactant and product) or **QST3 Input** (also this structure as the TS guess) for Gaussian, **NEB-TS Input** for ORCA (the product is written as an .xyz next to the input; both download in a .zip).

## TS guess from two structures

**TS Guess from Two Structures** needs no TS job at all: pick the structure before the step (Int1) and after it (Int2), as optimised logs or input files (`.gjf`, `.com`, `.inp`), and press **Match Atoms**.

- **Automatic atom matching.** Gaussian QST2/QST3, ORCA NEB-TS and any interpolation pair atom *k* of one structure with atom *k* of the other. Built separately, two structures rarely list their atoms in the same order, so the Job Doctor finds which atom is which: the pairing that changes the fewest bonds (the principle of minimum chemical distance), then the one in which the atoms move least after superposition. Hydrogens stay on their atom unless the counts say one moved. Every input it writes uses Int1's atom order.
- **What it shows.** The bonds that form and break, and every pair (Int1 → Int2) with how far it moves. Change any Int2 number and press **Apply** to correct a pairing; your changes are kept and marked. **Forget My Changes** goes back to the automatic matching.
- **When there is more than one answer.** For some steps, above all pericyclic ones (Claisen, Cope), another pairing changes just as few bonds — a [1,3] shift instead of the [3,3] one, for example. The Job Doctor then lists these under *Other pairings change just as few bonds*; **Use This Pairing** picks yours. With two structures from the same reaction path (Int2 optimised from the TS or an IRC end) the movement in 3D usually settles it.
- **The TS guess.** A structure interpolated between Int1 and Int2 (IDPP, the image-dependent pair potential used to start NEB paths), with the forming and breaking bonds held at typical TS lengths, shown in 3D.
- **The inputs.** **TS Guess Input** (a TS search from that structure, with Int1's level of theory, Link 0 lines, charge and multiplicity), **QST2 Input** and **QST3 Input** (Gaussian), **NEB-TS Input** (ORCA), and **Relaxed Scan from Int1** along the first forming bond. Files are named after both structures, e.g. `Int1_Int2_tsguess.gjf`.

The two structures need the same atoms (the same formula, charge aside); two different molecules are refused.

## Credits

The interpolated TS guess uses IDPP (Smidstrup et al., *J. Chem. Phys.* **2014**, *140*, 214106). Many checks and fixes follow **QCORR** from [AQME](https://github.com/jvalegre/aqme) (Alegre-Requena et al., MIT licence); the push along a normal mode is that of [pyQRC](https://github.com/patonlab/pyQRC) (Paton lab, MIT licence). The Job Doctor re-implements their rules in JavaScript, so nothing needs to be installed.

For an IRC log, the details plot the energy along the path, name the TS it starts from, and say whether each end has the same bonds as one of the loaded minima.

## Sending jobs to Analyse

**Send OK Logs to Analyse** opens the jobs without problems in the Analyse workspace, for the energy table and the profile.
