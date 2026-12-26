/*
 * LogiDFT SI Writer - "Draw or Find a Structure": a 2D drawing (the Builder's sketcher, used as it is) and PubChem.
 *
 * Worked out from the drawing, offline: molecular formula, MW, exact mass of the HRMS ion, elemental analysis, SMILES.
 * From PubChem, only when a button is clicked: search by name, CAS number or SMILES; IUPAC name, CAS number, CID and
 * other names of a structure. The structure itself is sent to PubChem only by "Look Up This Drawing in PubChem".
 * The result goes to the compound (name, formula, CAS, the drawing) or to a row of its reaction table (name, MW).
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT, SIW = NS.SIW, doc = root.document;
    const PC = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug';
    const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const $ = (s, r) => (r || doc).querySelector(s);
    const has = v => v !== undefined && v !== null && String(v).trim() !== '';
    const MAX_ATOMS = 300;

    // The drawing toolbar is the Builder's (same buttons, icons, order, rings and groups, css/logidft-builder.css);
    // this is the SI Writer's own copy, so the Builder's code is not touched.
    const RINGS = [[3, 'Cyclopropane', 0], [4, 'Cyclobutane', 0], [5, 'Cyclopentane', 0], [6, 'Cyclohexane', 0], [7, 'Cycloheptane', 0], [6, 'Benzene', 1]];
    const GROUPS = [
        ['Me', 'C', 'Alkyl'], ['Et', 'CC', 'Alkyl'], ['iPr', 'C(C)C', 'Alkyl'], ['tBu', 'C(C)(C)C', 'Alkyl'], ['Cy', 'C1CCCCC1', 'Alkyl'],
        ['CF₃', 'C(F)(F)F', 'Alkyl'], ['Vinyl', 'C=C', 'Alkyl'], ['Allyl', 'CC=C', 'Alkyl'], ['Ethynyl', 'C#C', 'Alkyl'],
        ['Ph', 'c1ccccc1', 'Aryl'], ['Bn', 'Cc1ccccc1', 'Aryl'], ['p-Tol', 'c1ccc(C)cc1', 'Aryl'], ['p-Anisyl (PMP)', 'c1ccc(OC)cc1', 'Aryl'],
        ['Mes', 'c1c(C)cc(C)cc1C', 'Aryl'], ['C₆F₅', 'c1c(F)c(F)c(F)c(F)c1F', 'Aryl'], ['2-Pyridyl', 'c1ccccn1', 'Aryl'],
        ['OH', 'O', 'Heteroatom'], ['OMe', 'OC', 'Heteroatom'], ['OPh', 'Oc1ccccc1', 'Heteroatom'], ['NH₂', 'N', 'Heteroatom'], ['NMe₂', 'N(C)C', 'Heteroatom'],
        ['NHAc', 'NC(C)=O', 'Heteroatom'], ['NO₂', '[N+](=O)[O-]', 'Heteroatom'], ['CN', 'C#N', 'Heteroatom'], ['SMe', 'SC', 'Heteroatom'],
        ['CHO', 'C=O', 'Carbonyl'], ['Ac', 'C(C)=O', 'Carbonyl'], ['CO₂H', 'C(=O)O', 'Carbonyl'], ['CO₂Me', 'C(=O)OC', 'Carbonyl'], ['CO₂Et', 'C(=O)OCC', 'Carbonyl'],
        ['CONMe₂', 'C(=O)N(C)C', 'Carbonyl'], ['OAc', 'OC(C)=O', 'Carbonyl'], ['Bz', 'C(=O)c1ccccc1', 'Carbonyl'],
        ['Boc', 'C(=O)OC(C)(C)C', 'Protecting / leaving'], ['Cbz', 'C(=O)OCc1ccccc1', 'Protecting / leaving'], ['Ts', 'S(=O)(=O)c1ccc(C)cc1', 'Protecting / leaving'],
        ['Ms', 'S(=O)(=O)C', 'Protecting / leaving'], ['OTf', 'OS(=O)(=O)C(F)(F)F', 'Protecting / leaving'], ['TMS', '[Si](C)(C)C', 'Protecting / leaving'],
        ['TBS', '[Si](C)(C)C(C)(C)C', 'Protecting / leaving'], ['TIPS', '[Si](C(C)C)(C(C)C)C(C)C', 'Protecting / leaving'], ['MOM', 'COC', 'Protecting / leaving'],
        ['Bpin', 'B1OC(C)(C)C(C)(C)O1', 'B, Si, P'], ['B(OH)₂', 'B(O)O', 'B, Si, P'], ['PPh₃', 'P(c1ccccc1)(c1ccccc1)c1ccccc1', 'B, Si, P'],
        ['PMe₃', 'P(C)(C)C', 'B, Si, P'], ['PCy₃', 'P(C1CCCCC1)(C1CCCCC1)C1CCCCC1', 'B, Si, P'], ['P(OMe)₃', 'P(OC)(OC)OC', 'B, Si, P']
    ];
    const ICON = {
        undo: '<path d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3"/>', redo: '<path d="M15 14l5-5-5-5M20 9H9a5 5 0 000 10h3"/>',
        trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
        copy: '<path d="M8 8h12v12H8zM4 4h12v3M4 4v12h3"/>', clean: '<path d="M4 20l8-8M13 5l6 6-5 5-6-6zM15 3l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
        lasso: '<path d="M5 11c0-4 3-7 7-7s8 2 8 5-3 6-8 6c-1 0-2 0-3-.4L7 20l.6-4.200C6 15 5 13 5 11z" stroke-dasharray="3 2.200"/>'
    };
    const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
    const TOOLS = [
        ['bond', 'Single bond (click a bond to cycle 1-2-3)', '<path d="M5 19L19 5"/>'],
        ['double', 'Double bond', '<path d="M4 16L16 4M8 20L20 8"/>'],
        ['triple', 'Triple bond', '<path d="M3 15L15 3M7 19L19 7M11 23L23 11" transform="translate(-1 -1)"/>'],
        ['wedge', 'Wedge bond (towards you); click again to flip the narrow end', '<path d="M5 19L19 4v8z" fill="currentColor"/>'],
        ['hash', 'Hashed bond (away from you)', '<path d="M5 19l1-1M8 16l2-2M11 13l3-3M14 10l4-4M17 7l3-3" stroke-width="2.200"/>']
    ];
    const ELEMENTS = ['C', 'N', 'O', 'F', 'S', 'Cl', 'Br', 'I', 'P', 'B'];
    /** Group list as in the Builder: by category, with the person's own fragments (saved in the Builder) first. */
    function groupOpts() {
        const cats = [];
        GROUPS.forEach(g => { if (!cats.includes(g[2])) cats.push(g[2]); });
        const B3 = NS.builder3d, mine = B3 && B3.state && Array.isArray(B3.state.frags) ? B3.state.frags : [];
        return (mine.length ? `<optgroup label="My fragments">${mine.map(f => `<option value="u:${esc(f.id)}">${esc(f.name)}</option>`).join('')}</optgroup>` : '')
            + cats.map(c => `<optgroup label="${esc(c)}">${GROUPS.map((g, i) => (g[2] === c ? `<option value="${i}"${g[0] === 'tBu' ? ' selected' : ''}>${esc(g[0])}</option>` : '')).join('')}</optgroup>`).join('');
    }
    const groupSmiles = v => {
        if (/^u:/.test(v)) { const B3 = NS.builder3d; return B3 && B3.userSmiles ? B3.userSmiles(v) : null; }
        const g = GROUPS[Number(v)]; return g ? g[1] : null;
    };
    // The periodic table looks and works like the Builder's (same rows, colour bands, atomic numbers and styles,
    // css/logidft-builder.css); it is the SI Writer's own copy, so the Builder's code is not touched.
    const PT_ROWS = [
        ['H', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 'He'],
        ['Li', 'Be', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 'B', 'C', 'N', 'O', 'F', 'Ne'],
        ['Na', 'Mg', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 'Al', 'Si', 'P', 'S', 'Cl', 'Ar'],
        ['K', 'Ca', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr'],
        ['Rb', 'Sr', 'Y', 'Zr', 'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn', 'Sb', 'Te', 'I', 'Xe'],
        ['Cs', 'Ba', '*', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg', 'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn']
    ];
    const PT_CLASS = (() => {
        const m = {};
        ['H', 'C', 'N', 'O', 'P', 'S', 'Se'].forEach(e => m[e] = 'nm');
        ['F', 'Cl', 'Br', 'I', 'At'].forEach(e => m[e] = 'hal');
        ['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn'].forEach(e => m[e] = 'ng');
        ['Li', 'Na', 'K', 'Rb', 'Cs'].forEach(e => m[e] = 'alk');
        ['Be', 'Mg', 'Ca', 'Sr', 'Ba'].forEach(e => m[e] = 'ae');
        ['B', 'Si', 'Ge', 'As', 'Sb', 'Te'].forEach(e => m[e] = 'mtl');
        ['Al', 'Ga', 'In', 'Sn', 'Tl', 'Pb', 'Bi', 'Po'].forEach(e => m[e] = 'pt');
        return m;
    })();
    const PT_ICON = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v16H3zM3 9h18M3 14h18M8 4v16M13 4v16M18 4v16"/></svg>';
    function ptGrid() {
        const C = NS.chem, ok = e => C.known(e) && SIW.chem.AVG[e] !== undefined;
        return PT_ROWS.map(row => row.map(e => {
            if (!e) return '<span class="bpte gap"></span>';
            if (e === '*') return '<span class="bpte gap" title="Lanthanides are not supported">57-71</span>';
            const z = C.Z(e), on = ok(e);
            return `<button type="button" class="bpte ${PT_CLASS[e] || 'tm'}${on ? '' : ' off'}" data-pt="${e}"${on ? '' : ' disabled'} title="${on ? e + ' (Z = ' + z + ')' : e + ': not supported by the formula and mass calculations'}"><small>${z || ''}</small><b>${e}</b></button>`;
        }).join('')).join('');
    }

    /** A CAS Registry Number with a correct check digit. */
    function isCAS(s) {
        const m = /^(\d{2,7})-(\d{2})-(\d)$/.exec(String(s || '').trim()); if (!m) return false;
        const d = (m[1] + m[2]).split('').reverse(); let sum = 0;
        d.forEach((x, i) => { sum += Number(x) * (i + 1); });
        return sum % 10 === Number(m[3]);
    }

    // ------------------------------------------------------------------ reading structures (MOL / SDF V2000, SMILES)
    function stripH(mol) {
        const stereoH = new Set();
        mol.bonds.forEach(b => { if (b.stereo) [b.a, b.b].forEach(i => { if (mol.atoms[i].el === 'H') stereoH.add(i); }); });
        const keep = mol.atoms.map((a, i) => a.el !== 'H' || stereoH.has(i) || !mol.bonds.some(b => b.a === i || b.b === i));
        const map = []; let k = 0; keep.forEach((v, i) => { map[i] = v ? k++ : -1; });
        mol.bonds = mol.bonds.filter(b => keep[b.a] && keep[b.b]).map(b => Object.assign({}, b, { a: map[b.a], b: map[b.b] }));
        mol.atoms = mol.atoms.filter((a, i) => keep[i]);
        return mol;
    }
    function unitBonds(mol) {
        let s = 0, n = 0;
        mol.bonds.forEach(b => { s += Math.hypot(mol.atoms[b.a].x - mol.atoms[b.b].x, mol.atoms[b.a].y - mol.atoms[b.b].y); n++; });
        const f = n && s > 0 ? n / s : 1; mol.atoms.forEach(a => { a.x *= f; a.y *= f; });
        return mol;
    }
    /** MOL / SDF (V2000) or SMILES text -> a drawing (model units, y down), or null when it is not a structure. */
    function readStructure(text) {
        const t = String(text || '').replace(/^\uFEFF/, '').trim(); if (!t) return null;
        const C = NS.chem;
        if (/V2000/.test(t)) {
            const m = C.parseMol(t.split(/\n\$\$\$\$/)[0]);
            if (m.atoms.length > MAX_ATOMS * 3) throw new Error('Too many atoms');
            const mol = stripH({ atoms: m.atoms.map(a => ({ el: a.el, x: a.x, y: -a.y, charge: a.charge || 0, radical: a.radical || 0 })), bonds: m.bonds.map(b => ({ a: b.a, b: b.b, order: b.order, stereo: b.stereo || 0 })) });
            return mol.atoms.length ? unitBonds(mol) : null;
        }
        if (/V3000|<CDXML|^<\?xml/i.test(t)) throw new Error('Copy the structure as MOL Text (V2000) or SMILES (ChemDraw: Edit ▸ Copy As).');
        const tok = t.split(/\s+/)[0];
        if (t.split('\n').length > 2 || !/^[A-Za-z0-9@+\-\[\]()=#$:\/\\.%*]+$/.test(tok) || !/[BCNOPSFIcnops]/.test(tok)) return null;
        let mol; try { mol = C.parseSMILES(tok); } catch (e) { return null; }
        if (!mol.atoms.length) return null;
        if (mol.atoms.length > MAX_ATOMS) throw new Error(`Limit is ${MAX_ATOMS} heavy atoms`);
        NS.layout2D(mol);
        return mol;
    }

    /** What the drawing itself tells: formula (implicit H included), MW, HRMS ion, elemental analysis, SMILES. */
    function worked(mol, adduct) {
        if (!mol || !mol.atoms.length) return null;
        const C = NS.chem, K = SIW.chem, g = C.buildGraph(mol);
        const formula = C.formulaOf(g.atoms), f = K.parseFormula(formula);
        if (f.error) return { formula, error: f.error };
        const charge = mol.atoms.reduce((s, a) => s + (a.charge || 0), 0);
        const ion = K.hrms(formula, adduct || '[M+H]+'), ea = K.analysis(formula);
        let smiles = ''; try { smiles = NS.formats && NS.formats.toSMILES ? NS.formats.toSMILES(mol) : ''; } catch (e) { smiles = ''; }
        return { formula, mw: K.molarMass(f.counts), ion, adduct: adduct || '[M+H]+', ea, smiles, charge, parts: new Set(g.atoms.map(a => a.comp)).size };
    }
    /** A saved drawing from a project file (untrusted): only known elements, finite coordinates, valid bonds. */
    function cleanMol(m) {
        if (!m || typeof m !== 'object' || !Array.isArray(m.atoms) || !Array.isArray(m.bonds) || m.atoms.length > MAX_ATOMS) return null;
        const C = NS.chem, atoms = [], bonds = [];
        for (const a of m.atoms) {
            if (!a || typeof a.el !== 'string' || !C.known(a.el) || !Number.isFinite(a.x) || !Number.isFinite(a.y) || Math.abs(a.x) > 1e4 || Math.abs(a.y) > 1e4) return null;
            atoms.push({ el: a.el, x: a.x, y: a.y, charge: Number.isInteger(a.charge) && Math.abs(a.charge) < 8 ? a.charge : 0, radical: [0, 1, 2].includes(a.radical) ? a.radical : 0 });
        }
        for (const b of m.bonds.slice(0, MAX_ATOMS * 2)) {
            if (!b || !Number.isInteger(b.a) || !Number.isInteger(b.b) || b.a === b.b || !atoms[b.a] || !atoms[b.b]) return null;
            bonds.push({ a: b.a, b: b.b, order: [1, 2, 3].includes(b.order) ? b.order : 1, stereo: [-1, 0, 1].includes(b.stereo) ? b.stereo : 0 });
        }
        return atoms.length ? { atoms, bonds } : null;
    }

    // ------------------------------------------------------------------ PubChem
    async function pcJSON(url, opts) {
        let r;
        try { r = await root.fetch(url, opts); } catch (e) { throw new Error('Could not reach PubChem (offline, or the network blocks it).'); }
        if (r.status === 404) return null;
        if (r.status === 503 || r.status === 429) throw new Error('PubChem is busy. Try again in a moment.');
        if (!r.ok) throw new Error(`PubChem answered ${r.status}.`);
        return r.json();
    }
    const cidList = j => ((j && j.IdentifierList && j.IdentifierList.CID) || []).filter(x => Number.isInteger(x) && x > 0).slice(0, 6);
    async function findCids(kind, q) {
        if (kind === 'smiles') return cidList(await pcJSON(`${PC}/compound/smiles/cids/JSON`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'smiles=' + encodeURIComponent(q) }));
        return cidList(await pcJSON(`${PC}/compound/name/${encodeURIComponent(q)}/cids/JSON`));
    }
    async function properties(cids) {
        const j = await pcJSON(`${PC}/compound/cid/${cids.join(',')}/property/Title,IUPACName,MolecularFormula,MolecularWeight/JSON`);
        const list = (j && j.PropertyTable && j.PropertyTable.Properties) || [];
        return list.filter(p => p && Number.isInteger(p.CID)).map(p => ({ cid: p.CID, title: String(p.Title || '').slice(0, 300), iupac: String(p.IUPACName || '').slice(0, 1000), formula: String(p.MolecularFormula || '').slice(0, 200), mw: String(p.MolecularWeight || '').slice(0, 20) }));
    }
    async function synonyms(cid) {
        const j = await pcJSON(`${PC}/compound/cid/${cid}/synonyms/JSON`);
        const s = ((((j && j.InformationList && j.InformationList.Information) || [])[0] || {}).Synonym || []).filter(x => typeof x === 'string').slice(0, 400);
        const cas = s.filter(isCAS);
        return { cas: cas[0] || '', others: s.filter(x => !/^\d+-\d+-\d+$/.test(x) && x.length < 80 && !/^[A-Z0-9]{8,}$|^SCHEMBL|^DTXSID|^CHEMBL|^ZINC|^NSC|^AKOS|^MFCD|^UNII|^EINECS|^BRN|^AI3|^InChI|^[A-Z]{2,}\d{3,}/.test(x)).slice(0, 6) };
    }
    async function sdf2d(cid) {
        let r; try { r = await root.fetch(`${PC}/compound/cid/${cid}/SDF?record_type=2d`); } catch (e) { throw new Error('Could not reach PubChem.'); }
        if (!r.ok) return null;
        const t = await r.text();
        return t.length < 2e6 ? readStructure(t) : null;
    }

    // ------------------------------------------------------------------ the dialog
    const S = { dlg: null, sk: null, opts: null, kind: 'name', hits: [], pc: null, token: 0, sentSmiles: '' };

    function build() {
        const d = doc.createElement('dialog');
        d.className = 'dlg sw-draw'; d.id = 'swDrawDlg'; d.setAttribute('aria-label', 'Draw or Find a Structure');
        d.innerHTML = `<div class="swd-h"><h3>Draw or Find a Structure</h3><span class="swd-for" id="swdFor"></span><button type="button" class="swd-x" data-swd="close" aria-label="Close">×</button></div>
<div class="swd-b">
 <div class="swd-l">
  <div class="swd-search"><div class="swd-seg" role="group" aria-label="Search by">${[['name', 'Name'], ['cas', 'CAS No.'], ['smiles', 'SMILES']].map(([k, l]) => `<button type="button" data-swd="kind" data-k="${k}">${l}</button>`).join('')}</div>
   <input id="swdQ" type="search" autocomplete="off" spellcheck="false" aria-label="Name, CAS number or SMILES to search in PubChem">
   <button type="button" class="sw-bt pri" data-swd="search">Search PubChem</button></div>
  <div class="swd-hits" id="swdHits" aria-live="polite"></div>
  <div class="bph swd-bph"><b>Draw (2D)</b>
   <button type="button" class="bi" data-swd="undo" title="Undo (Ctrl+Z)">${ic('undo')}Undo</button>
   <button type="button" class="bi" data-swd="redo" title="Redo (Ctrl+Y)">${ic('redo')}Redo</button>
   <button type="button" class="bi danger" data-swd="clear" title="Clear the sketch">${ic('trash')}Clear</button></div>
  <div class="bpal swd-pal" id="swdTools">
   <div class="brow">${TOOLS.map(t => `<button type="button" class="bt2" data-swd="tool" data-t="${t[0]}" title="${t[1]}" aria-label="${t[1]}"><svg class="ic" viewBox="0 0 24 24">${t[2]}</svg></button>`).join('')}<span class="bsep"></span>
    <button type="button" class="bt2" data-swd="tool" data-t="move" title="Move atoms (drag). Right-drag or Alt-drag pans, wheel zooms" aria-label="Move atoms"><svg class="ic" viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg></button>
    <button type="button" class="bt2" data-swd="tool" data-t="erase" title="Erase atom or bond" aria-label="Erase"><svg class="ic" viewBox="0 0 24 24"><path d="M5 15l8-9 6 6-6 7H8zM9 10l6 6"/></svg></button>
    <button type="button" class="bt2" data-swd="tool" data-t="lasso" title="Lasso: drag a loop around part of the drawing to select it (Shift adds, double-click selects a whole molecule). Then move it by dragging, or copy, flip, rotate or delete it" aria-label="Lasso select"><svg class="ic" viewBox="0 0 24 24">${ICON.lasso}</svg></button>
    <button type="button" class="bt2" data-swd="tool" data-t="charge+" title="Add positive charge (Shift: negative)">+</button>
    <button type="button" class="bt2" data-swd="tool" data-t="charge-" title="Add negative charge (Shift: positive)">&minus;</button>
    <button type="button" class="bt2" data-swd="tool" data-t="radical" title="Radical: click an atom to add an unpaired electron (once = one dot, twice = two dots, three times = none). Shortcut: . while hovering" aria-label="Radical"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.200" fill="currentColor" stroke="none"/><path d="M5 12H3M21 12h-2" /></svg></button></div>
   <div class="brow">${ELEMENTS.map(e => `<button type="button" class="bt2 el" data-swd="el" data-el="${e}" title="Atom ${e}">${e}</button>`).join('')}
    <button type="button" class="bt2" data-swd="pt" id="swdPtBtn" title="Periodic table: pick any element" aria-label="Periodic table" aria-haspopup="dialog">${PT_ICON}</button></div>
   <div class="brow"><button type="button" class="bt2 wide" data-swd="ring" title="Place a ring (click empty space, an atom or a bond)"><svg class="ic" viewBox="0 0 24 24"><path d="M12 3l8 4.600v9.200L12 21l-8-4.200V7.600z"/></svg>Ring</button>
    <select id="swdRing" class="bsel" aria-label="Ring type">${RINGS.map((r, i) => `<option value="${i}"${i === 5 ? ' selected' : ''}>${r[1]}</option>`).join('')}</select>
    <button type="button" class="bt2 wide" data-swd="group" title="Attach a functional group: click an atom to bond the group to it, or empty space to place it on its own"><svg class="ic" viewBox="0 0 24 24"><path d="M4 18l5-3 5 3 5-3M9 15V8M9 8l-3-3M9 8l3-3"/></svg>Group</button>
    <select id="swdGroup" class="bsel" aria-label="Functional group">${groupOpts()}</select>
    <span class="bsep"></span>
    <button type="button" class="bt2 wide" data-swd="clean" title="Tidy the 2D drawing">${ic('clean')}Clean-up</button>
    <button type="button" class="bt2 wide" data-swd="fit" title="Fit the drawing to the window (double-click empty space)">${ic('fit')}Fit</button></div>
  </div>
  <div class="swd-cv"><canvas id="swdCanvas" aria-label="2D structure drawing"></canvas>
   <div class="bselbar" id="swdSelBar" hidden role="toolbar" aria-label="Selection"><b id="swdSelN"></b>
    <button type="button" class="bi" data-swd="sel-dup" title="Duplicate the selection (Ctrl+C then Ctrl+V)">${ic('copy')}Copy</button>
    <button type="button" class="bi" data-swd="sel-fliph" title="Mirror left-right">Flip ↔</button>
    <button type="button" class="bi" data-swd="sel-flipv" title="Mirror top-bottom">Flip ↕</button>
    <button type="button" class="bi" data-swd="sel-rotl" title="Rotate 15° anticlockwise">Rotate −15°</button>
    <button type="button" class="bi" data-swd="sel-rotr" title="Rotate 15° clockwise">Rotate +15°</button>
    <button type="button" class="bi danger" data-swd="sel-del" title="Delete the selection (Del)">${ic('trash')}Delete</button>
    <button type="button" class="bi" data-swd="sel-none" title="Deselect (Esc)">✕</button></div><p class="swd-hint">Draw here, or paste MOL text or SMILES (Ctrl+V; in ChemDraw: Edit ▸ Copy As ▸ MOL Text). Same tools as the Builder.</p></div>
 </div>
 <div class="swd-r">
  <div class="swd-sec">Worked Out from the Drawing</div>
  <div id="swdLocal"></div>
  <div class="swd-sec">From PubChem</div>
  <div id="swdPC"></div>
  <div class="swd-row"><button type="button" class="sw-bt" data-swd="lookup">Look Up This Drawing in PubChem</button><a class="sw-bt" id="swdOpen" target="_blank" rel="noopener noreferrer" hidden>Open on PubChem ↗</a></div>
  <label class="swd-chk" id="swdKeepL"><input type="checkbox" id="swdKeep" checked> Also save the drawing with this compound</label>
 </div>
</div>
<div class="swd-f"><span class="swd-msg" id="swdMsg" aria-live="polite"></span><button type="button" class="sw-bt" data-swd="close">Cancel</button><button type="button" class="sw-bt" data-swd="reagent" id="swdReagent">Add as Reagent</button><button type="button" class="sw-bt pri" data-swd="use" id="swdUse">Use for Compound</button></div>`;
        doc.body.appendChild(d);
        d.addEventListener('click', onClick);
        d.addEventListener('change', e => { if (e.target.id === 'swdRing') pickTool('ring'); else if (e.target.id === 'swdGroup') pickTool('group'); else if (e.target.id === 'swdNameStyle') { try { root.localStorage.setItem('logidft.siw.nameStyle', e.target.value); } catch (x) { /* private mode */ } renderLocal(); } else if (e.target.dataset.use !== undefined) refreshButtons(); });
        d.addEventListener('close', () => { S.token++; });

        $('#swdQ', d).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
        d.addEventListener('paste', e => { if (S.sk && e.target === S.sk.cv) S.sk.handlePaste(e); });
        S.dlg = d;
        S.sk = new NS.Sketcher($('#swdCanvas', d), {
            onChange: () => { S.pc = S.pc && S.pc.fromDrawing ? null : S.pc; renderLocal(); renderPC(); },
            readPaste: readStructure,
            writeClip: c => { const C = NS.chem; return C.toMol ? C.toMol(c.atoms.map(a => ({ el: a.el, x: a.x, y: -a.y, z: 0 })), c.bonds, 'LogiDFT') : ''; },
            onSelect: n => { const bar = $('#swdSelBar', d); if (bar) { bar.hidden = !n; $('#swdSelN', d).textContent = n + (n === 1 ? ' atom' : ' atoms') + ' selected'; } },
            onPasted: r => say(r.mol ? `Pasted ${r.mol.atoms.length} atoms.` : r.error ? 'Could not paste: ' + r.error.message : 'The clipboard holds no structure as text. In ChemDraw use Edit ▸ Copy As ▸ MOL Text or SMILES.', !r.mol)
        });
        // the canvas keeps Ctrl+Z / Ctrl+Y; elsewhere in the dialog they also undo the drawing (not while typing)
        d.addEventListener('keydown', e => {
            if (!(e.ctrlKey || e.metaKey) || e.defaultPrevented || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
            const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); if (e.shiftKey) S.sk.redo(); else S.sk.undo(); } else if (k === 'y') { e.preventDefault(); S.sk.redo(); }
        });
    }
    /** The periodic table opens in its own window over the drawing, as in the Builder. */
    function showPT() {
        let p = $('#swdPtDlg');
        if (!p) {
            p = doc.createElement('dialog'); p.id = 'swdPtDlg'; p.className = 'dlg bpt';
            p.innerHTML = `<h3>Periodic table</h3><p class="dlg-p bpt-sub">Pick an element, then click or drag on the drawing. Greyed elements are not supported by the formula and mass calculations.</p>
                <div class="bptgrid" role="grid" aria-label="Periodic table">${ptGrid()}</div>
                <div class="dlg-btns"><span class="grow"></span><button type="button" class="btn" data-ptclose="1">Close</button></div>`;
            doc.body.appendChild(p);
            p.addEventListener('click', e => {
                if (e.target.closest('[data-ptclose]')) { p.close(); return; }
                const b = e.target.closest('[data-pt]'); if (!b || b.disabled) return;
                pickTool('atom', b.dataset.pt); p.close(); S.sk.cv.focus();
            });
        }
        p.querySelectorAll('.bpte').forEach(b => b.classList.toggle('cur', b.dataset.pt === S.sk.element && S.sk.tool === 'atom'));
        if (p.showModal) p.showModal(); else p.setAttribute('open', '');
    }
    function say(t, bad) { const m = $('#swdMsg', S.dlg); m.textContent = t || ''; m.classList.toggle('bad', !!bad); }
    function pickTool(t, el) {
        S.dlg.querySelectorAll('#swdTools .bt2.on').forEach(b => b.classList.remove('on'));
        let btn;
        const ptb = $('#swdPtBtn', S.dlg); ptb.title = 'Periodic table: pick any element';
        if (t === 'atom') {
            S.sk.setTool('atom', { element: el }); btn = S.dlg.querySelector(`[data-swd=el][data-el="${el}"]`);
            if (!btn) { btn = ptb; ptb.title = 'Periodic table (current element: ' + el + ')'; }
        }
        else if (t === 'ring') { const r = RINGS[Number($('#swdRing', S.dlg).value) || 0]; S.sk.setTool('ring', { ringN: r[0], arom: !!r[2] }); btn = S.dlg.querySelector('[data-swd=ring]'); }
        else if (t === 'group') { const sm = groupSmiles($('#swdGroup', S.dlg).value); if (!sm) return; S.sk.setTool('group', { group: sm }); btn = S.dlg.querySelector('[data-swd=group]'); }
        else { S.sk.setTool(t); btn = S.dlg.querySelector(`[data-swd=tool][data-t="${t}"]`); }
        if (btn) btn.classList.add('on');
    }
    function setKind(k) {
        S.kind = k;
        S.dlg.querySelectorAll('[data-swd=kind]').forEach(b => b.classList.toggle('on', b.dataset.k === k));
        $('#swdQ', S.dlg).placeholder = k === 'cas' ? '100-06-1' : k === 'smiles' ? 'COc1ccc(cc1)C(C)=O' : "4'-methoxyacetophenone";
    }

    const val = (label, v, key, title, html) => `<label class="swd-f1"><span>${label}</span><span class="swd-v${key ? '' : ' ro'}"${title ? ` title="${esc(title)}"` : ''}><span class="t">${html || esc(v)}</span>${key ? `<span class="u"><input type="checkbox" data-use="${key}" checked aria-label="Use the ${label}"> use</span>` : ''}</span></label>`;
    const sub = f => esc(f).replace(/(\d+)/g, '<sub>$1</sub>');
    function renderLocal() {
        const box = $('#swdLocal', S.dlg), w = worked(S.sk.mol, S.opts && S.opts.adduct);
        S.local = w;
        if (!w) { box.innerHTML = '<p class="swd-empty">Draw a structure, or search PubChem.</p>'; refreshButtons(); return; }
        if (w.error) { box.innerHTML = `<p class="swd-empty bad">${esc(w.error)}</p>`; refreshButtons(); return; }
        const ea = w.ea ? Object.keys(w.ea).map(k => `${k} ${w.ea[k].toFixed(2)}`).join(', ') : '';
        let style = 'iupac'; try { if (root.localStorage.getItem('logidft.siw.nameStyle') === 'chemdraw') style = 'chemdraw'; } catch (e) { /* private mode */ }
        const g = SIW.iupac ? SIW.iupac.name(S.sk.mol, { style }) : { ok: false, reason: 'The name generator is not loaded.' };
        const styleSel = `<label class="swd-ns">Name Style <select id="swdNameStyle" class="bsel" aria-label="Name style"><option value="iupac"${style === 'iupac' ? ' selected' : ''}>IUPAC 2013</option><option value="chemdraw"${style === 'chemdraw' ? ' selected' : ''}>ChemDraw</option></select></label>`;
        S.gen = g.ok ? g.name : '';
        const genH = g.ok
            ? val('IUPAC Name', g.name, 'gen') + (g.notes.length ? `<p class="swd-empty">${g.notes.map(esc).join(' ')}</p>` : '') + `<div class="swd-nsrow">${styleSel}</div>`
            : `<label class="swd-f1"><span>IUPAC Name</span><span class="swd-v ro"><span class="t swd-cant">Cannot name: ${esc(g.reason)}</span></span></label><div class="swd-nsrow">${styleSel}</div>`;
        box.innerHTML = genH + `<div class="swd-g">${val('Molecular Formula', w.formula, 'formula', '', sub(w.formula))}${val('MW (g/mol)', w.mw.toFixed(2), '')}
            ${val(`Exact Mass ${esc(w.adduct)}`, w.ion.ok ? w.ion.mz.toFixed(4) : '—', '', w.ion.ok ? 'm/z of the ion, for the HRMS calcd. value' : w.ion.error)}${val('Elemental Analysis (Calcd.)', ea || '—', '')}</div>
            ${val('SMILES', w.smiles || '—', '', '', `<code>${esc(w.smiles || '—')}</code>`)}
            ${w.parts > 1 ? '<p class="swd-empty bad">The drawing has more than one piece: the formula covers all of them.</p>' : ''}${w.charge ? `<p class="swd-empty">Overall charge ${w.charge > 0 ? '+' : ''}${w.charge}: the formula is the drawn species.</p>` : ''}`;
        refreshButtons();
    }
    function renderPC() {
        const box = $('#swdPC', S.dlg), p = S.pc, open = $('#swdOpen', S.dlg);
        if (!p) { box.innerHTML = '<p class="swd-empty">Search by name, CAS No. or SMILES, or look up the drawing.</p>'; open.hidden = true; refreshButtons(); return; }
        if (p.none) { box.innerHTML = `<p class="swd-empty">${esc(p.none)}</p>`; open.hidden = true; refreshButtons(); return; }
        const match = S.local && S.local.formula && p.formula ? S.local.formula === SIW.chem.hill(SIW.chem.parseFormula(p.formula).counts || {}) || S.local.formula === p.formula : true;
        box.innerHTML = `${val('IUPAC Name', p.iupac || '—', p.iupac ? 'iupac' : '')}
            <div class="swd-g">${val('CAS No.', p.cas || 'not listed', p.cas ? 'cas' : '')}${val('PubChem CID', String(p.cid), '')}</div>
            ${val('Common Name', p.title || '—', p.title ? 'title' : '')}
            ${(o => o.length ? val('Other Names', o.slice(0, 5).join(' · '), '') : '')(p.others.filter(x => x.toLowerCase() !== String(p.title).toLowerCase()))}
            ${match ? '' : `<p class="swd-empty bad">PubChem's formula (${esc(p.formula)}) differs from the drawing: check the structure.</p>`}`;
        S.dlg.querySelectorAll('#swdPC [data-use=title]').forEach(x => { x.checked = S.opts.mode === 'reagent'; });
        S.dlg.querySelectorAll('#swdPC [data-use=iupac]').forEach(x => { x.checked = S.opts.mode !== 'reagent'; });
        if (p.iupac) S.dlg.querySelectorAll('#swdLocal [data-use=gen]').forEach(x => { x.checked = false; });
        open.href = `https://pubchem.ncbi.nlm.nih.gov/compound/${p.cid}`; open.hidden = false;
        refreshButtons();
    }
    function renderHits() {
        const box = $('#swdHits', S.dlg);
        box.innerHTML = S.hits.length > 1 ? 'Found: ' + S.hits.map((h, i) => `<button type="button" class="swd-hit${S.pc && S.pc.cid === h.cid ? ' on' : ''}" data-swd="hit" data-i="${i}">${esc(h.title || 'CID ' + h.cid)} · CID ${h.cid}</button>`).join('') : '';
    }
    function refreshButtons() {
        const d = S.dlg, ok = !!(S.local && !S.local.error) || !!S.pc && !S.pc.none;
        $('#swdUse', d).disabled = !ok; $('#swdReagent', d).disabled = !ok;
    }

    async function search() {
        const q = $('#swdQ', S.dlg).value.trim(); if (!q) { $('#swdQ', S.dlg).focus(); return; }
        if (S.kind === 'cas' && !isCAS(q)) { say('That is not a valid CAS number (form 100-06-1, with a correct check digit).', true); return; }
        const tok = ++S.token; say('Searching PubChem…');
        try {
            const cids = await findCids(S.kind, q);
            if (tok !== S.token) return;
            if (!cids.length) { S.hits = []; renderHits(); say(`PubChem has nothing for "${q}". Check the spelling, or try the CAS number.`, true); return; }
            S.hits = await properties(cids);
            if (tok !== S.token) return;
            if (!S.hits.length) { say('PubChem sent no details.', true); return; }
            await choose(0, tok, true);
        } catch (e) { if (tok === S.token) say(e.message, true); }
    }
    async function choose(i, tok, loadStructure) {
        const h = S.hits[i]; if (!h) return;
        tok = tok || ++S.token;
        say('Loading from PubChem…');
        const [syn, mol] = await Promise.all([synonyms(h.cid), loadStructure ? sdf2d(h.cid) : null]);
        if (tok !== S.token) return;
        S.pc = Object.assign({}, h, syn, { fromDrawing: false });
        if (mol) { S.sk.setMol(mol, { keepHistory: true }); }
        S.pc.fromDrawing = false;
        renderLocal(); renderPC(); renderHits();
        say(mol ? `Loaded ${h.title || 'CID ' + h.cid} from PubChem. Edit the drawing freely.` : `Details of ${h.title || 'CID ' + h.cid} loaded.`);
    }
    async function lookUpDrawing() {
        const w = S.local; if (!w || !w.smiles) { say('Draw a structure first.', true); return; }
        const tok = ++S.token; say('Looking up the drawing in PubChem…');
        try {
            const cids = await findCids('smiles', w.smiles);
            if (tok !== S.token) return;
            if (!cids.length) { S.pc = { none: 'This structure is not in PubChem (likely a new compound). Name it yourself; the formula and masses above are ready to use.' }; S.hits = []; renderHits(); renderPC(); say(''); return; }
            S.hits = await properties(cids);
            if (tok !== S.token || !S.hits.length) return;
            await choose(0, tok, false);
            if (S.pc) { S.pc.fromDrawing = true; S.sentSmiles = w.smiles; }
        } catch (e) { if (tok === S.token) say(e.message, true); }
    }

    function picked() {
        const use = k => { const b = S.dlg.querySelector(`[data-use="${k}"]`); return !!b && b.checked; };
        const w = S.local && !S.local.error ? S.local : null, p = S.pc && !S.pc.none ? S.pc : null;
        const out = {}, reagent = S.opts.mode === 'reagent';
        if (p) {   // a reagent goes by its common name first, a compound by its IUPAC name first
            const order = reagent ? ['title', 'iupac'] : ['iupac', 'title'];
            const k = order.find(x => use(x) && p[x]); if (k) out.name = p[k];
            out.title = p.title || ''; out.iupac = p.iupac || '';
        }
        if (!out.name && S.gen && use('gen')) out.name = S.gen;   // the generated name, when PubChem gave none (or it is not ticked)
        if (w && use('formula')) out.formula = w.formula;
        else if (!w && p && p.formula) out.formula = p.formula;
        if (w) out.mw = w.mw.toFixed(2);
        else if (p && Number(p.mw) > 0) out.mw = Number(p.mw).toFixed(2);
        if (p && use('cas')) out.cas = p.cas;
        if (w && $('#swdKeep', S.dlg).checked && S.opts.mode !== 'reagent') out.mol = cleanMol(JSON.parse(JSON.stringify(S.sk.mol)));
        return out;
    }

    function onClick(e) {
        const t = e.target.closest('[data-swd]'); if (!t) return;
        const a = t.dataset.swd;
        if (a === 'close') { S.dlg.close(); return; }
        if (a === 'kind') { setKind(t.dataset.k); $('#swdQ', S.dlg).focus(); return; }
        if (a === 'search') { search(); return; }
        if (a === 'hit') { choose(Number(t.dataset.i), 0, !S.pc || !S.pc.fromDrawing).catch(err => say(err.message, true)); return; }
        if (a === 'tool') { pickTool(t.dataset.t); return; }
        if (a === 'el') { pickTool('atom', t.dataset.el); return; }
        if (a === 'pt') { showPT(); return; }
        if (a === 'ring' || a === 'group') { pickTool(a); return; }
        if (a === 'undo') { S.sk.undo(); return; }
        if (a === 'redo') { S.sk.redo(); return; }
        if (a === 'clear') { S.sk.clear(); return; }
        if (a === 'fit') { S.sk.fit(); S.sk.draw(); return; }
        if (/^sel-/.test(a)) { const k = { 'sel-dup': () => S.sk.duplicateSel(), 'sel-fliph': () => S.sk.flipSel('h'), 'sel-flipv': () => S.sk.flipSel('v'), 'sel-rotl': () => S.sk.rotateSel(-15), 'sel-rotr': () => S.sk.rotateSel(15), 'sel-del': () => S.sk.deleteSel(), 'sel-none': () => S.sk.clearSel() }[a]; if (k) k(); return; }
        if (a === 'clean') { if (!S.sk.mol.atoms.length) return; const m = JSON.parse(JSON.stringify(S.sk.mol)); NS.layout2D(m, { keep: true }); S.sk.setMol(m, { keepHistory: true }); return; }
        if (a === 'lookup') { lookUpDrawing(); return; }
        if (a === 'use' || a === 'reagent') {
            const r = picked();
            const done = S.opts.onUse && S.opts.onUse(r, a === 'reagent' ? 'reagent' : S.opts.mode);
            if (done !== false) S.dlg.close();
        }
    }

    /**
     * opts: { mode: 'compound' | 'reagent', label (shown in the title), query (search box), mol (a saved drawing),
     *         adduct (HRMS ion of the compound), reagentToo (also offer "Add as Reagent"), onUse(result, as) }
     */
    function open(opts) {
        if (!NS.Sketcher || !NS.chem) return false;
        if (!S.dlg) build();
        S.opts = opts || {}; S.pc = null; S.hits = []; S.token++;
        const d = S.dlg;
        $('#swdFor', d).textContent = S.opts.label || '';
        $('#swdQ', d).value = S.opts.query || '';
        setKind(isCAS(S.opts.query) ? 'cas' : 'name');
        $('#swdUse', d).textContent = S.opts.mode === 'reagent' ? 'Use for This Reagent' : `Use for Compound${S.opts.id ? ' ' + S.opts.id : ''}`;
        $('#swdReagent', d).hidden = S.opts.mode === 'reagent' || !S.opts.reagentToo;
        $('#swdKeepL', d).hidden = S.opts.mode === 'reagent';
        say('');
        if (d.showModal) d.showModal(); else d.setAttribute('open', '');
        S.sk.setTheme(doc.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');   // follows the app's theme
        S.sk.resize();
        const m = cleanMol(S.opts.mol);
        S.sk.setMol(m || { atoms: [], bonds: [] });
        pickTool('bond');
        renderLocal(); renderPC(); renderHits();
        (m ? S.sk.cv : $('#swdQ', d)).focus();
        return true;
    }

    // for the scheme sketcher (siwriter/scheme.js): the same toolbar, groups, periodic table and PubChem look-up
    const kit = { RINGS, groupSmiles, ptGrid, ensure: () => { if (!S.dlg) build(); return S.dlg; }, findCids, properties, sdf2d };
    SIW.draw = { open, isCAS, readStructure, worked, cleanMol, kit, _state: S };
})(typeof window !== 'undefined' ? window : globalThis);
