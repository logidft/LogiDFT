# Spectra links and checks

## Spectra links

In SI Writer's **Links** tab:

- **In each entry**: one "View Spectra" link per compound, one per spectrum (¹H, ¹³C …), or none.
- **Look**: button or text link, with its **label**.
- **Back link on spectra**: a "View Procedure" link under each spectrum, back to the compound.
- **Link colour** and **Back link colour**: presets or your own; "Same" reuses the spectra link colour.

The tab counts the links and lists any that lead nowhere. Word and PDF use the same links and colours.

## Checks

The **Checks** tab lists errors and warnings, each linked to the place to fix:

- **HRMS**: calculated mass vs formula and adduct; found vs calculated.
- **Yield**: mass, mmol and % yield vs each other and the scale.
- **NMR**: peak lists, multiplicities, *J* values and integrals vs the formula.
- **Data present**: missing data, spectra or procedures.
- **Compound numbers**: duplicates, wrong order (3c before 3b), gaps (3d missing between 3c and 3e). Labels such as 1′, 2a-*Z* or S1 are not order-checked.
- **Enantiomeric ratio**: missing for an enantioenriched compound, or not matching the ee in the yield.
- **Spelling and style**: chemistry-aware spelling, units and SI phrasing, with one-click fixes. *mol%* and *mol %* are both accepted.
- **Citations**: references cited vs references listed.

### The spelling dictionary

- Runs offline: about 40,000 English words, experimental-section words and about 81,000 chemical names (e.g. *sulfinamide*, *oxindole*).
- Rare words one letter from a common word are left out, so typos such as *filterate* are still flagged.
- **Add to Dictionary** adds your own word; it is kept with the project.

Chemical names come from [ChEBI](https://www.ebi.ac.uk/chebi/) (EMBL-EBI, CC BY 4.0), [Wikidata](https://www.wikidata.org/) (CC0) and [PubChem](https://pubchem.ncbi.nlm.nih.gov/) synonyms (NCBI, public domain), plus a hand-made list of reaction, technique and journal words.
