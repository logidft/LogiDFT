# Importing a Word SI

SI Writer turns an existing Word SI (`.docx`) into an editable project. Use **Open…** and pick the file.

## What is read

| In the Word file | In SI Writer |
| --- | --- |
| Title page (title, authors, affiliation, email) | Title page |
| Headings | Sections and sub-headings |
| Compound entries ("Name (**1a**)…") | Compounds: procedure, appearance, yield and each data line in its field |
| General procedures | General procedure blocks |
| Tables (merged cells, shading, coloured text) | Tables |
| Pictures and ChemDraw drawings | Figures, compound schemes and table pictures |
| Spectra and captions | Spectra, matched to compound and type |
| "View Spectra" / "View Procedure" links | One link per spectrum (**View ¹H**, **View ¹³C**, **View HPLC** …) in the link colour |
| "Enantiomeric ratio: 96:4 … determined by HPLC …" | Enantiomeric ratio fields (ratio, method, column, eluent, flow, temperature, wavelength, τminor, τmajor); other wording kept under Other data |
| HPLC / SFC traces, IR and other spectra | One section per kind after the shared NMR section (HPLC racemate first) |
| Cartesian coordinates | Compact coordinate blocks |
| Short centred labels (e.g. under DFT structures) | Centred labels |
| References | Numbered references |

ChemDraw and MestReNova pictures (EMF / WMF) show on the pages; a structure floating over a spectrum is combined with it.

## The author's data is never changed

Nothing the author wrote is changed silently:

- Yield, mass and mmol come from the sentence naming the product ("… to afford **5c** … (52 mg, 0.20 mmol, 40%)"), never a reagent or earlier step. That sentence is kept as written.
- Notes after an NMR list ("C-3 not observed") are kept. "Data agree with the literature" marks the compound as known, with its reference.
- An unreadable data line (a typo, or an HRMS formula that does not fit the ion) is kept as written and listed in the import report.
- Brackets around "(See Spectra)" go with the link; a contents page without dot leaders is not read as a section.

## Editable ChemDraw and MestReNova objects

The original objects are kept and re-embedded in the exported Word file: double-click a scheme for ChemDraw, a spectrum for MestReNova. Floating structures stay floating and editable.

A spectrum picture you rotate or trim becomes a plain picture.

## After importing

Open the **Checks** tab for what to correct (e.g. an HRMS value or yield that does not match) and the import report (compounds, spectra, tables and figures read).
