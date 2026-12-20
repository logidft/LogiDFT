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

For each compound you enter the name, label, procedure, appearance, yield and data (TLC, ¹H / ¹³C / ¹⁹F NMR, IR, HRMS, melting point, optical rotation). SI Writer formats them in the usual SI style:

- NMR peak lists are written in order with *J* values and integrals; a note after a list (such as *"Two carbons were not resolved"*) is kept.
- The HRMS calculated mass follows the formula you enter.
- **Auto-writing** drafts the procedure from the scale, reagents and isolated mass, with mmol and % yield worked out.
- While **Keep the procedure in step with this table** is ticked, the procedure is rewritten whenever the table changes. Once you edit the procedure yourself it stops following the table, apart from filling blanks such as ‹eluent›; **Write the Procedure** rewrites it from the table.

## Drawing or finding a structure

**Draw / Find Structure** (next to the compound name) and the ✎ button on each row of the reaction table open a drawing window with the Builder's drawing tools. Draw the structure, paste it (MOL text or SMILES; in ChemDraw use Edit ▸ Copy As ▸ MOL Text), or search PubChem by name, CAS No. or SMILES.

The **periodic table** button (grid icon) in the drawing toolbar opens the same periodic table as the Builder. Any element the formula and mass calculations know can be picked (45 elements, including Li, Mg, Ti, Fe, Co, Ni, Cu, Zn, Ru, Rh, Pd, Ag, Ir, Pt and Au); the button lights up while one is in use.

