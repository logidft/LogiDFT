# Writing an SI with SI Writer

The **SI Writer** workspace writes the Supporting Information of a synthesis paper: general methods, procedures, characterization data, spectra, tables, figures, references and the DFT section, with automatic checks and Word / PDF export.

## The screen

- **Outline** (left): title page, table of contents, sections and compounds. Search it with <kbd>Ctrl</kbd>+<kbd>K</kbd>. Coloured dots show each compound's state: procedure, data complete, spectra, needs attention. The panel button in the Outline header hides the outline to a slim strip, so the pages get more room; the same button on the strip brings it back.
- **Pages** (middle): the SI as it will print, page by page. Click a block to edit it. Zoom with **−** / **+** / **Fit** above the pages, or hold <kbd>Ctrl</kbd> and turn the mouse wheel (40% to 200%).
- **Inspector** (right): the first tab edits what is selected (the title page, a compound or a paragraph), then **Spectra**, **Links**, **Style**, **Export**, **Checks** and **Review**.

## Starting

- **New** starts an empty SI; **+ Compound** adds a compound entry.
- **Open…** opens a saved project (`.json`) or imports a Word SI (`.docx`). See [Importing a Word SI](./word-import).

## A compound entry

For each compound you enter the name, label, procedure, appearance, yield and data (TLC, ¹H / ¹³C / ¹⁹F NMR, IR, HRMS, melting point, optical rotation, enantiomeric ratio). SI Writer formats them in the usual SI style, in this order: melting point, TLC, optical rotation, enantiomeric ratio, then the NMR, IR, HRMS and elemental analysis data.

- NMR peak lists are written in order with *J* values and integrals; a note after a list (such as *"Two carbons were not resolved"*) is kept.
- The HRMS calculated mass follows the formula you enter.
- The dr goes into the product clause with how it was found: *(31 mg, 61%, 4:1 dr by crude ¹H NMR)*.
- **Enantiomeric ratio** (for a compound ticked *Enantioenriched*): enter the ratio and, each in its own field, the method (HPLC or SFC), column, eluent, flow, temperature, wavelength and the retention times of the minor and major enantiomers. It is written as *Enantiomeric ratio: 96:4. The enantiomeric ratio was determined by HPLC analysis using Daicel Chiralcel OD-H column (98:2 n-hexane/i-PrOH, 1.0 mL/min, 20 °C, 254 nm, τ<sub>minor</sub> = 3.9 min, τ<sub>major</sub> = 4.2 min).* Empty fields are left out. The check flags a missing ratio, and an ee in the yield that does not match the ratio (96:4 is 92% ee).
- **Auto-writing** drafts the procedure from the scale, reagents and isolated mass, with mmol and % yield worked out.
- While **Keep the procedure in step with this table** is ticked, the procedure is rewritten whenever the table changes. Once you edit the procedure yourself it stops following the table, apart from filling blanks such as ‹eluent›; **Write the Procedure** rewrites it from the table.

## Drawing or finding a structure

**Draw / Find Structure** (next to the compound name) and the ✎ button on each row of the reaction table open a drawing window with the Builder's drawing tools. Draw the structure, paste it (MOL text or SMILES; in ChemDraw use Edit ▸ Copy As ▸ MOL Text), or search PubChem by name, CAS No. or SMILES.

The **periodic table** button (grid icon) in the drawing toolbar opens the same periodic table as the Builder. Any element the formula and mass calculations know can be picked (45 elements, including Li, Mg, Ti, Fe, Co, Ni, Cu, Zn, Ru, Rh, Pd, Ag, Ir, Pt and Au); the button lights up while one is in use.

