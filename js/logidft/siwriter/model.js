/*
 * LogiDFT SI Writer - the project (one JSON object), saved in this browser and exported / imported as .json.
 * Nothing is uploaded.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const SIW = (NS.SIW = NS.SIW || {});
    const KEY = 'logidft.siw.project';
    const VERSION = 1;

    let seq = 0;
    const uid = p => (p || 'x') + Date.now().toString(36) + (seq++).toString(36);

    const ROLES = ['product', 'starting material', 'application', 'mechanistic', 'intermediate'];

    function newCompound(id, name) {
        return {
            id: id || '', name: name || '', role: 'product', formula: '', cas: '', known: false, chiral: false, solid: false,
            procedure: '', appearance: '', yield: { mass: '', massUnit: 'mg', mmol: '', pct: '', note: '' }, limitingMmol: '',
            dr: '', drMethod: '', ee: '', refs: [], note: '',
            data: {
                tlc: { eluent: '', ratio: '', rf: '', stain: '' },
                h1: { freq: '400', solvent: 'CDCl3', peaks: [], raw: '' },
                c13: { freq: '101', solvent: 'CDCl3', peaks: [], raw: '' },
                f19: { freq: '376', solvent: 'CDCl3', peaks: [], raw: '' },
                p31: { freq: '162', solvent: 'CDCl3', peaks: [], raw: '' },
                b11: { freq: '128', solvent: 'CDCl3', peaks: [], raw: '' },
                si29: { freq: '79', solvent: 'CDCl3', peaks: [], raw: '' },
                ir: { mode: 'Neat', bands: [], raw: '' },
                hrms: { source: 'ESI', formula: '', adduct: '[M+Na]+', found: '', calcd: '', electron: false, raw: '' },
                ea: { found: { C: '', H: '', N: '', S: '' } },
                mp: { lo: '', hi: '', solvent: '' },
                rot: { value: '', temp: '', c: '', solvent: 'CHCl3' },
                // enantiomeric ratio and the chiral HPLC / SFC conditions it was measured with
                er: { ratio: '', method: 'HPLC', column: '', eluent: '', flow: '', temp: '', lambda: '', tMinor: '', tMajor: '' },
                other: ''
            },
            spectra: [],
            rx: SIW.auto ? SIW.auto.newReaction() : null, procAuto: ''
        };
    }

    const SECTION_DEFAULTS = [
        ['General Methods', ''], ['Procedures for Starting Materials Synthesis', ''], ['General Procedures', ''],
        ['Characterization Data of Products', ''], ['Procedures for Applications', ''], ['Mechanistic Studies', ''],
        ['DFT Calculations', 'dft'], ['Crystallography Data', ''], ['References', 'refs'], ['NMR Spectra of New Compounds', 'spectra']
    ];

    function newProject() {
        return {
            app: 'LogiDFT-SIWriter', version: VERSION,
            meta: { title: '', authors: '', affiliation: '', email: '', paperRef: '' },
            settings: {
                journal: 'acs', refStyle: 'acs', hrmsTolPpm: 5, eaTol: 0.4,
                // spectra pages and the links between them and the compound entries
                linkMode: 'type', linkLook: 'button', linkColor: '', backColor: '', linkLabel: 'View {type}', backLink: true, backLabel: 'View Procedure', dftFromAnalyse: true, dict: [], spell: true, rxLive: true,
                captionNMR: '{type} ({freq} MHz, {solvent}) spectra of compound {id}.', captionOther: '{type} of compound {id}.', perPage: 2,
                hplcSection: true   // HPLC, IR and other spectra each in their own section after the NMR spectra (made when the first such spectrum is added)
            },
            style: SIW.style ? SIW.style.preset('acs') : null,
            sections: SECTION_DEFAULTS.map(([title, kind]) => ({ id: uid('s'), title, kind, blocks: [] })),
            compounds: [], references: [], generalProcedures: [],
            // review: comments on parts of the SI (from the checks or typed), exported as Word comments
            review: { reviewer: '', comments: [] }
        };
    }

    // ------------------------------------------------------------------ lookups
    const compoundById = (P, id) => P.compounds.find(c => c.id === id) || null;
    const sectionOf = (P, cid) => P.sections.find(s => s.blocks.some(b => b.type === 'compound' && b.cid === cid)) || null;
    /** Section numbers: auto sections (References, Spectra) count like any other. */
    const sectionNumber = (P, sid) => P.sections.findIndex(s => s.id === sid) + 1;
    const refNumber = (P, rid) => { const i = P.references.findIndex(r => r.id === rid); return i < 0 ? null : i + 1; };

    /** Compounds in document order (as they appear in the sections), then any that are in no section. */
    function orderedCompounds(P) {
        const seen = new Set(), out = [];
        P.sections.forEach(s => s.blocks.forEach(b => { if (b.type === 'compound' && !seen.has(b.cid)) { const c = compoundById(P, b.cid); if (c) { seen.add(b.cid); out.push(c); } } }));
        P.compounds.forEach(c => { if (!seen.has(c.id)) out.push(c); });
        return out;
    }

    function addCompound(P, sid, id, name, afterBlockId) {
        const c = newCompound(id, name);
        P.compounds.push(c);
        const s = P.sections.find(x => x.id === sid) || P.sections[3];
        const blk = { id: uid('b'), type: 'compound', cid: c.id };
        const at = afterBlockId ? s.blocks.findIndex(b => b.id === afterBlockId) + 1 : s.blocks.length;
        s.blocks.splice(at > 0 ? at : s.blocks.length, 0, blk);
        return c;
    }
    function renameCompound(P, oldId, newId) {
        const c = compoundById(P, oldId); if (!c || !newId || compoundById(P, newId)) return false;
        c.id = newId;
        P.sections.forEach(s => s.blocks.forEach(b => {
            if (b.type === 'compound' && b.cid === oldId) b.cid = newId;
            if (typeof b.text === 'string') b.text = b.text.replace(new RegExp(`\\{\\{\\s*(compound|cmp)\\s*:\\s*${oldId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\}\\}`, 'g'), `{{compound:${newId}}}`);
        }));
        P.compounds.forEach(x => { x.procedure = String(x.procedure || '').replace(new RegExp(`\\{\\{\\s*(compound|cmp)\\s*:\\s*${oldId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\}\\}`, 'g'), `{{compound:${newId}}}`); });
        return true;
    }
    function removeCompound(P, id) {
        P.compounds = P.compounds.filter(c => c.id !== id);
        P.sections.forEach(s => { s.blocks = s.blocks.filter(b => !(b.type === 'compound' && b.cid === id)); });
    }

    // ------------------------------------------------------------------ persistence
    /** Fills in fields added in later versions, so old projects open. */
    function upgrade(P) {
        const base = newProject();
        P = Object.assign({}, base, P);
        P.meta = Object.assign({}, base.meta, P.meta);
        const hadHplc = !!P.settings && Object.prototype.hasOwnProperty.call(P.settings, 'hplcSection');
        P.settings = Object.assign({}, base.settings, P.settings);
        if (!hadHplc) P.settings.hplcSection = false;   // projects saved before the HPLC section keep their traces with the spectra
        if (SIW.style) P.style = SIW.style.upgrade(P.style);
        P.compounds = (P.compounds || []).map(c => {
            const d = newCompound();
            const out = Object.assign({}, d, c);
            out.yield = Object.assign({}, d.yield, c.yield);
            out.data = Object.assign({}, d.data);
            Object.keys(d.data).forEach(k => { out.data[k] = typeof d.data[k] === 'object' ? Object.assign({}, d.data[k], (c.data || {})[k]) : ((c.data || {})[k] !== undefined ? c.data[k] : d.data[k]); });
            out.data.ea.found = Object.assign({}, d.data.ea.found, ((c.data || {}).ea || {}).found);
            if (!out.data.hrms.formula && out.formula) out.data.hrms.formula = out.formula;
            if (SIW.auto) { const r = SIW.auto.newReaction(); out.rx = Object.assign(r, c.rx || {}); out.rx.rows = (out.rx.rows || []).map(x => Object.assign({ name: '', equiv: '', mw: '', conc: '', amount: '' }, x)); }
            // from a project file: a CAS No. is a short string, a drawing only known elements and valid bonds
            const cas = v => (typeof v === 'string' ? v.trim().slice(0, 20) : '');
            out.cas = cas(c.cas);
            if (out.rx) out.rx.rows.forEach(x => { if (x.cas !== undefined) x.cas = cas(x.cas); });
            const mol = c.mol && SIW.draw ? SIW.draw.cleanMol(c.mol) : null;
            if (mol) out.mol = mol; else delete out.mol;
            return out;
        });
        P.sections = (P.sections || []).map(s => Object.assign({ id: uid('s'), title: '', kind: '', blocks: [] }, s));
        // a scheme drawing kept with a picture comes from a project file: only known elements, finite numbers, short text
        const cleanImgs = list => (Array.isArray(list) ? list : []).forEach(im => { if (im && typeof im === 'object' && im.scheme !== undefined) { const m = SIW.scheme ? SIW.scheme.cleanScheme(im.scheme) : null; if (m) im.scheme = m; else delete im.scheme; } });
        P.compounds.forEach(c => (Array.isArray(c.figs) ? c.figs : []).forEach(f => cleanImgs(f && f.imgs)));
        P.sections.forEach(s => (Array.isArray(s.blocks) ? s.blocks : []).forEach(b => cleanImgs(b && b.imgs)));
        P.references = Array.isArray(P.references) ? P.references : [];
        P.review = cleanReview(P.review);
        const RI = SIW.refimport;
        if (RI) {
            P.settings.refStyle = RI.styleOf(P.settings.refStyle);
            // the structured data of a reference comes from a file: keep only the known, short fields
            P.references.forEach(r => { if (r && r.src !== undefined) { const c = RI.cleanSrc(r.src); if (c) r.src = c; else delete r.src; } });
        }
        return P;
    }
    /** Review comments come from a project file, which is untrusted: keep only short strings of the known shape. */
    function cleanReview(r) {
        const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
        const out = { reviewer: str(r && r.reviewer, 80), comments: [] };
        const list = r && Array.isArray(r.comments) ? r.comments.slice(0, 2000) : [];
        list.forEach((c, i) => {
            if (!c || typeof c !== 'object') return;
            const key = str(c.key, 200);
            if (!/^(meta|toc|[cbs]:[^"<>]{1,190})$/.test(key)) return;
            const text = str(c.text, 5000).trim();
            if (!text) return;
            const o = { id: /^[A-Za-z0-9_-]{1,40}$/.test(c.id) ? c.id : 'k' + i, key, where: str(c.where, 200), text, author: str(c.author, 80),
                date: !isNaN(Date.parse(c.date)) ? new Date(c.date).toISOString() : new Date().toISOString(),
                from: c.from === 'check' ? 'check' : 'manual', level: ['error', 'warn', 'info'].includes(c.level) ? c.level : '', done: c.done === true };
            if (c.fix && typeof c.fix === 'object' && str(c.fix.bad, 200)) o.fix = { bad: str(c.fix.bad, 200), pre: str(c.fix.pre, 60), rep: str(c.fix.rep, 200) };
            out.comments.push(o);
        });
        return out;
    }
    function load() {
        try { const t = root.localStorage && root.localStorage.getItem(KEY); if (t) return upgrade(JSON.parse(t)); } catch (e) { /* unreadable: start fresh */ }
        return null;
    }
    function save(P) {
        try { root.localStorage.setItem(KEY, JSON.stringify(P)); return true; } catch (e) { return false; }
    }
    function fromJSON(text) {
        const P = JSON.parse(text);
        if (!P || P.app !== 'LogiDFT-SIWriter') throw new Error('This is not an SI Writer project (.json).');
        return upgrade(P);
    }
    const toJSON = P => JSON.stringify(P, null, 1);

    const isHPLC = t => t === 'hplc' || t === 'hplcrac';
    // Spectra sections: 'spectra' holds every NMR spectrum; HPLC, IR and other spectra get their own section after it.
    const SPEC_KINDS = ['spectra', 'hplc', 'ir', 'otherspec'];
    const SPEC_TITLE = { hplc: 'HPLC Traces', ir: 'IR Spectra', otherspec: 'Other Spectra' };
    const isSpecKind = k => SPEC_KINDS.includes(k);
    /** The section a spectrum of type t belongs in. */
    const specKind = t => isHPLC(t) ? 'hplc' : t === 'ir' ? 'ir' : t === 'other' ? 'otherspec' : 'spectra';
    /**
     * With the setting on, an HPLC / IR / other section is there exactly while the project has spectra of that kind:
     * made (after the NMR spectra) when the first one is added, taken away when the last one goes. With it off, those
     * sections go and every spectrum is shown in the spectra section. Returns true when the sections changed.
     */
    function syncSpectraSections(p) {
        let changed = false;
        const have = new Set();
        if (p.settings.hplcSection) p.compounds.forEach(c => (c.spectra || []).forEach(sp => have.add(specKind(sp.type))));
        ['hplc', 'ir', 'otherspec'].forEach(k => {
            const at = p.sections.findIndex(s => s.kind === k);
            if (have.has(k) && at < 0) {
                // after the last spectra section that comes before it in the order NMR, HPLC, IR, other
                let after = -1;
                SPEC_KINDS.slice(0, SPEC_KINDS.indexOf(k)).forEach(q => { const i = p.sections.findIndex(s => s.kind === q); if (i > after) after = i; });
                p.sections.splice(after < 0 ? p.sections.length : after + 1, 0, { id: uid('s'), title: SPEC_TITLE[k], kind: k, blocks: [] });
                changed = true;
            } else if (!have.has(k) && at >= 0) { p.sections.splice(at, 1); changed = true; }
        });
        return changed;
    }
    const syncHplcSection = p => syncSpectraSections(p);
    SIW.model = { KEY, isHPLC, isSpecKind, specKind, syncSpectraSections, syncHplcSection, VERSION, ROLES, uid, cleanReview, newProject, newCompound, compoundById, sectionOf, sectionNumber, refNumber, orderedCompounds,
        addCompound, renameCompound, removeCompound, upgrade, load, save, fromJSON, toJSON };
})(typeof window !== 'undefined' ? window : globalThis);
