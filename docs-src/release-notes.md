# Release Notes

## Site

- New logo colours: a deeper midnight-blue tile and a gold-to-amber energy profile.
- The app's **About** button (ⓘ, top right) links to this guide and to the source code on GitHub.
- A **Developer** page (person icon, next to GitHub).

## December 2026

### App

- **Start screen**: the app opens on four workspace cards (Builder, Analyse, Job Doctor, SI Writer); pick one to begin. Click the LogiDFT logo at the top left to come back to it, or press <kbd>Esc</kbd> to close it (at launch that opens Analyse). Dropping files on it opens them as before.
- **SI Writer: HPLC Traces section in a new SI**: a new SI starts with its own **HPLC Traces** section after the NMR spectra, as an imported SI with HPLC traces already did. Saved projects open unchanged.
- **SI Writer: undo and redo**: Undo / Redo arrows in the preview header and Ctrl+Z / Ctrl+Y for every change, typing grouped into one step, the last 100 steps kept.
- **Ctrl+S in every workspace**: saves the project in Analyse and SI Writer, opens Save as… in the Builder and saves the report in the Job Doctor (it used to open the browser's own "Save page" in SI Writer and the Builder).
- **SI Writer: edit on the page**: double-click a title, sub-heading, paragraph or procedure on the page and type there; bold, italic, sub- and superscripts and the compound / reference / product links are kept.
- **SI Writer: picture size in % or px**: width and height fields with an aspect-ratio lock and Reset for structures, schemes and figure pictures; three long help notes in the compound editor were removed.
- **SI Writer: numbering check**: compound numbers out of order within a number (3c before 3b) are flagged, and missing letters (3d between 3c and 3e) noted.
- **Fix:** the "dr determined by" field was not written; it now follows the dr in the product clause (4:1 dr by crude ¹H NMR).
- **SI Writer: enantiomeric ratio**: for an enantioenriched compound, the ratio with its HPLC / SFC conditions (column, eluent, flow, temperature, wavelength, τ<sub>minor</sub>, τ<sub>major</sub>), written after the optical rotation; checked against the ee in the yield and read back from a Word SI. The compound data now run: melting point, TLC, optical rotation, enantiomeric ratio, then NMR, IR, HRMS.
- **SI Writer: spectra sections by kind**: all NMR spectra share one section; HPLC, IR and other spectra each get their own section, made automatically when the first one is added (a new SI no longer starts with an empty HPLC section).
- **SI Writer: subheadings in the Table of Contents**: the contents page lists the sub-headings (2.1, 2.2 …) with page numbers, and the PDF bookmarks show them inside their sections; compound entries and spectrum captions are not listed.
- **SI Writer: compound entries flow**: in the preview and the PDF each compound starts right after the previous one instead of on a new page (as in the Word file); a compound's name, structure and first paragraph stay together.
- **SI Writer: top bar on narrower windows**: the project title shortens so the top-bar icons stay on one row.
- **Faster start**: the page fetches all its scripts at once instead of one after another (a first visit is ready about four times sooner on an ordinary connection), the 3D library no longer holds up the first screen, and the Inter and JetBrains Mono fonts come from LogiDFT itself instead of Google Fonts.
- **Faster editing of a long SI**: after an edit, the SI Writer measures and redraws only the blocks and pages that changed (typing in a 140-page SI does about a third of the work it did); the Word writer is fetched when the Export tab opens, so the first Word export starts at once; the 3D view is redrawn once per frame when a panel or tab changes size.
- **Install as an app**: Chrome and Edge offer **Install LogiDFT** (the install icon in the address bar), so LogiDFT opens in its own window like a desktop program.

### Builder

- **3D tool bar folds away**: the spanner button, or <kbd>T</kbd>, hides the tool bar and its card; remembered between visits.
- **Blender-style keys and mouse** in the 3D view: <kbd>G</kbd> / <kbd>R</kbd> to move or rotate the picked atoms with axis locks (<kbd>X</kbd> <kbd>Y</kbd> <kbd>Z</kbd>) and typed values, <kbd>A</kbd>, <kbd>L</kbd>, <kbd>H</kbd>, views along x / y / z, middle-drag to turn and Shift+middle-drag to pan.
- **Molecules panel**: each separate molecule or ion listed, to pick, hide or lock on its own; set the distance between two molecules, pull them apart or push them together, arrange them apart; optional fragment numbering in Gaussian (counterpoise) and ORCA inputs.
- Fixes: **Import** in the SMILES dialog now also looks up a name or CAS number typed in the PubChem box; the tool bar no longer covers **Rebuild 3D from Sketch**; a ring added on a bond goes to its free side.

### Job Doctor

- **Write For: Gaussian or ORCA**: corrected inputs and TS guesses can be written for either program, whichever program the log came from (method, basis, dispersion, solvent, cores and memory carried across).
- The **Clear** button turns red on hover, as in the other workspaces.
- **TS guess from two structures**: Int1 and Int2 (logs or input files, atoms in any order) are matched atom by atom automatically (fewest bond changes, then least movement), with the equally short alternatives listed and every pair editable; then a TS guess interpolated between them (IDPP) with the reacting bonds at typical TS lengths, as a TS search, QST2/QST3 or NEB-TS input, or a relaxed scan.
- **AQME QCORR checks and fixes**: restart from the lowest-RMS-force step, scf=xqc then qc, frequency jobs not at a stationary point, linear molecules, missing basis functions, spin contamination after annihilation, duplicates by E/H/G and rotational constants, isomerization against the original input, input-file mismatches, and the QCORR type of every job.
- **Build a TS guess** for failed TS jobs: a relaxed scan along the reacting bond (then a TS search from the highest point), or QST2/QST3 (Gaussian) and NEB-TS (ORCA) from the reactant and product.
- New workspace: checks a folder of finished Gaussian and ORCA jobs (termination and error type, convergence, imaginary frequencies against the job type, bonds changed, spin contamination, duplicate conformers, mixed levels of theory, missing frequency or IRC jobs) and writes corrected inputs, one at a time or all in a .zip.
- Transition-state check: the bonds the imaginary mode moves, the mode in 3D, a check of the intended bond, QRC and IRC inputs, and IRC plots matched to the loaded minima.

### SI Writer

- **Word import: one link per spectrum and an HPLC section**: an imported SI's own "View Spectra" links are removed and each entry gets **View ¹H**, **View ¹³C**, **View ¹⁹F** … links; HPLC traces (racemic and enantioenriched) share one **View HPLC** link. HPLC and SFC traces go to their own section after the NMR spectra, racemate first (Links tab › *HPLC traces in their own section*). A Word file with an "HPLC Traces" heading is read correctly on import.
- **A bigger chemistry dictionary for spelling**: about 81,000 chemical names from ChEBI, Wikidata and PubChem, plus common reaction, technique and journal words, so far fewer correct words are flagged (about 70% fewer on four published SIs) while typos are still caught. It works offline and loads only when spelling runs.
- **Word import reads SIs more faithfully for review** (tested on five published SIs, about 400 compounds): the yield comes from the product's own sentence, never a reagent's ("60% dispersion") or an earlier step's; notes after NMR lists and every peak before them are kept; lines with typos are kept as written and listed in the import report instead of being shortened; "(See Spectra)" links leave no empty brackets; eluents with brackets in TLC lines, "–64.3" and "δ:" are read; contents pages without dot leaders are skipped.
- **IUPAC names for 77 more groups and ions**: onium, diazonium, nitrilium, iminium, amidinium and pyrylium salts, ylides and betaines; hypervalent iodine, sulfur, selenium and phosphorus compounds by the λ convention (iodosylbenzene, DMP, IBX, sulfoximines, phosphorus ylides); sulfenamides, sulfenyl chlorides, trisulfides and diselenides; selenocyanates, selones and selenoesters; xanthates, trithiocarbonates and dithiocarbamates; thiosulfonates, sulfonyl azides, mixed anhydrides and diacyl peroxides; ketenes, carbodiimides, cyanamides, triazenes, azoxy compounds, nitramines, nitrile oxides, nitronates, hydroximoyl chlorides, azidoformates, diphosphates and amine-boranes.
- **IUPAC names for every organic group in Wikipedia's functional-group tables**: cyanates and thiocyanates, nitrate esters, sulfinic acids and sulfinates, thioaldehydes, thioic S- and O-acids, thionoesters, dithioic acids and dithioates, phosphate mono- and diesters, phosphocholine-type inner salts and silyl triflates.
- **Name Style: IUPAC 2013 or ChemDraw**: generated names follow IUPAC 2013 by default; the Name Style menu gives names that read like ChemDraw's (parentheses only, tosyl, p-tolyl, (tert-butyl), tert-butyl (2-hydroxyethyl)carbamate, (tert-butoxycarbonyl)-L-phenylalanine, indoline, chroman-4-one, benzo[d]thiazole, dihydrofuran-3(2H)-one, triphenylphosphine oxide, ketone oximes, (S)- in front); checked against ChemDraw names from a real SI. Also new: 1,3-dioxoisoindolin-2-yl (NHPI) esters, hydroxylamines, disulfides, sulfates and sulfamates, imidates, acyl azides, N-acyl imines, peptides, benzo[7]annulenes and cubane.
- **IUPAC names, more of them and closer to the preferred forms**: isotope labels ((²H₃)methoxy); formamides, formates, chloroformates, carbamoyl chlorides, carbamic acids, semicarbazides, isonitriles, peroxides, nitroso compounds, N-halo amines and imides; benzo-fused heterocycles (1,4-benzodiazepines), more two-ring systems, bridged fused rings, the steroid skeleton and pentacene; spirobi[indene] and other spiro unions, dispiro compounds, cyclophanes and macrocycles; ring assemblies (1,1'-biphenyl), multiplicative names (4,4'-methylenedianiline), amino acids (N-Boc-L-phenylalanine as N-(tert-butoxycarbonyl)-L-phenylalanine) and sugars (β-D-glucopyranose); and stereo for C=N and N=N (oximes, hydrazones, azo compounds), sulfoxides, sulfinamides and P(V) centres, and biaryl axial chirality (Ra/Sa).
- **IUPAC names for nearly all common SI compounds**: ureas, carbonates, anhydrides, oximes and imines, hydrazones (incl. tosylhydrazones) and hydrazides, azo and diazo compounds, amidines and guanidines, thio groups, N-oxides, partly hydrogenated heterocycles, any saturated heterocycle (Hantzsch-Widman), imidazo[1,2-a]pyridines, purines, azaindoles, carbolines and other fused systems, pyrene-type four-ring aromatics, spiro-oxindoles and other spiro unions, and salts and hydrates.
- **IUPAC names for many more compounds**: Si, Sn, Ge, B, P and Se compounds (silyl ethers, stannanes, boronic acids and pinacol boronates, phosphanes, phosphine oxides, phosphonates), sulfoxides, sulfonyl chlorides, sulfonic acids and sulfonate esters, acid chlorides, azides, isocyanates, Weinreb amides, and chains up to 40 carbons. A name no longer depends on the order the atoms were drawn.
- **IUPAC names for sulfonyl compounds**: sulfonamides, N-tosyl / N-mesyl / N-nosyl rings, sulfones and tosylates, mesylates and triflates (for example 7,7-dimethyl-2-(4-methylbenzene-1-sulfonyl)-2-azaspiro[3.5]nonan-5-one).
- **IUPAC names from the drawing**, worked out offline, with **R/S, r/s (ring cis/trans) and E/Z** from the wedges and double bonds as drawn: chains, common rings, three-ring systems (carbazole, fluorene, anthracene, phenanthrene, dibenzofuran, xanthene, phenothiazine …) and adamantane, fused two-ring systems (naphthalene, indole, quinoline, benzofuran, benzimidazole … and their hydro forms), spiro and bicyclo systems and the usual functional groups (including Boc and other carbamates); structures outside this are reported, not guessed.
- **Spectrum captions**: the spectrum type is bold (**¹H NMR** (400 MHz, CDCl₃) spectra of compound **3a**).
- **Draw or Find a Structure**: draw a compound or reagent (Builder drawing tools) for its formula, MW, HRMS mass and elemental analysis offline, or find it in PubChem by name, CAS No. or SMILES for the IUPAC name and CAS No.; fills the compound or a reagent row. New **CAS No.** field with a check-digit test, and a **Periodic Table** in the drawing toolbar.
- **Review**: turn check results into comments, add your own, and export a Word file with the comments and the suggested fixes as tracked changes.
- **Reference styles**: ACS, RSC, Wiley, Elsevier, Thieme, Nature and Science; the list and its numbers are rewritten when the style changes.
- The **Outline** can be hidden to a slim strip from its header.
- *mol%* and *mol %* are both accepted by the style checker.
- Fixes: the **Page Size** choice (A4 / Letter) now applies; a figure still waiting for its picture keeps its caption; **Move Up / Move Down** are greyed out at the start and end; ticking **electron mass** updates a calculated HRMS value that was not typed by hand.
- Fix: a procedure changed by hand still gets its blanks filled in (‹eluent› from the Eluent field or the TLC, ‹solvent› for a recrystallization), and the reaction table says when the procedure no longer follows it.
- Buttons and tabs are labelled in title case (**Save Project**, **Add Log Files**) across the app.
- **PDF export** saves the file directly (no print dialog), with selectable text, embedded fonts, bookmarks, and links that work in every PDF reader.
- **Import references** from RIS, EndNote (.enw, XML), BibTeX and PubMed files, written in ACS style; references already in the list are skipped.
- **Pictures in rows**: a figure can hold up to 3 pictures in a row, with a gap you choose, in the preview, the PDF and Word.
- **Link buttons** in the pages, the PDF and Word take the shape of the app's buttons, in the colour you choose.
- **Editable objects in Word**: ChemDraw schemes, MestReNova spectra and the structures floating on them stay editable in the exported Word file.
- **Word import**: tables, figures, ChemDraw drawings, spectra and their links, centred labels and the title page are read from an existing SI.
- **Link colours**: a colour for the "View Spectra" buttons and another for the "View Procedure" back links.
- **Auto-writing** of procedures from the scale and the isolated mass, a **spelling and style checker** and a faster outline search.
- **DFT section** filled from the Analyse workspace.
- **Spectra, Links, Style and Export** tabs.
- First release of the SI Writer workspace.

### Builder

- **MMFF94s force field** for Clean Up, Relax and Auto-optimise (through [OpenChemLib](https://github.com/cheminfo/openchemlib-js), loaded from this site on first use and run in the background); metals, boron and radicals fall back to the built-in force field, with the reason shown.
- **Edit in 3D**: Pick, Move, Build (elements and groups on any hydrogen or atom), Link (make, change or break bonds) and Gauge tools over the 3D view, with undo and redo. The 2D drawing follows.
- **Auto-optimise** while editing, with the built-in force field.
- **Coordinates** panel (XYZ, Z-matrix, table), **Symmetry** (point group, elements, Symmetrise) and **Layers** (overlays with alignment and RMSD).
- **My fragments**, structures by name or CAS number from **PubChem**, and saving an opened Gaussian or ORCA input with the edited structure.
- **Paste from ChemDraw** and other programs (MOL, SMILES, CDXML).
- **Publication** 3D style, matching the SI pictures, is the default.
- **Clean-up** draws molecules like a textbook.
- Calculation settings are read from opened input files and logs.
- Functional groups, metal ECPs, IRC / NMR / TD-DFT jobs and the single-point companion file.
- Fix: <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Y</kbd> undo and redo the drawing also right after a toolbar button was clicked.

### Analyse

- Tabs in the order Files, Analysis, Structures, Energy Table, Energy Profile, SI.
- The **Reference** structure and the energy **Unit** are chosen in the Energy Table header; the profile's **Style** menu is in the Energy Profile header.
- **About** (ⓘ) holds the guide and source-code links, with a shorter description.
- Fix: after opening a saved project, the SI tab's settings (heading, methods, caption, figure, tables, structures, page numbers) reach the preview, Word, PDF and the SI Writer again.
- **Analysis** tab: thermochemistry, conformers, properties, spectra, reaction paths and exports.
- **SI** tab: SI-format preview with Word and PDF download, with a picture of each optimized structure.
- Energy profile points can be dragged; Save SVG / PNG moved to the panel header.
- Transition-state animation in the Publication style.
