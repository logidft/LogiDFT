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

**Draw Scheme…** (under **Structure / Scheme**, or in a figure) opens a full-window sketcher laid out like ChemDraw: menus on top, a tool palette on the left, a white page drawn exactly as it will print, the SI panel on the right and a status bar with the formula, MW and exact mass of the selection.

| Part | What it holds |
| --- | --- |
| **Menus** | **File** (New, Open, Save as .cdxml, **Save / Copy as SVG**, Copy for ChemDraw, Insert into SI, **Document Settings…**) · **Edit** (Undo, Redo, Cut, Copy, Paste, Copy As CDXML / MOL, Select All) · **View** (zoom, 100% = print size, Show R/S) · **Object** (Group, front / back, Align, Distribute, Flip, Rotate…, Scale…, number arrows) · **Structure** (Expand / Contract Label, Clean Up, Show R/S, Check, Analysis, Structure to Name, **Name to Structure**, **R-Group Table…**, Atom Map, Mass Fragmentation, Fill Reaction Table) · **Text** (bold, italic, sub-, superscript, Formula style, size, font) |
| **Bar** | New, Open, Save, Undo, Redo, Copy for ChemDraw, Zoom, Font, Size, **B** *I* X₂ X², Formula style, alignment, Colour, Align, Rotate by a typed angle, Flip, Group |
| **Palette** | Lasso, Marquee, Eraser, Move · Bonds ◢ · Chain · Text **A** · Elements ◢ · Arrows ◢ · Plus · Brackets ◢ · Charges / radical / lone pair / atom map ◢ · Boxes ◢ · Orbitals ◢ · TLC plate · Table · Mass fragmentation · Groups ◢ · Templates ◢ · Clean Up · rings (3–8, chair, benzene) |

A tool with ◢ has a sub-palette: click the tool again (or right-click it) to open it. The choice stays on the button.

**Drawing as in ChemDraw**

- **Bonds:** click empty paper for a bond, click an atom to grow one, click a bond to raise its order, drag for any direction. The Bonds sub-palette also has wedges, bold, hollow wedge, wavy, dashed and dative bonds; these can be drawn directly or clicked onto a bond.
- **Atom text:** over an atom type a letter (C N O S F P B I, L = Cl, R = Br), or press <kbd>Enter</kbd> (or double-click, or click with the Text tool) and type an element or a group label (Me, CO2Me, OTBS). Group labels go on bond ends, written as ChemDraw does (MeO₂C on the left) and counted in the formula.
- **Text:** click empty paper with **A**. Numbers after a letter become subscripts; select characters and use **B**, *I*, X₂, X² in the bar (or `**3a**`, `*n*-Bu`).
- **Selection:** lasso or marquee; drag to move, a corner handle to scale, the blue dot to rotate (<kbd>Shift</kbd>: 15° steps); arrow keys nudge (<kbd>Shift</kbd>: further).
- **Structure ▸ Chemical Properties…**: formula, MW, exact mass, elemental analysis, logP and molar refractivity (Crippen), tPSA (Ertl), H-bond donors / acceptors, rotatable bonds, rule of five, and boiling point, melting point and heats of formation (Joback), for the selected structure. All are offline estimates by published methods; **Insert as Text** puts the main values under the structure.
- **Highlight** shades atoms and bonds in a colour (click to toggle); **Fill a ring** shades the inside of a ring (click again to clear). Click either tool a second time (or right-click it) for its own colour chooser — presets, your recent colours and a custom picker. Both show in the SI picture; they are kept in the project but not sent to ChemDraw.
- **Colours and recents:** the Colour menu and the highlight / ring-fill choosers all remember the **last 12 colours** you used, kept across sessions in this browser.
- **Editable in the Word file:** a drawn scheme is embedded in the exported Word document as a **ChemDraw object** (built from the drawing as binary CDX inside an OLE object), so double-clicking it in Word opens it in ChemDraw; the picture is the on-page preview. *(First release — structures, bonds, labels, text and arrows, in black. Please check one in your ChemDraw and tell us if anything needs tuning; if your Word has no ChemDraw, the object still shows as the picture.)*
- **Pen** draws freehand curves (solid or dashed); **Elements ◢** also has generic labels R, R¹–R⁴, X, Ar, Nu, E, LG, PG (drawn as in ChemDraw, not counted in the formula); **View ▸ Show Atom Numbers**.
- **Arrows** (eight kinds, curved electron-pushing included), **brackets** with labels, **boxes**, **TLC plates**, **tables**, **orbitals**, **mass-fragmentation cuts** and **templates** (rings, L-amino acids, sugars, cages) work as before; double-click an object to edit it.
- **Structure ▸ Name to Structure…**: type a name, CAS number or SMILES. Common reagents and solvents (water, THF, DMF, Et₃N, Pd(PPh₃)₄, NaBH₄, mCPBA, TsCl …) and simple systematic names (hexane, propanoic acid) are resolved **offline**; anything else is looked up in PubChem (only what you type is sent).
- **Structure ▸ R-Group Table…**: label the variable atoms R, R¹, R² … (Elements ◢ generic labels), then give the substituents for each — names like `Me, Et, Ph, OMe` or SMILES. A scope table (Entry · R¹ · R² · a last column such as Yield) is placed under the drawing, and optionally one labelled structure per row is laid out in a grid (Expand Label turns the labels into full structures).
- **File ▸ Document Settings…**: set the drawing's style live — fixed bond length, bond spacing (% of length or absolute), line / bold / margin / hash widths, chain angle, label size and bold, caption font, and the R/S and atom-number indicators, in points, inches or cm, with **Reset to ACS**.
- **File ▸ Save as SVG / Copy as SVG**: the scheme as a vector SVG at true page sizes (one bond = the document bond length), editable in Illustrator or Inkscape; it matches the picture inserted into the SI.
- **Arrow handles:** select an arrow and drag its head or tail (the white squares) with the cursor to re-aim or lengthen it (15° steps, <kbd>Shift</kbd> for any angle); drag the blue mid dot to bend a curved arrow.

**Look as in ChemDraw:** bonds are drawn in ChemDraw's ACS style (double bonds inside rings and shortened, C=O centred, spacing 18% of the bond or your file's own, wedges and hashes in proportion, bonds stopping at the letters). Atom labels are regular Arial; **Text ▸ Atom Labels: Bold** (or **B** with atoms selected) makes the selected labels, or all, bold.

**Compound name from the drawing:** the panel shows the IUPAC name of the single structure drawn, or of the product right of the arrow (group labels such as CO2Me are drawn out first). On **Insert into SI** it fills the compound's name and formula (and HRMS formula); a name or formula already typed is only replaced after you confirm. Untick **Use it for the compound** to keep yours.

**The SI panel** lists each structure and text with a guessed role (left of the arrow = starting material, above / below = reagents, catalysts, solvent and conditions, right = product). **Fill Reaction Table** puts them into the compound's table; **Insert into SI** adds a sharp picture (white, black, your document style) that **✎ Edit** opens again.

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