**IUPAC name (generated)** is worked out from the drawing, offline, following the IUPAC 2013 recommendations with the short forms common in SI documents (tert-butyl, isopropyl, benzyl, vinyl, allyl). It covers open chains; benzene, common heteroaromatic and saturated rings (pyridine, furan, thiophene, pyrrole, imidazole, oxazole, piperidine, morpholine, azetidine, oxetane, tetrahydrofuran ...); fused three-ring systems (carbazole, fluorene, anthracene, phenanthrene, acridine, phenanthridine, dibenzofuran, dibenzothiophene, xanthene, phenothiazine, phenoxazine, phenazine) and adamantane; fused two-ring systems (naphthalene, quinoline, isoquinoline, quinoxaline, quinazoline, indole, indene, benzofuran, benzothiophene, benzimidazole, indazole, benzoxazole, benzothiazole, 1,3-benzodioxole, chromene, 1,4-benzodioxine) and their hydro forms (2,3-dihydro-1H-indole, 1,2,3,4-tetrahydroquinoline, quinolin-4(1H)-one); spiro[x.y] and bicyclo[x.y.z] ring systems with oxa, thia and aza atoms; and the usual groups: acids, esters (including Boc, Cbz and other carbamates), amides, nitriles, aldehydes, ketones, alcohols, thiols, amines, ethers, halogens and nitro groups; and sulfonyl groups: sulfonamides (4-methylbenzene-1-sulfonamide, N-benzylmethanesulfonamide), N-Ts, N-Ms and N-Ns rings (1-(4-methylbenzene-1-sulfonyl)pyrrolidine), sulfones ((methanesulfonyl)benzene) and tosylates, mesylates and triflates as sulfonyloxy groups ({4-[(trifluoromethanesulfonyl)oxy]phenyl}). Sulfonyl groups get the IUPAC 2013 names (4-methylbenzene-1-sulfonyl for tosyl, methanesulfonyl for mesyl). Also covered: sulfoxides ((methanesulfinyl)benzene), sulfonyl chlorides and sulfonic acids, tosylates, mesylates and triflates as esters (phenyl trifluoromethanesulfonate), sulfolane-type rings (1λ6-thiolane-1,1-dione), acid chlorides (benzoyl chloride), azides, isocyanates and isothiocyanates, Weinreb and other N-alkoxy amides (N-methoxy-N-methylbenzamide); silyl groups and ethers (TMS, TBS, TIPS, TBDPS: [tert-butyl(dimethyl)silyl]oxy), stannanes, boronic acids ((4-methoxyphenyl)boronic acid) and pinacol boronates (4,4,5,5-tetramethyl-2-phenyl-1,3,2-dioxaborolane), phosphanes and phosphine oxides (triphenylphosphane, triphenyl-λ5-phosphanone), phosphonates and phosphates (diethyl phenylphosphonate, ethyl 2-(diethoxyphosphoryl)acetate) and selenides. Without a principal group, a Si, P, Ge, Sn or B atom is the parent, as IUPAC prescribes (trimethyl(phenyl)silane). Also covered: ureas and thioureas (1-benzyl-3-phenylurea), guanidines, carbonates (tert-butyl phenyl carbonate), anhydrides (acetic anhydride, di-tert-butyl dicarbonate, trifluoromethanesulfonic anhydride), imines and oximes (N-hydroxypropan-2-imine), hydrazines, hydrazides and hydrazones including tosylhydrazones (4-methyl-N'-(1-phenylethylidene)benzene-1-sulfonohydrazide), azo and diazo compounds (diphenyldiazene, ethyl 2-diazoacetate), amidines, thiones, thioamides and thioesters, and N-oxides (pyridine 1-oxide). Rings: partly hydrogenated heterocycles (3,4-dihydro-2H-pyran, 4,5-dihydro-1,3-oxazole, pyridin-2(1H)-one), any saturated ring with O, S, Se, N, P, Si, Ge, Sn or B by its Hantzsch-Widman name (1,3-oxathiolane, silolane, 1,3,2-dioxaborinane), N-bridgehead and other fused systems (imidazo[1,2-a]pyridine, indolizine, purine, 7-azaindole as 1H-pyrrolo[2,3-b]pyridine, thienopyridines, naphthyridines, pteridine, azulene, benzazepines), β-carbolines, 1,10-phenanthroline, acenaphthylene, pyrene, chrysene, triphenylene and tetracene, and spiro compounds of a ring and a fused bicycle such as spiro-oxindoles (spiro[cyclopentane-1,3'-indol]-2'(1'H)-one). Salts and hydrates are named as cation and anion (sodium benzoate, 1-methylpyridin-1-ium iodide, potassium trifluoro(phenyl)boranuide, … hydrochloride, … dihydrate). Chains up to 40 carbons are named, and the name never depends on the order in which the atoms were drawn. Also covered: benzo-fused heterocycles (1,4-benzodiazepines such as 7-chloro-1-methyl-5-phenyl-1,3-dihydro-2H-1,4-benzodiazepin-2-one, 2,1,3-benzothiadiazole), thieno[3,2-b]thiophene, pyrrolizine, imidazo[2,1-b]thiazole and other two-ring systems, bridged fused rings (1,2,3,4-tetrahydro-1,4-methanonaphthalene), the steroid skeleton, pentacene, spiro compounds of two fused systems or of an unsaturated ring (2,2',3,3'-tetrahydro-1,1'-spirobi[indene]), dispiro compounds (dispiro[4.2.4⁸.2⁵]tetradecane), cyclophanes by their von Baeyer name (tricyclo[8.2.2.2⁴,⁷]hexadeca-…), and macrocycles (oxacyclotetradecan-2-one). Preferred-name forms: ring assemblies (1,1'-biphenyl, 2,2'-bipyridine, [1,1'-binaphthalene]-2,2'-diol), multiplicative names (4,4'-methylenedianiline, 4,4'-oxydibenzoic acid), amino acids and their protected forms (N-(tert-butoxycarbonyl)-L-phenylalanine, methyl L-alaninate) and sugars (β-D-glucopyranose, methyl α-D-glucopyranoside). Isotope labels are named ((²H₃)methoxy, (1,1-²H₂)ethanol, (¹³C)); so are formamides and formates, chloroformates and carbamoyl chlorides (benzyl carbonochloridate), carbamic acids, semicarbazides and semicarbazones, isonitriles (isocyanobenzene), peroxides and peracids, nitroso compounds, N-halo amines, acyl ureas and imides. For a structure outside this (other fused systems, ring systems of six or more rings, metal complexes and organometallics, polymers, zwitterions, imidates) it says so instead of guessing. Stereochemistry follows the drawing: R/S for every stereocentre drawn with a wedged or hashed bond (CIP rules), including sulfoxides, sulfinamides and P(V) centres ((S)-2-methylpropane-2-sulfinamide), E/Z for C=C, C=N and N=N double bonds (oximes, hydrazones, (E)-diphenyldiazene), and Ra/Sa for biaryls with a wedge next to the axis ((Ra)-[1,1'-binaphthalene]-2,2'-diol), placed in front of the part of the name they belong to, for example (1R)-1-phenylethan-1-ol, ethyl (2E)-3-phenylprop-2-enoate or 2-[(1S)-1-hydroxyethyl]... Stereocentres drawn without a wedge are left unspecified. Cis/trans across a ring gets the lowercase r/s descriptors used by ChemDraw and the CIP rules, for example (1r,4r)-4-methylcyclohexan-1-ol (trans) and (1s,4s)-4-methylcyclohexan-1-ol (cis). Stereochemistry still outside this (adamantane positions, and ring centres whose order depends on another stereocentre in the substituent) is not put in the name; a note tells you to add it. Check a generated name before publishing. When PubChem also gives a name, the PubChem name is used unless you tick the generated one instead.

- **Worked out from the drawing, offline:** molecular formula, MW, the exact mass of the compound's HRMS ion, the calculated elemental analysis and the SMILES. Nothing is sent anywhere for these.
- **From PubChem, only when you click:** IUPAC name, CAS No., PubChem CID, common name and other names. A search sends only what you type; **Look Up This Drawing in PubChem** sends the structure as SMILES.
- **Use for Compound** fills the name, formula (the HRMS formula follows) and CAS No., and keeps the drawing with the compound so it opens again with **Edit Structure**. **Add as Reagent** and the ✎ button fill a reagent row: the common name, the MW (so the amount is worked out) and the CAS No. Values already filled in are only replaced after you confirm.

::: warning Unpublished compounds
New compounds are usually not in PubChem, so name them yourself. Looking up a drawing sends its structure to PubChem; do not look up structures you have not published yet if that matters to you. The formula and masses never leave your computer.
:::

The CAS No. field is checked: a number whose check digit does not match is flagged under **Checks**.

## Spectra

Drop spectrum pictures (PNG, JPEG, PDF pages) on a compound, or paste one copied from MestReNova with <kbd>Ctrl</kbd>+<kbd>V</kbd>. Each spectrum gets a caption and a link from its compound; see [Spectra links and checks](./si-checks).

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
