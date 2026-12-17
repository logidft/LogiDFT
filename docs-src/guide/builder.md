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

## Writing input files

Gaussian (`.gjf`) and ORCA (`.inp`) files for:

- optimisations and frequencies, TS searches, relaxed scans and IRC;
- NMR and TD-DFT;
- a separate basis set / ECP for metals (`genecp` or a `%basis` block), NBO and extra keywords.

A matching `name_sp` single-point file can be written alongside, for composite energies.
