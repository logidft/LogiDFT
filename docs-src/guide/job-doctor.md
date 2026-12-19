# Checking jobs with Job Doctor

The **Job Doctor** workspace (clipboard icon, fourth in the top bar) checks a folder of finished Gaussian and ORCA jobs, shows what went wrong with each one, and writes corrected input files. It reads the outputs on your computer; nothing is uploaded, and it never runs or submits calculations.

## Adding jobs

- Drop the output files (`.log`, `.out`) on the workspace, or use **Add Logs…** (<kbd>Ctrl</kbd>+<kbd>O</kbd>). A whole project at once is best: some checks compare jobs with each other.
- If your jobs use a gen basis set, ECPs or a modredundant section, add the original input files (`.gjf`, `.com`) too. These sections are not in the log, and the corrected inputs copy them from the original.
- **Load Example** opens a demonstration set of transition-state, minimum, single-point and IRC logs.

## The table

Each job gets a row with a coloured mark (green: OK, amber: to check, red: problem) and the filter tabs **All**, **Problems**, **To Check** and **OK**. <kbd>↑</kbd> / <kbd>↓</kbd> move through the jobs.

| Check | What it finds |
| --- | --- |
| Finished | Normal termination, or the error: SCF not converged, optimisation out of steps, linear angle in internal coordinates, impossible charge/multiplicity, atoms too close, out of memory or disk, input errors, or a job that was stopped part-way. |
| Converged | Whether the optimisation met its criteria; an energy that oscillates in the last steps is flagged too. |
| Imaginary frequencies | Counted against the job type: none for a minimum, exactly one for a transition state. Small ones (below 50 cm⁻¹) on a minimum are told apart from real saddle points; a TS frequency below 100 cm⁻¹ is flagged for checking. |
| Bonds changed | Bonds formed or broken between the first and the last structure of an optimisation (the molecule may have rearranged). |
| Spin | ⟨S²⟩ more than 10% above the pure-spin value. |
| Duplicates | Minima with the same atoms, energies within 0.25 kcal/mol and RMSD below 0.25 Å. |
| Level of theory | Functional, basis set, dispersion, solvent model, integration grid and program version, compared among the geometry jobs and among the single points. |
| Missing jobs | Optimisations without a frequency calculation, and transition states without an IRC. |

Property jobs (NMR, TD-DFT) are listed but not compared with the single points.

## Corrected inputs

Pick a job to see its checks. A check with a fix has a button that writes the corrected input next to it, ready to **Download** or **Copy**:

| Problem | Corrected input |
| --- | --- |
| Imaginary frequency on a minimum | The structure pushed 0.2 Å along the mode and optimised again (`opt=(calcfc,tight)`, plus `int=ultrafine` for Gaussian 09). |
| TS without an imaginary frequency | TS search again from the last structure, `opt=(ts,calcfc,noeigentest)`. |
| TS with two or more | Pushed along the second mode, then the TS search again. |
| Optimisation out of steps | Restart from the last structure with `opt=(calcfc,maxcycles=200)`, and `maxstep=10` if it was oscillating. |
| SCF not converged | `scf=(xqc,maxcycle=512)` (ORCA: `SlowConv`, `TightSCF`, `MaxIter 500`). |
| Linear angle | `opt=cartesian` (ORCA: `COpt`). |
| Stopped part-way | Restart from the last structure. |
| Out of memory | The same job with twice the `%mem` (ORCA: 1.5 × `%maxcore`). |
| No frequency job | A frequency job on the optimised structure. |

The corrected input keeps your Link 0 lines, route, charge and multiplicity; only the geometry and the keywords of the fix change. The checkpoint file gets the new job's name, and `geom=check` and `guess=read` are removed because the geometry is written out. For ORCA, the input printed at the top of the output is the starting point, with all its `%` blocks.

**Download All Fixes** saves one corrected input for every job that needs one, in a `.zip`. **Save Report** writes the table and every message as a text file.

## Checking a transition state

For a TS with its imaginary mode in the log, the details show:

- the atom pairs the mode moves most, with their distance and how much it changes over ±0.3 Å along the mode — the first one or two should be the bonds of your reaction;
- the TS in 3D with the mode drawn as arrows and numbered atoms;
- **Intended bond**: type two atom numbers (or click two atoms in 3D) and **Check** says whether the mode belongs to that bond;
- **QRC Forward** / **QRC Backward**: the TS pushed 0.3 Å each way along the mode and optimised to the minimum it falls into, a quick alternative to an IRC;
- **IRC Input**: an IRC in both directions from the TS.

For an IRC log, the details plot the energy along the path, name the TS it starts from, and say whether each end has the same bonds as one of the loaded minima.

## Sending jobs to Analyse

**Send OK Logs to Analyse** opens the jobs without problems in the Analyse workspace, for the energy table and the profile.
