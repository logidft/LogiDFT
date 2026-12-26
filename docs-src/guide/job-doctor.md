# Checking jobs with Job Doctor

The **Job Doctor** workspace (clipboard icon in the top bar, between Analyse and SI Writer) checks finished Gaussian and ORCA jobs and writes corrected inputs. Files are read locally; nothing is uploaded, and it never runs or submits calculations.

## Adding jobs

- Drop `.log` / `.out` files on the window, or use the upload area or **Add Logs…** (<kbd>Ctrl</kbd>+<kbd>O</kbd>). Add a whole project: some checks compare jobs.
- Top header: **Download All Fixes**, **Save Report**, **Clear**. Row below: **TS Guess from Two Structures**, **Send OK Logs to Analyse**, filters, **Write For**.
- For gen basis sets, ECPs or modredundant sections, also add the `.gjf` / `.com`: fixes copy these from it, as the log lacks them.

## The table

One row per job: green OK, amber to check, red problem. Filters: **All**, **Problems**, **To Check**, **OK**. <kbd>↑</kbd> / <kbd>↓</kbd> move between jobs.

| Check | What it finds |
| --- | --- |
| Finished | Normal termination, or the error: SCF not converged, out of steps, linear angle, impossible charge/multiplicity, atoms too close, out of memory or disk, input errors, stopped part-way. |
| Converged | Criteria met; oscillating energies flagged. |
| Imaginary frequencies | None for a minimum, one for a TS. < 50 cm⁻¹ on a minimum treated as small, not a saddle point; a TS mode < 100 cm⁻¹ flagged. |
| Isomerized | Bonds changed from input (or first step) to final structure; bonded below 0.5 × Σ vdW or 1.1 × Σ covalent radii (AQME). A TS may change the bonds its mode moves. |
| Input file | With the input added: same charge, multiplicity and atoms in the same order. |
| Frequency job | Gaussian's stationary-point table says NO. |
| Linear molecules | Linear 3- or 4-atom molecule with 3N−6 instead of 3N−5 vibrations. |
| Basis set | Basis set or ECP missing an element. |
| Spin | ⟨S²⟩ (after annihilation, Gaussian) > 10% off pure spin; for a singlet, > 10% of the pre-annihilation value (broken-symmetry diradical). |
| Duplicates | AQME: E, H, G within 0.0001 Eh and rotational constants within 0.1 GHz; otherwise energies within 0.25 kcal/mol and RMSD < 0.25 Å. |
| Level of theory | Functional, basis, dispersion, solvent, grid and version consistent across geometry jobs and across single points. |
| Missing jobs | Optimisations without frequencies; TSs without an IRC. |

