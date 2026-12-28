# Release Notes

## Site

- New logo colours: midnight-blue tile, gold-to-amber profile.
- **About** (ⓘ, top right) links to this guide and the source code; a **Developer** page.

## December 2026

### App

- **Start screen** with four workspace cards. The logo brings it back; <kbd>Esc</kbd> closes it. Dropped files open as before.
- **Ctrl+S everywhere**: saves the project (Analyse, SI Writer), **Save as…** (Builder), the report (Job Doctor).
- **Faster**: scripts load in parallel (first visit about 4× sooner), fonts come from LogiDFT itself, and long SIs redraw only what changed.
- **Install as an app** in Chrome and Edge.
- Top bar keeps its icons on one row in narrow windows.
- Buttons and tabs in title case.

### SI Writer

**New**

- **Draw a Scheme**: the drawing tools plus arrows, plus signs, text, group labels on bonds (CO₂Me, OTBS), colours and rotation by a typed angle. Reads the roles, compound numbers, equiv and conditions, and **fills the reaction table**. Copy and paste with ChemDraw as CDXML; open and save `.cdxml`. Inserted as a sharp picture that opens again with **✎ Edit**.
- **Editable ChemDraw in the Word SI**: a drawn scheme is now embedded in the exported Word document as a ChemDraw object (binary CDX in an OLE object, written from the public CDX format), so it opens in ChemDraw on double-click; the picture remains the preview. First release — structures, labels, text and arrows, in black; falls back to the picture when ChemDraw is not installed.
- **Colours**: the highlight and ring-fill tools now have their own colour choosers (click the tool again), and every colour picker remembers your **last 12 colours** across sessions.
- **Document Settings**: a ChemDraw-style panel (File ▸ Document Settings…) to set the drawing's style live — fixed bond length, bond spacing (% or absolute), line / bold / margin / hash widths, chain angle, label size and bold, caption font, R/S and atom-number indicators — in points, inches or cm, with Reset to ACS.
- **SVG export**: File ▸ Save as SVG / Copy as SVG writes the scheme as a vector SVG at true page sizes, editable in Illustrator or Inkscape and matching the inserted picture.
- **R-Group Table**: label the variable atoms R, R¹, R² … and give the substituents for each (Me, Ph, OMe … or SMILES); a scope table (Entry · R-groups · Yield) is placed under the drawing, with an option to lay out one labelled structure per row.
- **Offline Name to Structure**: common reagents and solvents and simple systematic names resolve offline (no network); anything else falls back to PubChem.
- **Scheme tools, batch 1** (closer to ChemDraw): eight arrow types including curved electron-pushing arrows, chain tool, brackets with labels, boxes, lone pairs, bold / hollow wedge / wavy / dashed / dative bonds, align and space evenly, italic text.
- **Arrow end handles**: a selected arrow shows head and tail handles you drag with the cursor to re-aim or lengthen it, and a mid handle to bend a curved arrow (as in ChemDraw).
- **Highlight and ring fill**: shade atoms, bonds or the inside of a ring in a colour, in the drawing and the SI picture.
- **Clean Up** acts on the selected structure only when something is selected (the whole drawing otherwise).
- **ChemDraw Magic hotkeys**: hover an atom (the blue hotspot) and press a key to add bonds, rings, groups, charges and labels, or a key over a bond for its order and style; Enter / Space move between the molecule and the hotspot; Ctrl / Alt / Shift + arrows for the reaction, rotation and move shortcuts.
- **Chemical Properties**: logP and MR (Crippen), tPSA (Ertl), donors / acceptors, rotatable bonds, rule of five, Joback boiling and melting points and heats of formation, offline (values agree with RDKit's).
- **Pen, generic labels, atom numbers**: freehand curves (also through CDXML), R, R¹–R⁴, X, Ar and other generic labels, Show Atom Numbers.
- **Matched to a ChemDraw file at high zoom**: the attached letter sits on the atom (Cl, HN, Me on the left), labels on ChemDraw's baseline, bonds stop at the letter shape plus the document margin, bold front edges of rings, ChemDraw arrowhead sizes, document bold width, hash spacing and margin, ChemDraw line height.
- **ChemDraw bonds and names**: bonds drawn in ChemDraw's ACS style, regular atom labels with bold as an option, and the compound's name and formula filled from the drawn structure or the scheme's product (asks before replacing).
- **ChemDraw-style scheme window**: full window with File / Edit / View / Object / Structure / Text menus, a document and text bar, a tool palette with sub-palettes, a white print-look page, marquee, scale handles, atom text typed over atoms, styled bonds drawn directly, a status bar with formula, MW and exact mass.
- **Scheme tools, batch 3**: TLC plate with lanes and Rf, tables, orbitals (p, s, sp³, d), mass-fragmentation cuts with exact masses, atom-to-atom mapping, numbered arrows, fonts, plain lines and ovals, Contract to label, adamantane and norbornane templates.
- **Scheme tools, batch 2**: templates (chair, heteroaromatic rings, L-amino acids and sugars with correct stereo), show R/S, Expand label, Group / Ungroup, Bring to front / Send to back, text size.
- **Better ChemDraw import** (tested on a ChemDraw 21 file): nicknames, reagents typed as labels, mmol as the scale, temperature ranges, the document's line width and label size.
- **Picture size** in % or px with an aspect-ratio lock and **Reset**.
- **Undo / Redo** (preview header, <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Y</kbd>) for every change, last 100 steps.
- **Edit on the page**: double-click text on the page and type; formatting and links are kept.
- **Numbering check**: out-of-order numbers (3c before 3b) and missing letters.
- **Enantiomeric ratio** with HPLC / SFC conditions, checked against the ee and read from Word.
- **Spectra sections by kind** (NMR, HPLC, IR, Other), made as needed.
- **Table of Contents** with sub-headings; PDF bookmarks to match.
- **Pages flow** like Word; a compound's name, structure and first paragraph stay together.
- **Draw or Find a Structure**: formula, MW, HRMS mass and elemental analysis offline; PubChem look-up; **CAS No.** field with check digit; periodic table.
- **IUPAC names from the drawing**, offline, IUPAC 2013 or **ChemDraw** style, with R/S, E/Z, r/s and Ra/Sa; covers nearly all common SI compounds and reports what it cannot name.
- **Review**: checks as comments, your own comments, Word export with tracked changes.
- **References**: import RIS, EndNote, BibTeX, PubMed; ACS, RSC, Wiley, Elsevier, Thieme, Nature, Science styles.
- **PDF export** directly, with bookmarks and working links.
- **Word import**: tables, figures, ChemDraw drawings, spectra and links, one link per spectrum, HPLC section; yields, NMR notes and typos read faithfully.
- **Pictures in rows** (up to 3, chosen gap); **editable ChemDraw / MestReNova objects** in Word.
- **Spelling** with about 81,000 chemical names (offline), and a style checker (*mol%* and *mol %* both accepted).
- Auto-writing of procedures, DFT section from Analyse, link colours, hideable outline.

**Fixes**

- The dr method is written (4:1 dr by crude ¹H NMR).
- A hand-edited procedure still gets its blanks filled; three long help notes removed from the compound editor.
- Page Size (A4 / Letter) applies; figures keep their captions; Move Up / Down greyed at the ends; **electron mass** updates the HRMS value.
- New SIs no longer start with an empty HPLC section.

### Builder

- **3D tool bar folds away** (spanner, <kbd>T</kbd>).
- **Blender-style keys**: <kbd>G</kbd> / <kbd>R</kbd> with axis locks and typed values, views along x / y / z.
- **Molecules panel**: pick, hide, lock each molecule; set distances; counterpoise fragment numbers.
- **MMFF94s** for Clean Up, Relax and Auto-optimise (built-in force field for metals, boron, radicals).
- **Edit in 3D** (Pick, Move, Build, Link, Gauge), **Coordinates**, **Symmetry**, **Layers** with RMSD.
- My fragments, PubChem by name or CAS No., paste from ChemDraw (MOL, SMILES, CDXML), Publication 3D style, textbook Clean-up, settings read from inputs and logs.
- Fixes: PubChem box in the SMILES dialog, tool bar no longer covers **Rebuild 3D from Sketch**, rings go to the free side, undo right after a toolbar click.

### Job Doctor

- New workspace: checks a folder of finished Gaussian / ORCA jobs and writes corrected inputs (one, or all in a `.zip`).
- **AQME QCORR** checks and fixes.
- **TS checks**: bonds the imaginary mode moves, the mode in 3D, QRC / IRC inputs, IRC plots.
- **TS guess** from a failed TS job (scan, QST2/QST3, NEB-TS) or **from two structures** with automatic atom matching (IDPP).
- **Write For** Gaussian or ORCA, whatever program the log came from.

### Analyse

- Tabs: Files, Analysis, Structures, Energy Table, Energy Profile, SI. **Reference** and **Unit** in the Energy Table header, **Style** in the Energy Profile header.
- **Analysis** tab (thermochemistry, conformers, properties, spectra, paths); **SI** tab with Word / PDF and structure pictures.
- Draggable profile points; Save SVG / PNG in the panel header; TS animation in Publication style.
- Fix: a reopened project's SI settings reach the preview, Word, PDF and SI Writer.
