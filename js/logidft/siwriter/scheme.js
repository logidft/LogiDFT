/*
 * LogiDFT SI Writer - "Draw a Scheme": a reaction scheme drawn with the same tools as "Draw or Find a Structure",
 * plus reaction arrows, plus signs, text, group labels written on a bond end (CO2Me, OTBS …), colours and rotation
 * by a typed angle. It is the SI Writer's own sketcher (a subclass of the Builder's): the Builder is not changed.
 *
 * Reads the scheme (reactants, reagents above / below the arrow, products, compound numbers, equiv, mol %, yield)
 * and can fill the compound's reaction table from it. Copies to and pastes from ChemDraw as CDXML text, opens and
 * saves .cdxml files, and is inserted into the SI as a sharp picture; the drawing is kept so it opens here again.
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT, SIW = NS.SIW, doc = root.document;
    if (!NS || !NS.Sketcher || !SIW) return;
    const C = NS.chem;
    const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const $ = (s, r) => (r || doc).querySelector(s);
    const has = v => v !== undefined && v !== null && String(v).trim() !== '';
    const clone = o => JSON.parse(JSON.stringify(o));
    const RAD = Math.PI / 180;
    const MAX_ATOMS = 600, MAX_OBJS = 300;
    const PT_PER_UNIT = 14.4;          // one bond = 14.4 pt on the page (ChemDraw's ACS style)
    const EXPORT_K = 4;                // picture pixels per point (about 290 dpi)
    const BG = { dark: '#171b22', light: '#fbfbfb' }, GRID = { dark: '#1f252e', light: '#ececec' }, INK = { dark: '#d6d9df', light: '#2b2f36' }, SEL = { dark: '#3b82f6', light: '#2563eb' };
    const COLOURS = ['#ef4444', '#2563eb', '#16a34a', '#f59e0b', '#9333ea'];
    const isCol = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

    // ------------------------------------------------------------------ text: sub- and superscripts
    /** Runs of a text: **bold**, explicit _{…} / ^{…}, and (unless raw) digits after a letter or ')' as subscripts (CH2Cl2, Pd2(dba)3). */
    function runs(s, raw) {
        const out = [];
        String(s).split('**').forEach((part, k) => runs1(part, raw).forEach(r => { if (k % 2) r.b = true; out.push(r); }));
        return out;
    }
    function runs1(s, raw) {
        const out = [], push = (t, k) => { if (t) out.push({ t, k }); };
        const re = /([_^])\{([^}]*)\}/g; let last = 0, m;
        const plain = t => {
            if (raw) { push(t, ''); return; }
            let buf = '';
            for (let i = 0; i < t.length; i++) {
                const ch = t[i];
                if (/\d/.test(ch) && i > 0 && /[A-Za-z)\]]/.test(t[i - 1])) {
                    let j = i; while (j < t.length && /\d/.test(t[j])) j++;
                    push(buf, ''); buf = ''; push(t.slice(i, j), 'sub'); i = j - 1;
                } else buf += ch;
            }
            push(buf, '');
        };
        while ((m = re.exec(s))) { plain(s.slice(last, m.index)); push(m[2], m[1] === '_' ? 'sub' : 'sup'); last = re.lastIndex; }
        plain(s.slice(last));
        return out;
    }
    /** A group label split into parts as ChemDraw does, so it can be written backwards (CO2Me → MeO2C, OTBS → TBSO). */
    const ABBR = ['TBDPS', 'TIPS', 'TBS', 'TMS', 'TES', 'Boc', 'Cbz', 'Fmoc', 'Alloc', 'Troc', 'Piv', 'PMB', 'MOM', 'SEM', 'THP', 'Mes', 'Tol', 'pin', 'cat', 'Bn', 'Bz', 'Ac', 'Ts', 'Ms', 'Tf', 'Ns', 'Nf', 'Ph', 'Me', 'Et', 'iPr', 'nPr', 'Pr', 'tBu', 'nBu', 'sBu', 'iBu', 'Bu', 'Cy', 'Ar', 'Tr'];
    function labelParts(s) {
        const parts = []; let i = 0;
        while (i < s.length) {
            let tok = '';
            if (s[i] === '(') { const j = s.indexOf(')', i); tok = j > i ? s.slice(i, j + 1) : s.slice(i); }
            else {
                const ab = ABBR.find(a => s.startsWith(a, i));
                if (ab) tok = ab;
                else if (/[A-Z]/.test(s[i]) && /[a-z]/.test(s[i + 1] || '') && C.known(s.slice(i, i + 2))) tok = s.slice(i, i + 2);
                else tok = s[i];
            }
            i += tok.length;
            while (i < s.length && /\d/.test(s[i])) tok += s[i++];
            parts.push(tok);
        }
        return parts;
    }
    /** Molecular formula counts of a group label (via the reagent formula reader), or null when it is not known. */
    function labelCounts(lab) {
        const A = SIW.auto, K = SIW.chem; if (!A || !K) return null;
        const e = A.expand(String(lab || '').replace(/[·•]/g, ''));
        if (!e) return null;
        const f = K.parseFormula(e);
        return f.error || !Object.keys(f.counts || {}).length ? null : f.counts;
    }

    // ------------------------------------------------------------------ chemistry of a drawing with labels
    /** Formula counts of atoms idx (a set) of mol: implicit H included, labels counted from their text. */
    function countsOf(mol, idx) {
        const ids = idx ? Array.from(idx).sort((p, q) => p - q) : mol.atoms.map((a, i) => i);
        const map = new Map(ids.map((v, k) => [v, k]));
        const sub = { atoms: ids.map(i => ({ el: mol.atoms[i].lab ? 'C' : mol.atoms[i].el, x: mol.atoms[i].x, y: mol.atoms[i].y, charge: mol.atoms[i].charge || 0, radical: mol.atoms[i].radical || 0 })), bonds: mol.bonds.filter(b => map.has(b.a) && map.has(b.b)).map(b => ({ a: map.get(b.a), b: map.get(b.b), order: b.order, stereo: 0 })) };
        const counts = {}; const unknown = [];
        if (!sub.atoms.length) return { counts, unknown };
        const g = C.buildGraph(sub);
        const isLab = k => !!mol.atoms[ids[k]].lab;
        g.atoms.forEach(a => {
            if (a.heavy) { const k = g.atoms.indexOf(a); if (isLab(k)) return; }
            else if (a.parent >= 0 && isLab(a.parent)) return;
            counts[a.el] = (counts[a.el] || 0) + 1;
        });
        ids.forEach(i => { const lab = mol.atoms[i].lab; if (!lab) return; const c = labelCounts(lab); if (!c) { unknown.push(lab); return; } Object.keys(c).forEach(e => { counts[e] = (counts[e] || 0) + c[e]; }); });
        return { counts, unknown };
    }
    function formulaInfo(mol, idx) {
        const { counts, unknown } = countsOf(mol, idx), K = SIW.chem;
        if (!Object.keys(counts).length) return { formula: '', mw: null, unknown };
        const formula = K.hill(counts);
        let mw = null; try { mw = K.molarMass(counts); } catch (e) { mw = null; }
        return { formula, mw: Number.isFinite(mw) ? mw : null, unknown };
    }

    // ------------------------------------------------------------------ the sketcher
    class SchemeSketcher extends NS.Sketcher {
        constructor(canvas, hooks) {
            super(canvas, hooks);
            this.osel = new Set();
            this.mol.objs = [];
            this.undoStack = [this.snapshot()];
            this._real = this.ctx; this.ctx = this._proxy(this._real);
            canvas.addEventListener('dblclick', e => { const [px, py] = this._pt(e); const k = this.hitObj(px, py); if (k >= 0 && this.O()[k].t === 'text') this.editText(k); });
        }
        O() { if (!this.mol.objs) this.mol.objs = []; return this.mol.objs; }
        /** Labels and text at print size (10 pt on a 14.4 pt bond, as in ChemDraw), on screen and in the picture. */
        fsPrint() { return 0.62 * this.scale; }
        /**
         * The Builder's drawing code is used as it is, through this context: its atom labels are scaled to print size,
         * and in the picture its lines are print lines on white paper without the dot grid.
         */
        _proxy(real) {
            const me = this;
            return new Proxy(real, {
                get(t, p) {
                    if (p === 'fillRect' && me.exporting) return (x, y, w, h) => { const f = t.fillStyle; if (f === GRID.light) return; if (f === BG.light) { t.fillStyle = '#ffffff'; t.fillRect(x, y, w, h); t.fillStyle = f; return; } t.fillRect(x, y, w, h); };
                    const v = t[p]; return typeof v === 'function' ? v.bind(t) : v;
                },
                set(t, p, v) {
                    if (p === 'lineWidth') t.lineWidth = me.exporting ? v * (0.75 * EXPORT_K) / 2 : v;
                    else if (p === 'font') { const k = me.fsPrint() / Math.max(12, Math.min(19, me.scale * 0.38)); t.font = String(v).replace(/([\d.]+)px/, (x, n) => (Number(n) * k).toFixed(2) + 'px'); }
                    else t[p] = v;
                    return true;
                }
            });
        }
        setMol(mol, opts) { const m = clone(mol || { atoms: [], bonds: [] }); m.objs = m.objs || []; this.osel = new Set(); super.setMol(m, opts); }
        clear() { if (!this.mol.atoms.length && !this.O().length) return; this.mol = { atoms: [], bonds: [], objs: [] }; this.hover = null; this.osel = new Set(); this.sel = new Set(); this._selChanged(); this.commit('clear'); }
        changed(label) {
            if (label === 'colour') label = 'move';   // keep the selection while trying colours
            if (!['move', 'sel', 'paste', 'flip', 'rotate'].includes(label) && this.osel && this.osel.size) { this.osel = new Set(); this._selChanged(); }
            super.changed(label);
        }
        _selChanged() { if (!this.osel) this.osel = new Set(); if (this.hooks.onSelect) this.hooks.onSelect(this.sel.size, this.osel.size); }
        clearSel() { this.osel = new Set(); this.setSel(new Set()); }
        selectAll() { this.osel = new Set(this.O().map((o, i) => i)); super.selectAll(); }

        // -------------------------------------------------------- geometry of objects
        textSize(o) { return (o.size || 1) * this.fsPrint(); }
        _font(fs, o) { return `${o && o.b ? '700 ' : ''}${fs}px Arial, Helvetica, sans-serif`; }
        /** Lines of a text with their runs and widths (px), for drawing and hit testing. */
        _layout(o) {
            const ctx = this._real, fs = this.textSize(o);
            const lines = String(o.s || '').split('\n').map(line => {
                const rs = runs(line, o.raw); let w = 0;
                rs.forEach(r => { ctx.font = this._font(r.k ? fs * 0.7 : fs, r.b ? { b: true } : o); r.w = ctx.measureText(r.t).width; w += r.w; });
                return { rs, w };
            });
            return { lines, fs, w: Math.max(0, ...lines.map(l => l.w)), lh: fs * 1.25 };
        }
        objBox(o) {
            if (o.t === 'arrow') { const x1 = this.sx(o.x1), y1 = this.sy(o.y1), x2 = this.sx(o.x2), y2 = this.sy(o.y2); return [Math.min(x1, x2) - 6, Math.min(y1, y2) - 6, Math.max(x1, x2) + 6, Math.max(y1, y2) + 6]; }
            if (o.t === 'plus') { const r = this.scale * 0.3; return [this.sx(o.x) - r, this.sy(o.y) - r, this.sx(o.x) + r, this.sy(o.y) + r]; }
            const L = this._layout(o), x = this.sx(o.x), y = this.sy(o.y), x0 = o.al === 'l' ? x : o.al === 'r' ? x - L.w : x - L.w / 2;
            return [x0 - 2, y - L.fs * 0.85, x0 + L.w + 2, y - L.fs * 0.85 + L.lh * L.lines.length + 2];
        }
        objCentre(o) { if (o.t === 'arrow') return [(o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2]; return [o.x, o.y]; }
        hitObj(px, py) {
            const O = this.O();
            for (let k = O.length - 1; k >= 0; k--) {
                const o = O[k];
                if (o.t === 'arrow') {
                    const x1 = this.sx(o.x1), y1 = this.sy(o.y1), x2 = this.sx(o.x2), y2 = this.sy(o.y2), dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1;
                    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / L2));
                    if (Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t)) < 7) return k;
                } else { const b = this.objBox(o); if (px >= b[0] && px <= b[2] && py >= b[1] && py <= b[3]) return k; }
            }
            return -1;
        }
        _moveObj(o, dx, dy) { if (o.t === 'arrow') { o.x1 += dx; o.y1 += dy; o.x2 += dx; o.y2 += dy; } else { o.x += dx; o.y += dy; } }
        _xfObj(o, f) {   // f maps a model point; text and plus signs stay upright
            if (o.t === 'arrow') { [o.x1, o.y1] = f(o.x1, o.y1); [o.x2, o.y2] = f(o.x2, o.y2); } else { [o.x, o.y] = f(o.x, o.y); }
        }

        // -------------------------------------------------------- selection of atoms and objects together
        _selCentre() {
            const pts = []; this.sel.forEach(i => { const a = this.mol.atoms[i]; if (a) pts.push([a.x, a.y]); });
            this.osel.forEach(k => { const o = this.O()[k]; if (o) pts.push(this.objCentre(o)); });
            if (!pts.length) return [0, 0];
            return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
        }
        hasSel() { return this.sel.size + (this.osel ? this.osel.size : 0) > 0; }
        rotateSel(deg) {
            if (!this.hasSel()) return;
            const [cx, cy] = this._selCentre(), c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
            const f = (x, y) => { const dx = x - cx, dy = y - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; };
            this.sel.forEach(i => { const a = this.mol.atoms[i]; [a.x, a.y] = f(a.x, a.y); });
            this.osel.forEach(k => this._xfObj(this.O()[k], f));
            this.commit('rotate');
        }
        flipSel(axis) {
            if (!this.hasSel()) return;
            const [cx, cy] = this._selCentre(), f = (x, y) => axis === 'h' ? [2 * cx - x, y] : [x, 2 * cy - y];
            this.sel.forEach(i => { const a = this.mol.atoms[i]; [a.x, a.y] = f(a.x, a.y); });
            this.mol.bonds.forEach(b => { if (b.stereo && this.sel.has(b.a) && this.sel.has(b.b)) b.stereo = -b.stereo; });
            this.osel.forEach(k => this._xfObj(this.O()[k], f));
            this.commit('flip');
        }
        deleteSel() {
            if (!this.hasSel()) return false;
            const O = this.O(); Array.from(this.osel).sort((p, q) => q - p).forEach(k => O.splice(k, 1)); this.osel = new Set();
            if (this.sel.size) return super.deleteSel();
            this._selChanged(); this.commit('erase'); return true;
        }
        /** The selected part (atoms with their bonds, labels and colours, and objects) as a separate drawing. */
        part(all) {
            const ids = all ? this.mol.atoms.map((a, i) => i) : Array.from(this.sel).sort((p, q) => p - q), map = new Map(ids.map((v, k) => [v, k]));
            return {
                atoms: ids.map(i => clone(this.mol.atoms[i])),
                bonds: this.mol.bonds.filter(b => map.has(b.a) && map.has(b.b)).map(b => Object.assign(clone(b), { a: map.get(b.a), b: map.get(b.b) })),
                objs: (all ? this.O() : Array.from(this.osel).sort((p, q) => p - q).map(k => this.O()[k])).map(clone)
            };
        }
        /** Adds a drawing (atoms, bonds, objects; model units) at an offset; it becomes the selection. */
        _add(m, dx, dy) {
            const base = this.mol.atoms.length, ob = this.O().length;
            m.atoms.forEach(a => this.mol.atoms.push(Object.assign(clone(a), { x: a.x + dx, y: a.y + dy, charge: a.charge || 0, radical: a.radical || 0 })));
            m.bonds.forEach(b => this.mol.bonds.push(Object.assign(clone(b), { a: b.a + base, b: b.b + base, stereo: b.stereo || 0 })));
            (m.objs || []).forEach(o => { const c = clone(o); this._moveObj(c, dx, dy); this.O().push(c); });
            this.sel = new Set(m.atoms.map((a, k) => base + k));
            this.osel = new Set((m.objs || []).map((o, k) => ob + k));
            this._selChanged();
        }
        duplicateSel(offset) { if (!this.hasSel()) return false; const off = offset === undefined ? 0.9 : offset; this._add(this.part(), off, off); this.commit('paste'); return true; }
        copySel() { if (!this.hasSel()) return false; this._clip = this.part(); NS.Sketcher.clip = { atoms: this._clip.atoms, bonds: this._clip.bonds }; return true; }
        paste() { const c = this._clip; if (!c || (!c.atoms.length && !c.objs.length)) return false; this._add(c, 0.9, 0.9); c.atoms.forEach(a => { a.x += 0.9; a.y += 0.9; }); c.objs.forEach(o => this._moveObj(o, 0.9, 0.9)); this.commit('paste'); return true; }
        /** A pasted or opened drawing goes beside what is drawn (or replaces an empty canvas). */
        addFragment(m) {
            m = Object.assign({ atoms: [], bonds: [], objs: [] }, clone(m));
            if (!this.mol.atoms.length && !this.O().length) { this.setMol(m, { keepHistory: true }); return; }
            const A = this.extent(), P = extentOf(m);
            this._add(m, A[2] + 1.8 - P[0], (A[1] + A[3]) / 2 - (P[1] + P[3]) / 2);
            this.fit(); this.commit('paste'); this.draw();
        }
        setColour(col) {
            if (!this.hasSel()) return false;
            const set = (o, k) => { if (col) o[k] = col; else delete o[k]; };
            this.sel.forEach(i => set(this.mol.atoms[i], 'col'));
            this.mol.bonds.forEach(b => { if (this.sel.has(b.a) && this.sel.has(b.b)) set(b, 'col'); });
            this.osel.forEach(k => set(this.O()[k], 'col'));
            this.commit('colour'); return true;
        }

        // -------------------------------------------------------- view
        /** [x0, y0, x1, y1] of everything drawn, in model units (labels and text included, roughly). */
        extent() { return extentOf(this.mol); }
        fit() {
            if (!this.mol.atoms.length && !this.O().length) { super.fit(); return; }
            const [x0, y0, x1, y1] = this.extent(), w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
            this.scale = Math.max(14, Math.min(58, Math.min((this.W - 60) / w, (this.H - 60) / h)));
            this.ox = this.W / 2 - ((x0 + x1) / 2) * this.scale; this.oy = this.H / 2 - ((y0 + y1) / 2) * this.scale; this.fitted = true;
        }

        // -------------------------------------------------------- pointer
        _handle() {
            if (this.tool !== 'lasso' || !this.hasSel() || this.exporting) return null;
            let x0 = 1e9, y0 = 1e9, x1 = -1e9;
            this.sel.forEach(i => { const a = this.mol.atoms[i]; x0 = Math.min(x0, this.sx(a.x)); x1 = Math.max(x1, this.sx(a.x)); y0 = Math.min(y0, this.sy(a.y)); });
            this.osel.forEach(k => { const b = this.objBox(this.O()[k]); x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[2]); y0 = Math.min(y0, b[1]); });
            return [(x0 + x1) / 2, y0 - 30];
        }
        _down(e) {
            const [px, py] = this._pt(e);
            if (e.button !== 0 || e.altKey) { super._down(e); return; }
            this.cv.focus();
            const hd = this._handle();
            if (hd && Math.hypot(px - hd[0], py - hd[1]) < 9) {
                const c = this._selCentre();
                this.drag = { kind: 'rot', c, a0: Math.atan2(py - this.sy(c[1]), px - this.sx(c[0])), atoms: Array.from(this.sel).map(i => [i, this.mol.atoms[i].x, this.mol.atoms[i].y]), objs: Array.from(this.osel).map(k => [k, clone(this.O()[k])]), deg: 0 };
                this.cv.setPointerCapture(e.pointerId); return;
            }
            const t = this.tool, ai = this.hitAtom(px, py), oi = ai < 0 ? this.hitObj(px, py) : -1;
            if (t === 'arrow') { this.drag = { kind: 'arrow', px, py, cur: [px, py] }; this.cv.setPointerCapture(e.pointerId); return; }
            if (t === 'plus') { if (oi < 0) { this.O().push({ t: 'plus', x: this.mx(px), y: this.my(py) }); this.commit('plus'); } return; }
            if (t === 'text') { if (oi >= 0 && this.O()[oi].t === 'text') this.editText(oi); else this.newText(this.mx(px), this.my(py)); return; }
            if (t === 'label') { if (ai >= 0) this.editLabel(ai); else if (this.hooks.say) this.hooks.say('Click the end of a bond (an atom) to write a group on it.', true); return; }
            if (oi >= 0) {
                if (t === 'erase') { this.O().splice(oi, 1); this.osel = new Set(); this.commit('erase'); return; }
                if (t === 'lasso' && !this.osel.has(oi) && !e.shiftKey) { this.sel = new Set(); this.osel = new Set([oi]); this._selChanged(); }
                else if (t === 'lasso' && e.shiftKey) { if (this.osel.has(oi)) this.osel.delete(oi); else this.osel.add(oi); this._selChanged(); this.draw(); return; }
                const moveAll = t === 'lasso' && this.osel.has(oi);
                this.drag = { kind: 'moveObj', px, py, moved: false, objs: (moveAll ? Array.from(this.osel) : [oi]).map(k => [k, clone(this.O()[k])]), atoms: moveAll ? Array.from(this.sel).map(i => [i, this.mol.atoms[i].x, this.mol.atoms[i].y]) : [] };
                this.cv.setPointerCapture(e.pointerId); this.draw(); return;
            }
            super._down(e);
            if (this.drag && this.drag.kind === 'moveSel') this.drag.objs = Array.from(this.osel).map(k => [k, clone(this.O()[k])]);
        }
        _move(e) {
            const d = this.drag, [px, py] = this._pt(e);
            if (d && d.kind === 'arrow') { d.cur = [px, py]; this.draw(); return; }
            if (d && d.kind === 'rot') {
                let deg = (Math.atan2(py - this.sy(d.c[1]), px - this.sx(d.c[0])) - d.a0) / RAD;
                if (e.shiftKey) deg = Math.round(deg / 15) * 15;
                d.deg = deg;
                const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), f = (x, y) => { const dx = x - d.c[0], dy = y - d.c[1]; return [d.c[0] + dx * c - dy * s, d.c[1] + dx * s + dy * c]; };
                d.atoms.forEach(([i, x, y]) => { const a = this.mol.atoms[i]; [a.x, a.y] = f(x, y); });
                d.objs.forEach(([k, o0]) => { const o = clone(o0); this._xfObj(o, f); this.O()[k] = o; });
                this.info = null; this.draw(); return;
            }
            if (d && d.kind === 'moveObj') {
                if (Math.hypot(px - d.px, py - d.py) > 3) d.moved = true;
                if (d.moved) {
                    const dx = (px - d.px) / this.scale, dy = (py - d.py) / this.scale;
                    d.objs.forEach(([k, o0]) => { const o = clone(o0); this._moveObj(o, dx, dy); this.O()[k] = o; });
                    d.atoms.forEach(([i, x, y]) => { this.mol.atoms[i].x = x + dx; this.mol.atoms[i].y = y + dy; });
                    this.info = null; this.draw();
                }
                return;
            }
            super._move(e);
            if (d && d.kind === 'moveSel' && d.moved && d.objs) {
                const dx = (px - d.px) / this.scale, dy = (py - d.py) / this.scale;
                d.objs.forEach(([k, o0]) => { const o = clone(o0); this._moveObj(o, dx, dy); this.O()[k] = o; });
                this.draw();
            }
        }
        _up(e) {
            const d = this.drag;
            if (d && (d.kind === 'arrow' || d.kind === 'rot' || d.kind === 'moveObj')) {
                this.drag = null; try { this.cv.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ }
                if (d.kind === 'arrow') {
                    const x0 = this.mx(d.px), y0 = this.my(d.py); let x1 = this.mx(d.cur[0]), y1 = this.my(d.cur[1]);
                    let L = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
                    if (L < 0.6) { L = 3; ang = 0; } else if (!e.shiftKey) ang = Math.round(ang / (15 * RAD)) * 15 * RAD;
                    x1 = x0 + Math.cos(ang) * L; y1 = y0 + Math.sin(ang) * L;
                    this.O().push({ t: 'arrow', x1: x0, y1: y0, x2: x1, y2: y1 }); this.commit('arrow');
                } else if (d.kind === 'rot') { if (d.deg) this.commit('rotate'); else this.draw(); }
                else { if (d.moved) this.commit('move'); else this.draw(); }
                return;
            }
            if (d && d.kind === 'lasso') {
                const next = d.add ? new Set(this.osel) : new Set();
                const span = d.pts.length > 3 ? Math.max(...d.pts.map(p => Math.hypot(p[0] - d.px, p[1] - d.py))) : 0;
                if (span > 8) this.O().forEach((o, k) => { const c = this.objCentre(o); if (this._polyHit(d.pts, this.sx(c[0]), this.sy(c[1]))) next.add(k); });
                this.osel = next;
            }
            if (d && d.kind === 'moveSel' && d.moved && d.objs && d.objs.length && !this.sel.size) { this.drag = null; this.commit('move'); return; }
            super._up(e);
        }
        _key(e) {
            if (this._editing) return;
            const mod = e.ctrlKey || e.metaKey;
            if (!mod && (e.key === 'Delete' || e.key === 'Backspace') && this.osel.size && !this.sel.size) { this.deleteSel(); e.preventDefault(); return; }
            if (!mod && e.key === 'Escape' && this.osel.size) { this.clearSel(); return; }
            const h = this.hover;
            if (!mod && h && h.atom !== undefined && this.mol.atoms[h.atom] && this.mol.atoms[h.atom].lab && /^[cnosfpbilrh]$/i.test(e.key)) delete this.mol.atoms[h.atom].lab;
            super._key(e);
        }

        // -------------------------------------------------------- clipboard: ChemDraw reads and writes CDXML text
        onCopy(e) {
            if (!e.clipboardData) return;
            let part;
            if (e.type === 'cut') { if (!this._cutPending) return; this._cutPending = false; part = this._clip; }
            else part = this.hasSel() ? this.part() : this.part(true);
            if (!part || (!part.atoms.length && !part.objs.length)) return;
            e.clipboardData.setData('text/plain', toCDXML(part));
            e.preventDefault();
        }
        handlePaste(e) {
            if (this._pasteTimer) { clearTimeout(this._pasteTimer); this._pasteTimer = 0; }
            const dt = e.clipboardData, text = dt ? (dt.getData('text/plain') || '') : '';
            const image = !!dt && (Array.from(dt.types || []).some(t => /^image\//.test(t)) || (dt.files && dt.files.length > 0));
            e.preventDefault();
            let m = null, err = null;
            if (text.trim()) { try { m = readAny(text); } catch (x) { err = x; } }
            if (m && (m.atoms.length || m.objs.length)) { this.addFragment(m); if (this.hooks.onPasted) this.hooks.onPasted({ mol: m }); return; }
            if (!err && !text.trim() && this._clip && !image) { this.paste(); return; }
            if (this.hooks.onPasted) this.hooks.onPasted({ error: err, image, empty: !text.trim() });
        }

        // -------------------------------------------------------- inline editors for text and labels
        _editor(tag, px, py, value, fs, done) {
            const host = this.cv.parentElement, ed = doc.createElement(tag);
            ed.className = 'sws-ed'; ed.value = value; ed.spellcheck = false;
            ed.style.left = Math.max(0, px) + 'px'; ed.style.top = Math.max(0, py) + 'px'; ed.style.fontSize = Math.max(12, fs) + 'px';
            if (tag === 'textarea') { ed.rows = Math.max(1, value.split('\n').length); }
            host.appendChild(ed); this._editing = true;
            let fin = false;
            const end = keep => { if (fin) return; fin = true; this._editing = false; const v = ed.value; ed.remove(); done(keep ? v : null); this.cv.focus(); };
            ed.addEventListener('keydown', ev => {
                ev.stopPropagation();
                if (ev.key === 'Escape') { ev.preventDefault(); end(false); }
                else if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); end(true); }
                else if (tag === 'textarea') setTimeout(() => { ed.rows = Math.max(1, ed.value.split('\n').length); }, 0);
            });
            ed.addEventListener('blur', () => end(true));
            setTimeout(() => { ed.focus(); ed.select(); }, 0);
            return ed;
        }
        newText(x, y) {
            this._editor('textarea', this.sx(x) - 60, this.sy(y) - this.fsPrint(), '', this.fsPrint(), v => {
                if (v === null || !v.trim()) return;
                this.O().push({ t: 'text', x, y, s: v.slice(0, 500), al: 'c' }); this.commit('text');
            });
        }
        editText(k) {
            const o = this.O()[k], b = this.objBox(o);
            this._editor('textarea', b[0], b[1], o.s, this.textSize(o), v => {
                if (v === null) { this.draw(); return; }
                if (!v.trim()) { this.O().splice(k, 1); this.osel = new Set(); this.commit('erase'); return; }
                o.s = v.slice(0, 500); delete o.raw; this.commit('text');
            });
        }
        editLabel(i) {
            const a = this.mol.atoms[i], nb = this.neighbours(i).length;
            if (nb > 1) { if (this.hooks.say) this.hooks.say('A group label goes on the end of a bond: an atom with one bond.', true); return; }
            this._editor('input', this.sx(a.x) - 30, this.sy(a.y) - 14, a.lab || '', 15, v => {
                if (v === null) { this.draw(); return; }
                v = v.trim().replace(/\s+/g, '').slice(0, 24);
                if (!v) { if (a.lab) { delete a.lab; a.el = 'C'; this.commit('label'); } return; }
                if (!/^[A-Za-z0-9()[\]·•+\-']+$/.test(v)) { if (this.hooks.say) this.hooks.say('A label uses letters, digits and brackets only (CO2Me, OTBS, N(Boc)2).', true); return; }
                a.lab = v; a.el = 'C'; a.charge = 0; a.radical = 0; this.commit('label');
                if (this.hooks.say) this.hooks.say(labelCounts(v) ? `${v}: written on the bond and counted in the formula.` : `${v} is not a known group: it is drawn but not counted in the formula.`, !labelCounts(v));
            });
        }

        // -------------------------------------------------------- drawing
        _ink() { return this.exporting ? '#000000' : INK[this.theme]; }
        _labelled(i, info) { return this.mol.atoms[i].lab ? true : super._labelled(i, info); }
        _drawBond(b, j, labelled, info, pal) { super._drawBond(b, j, labelled, info, Object.assign({}, pal, { bond: b.col || (this.exporting ? '#000000' : pal.bond) })); }
        _drawLabel(a, i, x, y, info, pal) {
            if (a.lab) { this._drawLab(a, i, x, y, pal); return; }
            const col = a.col || (this.exporting ? '#000000' : null);
            if (!col) { super._drawLabel(a, i, x, y, info, pal); return; }
            super._drawLabel(a, i, x, y, info, Object.assign({}, pal, { el: Object.assign({}, pal.el, { [a.el]: col, def: col }) }));
        }
        _drawLab(a, i, x, y, pal) {
            const ctx = this._real, fs = this.fsPrint();
            const nb = this.neighbours(i), left = nb.length === 1 && this.mol.atoms[nb[0]].x > a.x + 0.01;
            let parts = labelParts(a.lab); if (left) parts = parts.slice().reverse();
            const pieces = parts.map(p => { const m = /^(.*?)(\d*)$/.exec(p); return { t: m[1], n: m[2] }; });
            const wOf = p => { ctx.font = `600 ${fs}px Inter, Arial, sans-serif`; let w = ctx.measureText(p.t).width; if (p.n) { ctx.font = `600 ${fs * 0.72}px Inter, Arial, sans-serif`; w += ctx.measureText(p.n).width; } return w; };
            const ws = pieces.map(wOf), total = ws.reduce((s, w) => s + w, 0);
            const ai = left ? pieces.length - 1 : 0;   // the piece on the atom
            let x0 = x - ws.slice(0, ai).reduce((s, w) => s + w, 0) - ws[ai] / 2;
            ctx.save();
            ctx.fillStyle = this.exporting ? '#ffffff' : pal.bg; ctx.fillRect(x0 - 2, y - fs * 0.62, total + 4, fs * 1.3);
            ctx.fillStyle = a.col || this._ink(); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
            pieces.forEach((p, k) => {
                ctx.font = `600 ${fs}px Inter, Arial, sans-serif`; ctx.fillText(p.t, x0, y + 1); let w = ctx.measureText(p.t).width;
                if (p.n) { ctx.font = `600 ${fs * 0.72}px Inter, Arial, sans-serif`; ctx.fillText(p.n, x0 + w, y + fs * 0.3); }
                x0 += ws[k];
            });
            ctx.restore();
        }
        _drawObjs() {
            const ctx = this._real, sc = this.scale, lw = this.exporting ? 0.75 * EXPORT_K : 2;
            this.O().forEach((o, k) => {
                const col = o.col || this._ink();
                ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
                if (this.osel.has(k) && !this.exporting) {
                    const b = this.objBox(o); ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = SEL[this.theme]; ctx.fillRect(b[0] - 3, b[1] - 3, b[2] - b[0] + 6, b[3] - b[1] + 6); ctx.restore();
                }
                if (o.t === 'arrow') {
                    const x1 = this.sx(o.x1), y1 = this.sy(o.y1), x2 = this.sx(o.x2), y2 = this.sy(o.y2), L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
                    const hl = Math.min(L * 0.5, sc * 0.3), hw = sc * 0.1;
                    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - ux * hl * 0.8, y2 - uy * hl * 0.8); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - ux * hl - uy * hw, y2 - uy * hl + ux * hw); ctx.lineTo(x2 - ux * hl * 0.75, y2 - uy * hl * 0.75); ctx.lineTo(x2 - ux * hl + uy * hw, y2 - uy * hl - ux * hw); ctx.closePath(); ctx.fill();
                } else if (o.t === 'plus') {
                    const r = sc * 0.22, x = this.sx(o.x), y = this.sy(o.y);
                    ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
                } else {
                    const L = this._layout(o), x = this.sx(o.x); let y = this.sy(o.y);
                    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
                    L.lines.forEach(line => {
                        let cx = o.al === 'l' ? x : o.al === 'r' ? x - line.w : x - line.w / 2;
                        line.rs.forEach(r => { ctx.font = this._font(r.k ? L.fs * 0.7 : L.fs, r.b ? { b: true } : o); ctx.fillText(r.t, cx, y + (r.k === 'sub' ? L.fs * 0.25 : r.k === 'sup' ? -L.fs * 0.38 : 0)); cx += r.w; });
                        y += L.lh;
                    });
                }
                ctx.restore();
            });
            const d = this.drag;
            if (d && d.kind === 'arrow') {
                ctx.save(); ctx.strokeStyle = SEL[this.theme]; ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(d.px, d.py); ctx.lineTo(d.cur[0], d.cur[1]); ctx.stroke(); ctx.restore();
            }
            const hd = this._handle();
            if (hd) {
                ctx.save(); ctx.strokeStyle = SEL[this.theme]; ctx.fillStyle = SEL[this.theme]; ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(hd[0], hd[1] + 6); ctx.lineTo(hd[0], hd[1] + 18); ctx.stroke(); ctx.beginPath(); ctx.arc(hd[0], hd[1], 6, 0, 7); ctx.fill();
                if (d && d.kind === 'rot') { ctx.font = '700 12px Inter, sans-serif'; ctx.fillText(`${Math.round(-d.deg)}°`, hd[0] + 10, hd[1] + 4); }
                ctx.restore();
            }
        }
        draw() {
            if (!this.ctx || !this.W) return;
            if (!this.osel) this.osel = new Set();
            if (!this._real) { super.draw(); return; }   // the first draw, from the Builder's constructor
            if (!this.mol.atoms.length) {
                const ctx = this._real; ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
                ctx.fillStyle = BG[this.theme]; ctx.fillRect(0, 0, this.W, this.H);
                ctx.fillStyle = GRID[this.theme]; const gs = this.scale * 0.5, gx0 = ((this.ox % gs) + gs) % gs, gy0 = ((this.oy % gs) + gs) % gs;
                if (!this.exporting) for (let x = gx0; x < this.W; x += gs) for (let y = gy0; y < this.H; y += gs) ctx.fillRect(x - 0.5, y - 0.5, 1.2, 1.2);
                if (this.exporting) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, this.W, this.H); }
                if (!this.O().length && !this.exporting) {
                    ctx.fillStyle = '#7f8ba0'; ctx.font = '13px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
                    ['Draw structures, then an arrow, plus signs and text for the conditions', 'or paste a scheme from ChemDraw (Edit ▸ Copy As ▸ CDXML Text, then Ctrl+V here)'].forEach((l, k) => ctx.fillText(l, this.W / 2, this.H / 2 - 8 + k * 22));
                    return;
                }
            } else super.draw();
            this._real.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this._drawObjs();
        }
        analyse() {
            const info = super.analyse();
            if (info && this.mol.atoms.some(a => a.lab)) { const f = formulaInfo(this.mol); info.formula = f.formula; }
            return info;
        }

        // -------------------------------------------------------- picture for the SI
        /** The drawing as a PNG on white, one bond = 14.4 pt: { canvas, w, h } with w, h in points. */
        picture() {
            if (!this.mol.atoms.length && !this.O().length) return null;
            const [x0, y0, x1, y1] = this.extent(), m = 0.5, S = PT_PER_UNIT * EXPORT_K;
            const W = Math.ceil((x1 - x0 + 2 * m) * S), H = Math.ceil((y1 - y0 + 2 * m) * S);
            if (W * H > 60e6) throw new Error('The scheme is too large to make a picture.');
            const cv = doc.createElement('canvas'); cv.width = W; cv.height = H;
            const keep = { cv: this.cv, ctx: this.ctx, _real: this._real, W: this.W, H: this.H, dpr: this.dpr, scale: this.scale, ox: this.ox, oy: this.oy, theme: this.theme, hover: this.hover, sel: this.sel, osel: this.osel, drag: this.drag };
            const real = cv.getContext('2d');
            try {
                this.exporting = true;
                Object.assign(this, { cv, _real: real, ctx: this._proxy(real), W, H, dpr: 1, scale: S, ox: (m - x0) * S, oy: (m - y0) * S, theme: 'light', hover: null, sel: new Set(), osel: new Set(), drag: null, exporting: true });
                this.draw();
            } finally {
                this.exporting = false; Object.assign(this, keep); this.draw();
            }
            return { canvas: cv, w: W / EXPORT_K, h: H / EXPORT_K };
        }
    }

    /** [x0, y0, x1, y1] of a drawing in model units, labels and text estimated. */
    function extentOf(m) {
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
        (m.atoms || []).forEach(a => { const r = a.lab ? 0.25 + a.lab.length * 0.33 : a.el !== 'C' ? 0.45 : 0.1; add(a.x - r, a.y - 0.4); add(a.x + r, a.y + 0.4); });
        (m.objs || []).forEach(o => {
            if (o.t === 'arrow') { add(o.x1, o.y1); add(o.x2, o.y2); return; }
            if (o.t === 'plus') { add(o.x - 0.3, o.y - 0.3); add(o.x + 0.3, o.y + 0.3); return; }
            const lines = String(o.s || '').split('\n'), w = Math.max(...lines.map(l => l.length)) * 0.34 * (o.size || 1), h = lines.length * 0.82 * (o.size || 1);
            const xa = o.al === 'l' ? o.x : o.al === 'r' ? o.x - w : o.x - w / 2; add(xa, o.y - 0.6); add(xa + w, o.y - 0.6 + h);
        });
        if (x0 > x1) return [0, 0, 1, 1];
        return [x0, y0, x1, y1];
    }

    // ------------------------------------------------------------------ saved drawings (project files are untrusted)
    function cleanScheme(m) {
        if (!m || typeof m !== 'object' || !Array.isArray(m.atoms) || !Array.isArray(m.bonds)) return null;
        const fin = v => Number.isFinite(v) && Math.abs(v) < 1e4, atoms = [], bonds = [], objs = [];
        for (const a of m.atoms.slice(0, MAX_ATOMS)) {
            if (!a || typeof a.el !== 'string' || !C.known(a.el) || !fin(a.x) || !fin(a.y)) return null;
            const o = { el: a.el, x: a.x, y: a.y, charge: Number.isInteger(a.charge) && Math.abs(a.charge) < 8 ? a.charge : 0, radical: [0, 1, 2].includes(a.radical) ? a.radical : 0 };
            if (typeof a.lab === 'string' && /^[A-Za-z0-9()[\]·•+\-']{1,24}$/.test(a.lab)) o.lab = a.lab;
            if (isCol(a.col)) o.col = a.col;
            atoms.push(o);
        }
        for (const b of m.bonds.slice(0, MAX_ATOMS * 2)) {
            if (!b || !Number.isInteger(b.a) || !Number.isInteger(b.b) || b.a === b.b || !atoms[b.a] || !atoms[b.b]) return null;
            const o = { a: b.a, b: b.b, order: [1, 2, 3].includes(b.order) ? b.order : 1, stereo: [-1, 0, 1].includes(b.stereo) ? b.stereo : 0 };
            if (isCol(b.col)) o.col = b.col;
            bonds.push(o);
        }
        for (const x of (Array.isArray(m.objs) ? m.objs : []).slice(0, MAX_OBJS)) {
            if (!x || typeof x !== 'object') continue;
            let o = null;
            if (x.t === 'arrow' && [x.x1, x.y1, x.x2, x.y2].every(fin)) o = { t: 'arrow', x1: x.x1, y1: x.y1, x2: x.x2, y2: x.y2 };
            else if (x.t === 'plus' && fin(x.x) && fin(x.y)) o = { t: 'plus', x: x.x, y: x.y };
            else if (x.t === 'text' && fin(x.x) && fin(x.y) && typeof x.s === 'string' && x.s.trim()) {
                o = { t: 'text', x: x.x, y: x.y, s: x.s.slice(0, 500), al: ['l', 'r'].includes(x.al) ? x.al : 'c' };
                if (x.raw === true) o.raw = true; if (x.b === true) o.b = true; if (Number.isFinite(x.size) && x.size >= 0.5 && x.size <= 3) o.size = x.size;
            }
            if (!o) continue;
            if (isCol(x.col)) o.col = x.col;
            objs.push(o);
        }
        return atoms.length || objs.length ? { atoms, bonds, objs } : null;
    }

    // ------------------------------------------------------------------ ChemDraw CDXML: read
    const symOf = z => { if (!z) return 'C'; return Object.keys(C.ELEMENTS).find(k => C.Z(k) === z) || null; };
    /** CDXML text -> a drawing with structures, arrows, plus signs, text and colours (model units: one bond = 1). */
    function readCDXML(text) {
        if (text.length > 4e6) throw new Error('The CDXML is too large.');
        const xml = new root.DOMParser().parseFromString(text, 'application/xml');
        if (xml.getElementsByTagName('parsererror').length) throw new Error('This is not valid CDXML.');
        const top = xml.documentElement; if (!top || top.nodeName !== 'CDXML') throw new Error('This is not CDXML.');
        const colors = Array.from(top.getElementsByTagName('colortable')[0] ? top.getElementsByTagName('colortable')[0].getElementsByTagName('color') : []).map(c => {
            const h = v => Math.max(0, Math.min(255, Math.round(Number(c.getAttribute(v) || 0) * 255))).toString(16).padStart(2, '0');
            return '#' + h('r') + h('g') + h('b');
        });
        const colOf = el => {
            const i = Number(el && el.getAttribute('color')); if (!Number.isInteger(i) || i < 2) return null;
            const c = colors[i - 2]; if (!c || /^#(000000|ffffff)$/.test(c) || Math.max(...[1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16))) < 40) return null;
            return c;
        };
        const pt = s => { const v = String(s || '').trim().split(/\s+/).map(Number); return v.length >= 2 && v.every(Number.isFinite) ? v : null; };
        const atoms = [], bonds = [], objs = [], idMap = new Map(); let ignored = 0;
        const textOf = (t, raw) => Array.from(t.children).filter(s => s.nodeName === 's').map(s => {
            const f = Number(s.getAttribute('face') || 0), v = s.textContent.replace(/\r\n?/g, '\n');
            const bo = x => (f & 1) && x.trim() ? `**${x}**` : x;
            if ((f & 96) === 96) return bo(raw ? v.replace(/(\d+)/g, '_{$1}') : v);
            if (f & 32) return bo(`_{${v}}`); if (f & 64) return bo(`^{${v}}`); return bo(v);
        }).join('');
        const sCol = t => { const s = t.getElementsByTagName('s')[0]; return colOf(s) || colOf(t); };
        function fragment(f) {
            Array.from(f.children).forEach(n => {
                if (n.nodeName !== 'n') return;
                const p = pt(n.getAttribute('p')); if (!p) return;
                const type = n.getAttribute('NodeType') || 'Element';
                if (type === 'ExternalConnectionPoint') return;
                const z = Number(n.getAttribute('Element') || 6), el = symOf(z);
                const a = { el: el && C.known(el) ? el : 'C', x: p[0], y: p[1], charge: Number.isInteger(Number(n.getAttribute('Charge'))) ? Number(n.getAttribute('Charge') || 0) : 0, radical: 0 };
                const t = Array.from(n.children).find(c => c.nodeName === 't');
                if (t && type !== 'Element') { const lab = textOf(t, true).replace(/[_^]\{([^}]*)\}/g, '$1').replace(/\s+/g, ''); if (/^[A-Za-z0-9()[\]·•+\-']{1,24}$/.test(lab)) { a.lab = lab; a.el = 'C'; a.charge = 0; } }
                const col = colOf(n) || (t ? sCol(t) : null); if (col) a.col = col;
                idMap.set(n.getAttribute('id'), atoms.length); atoms.push(a);
            });
            Array.from(f.children).forEach(b => {
                if (b.nodeName !== 'b') return;
                let A = idMap.get(b.getAttribute('B')), B = idMap.get(b.getAttribute('E'));
                if (A === undefined || B === undefined || A === B) return;
                const ord = Number(b.getAttribute('Order') || 1), disp = b.getAttribute('Display') || '';
                let stereo = 0;
                if (/^Wedge(Begin|End)$/.test(disp)) stereo = 1; else if (/^WedgedHash(Begin|End)$|^Hash$/.test(disp)) stereo = -1;
                if (/End$/.test(disp)) { const k = A; A = B; B = k; }
                const o = { a: A, b: B, order: ord >= 3 ? 3 : ord >= 1.5 ? 2 : 1, stereo: ord === 1 ? stereo : 0 };
                const col = colOf(b); if (col) o.col = col;
                bonds.push(o);
            });
        }
        function walk(el) {
            Array.from(el.children).forEach(c => {
                const nm = c.nodeName;
                if (nm === 'fragment') fragment(c);
                else if (nm === 'group' || nm === 'page' || nm === 'altgroup') walk(c);
                else if (nm === 't') {
                    const p = pt(c.getAttribute('p')); if (!p) return;
                    const s = textOf(c, false).trim(); if (!s) return;
                    const j = c.getAttribute('Justification') || c.getAttribute('CaptionJustification') || '';
                    const s0 = c.getElementsByTagName('s')[0], pts = Number(s0 && s0.getAttribute('size')) || Number(top.getAttribute('CaptionSize')) || 10;
                    const o = s === '+' ? { t: 'plus', x: p[0] + 3, y: p[1] - 3.5 } : { t: 'text', x: p[0], y: p[1], s: s.slice(0, 500), al: j === 'Center' ? 'c' : j === 'Right' ? 'r' : 'l', raw: true, pt: pts };
                    const col = sCol(c); if (col) o.col = col;
                    objs.push(o);
                } else if (nm === 'arrow') {
                    const h = pt(c.getAttribute('Head3D')), t = pt(c.getAttribute('Tail3D'));
                    if (h && t) { const o = { t: 'arrow', x1: t[0], y1: t[1], x2: h[0], y2: h[1] }; const col = colOf(c); if (col) o.col = col; objs.push(o); } else ignored++;
                } else if (nm === 'graphic') {
                    if (c.getAttribute('SupersededBy')) return;
                    const bb = pt(c.getAttribute('BoundingBox')), gt = c.getAttribute('GraphicType');
                    if (bb && bb.length >= 4 && gt === 'Line' && c.getAttribute('ArrowType')) objs.push({ t: 'arrow', x1: bb[2], y1: bb[3], x2: bb[0], y2: bb[1] });
                    else if (bb && bb.length >= 4 && gt === 'Symbol' && c.getAttribute('SymbolType') === 'Plus') objs.push({ t: 'plus', x: (bb[0] + bb[2]) / 2, y: (bb[1] + bb[3]) / 2 });
                    else ignored++;
                } else if (!/^(colortable|fonttable|color|font|templategrid|stylesheet)$/.test(nm)) ignored++;
            });
        }
        walk(top);
        if (atoms.length > MAX_ATOMS || objs.length > MAX_OBJS) throw new Error('The scheme is too large.');
        // scale: the median bond becomes 1 unit; text sits a little lower in our model (we anchor text on its baseline too)
        const L = bonds.map(b => Math.hypot(atoms[b.a].x - atoms[b.b].x, atoms[b.a].y - atoms[b.b].y)).filter(v => v > 0).sort((p, q) => p - q);
        const unit = L.length ? L[Math.floor(L.length / 2)] : PT_PER_UNIT, f = 1 / unit;
        atoms.forEach(a => { a.x *= f; a.y *= f; });
        objs.forEach(o => {
            if (o.t === 'arrow') { o.x1 *= f; o.y1 *= f; o.x2 *= f; o.y2 *= f; } else { o.x *= f; o.y *= f; }
            if (o.t === 'text') { o.size = Math.round(Math.max(0.5, Math.min(3, (o.pt / unit) / 0.62)) * 100) / 100; delete o.pt; }
        });
        return { atoms, bonds, objs, ignored };
    }
    /** CDXML, MOL / SDF or SMILES text -> a drawing, or null. */
    function readAny(text) {
        const t = String(text || '').replace(/^\uFEFF/, '').trim();
        if (/<CDXML[\s>]/.test(t)) return readCDXML(t);
        const m = SIW.draw.readStructure(t);
        return m ? Object.assign(m, { objs: [] }) : null;
    }

    // ------------------------------------------------------------------ ChemDraw CDXML: write
    const xa = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    /** A drawing -> CDXML text (ChemDraw opens it and pastes it as an editable drawing). */
    function toCDXML(m) {
        const U = PT_PER_UNIT, [x0, y0] = extentOf(m), X = x => ((x - x0) * U + 40).toFixed(2), Y = y => ((y - y0) * U + 40).toFixed(2);
        const used = [];
        const ci = c => { if (!isCol(c)) return ''; let k = used.indexOf(c.toLowerCase()); if (k < 0) { used.push(c.toLowerCase()); k = used.length - 1; } return ` color="${k + 4}"`; };
        let id = 1; const nid = () => id++;
        const parts = []; const seen = new Set();
        const nb = m.atoms.map(() => []); m.bonds.forEach(b => { nb[b.a].push(b.b); nb[b.b].push(b.a); });
        m.atoms.forEach((a, i) => { if (seen.has(i)) return; const comp = []; const st = [i]; seen.add(i); while (st.length) { const k = st.pop(); comp.push(k); nb[k].forEach(j => { if (!seen.has(j)) { seen.add(j); st.push(j); } }); } parts.push(comp); });
        const runsXML = (s, raw, col) => runs(s, raw).map(r => `<s font="3" size="9.5" face="${(r.k === 'sub' ? 32 : r.k === 'sup' ? 64 : 0) + (r.b ? 1 : 0)}"${col}>${xa(r.t)}</s>`).join('');
        let body = '';
        parts.forEach(comp => {
            const ids = new Map(); let f = `<fragment id="${nid()}">`;
            comp.forEach(i => {
                const a = m.atoms[i], k = nid(); ids.set(i, k);
                const z = a.lab ? 0 : C.Z(a.el);
                f += `<n id="${k}" p="${X(a.x)} ${Y(a.y)}"${z && z !== 6 ? ` Element="${z}"` : ''}${a.charge ? ` Charge="${a.charge}"` : ''}${a.lab ? ' NodeType="Unspecified"' : ''}${ci(a.col)}`;
                if (a.lab) { const left = nb[i].length === 1 && m.atoms[nb[i][0]].x > a.x + 0.01; f += `><t p="${X(a.x - 0.25)} ${Y(a.y + 0.25)}"${left ? ' LabelJustification="Right" LabelAlignment="Right"' : ''}><s font="3" size="10" face="96"${ci(a.col)}>${xa(a.lab)}</s></t></n>`; }
                else f += '/>';
            });
            m.bonds.forEach(b => {
                if (!ids.has(b.a) || !ids.has(b.b)) return;
                f += `<b id="${nid()}" B="${ids.get(b.a)}" E="${ids.get(b.b)}"${b.order > 1 ? ` Order="${b.order}"` : ''}${b.stereo === 1 ? ' Display="WedgeBegin"' : b.stereo === -1 ? ' Display="WedgedHashBegin"' : ''}${ci(b.col)}/>`;
            });
            body += f + '</fragment>';
        });
        (m.objs || []).forEach(o => {
            if (o.t === 'arrow') body += `<arrow id="${nid()}" BoundingBox="${X(Math.min(o.x1, o.x2))} ${Y(Math.min(o.y1, o.y2))} ${X(Math.max(o.x1, o.x2))} ${Y(Math.max(o.y1, o.y2))}" FillType="None" ArrowheadHead="Full" ArrowheadType="Solid" HeadSize="1000" ArrowheadCenterSize="875" ArrowheadWidth="250" Head3D="${X(o.x2)} ${Y(o.y2)} 0" Tail3D="${X(o.x1)} ${Y(o.y1)} 0"${ci(o.col)}/>`;
            else if (o.t === 'plus') body += `<t id="${nid()}" p="${X(o.x - 0.2)} ${Y(o.y + 0.25)}"><s font="3" size="10" face="0"${ci(o.col)}>+</s></t>`;
            else {
                const lines = String(o.s).split('\n'), j = o.al === 'c' ? 'Center' : o.al === 'r' ? 'Right' : '';
                body += `<t id="${nid()}" p="${X(o.x)} ${Y(o.y)}"${j ? ` Justification="${j}" CaptionJustification="${j}"` : ''}>${lines.map((l, k) => runsXML(l + (k < lines.length - 1 ? '\n' : ''), o.raw, ci(o.col))).join('')}</t>`;
            }
        });
        const table = ['<color r="1" g="1" b="1"/>', '<color r="0" g="0" b="0"/>'].concat(used.map(c => `<color r="${(parseInt(c.slice(1, 3), 16) / 255).toFixed(3)}" g="${(parseInt(c.slice(3, 5), 16) / 255).toFixed(3)}" b="${(parseInt(c.slice(5, 7), 16) / 255).toFixed(3)}"/>`)).join('');
        return `<?xml version="1.0" encoding="UTF-8" ?>\n<!DOCTYPE CDXML SYSTEM "http://www.cambridgesoft.com/xml/cdxml.dtd" >\n<CDXML CreationProgram="LogiDFT" BondLength="${U}" LabelFont="3" LabelSize="10" CaptionFont="3" CaptionSize="10" LineWidth="0.6" BoldWidth="2"><colortable>${table}</colortable><fonttable><font id="3" charset="iso-8859-1" name="Arial"/></fonttable><page id="${nid()}">${body}</page></CDXML>\n`;
    }

    // ------------------------------------------------------------------ reading the scheme: roles and reaction table
    const SOLVENTS = ['toluene', 'benzene', 'THF', '2-MeTHF', 'CH2Cl2', 'DCM', 'CHCl3', 'MeCN', 'DMF', 'DMA', 'DMAc', 'DMSO', 'NMP', '1,4-dioxane', 'dioxane', 'DCE', '1,2-DCE', 'MeOH', 'EtOH', 'iPrOH', 'tBuOH', 'EtOAc', 'Et2O', 'MTBE', 'acetone', 'HFIP', 'TFE', 'PhCF3', 'DMC', 'water', 'H2O', 'hexane', 'hexanes', 'pentane', 'heptane', 'xylene', 'mesitylene', 'PhCl', 'AcOH', 'TFA', 'pyridine', 'CCl4', 'DME', 'CPME', 'sulfolane'];
    const isSolvent = s => s.split(/\s*[/:]\s*/).every(p => SOLVENTS.some(x => x.toLowerCase() === p.toLowerCase()));
    const plainText = s => String(s || '').replace(/[_^]\{([^}]*)\}/g, '$1').replace(/\*\*/g, '');
    /** Splits on commas, semicolons and line breaks outside brackets. */
    function items(s) {
        const out = []; let depth = 0, cur = '';
        for (const ch of s) {
            if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth = Math.max(0, depth - 1);
            if (depth === 0 && /[,;\n]/.test(ch)) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += ch;
        }
        if (cur.trim()) out.push(cur.trim());
        return out;
    }
    const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
    /** One item of the conditions: what it is and what it fills. */
    function classify(it) {
        const s = plainText(it).trim(), low = s.toLowerCase();
        let m;
        if (/^(rt|r\.t\.|room temp(erature)?|ambient temp(erature)?)$/i.test(s)) return { kind: 'temp', temp: 'rt', text: s };
        if ((m = /^(-?\d+(?:\.\d+)?)\s*°?\s*C$/.exec(s)) || (m = /^(?:−|–)(\d+(?:\.\d+)?)\s*°?\s*C$/.exec(s))) return { kind: 'temp', temp: /^[−–]/.test(s) ? '-' + m[1] : m[1], text: s };
        if (/^\d+(?:\.\d+)?\s*(h|hr|hrs|min|d|days?|hours?|minutes?)$/i.test(s)) return { kind: 'time', time: s, text: s };
        if ((m = /\b(\d{3})\s*nm\b/.exec(s))) return { kind: 'light', light: m[1], text: s };
        if (/\bLEDs?\b|\bhν\b|\bhv\b|irradiat|\blight\b|\blamp\b/i.test(s)) return { kind: 'light', light: s, text: s };
        if ((m = /^(N2|N₂|Ar|argon|nitrogen|air|O2|O₂)(\s*\(?\d*\s*(atm|bar)?\)?)?(\s*atm(osphere)?)?$/i.exec(s))) { const g = m[1].toLowerCase(); return { kind: 'atm', atm: /^n/.test(g) ? 'N2' : /^ar/.test(g) ? 'Ar' : /^air/.test(g) ? 'air' : '', text: s }; }
        if ((m = /^(\d*\.?\d+)\s*M$/.exec(s))) return { kind: 'conc', conc: m[1], text: s };
        const par = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(s), name = (par ? par[1] : s).trim(), inside = par ? par[2] : '';
        if (name && isSolvent(name)) { const c = /(\d*\.?\d+)\s*M\b/.exec(inside); const v = /(\d*\.?\d+)\s*mL\b/.exec(inside); const ratio = /^\s*\d+(?:\.\d+)?\s*:\s*\d+(?:\.\d+)?(?:\s*:\s*\d+(?:\.\d+)?)?\s*$/.test(inside) ? ` (${inside.trim()})` : ''; return { kind: 'solvent', solvent: name + ratio, conc: c ? c[1] : '', vol: v ? v[1] : '', text: s }; }
        let equiv = '';
        if ((m = /(\d*\.?\d+)\s*mol\s*%/i.exec(inside || s))) equiv = String(Math.round(num(m[1]) * 10) / 1000);
        else if ((m = /(\d*\.?\d+)\s*equiv/i.exec(inside || s))) equiv = m[1];
        if (!name || low === '+') return null;
        return { kind: 'reagent', name: par && /mol\s*%|equiv/i.test(inside) ? name : (equiv ? name.replace(/\s*\d*\.?\d+\s*(mol\s*%|equiv\.?)/i, '').trim() : s), equiv, text: s };
    }
    /**
     * What the scheme says: structures (with formula, MW, compound number, equiv, yield) by side of the main arrow,
     * and the text above / below it read as reagents, solvent, temperature, time, light and atmosphere.
     */
    function readScheme(m, P, overrides) {
        overrides = overrides || {};
        const out = { items: [], arrow: null };
        const nb = m.atoms.map(() => []); m.bonds.forEach(b => { nb[b.a].push(b.b); nb[b.b].push(b.a); });
        const comps = [], seen = new Set();
        m.atoms.forEach((a, i) => { if (seen.has(i)) return; const c = []; const st = [i]; seen.add(i); while (st.length) { const k = st.pop(); c.push(k); nb[k].forEach(j => { if (!seen.has(j)) { seen.add(j); st.push(j); } }); } comps.push(c); });
        const arrows = (m.objs || []).filter(o => o.t === 'arrow').sort((p, q) => Math.hypot(q.x2 - q.x1, q.y2 - q.y1) - Math.hypot(p.x2 - p.x1, p.y2 - p.y1));
        const A = arrows[0] || null; out.arrow = A;
        const L = A ? Math.hypot(A.x2 - A.x1, A.y2 - A.y1) || 1 : 1, ux = A ? (A.x2 - A.x1) / L : 1, uy = A ? (A.y2 - A.y1) / L : 0;
        const along = (x, y) => A ? ((x - A.x1) * ux + (y - A.y1) * uy) / L : 0;
        const across = (x, y) => A ? ((x - A.x1) * uy - (y - A.y1) * ux) : 0;   // > 0 below a left-to-right arrow (y down)
        const texts = (m.objs || []).filter(o => o.t === 'text').map(o => ({ o, s: plainText(o.s), used: false }));
        const structs = comps.map(c => {
            let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; c.forEach(i => { const a = m.atoms[i]; x0 = Math.min(x0, a.x); x1 = Math.max(x1, a.x); y0 = Math.min(y0, a.y); y1 = Math.max(y1, a.y); });
            const f = formulaInfo(m, new Set(c));
            return { atoms: c, box: [x0, y0, x1, y1], cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, formula: f.formula, mw: f.mw, unknown: f.unknown };
        }).filter(s => s.formula);
        // captions: text under (or beside) a structure: compound number, equiv, yield
        structs.forEach(s => {
            texts.forEach(t => {
                if (t.used) return;
                const w = Math.max(...t.s.split('\n').map(l => l.length)) * 0.34 * (t.o.size || 1);
                const tx = t.o.al === 'l' ? t.o.x + w / 2 : t.o.al === 'r' ? t.o.x - w / 2 : t.o.x, ty = t.o.y;
                const inZone = A && along(tx, ty) >= -0.05 && along(tx, ty) <= 1.05 && Math.abs(across(tx, ty)) < 5;
                if (tx > s.box[0] - 1.2 && tx < s.box[2] + 1.2 && ty > s.box[3] - 0.2 && ty < s.box[3] + 3.2 && !inZone) {
                    t.used = true; s.caption = (s.caption ? s.caption + ' ' : '') + t.s;
                }
            });
            const cap = s.caption || '';
            const ids = (P && P.compounds || []).map(c => c.id);
            const tok = cap.split(/[\s,;()]+/).filter(Boolean);
            s.id = tok.find(x => ids.includes(x)) || (tok.find(x => /^\d+[a-z]{0,2}$/.test(x)) || '');
            s.known = !!s.id && ids.includes(s.id);
            let mm;
            if ((mm = /(\d*\.?\d+)\s*equiv/i.exec(cap))) s.equiv = mm[1];
            else if ((mm = /(\d*\.?\d+)\s*mol\s*%/i.exec(cap))) s.equiv = String(Math.round(num(mm[1]) * 10) / 1000);
            if ((mm = /(\d+(?:\.\d+)?)\s*%(?!\s*ee)(?!\s*\w*\s*mol)/i.exec(cap)) && !/mol\s*%/i.test(cap)) s.yield = mm[1];
        });
        const role0 = s => {
            if (!A) return 'structure';
            const t = along(s.cx, s.cy);
            if (t < 0) return 'reactant'; if (t > 1) return 'product';
            return 'reagent';
        };
        structs.forEach(s => {
            const key = 's:' + s.cx.toFixed(1) + ',' + s.cy.toFixed(1);
            const role = overrides[key] || role0(s);
            out.items.push({ key, type: 'structure', role, label: s.id || s.formula, formula: s.formula, mw: s.mw, id: s.id, known: s.known, equiv: s.equiv || '', yield: s.yield || '', caption: s.caption || '', unknown: s.unknown });
        });
        if (A) {
            texts.forEach(t => {
                if (t.used) return;
                const w = Math.max(...t.s.split('\n').map(l => l.length)) * 0.34 * (t.o.size || 1);
                const tx = t.o.al === 'l' ? t.o.x + w / 2 : t.o.al === 'r' ? t.o.x - w / 2 : t.o.x;
                const along0 = along(tx, t.o.y), acr = across(tx, t.o.y);
                if (along0 < -0.15 || along0 > 1.15 || Math.abs(acr) > 5) return;
                items(t.s).forEach(it => {
                    const c = classify(it); if (!c) return;
                    const key = 't:' + it;
                    const role = overrides[key] || (c.kind === 'reagent' ? (num(c.equiv) !== null && num(c.equiv) < 0.5 ? 'catalyst' : 'reagent') : c.kind === 'solvent' ? 'solvent' : 'conditions');
                    out.items.push(Object.assign({ key, type: 'text', role, label: c.text }, c));
                });
            });
        }
        return out;
    }
    /** The reaction table fields the scheme gives (only those it gives). */
    function toReaction(R) {
        const rows = [], fx = {};
        const reactants = R.items.filter(x => x.role === 'reactant').sort((p, q) => (num(p.equiv) || 1) - (num(q.equiv) || 1));
        const lim = reactants.find(x => !x.equiv || num(x.equiv) === 1) || reactants[0];
        const row = (x, eq) => ({ name: x.id || x.formula, equiv: eq, mw: x.known ? '' : (x.mw ? x.mw.toFixed(2) : '') });
        if (lim) rows.push(row(lim, lim.equiv || '1.0'));
        reactants.filter(x => x !== lim).forEach(x => rows.push(row(x, x.equiv || '')));
        R.items.filter(x => x.role === 'reagent' || x.role === 'catalyst').forEach(x => {
            if (x.type === 'structure') rows.push(row(x, x.equiv || ''));
            else rows.push({ name: x.name || x.label, equiv: x.equiv || '', mw: '' });
        });
        R.items.filter(x => x.type === 'text').forEach(x => {
            if (x.role === 'solvent' || x.kind === 'solvent') { if (x.solvent) fx.solvent = x.solvent; if (x.conc) fx.conc = x.conc; if (x.vol) fx.vol = x.vol; }
            if (x.role === 'ignore') return;
            if (x.kind === 'temp') fx.temp = x.temp; if (x.kind === 'time') fx.time = x.time; if (x.kind === 'light') fx.light = x.light;
            if (x.kind === 'atm' && x.atm) fx.atm = x.atm; if (x.kind === 'conc') fx.conc = x.conc;
        });
        const prod = R.items.find(x => x.role === 'product');
        return { rows: rows.map(r => Object.assign({ conc: '', amount: '' }, r)), fields: fx, product: prod ? { id: prod.id, yield: prod.yield } : null };
    }

    // ------------------------------------------------------------------ the dialog
    const S = { dlg: null, sk: null, opts: null, over: {}, R: null, timer: 0, size: { unit: '%', w: 100, h: 100, lock: true } };
    const ROLES = [['reactant', 'starting material'], ['reagent', 'reagent'], ['catalyst', 'catalyst'], ['solvent', 'solvent'], ['conditions', 'conditions'], ['product', 'product'], ['ignore', 'not in the table']];
    const NEW_TOOLS = [
        ['arrow', 'Reaction arrow: drag from tail to head (15° steps; Shift: any angle). A click makes a standard arrow', '<path d="M3 12h16M14 7l5 5-5 5"/>'],
        ['plus', 'Plus sign: click to place it', '<path d="M12 5v14M5 12h14"/>'],
        ['text', 'Text: click to type (conditions, compound numbers, yields). Numbers after a letter become subscripts (CH2Cl2); **3a** is bold. Enter keeps it, Shift+Enter starts a new line. Double-click a text to edit it', '<path d="M5 6h14M12 6v13M9 19h6"/>'],
        ['label', 'Label: click the end of a bond and type a group (CO2Me, OTBS, NHBoc …); it is counted in the formula', null]
    ];
    function build() {
        const kit = SIW.draw.kit, src = kit.ensure();
        const d = doc.createElement('dialog');
        d.className = 'dlg sw-draw sw-scheme'; d.id = 'swSchemeDlg'; d.setAttribute('aria-label', 'Draw a Scheme');
        const tools = $('#swdTools', src).innerHTML.replace(/id="swd/g, 'id="sws');
        const bph = $('.swd-bph', src).innerHTML;
        const sel = $('#swdSelBar', src).innerHTML.replace(/id="swd/g, 'id="sws');
        const sw = c => `<button type="button" class="bi sws-sw" data-sws="col" data-c="${c}" title="Colour ${c}" aria-label="Colour ${c}"><span style="background:${c}"></span></button>`;
        d.innerHTML = `<div class="swd-h"><h3>Draw a Scheme</h3><span class="swd-for" id="swsFor"></span><button type="button" class="swd-x" data-swd="close" aria-label="Close">×</button></div>
<div class="swd-b">
 <div class="swd-l">
  <div class="swd-search"><div class="swd-seg" role="group" aria-label="Search by">${[['name', 'Name'], ['cas', 'CAS No.'], ['smiles', 'SMILES']].map(([k, l]) => `<button type="button" data-sws="kind" data-k="${k}"${k === 'name' ? ' class="on"' : ''}>${l}</button>`).join('')}</div>
   <input id="swsQ" type="search" autocomplete="off" spellcheck="false" aria-label="Name, CAS number or SMILES of a structure to add from PubChem" placeholder="add a structure from PubChem (placed on the drawing)">
   <button type="button" class="sw-bt pri" data-sws="search">Search PubChem</button></div>
  <div class="bph swd-bph">${bph}</div>
  <div class="bpal swd-pal" id="swsTools">${tools}</div>
  <div class="swd-cv"><canvas id="swsCanvas" aria-label="Scheme drawing"></canvas>
   <div class="bselbar" id="swsSelBar" hidden role="toolbar" aria-label="Selection">${sel}</div>
   <p class="swd-hint"><b>From ChemDraw:</b> select the scheme, Edit ▸ Copy As ▸ CDXML Text (or MOL Text), then Ctrl+V here. <b>To ChemDraw:</b> Ctrl+C here (nothing selected = all), Ctrl+V in ChemDraw. <b>Colour:</b> select (lasso, double-click = a whole structure), then a colour.</p></div>
 </div>
 <div class="swd-r">
  <div class="swd-sec">Read from the Scheme</div>
  <div id="swsRead"></div>
  <div class="swd-sec">Size in the SI</div>
  <div class="sw-psize" id="swsSize"></div>
  <p class="swd-empty" id="swsSizeNote"></p>
 </div>
</div>
<div class="swd-f"><span class="swd-msg" id="swsMsg" aria-live="polite"></span><button type="button" class="sw-bt" data-swd="close">Cancel</button><button type="button" class="sw-bt" data-sws="open">Open .cdxml / .mol…</button><button type="button" class="sw-bt" data-sws="copy">Copy for ChemDraw</button><button type="button" class="sw-bt" data-sws="save">Save as .cdxml</button><button type="button" class="sw-bt" data-sws="fill" id="swsFill">Fill Reaction Table</button><button type="button" class="sw-bt pri" data-sws="insert" id="swsInsert">Insert into SI</button></div>`;
        doc.body.appendChild(d);
        // the scheme tools, in the same style, at the end of the first row
        const row = $('#swsTools .brow', d);
        row.insertAdjacentHTML('beforeend', '<span class="bsep"></span>' + NEW_TOOLS.map(t => `<button type="button" class="bt2" data-swd="tool" data-t="${t[0]}" title="${esc(t[1])}" aria-label="${esc(t[1])}">${t[2] ? `<svg class="ic" viewBox="0 0 24 24">${t[2]}</svg>` : '<b class="sws-r">R</b>'}</button>`).join(''));
        // the selection bar: a typed angle and colours next to the existing buttons
        const bar = $('#swsSelBar', d), rotr = bar.querySelector('[data-swd=sel-rotr]');
        rotr.insertAdjacentHTML('afterend', `<span class="sws-grp"><button type="button" class="bi" data-sws="rot" data-dir="-1" title="Rotate anticlockwise by the angle">↺</button><input type="number" id="swsDeg" value="30" min="-360" max="360" step="1" aria-label="Angle in degrees">°<button type="button" class="bi" data-sws="rot" data-dir="1" title="Rotate clockwise by the angle">↻</button></span>`);
        bar.querySelector('[data-swd=sel-del]').insertAdjacentHTML('beforebegin', `<span class="sws-grp"><span class="sws-lt">Colour</span><button type="button" class="bi sws-sw" data-sws="col" data-c="" title="Default (black in the SI)" aria-label="Default colour"><span class="def"></span></button>${COLOURS.map(sw).join('')}<label class="bi sws-cus" title="Any colour">Custom…<input type="color" id="swsCustom" value="#0ea5e9" aria-label="Custom colour"></label></span>`);
        d.addEventListener('click', onClick);
        d.addEventListener('change', e => {
            if (e.target.id === 'swsRing') pickTool('ring'); else if (e.target.id === 'swsGroup') pickTool('group');
            else if (e.target.id === 'swsCustom') { if (S.sk.setColour(e.target.value)) say(''); }
            else if (e.target.matches('[data-role]')) { S.over[e.target.dataset.role] = e.target.value; renderRead(); }
            else if (e.target.matches('[data-sz]')) sizeInput(e.target, true);
        });
        d.addEventListener('input', e => { if (e.target.matches('[data-sz]') && e.target.type === 'number') sizeInput(e.target, false); });
        d.addEventListener('paste', e => { if (S.sk && e.target === S.sk.cv) S.sk.handlePaste(e); });
        $('#swsQ', d).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
        d.addEventListener('keydown', e => {
            if (!(e.ctrlKey || e.metaKey) || e.defaultPrevented || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
            const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); if (e.shiftKey) S.sk.redo(); else S.sk.undo(); } else if (k === 'y') { e.preventDefault(); S.sk.redo(); }
        });
        S.dlg = d;
        S.sk = new SchemeSketcher($('#swsCanvas', d), {
            onChange: () => { clearTimeout(S.timer); S.timer = setTimeout(renderRead, 120); },
            onSelect: (n, k) => { const b = $('#swsSelBar', d); if (!b) return; b.hidden = !(n + k); $('#swsSelN', d).textContent = [n ? n + (n === 1 ? ' atom' : ' atoms') : '', k ? k + (k === 1 ? ' object' : ' objects') : ''].filter(Boolean).join(', ') + ' selected'; },
            onPasted: r => say(r.mol ? `Pasted ${r.mol.atoms.length} atoms${r.mol.objs && r.mol.objs.length ? ` and ${r.mol.objs.length} arrows / texts` : ''}${r.mol.ignored ? ` (${r.mol.ignored} other ChemDraw objects left out)` : ''}.` : r.error ? 'Could not paste: ' + r.error.message : r.image ? 'Only a picture came from the clipboard. In ChemDraw use Edit ▸ Copy As ▸ CDXML Text (or MOL Text) for an editable scheme, or add the picture with + Picture….' : 'The clipboard holds no structure as text.', !r.mol),
            say
        });
    }
    function say(t, bad) { const m = $('#swsMsg', S.dlg); m.textContent = t || ''; m.classList.toggle('bad', !!bad); }
    function pickTool(t, el) {
        const d = S.dlg, kit = SIW.draw.kit;
        d.querySelectorAll('#swsTools .bt2.on').forEach(b => b.classList.remove('on'));
        let btn;
        if (t === 'atom') { S.sk.setTool('atom', { element: el }); btn = d.querySelector(`#swsTools [data-swd=el][data-el="${el}"]`) || $('#swsPtBtn', d); }
        else if (t === 'ring') { const r = kit.RINGS[Number($('#swsRing', d).value) || 0]; S.sk.setTool('ring', { ringN: r[0], arom: !!r[2] }); btn = d.querySelector('#swsTools [data-swd=ring]'); }
        else if (t === 'group') { const sm = kit.groupSmiles($('#swsGroup', d).value); if (!sm) return; S.sk.setTool('group', { group: sm }); btn = d.querySelector('#swsTools [data-swd=group]'); }
        else { S.sk.setTool(t); btn = d.querySelector(`#swsTools [data-swd=tool][data-t="${t}"]`); }
        if (btn) btn.classList.add('on');
        S.sk.draw();
    }
    function showPT() {
        let p = $('#swsPtDlg');
        if (!p) {
            p = doc.createElement('dialog'); p.id = 'swsPtDlg'; p.className = 'dlg bpt';
            p.innerHTML = `<h3>Periodic table</h3><p class="dlg-p bpt-sub">Pick an element, then click or drag on the drawing.</p><div class="bptgrid" role="grid" aria-label="Periodic table">${SIW.draw.kit.ptGrid()}</div><div class="dlg-btns"><span class="grow"></span><button type="button" class="btn" data-ptclose="1">Close</button></div>`;
            doc.body.appendChild(p);
            p.addEventListener('click', e => { if (e.target.closest('[data-ptclose]')) { p.close(); return; } const b = e.target.closest('[data-pt]'); if (!b || b.disabled) return; pickTool('atom', b.dataset.pt); p.close(); S.sk.cv.focus(); });
        }
        if (p.showModal) p.showModal(); else p.setAttribute('open', '');
    }
    let kind = 'name';
    async function search() {
        const q = $('#swsQ', S.dlg).value.trim(); if (!q) { $('#swsQ', S.dlg).focus(); return; }
        const kit = SIW.draw.kit;
        if (kind === 'cas' && !SIW.draw.isCAS(q)) { say('That is not a valid CAS number.', true); return; }
        say('Searching PubChem…');
        try {
            const cids = await kit.findCids(kind === 'smiles' ? 'smiles' : 'name', q);
            if (!cids.length) { say(`PubChem has nothing for "${q}".`, true); return; }
            const [mol, props] = await Promise.all([kit.sdf2d(cids[0]), kit.properties([cids[0]])]);
            if (!mol) { say('PubChem sent no structure.', true); return; }
            S.sk.addFragment(Object.assign(mol, { objs: [] }));
            say(`Added ${(props[0] && props[0].title) || 'CID ' + cids[0]} from PubChem.`);
        } catch (e) { say(e.message, true); }
    }
    function renderRead() {
        if (!S.dlg) return;
        const box = $('#swsRead', S.dlg), P = S.opts && S.opts.P;
        const R = readScheme(S.sk.mol, P, S.over); S.R = R;
        const rx = toReaction(R);
        if (!R.items.length) { box.innerHTML = '<p class="swd-empty">Draw the structures, an arrow and the conditions (Text tool), or paste a scheme from ChemDraw.</p>'; refresh(rx); return; }
        const amount = x => x.type === 'structure' ? (x.role === 'product' ? (x.yield ? x.yield + '%' : '') : x.equiv ? (num(x.equiv) < 0.5 ? Math.round(num(x.equiv) * 1000) / 10 + ' mol %' : x.equiv + ' equiv') : '') : x.equiv ? (num(x.equiv) < 0.5 ? Math.round(num(x.equiv) * 1000) / 10 + ' mol %' : x.equiv + ' equiv') : '';
        const sub = f => esc(f).replace(/(\d+)/g, '<sub>$1</sub>');
        box.innerHTML = `<table class="sws-tab"><tr><th>Structure / text</th><th>Role</th><th>Amount</th></tr>${R.items.map(x => `<tr><td>${x.type === 'structure' ? `${x.id ? `<b>${esc(x.id)}</b> ` : ''}${sub(x.formula)}${x.unknown && x.unknown.length ? ` <span class="bad" title="Not counted: ${esc(x.unknown.join(', '))}">*</span>` : ''}` : esc(x.label)}</td>
            <td><select data-role="${esc(x.key)}" aria-label="Role of ${esc(x.label)}">${ROLES.map(([v, l]) => `<option value="${v}"${x.role === v ? ' selected' : ''}>${l}</option>`).join('')}</select></td><td>${esc(amount(x))}</td></tr>`).join('')}</table>
            <p class="swd-empty">${R.arrow ? 'Roles are guessed from where things sit (left of the arrow, above or below it, right of it); change any with its menu.' : 'Draw a reaction arrow so the roles can be read.'}${R.items.some(x => x.unknown && x.unknown.length) ? ' * a label that is not a known group is not counted in the formula.' : ''}</p>`;
        refresh(rx);
    }
    function refresh(rx) {
        const f = $('#swsFill', S.dlg), c = S.opts && S.opts.compound;
        f.hidden = !c; f.disabled = !c || !(rx.rows.length || Object.keys(rx.fields).length);
        f.title = c ? `Put the reagents, solvent and conditions into the reaction table of ${c.id || 'this compound'}` : '';
        $('#swsInsert', S.dlg).disabled = !S.sk.mol.atoms.length && !S.sk.O().length;
        renderSize();
    }
    // size in the SI: % of the drawing's own size (one bond = 14.4 pt) or px, aspect ratio locked or not
    function own() { try { const [x0, y0, x1, y1] = S.sk.extent(); return [(x1 - x0 + 1) * PT_PER_UNIT, (y1 - y0 + 1) * PT_PER_UNIT]; } catch (e) { return [100, 100]; } }
    function renderSize() {
        const z = S.size, box = $('#swsSize', S.dlg); if (!box || box.contains(doc.activeElement)) return;
        box.innerHTML = `<label><span class="lt">W</span><input type="number" min="1" step="any" data-sz="w" value="${z.w}" aria-label="Width"></label><button type="button" class="sw-bt sm sw-lock${z.lock ? ' on' : ''}" data-sws="lock" aria-pressed="${z.lock}" title="Lock the aspect ratio">${z.lock ? '🔒' : '🔓'}</button><label><span class="lt">H</span><input type="number" min="1" step="any" data-sz="h" value="${z.h}" aria-label="Height"></label><select data-sz="unit" aria-label="Unit"><option value="%"${z.unit === '%' ? ' selected' : ''}>%</option><option value="px"${z.unit === 'px' ? ' selected' : ''}>px</option></select><button type="button" class="sw-bt sm" data-sws="size0">Reset</button>`;
        const [w, h] = own();
        $('#swsSizeNote', S.dlg).textContent = `Own size about ${Math.round(w)} × ${Math.round(h)} px (one bond = 14.4 px, as ChemDraw's ACS style). Wider than the text, it is scaled to the text width.`;
    }
    function sizeInput(t, rerender) {
        const z = S.size, k = t.dataset.sz, [w0, h0] = own();
        if (k === 'unit') {
            const pw = z.unit === '%' ? w0 * z.w / 100 : z.w, ph = z.unit === '%' ? h0 * z.h / 100 : z.h;
            z.unit = t.value; z.w = z.unit === '%' ? Math.round(pw / w0 * 1000) / 10 : Math.round(pw); z.h = z.unit === '%' ? Math.round(ph / h0 * 1000) / 10 : Math.round(ph);
            renderSize(); return;
        }
        const v = Number(t.value); if (!(v > 0)) return;
        z[k] = v;
        if (z.lock) {
            const o = k === 'w' ? 'h' : 'w';
            z[o] = z.unit === '%' ? v : Math.round(k === 'w' ? v * h0 / w0 : v * w0 / h0);
            const inp = S.dlg.querySelector(`[data-sz="${o}"]`); if (inp) inp.value = z[o];
        }
        if (rerender) renderSize();
    }
    function download(name, text, type) {
        const a = doc.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; doc.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    function openFile() {
        const inp = doc.createElement('input'); inp.type = 'file'; inp.accept = '.cdxml,.mol,.sdf,.smi,.txt';
        inp.onchange = async () => {
            const f = inp.files[0]; if (!f) return;
            if (f.size > 4e6) { say('The file is too large.', true); return; }
            try { const m = readAny(await f.text()); if (!m || (!m.atoms.length && !m.objs.length)) { say('No structure or scheme in this file. A .cdx (binary) file must be saved as .cdxml in ChemDraw first.', true); return; } S.sk.addFragment(m); say(`Opened ${f.name}${m.ignored ? ` (${m.ignored} other ChemDraw objects left out)` : ''}.`); }
            catch (e) { say(e.message, true); }
        };
        inp.click();
    }
    async function insert() {
        let pic; try { pic = S.sk.picture(); } catch (e) { say(e.message, true); return; }
        if (!pic) { say('Draw something first.', true); return; }
        const blob = await new Promise(r => pic.canvas.toBlob(r, 'image/png'));
        if (!blob) { say('Could not make the picture.', true); return; }
        const z = S.size, data = cleanScheme(clone(S.sk.mol));
        const size = { unit: z.unit, lock: z.lock };
        if (z.unit === '%' ? (z.w !== 100 || z.h !== 100) : true) { size.dw = z.unit === '%' ? pic.w * z.w / 100 : z.w; size.dh = z.unit === '%' ? pic.h * z.h / 100 : z.h; }
        const ok = S.opts.onInsert && await S.opts.onInsert({ blob, w: pic.w, h: pic.h, scheme: data, size });
        if (ok !== false) S.dlg.close();
    }
    function fill() {
        const c = S.opts.compound; if (!c || !S.R) return;
        const rx = toReaction(S.R);
        if (S.opts.onFill && S.opts.onFill(rx) !== false) say(`Reaction table of ${c.id || 'the compound'} filled: ${rx.rows.length} row${rx.rows.length === 1 ? '' : 's'}${Object.keys(rx.fields).length ? ', ' + Object.keys(rx.fields).join(', ') : ''}.`);
    }
    function onClick(e) {
        const t = e.target.closest('[data-swd],[data-sws]'); if (!t) return;
        const a = t.dataset.sws, b = t.dataset.swd;
        if (b === 'close') { S.dlg.close(); return; }
        if (b === 'tool') { pickTool(t.dataset.t); return; }
        if (b === 'el') { pickTool('atom', t.dataset.el); return; }
        if (b === 'pt') { showPT(); return; }
        if (b === 'ring' || b === 'group') { pickTool(b); return; }
        if (b === 'undo') { S.sk.undo(); return; }
        if (b === 'redo') { S.sk.redo(); return; }
        if (b === 'clear') { S.sk.clear(); return; }
        if (b === 'fit') { S.sk.fit(); S.sk.draw(); return; }
        if (b === 'clean') { if (!S.sk.mol.atoms.length) return; const m = clone(S.sk.mol); NS.layout2D(m, { keep: true }); S.sk.setMol(m, { keepHistory: true, fit: false }); return; }
        if (b && /^sel-/.test(b)) { ({ 'sel-dup': () => S.sk.duplicateSel(), 'sel-fliph': () => S.sk.flipSel('h'), 'sel-flipv': () => S.sk.flipSel('v'), 'sel-rotl': () => S.sk.rotateSel(-15), 'sel-rotr': () => S.sk.rotateSel(15), 'sel-del': () => S.sk.deleteSel(), 'sel-none': () => S.sk.clearSel() }[b] || (() => {}))(); return; }
        if (a === 'kind') { kind = t.dataset.k; S.dlg.querySelectorAll('[data-sws=kind]').forEach(x => x.classList.toggle('on', x === t)); $('#swsQ', S.dlg).focus(); return; }
        if (a === 'search') { search(); return; }
        if (a === 'rot') { const v = Number($('#swsDeg', S.dlg).value); if (Number.isFinite(v) && v) S.sk.rotateSel(v * Number(t.dataset.dir)); return; }
        if (a === 'col') { S.sk.setColour(t.dataset.c || null); return; }
        if (a === 'open') { openFile(); return; }
        if (a === 'copy') {
            const part = S.sk.hasSel() ? S.sk.part() : S.sk.part(true);
            if (!part.atoms.length && !part.objs.length) { say('Draw something first.', true); return; }
            const text = toCDXML(part);
            if (root.navigator.clipboard && root.navigator.clipboard.writeText) root.navigator.clipboard.writeText(text).then(() => say(`Copied ${S.sk.hasSel() ? 'the selection' : 'the scheme'} as CDXML: paste it into ChemDraw with Ctrl+V.`), () => say('The browser did not allow copying. Use Ctrl+C on the drawing, or Save as .cdxml.', true));
            else say('The browser did not allow copying. Use Ctrl+C on the drawing, or Save as .cdxml.', true);
            return;
        }
        if (a === 'save') { if (!S.sk.mol.atoms.length && !S.sk.O().length) { say('Draw something first.', true); return; } download((S.opts.fileName || 'scheme') + '.cdxml', toCDXML(S.sk.part(true)), 'chemical/x-cdxml'); return; }
        if (a === 'fill') { fill(); return; }
        if (a === 'insert') { insert(); return; }
        if (a === 'lock') { S.size.lock = !S.size.lock; renderSize(); return; }
        if (a === 'size0') { S.size = { unit: S.size.unit, w: 100, h: 100, lock: true }; if (S.size.unit === 'px') { const [w, h] = own(); S.size.w = Math.round(w); S.size.h = Math.round(h); } renderSize(); }
    }
    /**
     * opts: { label (title chip), P (the project, for compound numbers), compound (to fill its reaction table),
     *         scheme (a saved drawing), size ({unit, w, h, lock}), editing (true: "Update in SI"), fileName,
     *         onInsert({blob, w, h, scheme, size}) -> false keeps the dialog open, onFill(reaction) -> false when not filled }
     */
    function open(opts) {
        if (!SIW.draw || !SIW.draw.kit) return false;
        if (!S.dlg) build();
        S.opts = opts || {}; S.over = {};
        S.size = Object.assign({ unit: '%', w: 100, h: 100, lock: true }, S.opts.size || {});
        const d = S.dlg;
        $('#swsFor', d).textContent = S.opts.label || '';
        $('#swsInsert', d).textContent = S.opts.editing ? 'Update in SI' : 'Insert into SI';
        say('');
        if (d.showModal) d.showModal(); else d.setAttribute('open', '');
        S.sk.setTheme(doc.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
        S.sk.resize();
        const m = cleanScheme(S.opts.scheme);
        S.sk.setMol(m || { atoms: [], bonds: [], objs: [] });
        pickTool('bond');
        renderRead();
        S.sk.cv.focus();
        return true;
    }

    SIW.scheme = { open, cleanScheme, readCDXML, toCDXML, readAny, readScheme, toReaction, classify, runs, labelParts, formulaInfo, SchemeSketcher, _state: S };
})(typeof window !== 'undefined' ? window : globalThis);
