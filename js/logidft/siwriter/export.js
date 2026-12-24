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
     * review (optional): { comments: [{key, where, text, author, initials, date, fix: {bad, pre, rep} | null}], fixes: bool }:
     * the comments become Word comments on the blocks with that preview key, and each fix a tracked change (deleted + inserted text).
     */
    async function buildDocx(items, style, D, images, aid, meta, review) {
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
                        let t = n.nodeValue.replace(/\u00a0/g, ' ');
                        if (!t) return;
                        if (curFixes && !f.btn && curFixes.some(x => !x.done && t.includes(x.bad))) { sink.push(...trackedRuns(t, f)); return; }
                        if (f.btn) t = '\u00a0' + t.trim() + '\u00a0\u2060';   // padded inside its border, like the app's buttons
                        sink.push(new D.TextRun({
                            text: t, font: f.font, size: Math.round(f.size * 2) * (f.sup || f.sub ? 1 : 1),
                            bold: f.b, italics: f.i, superScript: f.sup, subScript: f.sub, color: f.color,
                            shading: f.btn ? { type: D.ShadingType.CLEAR, fill: hex(f.btn.bg), color: 'auto' } : undefined,
                            border: f.btn ? { style: D.BorderStyle.SINGLE, size: 4, color: hex(f.btn.bd || f.btn.bg), space: 0 } : undefined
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

        const kids = [], oles = [];

        // ---- review: Word comments on blocks, suggested fixes as tracked changes
        const notes = (review && review.comments) || [];
        const NORUN = new Set(['ph', 'trow', 'fig', 'space', 'dftfig', 'table', 'dftname', 'dftrows', 'dftco', 'dftp', 'dftcap', 'dftbl']);
        const plain = h => String(h || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\u00a0/g, ' ');
        const usable = i => !NORUN.has(items[i].kind) && !items[i].rep;
        const startsAt = {}, endsAt = {}, fixesAt = {};
        let revId = 10001, revCount = 0, curFixes = null;   // revision ids kept apart from the comment and bookmark ids
        const revDate = new Date().toISOString();
        notes.forEach((c, id) => {
            let s0 = -1, e0 = -1;
            const mine = items.map((it, i) => (it.k === c.key && usable(i) ? i : -1)).filter(i => i >= 0);
            if (c.fix && review.fixes !== false) {
                const hit = mine.find(i => plain(items[i].html).includes(c.fix.bad));
                if (hit !== undefined) { s0 = e0 = hit; (fixesAt[hit] = fixesAt[hit] || []).push({ bad: c.fix.bad, pre: c.fix.pre || '', rep: c.fix.rep || '', author: c.author, date: c.date || revDate }); }
            }
            if (s0 < 0 && mine.length) { s0 = mine[0]; e0 = s0; while (e0 + 1 < items.length && items[e0 + 1].k === c.key) e0++; while (e0 > s0 && !usable(e0)) e0--; }
            if (s0 < 0) {   // the part has no text paragraph in Word (a table, a picture row): comment on the next paragraph, saying where
                const first = items.findIndex(it => it.k === c.key);
                s0 = e0 = first >= 0 ? items.findIndex((it, i) => i >= first && usable(i)) : -1;
                if (s0 < 0) s0 = e0 = items.findIndex((it, i) => usable(i));
                c = Object.assign({}, c, { text: `On ${c.where}: ${c.text}` }); notes[id] = c;
            }
            if (s0 < 0) return;
            (startsAt[s0] = startsAt[s0] || []).push(id);
            (endsAt[e0] = endsAt[e0] || []).push(id);
        });
        const runOpts = (f, text) => ({ text, font: f.font, size: Math.round(f.size * 2), bold: f.b, italics: f.i, superScript: f.sup, subScript: f.sub, color: f.color });
        /** The text with the first pending fix of this block shown as deleted + inserted text (after the words before it, when they are known). */
        function trackedRuns(t, f) {
            const fx = curFixes.find(x => !x.done && t.includes(x.bad));
            if (!fx) return [new D.TextRun(runOpts(f, t))];
            const tail = String(fx.pre || '').replace(/[*^_{}\\]/g, '').slice(-6);
            let at = -1;
            if (tail) for (let i = t.indexOf(fx.bad); i >= 0; i = t.indexOf(fx.bad, i + 1)) if (t.slice(0, i).endsWith(tail)) { at = i; break; }
            if (at < 0) at = t.indexOf(fx.bad);
            fx.done = true; revCount++;
            const rev = { author: fx.author || 'Reviewer', date: fx.date || revDate };
            const out = [];
            if (at > 0) out.push(...trackedRuns(t.slice(0, at), f));
            out.push(new D.DeletedTextRun(Object.assign(runOpts(f, fx.bad), rev, { id: revId++ })));
            if (fx.rep) out.push(new D.InsertedTextRun(Object.assign(runOpts(f, fx.rep), rev, { id: revId++ })));
            const rest = t.slice(at + fx.bad.length);
            if (rest) out.push(...trackedRuns(rest, f));
            return out;
        }
        /**
         * The embedded objects of a picture imported from Word (ChemDraw, MestReNova, and ChemDraw structures that floated on it),
         * at w × h points, the picture's left edge `left` points into the text column; null when they cannot all be written.
         */
        async function objEntry(id, o, w, h, left) {
            const k = w / (o.bw || w), floats = [];
            for (let i = 0; i < (o.floats || []).length; i++) {
                const f = o.floats[i], fd = await images(`${id}~f${i}ole`), fp = await images(`${id}~f${i}olepv`);
                if (!fd || !fp) return null;
                floats.push({ data: fd, preview: fp, ext: f.ext, prog: f.prog || 'ChemDraw.Document.6.0', x: left + f.dx * k, y: f.dy * k, w: f.w * k, h: f.h * k });
            }
            const pv = await images(id + '~olepv');
            if (o.noBase) return pv && floats.length ? { noBase: true, preview: pv, ext: o.ext, w, h, floats } : null;
            const data = await images(id + '~ole');
            if (!data || (floats.length && !pv)) return null;
            return { data, preview: pv || await images(id), ext: pv ? o.ext || 'emf' : 'png', prog: o.prog || 'ChemDraw.Document.6.0', w, h, floats };
        }
        const mark = o => { oles.push(o); return new D.TextRun({ text: OLE_MARK + (oles.length - 1) + OLE_MARK }); };   // replaced by embedOle after packing
        const pics = async (L, floatOk, gap) => {   // pictures at their preview size (points); floatOk: one picture centred in the text column; gap: points between them
            const out = [];
            for (const im of L || []) {
                const data = await images(im.id); if (!data) continue;
                // a 1-pt space widened by character spacing gives an exact gap
                if (out.length) out.push(gap === undefined ? new D.TextRun({ text: '  ' }) : new D.TextRun({ text: ' ', size: 2, characterSpacing: Math.max(0, Math.round(gap * 20) - 5) }));
                const o = im.ole && (!(im.ole.floats || []).length || (floatOk && L.length === 1)) ? await objEntry(im.id, im.ole, im.w, im.h, (G.bodyW - im.w) / 2) : null;
                out.push(o ? mark(o) : new D.ImageRun({ data, transformation: { width: Math.round(im.w * PX_PER_PT), height: Math.round(im.h * PX_PER_PT) } }));
            }
            return out;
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
            curFixes = fixesAt[ii] || null;
            if (it.kind === 'ph' || it.rep) continue;
            if (it.kind === 'trow') {
                const rows = [it]; while (ii + 1 < items.length && items[ii + 1].kind === 'trow' && items[ii + 1].tid === it.tid) rows.push(items[++ii]);
                kids.push(await tableOf(rows));
                kids.push(new D.Paragraph({ children: [], spacing: { after } }));
                continue;
            }
            if (it.kind === 'fig') {
                const runs0 = await pics(it.imgs, true, it.gap);
                const sAfter = it.rowGap ? Math.round(it.rowGap * 20) : it.keepNext ? 60 : after * 2;
                if (runs0.length) kids.push(new D.Paragraph({ children: runs0, alignment: D.AlignmentType.CENTER, keepNext: !!it.keepNext, keepLines: true, spacing: { after: sAfter } }));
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
            // the DFT section from Analyse, with the paragraph settings of Analyse's own Word export (Arial 11 pt ...)
            const AF = 'Arial', unesc = t => String(t).replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
            if (it.kind === 'dftp') { kids.push(new D.Paragraph({ children: [new D.TextRun({ text: unesc(it.html), font: AF, size: 22 })], alignment: D.AlignmentType.JUSTIFIED, spacing: { line: 360, after: 160 }, keepNext: !!it.keepNext, pageBreakBefore: !!it.breakBefore })); continue; }
            if (it.kind === 'dftcap') { kids.push(new D.Paragraph({ children: [new D.TextRun({ text: unesc(it.html), font: AF, size: 18, bold: true })], alignment: D.AlignmentType.JUSTIFIED, spacing: { line: 240, after: 240 } })); continue; }
            if (it.kind === 'dftbl') {
                kids.push(new D.Paragraph({ children: [new D.TextRun({ text: '\u2022\t', font: AF, size: 22 }), new D.TextRun({ text: unesc(it.html), font: AF, size: 22, bold: true })],
                    indent: { left: 360, hanging: 360 }, tabStops: [{ type: D.TabStopType.LEFT, position: 360 }], spacing: { before: 120, after: 120 }, keepNext: true }));
                continue;
            }
            if (it.kind === 'dftfig') {
                const data = await images('dft:fig');
                if (data) kids.push(new D.Paragraph({ children: [new D.ImageRun({ data, transformation: { width: Math.round(it.w * PX_PER_PT), height: Math.round(it.h * PX_PER_PT) } })], alignment: D.AlignmentType.CENTER, keepNext: !!it.keepNext, spacing: it.dftx ? { before: 120, after: 60 } : { before: after, after } }));
                continue;
            }
            if (it.kind === 'table') {
                const rule = { style: D.BorderStyle.SINGLE, size: 4, color: 'BFBFBF' }, none = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
                const total = Math.round(G.bodyW * TWIP_PER_PT), cw = Math.floor(total / it.head.length);
                const cell = (t, head) => new D.TableCell({
                    borders: { top: rule, bottom: rule, left: none, right: none }, width: { size: cw, type: D.WidthType.DXA }, margins: { top: 50, bottom: 50, left: 100, right: 100 },
                    shading: head ? { type: D.ShadingType.CLEAR, fill: 'DAE9F7', color: 'auto' } : undefined,
                    children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ text: t, font: it.dftx ? AF : E.body.font, size: it.dftx ? 20 : Math.round((E.body.size - 1) * 2), bold: !!head })] })]
                });
                kids.push(new D.Table({ width: { size: total, type: D.WidthType.DXA }, columnWidths: it.head.map(() => cw),
                    rows: [new D.TableRow({ tableHeader: true, children: it.head.map(t => cell(t, true)) })].concat(it.rows.map(r => new D.TableRow({ cantSplit: true, children: r.map(c => cell(c)) }))) }));
                kids.push(new D.Paragraph({ children: [], spacing: { after } }));
                continue;
            }
            if (it.kind === 'dftname') {
                kids.push(new D.Paragraph({ children: [new D.TextRun({ text: unesc(it.html), font: it.dftx ? AF : E.body.font, size: it.dftx ? 22 : Math.round(E.body.size * 2), bold: true })],
                    alignment: D.AlignmentType.CENTER, keepNext: true, spacing: it.dftx ? { before: 240, after: 160 } : { before: after * 2, after },
                    shading: { type: D.ShadingType.CLEAR, fill: 'DAE9F7', color: 'auto' }, border: { top: { style: D.BorderStyle.SINGLE, size: 6, color: '7F7F7F', space: 1 } } }));
                continue;
            }
            if (it.kind === 'dftrows' || it.kind === 'dftco') {
                const sz = it.dftx ? 22 : Math.round(E.body.size * 2), line = { line: 259, after: it.dftx ? 160 : Math.round(after * 0.6) }, FT = it.dftx ? AF : E.body.font;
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
                    it.lines.forEach((l, n) => {
                        const runs = l.t !== undefined ? [new D.TextRun({ text: l.t, font: FT, size: sz })]
                            : [new D.TextRun({ children: [l.l, new D.Tab(), l.v], font: FT, size: sz })];
                        tr(n === 0 ? runs.concat(pic) : runs, [{ type: T.LEFT, position: l.w === 'e' ? 2300 : 4896 }], true);
                    });
                    tr([new D.TextRun({ text: it.dots, font: FT, size: sz })], [], true);
                    tr([new D.TextRun({ children: [new D.Tab(), 'Cartesian Coordinates'], font: FT, size: sz })], [{ type: T.LEFT, position: 980 }], true);
                    tr([new D.TextRun({ text: it.dots, font: FT, size: sz })], [], true);
                } else {
                    const cols = [{ type: T.CENTER, position: 374 }, { type: T.RIGHT, position: 2074 }, { type: T.RIGHT, position: 3269 }, { type: T.RIGHT, position: 4421 }];
                    it.coords.forEach((c, n) => tr([new D.TextRun({ children: [new D.Tab(), c[0], new D.Tab(), c[1], new D.Tab(), c[2], new D.Tab(), c[3]], font: FT, size: sz })].concat(n === 0 ? pic : []), cols, it.dftx ? n < 2 : false));
                }
                continue;
            }
            if (it.kind === 'img') {
                const data = await images(it.sid);
                if (!data) continue;
                const so = it.ole ? await objEntry(it.sid, it.ole, it.w, it.h, (G.bodyW - it.w) / 2) : null;
                if (so) runs = [mark(so)];
                else runs = [new D.ImageRun({ data, transformation: { width: Math.round(it.w * PX_PER_PT), height: Math.round(it.h * PX_PER_PT) } })];
                Object.assign(pOpts, { alignment: D.AlignmentType.CENTER, spacing: { after: after * 2 } });
            } else if (it.kind === 'toc' || it.kind === 'toc2') {
                const target = aid(it.target);
                runs = [new D.InternalHyperlink({ anchor: target, children: inline(it.html, base) }), new D.TextRun({ text: '\t' + (style.page.prefix || ''), font: base.font, size: base.size * 2 }),
                    new D.PageReference(target, { hyperlink: true })];
                Object.assign(pOpts, { alignment: D.AlignmentType.LEFT, tabStops: [{ type: D.TabStopType.RIGHT, position: Math.round(G.bodyW * TWIP_PER_PT), leader: 'dot' }] });
                if (it.kind === 'toc2') pOpts.indent = { left: 360 };   // a subheading, under its section
            } else {
                runs = inline(it.html, base);
                if (it.kind === 'bl') { runs.unshift(new D.TextRun({ text: '•\t', font: base.font, size: base.size * 2 })); pOpts.indent = { left: 560, hanging: 280 }; pOpts.tabStops = [{ type: D.TabStopType.LEFT, position: 560 }]; }
                if (it.kind === 'blc') pOpts.indent = { left: 560 };
                if (it.kind === 'ref') { pOpts.indent = { left: 520, hanging: 520 }; pOpts.alignment = D.AlignmentType.LEFT; }
                if (['ttl', 'cap'].includes(it.kind)) pOpts.alignment = it.kind === 'ttl' ? D.AlignmentType.CENTER : D.AlignmentType.LEFT;
                if (it.kind === 'pc') { pOpts.alignment = D.AlignmentType.CENTER; pOpts.keepNext = true; }
                if (['h1', 'h2', 'cn'].includes(it.kind)) { pOpts.alignment = D.AlignmentType.LEFT; pOpts.keepNext = true; pOpts.spacing = { line: lineRule, before: after, after }; }
                if (it.kind === 'h1') pOpts.heading = D.HeadingLevel.HEADING_1;
                if (it.kind === 'h2') pOpts.heading = D.HeadingLevel.HEADING_2;
            }
            if (it.anchor) runs = [new D.Bookmark({ id: aid(it.anchor), children: runs })];
            if (startsAt[ii]) runs = startsAt[ii].map(id => new D.CommentRangeStart(id)).concat(runs);
            if (endsAt[ii]) endsAt[ii].forEach(id => runs.push(new D.CommentRangeEnd(id), new D.TextRun({ children: [new D.CommentReference(id)] })));
            kids.push(new D.Paragraph(Object.assign({ children: runs }, pOpts)));
        }

        const pageW = Math.round(G.W * TWIP_PER_PT), pageH = Math.round(G.H * TWIP_PER_PT), cm = 567;
        const footer = new D.Footer({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ children: [style.page.prefix || '', D.PageNumber.CURRENT], font: E.body.font, size: Math.round(E.body.size * 2), bold: true })] })] });
        // Word's built-in heading styles are blue and large: make them follow the SI style instead
        const hStyle = (id, name, e) => ({ id, name, basedOn: 'Normal', next: 'Normal', run: { font: e.font, size: Math.round(e.size * 2), bold: e.b, italics: e.i, color: hex(e.color) }, paragraph: { spacing: { before: after, after } } });
        const document = new D.Document({
            creator: 'LogiDFT SI Writer', title: (meta && meta.title) || 'Supporting Information',
            features: review ? { updateFields: true, trackRevisions: true } : { updateFields: true },
            comments: { children: notes.map((c, id) => ({ id, author: c.author || 'Reviewer', initials: c.initials || 'R', date: new Date(c.date || revDate),
                children: [new D.Paragraph({ children: [new D.TextRun({ text: c.text })] })] })) },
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
        Object.defineProperty(document, 'siwOle', { value: oles });   // for embedOle, after D.Packer
        Object.defineProperty(document, 'siwRev', { value: revCount });
        return document;
    }

    // ------------------------------------------------------------------ embedded objects (ChemDraw, MestReNova)
    const OLE_MARK = '\u2063';   // invisible separator around the marker text "⁣3⁣"
    const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    const pipe = async (u8, stream) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());
    const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    /** The entries of a zip file, with their compressed data as they are (unchanged entries are copied without recompressing). */
    function zipEntries(u8) {
        const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
        let eocd = -1;
        for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
        if (eocd < 0) throw new Error('The Word file could not be read back.');
        const n = dv.getUint16(eocd + 10, true), dec = new TextDecoder(), out = [];
        let p = dv.getUint32(eocd + 16, true);
        for (let k = 0; k < n; k++) {
            const method = dv.getUint16(p + 10, true), crc = dv.getUint32(p + 16, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
            const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
            const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
            const lnl = dv.getUint16(off + 26, true), lxl = dv.getUint16(off + 28, true), start = off + 30 + lnl + lxl;
            out.push({ name, method, crc, csize, usize, raw: u8.subarray(start, start + csize) });
            p += 46 + nl + xl + cl;
        }
        return out;
    }
    async function zipFile(entries) {
        const enc = new TextEncoder(), parts = [], central = [];
        let off = 0;
        for (const e of entries) {
            const name = enc.encode(e.name), h = new DataView(new ArrayBuffer(30));
            h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, e.method, true);
            h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, e.crc, true); h.setUint32(18, e.raw.length, true); h.setUint32(22, e.usize, true);
            h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
            parts.push(new Uint8Array(h.buffer), name, e.raw);
            const c = new DataView(new ArrayBuffer(46));
            c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, e.method, true);
            c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, e.crc, true); c.setUint32(20, e.raw.length, true); c.setUint32(24, e.usize, true);
            c.setUint16(28, name.length, true); c.setUint32(42, off, true);
            central.push(new Uint8Array(c.buffer), name);
            off += 30 + name.length + e.raw.length;
        }
        const csize = central.reduce((a, x) => a + x.length, 0), end = new DataView(new ArrayBuffer(22));
        end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
        return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    }
    const entryOf = async (name, u8, deflate) => ({ name, method: deflate ? 8 : 0, crc: crc32(u8), usize: u8.length, raw: deflate ? await pipe(u8, new CompressionStream('deflate-raw')) : u8 });
    const textOf = async e => new TextDecoder().decode(e.method === 8 ? await pipe(e.raw, new DecompressionStream('deflate-raw')) : e.raw);

    /**
     * Puts the embedded objects back into the packed Word file: each marker run becomes a w:object (VML picture + OLE object),
     * as Word writes it, so a double-click opens the drawing in ChemDraw (or the spectrum in MestReNova) again.
     */
    async function embedOle(blob, oles) {
        if (!oles || !oles.length) return blob;
        const entries = zipEntries(new Uint8Array(await blob.arrayBuffer()));
        const get = n => entries.find(e => e.name === n);
        const docE = get('word/document.xml'), relE = get('word/_rels/document.xml.rels'), ctE = get('[Content_Types].xml');
        if (!docE || !relE || !ctE) return blob;
        let xml = await textOf(docE), rels = await textOf(relE), ct = await textOf(ctE);
        const SHAPETYPE = '<v:shapetype id="_x0000_t75" coordsize="21600,21600" o:spt="75" o:preferrelative="t" path="m@4@5l@4@11@9@11@9@5xe" filled="f" stroked="f"><v:stroke joinstyle="miter"/><v:formulas>'
            + ['if lineDrawn pixelLineWidth 0', 'sum @0 1 0', 'sum 0 0 @1', 'prod @2 1 2', 'prod @3 21600 pixelWidth', 'prod @3 21600 pixelHeight', 'sum @0 0 1', 'prod @6 1 2', 'prod @7 21600 pixelWidth', 'sum @8 21600 0', 'prod @7 21600 pixelHeight', 'sum @10 21600 0'].map(f => `<v:f eqn="${f}"/>`).join('')
            + '</v:formulas><v:path o:extrusionok="f" gradientshapeok="t" o:connecttype="rect"/><o:lock v:ext="edit" aspectratio="t"/></v:shapetype>';
        const added = [], relAdd = [];
        let first = true, used = 0;
        const re = new RegExp(`<w:r>(?:<w:rPr>(?:(?!</w:rPr>)[\\s\\S])*</w:rPr>|<w:rPr/>)?<w:t(?: [^>]*)?>${OLE_MARK}(\\d+)${OLE_MARK}</w:t></w:r>`, 'g');
        const pt = v => Math.round(v * 100) / 100;
        // one w:object run: inline, or floating at x, y (points from the text column and the paragraph top) over what follows
        const objRun = (o, float) => {
            const n = ++used, sid = float ? `_x0000_s${2048 + n}` : `_x0000_i${1024 + n}`, rP = `rIdSiwPv${n}`, rO = `rIdSiwOle${n}`, ext = /^(emf|wmf|png|jpe?g)$/.test(o.ext) ? o.ext : 'png';
            added.push({ name: `word/embeddings/siwObject${n}.bin`, data: o.data, deflate: true }, { name: `word/media/siwObject${n}.${ext}`, data: o.preview, deflate: ext === 'emf' || ext === 'wmf' });
            relAdd.push(`<Relationship Id="${rP}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/siwObject${n}.${ext}"/>`,
                `<Relationship Id="${rO}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/oleObject" Target="embeddings/siwObject${n}.bin"/>`);
            const style = float ? `position:absolute;left:0;text-align:left;margin-left:${pt(o.x)}pt;margin-top:${pt(o.y)}pt;width:${pt(o.w)}pt;height:${pt(o.h)}pt;z-index:${251658240 + n};mso-position-horizontal-relative:text;mso-position-vertical-relative:text`
                : `width:${pt(o.w)}pt;height:${pt(o.h)}pt`;
            const out = `<w:r><w:object w:dxaOrig="${float ? 0 : Math.round(o.w * 20)}" w:dyaOrig="${float ? 0 : Math.round(o.h * 20)}">${first ? SHAPETYPE : ''}<v:shape id="${sid}" type="#_x0000_t75" style="${style}"${float ? '' : ' o:ole=""'}><v:imagedata r:id="${rP}" o:title=""/></v:shape>`
                + `<o:OLEObject Type="Embed" ProgID="${esc(o.prog)}" ShapeID="${sid}" DrawAspect="Content" ObjectID="_${1900000000 + n}" r:id="${rO}"/></w:object></w:r>`;
            first = false;
            return out;
        };
        // a plain picture under floating objects (written as Word writes a VML picture)
        const picRun = o => {
            const n = ++used, rP = `rIdSiwPv${n}`, ext = /^(png|jpe?g|gif|bmp)$/.test(o.ext) ? o.ext : 'png';
            added.push({ name: `word/media/siwObject${n}.${ext}`, data: o.preview, deflate: false });
            relAdd.push(`<Relationship Id="${rP}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/siwObject${n}.${ext}"/>`);
            const out = `<w:r><w:pict>${first ? SHAPETYPE : ''}<v:shape id="_x0000_i${1024 + n}" type="#_x0000_t75" style="width:${pt(o.w)}pt;height:${pt(o.h)}pt"><v:imagedata r:id="${rP}" o:title=""/></v:shape></w:pict></w:r>`;
            first = false;
            return out;
        };
        xml = xml.replace(re, (m, k) => {
            const o = oles[Number(k)]; if (!o) return '';
            return (o.floats || []).map(f => objRun(f, true)).join('') + (o.noBase ? picRun(o) : objRun(o, false));
        });
        if (!used) return blob;
        rels = rels.replace('</Relationships>', relAdd.join('') + '</Relationships>');
        const types = { bin: 'application/vnd.openxmlformats-officedocument.oleObject', emf: 'image/x-emf', wmf: 'image/x-wmf', png: 'image/png', jpeg: 'image/jpeg', jpg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp' };
        Object.entries(types).forEach(([x, t]) => { if (!new RegExp(`Extension="${x}"`, 'i').test(ct)) ct = ct.replace('</Types>', `<Default Extension="${x}" ContentType="${t}"/></Types>`); });
        const enc = new TextEncoder(), repl = { 'word/document.xml': xml, 'word/_rels/document.xml.rels': rels, '[Content_Types].xml': ct };
        const out = [];
        for (const e of entries) out.push(repl[e.name] !== undefined ? await entryOf(e.name, enc.encode(repl[e.name]), true) : e);
        for (const a of added) out.push(await entryOf(a.name, a.data, a.deflate));
        return zipFile(out);
    }

    SIW.exporter = { buildDocx, embedOle };
})(typeof window !== 'undefined' ? window : globalThis);
