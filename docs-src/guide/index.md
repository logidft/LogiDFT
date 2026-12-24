# LogiDFT

A browser workspace for building molecules, analysing and checking DFT jobs, and writing Supporting Information.

---

LogiDFT builds Gaussian and ORCA input files, turns their output files into 3D structures, energy tables, reaction energy profiles and Supporting-Information text, checks finished jobs, and writes the Supporting Information (SI) of a synthesis paper. It has four workspaces, switched with the icons at the top left of the app:

| Workspace | What it does |
| --- | --- |
| **Builder** | Draws a molecule in 2D, edits it directly in 3D (atoms, groups, bonds, symmetry, coordinates) and writes Gaussian or ORCA input files. |
| **Analyse** | Reads log files: energies, thermochemistry, the energy profile, 3D structures, properties and the DFT part of the SI. |
| **Job Doctor** | Checks a folder of finished jobs (errors, convergence, imaginary frequencies, transition-state modes, duplicates, mixed levels of theory) and writes corrected inputs. |
| **SI Writer** | Writes the whole SI: procedures, characterization data, spectra and references, with checks and Word / PDF export. |

## Requirements

### Browser

- **Chrome, Edge, Firefox or Safari**: a recent version on a desktop or laptop.
- **Internet**: the page loads its 3D viewer and the Word writer from public code libraries (CDNs). Your files are not sent anywhere.

### Files

- **Gaussian** (`.log`, `.out`) and **ORCA** (`.out`, plus `.hess`) output files.
- **Word** (`.docx`) to import an existing SI. See [Importing a Word SI](./word-import).
- **Spectra** as PNG, JPEG or PDF, or pasted from MestReNova.

## Getting started

1. Open [LogiDFT](https://logidft.github.io/LogiDFT/).
2. Pick a workspace on the start screen. Later, switch with the icons at the top left, or click the LogiDFT logo to see the start screen again.
3. Drop your files on the page, or use the workspace's open button.

In Chrome or Edge you can also install LogiDFT (the install icon in the address bar). It then opens in its own window, like a desktop program.

The [Basic Usage](./builder) pages walk through each workspace. In the app, the **About** button (ⓘ, top right) has a link to this guide and to the source code on GitHub.

## Your data and privacy

Files are read in your browser. LogiDFT has no upload, no server-side storage and no login, so unpublished data never leave your computer. The one exception is a Builder lookup by name or CAS number: only the name you type is sent to PubChem.

- **Analyse and Builder** keep their work until the page is closed. Save a project to keep it (Analyse: **Save Project**, a `.logidft` file).
- **SI Writer** saves the open project in the browser as you type (pictures included), so it is still there when you open the page again. Use **Save Project** for a `.json` file you can move to another computer or back up.
- **On a shared computer**, remove your SI Writer work when you finish: **Save Project** to keep a copy, then **New** empties the project and deletes its pictures from the browser. Opening another project or importing a Word SI also deletes the pictures the previous project used.
- **Only open project files from people you trust.** LogiDFT checks what it reads from them, but a project file is still someone else's data.

## Citing LogiDFT

If LogiDFT helped your work, please mention it in your Supporting Information, with a link to the [source code](https://github.com/logidft/LogiDFT).

## Licence

LogiDFT is free for academic and industry work, including research, teaching and internal R&D. Commercial use (selling it, bundling it into a paid product or offering it as a paid service) needs written permission from the author. See the [licence](https://github.com/logidft/LogiDFT#license).
