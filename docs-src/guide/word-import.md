# Importing a Word SI

SI Writer can read an existing SI written in Word (`.docx`) and turn it into an editable project. Use **Open…** and pick the `.docx` file.

## What is read

| In the Word file | In SI Writer |
| --- | --- |
| Title page (title, authors, affiliation, email) | Title page |
| Headings | Sections and sub-headings |
| Compound entries ("Name (**1a**)…") | Compounds, with procedure, appearance, yield and each data line read into its field |
| General procedures | General procedure blocks |
| Tables (merged cells, shading, coloured text) | Tables |
| Pictures and ChemDraw drawings | Figures, compound schemes and table pictures |
| Spectra and their captions | Spectra, matched to their compound and type |
| "View Spectra" / "View Procedure" links | Removed from the text; each entry gets one link per spectrum (**View ¹H**, **View ¹³C**, **View HPLC** …) in the document's link colour |
| "Enantiomeric ratio: 96:4. The enantiomeric ratio was determined by HPLC analysis using … column (…)" | Read into the Enantiomeric ratio fields (ratio, method, column, eluent, flow, temperature, wavelength, τminor, τmajor); a line in another form is kept as written under Other data |
| HPLC / SFC traces, IR and other spectra | Each kind in its own section after the NMR spectra (HPLC racemate first); NMR spectra share one section |
| Cartesian coordinates | Compact coordinate blocks |
| Short centred labels (e.g. under DFT structures) | Centred labels |
| References | Numbered references |

ChemDraw and MestReNova pictures (EMF / WMF) are drawn so they show in the pages. A structure floating over a spectrum is combined with it.

## The author's data is never changed

When a Word SI is imported for review, nothing the author wrote is changed silently:

- The yield, mass and mmol of a compound come from the sentence that names the product ("… to afford **5c** as a white solid (52 mg, 0.20 mmol, 40%)"), never from a reagent ("NaH (…, 60% dispersion)") or an earlier step. That sentence is printed as the author wrote it, notes such as "3:1 rr, after two columns" included.
- Notes after an NMR list ("C-3 not observed", "\*\*Two signals overlap", "(two rotamers)") are kept with every peak. A sentence saying that the data agree with the literature marks the compound as known, with its reference.
- A data line that cannot be read in full (a missing comma or bracket, a typo such as "1650 (s0" or "calcd. for." or an HRMS formula that does not fit the ion) is printed exactly as written, and the import report lists it for checking.
- The brackets around "(See Spectra)" links go with the link, and a contents page typed without dot leaders ("General Methods S2") is not read as a section.

## Editable ChemDraw and MestReNova objects

The original ChemDraw and MestReNova objects are kept with the pictures. In the exported Word file they are embedded again, so double-clicking a scheme opens ChemDraw and double-clicking a spectrum opens MestReNova. Structures that floated over a spectrum float over it again, each editable on its own.

If you rotate or trim a spectrum picture in SI Writer, it becomes a plain picture, as it no longer matches the original object.

## After importing

Open the **Checks** tab: it lists what to correct, for example an HRMS value that does not match its formula or a yield that does not match its mmol. The import report there also says how many compounds, spectra, tables and figures were read.
