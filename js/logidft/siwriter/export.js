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
                            shading: f.btn ? { type: D.ShadingType.CLEAR, fill: '1F2F86', color: 'auto' } : undefined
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
                        if (n.classList.contains('sw-vb')) { g.btn = true; g.color = 'FFFFFF'; g.b = true; g.size = f.size - 2; }
                        else if (n.classList.contains('sw-vt')) g.color = '1D4ED8';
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
        for (const it of items) {
            if (it.kind === 'ph') continue;
            const e = elOf(it.kind);
            const base = { font: e.font, size: it.size || e.size, b: it.bold !== undefined ? it.bold : e.b, i: e.i, color: hex(e.color) };
            const pOpts = {
                spacing: { line: lineRule, after },
                alignment: style.align === 'left' ? D.AlignmentType.LEFT : D.AlignmentType.JUSTIFIED,
                keepNext: !!it.keepNext, pageBreakBefore: !!it.breakBefore
            };
            let runs;
            if (it.kind === 'space') { kids.push(new D.Paragraph({ children: [], spacing: { before: Math.round(it.h * TWIP_PER_PT), after: 0 }, pageBreakBefore: !!it.breakBefore })); continue; }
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
