# Writing an SI with SI Writer

**SI Writer** writes the Supporting Information of a synthesis paper: methods, procedures, data, spectra, schemes, tables, references and the DFT section, with checks and Word / PDF export.

## The screen

| Area | What it does |
| --- | --- |
| **Outline** (left) | Title page, contents, sections, compounds. <kbd>Ctrl</kbd>+<kbd>K</kbd> searches it. Dots show each compound's state (procedure, data, spectra, needs attention). The panel button folds it to a strip. |
| **Pages** (middle) | The SI as it prints. Click a block to edit it. Zoom with **−** / **+** / **Fit** or <kbd>Ctrl</kbd>+wheel (40–200%). **Undo** / **Redo** sit at the left of this header. |
| **Inspector** (right) | Edits what is selected, then **Spectra**, **Links**, **Style**, **Export**, **Checks**, **Review**. |

**New** starts an empty SI, **+ Compound** adds a compound, **Open…** opens a project (`.json`) or a Word SI (`.docx`, see [Importing a Word SI](./word-import)).

## A compound entry

Enter the name, label, procedure, appearance, yield and data (TLC, NMR, IR, HRMS, mp, optical rotation, enantiomeric ratio). They print in the usual order: mp, TLC, rotation, er, NMR, IR, HRMS, elemental analysis.

- NMR lists are ordered with *J* values and integrals; a note after a list is kept.
- The HRMS calculated mass follows the formula.
- The dr goes into the product clause: *(31 mg, 61%, 4:1 dr by crude ¹H NMR)*.
- **Enantiomeric ratio** (tick *Enantioenriched*): ratio, method (HPLC / SFC), column, eluent, flow, temperature, wavelength, τ<sub>minor</sub>, τ<sub>major</sub>. Empty fields are left out. Checks flag a missing ratio and an ee that does not match it (96:4 = 92% ee).

### Reaction table and procedure

