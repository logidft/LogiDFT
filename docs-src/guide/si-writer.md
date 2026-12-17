# Writing an SI with SI Writer

The **SI Writer** workspace writes the Supporting Information of a synthesis paper: general methods, procedures, characterization data, spectra, tables, figures, references and the DFT section, with automatic checks and Word / PDF export.

## The screen

- **Outline** (left): title page, table of contents, sections and compounds. Search it with <kbd>Ctrl</kbd>+<kbd>K</kbd>. Coloured dots show each compound's state: procedure, data complete, spectra, needs attention.
- **Pages** (middle): the SI as it will print, page by page. Click a block to edit it.
- **Inspector** (right): the first tab edits what is selected (the title page, a compound or a paragraph), then **Spectra**, **Links**, **Style**, **Export** and **Checks**.

## Starting

- **New** starts an empty SI; **+ Compound** adds a compound entry.
- **Open…** opens a saved project (`.json`) or imports a Word SI (`.docx`). See [Importing a Word SI](./word-import).

## A compound entry

For each compound you enter the name, label, procedure, appearance, yield and data (TLC, ¹H / ¹³C / ¹⁹F NMR, IR, HRMS, melting point, optical rotation). SI Writer formats them in the usual SI style:

- NMR peak lists are written in order with *J* values and integrals; a note after a list (such as *"Two carbons were not resolved"*) is kept.
- The HRMS calculated mass follows the formula you enter.
- **Auto-writing** drafts the procedure from the scale, reagents and isolated mass, with mmol and % yield worked out.

## Spectra

Drop spectrum pictures (PNG, JPEG, PDF pages) on a compound, or paste one copied from MestReNova with <kbd>Ctrl</kbd>+<kbd>V</kbd>. Each spectrum gets a caption and a link from its compound; see [Spectra links and checks](./si-checks).

## Paragraphs, figures and tables

Sections hold paragraphs, sub-headings, general procedures, figures (with captions), tables and coordinate blocks. A short paragraph can be set to **Centred label** (for example a label under a DFT structure).

## The DFT section

SI Writer can fill the DFT section from the Analyse workspace: energies, imaginary frequencies, coordinates and structure pictures.

## Saving

The open project is saved in the browser as you type (pictures in the browser's own storage), so closing the tab loses nothing. **Save project** writes a `.json` file with everything, for a backup or another computer.
