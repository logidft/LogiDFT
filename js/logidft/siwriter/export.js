/*
 * LogiDFT SI Writer - Word (.docx) export.
 * Works from the same blocks the page preview shows, so the Word file matches it: every link becomes an internal
 * hyperlink to a bookmark (compound entry, spectrum, reference, section) and the Table of Contents uses page fields.
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT = root.LogiDFT || {};
    const SIW = NS.SIW = NS.SIW || {};

    const TWIP_PER_PT = 20, PX_PER_PT = 96 / 72;
    const hex = c => String(c || '#000000').replace('#', '').toUpperCase();

    /**
     * items: the preview blocks ({kind, html, anchor, breakBefore, keepNext, ...}); style: SIW.style object;
     * D: the docx library; images: async (spectrumId) => Uint8Array | null; aid: anchor -> bookmark id.
     */
    async function buildDocx(items, style, D, images, aid, meta) {
        const G = SIW.style.geom(style), E = style.el;
        const lineRule = Math.round(240 * (Number(style.line) || 1.5));
        const after = Math.round((Number(style.after) || 0) * TWIP_PER_PT);
        const elOf = kind => ({ h1: E.h1, h2: E.h2, cn: E.cn, bl: E.bl, blc: E.bl, cap: E.cap, ref: E.ref }[kind] || E.body);
        const parser = new root.DOMParser();
        const LC = SIW.style.linkColors(meta && meta.linkColor), BC = SIW.style.linkColors((meta && meta.backColor) || (meta && meta.linkColor));

        // inline HTML -> runs / hyperlinks
        function inline(html, base) {
            const body = parser.parseFromString(`<div>${html}</div>`, 'text/html').body.firstChild;
            const out = [];
            const walk = (node, f, sink) => {
                node.childNodes.forEach(n => {
                    if (n.nodeType === 3) {
                        const t = n.nodeValue.replace(/\u00a0/g, ' ');
                        if (!t) return;
                        sink.push(new D.TextRun({
                            text: t, font: f.font, size: Math.round(f.size * 2) * (f.sup || f.sub ? 1 : 1),
                            bold: f.b, italics: f.i, superScript: f.sup, subScript: f.sub, color: f.color,
                            shading: f.btn ? { type: D.ShadingType.CLEAR, fill: hex(f.btn.bg), color: 'auto' } : undefined
                        }));
                        return;
                    }
                    if (n.nodeType !== 1) return;
                    const g = Object.assign({}, f), tag = n.tagName;
                    if (tag === 'BR') { sink.push(new D.TextRun({ break: 1 })); return; }
                    if (n.classList.contains('dots') || n.classList.contains('nopr')) return;
                    if (tag === 'B' || tag === 'STRONG') g.b = true;
                    if (tag === 'I' || tag === 'EM') g.i = true;
                    if (tag === 'SUP') g.sup = true;
                    if (tag === 'SUB') g.sub = true;
                    if (n.classList.contains('sw-nu')) g.font = 'Times New Roman';
                    if (tag === 'A' && n.dataset.link) {
                        const [kind] = n.dataset.link.split(':');
                        if (kind === 'ref') g.color = '1D4ED8';
                        const lc = kind === 'compound' && n.classList.contains('sw-lk') ? BC : LC;   // the back link ("View Procedure") may have its own colour
                        if (n.classList.contains('sw-vb')) { g.btn = lc; g.color = hex(lc.tx); g.b = true; g.size = f.size - 2; }
                        else if (n.classList.contains('sw-vt')) g.color = hex(lc.ink);
                        const kids = [];
                        walk(n, g, kids);
                        const target = aid(n.dataset.link.replace(/^ref:/, 'ref:'));
                        sink.push(target ? new D.InternalHyperlink({ anchor: target, children: kids }) : kids);
                        return;
                    }
                    walk(n, g, sink);
                });
            };
            walk(body, base, out);
            return out.flat();
        }

        const kids = [];
        const pics = async (L, maxW) => {   // pictures at their preview size (points)
            const out = [];
            for (const im of L || []) {
                const data = await images(im.id); if (!data) continue;
                if (out.length) out.push(new D.TextRun({ text: '  ' }));
                out.push(new D.ImageRun({ data, transformation: { width: Math.round(im.w * PX_PER_PT), height: Math.round(im.h * PX_PER_PT) } }));
            }
            void maxW; return out;
        };
        const cssHex = c => { const m = /#([0-9a-f]{6})/i.exec(c || '') || /#([0-9a-f])([0-9a-f])([0-9a-f])\b/i.exec(c || ''); return !m ? undefined : m.length === 2 ? m[1].toUpperCase() : (m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toUpperCase(); };
        async function tableOf(rows) {
            const total = Math.round(G.bodyW * TWIP_PER_PT), cols = rows[0].cols, cw = cols.map(x => Math.round(x * total));
            const line = { style: D.BorderStyle.SINGLE, size: 4, color: 'C8C8C8' }, none = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
            const trs = [];
            for (const r of rows) {
                const tcs = []; let ci = 0;
                for (const c of r.cells) {
                    const span = c.span || 1, w = cw.slice(ci, ci + span).reduce((a, x) => a + x, 0); ci += span;
                    const base = { font: E.body.font, size: E.body.size, b: !!r.thead, i: false, color: cssHex(c.color) || hex(E.body.color) };
                    const ps = [];
                    const im = await pics(c.imgs);
                    if (im.length) ps.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: im }));
                    const txt = c.vm ? '' : c.html.replace(/<div class="tpic">[\s\S]*?<\/div>/, '');
                    if (txt.trim() || !ps.length) ps.push(new D.Paragraph({ alignment: c.align === 'left' ? D.AlignmentType.LEFT : c.align === 'right' ? D.AlignmentType.RIGHT : D.AlignmentType.CENTER, spacing: { after: 0, line: 252 }, children: txt.trim() ? inline(txt, base) : [] }));
                    tcs.push(new D.TableCell({
                        columnSpan: span > 1 ? span : undefined, width: { size: w, type: D.WidthType.DXA }, margins: { top: 40, bottom: 40, left: 90, right: 90 },
                        verticalAlign: D.VerticalAlign.CENTER,
                        borders: { top: c.vm ? none : line, bottom: line, left: line, right: line },
                        shading: cssHex(c.fill) ? { type: D.ShadingType.CLEAR, fill: cssHex(c.fill), color: 'auto' } : undefined,
                        children: ps
                    }));
                }
                trs.push(new D.TableRow({ tableHeader: !!r.thead && rows.indexOf(r) === rows.filter(x => x.thead).indexOf(r), cantSplit: true, children: tcs }));
            }
            return new D.Table({ width: { size: total, type: D.WidthType.DXA }, columnWidths: cw, rows: trs });
        }
        for (let ii = 0; ii < items.length; ii++) {
            const it = items[ii];
            if (it.kind === 'ph' || it.rep) continue;
            if (it.kind === 'trow') {
                const rows = [it]; while (ii + 1 < items.length && items[ii + 1].kind === 'trow' && items[ii + 1].tid === it.tid) rows.push(items[++ii]);
                kids.push(await tableOf(rows));
                kids.push(new D.Paragraph({ children: [], spacing: { after } }));
                continue;
            }
            if (it.kind === 'fig') {
                const runs0 = await pics(it.imgs);
                if (runs0.length) kids.push(new D.Paragraph({ children: runs0, alignment: D.AlignmentType.CENTER, keepNext: !!it.keepNext, spacing: { after: it.keepNext ? 60 : after * 2 } }));
                continue;
            }
            const e = elOf(it.kind);
            const base = { font: e.font, size: it.size || e.size, b: it.bold !== undefined ? it.bold : e.b, i: e.i, color: hex(e.color) };
            const pOpts = {
                spacing: { line: lineRule, after },
                alignment: style.align === 'left' ? D.AlignmentType.LEFT : D.AlignmentType.JUSTIFIED,
                keepNext: !!it.keepNext, pageBreakBefore: !!it.breakBefore
            };
            let runs;
            if (it.kind === 'space') { kids.push(new D.Paragraph({ children: [], spacing: { before: Math.round(it.h * TWIP_PER_PT), after: 0 }, pageBreakBefore: !!it.breakBefore })); continue; }
            if (it.kind === 'dftfig') {
                const data = await images('dft:fig');
                if (data) kids.push(new D.Paragraph({ children: [new D.ImageRun({ data, transformation: { width: Math.round(it.w * PX_PER_PT), height: Math.round(it.h * PX_PER_PT) } })], alignment: D.AlignmentType.CENTER, keepNext: !!it.keepNext, spacing: { before: after, after } }));
                continue;
            }
            if (it.kind === 'table') {
                const rule = { style: D.BorderStyle.SINGLE, size: 4, color: 'BFBFBF' }, none = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
                const total = Math.round(G.bodyW * TWIP_PER_PT), cw = Math.floor(total / it.head.length);
                const cell = (t, head) => new D.TableCell({
                    borders: { top: rule, bottom: rule, left: none, right: none }, width: { size: cw, type: D.WidthType.DXA }, margins: { top: 50, bottom: 50, left: 100, right: 100 },
                    shading: head ? { type: D.ShadingType.CLEAR, fill: 'DAE9F7', color: 'auto' } : undefined,
                    children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ text: t, font: E.body.font, size: Math.round((E.body.size - 1) * 2), bold: !!head })] })]
                });
                kids.push(new D.Table({ width: { size: total, type: D.WidthType.DXA }, columnWidths: it.head.map(() => cw),
                    rows: [new D.TableRow({ tableHeader: true, children: it.head.map(t => cell(t, true)) })].concat(it.rows.map(r => new D.TableRow({ cantSplit: true, children: r.map(c => cell(c)) }))) }));
                kids.push(new D.Paragraph({ children: [], spacing: { after } }));
                continue;
            }
            if (it.kind === 'dftname') {
                kids.push(new D.Paragraph({ children: [new D.TextRun({ text: it.html.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'), font: E.body.font, size: Math.round(E.body.size * 2), bold: true })],
                    alignment: D.AlignmentType.CENTER, keepNext: true, spacing: { before: after * 2, after },
                    shading: { type: D.ShadingType.CLEAR, fill: 'DAE9F7', color: 'auto' }, border: { top: { style: D.BorderStyle.SINGLE, size: 6, color: '7F7F7F', space: 1 } } }));
                continue;
            }
            if (it.kind === 'dftrows' || it.kind === 'dftco') {
                const sz = Math.round(E.body.size * 2), line = { line: 259, after: Math.round(after * 0.6) };
                const tr = (children, tabStops, keep) => kids.push(new D.Paragraph({ children, tabStops, keepNext: keep, keepLines: true, spacing: line }));
                const T = D.TabStopType;
                let pic = [];
                if (it.pic) {
                        const data = await images('dft:st:' + it.sidx);
                        if (data) pic = [new D.ImageRun({ data, transformation: { width: Math.round(it.pic.w * PX_PER_PT), height: Math.round(it.pic.h * PX_PER_PT) }, floating: {
                            horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.MARGIN, align: D.HorizontalPositionAlign.RIGHT },
                            verticalPosition: { relative: D.VerticalPositionRelativeFrom.PARAGRAPH, offset: 0 }, wrap: { type: D.TextWrappingType.NONE }, allowOverlap: true } })];
                }
                if (it.kind === 'dftrows') {
                    it.lines.forEach(l => {
                        const runs = l.t !== undefined ? [new D.TextRun({ text: l.t, font: E.body.font, size: sz })]
                            : [new D.TextRun({ children: [l.l, new D.Tab(), l.v], font: E.body.font, size: sz })];
                        tr(runs, [{ type: T.LEFT, position: l.w === 'e' ? 2300 : 4896 }], true);
                    });
                    tr([new D.TextRun({ text: it.dots, font: E.body.font, size: sz })], [], true);
                    tr([new D.TextRun({ children: [new D.Tab(), 'Cartesian Coordinates'], font: E.body.font, size: sz })], [{ type: T.LEFT, position: 980 }], true);
                    tr([new D.TextRun({ text: it.dots, font: E.body.font, size: sz })], [], true);
                } else {
                    const cols = [{ type: T.CENTER, position: 374 }, { type: T.RIGHT, position: 2074 }, { type: T.RIGHT, position: 3269 }, { type: T.RIGHT, position: 4421 }];
                    it.coords.forEach((c, n) => tr([new D.TextRun({ children: [new D.Tab(), c[0], new D.Tab(), c[1], new D.Tab(), c[2], new D.Tab(), c[3]], font: E.body.font, size: sz })].concat(n === 0 ? pic : []), cols, false));
                }
                continue;
            }
            if (it.kind === 'img') {
                const data = await images(it.sid);
                if (!data) continue;
                runs = [new D.ImageRun({ data, transformation: { width: Math.round(it.w * PX_PER_PT), height: Math.round(it.h * PX_PER_PT) } })];
                Object.assign(pOpts, { alignment: D.AlignmentType.CENTER, spacing: { after: after * 2 } });
            } else if (it.kind === 'toc') {
                const target = aid(it.target);
                runs = [new D.InternalHyperlink({ anchor: target, children: inline(it.html, base) }), new D.TextRun({ text: '\t' + (style.page.prefix || ''), font: base.font, size: base.size * 2 }),
                    new D.PageReference(target, { hyperlink: true })];
                Object.assign(pOpts, { alignment: D.AlignmentType.LEFT, tabStops: [{ type: D.TabStopType.RIGHT, position: Math.round(G.bodyW * TWIP_PER_PT), leader: 'dot' }] });
            } else {
                runs = inline(it.html, base);
                if (it.kind === 'bl') { runs.unshift(new D.TextRun({ text: '•\t', font: base.font, size: base.size * 2 })); pOpts.indent = { left: 560, hanging: 280 }; pOpts.tabStops = [{ type: D.TabStopType.LEFT, position: 560 }]; }
                if (it.kind === 'blc') pOpts.indent = { left: 560 };
                if (it.kind === 'ref') { pOpts.indent = { left: 520, hanging: 520 }; pOpts.alignment = D.AlignmentType.LEFT; }
                if (['ttl', 'cap'].includes(it.kind)) pOpts.alignment = it.kind === 'ttl' ? D.AlignmentType.CENTER : D.AlignmentType.LEFT;
                if (['h1', 'h2', 'cn'].includes(it.kind)) { pOpts.alignment = D.AlignmentType.LEFT; pOpts.keepNext = true; pOpts.spacing = { line: lineRule, before: after, after }; }
                if (it.kind === 'h1') pOpts.heading = D.HeadingLevel.HEADING_1;
                if (it.kind === 'h2') pOpts.heading = D.HeadingLevel.HEADING_2;
            }
            if (it.anchor) runs = [new D.Bookmark({ id: aid(it.anchor), children: runs })];
            kids.push(new D.Paragraph(Object.assign({ children: runs }, pOpts)));
        }

        const pageW = Math.round(G.W * TWIP_PER_PT), pageH = Math.round(G.H * TWIP_PER_PT), cm = 567;
        const footer = new D.Footer({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ children: [style.page.prefix || '', D.PageNumber.CURRENT], font: E.body.font, size: Math.round(E.body.size * 2), bold: true })] })] });
        // Word's built-in heading styles are blue and large: make them follow the SI style instead
        const hStyle = (id, name, e) => ({ id, name, basedOn: 'Normal', next: 'Normal', run: { font: e.font, size: Math.round(e.size * 2), bold: e.b, italics: e.i, color: hex(e.color) }, paragraph: { spacing: { before: after, after } } });
        return new D.Document({
            creator: 'LogiDFT SI Writer', title: (meta && meta.title) || 'Supporting Information',
            features: { updateFields: true },
            styles: {
                default: { document: { run: { font: E.body.font, size: Math.round(E.body.size * 2) } } },
                paragraphStyles: [hStyle('Heading1', 'Heading 1', E.h1), hStyle('Heading2', 'Heading 2', E.h2)]
            },
            sections: [{
                properties: { page: { size: { width: pageW, height: pageH }, margin: { top: Math.round(style.page.mt * cm), bottom: Math.round(style.page.mb * cm), left: Math.round(style.page.ml * cm), right: Math.round(style.page.mr * cm) }, pageNumbers: { start: Number(style.page.start) || 1 } } },
                footers: { default: footer },
                children: kids
            }]
        });
    }

    SIW.exporter = { buildDocx };
})(typeof window !== 'undefined' ? window : globalThis);
