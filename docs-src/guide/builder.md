# Building a molecule

The **Builder** workspace draws a molecule in 2D, shows it in 3D, edits its geometry and writes Gaussian or ORCA input files.

## Drawing

- Draw in the 2D panel; **Clean-up** gives a textbook layout.
- One-click groups: tBu, CO₂Me, OTf, Bpin, PPh₃.
- From ChemDraw: **Edit ▸ Copy As ▸ MOL Text** (or SMILES / CDXML), then <kbd>Ctrl</kbd>+<kbd>V</kbd>.
- <kbd>Ctrl</kbd>+<kbd>C</kbd> / <kbd>Ctrl</kbd>+<kbd>X</kbd> copy as MOL text; <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Y</kbd> undo / redo.

## 3D and geometry

- The white *Publication* style matches the SI pictures.
- Set bond lengths, angles and dihedrals directly.
- **Clean Up** optimises with **MMFF94s** and searches for a lower-energy conformer, keeping stereochemistry. It runs in the background.
  - Atoms without MMFF94s parameters (metals, boron, …) and radicals use the built-in force field (the message says why).
  - First use loads MMFF94s from this site (about 1.3 MB); everything stays on your computer.
  - A starting geometry, not a substitute for DFT.
- Open an input or log to start from its structure and settings. **Open in Builder** in Analyse sends IRC, scan and NEB paths here.

## Editing in 3D

The tool bar over the 3D view edits the structure; each edit is one undo step and the 2D drawing follows. The spanner (or <kbd>T</kbd>) folds it away; the choice is remembered.

| Tool | What it does |
| --- | --- |
| **Measure** | Default. Click 2–4 atoms to set a bond, angle or dihedral. |
| **Pick** | Click, lasso (Shift-drag adds) or pick a molecule. **Del** deletes and refills hydrogens. |
| **Move** | Drag (Shift-drag rotates), or shift exactly along x, y, z or a principal axis. |
| **Build** | Click H to replace with an element or fragment, a heavy atom to change it, empty space to add one. Alt-click grows an atom. |
| **Link** | Click two atoms to bond, a bond to change order; Alt-click to break. |
| **Gauge** | Live numbers for 2–4 clicked atoms. |

- **Auto-optimise while editing** relaxes after each edit (MMFF94s; built-in force field for uncovered atoms or held atoms). **Relax** does it on demand.
- In Pick and Move, Alt-drag rotates the view.

### Keys and mouse, Blender style

Pointer over the 3D view:

| Keys | What they do |
| --- | --- |
| <kbd>G</kbd> | Move picked atoms (or all). <kbd>X</kbd>/<kbd>Y</kbd>/<kbd>Z</kbd> locks an axis (twice: molecule axis). <kbd>G</kbd> <kbd>X</kbd> `1.5` <kbd>Enter</kbd> = 1.5 Å along x. |
| <kbd>R</kbd> | Rotate likewise: <kbd>R</kbd> <kbd>Z</kbd> `90` <kbd>Enter</kbd>. |
| <kbd>Enter</kbd> or click / <kbd>Esc</kbd> or right-click | Apply / cancel |
| <kbd>A</kbd> / <kbd>Alt</kbd>+<kbd>A</kbd> | Pick all / none |
| <kbd>L</kbd> | Pick molecule under pointer |
| <kbd>H</kbd> / <kbd>Alt</kbd>+<kbd>H</kbd> | Hide picked / show all |
| <kbd>.</kbd> or <kbd>F</kbd> | Zoom to picked |
| <kbd>1</kbd> / <kbd>3</kbd> / <kbd>7</kbd> / <kbd>9</kbd> | View along x / y / z / reverse |
| Middle-drag / <kbd>Shift</kbd>+middle-drag | Turn / pan |

### Several molecules

**Molecules** (below the 3D view) lists each molecule or ion:

- **Pick** selects it (Shift-click adds) so only it moves; **Hide** hides it; **Lock** fixes it.
- Pick an atom in each of two molecules to set the **distance between them** (e.g. Pd···C); the last-picked one moves.
- **Pull Apart** / **Push Together** move the picked molecule; **Arrange Apart** keeps all ≥ 3 Å apart.
- **Number the molecules as fragments**: Gaussian `Fragment=n`, `counterpoise=N` and per-fragment charge/multiplicity (check them); ORCA `C(1)` labels.
- Adding or deleting atoms clears hidden and locked atoms.
- **My Fragments** saves your own groups (SMILES, 3D picks or 2D selection) for Build and the 2D **Group** list.

### Other panels

- **Coordinates**: XYZ, Z-matrix or table. Paste coordinate lines (`C 0.0 1.2 0.3`, Gaussian/ORCA blocks) anywhere to add atoms.
- **Symmetry**: point group at a chosen tolerance, with axes and planes; **Symmetrise** makes it exact (before frequency or TS jobs).
- **Layers**: overlay other structures or conformers as ghosts, aligned, with RMSD.
- **SMILES…** accepts a name or CAS number via PubChem (needs internet; only the name is sent).
- For an opened `.gjf` / `.com` / `.inp`, **Save as ▸ *your file* with this structure** keeps the route, settings, frozen atoms and `--Link1--` sections.

## Writing input files

Gaussian (`.gjf`) and ORCA (`.inp`) for:

- optimisations, frequencies, TS searches, relaxed scans, IRC;
- NMR and TD-DFT;
- metal basis set / ECP (`genecp` or `%basis`), NBO, extra keywords.

Optionally a matching `name_sp` single-point file for composite energies.
