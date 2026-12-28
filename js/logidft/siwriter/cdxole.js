/*
 * LogiDFT SI Writer - write a drawn scheme as a binary ChemDraw CDX inside an OLE compound file,
 * so "Insert into SI" can embed it in the Word document as a ChemDraw object that opens on double-click.
 *
 * The CDX format is implemented from its PUBLIC specification (object/property tag stream: VjCD0100 header,
 * Document > Page > Fragment > Node/Bond, Text and Graphic objects). No ChemDraw code or binaries are used.
 * The OLE compound file (MS-CFB) carries ChemDraw's fixed, published OLE identifiers (class id and the
 * \x01CompObj / \x01Ole / \x03ObjInfo streams) so Word recognises it as a ChemDraw Document; those few
 * identifier bytes are the same in every ChemDraw object and are not anyone's chemistry.
 *
 * v1 scope: atoms, bonds (order + wedge/hash/bold/dash/wavy display), atom group labels, text / plus,
 * reaction and plain arrows. Monochrome. Everything is laid out from the same coordinates as toCDXML.
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT || (root.LogiDFT = {}), SIW = NS.SIW || (NS.SIW = {});
    const C = NS.chem;

    // ---- little-endian byte writer -------------------------------------------------
    function Buf() { this.a = []; }
    Buf.prototype.u8 = function (v) { this.a.push(v & 0xff); return this; };
    Buf.prototype.u16 = function (v) { this.a.push(v & 0xff, (v >>> 8) & 0xff); return this; };
    Buf.prototype.u32 = function (v) { v >>>= 0; this.a.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff); return this; };
    Buf.prototype.i32 = function (v) { return this.u32(v | 0); };
    Buf.prototype.raw = function (arr) { for (let i = 0; i < arr.length; i++) this.a.push(arr[i] & 0xff); return this; };
    Buf.prototype.latin1 = function (s) { s = String(s); for (let i = 0; i < s.length; i++) this.a.push(s.charCodeAt(i) & 0xff); return this; };
    Buf.prototype.bytes = function () { return Uint8Array.from(this.a); };
    Buf.prototype.len = function () { return this.a.length; };

    // ---- CDX object / property tags (public format constants) ----------------------
    const O_DOC = 0x8000, O_PAGE = 0x8001, O_FRAG = 0x8003, O_NODE = 0x8004, O_BOND = 0x8005, O_TEXT = 0x8006, O_GRAPHIC = 0x8007;
    const PR = {
        FontTable: 0x0100, pos2d: 0x0200, BoundingBox: 0x0204, Head3D: 0x0C01, Tail3D: 0x0C04,   // Tail3D/Head3D for arrows
        ColorTable: 0x0300, NodeType: 0x0400, Element: 0x0402, Charge: 0x0421,
        BondOrder: 0x0600, BondDisplay: 0x0601, BondBegin: 0x0604, BondEnd: 0x0605,
        Text: 0x0700, Justification: 0x0701, GraphicType: 0x0A00, ArrowType: 0x0A20, LineType: 0x0A01
    };
    // CDX stores coordinates as 32-bit fixed point: value = points * 65536. 2DPosition is (y, x).
    const K = 65536;
    const prop = (buf, tag, dataBuf) => { const d = dataBuf.a; buf.u16(tag); if (d.length < 0xffff) buf.u16(d.length); else buf.u16(0xffff).u32(d.length); buf.raw(d); };
    const propU16 = (buf, tag, v) => prop(buf, tag, new Buf().u16(v));
    const propI32 = (buf, tag, v) => prop(buf, tag, new Buf().i32(v));
    const point2d = (buf, tag, xPt, yPt) => prop(buf, tag, new Buf().i32(Math.round(yPt * K)).i32(Math.round(xPt * K)));   // y first, then x
    const point3d = (buf, tag, xPt, yPt) => prop(buf, tag, new Buf().i32(Math.round(xPt * K)).i32(Math.round(yPt * K)).i32(0));
    const bbox = (buf, x1, y1, x2, y2) => prop(buf, PR.BoundingBox, new Buf().i32(Math.round(y1 * K)).i32(Math.round(x1 * K)).i32(Math.round(y2 * K)).i32(Math.round(x2 * K)));

    const FACE = { sub: 32, sup: 64 };
    /** A CDX styled-text property: u16 nRuns, then {startChar,font,face,size(1/20 pt),color} ×nRuns, then latin-1 chars. */
    function textProp(buf, parts, fontId, sizePt) {
        const plain = parts.map(p => p.t).join('');
        const t = new Buf().u16(parts.length);
        let at = 0;
        parts.forEach(p => {
            const face = (p.b ? 1 : 0) + (p.i ? 2 : 0) + (FACE[p.k] || 0);
            t.u16(at).u16(fontId).u16(face).u16(Math.round((sizePt || 10) * 20)).u16(0);
            at += p.t.length;
        });
        t.latin1(plain);
        prop(buf, PR.Text, t);
    }
    const runsOf = (s, raw) => (SIW.scheme && SIW.scheme.runs) ? SIW.scheme.runs(s, raw) : [{ t: String(s), b: false, i: false, k: '' }];

    /** The scheme (atoms, bonds, objs) as a binary CDX document (Uint8Array). */
    function toCDX(m) {
        const atoms = m.atoms || [], bonds = m.bonds || [], objs = m.objs || [];
        const U = (m.style && m.style.bond) || 14.4;
        // same frame as toCDXML: points = (coord - min) * bondLength + 40
        let x0 = 1e9, y0 = 1e9; atoms.forEach(a => { x0 = Math.min(x0, a.x); y0 = Math.min(y0, a.y); });
        objs.forEach(o => { ['x', 'x1', 'x2'].forEach(k => { if (Number.isFinite(o[k])) x0 = Math.min(x0, o[k]); }); ['y', 'y1', 'y2'].forEach(k => { if (Number.isFinite(o[k])) y0 = Math.min(y0, o[k]); }); });
        if (!Number.isFinite(x0)) { x0 = 0; y0 = 0; }
        const PX = x => (x - x0) * U + 40, PY = y => (y - y0) * U + 40;
        const Z = el => (C && C.Z ? C.Z(el) : 6) || 6;
        const labSize = (m.style && m.style.lab) || 10;

        let nextId = 1; const nid = () => nextId++;
        const out = new Buf();
        out.latin1('VjCD0100').raw([0x04, 0x03, 0x02, 0x01, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);   // 22-byte header: magic + 10 reserved

        out.u16(O_DOC).u32(nid());
        // one font (Arial, id 3) and a black/white colour table so text and labels render
        prop(out, PR.FontTable, new Buf().u16(0x0000).u16(1).u16(3).u16(0x00).u16(5).latin1('Arial'));
        prop(out, PR.ColorTable, new Buf().u16(2).u16(0xffff).u16(0xffff).u16(0xffff).u16(0).u16(0).u16(0));

        out.u16(O_PAGE).u32(nid());

        // connected components -> fragments
        const nb = atoms.map(() => []); bonds.forEach(b => { if (atoms[b.a] && atoms[b.b]) { nb[b.a].push(b.b); nb[b.b].push(b.a); } });
        const seen = new Set();
        atoms.forEach((a, i) => {
            if (seen.has(i)) return;
            const comp = []; const st = [i]; seen.add(i);
            while (st.length) { const k = st.pop(); comp.push(k); nb[k].forEach(j => { if (!seen.has(j)) { seen.add(j); st.push(j); } }); }
            out.u16(O_FRAG).u32(nid());
            const nodeId = new Map();
            comp.forEach(j => {
                const at = atoms[j], id = nid(); nodeId.set(j, id);
                out.u16(O_NODE).u32(id);
                point2d(out, PR.pos2d, PX(at.x), PY(at.y));
                if (at.lab) {
                    propU16(out, PR.NodeType, 0);                                   // Unspecified: shows the label text
                    if (at.charge) prop(out, PR.Charge, new Buf().u8(((at.charge % 256) + 256) % 256));
                    out.u16(O_TEXT).u32(nid());                                      // the label as a child text
                    const left = nb[j].length === 1 && atoms[nb[j][0]].x > at.x + 0.01;
                    point2d(out, PR.pos2d, PX(at.x) - (left ? 6 : 0), PY(at.y));
                    textProp(out, runsOf(at.lab, true), 3, labSize);
                    out.u16(0);
                } else {
                    const z = Z(at.el); if (z !== 6) propU16(out, PR.Element, z);
                    if (at.charge) prop(out, PR.Charge, new Buf().u8(((at.charge % 256) + 256) % 256));
                }
                out.u16(0);   // end node
            });
            bonds.forEach(b => {
                if (!nodeId.has(b.a) || !nodeId.has(b.b)) return;
                out.u16(O_BOND).u32(nid());
                prop(out, PR.BondBegin, new Buf().u32(nodeId.get(b.a)));
                prop(out, PR.BondEnd, new Buf().u32(nodeId.get(b.b)));
                if (b.order > 1) propU16(out, PR.BondOrder, b.order === 2 ? 2 : b.order === 3 ? 4 : 1);   // CDX: 1->1, 2->2, 3->4
                const disp = b.stereo === 1 ? 1 : b.stereo === -1 ? 3 : { bold: 7, wavy: 8, dash: 4, hollow: 2, hashed: 3, dative: 0 }[b.disp];
                if (disp) propU16(out, PR.BondDisplay, disp);
                out.u16(0);   // end bond
            });
            out.u16(0);   // end fragment
        });

        // page-level objects: text, plus, arrows (v1: basics)
        objs.forEach(o => {
            if (o.t === 'text') {
                const lines = String(o.s || '').split('\n');
                out.u16(O_TEXT).u32(nid());
                point2d(out, PR.pos2d, PX(o.x), PY(o.y));
                const parts = []; lines.forEach((l, k) => { runsOf(l, o.raw).forEach(r => parts.push(r)); if (k < lines.length - 1) parts.push({ t: '\n', b: false, i: false, k: '' }); });
                textProp(out, parts.length ? parts : [{ t: ' ', b: false, i: false, k: '' }], 3, (o.size ? 10 * o.size : 10));
                out.u16(0);
            } else if (o.t === 'plus') {
                out.u16(O_TEXT).u32(nid());
                point2d(out, PR.pos2d, PX(o.x), PY(o.y));
                textProp(out, [{ t: '+', b: false, i: false, k: '' }], 3, 10);
                out.u16(0);
            } else if (o.t === 'arrow') {
                out.u16(O_GRAPHIC).u32(nid());
                bbox(out, PX(Math.min(o.x1, o.x2)), PY(Math.min(o.y1, o.y2)), PX(Math.max(o.x1, o.x2)), PY(Math.max(o.y1, o.y2)));
                propU16(out, PR.GraphicType, 1);                       // Line
                point3d(out, PR.Head3D, PX(o.x2), PY(o.y2));
                point3d(out, PR.Tail3D, PX(o.x1), PY(o.y1));
                propU16(out, PR.ArrowType, o.k === 'line' ? 0 : 2);    // 2 = full arrowhead
                out.u16(0);
            }
        });

        out.u16(0);   // end page
        out.u16(0);   // end document
        return out.bytes();
    }

    // ---- OLE compound file (MS-CFB) wrapper with ChemDraw's fixed OLE identifiers ----
    const hexToArr = h => { const a = []; for (let i = 0; i < h.length; i += 2) a.push(parseInt(h.substr(i, 2), 16)); return Uint8Array.from(a); };
    const CD_CLSID = hexToArr('216dba412ea0ce118fd90020afd1f20c');   // {41BA6D21-A02E-11CE-8FD9-0020AFD1F20C}, stored CFB byte order
    const CD_COMPOBJ = hexToArr('0100feff030a0000ffffffff216dba412ea0ce118fd90020afd1f20c1b0000004353204368656d447261772036342d6269742044726177696e67001c0000004368656d4472617720496e7465726368616e676520466f726d6174001a0000004368656d447261775f7836342e446f63756d656e742e362e3000f439b271000000000000000000000000');
    const CD_OLE = hexToArr('0100000208000000000000000000000000000000');
    const CD_OBJINFO = hexToArr('000003000d00');
    const SECT = 512, MINI = 64, MINICUT = 4096, FREE = 0xFFFFFFFF, ENDC = 0xFFFFFFFE, FATSECT = 0xFFFFFFFD;
    const ceilDiv = (a, b) => Math.floor((a + b - 1) / b);
    const padTo = (arr, n) => { const out = new Uint8Array(ceilDiv(arr.length || 1, n) * n); out.set(arr); return out; };

    /** Wrap CDX `contents` in an OLE compound file (Uint8Array) that Word reads as a ChemDraw Document. */
    function toOle(contents) {
        // directory entries, in CFB sort order (by UTF-16 name length, then name); Root first
        const names = ['Root Entry', 'CONTENTS', '\u0001Ole', '\u0001CompObj', '\u0003ObjInfo'];
        const datas = { 'CONTENTS': contents, '\u0001Ole': CD_OLE, '\u0001CompObj': CD_COMPOBJ, '\u0003ObjInfo': CD_OBJINFO };
        const streamNames = names.slice(1);
        const small = streamNames.filter(n => datas[n].length < MINICUT), big = streamNames.filter(n => datas[n].length >= MINICUT);

        // mini-stream: small streams concatenated, each padded to 64; record mini start sector + chain
        const miniStart = {}; let miniBytes = [];
        const miniFat = [];
        small.forEach(n => {
            const d = datas[n], nsec = ceilDiv(d.length || 1, MINI);
            miniStart[n] = miniFat.length;
            for (let i = 0; i < nsec; i++) miniFat.push(i < nsec - 1 ? miniFat.length + 1 : ENDC);
            miniBytes = miniBytes.concat(Array.from(padTo(d, MINI)));
        });
        const miniStream = Uint8Array.from(miniBytes);
        while (miniFat.length % (SECT / 4)) miniFat.push(FREE);

        // regular-sector streams: the mini-stream container, then any big streams
        const bigStreams = [{ name: '__mini__', data: padTo(miniStream, SECT) }].concat(big.map(n => ({ name: n, data: padTo(datas[n], SECT) })));

        // ---- assign sectors: [FAT][directory][mini-FAT][big data...] ----
        const dirEntries = names.length, dirSectors = ceilDiv(dirEntries, 4);        // 4 entries (128 B) per 512-B sector
        const miniFatSectors = miniFat.length ? ceilDiv(miniFat.length * 4, SECT) : 0;
        const bigSectorCounts = bigStreams.map(s => s.data.length / SECT);
        const nonFat = dirSectors + miniFatSectors + bigSectorCounts.reduce((a, b) => a + b, 0);
        let nFat = 1; while (nFat < ceilDiv(nonFat + nFat, SECT / 4)) nFat++;
        const total = nFat + nonFat;

        let s = 0; const fatStart = s; s += nFat;
        const dirStart = s; s += dirSectors;
        const miniFatStart = miniFatSectors ? s : ENDC; s += miniFatSectors;
        const bigStart = []; bigStreams.forEach(st => { bigStart.push(s); s += st.data.length / SECT; });

        // FAT: one u32 per sector
        const fat = new Array(total).fill(FREE);
        const chain = (start, count, mark) => { for (let i = 0; i < count; i++) fat[start + i] = i < count - 1 ? start + i + 1 : (mark === undefined ? ENDC : mark); };
        for (let i = 0; i < nFat; i++) fat[fatStart + i] = FATSECT;
        chain(dirStart, dirSectors);
        if (miniFatSectors) chain(miniFatStart, miniFatSectors);
        bigStreams.forEach((st, k) => chain(bigStart[k], st.data.length / SECT));
        while (fat.length < nFat * (SECT / 4)) fat.push(FREE);

        // ---- directory entries ----
        const dirBuf = new Buf();
        const bigStartOf = n => bigStart[bigStreams.findIndex(st => st.name === n)];
        const entry = (name, type, clsid, startSect, size, left, right, child) => {
            const nm = []; for (let i = 0; i < name.length; i++) { nm.push(name.charCodeAt(i) & 0xff, (name.charCodeAt(i) >> 8) & 0xff); }
            nm.push(0, 0); const nameBytes = (name.length + 1) * 2;
            const b = new Buf().raw(nm); while (b.len() < 64) b.u8(0);
            b.u16(nameBytes).u8(type).u8(type === 5 ? 0 : 1);  // name length, object type, colour (root red, streams black - as ChemDraw writes)
            b.i32(left).i32(right).i32(child);
            b.raw(clsid || new Uint8Array(16));
            b.u32(0).u32(0).u32(0).u32(0).u32(0);              // state (4), create FILETIME (8), modify FILETIME (8) = 20 bytes
            b.i32(startSect).u32(size >>> 0).u32(0);           // starting sector, stream size (u64)
            dirBuf.raw(b.bytes());
        };
        // red-black-ish tree: a balanced BST over sorted stream names, hung off Root's child
        const sorted = streamNames.slice().sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0));
        const idxOf = n => names.indexOf(n);
        // directory sibling/child "none" is NOSTREAM (0xFFFFFFFF = FREE here), NOT the FAT end-of-chain marker
        const links = {}; names.forEach(n => links[n] = { left: FREE, right: FREE, child: FREE });
        const build = lo => { if (lo.length === 0) return FREE; const mid = lo[Math.floor(lo.length / 2)]; links[mid].left = build(lo.slice(0, Math.floor(lo.length / 2))); links[mid].right = build(lo.slice(Math.floor(lo.length / 2) + 1)); return idxOf(mid); };
        links['Root Entry'].child = build(sorted);
        names.forEach((n, i) => {
            if (i === 0) { entry(n, 5, CD_CLSID, miniStream.length ? bigStartOf('__mini__') : ENDC, miniStream.length, FREE, FREE, links[n].child); return; }
            const d = datas[n], isSmall = d.length < MINICUT;
            entry(n, 2, null, isSmall ? miniStart[n] : bigStartOf(n), d.length, links[n].left, links[n].right, FREE);
        });
        while (dirBuf.len() < dirSectors * SECT) dirBuf.u8(0xFF);   // unused directory entries: 0xFF-filled, as ChemDraw writes them

        // ---- mini-FAT sectors ----
        const miniFatBuf = new Buf(); miniFat.forEach(v => miniFatBuf.u32(v));
        while (miniFatBuf.len() < miniFatSectors * SECT) miniFatBuf.u32(FREE);

        // ---- header (512 bytes) ----
        const h = new Buf();
        h.raw([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]).raw(new Uint8Array(16));   // signature, CLSID(0)
        h.u16(0x003E).u16(0x0003).u16(0xFFFE).u16(0x0009).u16(0x0006);                     // minor, major(v3), byte order, sector shift(512), mini shift(64)
        h.raw(new Uint8Array(6)).u32(0);                                                   // reserved, #dir sectors (0 for v3)
        h.u32(nFat).i32(dirStart).u32(0).u32(MINICUT);                                     // #FAT, first dir, txn sig, mini cutoff
        h.i32(miniFatStart).u32(miniFatSectors).i32(ENDC).u32(0);                          // first mini-FAT, #mini-FAT, first DIFAT, #DIFAT
        for (let i = 0; i < 109; i++) h.i32(i < nFat ? fatStart + i : FREE);               // DIFAT array
        while (h.len() < SECT) h.u8(0);

        // ---- assemble sectors in order ----
        const file = new Buf();
        file.raw(h.bytes());
        const fatBuf = new Buf(); fat.forEach(v => fatBuf.u32(v)); file.raw(fatBuf.bytes());
        file.raw(dirBuf.bytes());
        if (miniFatSectors) file.raw(miniFatBuf.bytes());
        bigStreams.forEach(st => file.raw(st.data));
        return file.bytes();
    }

    /** A drawn scheme as a ChemDraw OLE object (.bin bytes), or null when empty. */
    function schemeToOle(m) {
        if (!m || ((!m.atoms || !m.atoms.length) && (!m.objs || !m.objs.length))) return null;
        return toOle(toCDX(m));
    }

    SIW.cdxole = { toCDX, toOle, schemeToOle, PROG: 'ChemDraw_x64.Document.6.0' };
    if (typeof module !== 'undefined' && module.exports) module.exports = SIW.cdxole;
})(typeof window !== 'undefined' ? window : globalThis);
