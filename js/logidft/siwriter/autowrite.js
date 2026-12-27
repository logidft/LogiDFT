/*
 * LogiDFT SI Writer - text written from the data.
 *  - molar masses of reagents from their name (common reagents and solvents) or formula with the usual abbreviations
 *    (Pd(OAc)2, Ni(acac)2, Et3N, PhB(OH)2, tBuOK, B2pin2 …), and densities of liquids;
 *  - the procedure of a compound from its reaction table (amounts, mmol, equiv / mol % worked out);
 *  - the yield (mmol and %) from the isolated mass;
 *  - the General Methods paragraphs from what the project actually contains.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const SIW = (NS.SIW = NS.SIW || {});
    const has = v => v !== undefined && v !== null && String(v).trim() !== '';
    const num = v => { const n = Number(String(v === undefined || v === null ? '' : v).replace(',', '.').trim()); return String(v || '').trim() !== '' && Number.isFinite(n) ? n : null; };

    // ---- reagents known by name: [names (first is printed), MW, density g/mL (liquids)]
    const NAMED = [
        ['CH2Cl2|DCM|dichloromethane|methylene chloride', 84.93, 1.326], ['CHCl3|chloroform', 119.38, 1.489], ['THF|tetrahydrofuran', 72.11, 0.889],
        ['toluene|PhMe', 92.14, 0.867], ['benzene', 78.11, 0.876], ['MeCN|acetonitrile|CH3CN', 41.05, 0.786], ['DMF|N,N-dimethylformamide', 73.09, 0.944],
        ['DMA|DMAc|N,N-dimethylacetamide', 87.12, 0.937], ['DMSO|dimethyl sulfoxide', 78.13, 1.100], ['NMP', 99.13, 1.028], ['MeOH|methanol', 32.04, 0.792],
        ['EtOH|ethanol', 46.07, 0.789], ['iPrOH|isopropanol|2-propanol|IPA', 60.10, 0.786], ['tBuOH|tert-butanol', 74.12, 0.775], ['EtOAc|ethyl acetate', 88.11, 0.902],
        ['Et2O|diethyl ether|ether', 74.12, 0.713], ['hexane|hexanes|n-hexane', 86.18, 0.659], ['pentane|n-pentane', 72.15, 0.626], ['heptane|n-heptane', 100.20, 0.684],
        ['1,4-dioxane|dioxane', 88.11, 1.033], ['DCE|1,2-dichloroethane', 98.96, 1.253], ['DME|1,2-dimethoxyethane', 90.12, 0.868], ['acetone', 58.08, 0.784],
        ['H2O|water', 18.02, 1.000], ['HFIP|hexafluoroisopropanol', 168.04, 1.596], ['TFE|2,2,2-trifluoroethanol', 100.04, 1.383], ['PhCF3|trifluorotoluene', 146.11, 1.19],
        ['DMC|dimethyl carbonate', 90.08, 1.069], ['PhCl|chlorobenzene', 112.56, 1.106], ['MTBE|TBME', 88.15, 0.740], ['CPME', 100.16, 0.86], ['2-MeTHF', 86.13, 0.854],
        ['xylene|xylenes', 106.17, 0.86], ['mesitylene', 120.19, 0.864], ['MeNO2|nitromethane', 61.04, 1.137], ['anisole', 108.14, 0.995], ['CCl4', 153.82, 1.594],
        ['Et3N|TEA|triethylamine', 101.19, 0.726], ['DIPEA|iPr2NEt|DIEA|Hünig\'s base', 129.25, 0.742], ['pyridine', 79.10, 0.982], ['2,6-lutidine', 107.15, 0.920],
        ['DBU', 152.24, 1.018], ['TMEDA', 116.21, 0.775], ['AcOH|acetic acid', 60.05, 1.049], ['TFA|trifluoroacetic acid', 114.02, 1.489], ['TfOH', 150.08, 1.696],
        ['MsOH', 96.10, 1.481], ['Ac2O|acetic anhydride', 102.09, 1.082], ['AcCl|acetyl chloride', 78.50, 1.104], ['BzCl|benzoyl chloride', 140.57, 1.211],
        ['MsCl', 114.55, 1.480], ['TMSCl', 108.64, 0.856], ['TBSOTf', 264.34, 1.151], ['TMSOTf', 222.26, 1.225], ['Tf2O', 282.14, 1.677], ['MeI|iodomethane', 141.94, 2.28],
        ['BnBr|benzyl bromide', 171.04, 1.438], ['allyl bromide', 120.98, 1.398], ['ethyl bromoacetate', 167.00, 1.506], ['benzaldehyde|PhCHO', 106.12, 1.044],
        ['acetophenone', 120.15, 1.028], ['styrene', 104.15, 0.906], ['aniline|PhNH2', 93.13, 1.022], ['morpholine', 87.12, 0.999], ['piperidine', 85.15, 0.862],
        ['pyrrolidine', 71.12, 0.866], ['DIAD', 202.21, 1.027], ['TMSCN', 99.21, 0.744], ['HMPA', 179.20, 1.03], ['Et3SiH', 116.28, 0.728], ['PhSiH3', 108.21, 0.877],
        ['HBpin|pinacolborane', 127.98, 0.882], ['BF3·OEt2|BF3·Et2O', 141.93, 1.15], ['TiCl4', 189.68, 1.73], ['Ti(OiPr)4', 284.22, 0.96], ['SOCl2|thionyl chloride', 118.97, 1.638],
        ['(COCl)2|oxalyl chloride', 126.93, 1.478], ['POCl3', 153.33, 1.645], ['Br2', 159.81, 3.10], ['Boc2O', 218.25, 0.95],
        ['DMAP', 122.17], ['NBS', 177.98], ['NCS', 133.53], ['NIS', 224.98], ['DDQ', 227.00], ['mCPBA|m-CPBA', 172.57], ['TBAF', 261.46], ['TBAB', 322.37], ['TBAI', 369.37],
        ['DCC', 206.33], ['EDC·HCl|EDCI', 191.70], ['HATU', 380.23], ['HOBt', 135.12], ['XPhos', 476.72], ['SPhos', 410.53], ['RuPhos', 466.65], ['BrettPhos', 536.77],
        ['JohnPhos', 298.40], ['Xantphos', 578.62], ['BINAP', 622.67], ['DPEphos', 538.58], ['dppf', 554.38], ['dppe', 398.42], ['dppp', 412.45], ['DABCO', 112.17],
        ['TEMPO', 156.25], ['AIBN', 164.21], ['DMP|Dess–Martin periodinane|Dess-Martin periodinane', 424.14], ['IBX', 280.02], ['PCC', 215.56], ['LiHMDS', 167.33],
        ['NaHMDS', 183.37], ['KHMDS', 199.48], ['LDA', 107.12], ['n-BuLi|nBuLi', 64.06], ['s-BuLi', 64.06], ['t-BuLi', 64.06], ['DIBAL-H|DIBAL', 142.22],
        ['4CzIPN', 788.89], ['Ir(ppy)3', 654.78], ['[Ir(dF(CF3)ppy)2(dtbbpy)]PF6', 1122.88], ['Ru(bpy)3Cl2·6H2O', 748.62], ['Ru(bpy)3(PF6)2', 859.55],
        ['eosin Y', 691.85], ['Hantzsch ester', 253.30], ['B2pin2', 253.94], ['Pd(dppf)Cl2|PdCl2(dppf)', 731.70], ['NiCl2·glyme|NiCl2·DME', 219.70], ['CuTC', 190.71],
        ['Mn', 54.94], ['Zn', 65.38], ['Mg', 24.31]
    ];
    const NAME_MAP = new Map();
    NAMED.forEach(([names, mw, d]) => names.split('|').forEach(n => NAME_MAP.set(n.toLowerCase(), { name: names.split('|')[0], mw, d: d || null })));

    // ---- abbreviations inside formulas
    const ABBR = {
        tBu: 'C4H9', nBu: 'C4H9', sBu: 'C4H9', iBu: 'C4H9', iPr: 'C3H7', nPr: 'C3H7', Ph: 'C6H5', Me: 'CH3', Et: 'C2H5', Pr: 'C3H7', Bu: 'C4H9', Pent: 'C5H11', Hex: 'C6H13', Bn: 'C7H7', Bz: 'C7H5O', Ac: 'C2H3O', Piv: 'C5H9O',
        Ts: 'C7H7SO2', Ms: 'CH3SO2', Tf: 'CF3SO2', Cy: 'C6H11', 'Cp*': 'C10H15', Cp: 'C5H5', Mes: 'C9H11', Tol: 'C7H7', acac: 'C5H7O2', dba: 'C17H14O', cod: 'C8H12',
        py: 'C5H5N', bpy: 'C10H8N2', dtbbpy: 'C18H24N2', phen: 'C12H8N2', ppy: 'C11H8N', pin: 'C6H12O2', Boc: 'C5H9O2', Cbz: 'C8H7O2', TMS: 'C3H9Si', TBS: 'C6H15Si',
        TIPS: 'C9H21Si', TES: 'C6H15Si', dppf: 'C34H28FeP2', glyme: 'C4H10O2', DME: 'C4H10O2', THF: 'C4H8O', MeCN: 'C2H3N', dmso: 'C2H6OS'
    };
    const ABBR_KEYS = Object.keys(ABBR).sort((a, b) => b.length - a.length);

    /** Formula text with the abbreviations written out, or null when something is not understood. */
    function expand(f) {
        let s = String(f || '').trim()
            .replace(/^\(?[±+\-]?\)?-?/, '')
            .replace(/\b\d+(?:,\d+)*-(?=[A-Za-z(])/g, '')              // locants: 4-MeOC6H4 …
            .replace(/(^|[^A-Za-z])(?:n|s|t|i|sec|tert|iso)-?(?=Bu|Pr|Pent)/g, '$1')   // isomers weigh the same
            .replace(/\s+/g, '');
        let out = '', i = 0;
        while (i < s.length) {
            const ch = s[i];
            if (/[\d()[\]{}·.•]/.test(ch)) { out += ch; i++; continue; }
            const ab = ABBR_KEYS.find(k => s.startsWith(k, i));
            if (ab) { out += '(' + ABBR[ab] + ')'; i += ab.length; continue; }
            const m = /^[A-Z][a-z]?/.exec(s.slice(i));
            if (m && isElement(m[0])) { out += m[0]; i += m[0].length; continue; }
            if (m && isElement(m[0][0])) { out += m[0][0]; i += 1; continue; }
            return null;
        }
        return out;
    }
    const isElement = sym => { try { const r = SIW.chem.parseFormula(sym); return !r.error && Number.isFinite(SIW.chem.molarMass(r.counts)) && SIW.chem.molarMass(r.counts) > 0; } catch (e) { return false; } };

    /** { name, mw, d, how } for a reagent name, compound number or formula. */
    function reagent(name, P) {
        const n = String(name || '').trim(); if (!n) return null;
        const c = P && P.compounds.find(x => x.id === n);
        if (c) {
            const f = has(c.formula) ? SIW.chem.parseFormula(c.formula) : null;
            return { name: n, cid: n, mw: f && !f.error ? SIW.chem.molarMass(f.counts) : null, d: null, how: 'compound' };
        }
        const k = NAME_MAP.get(n.toLowerCase());
        if (k) return { name: k.name, mw: k.mw, d: k.d, how: 'list' };
        const e = expand(n);
        if (e) { const f = SIW.chem.parseFormula(e); if (!f.error) { const mw = SIW.chem.molarMass(f.counts); if (mw > 0) return { name: n, mw, d: null, how: 'formula' }; } }
        return { name: n, mw: null, d: null, how: '' };
    }

    // ---- numbers as they are printed in an SI
    const fx = (v, d) => v.toFixed(d);
    function fmtMass(mg) {
        if (mg >= 1000) return fx(mg / 1000, mg >= 10000 ? 1 : 2) + ' g';
        if (mg >= 100) return fx(mg, 0) + ' mg';
        if (mg >= 1) return fx(mg, 1) + ' mg';
        return fx(mg, 2) + ' mg';
    }
    function fmtVol(mL) {
        if (mL < 1) { const u = mL * 1000; return (u >= 100 ? fx(u, 0) : fx(u, 1)) + ' µL'; }
        return (mL >= 10 ? fx(mL, 0) : fx(mL, mL >= 2 ? 1 : 2)) + ' mL';
    }
    function fmtMmol(m) {
        if (m < 0.1) { const u = m * 1000; return (u >= 10 ? fx(u, 0) : fx(u, 1)) + ' µmol'; }
        if (m >= 1000) return fx(m / 1000, m >= 10000 ? 1 : 2) + ' mol';
        return (m >= 10 ? fx(m, 1) : m >= 1 ? fx(m, 2) : fx(m, 3)) + ' mmol';
    }
    const SCALE_U = { 'µmol': 0.001, umol: 0.001, mmol: 1, mol: 1000 };   // the reaction scale, in whatever unit, as mmol
    function fmtEquiv(e) {
        if (e < 0.5) { const p = e * 100; return (Math.abs(p - Math.round(p)) < 1e-6 ? fx(p, 0) : fx(p, 1)) + ' mol %'; }
        return (Math.abs(e * 10 - Math.round(e * 10)) < 1e-6 ? fx(e, 1) : fx(e, 2)) + ' equiv';
    }

    function newReaction() {
        return {
            mode: 'own', gp: '', scale: '', scaleU: 'mmol', rows: [{ name: '', equiv: '1.0', mw: '', conc: '', amount: '' }, { name: '', equiv: '', mw: '', conc: '', amount: '' }],
            solvent: '', dry: true, conc: '0.10', vol: '', vessel: 'An oven-dried 10 mL Schlenk tube equipped with a magnetic stir bar', atm: 'N2',
            temp: 'rt', time: '12 h', light: '', workup: 'aq', extract: 'EtOAc', purif: 'fcc', eluent: ''
        };
    }

    /** Each row with its amounts worked out. */
    function rows(rx, P) {
        const sc0 = num(rx.scale), scale = sc0 === null ? null : sc0 * (SCALE_U[rx.scaleU] || 1);
        return (rx.rows || []).filter(r => has(r.name)).map(r => {
            const g = reagent(r.name, P) || {};
            const mw = num(r.mw) || g.mw || null, eq = num(r.equiv), conc = num(r.conc);
            const mmol = scale !== null && eq !== null ? scale * eq : null;
            const out = { row: r, name: g.name || r.name, cid: g.cid || null, mw, d: g.d, eq, mmol, conc, how: num(r.mw) ? 'typed' : g.how };
            if (has(r.amount)) out.amount = String(r.amount).trim();
            else if (mmol !== null && conc) { out.vol = mmol / conc; out.amount = fmtVol(out.vol); out.liquid = true; }
            else if (mmol !== null && mw) { const mg = mmol * mw; out.mg = mg; if (g.d) { out.vol = mg / 1000 / g.d; out.amount = fmtVol(out.vol); out.liquid = true; } else out.amount = fmtMass(mg); }
            return out;
        });
    }
    const reagentText = (r, withEq) => {
        const parts = [];
        if (r.conc) parts.push(`${r.conc} M`);
        if (r.amount) parts.push(r.amount);
        if (r.mmol !== null && r.mmol !== undefined) parts.push(fmtMmol(r.mmol));
        if (withEq !== false && r.eq !== null && r.eq !== undefined) parts.push(fmtEquiv(r.eq));
        const nm = r.cid ? `{{compound:${r.cid}}}` : r.name;
        return parts.length ? `${nm} (${parts.join(', ')})` : nm;
    };
    const list = xs => xs.length <= 1 ? xs.join('') : xs.length === 2 ? xs.join(' and ') : xs.slice(0, -1).join(', ') + ', and ' + xs[xs.length - 1];
    const tempText = t => { const s = String(t || '').trim(); if (!s || /^(rt|r\.t\.|room temperature|ambient)$/i.test(s)) return 'room temperature'; return /^-?\d+(\.\d+)?$/.test(s) ? `${s} °C` : s; };
    const isHot = t => { const n = num(t); return n !== null && n > 35; };
    const isCold = t => { const n = num(t); return n !== null && n < 10; };
    const ATM = { N2: 'nitrogen', Ar: 'argon' };
    const eluentText = (rx, c) => {
        if (has(rx.eluent)) return rx.eluent.trim();
        const t = c && c.data && c.data.tlc;
        if (t && has(t.eluent)) return `${t.eluent.replace(/\s*[:]\s*/g, '/')}${has(t.ratio) ? ', ' + t.ratio : ''}`;
        return '‹eluent›';
    };

    /** The procedure text of compound c from its reaction table. */
    function procedure(c, P) {
        const rx = c.rx || newReaction(), all = rows(rx, P);
        const vessel = String(rx.vessel || '').trim() || 'A round-bottom flask equipped with a magnetic stir bar';
        const noun = (/(tube|flask|vial|bottle)/i.exec(vessel) || ['', 'vessel'])[1].toLowerCase();
        const solvent = String(rx.solvent || '').trim();
        const sol = solvent ? reagent(solvent, P) : null;
        const scale = num(rx.scale), conc = num(rx.conc), volTyped = num(rx.vol);
        const vol = volTyped !== null ? volTyped : scale !== null && conc ? scale / conc : null;
        const solText = solvent ? `${rx.dry ? 'dry ' : ''}${sol ? sol.name : solvent} (${[vol !== null ? fmtVol(vol) : '', conc ? `${conc.toFixed(2)} M` : ''].filter(Boolean).join(', ')})` : '';
        const solids = all.filter(r => !r.liquid), liquids = all.filter(r => r.liquid);
        const purif = { fcc: `purified by flash column chromatography on silica gel (${eluentText(rx, c)})`, ptlc: `purified by preparative TLC (${eluentText(rx, c)})`,
            recryst: `recrystallized from ${has(rx.eluent) ? rx.eluent.trim() : '‹solvent›'}`, none: '' }[rx.purif || 'fcc'];
        const after = isHot(rx.temp) || isCold(rx.temp) ? (isHot(rx.temp) ? 'After cooling to room temperature, ' : 'After warming to room temperature, ') : 'Then ';
        const ex = String(rx.extract || 'EtOAc');
        const W = {
            conc: 'the reaction mixture was concentrated under reduced pressure',
            aq: `the reaction mixture was diluted with ${ex} (10 mL) and washed with water (10 mL) and brine (10 mL). The organic layer was dried over anhydrous Na2SO4, filtered, and concentrated under reduced pressure`,
            nh4cl: `the reaction was quenched with saturated aqueous NH4Cl (5 mL) and extracted with ${ex} (3 × 10 mL). The combined organic layers were washed with brine (10 mL), dried over anhydrous Na2SO4, filtered, and concentrated under reduced pressure`,
            nahco3: `the reaction was quenched with saturated aqueous NaHCO3 (5 mL) and extracted with ${ex} (3 × 10 mL). The combined organic layers were washed with brine (10 mL), dried over anhydrous Na2SO4, filtered, and concentrated under reduced pressure`,
            celite: `the reaction mixture was filtered through a short pad of Celite, eluting with ${ex}, and the filtrate was concentrated under reduced pressure`,
            none: ''
        }[rx.workup || 'aq'];
        const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

        if (rx.mode === 'gp') {
            const gp = (P.sections || []).reduce((f, s) => f || s.blocks.find(b => b.type === 'gp' && b.id === rx.gp), null);
            const gpName = gp ? (gp.title || 'the general procedure') : '‹General Procedure›';
            const used = all.map(r => reagentText(r, r.eq !== null && Math.abs(r.eq - 1) > 1e-9 ? true : false));
            let t = `Prepared according to ${gpName} from ${used.length ? list(used) : '‹reagents›'}${solText ? ` in ${solText}` : ''}${has(rx.time) ? ` (reaction time: ${String(rx.time).trim()})` : ''}.`;
            t += purif ? ` Purification by ${purif.replace(/^purified by /, '').replace(/^recrystallized from (.*)$/, 'recrystallization from $1')} afforded {{product}}.` : ' This afforded {{product}}.';
            return t;
        }
        const sentences = [];
        if (solids.length) sentences.push(`${vessel} was charged with ${list(solids.map(r => reagentText(r)))}.`);
        if (ATM[rx.atm]) sentences.push(`The ${noun} was evacuated and backfilled with ${ATM[rx.atm]} three times.`);
        const added = (solText ? [solText] : []).concat(liquids.map(r => reagentText(r)));
        if (added.length) {
            const how = ATM[rx.atm] ? ' via syringe' : '';
            if (solids.length) sentences.push(`${cap(list(added))} ${added.length > 1 ? 'were' : 'was'} added${how}.`);
            else sentences.push(`${vessel} was charged with ${list(added)}${ATM[rx.atm] ? ` under ${ATM[rx.atm]}` : ''}.`);
        }
        const light = String(rx.light || '').trim();
        const lightText = light ? ` under irradiation with ${/^\d+$/.test(light) ? `blue LEDs (${light} nm)` : light}` : '';
        sentences.push(`The reaction mixture was stirred${lightText} at ${tempText(rx.temp)}${has(rx.time) ? ` for ${String(rx.time).trim()}` : ''}${ATM[rx.atm] ? ` under ${ATM[rx.atm]}` : ''}.`);
        if (W) sentences.push(`${after}${W}${purif ? '.' : ' to afford {{product}}.'}`);
        if (purif) sentences.push(`The ${W ? 'residue' : 'crude product'} was ${purif} to afford {{product}}.`);
        else if (!W) sentences.push('This afforded {{product}}.');
        return sentences.join(' ').replace(/\s+\./g, '.').replace(/ {2,}/g, ' ').trim();
    }

    /** mmol and % of the isolated product: { mmol, pct, lim } (strings), or null. */
    function yieldFrom(c, P) {
        const y = c.yield || {}, mass = num(y.mass);
        if (mass === null || !has(c.formula)) return null;
        const f = SIW.chem.parseFormula(c.formula); if (f.error) return null;
        const mw = SIW.chem.molarMass(f.counts), mmol = mass * (y.massUnit === 'g' ? 1000 : 1) / mw;
        let lim = c.rx && c.rx.rows && c.rx.rows.some(r => has(r.name)) ? num(c.rx.scale) : null;
        if (lim === null && SIW.checks) lim = SIW.checks.limitingFrom(c.procedure);
        const multi = /overall|steps?/i.test(y.note || '');
        return { mmol: mmol >= 1 ? mmol.toFixed(2) : mmol.toFixed(3), pct: lim && !multi ? String(Math.round(mmol / lim * 100)) : '', lim };
    }

    // ---- General Methods from the project's data
    const RESID = { CDCl3: ['7.26', '77.16'], 'DMSO-d6': ['2.50', '39.52'], CD3OD: ['3.31', '49.00'], C6D6: ['7.16', '128.06'], 'acetone-d6': ['2.05', '29.84'], CD3CN: ['1.94', '1.32'], CD2Cl2: ['5.32', '53.84'], D2O: ['4.79', ''] };
    const MULT = { s: 'singlet', d: 'doublet', t: 'triplet', q: 'quartet', p: 'pentet', quint: 'quintet', sext: 'sextet', sept: 'septet', m: 'multiplet', br: 'broad', dd: 'doublet of doublets', dt: 'doublet of triplets', td: 'triplet of doublets', ddd: 'doublet of doublets of doublets', qd: 'quartet of doublets' };
    function generalMethods(P) {
        const F = SIW.fmt, cs = P.compounds, out = [];
        const used = key => cs.filter(c => c.data && c.data[key] && ((c.data[key].peaks || []).length || has(c.data[key].raw)));
        const uniq = a => [...new Set(a.filter(has).map(x => String(x).trim()))];
        const nuc = [['h1', '^{1}H'], ['c13', '^{13}C'], ['f19', '^{19}F'], ['p31', '^{31}P'], ['b11', '^{11}B'], ['si29', '^{29}Si']]
            .map(([k, lab]) => ({ k, lab, cs: used(k) })).filter(x => x.cs.length);
        const solvents = uniq([].concat(...nuc.map(x => x.cs.map(c => F.normSolvent ? F.normSolvent(c.data[x.k].solvent) : c.data[x.k].solvent))));
        // reagent and solvent handling (from the reaction tables)
        const rxs = cs.map(c => c.rx).filter(r => r && (r.rows || []).some(x => has(x.name)));
        const drySolv = uniq(rxs.filter(r => r.dry && has(r.solvent)).map(r => r.solvent));
        const inert = rxs.some(r => r.atm === 'N2' || r.atm === 'Ar'), lights = uniq(rxs.map(r => r.light));
        let gen = 'Unless otherwise noted, all reactions were carried out in oven-dried glassware' + (inert || !rxs.length ? ' under an atmosphere of nitrogen' : '') + ' with magnetic stirring. Commercial reagents were used as received without further purification.';
        if (drySolv.length) gen += ` Anhydrous ${list(drySolv)} ${drySolv.length > 1 ? 'were' : 'was'} obtained from ‹source / solvent purification system›.`;
        if (lights.length) gen += ` Photochemical reactions were irradiated with ${list(lights.map(l => /^\d+$/.test(l) ? `${l} nm` : l))} LEDs (‹lamp model›) with fan cooling.`;
        out.push({ title: 'General information', text: gen });
        const tlcStains = uniq(cs.map(c => c.data && c.data.tlc && c.data.tlc.stain).filter(Boolean).join(',').split(/[,;]| and /));
        const anyTlc = cs.some(c => c.data && c.data.tlc && has(c.data.tlc.rf));
        if (anyTlc || cs.length) out.push({ title: 'Chromatography', text: `Reactions were monitored by thin-layer chromatography (TLC) on silica gel 60 F254 plates${tlcStains.length ? `, visualized under UV light (254 nm) and with ${list(tlcStains.filter(s => !/^uv/i.test(s)))}` : ' visualized under UV light (254 nm)'}. Flash column chromatography was performed on silica gel (230–400 mesh).` .replace('with .', '.').replace(' and with .', '.') });
        if (nuc.length) {
            const freqs = nuc.map(x => `${uniq(x.cs.map(c => c.data[x.k].freq)).join('/')} MHz (${x.lab})`);
            const res = solvents.filter(s => RESID[s]).map(s => `${s}: δ_{H} ${RESID[s][0]}${RESID[s][1] ? `, δ_{C} ${RESID[s][1]}` : ''}`);
            const mults = uniq([].concat(...cs.map(c => ((c.data.h1 || {}).peaks || []).map(p => p.mult)))).filter(m => MULT[m]).sort((a, b) => Object.keys(MULT).indexOf(a) - Object.keys(MULT).indexOf(b));
            let t = `NMR spectra were recorded on a ‹Bruker Avance› spectrometer at ${list(freqs)} in ${list(solvents)} at 298 K. Chemical shifts (δ) are given in ppm`;
            t += res.length ? ` relative to the residual solvent signal (${res.join('; ')}).` : '.';
            if (nuc.some(x => x.k === 'f19')) t += ' ^{19}F NMR spectra were referenced to ‹CFCl3 (δ 0.00) / internal standard›.';
            if (mults.length) t += ` Multiplicities are reported as ${list(mults.map(m => `${m} = ${MULT[m]}`))}; coupling constants (J) are given in Hz.`;
            out.push({ title: 'NMR spectroscopy', text: t });
        }
        const hr = cs.filter(c => c.data && c.data.hrms && has(c.data.hrms.found));
        if (hr.length) {
            const src = uniq(hr.map(c => c.data.hrms.source));
            out.push({ title: 'Mass spectrometry', text: `High-resolution mass spectra (HRMS) were recorded on a ‹instrument› using ${list(src.map(s => ({ ESI: 'electrospray ionization (ESI)', APCI: 'atmospheric-pressure chemical ionization (APCI)', EI: 'electron ionization (EI)', CI: 'chemical ionization (CI)', APPI: 'atmospheric-pressure photoionization (APPI)', MALDI: 'MALDI' }[s] || s)))} with a ‹TOF / Orbitrap› analyzer.` });
        }
        const ir = cs.filter(c => c.data && c.data.ir && (c.data.ir.bands || []).length);
        if (ir.length) out.push({ title: 'IR spectroscopy', text: `IR spectra were recorded on a ‹instrument› ${uniq(ir.map(c => c.data.ir.mode)).some(m => /atr|neat/i.test(m)) ? 'with an ATR accessory (neat)' : '‹sampling method›'}; absorptions are given in cm^{−1} (s = strong, m = medium, w = weak, br = broad).` });
        if (cs.some(c => c.data && c.data.mp && has(c.data.mp.lo))) out.push({ title: 'Melting points', text: 'Melting points were measured on a ‹apparatus› and are uncorrected.' });
        if (cs.some(c => c.data && c.data.rot && has(c.data.rot.value))) out.push({ title: 'Optical rotation', text: 'Optical rotations were measured on a ‹polarimeter› at 589 nm (sodium D line); concentrations (c) are given in g/100 mL.' });
        if (cs.some(c => c.chiral && has(c.ee))) out.push({ title: 'HPLC', text: 'Enantiomeric excesses were determined by HPLC analysis on a chiral stationary phase (‹column›) by comparison with the racemic samples.' });
        if (cs.some(c => c.data && c.data.ea && Object.values(c.data.ea.found || {}).some(has))) out.push({ title: 'Elemental analysis', text: 'Elemental analyses were performed on a ‹analyzer›.' });
        return out;
    }

    SIW.auto = { eluentText, reagent, expand, rows, procedure, yieldFrom, generalMethods, newReaction, fmtMass, fmtVol, fmtMmol, fmtEquiv, NAMED, RESID };
})(typeof window !== 'undefined' ? window : globalThis);