- The table (reagents, equiv, MW, solvent, conditions, work-up) writes the procedure, with amounts, mmol and yield worked out.
- With **Keep the procedure in step with this table** ticked, the procedure follows the table until you edit it yourself. **Write the Procedure** rewrites it from the table.
- A drawn scheme can fill the table: see [Drawing a scheme](#drawing-a-scheme).

## Drawing or finding a structure

**Draw / Find Structure** (next to the name) and ✎ on a reaction-table row open the drawing window, with the Builder's tools and periodic table (45 elements). Draw, paste (MOL text or SMILES; in ChemDraw **Edit ▸ Copy As ▸ MOL Text**), or search PubChem by name, CAS No. or SMILES.

| Where it comes from | What |
| --- | --- |
| **The drawing, offline** | Formula, MW, exact mass of the HRMS ion, elemental analysis, SMILES, **IUPAC Name** |
| **PubChem, only when you click** | IUPAC name, CAS No., CID, common and other names |

- **Use for Compound** fills the name, formula and CAS No. and keeps the drawing (**Edit Structure** opens it again). **Add as Reagent** / ✎ fill a reagent row (name, MW, CAS No.). Filled values are replaced only after you confirm.
- The CAS No. check digit is checked under **Checks**.

::: warning Unpublished compounds
A search sends only what you type. **Look Up This Drawing in PubChem** sends the structure as SMILES: do not use it for structures you have not published. Formula and masses never leave your computer.
:::

### The IUPAC name

Worked out offline (IUPAC 2013). **Name Style** switches to ChemDraw-style names and remembers the choice. Stereo follows the drawing: R/S (also S, P centres), E/Z, r/s on rings, Ra/Sa for biaryls and allenes. The name never depends on drawing order. For metal complexes, polymers or ring systems of six or more rings it says so instead of guessing. A PubChem name is used unless you tick the generated one. Check any generated name before publishing.

::: details What it can name
Open chains up to 40 carbons; aromatic, saturated and partly hydrogenated heterocycles; fused systems up to five rings (indole, quinoline, carbazole, steroids, pentacene); bridged and cage systems (bicyclo[x.y.z], adamantane, cubane, cyclophanes); spiro compounds; macrocycles; ring assemblies; multiplicative names. Functional groups from acids, esters, amides, ketones, amines and halides to sulfur, selenium, phosphorus, boron and silicon compounds, λ-convention hypervalent iodine and phosphorus (IBX, DMP, ylides), salts, betaines, carbamates, ureas, oximes, hydrazones, azides, diazo compounds, amino acids and peptides, sugars, isotope labels, salts and hydrates.
:::

## Drawing a scheme

**Draw Scheme…** (under **Structure / Scheme** of a compound, or in a figure) opens the same drawing tools, plus:

| Tool | Use |
| --- | --- |
| **Arrow** | Drag from tail to head (15° steps; <kbd>Shift</kbd>: any angle). A click makes a standard arrow. |
| **Plus** | Click to place a plus sign. |
| **Text** | Click and type. Numbers after a letter become subscripts (CH2Cl2 → CH₂Cl₂); `**3a**` is bold, `*n*-Bu` italic. <kbd>Enter</kbd> keeps, <kbd>Shift</kbd>+<kbd>Enter</kbd> new line; double-click to edit. |
| **R** (label) | Click a bond end and type a group (CO2Me, OTBS, NHBoc). Written as in ChemDraw (MeO₂C on the left) and counted in the formula. |
| **Arrow type** | Arrow, dashed, equilibrium, resonance, retrosynthetic, no reaction, curved (2 e⁻), curved (1 e⁻, fishhook). Double-click a curved arrow to bend it the other way. |
| **Chain** | Drag from an atom or empty space; the bond count follows the drag (<kbd>Shift</kbd>: zigzag to the other side). |
| **Brackets** `[ ]` `( )` | Drag around a structure; double-click a bracket to write its label (n, ‡, +). |
| **Box** | Drag to frame part of the scheme, solid or dashed. Click a box at its edge to select it. |
| **Lone pair** | Click an atom to add a pair of dots, up to three (<kbd>Shift</kbd>: remove one). |
| **Bond style** | Bold, hollow wedge, wavy, dashed or dative: pick it, then click a bond (again for plain). |
| **Align…** | Lines up the selected structures and objects (edges, centres, middles) or spaces them evenly. |
| **Template** | Rings (chair cyclohexane, heteroaromatics, morpholine …), the L-amino acids and sugars, with correct wedges; pick one and click to place it. |
| **Text size** | 8–18 pt for the selected text and new text. |
| **Arrange…** | Group / Ungroup (a group is selected and moved as one), Bring to front, Send to back, Expand label (CO2Me → atoms; the formula stays the same). |
| ***R/S*** | Shows the R / S label of each stereocentre drawn with a wedge, also in the picture. |
| **TLC plate** | Drag to place, then type one lane per line: `Co: 0.55, 0.30`. Double-click to change. |
| **Table** | Drag to place, then type rows with cells separated by `|` (first row = header, journal rules). |
| **Orbital** | p, s, sp³ or d, on an atom or anywhere; double-click turns it 45°. |
| **Mass fragmentation** | Click a bond: a cut line with the formula and exact mass of each side (H as in the whole molecule). The labels are text grouped with the line. Ring bonds need two cuts and are refused. |
| **Atom map** | Click atoms in order to number them (reaction mapping); click again to remove. |
| **Font** / **More…** | Arial, Helvetica, Times New Roman, Calibri or Courier New for text; Contract to label… (selected atoms → CO2Me, checked against the formula), Number the arrows. Arrow types also include a plain **Line**; boxes can be **Oval**. |
| **Templates** | Also adamantane and norbornane. |

- **Rotate**: select (lasso; double-click = a whole structure), then type an angle and click ↺ / ↻, use ±15°, or drag the blue handle (<kbd>Shift</kbd>: 15° steps). Text stays upright.
- **Colour**: select atoms, bonds, a part or a whole structure, arrows or text, then a swatch or **Custom…**. The default swatch prints black.
- **Read from the Scheme** (right) lists each structure and text with a guessed role: left of the arrow = starting material, above / below = reagents, catalysts (< 0.5 equiv), solvent and conditions, right = product. Compound numbers, equiv, mol % and yield are read from the text under each structure. Change any role with its menu.
- **Fill Reaction Table** puts the reagents (equiv, mol % → equiv), solvent (and M), temperature, time, light and atmosphere into the compound's table. Filled rows are replaced only after you confirm.
- **Insert into SI** adds a sharp picture (one bond = 14.4 pt, as ChemDraw's ACS style; white paper, black lines). Set its size in % or px first, or later under the picture. **✎ Edit** under the picture opens the drawing again; **Update in SI** replaces it.

### ChemDraw

| Direction | How |
| --- | --- |
| **From ChemDraw** | Select the scheme, **Edit ▸ Copy As ▸ CDXML Text** (or MOL Text), then <kbd>Ctrl</kbd>+<kbd>V</kbd> in the drawing. Structures, labels, wedges, arrows, plus signs, text and colours come in editable. |
| **To ChemDraw** | <kbd>Ctrl</kbd>+<kbd>C</kbd> in the drawing (nothing selected = all) or **Copy for ChemDraw**, then <kbd>Ctrl</kbd>+<kbd>V</kbd> in ChemDraw. |
| **Files** | **Open .cdxml / .mol…** and **Save as .cdxml**. Save a `.cdx` as `.cdxml` in ChemDraw first. |

- A plain <kbd>Ctrl</kbd>+<kbd>C</kbd> in ChemDraw gives the browser only a picture (browsers cannot read ChemDraw's own clipboard format); the sketcher says so.
- Read from ChemDraw: nicknames and labels (Me, OTBS), bond styles, every arrow type above (curved arrows as arcs), brackets, rectangles, coloured parts, bold / italic / sub- / superscript text, and the document's style (line width, label size, bond length) for the SI picture. Reagents typed as labels ("Et₃N (1.0 equiv)") become text; "(10 mmol)" under the starting material sets the scale.
- Not read (counted in the message): free curves, orbitals, TLC plates, tables and other drawing objects. Lone pairs, bracket labels, orbitals, TLC plates, tables, atom maps and groups are not sent back to ChemDraw (they stay in the SI picture). Binary `.cdx` files: save them as `.cdxml` in ChemDraw first.

## Pictures and figures

- **W** / **H** under each picture set its size in **%** of its own size or **px** (1 px = 1 pt). The lock 🔒 keeps the aspect ratio; **Reset** returns to the own size. Wider than the text, a picture is scaled to the text width.
- **+ Figure** in a section, then **+ Picture…** (PNG, JPEG, ChemDraw EMF/WMF, PDF pages) or **Draw Scheme…**. Options: **Pictures per row** (1–3), **Gap** (6–30 pt), **Size** (75 / 50 / 35%), **Caption**.
- Sections also hold paragraphs, sub-headings, general procedures, tables and coordinate blocks; a short paragraph can be a **Centred label**.

## Editing on the page

Double-click a title, sub-heading, paragraph or procedure on a page and type there. <kbd>Ctrl</kbd>+<kbd>B</kbd> / <kbd>I</kbd> bold / italic, <kbd>Ctrl</kbd>+<kbd>=</kbd> subscript, <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>=</kbd> superscript. Compound, reference and product links stay linked; paste is plain text. <kbd>Enter</kbd> or a click elsewhere keeps, <kbd>Esc</kbd> drops. Data lines (NMR, HRMS …) come from fields: click one to open its field.

## Undo and redo

**Undo** / **Redo** or <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Y</kbd> take back any change: typing (a burst is one step), deletions, moves, check fixes, settings, page edits, schemes. Hover over Undo to see the step. The last 100 steps are kept until another project opens.

## Spectra

Drop spectra (PNG, JPEG, PDF pages) on a compound or paste from MestReNova (<kbd>Ctrl</kbd>+<kbd>V</kbd>). Each gets a caption and a link (**View ¹H**, **View ¹³C** …); a compound's HPLC traces share one **View HPLC** link. See [Spectra links and checks](./si-checks).

| Section | Holds |
| --- | --- |
| **NMR Spectra** | all NMR (1D, DEPT, 2D) — always there |
| **HPLC Traces** | HPLC / SFC, racemate first |
| **IR Spectra** | IR |
| **Other Spectra** | type *Other* |

HPLC, IR and Other sections appear with their first spectrum and go with the last. Untick **HPLC, IR and other spectra each in their own section** (Links tab) to keep all spectra in one section.

**Pages** flow like Word: a compound starts right after the previous one; its name, structure and first paragraph stay together; a spectrum stays on one page with its caption. The **Table of Contents** lists sections and sub-headings with page numbers (Heading 2 in Word, bookmarks in the PDF).

## References

**+ Reference** adds one by hand; **Cite reference…** cites it in any text. **Import References…** reads RIS (`.ris`), EndNote (`.enw`, `.xml`), BibTeX (`.bib`) and PubMed (`.nbib`); doubles (same DOI or text) are skipped. Check journal abbreviations after importing.

**Reference Style** rewrites the list at once:

| Style | Journals | List number |
| --- | --- | --- |
| ACS | J. Org. Chem., Org. Lett., JACS | (1) |
| RSC | Chem. Sci., Chem. Commun., OBC | 1 |
| Wiley | Angew. Chem., Chem. Eur. J. | [1] |
| Elsevier | Tetrahedron, Tetrahedron Lett. | [1] |
| Thieme | Synthesis, Synlett | (1) |
| Nature | Nat. Chem., Nat. Commun. | 1. |
| Science | Science, Sci. Adv. | 1. |

References in ACS form (authors; title; journal, year, volume, pages) change style; other text (software, notes) is left as it is and counted.

## Reviewing

**Review** (top bar) opens the Review tab:

1. **Run Checks**, then **Add Selected** / **Add All** to turn results into comments.
2. **Add a Comment** on the selected part (compound, paragraph, section, title page).
3. **Comments**: click to show the part, **Resolve** to set aside (not exported), ✕ to delete. Parts with open comments are shaded (never exported).
4. **Export Tracked Word File** (`…_reviewed.docx`): comments in Word's margin; one-fix style and spelling results (*25oC* → *25 °C*) as tracked changes to accept or reject.

**Reviewer** names the author. Comments are saved in the project, so co-authors can add theirs.

## DFT section and saving

- The DFT section can be filled from Analyse: energies, imaginary frequencies, coordinates, pictures.
- The project is saved in the browser as you type; closing the tab loses nothing. **Save Project** (<kbd>Ctrl</kbd>+<kbd>S</kbd>) writes a `.json` with everything.