- Property jobs (NMR, TD-DFT) are listed but not compared with single points.
- Each job shows its **QCORR type** (AQME's category, e.g. `none`, `extra_imag_freq`, `SCFerror`); **Save Report** lists it for every job.
- For an IRC log: energy along the path, the TS it starts from, and whether each end matches a loaded minimum.

## Corrected inputs

Pick a job; checks with a fix have a button that writes the input, ready to **Download** or **Copy**.

| Problem | Corrected input |
| --- | --- |
| Imaginary frequency on a minimum | Each imaginary mode pushed 0.2 × displacement, re-optimised with `opt=(calcfc,maxstep=5)` (ORCA: `Calc_Hess true`, `MaxStep 0.05`). |
| TS without an imaginary frequency | TS search from the last structure, `opt=(ts,calcfc,noeigentest)`. |
| TS with two or more | Extra modes pushed, then `opt=(ts,noeigentest,calcfc,maxstep=5)`. |
| Optimisation out of steps | Restart from the **lowest RMS force** step with `opt=(calcfc,maxcycles=200)`; `maxstep=5` if oscillating. |
| SCF not converged | `scf=(xqc,maxcycle=512)`, or `scf=(qc,maxcycle=512)` if `xqc` was used (ORCA: `SlowConv`, `TightSCF`, `MaxIter 500`). From the lowest-RMS-force step. |
| Linear angle | `opt=cartesian` (ORCA: `COpt`). |
| Stopped part-way | Restart from the last structure. |
| Out of memory | Twice the `%mem` (ORCA: 1.5 × `%maxcore`). |
| No frequency job | Frequencies on the optimised structure (`opt` removed). |
| Frequency job not at a stationary point | Re-optimise from that geometry with `opt=(calcfc,maxstep=5)`, then frequencies. |
| Linear molecule | `symmetry=(PG=Cinfv)` for 3N−5 vibrations. |

- Link 0, route, charge and multiplicity are kept; the checkpoint is renamed; `geom=check` and `guess=read` are removed.
- ORCA fixes start from the input echoed in the output, with all `%` blocks.

### Gaussian or ORCA

**Write For** sets the program for all corrected inputs and TS guesses:

- **Same as Log** (default): Gaussian log → `.gjf`, ORCA output → `.inp`.
- **Gaussian (.gjf)** or **ORCA (.inp)**: always that program. Method, basis, dispersion, solvent, cores and memory are converted (e.g. `M062X/def2TZVP empiricaldispersion=gd3bj scrf=(smd,solvent=toluene)` → `M06-2X def2-TZVP D3BJ CPCM(toluene)` plus an SMD block). Converted files are labelled: check the keywords. A gen/genecp basis becomes def2-SVP, with a note.

ORCA offers NEB-TS for TS guesses; Gaussian offers QST2/QST3.

**Download All Fixes** saves every needed fix in a `.zip`. **Save Report** writes the table and all messages as text.

## Checking a transition state

For a TS with its imaginary mode in the log:

- the atom pairs the mode moves most (change over ±0.3 Å) — the top one or two should be your reaction's bonds;
- the TS in 3D with the mode as arrows and numbered atoms;
- **Intended bond**: enter or click two atoms; **Check** says whether the mode belongs to that bond;
- **QRC Forward** / **QRC Backward**: pushed 0.3 Å each way and optimised to the nearest minimum — a quick IRC alternative;
- **IRC Input**: an IRC in both directions.

## Building a TS guess

For any TS job (especially a failed one, or one with zero or several imaginary frequencies), **Build a TS guess** offers:

1. **Relaxed scan along the reacting bond.** The bond comes from the mode, the changed bonds, or your input. The target is a typical TS length (≈ 1.45 × single bond, 1.25 × with H; e.g. 2.2 Å C–C). **Relaxed Scan Input** writes `opt=(modredundant,calcfc)` (ORCA: `%geom Scan`). Add the finished scan log: the highest point is marked and **TS Input from the Highest Point** writes the TS search.
2. **From reactant and product.** Two optimised minima, same atoms in the same order: **QST2 Input** or **QST3 Input** (adds this structure as the guess) for Gaussian; **NEB-TS Input** for ORCA (product as `.xyz`; both in a `.zip`).

## TS guess from two structures

**TS Guess from Two Structures** needs no TS job: pick the structure before (Int1) and after (Int2) the step, as optimised logs or `.gjf` / `.com` / `.inp`, then **Match Atoms**.

- **Atom matching.** QST2/QST3, NEB-TS and interpolation need one atom order, so atoms are matched automatically (fewest bond changes, then least movement; hydrogens stay put unless counts differ). Outputs use Int1's order.
- **Shown:** forming and breaking bonds, and each Int1 → Int2 pair with its movement. Edit an Int2 number and **Apply** to correct it (marked); **Forget My Changes** resets.
- **Ties.** Pericyclic steps (Claisen, Cope) may tie, e.g. [1,3] vs [3,3]: see *Other pairings change just as few bonds* and **Use This Pairing**. Structures from one reaction path usually settle it.
- **The guess.** An IDPP interpolation between Int1 and Int2, with forming and breaking bonds at typical TS lengths, shown in 3D.
- **Inputs:** **TS Guess Input** (Int1's level of theory, Link 0, charge and multiplicity), **QST2 Input**, **QST3 Input** (Gaussian), **NEB-TS Input** (ORCA), **Relaxed Scan from Int1** along the first forming bond. Named after both, e.g. `Int1_Int2_tsguess.gjf`.

Both structures need the same formula (charge aside); different molecules are refused.

## Credits

The TS guess uses IDPP (Smidstrup et al., *J. Chem. Phys.* **2014**, *140*, 214106). Many checks and fixes follow **QCORR** from [AQME](https://github.com/jvalegre/aqme) (Alegre-Requena et al., MIT licence); the normal-mode push follows [pyQRC](https://github.com/patonlab/pyQRC) (Paton lab, MIT licence). Re-implemented in JavaScript; nothing to install.

## Sending jobs to Analyse

**Send OK Logs to Analyse** opens problem-free jobs in Analyse for the energy table and profile.
