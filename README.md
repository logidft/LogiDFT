<div align="center">

<a href="https://logidft.github.io/LogiDFT/">
  <img src="logidft_logo.svg" alt="LogiDFT logo" width="160">
</a>

<h1>LogiDFT</h1>

<h3>Molecule builder, DFT log parser, job checker and Supporting-Information writer for Gaussian and ORCA</h3>

[![Website](https://img.shields.io/badge/launch-LogiDFT-263A67)](https://logidft.github.io/LogiDFT/)
[![Runs in](https://img.shields.io/badge/runs%20in-your%20browser-1f6feb)](#privacy)
[![Built with](https://img.shields.io/badge/built%20with-HTML%20%7C%20CSS%20%7C%20JS-e34c26)](#technologies)
[![License](https://img.shields.io/badge/licence-free%20for%20academia%20%26%20industry%2C%20non--commercial-f59e0b)](#license)
[![Last commit](https://img.shields.io/github/last-commit/logidft/LogiDFT?color=facc15)](https://github.com/logidft/LogiDFT/commits/main)

</div>

**LogiDFT** is a free workspace for computational and synthetic organic chemists. It builds Gaussian and ORCA input files, turns their output files into 3D structures, energy tables, reaction energy profiles and Supporting-Information text, checks finished jobs and writes corrected inputs, and writes the Supporting Information of a synthesis paper. It was developed by **Tushar Singha**, Department of Organic Chemistry, IISc Bengaluru.

## What It Does

LogiDFT has four workspaces, switched with the icons at the top left in this order: Builder, Analyse, Job Doctor and SI Writer. The [guide](https://logidft.github.io/LogiDFT/docs/) explains each one.

- **Builder workspace:** draws a molecule in 2D (with one-click functional groups such as tBu, CO₂Me, OTf, Bpin and PPh₃) or takes one pasted from ChemDraw (Edit ▸ Copy As ▸ MOL Text, SMILES or CDXML, then Ctrl+V in the drawing), shows it in 3D (including a white Publication style that matches the SI pictures), edits bonds, angles and dihedrals, cleans up the geometry with the MMFF94s force field (with a fallback for metals), and writes Gaussian or ORCA input files: optimisations, TS searches, scans, IRC, NMR and TD-DFT, a separate basis / ECP for metals (genecp or a %basis block), NBO, extra keywords, and a matching *name*_sp single-point file for composite energies.
- **Analyse workspace:** turns Gaussian and ORCA log files into Supporting-Information text, 3D structures, an energy table and a balanced, branched reaction energy profile. Its tabs are Files, Structures, Energy Table, Energy Profile, Analysis and SI.
  - **Analysis tab:**
    - *Energies:* quasi-harmonic corrections to the free energy (Grimme qRRHO or Truhlar entropy, Head-Gordon enthalpy), frequency scaling, temperature, and the standard-state correction from 1 atm to 1 M (or any concentration, set per structure). Composite energies pair `name.log` (freq) with `name_sp.log` (single point). Conformers are combined by Boltzmann weighting, the lowest member, or the ensemble free energy. The tab also gives the Kozuch–Shaik energetic span (TOF, TDTS/TDI, degree of TOF control) and a job health check (imaginary frequencies, termination, spin contamination, mixed levels of theory).
    - *Jobs:* optimisation convergence plots. IRC, relaxed-scan and NEB energy paths, with the geometry at each point, CSV and multi-frame XYZ export, and an "Open in Builder" option.
    - *Properties:* HOMO/LUMO and conceptual-DFT indices (μ, η, S, ω). Mulliken, NBO, Hirshfeld, CM5, APT and Löwdin charges, which can be drawn as labels in the 3D viewer. NMR shieldings converted to δ, with a linear-regression comparison to experiment. TD-DFT UV-Vis and IR spectra with broadening and scaling. ORCA `.hess` files are also read.
    - *Tools:* structure overlay and RMSD (Kabsch/Horn fit), distortion–interaction (activation-strain) analysis, and batch generation of follow-up inputs (IRC forward/reverse, freq, SP) as a .zip.
    - *Exports:* LaTeX (booktabs) and Word tables, .mol/.sdf/.cif/.xyz, and an energy-profile figure at journal column widths (SVG, or PNG at 300/600 dpi).
- **Job Doctor workspace:** checks a folder of finished Gaussian and ORCA jobs (termination and error type, convergence, imaginary frequencies against the job type, bonds changed, spin contamination, duplicate conformers, mixed levels of theory, missing frequency or IRC jobs), checks that a transition state's imaginary mode moves the intended bond, and writes corrected inputs (restart, robust SCF, displaced along a mode, QRC, IRC), one at a time or all in a .zip, for Gaussian or ORCA whichever program the log came from (the level of theory, solvent, cores and memory are carried across). Many checks and fixes follow AQME's QCORR (MIT licence); for a failed TS it builds a guess: a relaxed scan along the reacting bond, or QST2/QST3 (Gaussian) and NEB-TS (ORCA) inputs. From two structures alone (Int1 and Int2, logs or input files in any atom order) it matches the atoms automatically and writes a TS guess input (interpolated, QST2/QST3, NEB-TS or a relaxed scan). When several pairings change equally few bonds (for example [1,3] and [3,3] shifts) it offers them all, and any atom can be re-paired by hand.
- **SI Writer workspace:** writes the Supporting Information of a synthesis paper: procedures, characterization data (with HRMS, yield and NMR checks), spectra with "View Spectra" links, tables, figures, references and the DFT section. It imports an existing SI from Word, keeping tables, ChemDraw drawings and spectra (still editable in ChemDraw and MestReNova after export), and exports Word and PDF.

## Guide

The guide is at [logidft.github.io/LogiDFT/docs](https://logidft.github.io/LogiDFT/docs/). Its source is in `docs-src` (built with [VitePress](https://vitepress.dev) into `docs`).

## Privacy

Files are parsed locally in your browser. LogiDFT has no upload, no server-side storage and no login, so your unpublished data never leaves your device.

## Technologies

HTML, CSS and vanilla JavaScript. No build step and no backend.

- [3Dmol.js](https://3dmol.csb.pitt.edu/) for the 3D viewer.
- [OpenChemLib](https://github.com/cheminfo/openchemlib-js) (BSD-3-Clause) for MMFF94s geometry clean-up in the Builder.
- [docx](https://docx.js.org) and [jsPDF](https://github.com/parallax/jsPDF) for Word and PDF export, loaded on demand with integrity checks.
- Job Doctor checks and fixes follow [AQME](https://github.com/jvalegre/aqme)'s QCORR and [pyQRC](https://github.com/patonlab/pyQRC) (both MIT); the TS guess interpolation uses the image-dependent pair potential (IDPP) of Smidstrup *et al.* (2014).

## License

Copyright (c) 2026 Tushar Singha. All rights reserved, except as follows.

LogiDFT is **free to use for academic and industry work**, including research, teaching and internal R&D, and the source is open for you to read, modify and contribute to.

**Commercial use is not permitted** without written permission from the author. This includes selling LogiDFT or a derivative, bundling it into a paid product, and offering it as a paid service. Please keep the copyright notice and the credit to the author.

This is a source-available licence, not an OSI-approved open-source licence. For commercial licensing or any other permission, write to the author.

## Contribute

Contributions from academia and industry are welcome, whether you are a chemist, a developer or both.

- **Report a bug or suggest a feature:** open an [issue](https://github.com/logidft/LogiDFT/issues). Sample log files help a lot (please remove anything unpublished or confidential first).
- **Add or improve a parser:** support for another program or log format, or another output format, is especially welcome.
- **Send a pull request:** fork the repository, make your change on a branch and open a pull request describing what it does and how you tested it.
- **Share ideas:** write to the author with suggestions, questions or collaboration proposals.

By contributing, you agree that your contribution may be distributed under the licence above.

## Developer

**Tushar Singha**, PhD scholar, Department of Organic Chemistry, Indian Institute of Science, Bangalore.

[Email](mailto:tushraas@iisc.ac.in) · [LinkedIn](https://www.linkedin.com/in/tushraa) · [Google Scholar](https://scholar.google.com/citations?user=_lpZUwwAAAAJ&hl=en) · [ORCID](https://orcid.org/0000-0002-9424-6460)


<div align="center">

© 2026 Tushar Singha, Indian Institute of Science, Bengaluru.

</div>
