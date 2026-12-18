# Word and PDF export

Both exports are in SI Writer's **Export** tab and follow the pages you see.

## Word (.docx)

- Headings, the table of contents (with page numbers, updated when Word opens the file), procedures, data lists, tables, figures and spectra.
- Every link works: compound, spectrum, reference and section links become links inside the document.
- Imported ChemDraw and MestReNova objects stay editable (see [Importing a Word SI](./word-import)).
- The **Style** tab sets fonts, sizes, page size, margins and page numbering ("S1, S2 …").

Word may lay the pages out slightly differently from the preview, so the page count can differ a little.

## PDF

**PDF** saves a PDF file straight away, with no print dialog. It has the same pages and lines as the preview.

- **Text is real text**: it can be selected, searched and copied.
- **Links work in any PDF reader** (Adobe Acrobat, Preview, Edge, Chrome, Firefox, Foxit and others):
  - the table of contents, the reference numbers and the **View ¹H / View ¹³C** and **View Procedure** buttons jump inside the document;
  - DOIs open the paper at doi.org.
- **Bookmarks**: each section is a bookmark in the reader's side panel.
- **Fonts** are embedded open fonts that match the ones you chose: Liberation Serif for Times New Roman, Liberation Sans for Arial and Helvetica, Carlito for Calibri, Caladea for Cambria. Greek letters, super- and subscripts and symbols are kept.
- **Pictures**: photos stay as they are and small pictures stay lossless. Large pictures, such as spectra and schemes, are stored as high-quality JPEG at their full resolution, which keeps the file small.

The PDF is made in your browser; nothing is uploaded. A 150-page SI with spectra takes a few seconds.

## DFT section

The DFT section can also be exported on its own from the Analyse workspace's **SI** tab, in Word or PDF.
