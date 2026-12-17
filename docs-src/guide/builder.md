# Building a molecule

The **Builder** workspace draws a molecule in 2D, shows it in 3D, edits its geometry and writes Gaussian or ORCA input files.

## Drawing

- Draw atoms and bonds in the 2D panel. **Clean-up** lays the drawing out like a textbook structure.
- One-click functional groups include tBu, CO₂Me, OTf, Bpin and PPh₃.
- Paste from ChemDraw: in ChemDraw use **Edit ▸ Copy As ▸ MOL Text** (or SMILES / CDXML), then press <kbd>Ctrl</kbd>+<kbd>V</kbd> in the drawing.
- <kbd>Ctrl</kbd>+<kbd>C</kbd> / <kbd>Ctrl</kbd>+<kbd>X</kbd> copy the selection as MOL text; <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Y</kbd> undo and redo.

## 3D and geometry

- The 3D view includes the white *Publication* style that matches the SI pictures.
- Set bond lengths, angles and dihedrals directly.
- Open an input file or a log to start from its structure; its calculation settings are read too. Paths from IRC, scans and NEB in the Analyse workspace can be sent here with **Open in Builder**.

## Editing in 3D

A tool bar over the 3D view edits the structure directly. Every edit is one undo step, and the 2D drawing follows.

| Tool | What it does |
| --- | --- |
| **Measure** | The usual mode: click 2–4 atoms to set a bond, angle or dihedral. |
| **Pick** | Click atoms to pick or unpick them, drag a lasso (Shift-drag adds to the selection), or pick a whole molecule. **Del** removes the picked atoms and refills hydrogens. |
| **Move** | Drag picked atoms (Shift-drag rotates them), or shift them by an exact distance along x, y, z or a principal axis. |
| **Build** | Click a hydrogen to replace it with an element or a fragment (Me, Et, Ph, CO₂Me, …), click a heavy atom to change its element, or click empty space to place a new atom. Alt-click grows a new atom on an atom. |
| **Link** | Click two atoms to bond them, click a bond to change its order, or Alt-click a bond to break it. |
| **Gauge** | Quick numbers for any 2–4 atoms you click, kept on screen while you edit. |

**Auto-optimise while editing** relaxes the structure with the built-in force field after every edit; the atoms you moved stay put. In Pick and Move, Alt-drag rotates the view.

**My fragments** saves your own groups — from SMILES, from atoms picked in 3D, or from a selection in the 2D drawing — and lists them in the Build tool and the 2D **Group** list.

Below the 3D view:

- **Coordinates** shows and edits the structure as XYZ, a Z-matrix or a table. Pasting coordinate lines (`C 0.0 1.2 0.3`, also Gaussian or ORCA blocks) anywhere in the Builder adds them as atoms.
- **Symmetry** finds the point group (C₂v, D₆h, Oh, …) at a tolerance you choose, draws the axes and planes, and **Symmetrise** makes a nearly symmetric structure exact — useful before a frequency or TS job.
- **Layers** overlays other structures (another file, a copy of the current one, or the conformers) as faint ghosts, aligns them, and reports the RMSD.

**SMILES…** also takes a compound name or CAS number and fetches the structure from PubChem (needs internet; only the name you type is sent).

When you open a `.gjf` / `.com` or ORCA `.inp` and edit the structure, **Save as ▸ *your file* with this structure** writes it back with the original route, settings, frozen atoms and `--Link1--` sections kept.

## Writing input files

Gaussian (`.gjf`) and ORCA (`.inp`) files for:

- optimisations and frequencies, TS searches, relaxed scans and IRC;
- NMR and TD-DFT;
- a separate basis set / ECP for metals (`genecp` or a `%basis` block), NBO and extra keywords.

A matching `name_sp` single-point file can be written alongside, for composite energies.
