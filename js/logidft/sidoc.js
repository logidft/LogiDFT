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
        const corr = files.find(f => f.rawThermo && f.thermoLabel);
        if (corr) parts.push(`The thermal corrections were then recomputed with ${corr.thermoLabel}.`);
        parts.push(`Relative energies in the energy profile are given in ${unitLabel}.`);
        return parts.join(' ');
    }

    // ------------------------------------------------------------------ 3D structure picture (ball-and-stick SVG)

    const CPK = { H: '#f4f4f4', C: '#8c8c8c', N: '#3050f8', O: '#e8191c', B: '#ffb5b5', F: '#90e050', Si: '#f0c8a0', P: '#ff8000', S: '#ffd22e',
        Cl: '#1ff01f', Br: '#a62929', I: '#940094', Ni: '#50d050', Pd: '#006985', Pt: '#d0d0e0', Cu: '#c88033', Fe: '#e06633', Co: '#f090a0', Zn: '#7d80b0',
        Ru: '#248f8f', Rh: '#0a7d8c', Ir: '#175487', Au: '#ffd123', Ag: '#c0c0c0', Mn: '#9c7ac7', Ti: '#bfc2c7', Li: '#cc80ff', Na: '#ab5cf2', K: '#8f40d4', Mg: '#8aff00', Ca: '#3dff00' };
    const METALS = new Set(['Ni', 'Pd', 'Pt', 'Cu', 'Fe', 'Co', 'Zn', 'Ru', 'Rh', 'Ir', 'Au', 'Ag', 'Mn', 'Ti', 'Cr', 'Mo', 'Zr', 'Cd', 'Hg', 'Sn', 'Pb', 'Sb', 'Li', 'Na', 'K', 'Mg', 'Ca']);
    let svgSeq = 0;

    function shade(hex, t) { // t>0 lightens, t<0 darkens
        const n = parseInt(hex.slice(1), 16), tgt = t >= 0 ? 255 : 0, a = Math.abs(t);
        const c = v => Math.round(v + (tgt - v) * a);
        return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(c).map(v => v.toString(16).padStart(2, '0')).join('');
    }

    /** Principal axes of a point cloud (columns = axes sorted by decreasing spread). */
    function principalAxes(P) {
        const n = P.length, C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        P.forEach(p => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += p[i] * p[j] / n; });
        let V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
        for (let sweep = 0; sweep < 30; sweep++) {
            let off = 0;
            for (let p = 0; p < 2; p++) for (let q = p + 1; q < 3; q++) {
                if (Math.abs(C[p][q]) < 1e-12) continue;
                off += Math.abs(C[p][q]);
                const th = (C[q][q] - C[p][p]) / (2 * C[p][q]);
                const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), sn = t * c;
                for (let k = 0; k < 3; k++) { const a = C[k][p], b = C[k][q]; C[k][p] = c * a - sn * b; C[k][q] = sn * a + c * b; }
                for (let k = 0; k < 3; k++) { const a = C[p][k], b = C[q][k]; C[p][k] = c * a - sn * b; C[q][k] = sn * a + c * b; }
                for (let k = 0; k < 3; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - sn * b; V[k][q] = sn * a + c * b; }
            }
            if (off < 1e-10) break;
        }
        const order = [0, 1, 2].sort((a, b) => C[b][b] - C[a][a]);
        return order.map(i => [V[0][i], V[1][i], V[2][i]]); // rows = axes
    }

    /** Ball-and-stick picture of a geometry as an SVG string (viewBox 0 0 W H). */
    function structureSVG(atoms, W, H) {
        W = W || 300; H = H || 212;
        if (!atoms || !atoms.length) return '';
        const chem = NS.chem;
        const cx = atoms.reduce((s, a) => s + a.x, 0) / atoms.length, cy = atoms.reduce((s, a) => s + a.y, 0) / atoms.length, cz = atoms.reduce((s, a) => s + a.z, 0) / atoms.length;
        const P = atoms.map(a => [a.x - cx, a.y - cy, a.z - cz]);
        const ax = atoms.length > 2 ? principalAxes(P) : [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
        // view down the shortest axis, then tilt a little so the picture reads as 3D
        const tx = 0.45, ty = -0.5, ctx = Math.cos(tx), stx = Math.sin(tx), cty = Math.cos(ty), sty = Math.sin(ty);
        const Q = P.map(p => {
            const x = ax[0][0] * p[0] + ax[0][1] * p[1] + ax[0][2] * p[2], y = ax[1][0] * p[0] + ax[1][1] * p[1] + ax[1][2] * p[2], z = ax[2][0] * p[0] + ax[2][1] * p[1] + ax[2][2] * p[2];
            const y1 = y * ctx - z * stx, z1 = y * stx + z * ctx;
            return [x * cty + z1 * sty, y1, -x * sty + z1 * cty];
        });
        const rad = a => (a.symbol === 'H' ? 0.3 : METALS.has(a.symbol) ? 0.62 : 0.46);
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        Q.forEach((q, i) => { const r = rad(atoms[i]); x0 = Math.min(x0, q[0] - r); x1 = Math.max(x1, q[0] + r); y0 = Math.min(y0, q[1] - r); y1 = Math.max(y1, q[1] + r); });
        const pad = 8, sc = Math.min((W - 2 * pad) / Math.max(x1 - x0, 0.5), (H - 2 * pad) / Math.max(y1 - y0, 0.5));
        const ox = W / 2 - sc * (x0 + x1) / 2, oy = H / 2 + sc * (y0 + y1) / 2;
        const X = q => ox + sc * q[0], Y = q => oy - sc * q[1];
        const bonds = chem && chem.perceiveBonds3D ? chem.perceiveBonds3D(atoms.map(a => ({ el: a.symbol, x: a.x, y: a.y, z: a.z }))) : [];
        const items = [];
        Q.forEach((q, i) => items.push({ z: q[2], atom: i }));
        bonds.forEach(b => {
            const A = Q[b.a], B = Q[b.b], M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
            items.push({ z: (A[2] + M[2]) / 2 - 0.001, seg: [A, M] }, { z: (B[2] + M[2]) / 2 - 0.001, seg: [B, M] });
        });
        items.sort((a, b) => a.z - b.z);
        const id = 'sg' + (++svgSeq), used = {};
        const bw = Math.max(1.4, 0.16 * sc);
        const f = v => v.toFixed(1);
        const body = items.map(it => {
            if (it.seg) { const [a, b] = it.seg; return `<line x1="${f(X(a))}" y1="${f(Y(a))}" x2="${f(X(b))}" y2="${f(Y(b))}" stroke="#2b2b2b" stroke-width="${bw.toFixed(1)}" stroke-linecap="round"/>`; }
            const a = atoms[it.atom], q = Q[it.atom], sym = CPK[a.symbol] ? a.symbol : 'X';
            used[sym] = true;
            const r = Math.max(2, rad(a) * sc);
            return `<circle cx="${f(X(q))}" cy="${f(Y(q))}" r="${r.toFixed(1)}" fill="url(#${id}${sym})" stroke="#303030" stroke-width="0.5"/>`;
        }).join('');
        const defs = Object.keys(used).map(sym => {
            const c = CPK[sym] || '#c070d0';
            return `<radialGradient id="${id}${sym}" cx="35%" cy="32%" r="75%"><stop offset="0" stop-color="${shade(c, 0.65)}"/><stop offset="0.45" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.45)}"/></radialGradient>`;
        }).join('');
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs}</defs>${body}</svg>`;
    }

    // ------------------------------------------------------------------ model
    // Layout follows the reference SI (Arial; bold shaded species bar; thermochemistry lines; dotted
    // "Cartesian Coordinates" rule; atomic number + x y z rows). Page: US Letter, 0.7 in side margins.

    function energyLabel(fmt) { return fmt === 'E_DFT' ? 'E(DFT)=' : fmt === 'PLAIN' ? '' : 'HF='; }

    /** One structure block: name, imaginary-frequency line, labelled value rows and coordinate rows. */
    function blockFor(file, opts) {
        const coordFormat = (opts && opts.coordFormat) || 'atomic';
        const ef = file.freqLevelEnergy !== null && file.freqLevelEnergy !== undefined ? file.freqLevelEnergy : file.elecEnergy;
        const add = c => (ef !== null && ef !== undefined && c !== null && c !== undefined ? ef + c : null);
        // Thermochemistry rows mirror the program output; corrections made in LogiDFT are added as labelled extra rows.
        const corrected = file.rawThermo ? file : null;
        if (corrected) file = Object.assign({}, file, file.rawThermo);
        const extra = corrected ? [
            [`Corrected thermal correction to Gibbs Free Energy (${corrected.thermoLabel})=`, f6(corrected.thermalGibbsCorr)],
            ['Corrected sum of electronic and thermal Free Energies=', f6(add(corrected.thermalGibbsCorr))]
        ].concat(Math.abs((corrected.thermalEnthalpyCorr || 0) - (file.thermalEnthalpyCorr || 0)) > 5e-7 ? [['Corrected sum of electronic and thermal Enthalpies=', f6(add(corrected.thermalEnthalpyCorr))]] : []) : [];
        return {
            name: file.title || 'Structure',
            imag: `Number of imaginary frequencies: ${file.imaginaryFreqCount}`,
            energy: ['Electronic energy:', energyLabel(opts && opts.energyFormat) + f6(ef)],
            rows: [
                ['Zero-point correction=', f6(file.zpeCorr), ' (Hartree/Particle)'],
                ['Thermal correction to Energy=', f6(file.thermalEnergyCorr)],
                ['Thermal correction to Enthalpy=', f6(file.thermalEnthalpyCorr)],
                ['Thermal correction to Gibbs Free Energy=', f6(file.thermalGibbsCorr)],
                ['Sum of electronic and zero-point Energies=', f6(add(file.zpeCorr))],
                ['Sum of electronic and thermal Energies=', f6(add(file.thermalEnergyCorr))],
                ['Sum of electronic and thermal Enthalpies=', f6(add(file.thermalEnthalpyCorr))],
                ['Sum of electronic and thermal Free Energies=', f6(add(file.thermalGibbsCorr))]
            ].concat(extra),
            coords: (file.atoms || []).map(a => [coordFormat === 'symbol' ? a.symbol : String(a.atomicNum), a.x.toFixed(6), a.y.toFixed(6), a.z.toFixed(6)])
        };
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
            blocks: files.map((f, i) => Object.assign(blockFor(f, o.opts || {}), { svg: o.structSvgs ? o.structSvgs[i] || '' : '', img: o.structPngs ? o.structPngs[i] || null : null })),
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
                const row = (l, v, t) => `<div class="sid-r"><span class="sid-l">${esc(l)}</span><span>${esc(v)}${t ? esc(t) : ''}</span></div>`;
                h.push('<div class="sid-blk">' +
                    `<div class="sid-nm">${esc(b.name)}</div>` + (b.svg ? `<div class="sid-st">${b.svg}</div>` : '') +
                    `<div class="sid-r sid-i">${esc(b.imag)}</div>` +
                    `<div class="sid-r"><span class="sid-l sid-l2">${esc(b.energy[0])}</span><span>${esc(b.energy[1])}</span></div>` +
                    b.rows.map(r => row(r[0], r[1], r[2])).join('') +
                    `<div class="sid-dots">${m.dots}</div><div class="sid-cc">Cartesian Coordinates</div><div class="sid-dots">${m.dots}</div>` +
                    '<div class="sid-co">' + b.coords.map(c => `<span class="a">${esc(c[0])}</span><span>${c[1]}</span><span>${c[2]}</span><span>${c[3]}</span>`).join('') + '</div></div>');
            });
        }
        return h.join('');
    }

    // ------------------------------------------------------------------ Word (.docx)

    const TW = 1440; // twips per inch
    const SIDE = Math.round(0.7 * TW), TEXTW = 12240 - 2 * SIDE; // 10224 twips = 7.1 in

    function buildDocx(m, D) {
        const FONT = 'Arial';
        const run = (text, o) => new D.TextRun(Object.assign({ text, font: FONT, size: 22 }, o));
        const para = (children, o) => new D.Paragraph(Object.assign({ children }, o));
        const kids = [];
        kids.push(para([run(m.heading, { bold: true })], { spacing: { after: 160 }, keepNext: true }));
        if (m.methods) m.methods.split(/\n+/).forEach(t => kids.push(para([run(t)], { alignment: D.AlignmentType.JUSTIFIED, spacing: { line: 360, after: 160 } })));
        if (m.figure) {
            const w = Math.min(500, m.figure.w), h = Math.round(w * m.figure.h / m.figure.w);
            kids.push(para([new D.ImageRun({ data: m.figure.png, transformation: { width: w, height: h } })], { alignment: D.AlignmentType.CENTER, spacing: { before: 120, after: 60 }, keepNext: !!m.caption }));
        }
        if (m.caption) kids.push(para([run(m.caption, { size: 18, bold: true })], { alignment: D.AlignmentType.JUSTIFIED, spacing: { line: 240, after: 240 } }));
        const bullet = t => new D.Paragraph({ children: [run(t, { bold: true })], bullet: { level: 0 }, spacing: { before: 120, after: 120 }, keepNext: true });
        if (m.spRows.length) {
            kids.push(bullet('Single-point energies'));
            const none = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
            const rule = { style: D.BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
            const borders = { top: rule, bottom: rule, left: none, right: none };
            const cell = (t, head) => new D.TableCell({
                borders, width: { size: 5100, type: D.WidthType.DXA }, margins: { top: 50, bottom: 50, left: 100, right: 100 },
                shading: head ? { type: D.ShadingType.CLEAR, fill: 'DAE9F7', color: 'auto' } : undefined,
                children: [para([run(t, { size: 20, bold: !!head })], { alignment: D.AlignmentType.CENTER })]
            });
            kids.push(new D.Table({
                width: { size: 10200, type: D.WidthType.DXA }, columnWidths: [5100, 5100],
                rows: [new D.TableRow({ tableHeader: true, children: [cell('Intermediate/Transition State', true), cell('E (a.u.)', true)] })]
                    .concat(m.spRows.map(r => new D.TableRow({ cantSplit: true, children: [cell(r[0]), cell(r[1])] })))
            }));
        }
        if (m.blocks.length) {
            kids.push(bullet(m.coordTitle));
            const T = D.TabStopType, tabs = (...a) => a;
            const line = { line: 259, after: 160 };
            const cols = tabs({ type: T.CENTER, position: 374 }, { type: T.RIGHT, position: 2074 }, { type: T.RIGHT, position: 3269 }, { type: T.RIGHT, position: 4421 });
            m.blocks.forEach(b => {
                kids.push(para([run(b.name, { bold: true })], {
                    alignment: D.AlignmentType.CENTER, keepNext: true, spacing: { before: 240, after: 160 },
                    shading: { type: D.ShadingType.CLEAR, fill: 'DAE9F7', color: 'auto' },
                    border: { top: { style: D.BorderStyle.SINGLE, size: 6, color: '7F7F7F', space: 1 } }
                }));
                const imgRun = b.img ? [new D.ImageRun({ data: b.img.png, transformation: { width: 163, height: 115 }, floating: {
                    horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.MARGIN, align: D.HorizontalPositionAlign.RIGHT },
                    verticalPosition: { relative: D.VerticalPositionRelativeFrom.PARAGRAPH, offset: 0 },
                    wrap: { type: D.TextWrappingType.NONE }, allowOverlap: true } })] : [];
                kids.push(para([run(b.imag)].concat(imgRun), { keepNext: true, spacing: line }));
                kids.push(para([run(b.energy[0]), new D.TextRun({ children: [new D.Tab(), b.energy[1]], font: FONT, size: 22 })], { keepNext: true, spacing: line, tabStops: [{ type: T.LEFT, position: 2300 }] }));
                b.rows.forEach(r => kids.push(para([run(r[0]), new D.TextRun({ children: [new D.Tab(), r[1] + (r[2] || '')], font: FONT, size: 22 })], { keepNext: true, spacing: line, tabStops: [{ type: T.LEFT, position: 4896 }] })));
                kids.push(para([run(m.dots)], { keepNext: true, spacing: line }));
                kids.push(para([new D.TextRun({ children: [new D.Tab(), 'Cartesian Coordinates'], font: FONT, size: 22 })], { keepNext: true, spacing: line, tabStops: [{ type: T.LEFT, position: 980 }] }));
                kids.push(para([run(m.dots)], { keepNext: b.coords.length > 0, spacing: line }));
                b.coords.forEach((c, i) => kids.push(para([new D.TextRun({ children: [new D.Tab(), c[0], new D.Tab(), c[1], new D.Tab(), c[2], new D.Tab(), c[3]], font: FONT, size: 22 })],
                    { keepNext: i < 2, keepLines: true, spacing: line, tabStops: cols })));
            });
        }
        const footer = new D.Footer({ children: [para([new D.TextRun({ font: FONT, size: 22, bold: true, children: [m.prefix, D.PageNumber.CURRENT] })], { alignment: D.AlignmentType.CENTER })] });
        return new D.Document({
            creator: 'LogiDFT', title: m.heading,
            styles: { default: { document: { run: { font: FONT, size: 22 } } } },
            sections: [{
                properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: SIDE, right: SIDE }, pageNumbers: { start: m.firstPage } } },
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
        const ML = 0.7 * 72, CW = PW - 2 * ML, MT = 72, MB = 72;
        const FONT = 'helvetica';
        let y = MT, page = 1;
        const font = (style, size) => { pdf.setFont(FONT, style); pdf.setFontSize(size); };
        const footer = () => { font('bold', 11); pdf.text(pdfSafe(m.prefix + (m.firstPage + page - 1)), PW / 2, PH - 44, { align: 'center' }); };
        const newPage = () => { footer(); pdf.addPage(); page++; y = MT; };
        const need = h => { if (y + h > PH - MB) newPage(); };
        const wrapped = (text, style, size, lead, after, justify) => {
            font(style, size);
            const lines = pdf.splitTextToSize(pdfSafe(text), CW);
            lines.forEach((ln, i) => {
                need(lead);
                if (justify && i < lines.length - 1) pdf.text(ln, ML, y + size, { maxWidth: CW, align: 'justify' });
                else pdf.text(ln, ML, y + size);
                y += lead;
            });
            y += after;
        };

        wrapped(m.heading, 'bold', 11, 18, 4);
        if (m.methods) m.methods.split(/\n+/).forEach(t => wrapped(t, 'normal', 11, 18, 8, true));

        if (m.figure) {
            const w = Math.min(CW, m.figure.w), h = w * m.figure.h / m.figure.w;
            const k = Math.min(1, (PH - MT - MB - 60) / h);
            need(h * k + 30);
            pdf.addImage(m.figure.png, 'PNG', ML + (CW - w * k) / 2, y, w * k, h * k, undefined, 'FAST');
            y += h * k + 6;
        }
        if (m.caption) wrapped(m.caption, 'bold', 9, 12, 12);

        const bullet = (t, extra) => {
            need(40 + (extra || 0));
            y += 6;
            font('bold', 11);
            pdf.text('•', ML + 4, y + 11); pdf.text(pdfSafe(t), ML + 22, y + 11);
            y += 22;
        };
        if (m.spRows.length) {
            bullet('Single-point energies');
            const rh = 20, c2 = ML + CW / 2;
            const row = (a, b, head) => {
                need(rh);
                if (head) { pdf.setFillColor(218, 233, 247); pdf.rect(ML, y, CW, rh, 'F'); }
                pdf.setDrawColor(191); pdf.setLineWidth(0.6);
                pdf.line(ML, y, ML + CW, y); pdf.line(ML, y + rh, ML + CW, y + rh);
                font(head ? 'bold' : 'normal', 10);
                pdf.text(pdfSafe(a), ML + CW / 4, y + 13.5, { align: 'center' });
                pdf.text(pdfSafe(b), c2 + CW / 4, y + 13.5, { align: 'center' });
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
            const L = 21; // 12.95 pt line + 8 pt after, as in the reference
            bullet(m.coordTitle, 20 + 13 * L + 3 * L);
            const xs = [ML + 0.26 * 72, ML + 1.44 * 72, ML + 2.27 * 72, ML + 3.07 * 72];
            m.blocks.forEach(b => {
                need(20 + 13 * L + Math.min(3, b.coords.length) * L);
                y += 6;
                pdf.setFillColor(218, 233, 247); pdf.rect(ML, y, CW, 17, 'F');
                pdf.setDrawColor(127); pdf.setLineWidth(0.8); pdf.line(ML, y, ML + CW, y);
                font('bold', 11); pdf.text(pdfSafe(b.name), PW / 2, y + 12.5, { align: 'center' });
                y += 17 + 8;
                const line = fn => { need(L); font('normal', 11); fn(y + 11); y += L; };
                if (b.img) pdf.addImage(b.img.png, 'PNG', ML + CW - 1.7 * 72, y, 1.7 * 72, 1.7 * 72 * 212 / 300, undefined, 'FAST');
                line(by => pdf.text(b.imag, ML + 2, by));
                line(by => { pdf.text(b.energy[0], ML + 2, by); pdf.text(pdfSafe(b.energy[1]), ML + 2 + 1.6 * 72, by); });
                b.rows.forEach(r => line(by => { pdf.text(r[0], ML + 2, by); pdf.text(r[1] + (r[2] || ''), ML + 2 + 3.4 * 72, by); }));
                line(by => pdf.text(m.dots, ML + 2, by));
                line(by => pdf.text('Cartesian Coordinates', ML + 2 + 0.68 * 72, by));
                line(by => pdf.text(m.dots, ML + 2, by));
                b.coords.forEach(c => line(by => {
                    pdf.text(pdfSafe(c[0]), xs[0], by, { align: 'center' });
                    pdf.text(c[1], xs[1], by, { align: 'right' }); pdf.text(c[2], xs[2], by, { align: 'right' }); pdf.text(c[3], xs[3], by, { align: 'right' });
                }));
            });
        }
        footer();
        return pdf;
    }

    NS.SIDoc = { parseLevel, levelText, methodsText, blockFor, structureSVG, buildModel, previewHTML, buildDocx, buildPdf, pdfSafe };
    if (typeof module !== 'undefined' && module.exports) module.exports = NS.SIDoc;
})(typeof window !== 'undefined' ? window : globalThis);
