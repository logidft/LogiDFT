# Spectra links and checks

## Spectra links

In the **Links** tab of SI Writer:

- **In each entry**: one "View Spectra" link per compound, one link per spectrum (¹H, ¹³C …), or none.
- **Look**: a button or a text link, with its **label**.
- **Back link on spectra**: a "View Procedure" link under each spectrum that leads back to the compound.
- **Link colour** and **Back link colour**: preset colours or your own; "Same" gives the back link the spectra link's colour.

The tab counts the links in the document and lists any that lead nowhere. The same links and colours are used in the Word file and the PDF.

## Checks

The **Checks** tab lists errors and warnings, each with a link to the place to fix it:

- **HRMS**: the calculated mass against the formula and adduct, and found against calculated.
- **Yield**: the mass, mmol and % yield against each other and the scale.
- **NMR**: peak lists, multiplicities, *J* values and integrals against the formula.
- **Data present**: missing data, spectra or procedures.
- **Compound numbers**: a number used twice; numbers out of order within a number (3c before 3b in the SI); missing letters (3d between 3c and 3e). Labels such as 1′, 2a-*Z* or S1 are not checked for order.
- **Enantiomeric ratio**: missing for an enantioenriched compound, or not matching the ee in the yield.
- **Spelling and style**: chemistry-aware spelling, units and common SI phrasing, with one-click fixes. Both *mol%* and *mol %* are accepted, as journals differ.

### The spelling dictionary

Spelling runs offline. It knows about 40,000 English words, the words of experimental sections, and about 81,000 chemical names: compound and drug names, natural products and name parts such as *sulfinamide*, *oxindole* or *adamantan*. Words that are rare in the sources and one letter away from a common word are left out, so typos such as *filterate* or *Heaxne* are still flagged. Use **Add to Dictionary** for a word of your own; it is kept with the project.

The chemical names come from [ChEBI](https://www.ebi.ac.uk/chebi/) (EMBL-EBI, CC BY 4.0), [Wikidata](https://www.wikidata.org/) (CC0) and [PubChem](https://pubchem.ncbi.nlm.nih.gov/) synonyms (NCBI, public domain), plus a hand-made list of reaction, technique and journal words.
- **Citations**: references cited and references listed.
