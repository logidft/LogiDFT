/*
 * LogiDFT SI Writer - Windows metafile pictures (EMF / WMF) drawn on a canvas.
 * ChemDraw schemes and MestReNova spectra pasted into Word are stored as EMF (Windows) or WMF previews,
 * which browsers cannot show. This draws the GDI records (lines, polygons, Bézier curves, paths, text,
 * bitmaps) onto a canvas and returns a PNG, so the picture can be shown, printed and exported again.
 * EMF+ records (inside GDI comments) are skipped: Word and ChemDraw also write the plain GDI records.
 * Clipping is ignored. Everything runs in the browser.
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT = root.LogiDFT || {};
    const SIW = NS.SIW = NS.SIW || {};

    const MM_PER_PT = 25.4 / 72;
    const FIXED = { 2: 0.1, 3: 0.01, 4: 0.254, 5: 0.0254, 6: 25.4 / 1440 };   // MM_LOMETRIC … MM_TWIPS, mm per logical unit
    const colorOf = v => `rgb(${v & 255},${(v >>> 8) & 255},${(v >>> 16) & 255})`;
    const STOCK = {
        0: { k: 'brush', style: 0, color: 'rgb(255,255,255)' }, 1: { k: 'brush', style: 0, color: 'rgb(192,192,192)' }, 2: { k: 'brush', style: 0, color: 'rgb(128,128,128)' },
        3: { k: 'brush', style: 0, color: 'rgb(64,64,64)' }, 4: { k: 'brush', style: 0, color: 'rgb(0,0,0)' }, 5: { k: 'brush', style: 1 },
        6: { k: 'pen', style: 0, width: 0, color: 'rgb(255,255,255)' }, 7: { k: 'pen', style: 0, width: 0, color: 'rgb(0,0,0)' }, 8: { k: 'pen', style: 5 },
        10: { k: 'font', h: 12, face: 'Courier New' }, 11: { k: 'font', h: 12, face: 'Courier New' }, 12: { k: 'font', h: 12, face: 'Arial' },
        13: { k: 'font', h: 16, face: 'Arial', weight: 700 }, 14: { k: 'font', h: 16, face: 'Arial' }, 16: { k: 'font', h: 16, face: 'Courier New' }, 17: { k: 'font', h: 11, face: 'Arial' },
        18: { k: 'brush', style: 0, color: 'rgb(255,255,255)' }, 19: { k: 'pen', style: 0, width: 0, color: 'rgb(0,0,0)' }
    };
    const fam = f => /times|roman|serif|georgia|garamond|cambria/i.test(f || '') ? `"${f}", "Times New Roman", serif` : /courier|mono|consol/i.test(f || '') ? `"${f}", "Courier New", monospace` : /symbol/i.test(f || '') ? '"Symbol", serif' : `"${f || 'Arial'}", Arial, Helvetica, sans-serif`;
    // Symbol-font text (Greek letters in older ChemDraw drawings)
    const SYM = { a: 'α', b: 'β', g: 'γ', d: 'δ', e: 'ε', z: 'ζ', h: 'η', q: 'θ', i: 'ι', k: 'κ', l: 'λ', m: 'µ', n: 'ν', x: 'ξ', p: 'π', r: 'ρ', s: 'σ', t: 'τ', u: 'υ', f: 'φ', c: 'χ', y: 'ψ', w: 'ω', D: 'Δ', F: 'Φ', G: 'Γ', L: 'Λ', P: 'Π', S: 'Σ', W: 'Ω', '\xb0': '°', '\xb1': '±', '\xb4': '×', '\xae': '→', '\xac': '←', '\xab': '↔' };

    /** Device state shared by the EMF and WMF players. */
    function Painter(ctx) {
        const st = {
            mapMode: 1, winOrg: [0, 0], winExt: [1, 1], vpOrg: [0, 0], vpExt: [1, 1], xf: [1, 0, 0, 1, 0, 0],
            pen: STOCK[7], brush: STOCK[0], font: STOCK[14], textColor: 'rgb(0,0,0)', bkColor: 'rgb(255,255,255)', bkMode: 2, textAlign: 0, polyFill: 1, cur: [0, 0]
        };
        const stack = [];
        let path = null, drawn = 0;
        const tp = (x, y) => {
            const w = st.xf, lx = x * w[0] + y * w[2] + w[4], ly = x * w[1] + y * w[3] + w[5];
            if (st.mapMode === 1) return [lx - st.winOrg[0] + st.vpOrg[0], ly - st.winOrg[1] + st.vpOrg[1]];
            if (st.mapMode >= 2 && st.mapMode <= 6) { const k = FIXED[st.mapMode] * P.pxPerMm; return [(lx - st.winOrg[0]) * k + st.vpOrg[0], -(ly - st.winOrg[1]) * k + st.vpOrg[1]]; }
            return [(lx - st.winOrg[0]) * st.vpExt[0] / (st.winExt[0] || 1) + st.vpOrg[0], (ly - st.winOrg[1]) * st.vpExt[1] / (st.winExt[1] || 1) + st.vpOrg[1]];
        };
        const scale = () => {
            const w = st.xf, sx = Math.hypot(w[0], w[1]), sy = Math.hypot(w[2], w[3]);
            if (st.mapMode >= 2 && st.mapMode <= 6) { const k = FIXED[st.mapMode] * P.pxPerMm; return { x: sx * k, y: sy * k, avg: (sx + sy) / 2 * k }; }
            const mx = st.mapMode === 1 ? 1 : Math.abs(st.vpExt[0] / (st.winExt[0] || 1)), my = st.mapMode === 1 ? 1 : Math.abs(st.vpExt[1] / (st.winExt[1] || 1));
            return { x: sx * mx, y: sy * my, avg: (sx * mx + sy * my) / 2 };
        };
        const applyPen = () => {
            const p = st.pen; if (!p || p.style === 5) return false;
            const s = scale().avg, w = p.width ? p.width * s : 0;
            ctx.lineWidth = Math.max(w, 1 / P.devScale);   // a zero width is one device pixel
            ctx.strokeStyle = p.color;
            const st2 = p.style & 15;
            ctx.setLineDash(st2 === 1 ? [6 * ctx.lineWidth, 2 * ctx.lineWidth] : st2 === 2 ? [ctx.lineWidth, 2 * ctx.lineWidth] : st2 === 3 ? [5 * ctx.lineWidth, 2 * ctx.lineWidth, ctx.lineWidth, 2 * ctx.lineWidth] : []);
            const cap = (p.style >>> 8) & 15, join = (p.style >>> 12) & 15;
            ctx.lineCap = cap === 1 ? 'square' : cap === 2 ? 'butt' : 'round';
            ctx.lineJoin = join === 1 ? 'bevel' : join === 2 ? 'miter' : 'round';
            return true;
        };
        const applyBrush = () => { const b = st.brush; if (!b || b.style === 1) return false; ctx.fillStyle = b.color || 'rgb(0,0,0)'; return true; };
        const begin = () => { if (!path) ctx.beginPath(); };
        const P = {
            st, devScale: 1, pxPerMm: 96 / 25.4,
            set drawnCount(v) { drawn = v; }, get drawn() { return drawn; },
            tp, scale,
            save() { stack.push(JSON.parse(JSON.stringify(st, (k, v) => v))); ctx.save(); },
            restore(n) { let k = n < 0 ? -n : 1; while (k-- > 0 && stack.length) { Object.assign(st, stack.pop()); ctx.restore(); } },
            moveTo(x, y) { st.cur = [x, y]; if (path) { const d = tp(x, y); ctx.moveTo(d[0], d[1]); } },
            lineTo(x, y) {
                const a = tp(st.cur[0], st.cur[1]), b = tp(x, y);
                if (path) ctx.lineTo(b[0], b[1]);
                else if (applyPen()) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); drawn++; }
                st.cur = [x, y];
            },
            /** pts: flat [x,y,...]; kind: 'line' | 'gon' | 'bez' | 'lineto' | 'bezto' */
            poly(pts, kind) {
                if (pts.length < 2) return;
                const own = !path;
                if (own) ctx.beginPath();
                let i = 0;
                if (kind === 'lineto' || kind === 'bezto') { const c = tp(st.cur[0], st.cur[1]); if (own) ctx.moveTo(c[0], c[1]); }
                else { const d = tp(pts[0], pts[1]); ctx.moveTo(d[0], d[1]); i = 2; }
                if (kind === 'bez' || kind === 'bezto') {
                    for (; i + 5 < pts.length; i += 6) { const a = tp(pts[i], pts[i + 1]), b = tp(pts[i + 2], pts[i + 3]), c = tp(pts[i + 4], pts[i + 5]); ctx.bezierCurveTo(a[0], a[1], b[0], b[1], c[0], c[1]); }
                } else for (; i + 1 < pts.length; i += 2) { const d = tp(pts[i], pts[i + 1]); ctx.lineTo(d[0], d[1]); }
                st.cur = [pts[pts.length - 2], pts[pts.length - 1]];
                if (!own) { if (kind === 'gon') ctx.closePath(); return; }
                if (kind === 'gon') { ctx.closePath(); if (applyBrush()) ctx.fill(st.polyFill === 1 ? 'evenodd' : 'nonzero'); }
                if (applyPen()) ctx.stroke();
                drawn++;
            },
            polyPoly(groups, closed) {
                ctx.beginPath();
                groups.forEach(g => { if (g.length < 2) return; const d = tp(g[0], g[1]); ctx.moveTo(d[0], d[1]); for (let i = 2; i + 1 < g.length; i += 2) { const e = tp(g[i], g[i + 1]); ctx.lineTo(e[0], e[1]); } if (closed) ctx.closePath(); });
                if (closed && applyBrush()) ctx.fill(st.polyFill === 1 ? 'evenodd' : 'nonzero');
                if (applyPen()) ctx.stroke();
                drawn++;
            },
            rect(l, t, r, b, rx, ry) {
                const a = tp(l, t), c = tp(r, b);
                ctx.beginPath();
                if (rx || ry) { const s = scale(); if (ctx.roundRect) ctx.roundRect(Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.abs(c[0] - a[0]), Math.abs(c[1] - a[1]), Math.min(rx * s.x, ry * s.y) / 2); else ctx.rect(a[0], a[1], c[0] - a[0], c[1] - a[1]); }
                else ctx.rect(a[0], a[1], c[0] - a[0], c[1] - a[1]);
                if (applyBrush()) ctx.fill(); if (applyPen()) ctx.stroke(); drawn++;
            },
            ellipse(l, t, r, b) {
                const a = tp(l, t), c = tp(r, b);
                ctx.beginPath(); ctx.ellipse((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, Math.abs(c[0] - a[0]) / 2, Math.abs(c[1] - a[1]) / 2, 0, 0, Math.PI * 2);
                if (applyBrush()) ctx.fill(); if (applyPen()) ctx.stroke(); drawn++;
            },
            /** Arc / chord / pie from the bounding box and the start / end radial points (counter-clockwise, as GDI). */
            arc(l, t, r, b, xs, ys, xe, ye, kind) {
                const a = tp(l, t), c = tp(r, b), s1 = tp(xs, ys), e1 = tp(xe, ye);
                const cx = (a[0] + c[0]) / 2, cy = (a[1] + c[1]) / 2, rx = Math.abs(c[0] - a[0]) / 2, ry = Math.abs(c[1] - a[1]) / 2;
                const ang = p => Math.atan2((p[1] - cy) / (ry || 1), (p[0] - cx) / (rx || 1));
                if (!path) ctx.beginPath();
                if (kind === 'pie') ctx.moveTo(cx, cy);
                ctx.ellipse(cx, cy, rx, ry, 0, ang(s1), ang(e1), true);
                if (path) return;
                if (kind === 'pie' || kind === 'chord') { ctx.closePath(); if (applyBrush()) ctx.fill(); }
                if (applyPen()) ctx.stroke(); drawn++;
            },
            beginPath() { path = true; ctx.beginPath(); },
            endPath() { /* keeps the path until it is filled or stroked */ },
            closeFigure() { if (path) ctx.closePath(); },
            fillPath(stroke, fill) {
                if (fill && applyBrush()) ctx.fill(st.polyFill === 1 ? 'evenodd' : 'nonzero');
                if (stroke && applyPen()) ctx.stroke();
                path = null; drawn++;
            },
            abortPath() { path = null; },
            text(x, y, str, dx, opts) {
                if (!str) return;
                const f = st.font || STOCK[14], s = scale();
                let h = Math.abs(f.h || 12); if (f.h > 0) h *= 0.8;   // a positive height is the cell height: about 0.8 of it is the character
                const px = h * s.y;
                if (px <= 0) return;
                if (/symbol/i.test(f.face || '')) str = str.replace(/[\s\S]/g, ch => SYM[ch] || ch);
                const ta = opts && opts.align !== undefined ? opts.align : st.textAlign;
                const useCp = ta & 1;
                const [ox, oy] = useCp ? st.cur : [x, y];
                ctx.save();
                const d = tp(ox, oy);
                ctx.translate(d[0], d[1]);
                const esc = (f.esc || 0) / 10 * Math.PI / 180;
                if (esc) ctx.rotate(-esc);
                ctx.font = `${f.italic ? 'italic ' : ''}${(f.weight || 400) >= 600 ? 'bold ' : ''}${px.toFixed(2)}px ${fam(f.face)}`;
                ctx.fillStyle = st.textColor;
                ctx.textBaseline = (ta & 24) === 24 ? 'alphabetic' : (ta & 8) ? 'bottom' : 'top';
                const vAlign = (ta & 6);
                // character advances (dx) are in logical units; draw letter by letter when they are given
                const adv = dx && dx.length >= str.length ? dx.map(v => v * s.x) : null;
                const total = adv ? adv.slice(0, str.length).reduce((a, b) => a + b, 0) : ctx.measureText(str).width;
                let x0 = vAlign === 6 ? -total / 2 : vAlign === 2 ? -total : 0;
                if (st.bkMode === 2 && opts && opts.opaque) { ctx.fillStyle = st.bkColor; ctx.fillRect(x0, ctx.textBaseline === 'top' ? 0 : -px, total, px); ctx.fillStyle = st.textColor; }
                if (adv) { for (let i = 0; i < str.length; i++) { ctx.fillText(str[i], x0, 0); x0 += adv[i]; } }
                else ctx.fillText(str, x0, 0);
                ctx.restore();
                if (useCp) st.cur = [st.cur[0] + total / (s.x || 1), st.cur[1]];
                drawn++;
            },
            image(bmp, dl, dt, dw, dh) {
                if (!bmp) return;
                const a = tp(dl, dt), c = tp(dl + dw, dt + dh);
                ctx.save(); ctx.imageSmoothingEnabled = true;
                ctx.drawImage(bmp, Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.abs(c[0] - a[0]), Math.abs(c[1] - a[1]));
                ctx.restore(); drawn++;
            }
        };
        return P;
    }

    // ------------------------------------------------------------------ device-independent bitmaps (DIB)
    async function dib(u8, off, bitsOff, bitsLen, srcW, srcH) {
        const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
        const hs = dv.getUint32(off, true);
        let w, h, bpp, comp, used = 0, topDown = false;
        if (hs === 12) { w = dv.getUint16(off + 4, true); h = dv.getInt16(off + 6, true); bpp = dv.getUint16(off + 10, true); comp = 0; }
        else { w = dv.getInt32(off + 4, true); h = dv.getInt32(off + 8, true); bpp = dv.getUint16(off + 14, true); comp = dv.getUint32(off + 16, true); used = dv.getUint32(off + 32, true); }
        if (h < 0) { h = -h; topDown = true; }
        if (comp === 4 || comp === 5) {   // JPEG / PNG inside the DIB
            const blob = new Blob([u8.slice(bitsOff, bitsOff + bitsLen)], { type: comp === 4 ? 'image/jpeg' : 'image/png' });
            return root.createImageBitmap(blob);
        }
        if (!w || !h || w * h > 40e6) return null;
        const palN = bpp <= 8 ? (used || (1 << bpp)) : 0, palOff = off + hs + (comp === 3 && hs === 40 ? 12 : 0);
        const pal = [];
        for (let i = 0; i < palN; i++) { const q = palOff + i * (hs === 12 ? 3 : 4); pal.push([u8[q + 2], u8[q + 1], u8[q]]); }
        let masks = null;
        if (comp === 3 || comp === 6) { const mo = hs === 40 ? off + 40 : off + 40; masks = [dv.getUint32(mo, true), dv.getUint32(mo + 4, true), dv.getUint32(mo + 8, true)]; }
        const stride = Math.floor((w * bpp + 31) / 32) * 4;
        const cv = new root.OffscreenCanvas(w, h), cx = cv.getContext('2d'), img = cx.createImageData(w, h), o = img.data;
        const shift = m => { let s = 0; while (m && !(m & 1)) { m >>>= 1; s++; } return s; };
        const bits = m => { let n = 0; while (m) { n += m & 1; m >>>= 1; } return n; };
        for (let y = 0; y < h; y++) {
            const row = bitsOff + (topDown ? y : h - 1 - y) * stride;
            if (row + stride > u8.length + stride) break;
            for (let x = 0; x < w; x++) {
                const q = (y * w + x) * 4;
                let r = 0, g = 0, b = 0, a = 255;
                if (bpp === 24) { const p = row + x * 3; b = u8[p]; g = u8[p + 1]; r = u8[p + 2]; }
                else if (bpp === 32) {
                    const p = row + x * 4;
                    if (masks) { const v = dv.getUint32(p, true); const c = masks.map(m => { const sh = shift(m), n = bits(m); return n ? ((v & m) >>> sh) * 255 / ((1 << n) - 1) : 0; }); [r, g, b] = c; }
                    else { b = u8[p]; g = u8[p + 1]; r = u8[p + 2]; }
                } else if (bpp === 16) {
                    const v = dv.getUint16(row + x * 2, true), m = masks || [0x7c00, 0x3e0, 0x1f];
                    const c = m.map(mm => { const sh = shift(mm), n = bits(mm); return n ? ((v & mm) >>> sh) * 255 / ((1 << n) - 1) : 0; }); [r, g, b] = c;
                } else {
                    const per = 8 / bpp, byte = u8[row + Math.floor(x / per)], idx = (byte >> (8 - bpp - (x % per) * bpp)) & ((1 << bpp) - 1);
                    [r, g, b] = pal[idx] || [0, 0, 0];
                }
                o[q] = r; o[q + 1] = g; o[q + 2] = b; o[q + 3] = a;
            }
        }
        cx.putImageData(img, 0, 0);
        return srcW && srcH && (srcW !== w || srcH !== h) ? cv : cv;
    }

    // ------------------------------------------------------------------ EMF
    function emfInfo(u8) {
        const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
        if (u8.length < 88 || dv.getUint32(0, true) !== 1 || dv.getUint32(40, true) !== 0x464D4520) return null;
        const b = [8, 12, 16, 20].map(o => dv.getInt32(o, true)), f = [24, 28, 32, 36].map(o => dv.getInt32(o, true));
        const dev = [dv.getInt32(72, true), dv.getInt32(76, true)], mm = [dv.getInt32(80, true), dv.getInt32(84, true)];
        return { bounds: b, frame: f, dev, mm };
    }
    async function playEmf(u8, ctx, P, prepass) {
        const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
        const objs = {};
        const i32 = o => dv.getInt32(o, true), u32 = o => dv.getUint32(o, true), i16 = o => dv.getInt16(o, true), u16 = o => dv.getUint16(o, true);
        const pts32 = (o, n) => { const a = []; for (let i = 0; i < n; i++) a.push(i32(o + i * 8), i32(o + i * 8 + 4)); return a; };
        const pts16 = (o, n) => { const a = []; for (let i = 0; i < n; i++) a.push(i16(o + i * 4), i16(o + i * 4 + 2)); return a; };
        const st = P.st;
        let p = 0, guard = 0;
        while (p + 8 <= u8.length && guard++ < 2e6) {
            const type = u32(p), size = u32(p + 4);
            if (size < 8 || p + size > u8.length) break;
            const q = p + 8;
            switch (type) {
                case 14: p = u8.length; continue;   // EOF
                case 9: st.winExt = [i32(q), i32(q + 4)]; break;
                case 10: st.winOrg = [i32(q), i32(q + 4)]; break;
                case 11: st.vpExt = [i32(q), i32(q + 4)]; break;
                case 12: st.vpOrg = [i32(q), i32(q + 4)]; break;
                case 17: st.mapMode = u32(q); break;
                case 18: st.bkMode = u32(q); break;
                case 19: st.polyFill = u32(q); break;
                case 22: st.textAlign = u32(q); break;
                case 24: st.textColor = colorOf(u32(q)); break;
                case 25: st.bkColor = colorOf(u32(q)); break;
                case 27: P.moveTo(i32(q), i32(q + 4)); break;
                case 33: P.save(); break;
                case 34: P.restore(i32(q)); break;
                case 35: st.xf = [0, 4, 8, 12, 16, 20].map(o => dv.getFloat32(q + o, true)); break;
                case 36: {
                    const m = [0, 4, 8, 12, 16, 20].map(o => dv.getFloat32(q + o, true)), mode = u32(q + 24), w = st.xf;
                    const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
                    st.xf = mode === 1 ? [1, 0, 0, 1, 0, 0] : mode === 2 ? mul(m, w) : mode === 3 ? mul(w, m) : mode === 4 ? m : w;
                    break;
                }
                case 37: { const h = u32(q); const o = h & 0x80000000 ? STOCK[h & 0x7fffffff] : objs[h]; if (o) { if (o.k === 'pen') st.pen = o; else if (o.k === 'brush') st.brush = o; else if (o.k === 'font') st.font = o; } break; }
                case 38: objs[u32(q)] = { k: 'pen', style: u32(q + 4), width: i32(q + 8), color: colorOf(u32(q + 16)) }; break;
                case 95: objs[u32(q)] = { k: 'pen', style: u32(q + 20), width: u32(q + 24), color: colorOf(u32(q + 32)) }; break;   // EXTCREATEPEN
                case 39: { const s = u32(q + 4); objs[u32(q)] = { k: 'brush', style: s === 1 ? 1 : 0, color: colorOf(u32(q + 8)) }; break; }
                case 93: case 94: objs[u32(q)] = { k: 'brush', style: 0, color: 'rgb(128,128,128)' }; break;   // pattern brushes: grey
                case 40: delete objs[u32(q)]; break;
                case 82: {   // EXTCREATEFONTINDIRECTW
                    const o = q + 4; let face = '';
                    for (let i = 0; i < 32; i++) { const c = u16(o + 28 + i * 2); if (!c) break; face += String.fromCharCode(c); }
                    objs[u32(q)] = { k: 'font', h: i32(o), esc: i32(o + 8), weight: i32(o + 16), italic: u8[o + 20], face };
                    break;
                }
                case 42: P.ellipse(i32(q), i32(q + 4), i32(q + 8), i32(q + 12)); break;
                case 43: P.rect(i32(q), i32(q + 4), i32(q + 8), i32(q + 12)); break;
                case 44: P.rect(i32(q), i32(q + 4), i32(q + 8), i32(q + 12), i32(q + 16), i32(q + 20)); break;
                case 45: case 46: case 47: case 55:
                    P.arc(i32(q), i32(q + 4), i32(q + 8), i32(q + 12), i32(q + 16), i32(q + 20), i32(q + 24), i32(q + 28), type === 46 ? 'chord' : type === 47 ? 'pie' : 'arc'); break;
                case 54: P.lineTo(i32(q), i32(q + 4)); break;
                case 2: case 3: case 4: case 5: case 6: {
                    const n = u32(q + 16), pts = pts32(q + 20, n);
                    P.poly(pts, { 2: 'bez', 3: 'gon', 4: 'line', 5: 'bezto', 6: 'lineto' }[type]); break;
                }
                case 85: case 86: case 87: case 88: case 89: {
                    const n = u32(q + 16), pts = pts16(q + 20, n);
                    P.poly(pts, { 85: 'bez', 86: 'gon', 87: 'line', 88: 'bezto', 89: 'lineto' }[type]); break;
                }
                case 7: case 8: case 90: case 91: {
                    const nPolys = u32(q + 16), nPts = u32(q + 20), sizes = [], wide = type === 7 || type === 8;
                    for (let i = 0; i < nPolys; i++) sizes.push(u32(q + 24 + i * 4));
                    let o = q + 24 + nPolys * 4; const groups = [];
                    sizes.forEach(n => { groups.push(wide ? pts32(o, n) : pts16(o, n)); o += n * (wide ? 8 : 4); });
                    P.polyPoly(groups, type === 8 || type === 91); break;
                }
                case 59: P.beginPath(); break;
                case 60: P.endPath(); break;
                case 61: P.closeFigure(); break;
                case 62: P.fillPath(false, true); break;
                case 63: P.fillPath(true, true); break;
                case 64: P.fillPath(true, false); break;
                case 65: P.abortPath(); break;
                case 67: P.abortPath(); break;   // SELECTCLIPPATH: clipping is not drawn
                case 83: case 84: {   // EXTTEXTOUTA / W
                    const t = q + 28, x = i32(t), y = i32(t + 4), n = u32(t + 8), offS = u32(t + 12), fo = u32(t + 16), offDx = u32(t + (fo & 0x100 ? 20 : 36)), pdy = fo & 0x2000;
                    let s = '';
                    for (let i = 0; i < n; i++) s += type === 84 ? String.fromCharCode(u16(p + offS + i * 2)) : String.fromCharCode(u8[p + offS + i]);
                    const dx = []; if (offDx && offDx < size) for (let i = 0; i < n; i++) dx.push(i32(p + offDx + i * 4 * (pdy ? 2 : 1)));
                    P.text(x, y, s, dx.length ? dx : null, { opaque: !!(fo & 2) }); break;
                }
                case 81: {   // STRETCHDIBITS
                    const xD = i32(q + 16), yD = i32(q + 20), offBmi = u32(q + 40), offBits = u32(q + 48), cbBits = u32(q + 52), cxD = i32(q + 64), cyD = i32(q + 68);
                    const cxS = i32(q + 32), cyS = i32(q + 36);
                    if (offBmi && offBits && !prepass) { try { const bm = await dib(u8, p + offBmi, p + offBits, cbBits, cxS, cyS); P.image(bm, xD, yD, cxD, cyD); } catch (e) { /* unreadable bitmap */ } }
                    break;
                }
                case 76: case 77: {   // BITBLT / STRETCHBLT with a bitmap
                    const xD = i32(q + 16), yD = i32(q + 20), cxD = i32(q + 24), cyD = i32(q + 28);
                    const base = q + 32 + 4 + 8 + 24 + 4;   // dwRop, xSrc/ySrc, xform, crBk
                    const usage = u32(base), offBmi = u32(base + 4), offBits = u32(base + 12), cbBits = u32(base + 16);
                    if (offBmi && offBits && !prepass) { try { const bm = await dib(u8, p + offBmi, p + offBits, cbBits); P.image(bm, xD, yD, cxD, cyD); } catch (e) { /* ignore */ } }
                    else if (!offBmi && !prepass) {   // no bitmap: only the raster operations that paint something
                        const rop = u32(q + 32), fill = rop === 0x00F00021 ? st.brush : rop === 0x00000042 ? { k: 'brush', style: 0, color: 'rgb(0,0,0)' } : rop === 0x00FF0062 ? { k: 'brush', style: 0, color: 'rgb(255,255,255)' } : null;
                        if (fill && fill.style !== 1) { const sv = st.pen, sb = st.brush; st.pen = STOCK[8]; st.brush = fill; P.rect(xD, yD, xD + cxD, yD + cyD); st.pen = sv; st.brush = sb; }
                    }
                    void usage; break;
                }
                default: break;   // comments (EMF+), clipping, palettes, ICM …
            }
            p += size;
        }
    }

    // ------------------------------------------------------------------ WMF
    function wmfInfo(u8) {
        const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
        let off = 0, box = null, inch = 1440;
        if (u8.length > 22 && dv.getUint32(0, true) === 0x9AC6CDD7) {
            box = [dv.getInt16(6, true), dv.getInt16(8, true), dv.getInt16(10, true), dv.getInt16(12, true)];
            inch = dv.getUint16(14, true) || 1440; off = 22;
        }
        const t = dv.getUint16(off, true);
        if (t !== 1 && t !== 2) return null;
        return { off: off + dv.getUint16(off + 2, true) * 2, box, inch };
    }
    async function playWmf(u8, ctx, P, start, prepass, box) {
        const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
        const objs = []; const st = P.st;
        const s16 = o => dv.getInt16(o, true), u16 = o => dv.getUint16(o, true), u32 = o => dv.getUint32(o, true);
        const add = o => { let i = 0; while (objs[i]) i++; objs[i] = o; };
        const color = o => `rgb(${u8[o]},${u8[o + 1]},${u8[o + 2]})`;
        let p = start, guard = 0, ext = null, org = null;
        st.mapMode = 1;
        const fit = () => {   // the window is drawn onto the placeable box
            if (!box || prepass) return;
            st.mapMode = 8; st.vpOrg = [box[0], box[1]]; st.vpExt = [box[2] - box[0], box[3] - box[1]];
            if (!ext) st.winExt = st.vpExt.slice();
        };
        while (p + 6 <= u8.length && guard++ < 2e6) {
            const size = u32(p) * 2, fn = u16(p + 4), q = p + 6;
            if (size < 6 || fn === 0) break;
            switch (fn) {
                case 0x020B: st.winOrg = [s16(q + 2), s16(q)]; org = st.winOrg; fit(); break;
                case 0x020C: st.winExt = [s16(q + 2), s16(q)]; ext = st.winExt; fit(); break;
                case 0x0103: break;   // map mode: drawn through the window
                case 0x0102: st.bkMode = u16(q); break;
                case 0x0106: st.polyFill = u16(q); break;
                case 0x012E: st.textAlign = u16(q); break;
                case 0x0209: st.textColor = color(q); break;
                case 0x0201: st.bkColor = color(q); break;
                case 0x001E: P.save(); break;
                case 0x0127: P.restore(s16(q)); break;
                case 0x02FA: add({ k: 'pen', style: u16(q), width: s16(q + 2), color: color(q + 6) }); break;
                case 0x02FC: add({ k: 'brush', style: u16(q) === 1 ? 1 : 0, color: color(q + 2) }); break;
                case 0x0142: add({ k: 'brush', style: 0, color: 'rgb(128,128,128)' }); break;
                case 0x00F7: add({ k: 'palette' }); break;
                case 0x06FF: add({ k: 'region' }); break;
                case 0x02FB: {
                    let face = ''; for (let i = 0; i < 32; i++) { const c = u8[q + 18 + i]; if (!c) break; face += String.fromCharCode(c); }
                    add({ k: 'font', h: s16(q), esc: s16(q + 4), weight: s16(q + 8), italic: u8[q + 10], face }); break;
                }
                case 0x012D: { const o = objs[u16(q)]; if (o) { if (o.k === 'pen') st.pen = o; else if (o.k === 'brush') st.brush = o; else if (o.k === 'font') st.font = o; } break; }
                case 0x01F0: objs[u16(q)] = null; break;
                case 0x0214: P.moveTo(s16(q + 2), s16(q)); break;
                case 0x0213: P.lineTo(s16(q + 2), s16(q)); break;
                case 0x0324: case 0x0325: { const n = s16(q), pts = []; for (let i = 0; i < n; i++) pts.push(s16(q + 2 + i * 4), s16(q + 4 + i * 4)); P.poly(pts, fn === 0x0324 ? 'gon' : 'line'); break; }
                case 0x0538: {
                    const np = u16(q), sizes = []; for (let i = 0; i < np; i++) sizes.push(u16(q + 2 + i * 2));
                    let o = q + 2 + np * 2; const groups = sizes.map(n => { const g = []; for (let i = 0; i < n; i++) g.push(s16(o + i * 4), s16(o + i * 4 + 2)); o += n * 4; return g; });
                    P.polyPoly(groups, true); break;
                }
                case 0x041B: P.rect(s16(q + 6), s16(q + 4), s16(q + 2), s16(q)); break;
                case 0x061C: P.rect(s16(q + 10), s16(q + 8), s16(q + 6), s16(q + 4), s16(q + 2), s16(q)); break;
                case 0x0418: P.ellipse(s16(q + 6), s16(q + 4), s16(q + 2), s16(q)); break;
                case 0x0817: case 0x081A: case 0x0830:
                    P.arc(s16(q + 14), s16(q + 12), s16(q + 10), s16(q + 8), s16(q + 6), s16(q + 4), s16(q + 2), s16(q), fn === 0x081A ? 'pie' : fn === 0x0830 ? 'chord' : 'arc'); break;
                case 0x0521: { const n = s16(q); let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[q + 2 + i]); const o = q + 2 + n + (n & 1); P.text(s16(o + 2), s16(o), s); break; }
                case 0x0A32: {
                    const y = s16(q), x = s16(q + 2), n = s16(q + 4), opt = u16(q + 6); let o = q + 8 + (opt & 6 ? 8 : 0);
                    let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[o + i]);
                    o += n + (n & 1); const dx = []; if (o + n * 2 <= p + size) for (let i = 0; i < n; i++) dx.push(s16(o + i * 2));
                    P.text(x, y, s, dx.length === n ? dx : null); break;
                }
                case 0x0F43: {   // STRETCHDIB
                    const dh = s16(q + 12), dw = s16(q + 14), y = s16(q + 16), x = s16(q + 18), bi = q + 20;
                    if (!prepass) { const hs = u32(bi), bpp = u16(bi + 14), used = u32(bi + 32), pal = bpp <= 8 ? (used || (1 << bpp)) * 4 : 0;
                        try { const bm = await dib(u8, bi, bi + hs + pal, size - (bi - p) - hs - pal); P.image(bm, x, y, dw, dh); } catch (e) { /* ignore */ } }
                    break;
                }
                case 0x0B41: {   // DIBSTRETCHBLT
                    const dh = s16(q + 12), dw = s16(q + 14), y = s16(q + 16), x = s16(q + 18), bi = q + 20;
                    if (!prepass && size > 26 + 40) { const hs = u32(bi), bpp = u16(bi + 14), used = u32(bi + 32), pal = bpp <= 8 ? (used || (1 << bpp)) * 4 : 0;
                        try { const bm = await dib(u8, bi, bi + hs + pal, size - (bi - p) - hs - pal); P.image(bm, x, y, dw, dh); } catch (e) { /* ignore */ } }
                    break;
                }
                default: break;
            }
            p += size;
        }
        return { ext, org };
    }

    /**
     * Draws an EMF or WMF file and returns { blob (PNG), w, h (points, the picture's own size), drawn (number of
     * shapes drawn: 0 means nothing readable, e.g. an EMF+-only file) }. Returns null when the bytes are not a metafile.
     * opts.maxPx: longest side of the PNG (default 2400, sharp at 300 dpi for a 20 cm wide picture).
     */
    async function render(bytes, opts) {
        const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
        const maxPx = (opts && opts.maxPx) || 2400;
        const emf = emfInfo(u8);
        let wPt, hPt, devBox, wmf = null;
        if (emf) {
            const f = emf.frame, mmW = (f[2] - f[0]) / 100, mmH = (f[3] - f[1]) / 100;
            const pxPerMmX = emf.dev[0] / (emf.mm[0] || 1), pxPerMmY = emf.dev[1] / (emf.mm[1] || 1);
            devBox = [f[0] / 100 * pxPerMmX, f[1] / 100 * pxPerMmY, f[2] / 100 * pxPerMmX, f[3] / 100 * pxPerMmY];
            if (!(devBox[2] > devBox[0]) || !(devBox[3] > devBox[1])) devBox = emf.bounds.slice();
            wPt = mmW > 0 ? mmW / MM_PER_PT : (devBox[2] - devBox[0]) * 0.75; hPt = mmH > 0 ? mmH / MM_PER_PT : (devBox[3] - devBox[1]) * 0.75;
        } else {
            const w = wmfInfo(u8); if (!w) return null;
            let box = w.box;
            if (!box) {   // no placeable header: the window set by the file is the picture
                const probe = Painter(new root.OffscreenCanvas(1, 1).getContext('2d'));
                const r = await playWmf(u8, null, probe, w.off, true);
                box = r.ext ? [r.org ? r.org[0] : 0, r.org ? r.org[1] : 0, (r.org ? r.org[0] : 0) + r.ext[0], (r.org ? r.org[1] : 0) + r.ext[1]] : [0, 0, 1000, 1000];
            }
            devBox = [Math.min(box[0], box[2]), Math.min(box[1], box[3]), Math.max(box[0], box[2]), Math.max(box[1], box[3])];
            wPt = (devBox[2] - devBox[0]) / w.inch * 72; hPt = (devBox[3] - devBox[1]) / w.inch * 72;
            wmf = w;
        }
        const dw = devBox[2] - devBox[0], dh = devBox[3] - devBox[1];
        if (!(dw > 0 && dh > 0)) return null;
        const s = Math.min(maxPx / Math.max(dw, dh), 8);
        const W = Math.max(1, Math.round(dw * s)), H = Math.max(1, Math.round(dh * s));
        const cv = new root.OffscreenCanvas(W, H), ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
        ctx.setTransform(s, 0, 0, s, -devBox[0] * s, -devBox[1] * s);
        ctx.textBaseline = 'top';
        const P = Painter(ctx); P.devScale = s;
        if (emf) { P.pxPerMm = emf.dev[0] / (emf.mm[0] || 1) || P.pxPerMm; await playEmf(u8, ctx, P); }
        else await playWmf(u8, ctx, P, wmf.off, false, devBox);
        const blob = await cv.convertToBlob({ type: 'image/png' });
        return { blob, w: Math.round(wPt * 100) / 100, h: Math.round(hPt * 100) / 100, px: [W, H], drawn: P.drawn };
    }

    const isMetafile = name => /\.(emf|wmf|emz|wmz)$/i.test(name || '');
    async function inflateIfGz(u8) {
        if (u8[0] === 0x1f && u8[1] === 0x8b && root.DecompressionStream) {
            const out = await new Response(new Blob([u8]).stream().pipeThrough(new root.DecompressionStream('gzip'))).arrayBuffer();
            return new Uint8Array(out);
        }
        return u8;
    }

    SIW.metafile = { render: async (bytes, opts) => render(await inflateIfGz(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)), opts), isMetafile, _emfInfo: emfInfo, _wmfInfo: wmfInfo };
})(typeof window !== 'undefined' ? window : globalThis);
