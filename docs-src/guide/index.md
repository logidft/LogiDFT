# LogiDFT

A browser workspace for building molecules, analysing and checking DFT jobs, and writing Supporting Information.

---

Four workspaces, switched with the icons at the top left:

| Workspace | What it does |
| --- | --- |
| **Builder** | Draw in 2D, edit in 3D (atoms, groups, bonds, symmetry, coordinates), write Gaussian or ORCA inputs. |
| **Analyse** | Read log files: energies, thermochemistry, energy profile, 3D structures, properties, DFT part of the SI. |
| **Job Doctor** | Check finished jobs (errors, convergence, imaginary frequencies, transition-state modes, duplicates, mixed levels of theory); write corrected inputs. |
| **SI Writer** | Write the Supporting Information (SI): procedures, characterization data, spectra, references, checks, Word / PDF export. |

## Requirements

- **Browser**: a recent Chrome, Edge, Firefox or Safari on a desktop or laptop.
- **Internet**: loads the 3D viewer and Word writer from public CDNs. Your files are not sent anywhere.
- **Files**: **Gaussian** (`.log`, `.out`) and **ORCA** (`.out`, `.hess`) outputs; **Word** (`.docx`) SI to import ([Importing a Word SI](./word-import)); **Spectra** as PNG, JPEG, PDF or pasted from MestReNova.

## Getting started

1. Open [LogiDFT](https://logidft.github.io/LogiDFT/).
2. Pick a workspace on the start screen. Click the LogiDFT logo to return to it.
3. Drop your files on the page, or use the workspace's open button.

In Chrome or Edge, install it (address-bar icon) to open it in its own window.

See [Basic Usage](./builder) for each workspace. **About** (ⓘ, top right) links to this guide and the GitHub source.

## Your data and privacy

Files are read in your browser: no upload, no server storage, no login. Unpublished data never leave your computer, except that a Builder lookup by name or CAS number sends the typed name to PubChem.

- **Analyse and Builder** keep work until the page closes (Analyse: **Save Project** saves a `.logidft` file).
- **SI Writer** saves the project in the browser as you type, pictures included. **Save Project** gives a `.json` backup.
- **On a shared computer**: **Save Project**, then **New** to empty the project and delete its pictures from the browser. Opening another project or importing a Word SI also deletes the old pictures.
- **Only open project files from people you trust.** LogiDFT checks them, but they remain someone else's data.

## Citing LogiDFT

If LogiDFT helped, please mention it in your SI with a link to the [source code](https://github.com/logidft/LogiDFT).

## Licence

Free for academic and industry work (research, teaching, internal R&D). Selling it, bundling it into a paid product or offering it as a paid service needs the author's written permission. See the [licence](https://github.com/logidft/LogiDFT#license).