**IUPAC Name** (under Worked Out From the Drawing) is worked out from the drawing, offline, following the IUPAC 2013 recommendations (1-(4-methylbenzene-1-sulfonyl)pyrrolidine, tert-butyl N-(2-hydroxyethyl)carbamate). The **Name Style** menu under the name switches to ChemDraw-style names and remembers the choice. ChemDraw style uses parentheses only for nesting (4-((benzyloxy)methyl)-…), (tert-butyl), tosyl, p-tolyl, 4-methoxybenzyl, (methylsulfonyl)benzene, N-benzyl-4-methylbenzenesulfonamide, tert-butyl (2-hydroxyethyl)carbamate, (tert-butoxycarbonyl)-L-phenylalanine, ((tert-butyldimethylsilyl)oxy), methyl acrylate, pivaloyl chloride, diethyl malonate, indoline, isoindoline-1,3-dione, chroman-4-one, benzo[d]thiazole, dihydrofuran-3(2H)-one, tetrahydrothiophene 1,1-dioxide, triphenylphosphine oxide, (E)-1-phenylethan-1-one oxime and (methoxy-d3)benzene. It covers open chains up to 40 carbons and rings of every common kind: aromatic and saturated heterocycles, partly hydrogenated rings with indicated and added hydrogen (tetrahydro-4H-pyran-4-one), fused two-, three-, four- and five-ring systems (indole, quinoline, imidazo[1,2-a]pyridine, 1,4-benzodiazepines, 5H-benzo[7]annulene, carbazole, the steroid skeleton, pentacene), bridged and cage systems (bicyclo[x.y.z], 1,4-methanonaphthalene, adamantane, cubane, cyclophanes as tricyclo[8.2.2.2⁴,⁷]…), spiro, dispiro and spirobi compounds (spiro[cyclopentane-1,3'-indolin]-2'-one), macrocycles, ring assemblies ([1,1'-biphenyl]-4-yl) and multiplicative names (4,4'-methylenedianiline). Functional groups: acids, esters, amides, nitriles, aldehydes, ketones, alcohols, thiols, amines, ethers, halogens, nitro, sulfonyl and sulfinyl compounds, sulfonamides and sulfonates, sulfinic acids and sulfinates, sulfates and sulfamates, disulfides, thioacids (ethanethioic S-acid, O-acid), thionoesters and dithioesters, thioaldehydes, cyanates and thiocyanates, nitrate esters (nitrooxy), phosphate mono- and diesters (methyl dihydrogen phosphate), phosphocholine-type inner salts, silyl sulfonates (trimethylsilyl trifluoromethanesulfonate), onium, diazonium, nitrilium, iminium, amidinium, guanidinium and pyrylium salts, ylides, betaines (3-(trimethylazaniumyl)propane-1-sulfonate), hypervalent iodine, sulfur, selenium and phosphorus compounds named by the λ convention (diacetoxy(phenyl)-λ3-iodane, methyl 2-(triphenyl-λ5-phosphanylidene)acetate, sulfoximines, IBX and DMP), sulfenamides and sulfenyl chlorides, trisulfides and diselenides, selenocyanates, selones and selenoesters, xanthates, trithiocarbonates and dithiocarbamates, thiosulfonates, sulfonyl azides, mixed carboxylic–sulfonic anhydrides, diacyl peroxides, ketenes, carbodiimides, cyanamides, triazenes, azoxy compounds, nitramines, nitrile oxides, nitronates, hydroximoyl chlorides, azidoformates, diphosphates, amine-boranes, carbamates (also two in one molecule), ureas, guanidines, carbonates, anhydrides, chloroformates, imines, oximes and oxime ethers, hydrazines, hydrazones and hydrazides, azo and diazo compounds, azides and acyl azides, amidines, imidates and imidoyl chlorides, hydroxylamines and N-acyloxy compounds (1,3-dioxoisoindolin-2-yl esters), formamides, isonitriles, peroxides, nitroso compounds, thio groups, N- and S-oxides, Si, Sn, Ge, B, P and Se compounds, amino acids and peptides (L-alanyl-L-phenylalanine), sugars (β-D-glucopyranose), isotope labels, and salts and hydrates (sodium benzoate, … hydrochloride). Stereochemistry follows the drawing: R/S for every stereocentre drawn with a wedged or hashed bond (CIP rules), also at sulfoxides, sulfinamides and P(V) centres; E/Z for C=C, C=N and N=N; r/s for cis/trans across a ring; and Ra/Sa for axial chirality of biaryls and allenes ((Ra)-[1,1'-binaphthalene]-2,2'-diol, (Ra)-penta-2,3-diene; (R)- in ChemDraw style). In ChemDraw style a single descriptor goes in front of the name ((S)-N-(1-phenylethyl)acetamide, ethyl (S)-3-hydroxybutanoate); otherwise descriptors stay with the part they belong to. The name never depends on the order in which the atoms were drawn. For a structure outside this (metal complexes and organometallics, polymers, ring systems of six or more rings) it says so instead of guessing, and stereochemistry it cannot express (adamantane positions, some ring centres) is reported in a note. Check a generated name before publishing. When PubChem also gives a name, the PubChem name is used unless you tick the generated one instead.

- **Worked out from the drawing, offline:** molecular formula, MW, the exact mass of the compound's HRMS ion, the calculated elemental analysis and the SMILES. Nothing is sent anywhere for these.
- **From PubChem, only when you click:** IUPAC name, CAS No., PubChem CID, common name and other names. A search sends only what you type; **Look Up This Drawing in PubChem** sends the structure as SMILES.
- **Use for Compound** fills the name, formula (the HRMS formula follows) and CAS No., and keeps the drawing with the compound so it opens again with **Edit Structure**. **Add as Reagent** and the ✎ button fill a reagent row: the common name, the MW (so the amount is worked out) and the CAS No. Values already filled in are only replaced after you confirm.

::: warning Unpublished compounds
New compounds are usually not in PubChem, so name them yourself. Looking up a drawing sends its structure to PubChem; do not look up structures you have not published yet if that matters to you. The formula and masses never leave your computer.
:::

The CAS No. field is checked: a number whose check digit does not match is flagged under **Checks**.

## Picture size

Each picture under **Structure / Scheme** and in a figure has **W** and **H** fields, in **%** of its own size or in **px** (1 px = 1 pt on the page). With the lock (🔒) on, changing one keeps the aspect ratio; unlock it to stretch the picture in one direction only. **Reset** returns to the picture's own size. A picture wider than the text is still scaled down to the text width.

## Editing on the page

Double-click a section title, sub-heading, paragraph, general procedure or compound procedure on a page and type there, as in Word. **Ctrl+B** and **Ctrl+I** make text bold or italic, **Ctrl+=** subscript and **Ctrl+Shift+=** superscript. Compound numbers, reference numbers and the product clause stay linked. Pasted text comes in as plain text. **Enter** or a click elsewhere keeps the change, **Esc** drops it. The data lines (NMR, HRMS …) are made from the fields: click one to open its field.

## Undo and redo

**Undo** and **Redo** (the arrows at the left of the preview header), or **Ctrl+Z** and **Ctrl+Y**, take back any change: typing, deleting a compound, section or spectrum, moving blocks, fixes from the Checks tab, settings and edits on the page. A burst of typing in one field is one step; hover over Undo to see what it will undo. The last 100 steps are kept until another project is opened. Inside a text box, Ctrl+Z first undoes typing in that box.

## Spectra

Drop spectrum pictures (PNG, JPEG, PDF pages) on a compound, or paste one copied from MestReNova with <kbd>Ctrl</kbd>+<kbd>V</kbd>. Each spectrum gets a caption and a link from its compound (**View ¹H**, **View ¹³C** …); a compound's HPLC traces, racemic and enantioenriched, share one **View HPLC** link. See [Spectra links and checks](./si-checks).

Spectra pages are sorted into sections by kind, after the other sections:

| Section | What goes in it |
| --- | --- |
| **NMR Spectra** | every NMR spectrum: ¹H, ¹³C, ¹⁹F, ³¹P, ¹¹B, ²⁹Si, DEPT and 2D (COSY, HSQC, HMBC, NOESY) |
| **HPLC Traces** | HPLC and SFC traces, the racemate first |
| **IR Spectra** | IR spectra |
| **Other Spectra** | spectra of type *Other* |

The NMR section is always there. The HPLC, IR and Other sections appear by themselves when the first spectrum of that kind is added, and go again when the last one is removed. Rename them like any section. To show every spectrum in the one spectra section instead, untick **HPLC, IR and other spectra each in their own section** in the Links tab. Projects saved before this keep their spectra as they were until you tick it.

### Pages

The pages flow like a Word document: each compound entry starts right after the previous one ends and may continue on the next page. A compound's name, structure and first paragraph are kept together, so a name is never left alone at the bottom of a page. A spectrum stays on one page with its caption.

The **Table of Contents** lists the sections and their sub-headings (2.1, 2.2 …) with page numbers; compound entries and spectrum captions are not listed. In the Word file the sub-headings are Heading 2, so they also appear in Word's navigation pane, and the PDF has bookmarks for the sections with their sub-headings inside them.

## Paragraphs, figures and tables

Sections hold paragraphs, sub-headings, general procedures, figures (with captions), tables and coordinate blocks. A short paragraph can be set to **Centred label** (for example a label under a DFT structure).

### Pictures in rows

Select a section and click **+ Figure**, then **+ Picture…** to add one or more pictures (PNG, JPEG, ChemDraw EMF/WMF or PDF pages). In the figure's options:

- **Pictures per row**: 1, 2 or 3. More pictures wrap onto the next row. Each picture gets an equal share of the text width, so the rows line up.
- **Gap**: the space between pictures and between rows, from 6 pt to 30 pt.
- **Size**: shrink the whole figure (75 %, 50 %, 35 %).
- **Caption**: an optional line under the figure.

The page preview, the PDF and the Word file use the same layout. Figures imported from a Word SI keep all their pictures in one row; choose a number of pictures per row to rearrange them.

## References

Select **References** in the outline to edit the list. **+ Reference** adds one by hand; cite it in any text with the **Cite reference…** menu, which prints a superscript reference number.

**Import References…** adds references from a file your reference manager exports:

| Format | From |
| --- | --- |
| RIS (`.ris`) | EndNote, Zotero, Mendeley, journal "Download citation" links |
| EndNote (`.enw`, or EndNote XML `.xml`) | EndNote |
| BibTeX (`.bib`) | Zotero, Mendeley, JabRef, Google Scholar |
| PubMed (`.nbib`) | PubMed "Cite" / "Send to: Citation manager" |

Each entry is written in the chosen reference style (ACS by default), with the DOI in its own field. Several files can be chosen at once. A reference already in the list (same DOI, or the same text) is skipped, so importing again does not make doubles. Check the journal abbreviations after importing: they are taken from the file.

### Reference style

**Reference Style**, at the top of the References panel, chooses the publisher's style. The list is rewritten at once and the numbers in the list change to match:

| Style | Journals | Example | List number |
| --- | --- | --- | --- |
| ACS | J. Org. Chem., Org. Lett., JACS | Doe, J.; Roe, R. Title. *J. Org. Chem.* **2020**, *85*, 100–110. | (1) |
| RSC | Chem. Sci., Chem. Commun., Org. Biomol. Chem. | J. Doe and R. Roe, *J. Org. Chem.*, 2020, **85**, 100–110. | 1 |
| Wiley | Angew. Chem., Chem. Eur. J., Adv. Synth. Catal. | J. Doe, R. Roe, *J. Org. Chem.* **2020**, *85*, 100–110. | [1] |
| Elsevier | Tetrahedron, Tetrahedron Lett. | J. Doe, R. Roe, Title, J. Org. Chem. 85 (2020) 100–110. | [1] |
| Thieme | Synthesis, Synlett | Doe, J.; Roe, R. *J. Org. Chem.* **2020**, *85*, 100–110. | (1) |
| Nature | Nat. Chem., Nat. Commun., Nat. Catal. | Doe, J. & Roe, R. Title. *J. Org. Chem.* **85**, 100–110 (2020). | 1. |
| Science | Science, Sci. Adv. | J. Doe, R. Roe, Title. *J. Org. Chem.* **85**, 100–110 (2020). | 1. |

Imported references change style, and so do references typed or imported from Word in ACS form (authors; title; journal, year, volume, pages). Text in any other form (a software citation, a note) is left as it is, and a message says how many were left. Editing a reference by hand keeps your text; it is read again the next time the style changes.

## Reviewing the SI

**Review**, next to **Save Project** at the top, opens the **Review** tab:

1. **Run Checks** runs every check (data, spectra, links, spelling and style). Tick results and click **Add Selected**, or **Add All**, to turn them into comments.
2. **Add a Comment** writes your own comment on the part selected in the outline or the pages (a compound, a paragraph, a section, the title page). The tab stays open while you select other parts.
3. **Comments** lists them with the part they belong to: click the part to show it, **Resolve** to set a comment aside (resolved comments are not exported), ✕ to delete it. While the tab is open, the parts with open comments are shaded in the pages; the shading is never exported.
4. **Export Tracked Word File** saves a Word file (`…_reviewed.docx`) with each open comment in Word's margin, on the part it belongs to. Style and spelling results with one suggested fix (such as *25oC* → *25 °C* or *5mL* → *5 mL*) are written as tracked changes, so you can accept or reject each one in Word (**Review → Accept / Reject**). Track Changes is on in the file, so further edits in Word are tracked too.

Write your name under **Reviewer**: it is the author of the comments and the changes. The comments are saved in the project, so a co-author can open the `.json`, add theirs and export again.

## The DFT section

SI Writer can fill the DFT section from the Analyse workspace: energies, imaginary frequencies, coordinates and structure pictures.

## Saving

The open project is saved in the browser as you type (pictures in the browser's own storage), so closing the tab loses nothing. **Save Project** writes a `.json` file with everything, for a backup or another computer.
