/*
 * LogiDFT - SI document builder.
 * Builds a Supporting-Information "DFT Calculations" section in the layout of a journal SI:
 *   heading + methods paragraph, energy-profile figure with caption, single-point energy table,
 *   then one block per optimised geometry (imaginary frequencies, energies, thermal corrections,
 *   Cartesian coordinates). Pure functions only: the model is built here, and the Word / PDF writers
 *   receive the `docx` / `jsPDF` libraries as arguments so the same code runs in the browser and in Node tests.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});

    const f6 = v => (v === null || v === undefined || isNaN(v) ? 'N/A' : v.toFixed(6));
    const f7 = v => (v === null || v === undefined || isNaN(v) ? 'N/A' : v.toFixed(7));

    // ------------------------------------------------------------------ methods paragraph

    /** Pull "method/basis", dispersion and solvent out of a Gaussian route line. Returns null when nothing usable is found. */
    function parseLevel(route, program) {
        if (!route || program !== 'Gaussian') return null;
        const low = route.toLowerCase();
        const mb = low.match(/(?:^|\s)(?:r|u|ro)?([a-z0-9\-+*()]+)\/([a-z0-9\-+*(),]+)/);
        if (!mb) return null;
        let method = mb[1].toUpperCase(), basis = mb[2];
        if (/^def2/.test(basis)) basis = 'def2' + basis.slice(4).toUpperCase();
        else basis = basis.replace(/[a-z]+/g, m => m.toUpperCase()).replace(/\(([A-Z,]+)\)/g, (x, g) => '(' + g.toLowerCase() + ')');
        const disp = low.match(/empiricaldispersion\s*=\s*\(?\s*(gd3bj|gd3|gd2)/);
        if (disp) method += disp[1] === 'gd3bj' ? '-D3(BJ)' : disp[1] === 'gd3' ? '-D3' : '-D2';
        let solvent = null;
        const sm = low.match(/scrf\s*=\s*\(([^)]*)\)/) || low.match(/scrf\s*=\s*([a-z0-9,=\-]+)/);
        if (sm) {
            const parts = sm[1].split(',').map(x => x.trim());
            const model = (parts.find(p => /^(smd|pcm|cpcm|iefpcm|ipcm|sciprcm)$/.test(p)) || 'PCM').toUpperCase();
            const sv = parts.find(p => /^solvent\s*=/.test(p));
            solvent = { model, name: sv ? sv.split('=')[1].trim() : '' };
        }
        return { method, basis, solvent };
    }

    function levelText(lv) {
        if (!lv) return '[level of theory]';
        const core = `${lv.method}/${lv.basis}`;
        return lv.solvent ? `${lv.solvent.model}${lv.solvent.name ? '(' + lv.solvent.name + ')' : ''}/${core}` : core;
    }

    function programName(files) {
        const p = (files.find(f => f.program) || {}).program || '';
        return p === 'Gaussian' ? 'Gaussian 16' : p || '[program]';
    }

    /** Default, editable methods paragraph assembled from what the logs say. */
    function methodsText(files, unitLabel) {
        const withFreq = files.find(f => f.freqRoute), withSp = files.find(f => f.energySource === 'sp');
        const prog = programName(files);
        const optLv = withFreq ? parseLevel(withFreq.freqRoute, withFreq.program) : null;
        const spLv = withSp ? parseLevel(withSp.route, withSp.program) : null;
        const optSolv = optLv && optLv.solvent;
        const parts = [];
        parts.push(`All calculations were performed with ${prog}.`);
        parts.push(`Geometries were optimized ${optSolv ? 'in solution' : 'in the gas phase'} at the ${levelText(optLv)} level of theory.`);
        parts.push('Harmonic vibrational frequency analyses were performed at the same level to characterize the stationary points as minima (no imaginary frequency) or transition states (one imaginary frequency), and to obtain the enthalpy and free-energy contributions at 298.15 K and 1 atm.');
        if (withSp) {
            parts.push(`Single-point energies were computed at the ${levelText(spLv)} level of theory, and the Gibbs free-energy corrections from the frequency calculations were added to these single-point energies.`);
        }
        parts.push(`Relative energies in the energy profile are given in ${unitLabel}.`);
        return parts.join(' ');
    }

    // ------------------------------------------------------------------ model

    function energyLabel(fmt) { return fmt === 'E_DFT' ? 'E(DFT)=' : fmt === 'PLAIN' ? '' : 'HF='; }

    /** One structure block, in the paper's layout. */
    function blockFor(file, opts) {
        const coordFormat = (opts && opts.coordFormat) || 'atomic';
        const ef = file.freqLevelEnergy !== null && file.freqLevelEnergy !== undefined ? file.freqLevelEnergy : file.elecEnergy;
        const add = c => (ef !== null && ef !== undefined && c !== null && c !== undefined ? ef + c : null);
        const lines = [
            `Number of imaginary frequencies: ${file.imaginaryFreqCount}`,
            `Electronic energy: ${energyLabel(opts && opts.energyFormat)}${f6(ef)}`,
            `Zero-point correction= ${f6(file.zpeCorr)} (Hartree/Particle)`,
            `Thermal correction to Energy= ${f6(file.thermalEnergyCorr)}`,
            `Thermal correction to Enthalpy= ${f6(file.thermalEnthalpyCorr)}`,
            `Thermal correction to Gibbs Free Energy= ${f6(file.thermalGibbsCorr)}`,
            `Sum of electronic and zero-point Energies= ${f6(add(file.zpeCorr))}`,
            `Sum of electronic and thermal Energies= ${f6(add(file.thermalEnergyCorr))}`,
            `Sum of electronic and thermal Enthalpies= ${f6(add(file.thermalEnthalpyCorr))}`,
            `Sum of electronic and thermal Free Energies= ${f6(add(file.thermalGibbsCorr))}`
        ];
        const coords = (file.atoms || []).map(a => {
            const lab = coordFormat === 'symbol' ? a.symbol : String(a.atomicNum);
            const n = v => (v < 0 ? '' : ' ') + v.toFixed(6);
            return ` ${lab.padEnd(3)} ${n(a.x)}  ${n(a.y)}  ${n(a.z)}`;
        });
        return { name: file.title || 'Structure', lines, coords };
    }

    /**
     * o = { files, heading, methods, caption, figure:{png:Uint8Array,w,h}|null, includeSP, firstPage, prefix, opts }
     */
    function buildModel(o) {
        const files = o.files || [];
        const spRows = o.includeSP === false ? [] : files.filter(f => f.energySource === 'sp' && f.elecEnergy !== null)
            .map(f => [f.title || 'Structure', f7(f.elecEnergy)]);
        return {
            heading: o.heading || 'DFT Calculations',
            methods: o.methods || '',
            figure: o.figure || null,
            caption: o.caption || '',
            spRows,
            coordTitle: 'Coordinates of optimized geometries',
            dots: '.'.repeat(72),
            blocks: files.map(f => blockFor(f, o.opts || {})),
            firstPage: Math.max(1, parseInt(o.firstPage, 10) || 1),
            prefix: o.prefix === undefined ? 'S' : String(o.prefix)
        };
    }

    // ------------------------------------------------------------------ HTML preview

    function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

    function previewHTML(m, figureSvg) {
        const h = [];
        h.push(`<h2 class="sid-h">${esc(m.heading)}</h2>`);
        if (m.methods) m.methods.split(/\n+/).forEach(p => h.push(`<p class="sid-p">${esc(p)}</p>`));
        if (figureSvg) h.push(`<div class="sid-fig">${figureSvg}</div>`);
        if (m.caption) h.push(`<p class="sid-cap">${esc(m.caption)}</p>`);
        if (m.spRows.length) {
            h.push('<ul class="sid-ul"><li>Single-point energies</li></ul>');
            h.push('<table class="sid-t"><thead><tr><th>Intermediate/Transition State</th><th>E (a.u.)</th></tr></thead><tbody>' +
                m.spRows.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('') + '</tbody></table>');
        }
        if (m.blocks.length) {
            h.push(`<ul class="sid-ul"><li>${esc(m.coordTitle)}</li></ul>`);
            m.blocks.forEach(b => {
                h.push(`<div class="sid-blk"><div class="sid-nm">${esc(b.name)}</div><pre class="sid-pre">${esc(b.lines.join('\n'))}\n${m.dots}\n Cartesian Coordinates\n${m.dots}\n${esc(b.coords.join('\n'))}</pre></div>`);
            });
        }
        return h.join('');
    }

    // ------------------------------------------------------------------ Word (.docx)

    function buildDocx(m, D) {
        const FONT = 'Times New Roman', MONO = 'Courier New';
        const P = (text, o) => new D.Paragraph(Object.assign({ children: [new D.TextRun({ text, font: FONT, size: 22, bold: !!(o && o.bold) })], spacing: { after: 120, line: 276 } }, o && o.para));
        const mono = (text, keep) => new D.Paragraph({ children: [new D.TextRun({ text, font: MONO, size: 17 })], spacing: { after: 0, line: 220 }, keepLines: true, keepNext: !!keep });
        const kids = [];
        kids.push(new D.Paragraph({ children: [new D.TextRun({ text: m.heading, font: FONT, size: 28, bold: true })], spacing: { after: 160 }, keepNext: true }));
        if (m.methods) m.methods.split(/\n+/).forEach(t => kids.push(P(t, { para: { alignment: D.AlignmentType.JUSTIFIED } })));
        if (m.figure) {
            const maxW = 450, w = Math.min(maxW, m.figure.w), h = Math.round(w * m.figure.h / m.figure.w);
            kids.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { before: 120, after: 80 }, keepNext: true, children: [new D.ImageRun({ data: m.figure.png, transformation: { width: w, height: h } })] }));
        }
        if (m.caption) kids.push(P(m.caption, { para: { alignment: D.AlignmentType.CENTER } }));
        const bullet = t => new D.Paragraph({ children: [new D.TextRun({ text: t, font: FONT, size: 22, bold: true })], bullet: { level: 0 }, spacing: { before: 160, after: 100 }, keepNext: true });
        if (m.spRows.length) {
            kids.push(bullet('Single-point energies'));
            const line = { style: D.BorderStyle.SINGLE, size: 4, color: '000000' };
            const borders = { top: line, bottom: line, left: line, right: line };
            const cell = (t, bold, right) => new D.TableCell({
                borders, width: { size: 4680, type: D.WidthType.DXA }, margins: { top: 40, bottom: 40, left: 100, right: 100 },
                children: [new D.Paragraph({ alignment: right ? D.AlignmentType.CENTER : D.AlignmentType.LEFT, children: [new D.TextRun({ text: t, font: FONT, size: 21, bold })] })]
            });
            kids.push(new D.Table({
                width: { size: 9360, type: D.WidthType.DXA }, columnWidths: [4680, 4680],
                rows: [new D.TableRow({ tableHeader: true, children: [cell('Intermediate/Transition State', true), cell('E (a.u.)', true, true)] })]
                    .concat(m.spRows.map(r => new D.TableRow({ cantSplit: true, children: [cell(r[0], false), cell(r[1], false, true)] })))
            }));
        }
        if (m.blocks.length) {
            kids.push(bullet(m.coordTitle));
            m.blocks.forEach(b => {
                kids.push(new D.Paragraph({ children: [new D.TextRun({ text: b.name, font: FONT, size: 22, bold: true })], spacing: { before: 200, after: 60 }, keepNext: true }));
                const head = b.lines.concat([m.dots, ' Cartesian Coordinates', m.dots]);
                head.forEach(t => kids.push(mono(t, true)));
                b.coords.forEach((t, i) => kids.push(mono(t, i < 2)));
            });
        }
        const footer = new D.Footer({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ font: FONT, size: 22, children: [m.prefix, D.PageNumber.CURRENT] })] })] });
        return new D.Document({
            creator: 'LogiDFT', title: m.heading,
            sections: [{
                properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 }, pageNumbers: { start: m.firstPage } } },
                footers: { default: footer },
                children: kids
            }]
        });
    }

    // ------------------------------------------------------------------ PDF (jsPDF)

    // jsPDF's built-in fonts cover Latin-1 + a few Windows-1252 symbols; map or drop everything else.
    function pdfSafe(s) {
        return String(s).replace(/−/g, '-').replace(/[‐‑]/g, '-').replace(/⁻¹/g, '^-1').replace(/→/g, '->')
            .replace(/[^\x20-\x7E -ÿ–—‘’“”•…]/g, '?');
    }

    function buildPdf(m, JsPDF) {
        const pdf = new JsPDF({ unit: 'pt', format: 'letter', compress: true });
        const PW = pdf.internal.pageSize.getWidth(), PH = pdf.internal.pageSize.getHeight();
        const ML = 72, MR = 72, MT = 72, MB = 72, CW = PW - ML - MR;
        let y = MT, page = 1;
        const footer = () => {
            pdf.setFont('times', 'normal'); pdf.setFontSize(11);
            pdf.text(pdfSafe(m.prefix + (m.firstPage + page - 1)), PW / 2, PH - 40, { align: 'center' });
        };
        const newPage = () => { footer(); pdf.addPage(); page++; y = MT; };
        const need = h => { if (y + h > PH - MB) newPage(); };
        const wrapped = (text, font, style, size, lead, indent, justify) => {
            pdf.setFont(font, style); pdf.setFontSize(size);
            const lines = pdf.splitTextToSize(pdfSafe(text), CW - (indent || 0));
            lines.forEach((ln, i) => {
                need(lead);
                const last = i === lines.length - 1;
                if (justify && !last) pdf.text(ln, ML + (indent || 0), y + size, { maxWidth: CW - (indent || 0), align: 'justify' });
                else pdf.text(ln, ML + (indent || 0), y + size);
                y += lead;
            });
        };

        wrapped(m.heading, 'times', 'bold', 14, 20);
        y += 4;
        if (m.methods) m.methods.split(/\n+/).forEach(t => { wrapped(t, 'times', 'normal', 11, 15, 0, true); y += 6; });

        if (m.figure) {
            const w = Math.min(CW, m.figure.w), h = w * m.figure.h / m.figure.w;
            const maxH = PH - MT - MB - 60;
            const k = h > maxH ? maxH / h : 1;
            need(h * k + 30);
            pdf.addImage(m.figure.png, 'PNG', ML + (CW - w * k) / 2, y, w * k, h * k, undefined, 'FAST');
            y += h * k + 8;
        }
        if (m.caption) {
            pdf.setFont('times', 'normal'); pdf.setFontSize(10.5);
            const lines = pdf.splitTextToSize(pdfSafe(m.caption), CW);
            lines.forEach(ln => { need(14); pdf.text(ln, PW / 2, y + 10.5, { align: 'center' }); y += 14; });
            y += 8;
        }
        const bullet = (t, extra) => {
            need(40 + (extra || 0));
            y += 6;
            pdf.setFont('times', 'bold'); pdf.setFontSize(11);
            pdf.text('•', ML + 6, y + 11); pdf.text(pdfSafe(t), ML + 22, y + 11);
            y += 20;
        };
        if (m.spRows.length) {
            bullet('Single-point energies');
            const rh = 18, c2 = ML + CW / 2;
            const row = (a, b, bold) => {
                need(rh);
                pdf.setDrawColor(0); pdf.setLineWidth(0.5);
                pdf.rect(ML, y, CW, rh);
                pdf.line(c2, y, c2, y + rh);
                pdf.setFont('times', bold ? 'bold' : 'normal'); pdf.setFontSize(10.5);
                pdf.text(pdfSafe(a), ML + 6, y + 12.5);
                pdf.text(pdfSafe(b), c2 + CW / 4, y + 12.5, { align: 'center' });
                y += rh;
            };
            row('Intermediate/Transition State', 'E (a.u.)', true);
            m.spRows.forEach(r => {
                if (y + rh > PH - MB) { newPage(); row('Intermediate/Transition State', 'E (a.u.)', true); }
                row(r[0], r[1], false);
            });
            y += 8;
        }
        if (m.blocks.length) {
            const lh = 10.5;
            bullet(m.coordTitle, 18 + 14 * lh + 3 * lh);
            m.blocks.forEach(b => {
                const head = b.lines.concat([m.dots, ' Cartesian Coordinates', m.dots]);
                need(18 + head.length * lh + Math.min(3, b.coords.length) * lh);
                y += 8;
                pdf.setFont('times', 'bold'); pdf.setFontSize(11);
                pdf.text(pdfSafe(b.name), ML, y + 11); y += 16;
                pdf.setFont('courier', 'normal'); pdf.setFontSize(8.5);
                head.concat(b.coords).forEach(t => { need(lh); pdf.setFont('courier', 'normal'); pdf.setFontSize(8.5); pdf.text(t, ML, y + 8.5); y += lh; });
            });
        }
        footer();
        return pdf;
    }

    NS.SIDoc = { parseLevel, levelText, methodsText, blockFor, buildModel, previewHTML, buildDocx, buildPdf, pdfSafe };
    if (typeof module !== 'undefined' && module.exports) module.exports = NS.SIDoc;
})(typeof window !== 'undefined' ? window : globalThis);
