/*
 * LogiDFT SI Writer - checks.
 *  1) the data each compound needs (new / known / chiral / heteroatoms), and
 *  2) consistency: yield arithmetic, integrals vs formula, 13C count, decimals, peak order, HRMS ppm, elemental analysis,
 *     compound numbers and references.
 * Each issue: { level: 'error' | 'warn' | 'info', cid, field, msg, fix?: { label, apply(P) } }.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const SIW = (NS.SIW = NS.SIW || {});

    const has = v => v !== undefined && v !== null && String(v).trim() !== '';
    const decimals = s => { const m = /\.(\d+)$/.exec(String(s).trim()); return m ? m[1].length : 0; };
    const roundTo = (v, d) => v.toFixed(Math.max(0, d));
    const nmrHas = spec => spec && ((spec.peaks || []).some(p => has(p.shift)) || has(spec.raw));
    const TOKEN_RE = /\{\{\s*(compound|cmp|ref)\s*:\s*([^}]*?)\s*\}\}/g;

    /** mmol of the limiting reagent: the "(… 0.300 mmol, 1.00 equiv)" of the procedure; null when there is none or more than one. */
    function limitingFrom(text) {
        const found = [];
        String(text || '').replace(/\(([^()]*)\)/g, (m, inner) => {
            if (!/(^|[\s,;])1(\.0+)?\s*equiv/i.test(inner)) return m;
            const q = /(\d+(?:\.\d+)?)\s*(mmol|[µμu]mol|mol)\b/i.exec(inner);
            if (q) found.push(Number(q[1]) * ({ mmol: 1, mol: 1000 }[q[2].toLowerCase()] || 0.001));
            return m;
        });
        const uniq = [...new Set(found)];
        return uniq.length === 1 ? uniq[0] : null;
    }

    function compoundIssues(P, c) {
        const C = SIW.chem, out = [];
        const add = (level, field, msg, fix) => out.push({ level, cid: c.id, field, msg, fix });
        const d = c.data;
        const f = has(c.formula) ? C.parseFormula(c.formula) : null;
        const counts = f && !f.error ? f.counts : null;

        // ---- identity
        if (!has(c.id)) add('error', 'id', 'The compound has no number.');
        if (!has(c.name)) add('warn', 'name', 'No name (IUPAC name of the compound).');
        if (!has(c.formula)) add('warn', 'formula', 'No molecular formula: needed for the HRMS value and the integral and yield checks.');
        else if (f.error) add('error', 'formula', `The formula cannot be read (${f.error}).`);

        // ---- 1) what the compound needs
        if (!has(c.procedure)) add('warn', 'procedure', 'No procedure.');
        if (!has(c.appearance)) add('warn', 'appearance', 'Physical state / appearance is missing (e.g. "colourless oil", "white solid").');
        const solid = c.solid || /solid|crystal|powder|needles|plates/i.test(c.appearance || '');
        if (!c.known) {
            if (!nmrHas(d.h1)) add('error', 'h1', 'New compound: ¹H NMR data is required.');
            if (!nmrHas(d.c13)) add('error', 'c13', 'New compound: ¹³C NMR data is required.');
            const hasHRMS = has(d.hrms.formula) && has(d.hrms.found);
            const hasEA = Object.values(d.ea.found || {}).some(has);
            if (!hasHRMS && !hasEA) add('error', 'hrms', 'New compound: HRMS (or elemental analysis) is required.');
            if (solid && !has(d.mp.lo)) add('warn', 'mp', 'Solid: give the melting point.');
            if (!(d.ir.bands || []).some(b => has(b.v))) add('info', 'ir', 'No IR data (required by some journals for new compounds).');
            if (counts) {
                [['F', 'f19', '¹⁹F'], ['P', 'p31', '³¹P'], ['B', 'b11', '¹¹B']].forEach(([el, key, lab]) => {
                    if (counts[el] && !nmrHas(d[key])) add('warn', key, `Contains ${el}: add ${lab} NMR data.`);
                });
                if (counts.Si && !nmrHas(d.si29)) add('info', 'si29', 'Contains Si: ²⁹Si NMR is often expected.');
                [['F', 'f19'], ['P', 'p31'], ['B', 'b11'], ['Si', 'si29']].forEach(([el, key]) => {
                    if (!counts[el] && nmrHas(d[key])) add('warn', key, `${key.toUpperCase()} NMR is given but the formula has no ${el}.`);
                });
            }
        } else {
            if (!nmrHas(d.h1)) add('error', 'h1', 'Known compound: give at least the ¹H NMR data.');
            if (!(c.refs || []).length) add('warn', 'refs', 'Known compound: cite the reference whose data it matches.');
        }
        if (c.chiral) {
            if (!has(d.rot.value)) add('warn', 'rot', 'Enantioenriched: give the optical rotation [α]D.');
            const er = d.er || {};
            if (!has(c.ee) && !has(er.ratio)) add('warn', 'er', 'Enantioenriched: give the enantiomeric ratio (with the HPLC/SFC traces and the racemic sample).');
            if (has(er.ratio) && !has(er.column)) add('info', 'er', 'Enantiomeric ratio: give the column and conditions it was measured with.');
        }
        if (d.er && has(d.er.ratio)) {
            const eeEr = SIW.fmt && SIW.fmt.eeOfEr(d.er.ratio);
            if (eeEr === null) add('warn', 'er', `Enantiomeric ratio "${String(d.er.ratio).trim()}" is not a ratio such as 96:4.`);
            else if (has(c.ee) && Math.abs(Number(String(c.ee).replace(',', '.')) - eeEr) > 1) add('warn', 'er', `The ee in the yield (${String(c.ee).trim()}% ee) does not match the enantiomeric ratio ${String(d.er.ratio).trim()} (${Math.round(eeEr)}% ee).`);
        }
        if (has(c.dr) && !has(c.drMethod)) add('info', 'dr', 'Say how the dr was determined (e.g. by ¹H NMR of the crude mixture).');
        if (has(c.cas) && SIW.draw && !SIW.draw.isCAS(c.cas)) add('warn', 'cas', `CAS No. ${String(c.cas).trim()} is not valid (form 100-06-1; the last digit is a check digit).`);
        if (!has(d.tlc.rf)) add('info', 'tlc', 'No TLC Rf value.');

        // ---- 2) consistency
        const y = c.yield || {};
        if (counts && has(y.mass) && has(y.mmol)) {
            const MW = C.molarMass(counts), mg = Number(y.mass) * (y.massUnit === 'g' ? 1000 : y.massUnit === 'μg' || y.massUnit === 'ug' ? 0.001 : 1);
            const calc = mg / MW, stated = Number(y.mmol);
            if (MW && Number.isFinite(calc) && Number.isFinite(stated) && Math.abs(calc - stated) / stated > 0.02 && roundTo(calc, decimals(y.mmol)) !== String(y.mmol).trim()) {
                const v = roundTo(calc, decimals(y.mmol) || 2);
                add('warn', 'yield', `${y.mass} ${y.massUnit || 'mg'} of ${c.formula} (MW ${MW.toFixed(2)}) is ${calc.toFixed(3)} mmol, but ${y.mmol} mmol is written.`,
                    { label: `Use ${v} mmol`, apply: () => { c.yield.mmol = v; } });
            }
        }
        // yield % against the reagent used at 1.0 equiv in the procedure (skipped for yields over several steps)
        const lim = limitingFrom(c.procedure);
        const multi = /overall|steps?\b/i.test(y.note || '') || /\bstep\s+[ivx\d]+\s*:/i.test(c.procedure || '');
        if ((has(y.mmol) || (counts && has(y.mass))) && lim && has(y.pct) && !multi) {
            // the mmol from the mass is more precise than the rounded mmol that is written
            const MW = counts ? C.molarMass(counts) : 0;
            const mmol = MW && has(y.mass) ? Number(y.mass) * (y.massUnit === 'g' ? 1000 : 1) / MW : Number(y.mmol);
            const calc = mmol / lim * 100;
            if (Number.isFinite(calc) && Math.abs(calc - Number(y.pct)) > 1.5) {
                const v = String(Math.round(calc));
                add('warn', 'yield', `${mmol.toFixed(3)} mmol of product from ${lim} mmol of the reagent used at 1.0 equiv is ${calc.toFixed(1)}%, but ${y.pct}% is written.`,
                    { label: `Use ${v}%`, apply: () => { c.yield.pct = v; } });
            }
        }
        if (has(y.pct) && Number(y.pct) > 100) add('error', 'yield', `Yield above 100% (${y.pct}%).`);

        // ¹H
        const hp = (d.h1.peaks || []).filter(p => has(p.shift));
        if (hp.length) {
            const missing = hp.filter(p => !has(p.n));
            if (missing.length) add('warn', 'h1', `¹H: ${missing.length} peak(s) without an integral (δ ${missing.slice(0, 3).map(p => p.shift).join(', ')}).`);
            const sum = hp.reduce((s, p) => s + (Number(p.n) || 0), 0);
            const nH = counts ? (counts.H || 0) : null;
            if (nH !== null && !missing.length && Math.abs(sum - nH) > 0.01) add('warn', 'h1', `¹H integrals add up to ${+sum.toFixed(2)} H, but ${c.formula} has ${nH} H.`);
            const noMult = hp.filter(p => !has(p.mult));
            if (noMult.length) add('warn', 'h1', `¹H: multiplicity missing at δ ${noMult.slice(0, 3).map(p => p.shift).join(', ')}.`);
            const needJ = hp.filter(p => has(p.mult) && /^(app\s*)?[dtqp]+$|^(sext|sept|hept|quint|quin)$/i.test(p.mult.trim()) && !(p.J || []).some(has));
            if (needJ.length) add('warn', 'h1', `¹H: coupling constant J missing for the ${needJ.slice(0, 3).map(p => `${p.mult} at δ ${p.shift}`).join(', ')}.`);
            const badDec = hp.filter(p => decimals(p.shift) !== 2 || (has(p.shift2) && decimals(p.shift2) !== 2));
            if (badDec.length) add('info', 'h1', `¹H shifts are usually given to 2 decimals (δ ${badDec.slice(0, 3).map(p => p.shift).join(', ')}).`);
            const badJ = hp.filter(p => (p.J || []).some(j => has(j) && decimals(j) !== 1));
            if (badJ.length) add('info', 'h1', `J values are usually given to 1 decimal (δ ${badJ.slice(0, 3).map(p => p.shift).join(', ')}).`);
            const top = p => Math.max(Number(p.shift), has(p.shift2) ? Number(p.shift2) : -Infinity);
            const unsorted = hp.some((p, k) => k && top(p) > top(hp[k - 1]) + 1e-9);
            if (unsorted) add('info', 'h1', '¹H peaks are not listed from high to low δ.', { label: 'Sort High → Low', apply: () => { d.h1.peaks.sort((a, b) => top(b) - top(a)); } });
            hp.forEach(p => { if (has(p.shift2) && Number(p.shift2) > Number(p.shift)) add('info', 'h1', `Range ${p.shift} – ${p.shift2}: journals list ranges from high to low δ.`, { label: 'Swap', apply: () => { const t = p.shift; p.shift = p.shift2; p.shift2 = t; } }); });
        }
        // ¹³C
        const cp = (d.c13.peaks || []).filter(p => has(p.shift));
        if (cp.length) {
            const nC = counts ? (counts.C || 0) : null;
            if (nC !== null && cp.length > nC) add('warn', 'c13', `¹³C: ${cp.length} signals, but ${c.formula} has only ${nC} C.`);
            else if (nC !== null && cp.length < nC) add('info', 'c13', `¹³C: ${cp.length} signals for ${nC} C (fine if some carbons are equivalent or overlap; say so if needed).`);
            const badDec = cp.filter(p => decimals(p.shift) !== 1);
            if (badDec.length) add('info', 'c13', `¹³C shifts are usually given to 1 decimal (δ ${badDec.slice(0, 3).map(p => p.shift).join(', ')}).`);
            if (cp.some((p, k) => k && Number(p.shift) > Number(cp[k - 1].shift))) add('info', 'c13', '¹³C peaks are not listed from high to low δ.', { label: 'Sort High → Low', apply: () => { d.c13.peaks.sort((a, b) => Number(b.shift) - Number(a.shift)); } });
            const dup = cp.map(p => p.shift).filter((s, k, a) => a.indexOf(s) !== k);
            if (dup.length) add('info', 'c13', `¹³C: the same shift appears twice (δ ${dup.join(', ')}).`);
        }
        // HRMS
        if (has(d.hrms.formula)) {
            const r = C.hrms(d.hrms.formula, d.hrms.adduct, { electron: !!d.hrms.electron });
            if (!r.ok) add('error', 'hrms', 'HRMS: ' + r.error);
            else {
                if (counts) {
                    const hf = C.parseFormula(d.hrms.formula);
                    if (!hf.error && C.hill(hf.counts) !== C.hill(counts)) add('warn', 'hrms', `HRMS formula ${d.hrms.formula} is not the compound formula ${c.formula} (give M; the ion is worked out from ${d.hrms.adduct}).`, { label: `Use ${c.formula}`, apply: () => { d.hrms.formula = c.formula; } });
                }
                if (has(d.hrms.calcd) && Math.abs(Number(d.hrms.calcd) - r.mz) > 0.00015) add('warn', 'hrms', `HRMS: calcd. ${d.hrms.calcd} is written, but ${r.ion} ${d.hrms.adduct} is ${r.mz.toFixed(4)}.`, { label: `Use ${r.mz.toFixed(4)}`, apply: () => { d.hrms.calcd = ''; } });
                if (!has(d.hrms.found)) add('error', 'hrms', 'HRMS: the found value is missing.');
                else {
                    const e = C.ppm(Number(d.hrms.found), has(d.hrms.calcd) ? Number(d.hrms.calcd) : Number(r.mz.toFixed(4)));
                    const tol = Number(P.settings.hrmsTolPpm) || 5;
                    if (!Number.isFinite(e)) add('error', 'hrms', 'HRMS: the found value is not a number.');
                    else if (Math.abs(e) > tol) add('warn', 'hrms', `HRMS: found differs from calcd. by ${e.toFixed(1)} ppm (limit ${tol} ppm).`);
                    if (decimals(d.hrms.found) !== 4) add('info', 'hrms', 'HRMS m/z values are usually given to 4 decimals.');
                }
            }
        }
        // elemental analysis
        if (Object.values(d.ea.found || {}).some(has) && counts) {
            const calc = C.analysis(c.formula) || {}, tol = Number(P.settings.eaTol) || 0.4;
            Object.keys(d.ea.found).forEach(el => { if (has(d.ea.found[el]) && calc[el] !== undefined && Math.abs(Number(d.ea.found[el]) - calc[el]) > tol) add('warn', 'ea', `Elemental analysis: ${el} found ${d.ea.found[el]}%, calcd ${calc[el].toFixed(2)}% (more than ±${tol}%).`); });
        }
        // other values
        if (has(d.tlc.rf) && !(Number(d.tlc.rf) > 0 && Number(d.tlc.rf) < 1)) add('warn', 'tlc', `Rf ${d.tlc.rf} should be between 0 and 1.`);
        if (has(d.mp.lo) && has(d.mp.hi) && Number(d.mp.lo) > Number(d.mp.hi)) add('warn', 'mp', 'Melting point range is reversed.');
        // ---- spectra pictures (what the data says the compound should have)
        const X = SIW.spectra;
        if (X) {
            const got = (c.spectra || []).map(x => x.type);
            X.expected(c).filter(t => !got.includes(t)).forEach(t => add(t === 'hplc' || !c.known ? 'warn' : 'info', 'spectra', `No ${X.TYPES[t].label} ${t === 'hplc' ? 'trace' : 'spectrum'} attached${t === 'hplc' ? ' for the ee' : ''}.`));
            if (c.chiral && got.includes('hplc') && !got.includes('hplcrac')) add('info', 'spectra', 'HPLC trace of the racemate not attached (usually shown next to the enantioenriched one).');
        }
        return out;
    }

    /** Text tokens in procedures and section paragraphs that point nowhere, plus reference order and numbering. */
    function projectIssues(P) {
        const out = [], M = SIW.model;
        const ids = P.compounds.map(c => c.id);
        ids.filter((id, k) => id && ids.indexOf(id) !== k).forEach(id => out.push({ level: 'error', cid: id, field: 'id', msg: `Compound number ${id} is used twice.` }));
        // numbering: within each number (3a, 3b, 3c …) the letters follow the order of the SI, with no gaps
        const seq = {};
        M.orderedCompounds(P).forEach(c => {
            const m = /^(\d+)([a-z]{1,2})$/.exec(String(c.id || '').trim()); if (!m) return;   // 1', 2a-Z, S1 … are left alone
            const n = m[2].length === 1 ? m[2].charCodeAt(0) - 96 : (m[2].charCodeAt(0) - 96) * 26 + m[2].charCodeAt(1) - 96;
            (seq[m[1]] = seq[m[1]] || []).push({ id: c.id, n });
        });
        Object.keys(seq).forEach(num => {
            const L = seq[num], back = [];
            for (let k = 1; k < L.length; k++) if (L[k].n < L[k - 1].n) back.push(`${L[k - 1].id} comes before ${L[k].id}`);
            if (back.length) out.push({ level: 'warn', field: 'id', msg: `Compound numbers are out of order: ${back.slice(0, 3).join(', ')}${back.length > 3 ? ` (and ${back.length - 3} more)` : ''} in the SI.` });
            const have = [...new Set(L.map(x => x.n))].sort((a, b) => a - b), miss = [];
            for (let k = 1; k < have.length; k++) for (let g = have[k - 1] + 1; g < have[k]; g++) miss.push(g);
            const lab = g => num + (g <= 26 ? String.fromCharCode(96 + g) : String.fromCharCode(96 + Math.floor((g - 1) / 26)) + String.fromCharCode(97 + (g - 1) % 26));
            if (miss.length && miss.length <= 12) out.push({ level: 'info', field: 'id', msg: miss.length === 1 ? `Compound number ${lab(miss[0])} is missing: the numbers go ${lab(miss[0] - 1)} → ${lab(miss[0] + 1)}.` : `Compound numbers ${miss.map(lab).join(', ')} are missing between ${lab(have[0])} and ${lab(have[have.length - 1])}.` });
        });
        const cited = [];
        const scan = (text, where, cid) => {
            String(text || '').replace(TOKEN_RE, (all, kind, arg) => {
                if (kind === 'ref') String(arg).split(/[,\s]+/).filter(Boolean).forEach(r => {
                    if (!P.references.some(x => x.id === r)) out.push({ level: 'error', cid, field: 'refs', msg: `${where}: reference "${r}" is not in the reference list.` });
                    else if (!cited.includes(r)) cited.push(r);
                });
                else if (!M.compoundById(P, arg)) out.push({ level: 'error', cid, field: 'procedure', msg: `${where}: compound ${arg} does not exist.` });
                return all;
            });
        };
        // document order: sections, and each compound's procedure where it appears
        P.sections.forEach(s => s.blocks.forEach(b => {
            if (b.type === 'compound') { const c = M.compoundById(P, b.cid); if (c) { scan(c.procedure, `Procedure of ${c.id}`, c.id); (c.refs || []).forEach(r => { if (!cited.includes(r) && P.references.some(x => x.id === r)) cited.push(r); }); } }
            else if (b.type === 'coords') { /* numbers only */ }
            else if (b.type === 'table' || b.type === 'fig') scan((b.cap || '') + ' ' + (b.rows || []).map(r => r.cells.map(c => c.t || '').join(' ')).join(' '), `${b.type === 'fig' ? 'Figure' : 'Table'} in section ${M.sectionNumber(P, s.id)} "${s.title}"`);
            else scan((b.title || '') + ' ' + (b.text || ''), `Section ${M.sectionNumber(P, s.id)} "${s.title}"`);
        }));
        P.compounds.forEach(c => {
            if (!M.sectionOf(P, c.id)) out.push({ level: 'warn', cid: c.id, field: 'section', msg: `${c.id} is not placed in any section, so it will not be printed.` });
            (c.refs || []).forEach(r => { if (!P.references.some(x => x.id === r)) out.push({ level: 'error', cid: c.id, field: 'refs', msg: `${c.id}: reference "${r}" is not in the reference list.` }); });
        });
        P.references.forEach(r => { if (!cited.includes(r.id)) out.push({ level: 'info', field: 'refs', msg: `Reference ${M.refNumber(P, r.id)} is never cited.` }); });
        const order = P.references.map(r => r.id).filter(id => cited.includes(id));
        if (order.join() !== cited.join()) out.push({ level: 'info', field: 'refs', msg: 'References are not numbered in order of first citation (ACS style).', fix: { label: 'Renumber by First Citation', apply: () => { P.references.sort((a, b) => (cited.indexOf(a.id) + 1 || 1e9) - (cited.indexOf(b.id) + 1 || 1e9)); } } });
        return out;
    }

    // ---- spelling and SI style of every text the SI prints
    function textSources(P) {
        const out = [], src = (o, key, extra) => out.push(Object.assign({ get: () => o[key] || '', set: v => { o[key] = v; } }, extra));
        if (has(P.meta.title)) src(P.meta, 'title', { field: 'meta', where: 'Title' });
        P.sections.forEach((sec, si) => {
            src(sec, 'title', { field: 'title', sid: sec.id, where: `Section ${si + 1} title`, noSpell: false });
            sec.blocks.forEach(b => {
                if (b.type === 'compound') return;
                if (b.type === 'coords') return;
                if (b.type === 'fig' || b.type === 'table') { if (has(b.cap)) src(b, 'cap', { field: 'text', bid: b.id, where: `${b.type === 'fig' ? 'Figure' : 'Table'} caption in section ${si + 1}` }); return; }
                if (b.type === 'gp') src(b, 'title', { field: 'text', bid: b.id, where: b.title || 'General procedure' });
                src(b, 'text', { field: 'text', bid: b.id, where: b.type === 'gp' ? (b.title || 'General procedure') : b.type === 'h2' ? 'Sub-heading' : `Paragraph in section ${si + 1}` });
            });
        });
        P.compounds.forEach(c => {
            src(c, 'procedure', { field: 'procedure', cid: c.id, where: `Procedure of ${c.id}` });
            src(c, 'appearance', { field: 'appearance', cid: c.id, where: `Appearance of ${c.id}` });
            src(c.yield, 'note', { field: 'yield', cid: c.id, where: `Yield note of ${c.id}` });
            src(c.data, 'other', { field: 'other', cid: c.id, where: `Other data of ${c.id}` });
            (c.spectra || []).forEach(sp => { if (has(sp.caption)) src(sp, 'caption', { field: 'spectra', cid: c.id, where: `Caption of a spectrum of ${c.id}` }); });
        });
        src(P.settings, 'captionNMR', { field: 'settings', where: 'NMR caption template' });
        src(P.settings, 'captionOther', { field: 'settings', where: 'Caption template' });
        return out;
    }
    function textIssues(P) {
        const SP = SIW.spell; if (!SP || P.settings.spell === false) return [];
        const out = [], words = [].concat(P.settings.dict || [], ...P.compounds.map(c => String(c.name || '').split(/[^A-Za-z]+/)), ...P.references.map(r => String(r.text || '').split(/[^A-Za-z]+/)));
        SP.setProjectWords(words);
        textSources(P).forEach(t => {
            const text = String(t.get() || ''); if (!text.trim()) return;
            SP.check(text, { spell: SP.isReady() }).forEach(iss => {
                const pre = text.slice(Math.max(0, iss.at - 24), iss.at).replace(/\{\{[^}]*\}\}/g, '…'), post = text.slice(iss.at + iss.len, iss.at + iss.len + 24).replace(/\{\{[^}]*\}\}/g, '…');
                const fixes = iss.fixes.map(rep => ({ label: rep === '' ? 'Remove' : `→ ${rep}`, apply: () => t.set(SP.apply(t.get(), iss, rep)) }));
                if (iss.kind === 'spell') fixes.push({ label: 'Add to Dictionary', apply: () => { P.settings.dict = (P.settings.dict || []).concat(iss.bad.toLowerCase()); } });
                out.push({ level: iss.kind === 'spell' || iss.level === 'warn' ? 'warn' : 'info', kind: iss.kind, cid: t.cid, bid: t.bid, sid: t.sid, field: t.field,
                    msg: `${t.where}: ${iss.msg}`, ctx: { pre: (iss.at > 24 ? '…' : '') + pre, bad: iss.bad, post: post + (iss.at + iss.len + 24 < text.length ? '…' : '') },
                    fixes, fix: fixes[0], auto: iss.kind === 'style' && iss.fixes.length === 1 ? { t, iss } : null });
            });
        });
        // the same word spelled two ways (UK / US)
        SP.mixedSpellings(textSources(P).map(t => String(t.get() || ''))).forEach(m => out.push({ level: 'info', kind: 'style', field: 'text',
            msg: `Both "${m.uk}" (${m.a}×) and "${m.us}" (${m.b}×) are used: keep one spelling.`,
            fixes: [m.to, m.from].map(w => ({ label: `Use "${w}" Everywhere`, apply: () => textSources(P).forEach(t => { const v = t.get(); if (typeof v === 'string') t.set(v.replace(new RegExp('\\b' + (w === m.uk ? m.us : m.uk) + '\\b', 'g'), w).replace(new RegExp('\\b' + (w === m.uk ? m.us : m.uk)[0].toUpperCase() + (w === m.uk ? m.us : m.uk).slice(1) + '\\b', 'g'), w[0].toUpperCase() + w.slice(1))); }) })) }));
        out.forEach(i => { i.fix = i.fixes[0]; });
        return out;
    }
    /** Apply every style fix that has a single answer (units, °C, mL, en dashes, CDCl3 …), last to first in each text. */
    function fixAllStyle(P) {
        let n = 0;
        textSources(P).forEach(t => {
            let text = String(t.get() || ''); if (!text) return;
            for (let pass = 0; pass < 3; pass++) {
                const list = SIW.spell.check(text, { spell: false }).filter(i => i.fixes.length === 1);
                if (!list.length) break;
                list.sort((a, b) => b.at - a.at).forEach(i => { text = SIW.spell.apply(text, i, i.fixes[0]); n++; });
            }
            if (text !== t.get()) t.set(text);
        });
        return n;
    }

    function all(P) {
        return projectIssues(P).concat(...P.compounds.map(c => compoundIssues(P, c)), textIssues(P));
    }

    /** Status dots of a compound: procedure written, data complete (no error / warning about data), spectra attached. */
    function status(P, c, issues) {
        const mine = (issues || compoundIssues(P, c)).filter(i => i.cid === c.id);
        const dataFields = ['h1', 'c13', 'f19', 'p31', 'b11', 'hrms', 'ea', 'mp', 'rot', 'ee', 'er', 'formula', 'appearance', 'refs', 'yield'];
        return {
            procedure: has(c.procedure) ? 'ok' : 'no',
            data: mine.some(i => i.level === 'error' && dataFields.includes(i.field)) ? 'no' : mine.some(i => i.level === 'warn' && dataFields.includes(i.field)) ? 'warn' : 'ok',
            spectra: !(c.spectra || []).length ? 'no' : mine.some(i => i.field === 'spectra' && i.level !== 'info') ? 'warn' : 'ok',
            errors: mine.filter(i => i.level === 'error').length, warnings: mine.filter(i => i.level === 'warn').length
        };
    }

    SIW.checks = { limitingFrom, compoundIssues, projectIssues, textIssues, textSources, fixAllStyle, all, status };
})(typeof window !== 'undefined' ? window : globalThis);
