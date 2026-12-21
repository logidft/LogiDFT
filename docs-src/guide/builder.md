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
- **Clean Up** optimises the 3D structure with the **MMFF94s** force field and searches the rotatable bonds for a lower-energy conformer, keeping every stereocentre and double-bond geometry. It runs in the background, so the page stays usable on large molecules. Molecules with atoms MMFF94s has no parameters for (metals, boron, …) or radicals use the built-in force field instead, and the message says why. The first use loads MMFF94s from this site (about 1.3 MB); everything stays on your computer. The result is a good starting geometry, not a substitute for the DFT optimisation.
- Open an input file or a log to start from its structure; its calculation settings are read too. Paths from IRC, scans and NEB in the Analyse workspace can be sent here with **Open in Builder**.

## Editing in 3D

A tool bar over the 3D view edits the structure directly. Every edit is one undo step, and the 2D drawing follows. The spanner button at its left end (or <kbd>T</kbd> over the view) folds the bar and its card away, so the whole molecule is visible; the choice is remembered.

| Tool | What it does |
| --- | --- |
| **Measure** | The usual mode: click 2–4 atoms to set a bond, angle or dihedral. |
| **Pick** | Click atoms to pick or unpick them, drag a lasso (Shift-drag adds to the selection), or pick a whole molecule. **Del** removes the picked atoms and refills hydrogens. |
| **Move** | Drag picked atoms (Shift-drag rotates them), or shift them by an exact distance along x, y, z or a principal axis. |
| **Build** | Click a hydrogen to replace it with an element or a fragment (Me, Et, Ph, CO₂Me, …), click a heavy atom to change its element, or click empty space to place a new atom. Alt-click grows a new atom on an atom. |
| **Link** | Click two atoms to bond them, click a bond to change its order, or Alt-click a bond to break it. |
| **Gauge** | Quick numbers for any 2–4 atoms you click, kept on screen while you edit. |

**Auto-optimise while editing** relaxes the structure after every edit, with MMFF94s (the built-in force field for metals and other atoms MMFF94s does not cover). When atoms you moved are held in place, the built-in force field is used, as it can keep them fixed. **Relax** does the same on demand. In Pick and Move, Alt-drag rotates the view.

### Keys and mouse, Blender style

With the pointer over the 3D view:

| Keys | What they do |
| --- | --- |
| <kbd>G</kbd> | Move the picked atoms (or everything) with the mouse. Then <kbd>X</kbd>, <kbd>Y</kbd> or <kbd>Z</kbd> keeps the move on that axis (press it again for the molecule's own axis), and a typed number gives the exact distance: <kbd>G</kbd> <kbd>X</kbd> `1.5` <kbd>Enter</kbd> moves 1.5 Å along x. |
| <kbd>R</kbd> | Rotate the picked atoms about their centre, the same way: <kbd>R</kbd> <kbd>Z</kbd> `90` <kbd>Enter</kbd> turns them 90° about z. |
| <kbd>Enter</kbd> or click / <kbd>Esc</kbd> or right-click | Apply / cancel the move or rotation |
| <kbd>A</kbd> / <kbd>Alt</kbd>+<kbd>A</kbd> | Pick all / pick none |
| <kbd>L</kbd> | Pick the whole molecule under the pointer |
| <kbd>H</kbd> / <kbd>Alt</kbd>+<kbd>H</kbd> | Hide the picked atoms / show everything |
| <kbd>.</kbd> or <kbd>F</kbd> | Zoom to the picked atoms |
| <kbd>1</kbd> / <kbd>3</kbd> / <kbd>7</kbd> / <kbd>9</kbd> | View along x / y / z; look from the other side |
| Middle-drag / <kbd>Shift</kbd>+middle-drag | Turn / pan the view |

### Several molecules

**Molecules** (below the 3D view) lists each separate molecule or ion — a substrate, a catalyst, a counter-ion, a solvent molecule — with its formula. For each one:

- **Pick** picks it (Shift-click adds it), so the Move tool or <kbd>G</kbd> / <kbd>R</kbd> moves only that molecule.
- **Hide** takes it out of view; **Lock** keeps it in place while you move the others.

Pick one atom in each of two molecules to set the **distance between them** (for example Pd···C when building a pre-complex); the molecule of the atom picked last moves. **Pull Apart** and **Push Together** move the picked molecule away from or towards the others, and **Arrange Apart** spreads them so that none is closer than 3 Å to another.

**Number the molecules as fragments** writes them as fragments in the input: for Gaussian, `Fragment=n` on each atom, `counterpoise=N` and a charge and multiplicity for each fragment (from the drawn charges; check them); for ORCA, `C(1)`-style labels. Hidden and locked atoms are cleared when atoms are added or deleted.

**My Fragments** saves your own groups — from SMILES, from atoms picked in 3D, or from a selection in the 2D drawing — and lists them in the Build tool and the 2D **Group** list.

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
