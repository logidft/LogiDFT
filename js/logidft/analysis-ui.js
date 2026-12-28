/*
 * LogiDFT - "Analysis" workspace: thermochemistry corrections, conformers, energetic span, job health check,
 * per-job tools (optimisation, IRC / scan / NEB, orbitals, charges, NMR, UV-Vis, IR, overlay / RMSD),
 * distortion / interaction analysis, follow-up input files and publication exports.
 * Uses the controller API exposed by blender.js as LogiDFT.BL.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const doc = root.document;
    const esc = s => NS.escapeHtml(s === null || s === undefined ? '' : s);
    const $ = (s, c) => (c || doc).querySelector(s);
    const A = () => NS.analysis;
    const BL = () => NS.BL;

    const SECTIONS = [
        ['thermo', 'Thermochemistry', 'Energies'], ['conf', 'Conformers', 'Energies'], ['span', 'Energetic Span', 'Energies'], ['health', 'Health Check', 'Energies'],
        ['opt', 'Optimisation', 'Jobs'], ['path', 'IRC / Scan / NEB', 'Jobs'], ['orb', 'Orbitals & Reactivity', 'Jobs'], ['charges', 'Atomic Charges', 'Jobs'],
        ['nmr', 'NMR Shifts', 'Jobs'], ['uv', 'UV-Vis (TD-DFT)', 'Jobs'], ['ir', 'IR Spectrum', 'Jobs'], ['rmsd', 'Overlay & RMSD', 'Jobs'],
        ['dist', 'Distortion / Interaction', 'Tools'], ['batch', 'Follow-Up Inputs', 'Tools'], ['export', 'Export', 'Tools']
    ];

    const ui = {
        sec: 'thermo', log: {}, pathIdx: 0,
        ir: { scale: 1, fwhm: 12, min: 400, max: 4000 }, uv: { sigma: 0.4, min: 180, max: 700 },
        nmr: { refs: {}, groups: '', exp: '', refLog: '' }, rmsd: { other: '', heavy: true },
        dist: { sp: '', fragA: '', qa: 0, ma: 1, qb: 0, mb: 1, level: '', program: '', picks: {} },
        batch: { sp: '', program: '', level: '', spLevel: '', jobs: { 'irc-f': true, 'irc-r': true, freq: false, sp: true, optfreq: false }, nproc: 16, mem: 32, points: 50, step: 10 },
        exp: { width: 'acs1', font: 8, fmt: 'svg' },
        span: { from: '', to: '' }
    };

    // ------------------------------------------------------------------ helpers

    const f6 = v => (v === null || v === undefined || !isFinite(v) ? 'N/A' : Number(v).toFixed(6));
    const fx = (v, d) => (v === null || v === undefined || !isFinite(v) ? 'N/A' : Number(v).toFixed(d));
    const sg = (v, d) => (v === null || v === undefined || !isFinite(v) ? 'N/A' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d));
    const opt = (v, label, cur) => `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(label)}</option>`;
    const unit = () => BL().unitInfo();
    const conv = v => (v === null || v === undefined ? null : v * unit().factor);
    const dig = () => BL().digits();
    const card = (title, body, extra) => `<section class="acard"><h3>${title}${extra ? `<span class="acard-x">${extra}</span>` : ''}</h3>${body}</section>`;
    const note = t => `<p class="anote">${t}</p>`;
    const empty = t => `<p class="aempty">${t}</p>`;
    const fileSafe = t => String(t || 'structure').replace(/[^\w.-]+/g, '_');
    /** Gives repeated names in a ZIP a numeric suffix (Int1.xyz, Int1_2.xyz) so no file overwrites another. */
    const uniqueNames = files => {
        const seen = new Set();
        return files.map(f => {
            let name = f.name, k = 1;
            const dot = name.lastIndexOf('.'), stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
            while (seen.has(name.toLowerCase())) name = `${stem}_${++k}${ext}`;
            seen.add(name.toLowerCase());
            return Object.assign({}, f, { name });
        });
    };
    const species = () => BL().state.files;
    const logs = () => BL().state.logs;

    function logLabel(l) { return `${l.fileName} (${BL().jobKind(l)})`; }

    /** Logs with a given property; logs that belong to the active structure come first. */
    function logsWith(test) {
        const sp = BL().active();
        const mine = sp ? BL().propertyLogs(sp) : [];
        const list = logs().filter(test);
        return list.sort((a, b) => (mine.includes(b) ? 1 : 0) - (mine.includes(a) ? 1 : 0));
    }

    function pickLog(key, test) {
        const list = logsWith(test);
        let l = list.find(x => x.id === ui.log[key]);
        if (!l) {
            const sp = BL().active();
            const mine = sp ? BL().propertyLogs(sp) : [];
            l = list.find(x => mine.includes(x)) || list[0] || null;
        }
        return { list, l };
    }

    function logSelect(key, list, cur) {
        return `<label class="af">Log<select data-a="log" data-k="${key}">${list.map(l => opt(l.id, logLabel(l), cur ? cur.id : '')).join('')}</select></label>`;
    }

    function speciesSelect(attr, cur, filter) {
        const list = species().filter(filter || (() => true));
        return `<select data-a="${attr}">${list.map(s => opt(s.id, s.title, cur)).join('')}</select>`;
    }

    function niceTicks(lo, hi, n) {
        if (!(hi > lo)) { hi = lo + 1; }
        const raw = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(raw))), fr = raw / p;
        const step = (fr < 1.5 ? 1 : fr < 3.5 ? 2 : fr < 7.5 ? 5 : 10) * p;
        const out = [];
        for (let t = Math.ceil(lo / step - 1e-9) * step; t <= hi + step * 1e-9; t += step) out.push(Math.abs(t) < step * 1e-9 ? 0 : t);
        return { ticks: out, step };
    }

    // ------------------------------------------------------------------ chart (SVG, single series + optional sticks)

    const charts = {};
    let chartSeq = 0;

    /**
     * o: {w,h, x[], y[], xLabel, yLabel, xRev, logY, sticks:[{x,y}], stickMax, hlines:[{y,label}], mark (index), tip(i), yFmt, xFmt, xMin,xMax,yMin,yMax, dots}
     */
    function chart(o) {
        const id = 'ch' + (++chartSeq);
        const W = o.w || 640, H = o.h || 300;
        const m = { l: 62, r: 16, t: 14, b: 42 };
        const pw = W - m.l - m.r, ph = H - m.t - m.b;
        const xs = o.x, ys = o.y;
        const finite = ys.filter(v => v !== null && isFinite(v) && (!o.logY || v > 0));
        const xmin = o.xMin !== undefined ? o.xMin : Math.min(...xs), xmax = o.xMax !== undefined ? o.xMax : Math.max(...xs);
        let ymin = o.yMin !== undefined ? o.yMin : Math.min(...finite, ...(o.hlines || []).map(h => h.y));
        let ymax = o.yMax !== undefined ? o.yMax : Math.max(...finite, ...(o.hlines || []).map(h => h.y));
        if (o.logY) { ymin = Math.log10(ymin); ymax = Math.log10(ymax); }
        if (!(ymax > ymin)) { ymax = ymin + 1; }
        const padY = (ymax - ymin) * 0.08;
        if (o.yMin === undefined) ymin -= padY;
        if (o.yMax === undefined) ymax += padY;
        const X = v => m.l + pw * ((o.xRev ? xmax - v : v - xmin) / ((xmax - xmin) || 1));
        const Y = v => { const t = o.logY ? Math.log10(v) : v; return m.t + ph * (1 - (t - ymin) / (ymax - ymin)); };
        let g = '';
        // grid + axes
        const yt = o.logY ? { ticks: [], step: 1 } : niceTicks(ymin, ymax, 5);
        if (o.logY) for (let e = Math.ceil(ymin); e <= Math.floor(ymax); e++) yt.ticks.push(e);
        yt.ticks.forEach(t => {
            const yy = o.logY ? m.t + ph * (1 - (t - ymin) / (ymax - ymin)) : Y(t);
            g += `<line class="ag" x1="${m.l}" x2="${W - m.r}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}"/><text class="at" x="${m.l - 6}" y="${(yy + 4).toFixed(1)}" text-anchor="end">${o.logY ? '10' + String(t).replace('-', '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]) : (o.yFmt ? o.yFmt(t) : +t.toFixed(6))}</text>`;
        });
        const xt = niceTicks(Math.min(xmin, xmax), Math.max(xmin, xmax), 6);
        if (xs.length && xs.every(Number.isInteger) && xt.step < 1) { xt.ticks = []; for (let t = Math.ceil(Math.min(xmin, xmax)); t <= Math.max(xmin, xmax); t++) xt.ticks.push(t); }
        xt.ticks.forEach(t => { const xx = X(t); g += `<line class="atk" x1="${xx.toFixed(1)}" x2="${xx.toFixed(1)}" y1="${m.t + ph}" y2="${m.t + ph + 4}"/><text class="at" x="${xx.toFixed(1)}" y="${m.t + ph + 16}" text-anchor="middle">${o.xFmt ? o.xFmt(t) : +t.toFixed(6)}</text>`; });
        g += `<line class="aax" x1="${m.l}" x2="${W - m.r}" y1="${m.t + ph}" y2="${m.t + ph}"/><line class="aax" x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${m.t + ph}"/>`;
        g += `<text class="al" x="${m.l + pw / 2}" y="${H - 6}" text-anchor="middle">${esc(o.xLabel || '')}</text>`;
        g += `<text class="al" transform="translate(14 ${m.t + ph / 2}) rotate(-90)" text-anchor="middle">${esc(o.yLabel || '')}</text>`;
        (o.hlines || []).forEach(h => { const yy = Y(h.y); g += `<line class="ah" x1="${m.l}" x2="${W - m.r}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}"/>${h.label ? `<text class="at" x="${W - m.r - 4}" y="${(yy - 4).toFixed(1)}" text-anchor="end">${esc(h.label)}</text>` : ''}`; });
        // sticks (scaled to the plot height)
        if (o.sticks && o.sticks.length) {
            const smax = o.stickMax || Math.max(...o.sticks.map(s => s.y), 1e-30);
            o.sticks.forEach(s => { if (s.x < Math.min(xmin, xmax) || s.x > Math.max(xmin, xmax)) return; const xx = X(s.x); g += `<line class="ast" x1="${xx.toFixed(1)}" x2="${xx.toFixed(1)}" y1="${m.t + ph}" y2="${(m.t + ph - ph * 0.92 * s.y / smax).toFixed(1)}"/>`; });
        }
        // series
        let d = '';
        xs.forEach((x, i) => { const v = ys[i]; if (v === null || !isFinite(v) || (o.logY && v <= 0)) return; d += (d ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(v).toFixed(1); });
        g += `<path class="as" d="${d}"/>`;
        if (o.dots) xs.forEach((x, i) => { const v = ys[i]; if (v === null || !isFinite(v)) return; g += `<circle class="ad${o.mark === i ? ' on' : ''}" cx="${X(x).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${o.mark === i ? 6 : 4}"/>`; });
        g += `<line class="ax" x1="0" x2="0" y1="${m.t}" y2="${m.t + ph}" visibility="hidden"/>`;
        charts[id] = { X, Y, xs, ys, tip: o.tip, m, W, H, click: o.click };
        return `<div class="achart" data-chart="${id}"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.yLabel || '')} versus ${esc(o.xLabel || '')}">${g}</svg><div class="atip" hidden></div></div>`;
    }

    function chartHover(e) {
        const box = e.target.closest('.achart');
        if (!box) return;
        const c = charts[box.dataset.chart];
        if (!c || !c.tip) return;
        const svg = box.querySelector('svg'), r = svg.getBoundingClientRect();
        const sx = (e.clientX - r.left) * c.W / r.width;
        let best = -1, bd = Infinity;
        c.xs.forEach((x, i) => { if (c.ys[i] === null || !isFinite(c.ys[i])) return; const dd = Math.abs(c.X(x) - sx); if (dd < bd) { bd = dd; best = i; } });
        const tip = box.querySelector('.atip'), line = svg.querySelector('.ax');
        if (best < 0) { tip.hidden = true; return; }
        const px = c.X(c.xs[best]);
        line.setAttribute('x1', px); line.setAttribute('x2', px); line.setAttribute('visibility', 'visible');
        tip.hidden = false;
        tip.innerHTML = c.tip(best);
        const left = px * r.width / c.W;
        tip.style.left = Math.min(r.width - 170, Math.max(0, left + 10)) + 'px';
        tip.style.top = Math.max(0, c.Y(c.ys[best]) * r.height / c.H - 34) + 'px';
        box._hover = best;
    }
    function chartLeave(e) {
        const box = e.target.closest('.achart');
        if (!box) return;
        const tip = box.querySelector('.atip'), line = box.querySelector('.ax');
        if (tip) tip.hidden = true;
        if (line) line.setAttribute('visibility', 'hidden');
    }

    // ------------------------------------------------------------------ sections

    function secThermo() {
        const s = BL().state.settings;
        const T = BL().thermoT();
        const files = species().filter(sp => sp._freq);
        const u = unit(), d = dig();
        const hasOrca = files.some(sp => sp._freq.thermoInfo && sp._freq.thermoInfo.baseQs);
        const hasG = files.some(sp => sp._freq.program === 'Gaussian');
        let h = card('Settings', `<div class="agrid">
            <label class="af">Temperature (K)<input type="number" min="1" max="2000" step="any" data-set="thT" value="${esc(s.thT)}" placeholder="from the logs (usually 298.15)"></label>
            <label class="af">Quasi-harmonic entropy<select data-set="thQs">${opt('none', 'None (harmonic, as printed)', s.thQs)}${opt('grimme', "Grimme's qRRHO (free-rotor interpolation)", s.thQs)}${opt('truhlar', "Truhlar's (raise low frequencies)", s.thQs)}</select></label>
            <label class="af">Cut-off ν₀ (cm⁻¹)<input type="number" min="10" max="500" step="any" data-set="thCut" value="${esc(s.thCut)}"></label>
            <label class="af">Frequency scale factor<input type="number" min="0.8" max="1.2" step="0.001" data-set="thScale" value="${esc(s.thScale)}"></label>
            <label class="ac"><input type="checkbox" data-set="thQh"${s.thQh ? ' checked' : ''}> Quasi-harmonic enthalpy (Head-Gordon)</label>
            <label class="ac"><input type="checkbox" data-set="thSS"${s.thSS ? ' checked' : ''}> Standard state: 1 atm → concentration</label>
            <label class="af">Concentration (mol/L)<input type="number" min="0.0001" step="any" data-set="thConc" value="${esc(s.thConc)}"></label>
        </div>`
            + note(`The corrections change G (and H with the enthalpy option) everywhere: profile, table, SI text and exports. With every option off, the values are exactly those the program printed.
                The standard-state term is RT ln(cRT/p): +${fx(A().standardStateCorr(T, Number(s.thConc) || 1, 1) * u.factor, 2)} ${esc(u.label)} per molecule at ${fx(T, 2)} K and ${esc(s.thConc)} M. Per-structure concentrations (e.g. 55.5 M for water as solvent) are set in ✎ Edit.`)
            + (hasOrca && hasG && s.thQs === 'none' ? `<div class="awarn">ORCA logs already contain Grimme's quasi-RRHO entropy, but Gaussian logs use the plain harmonic entropy. Pick one method above so that every structure is treated the same.</div>` : '')
            + note('References: S. Grimme, <i>Chem. Eur. J.</i> 2012, 18, 9955 · R. F. Ribeiro, A. V. Marenich, C. J. Cramer, D. G. Truhlar, <i>J. Phys. Chem. B</i> 2011, 115, 14556 · Y.-P. Li, J. Gomes, S. M. Sharada, A. T. Bell, M. Head-Gordon, <i>J. Phys. Chem. C</i> 2015, 119, 1840.'));
        if (!files.length) return h + card('Structures', empty('Load frequency logs to see their corrections.'));
        const rows = files.map(sp => {
            const f = sp._freq, c = sp.thermoCorr || {}, raw = sp.rawThermo || sp;
            const low = (f.freqs || []).filter(v => v > 0 && v < (Number(s.thCut) || 100)).length;
            const base = f.thermoInfo && f.thermoInfo.baseQs ? 'qRRHO' : 'RRHO';
            return `<tr data-id="${esc(sp.id)}"><td class="nm">${esc(sp.title)}</td><td>${esc(f.program)} · ${base}</td><td class="n">${fx(f.thermoInfo && f.thermoInfo.T, 2)}</td><td class="n">${(f.freqs || []).length}</td><td class="n">${low}</td>
                <td class="n">${f6(raw.thermalGibbsCorr)}</td><td class="n">${sg(conv(c.qhDelta || 0), d)}</td><td class="n">${sg(conv(c.ssCorr || 0), d)}</td><td class="n">${c.conc ? fx(c.conc, 3) : '—'}</td><td class="n b">${f6(sp.thermalGibbsCorr)}</td><td class="n">${f6(sp.sumElecThermalG)}</td></tr>`;
        }).join('');
        h += card('Structures', `<div class="ascroll"><table class="tbl"><thead><tr><th>Structure</th><th>Log</th><th class="n">T (K)</th><th class="n">ν</th><th class="n">ν &lt; ν₀</th><th class="n">G corr. printed (Eh)</th><th class="n">Δ thermal (${esc(u.label)})</th><th class="n">Δ std. state (${esc(u.label)})</th><th class="n">c (M)</th><th class="n">G corr. used (Eh)</th><th class="n">G (Eh)</th></tr></thead><tbody>${rows}</tbody></table></div>`);
        if (files.some(sp => sp.compositeEnergy || (sp._freq && sp._freq.compositeEnergy)))
            h += note('A log here optimised and ran frequencies at one level and then a single point at a higher level. G (and H, E₀) is the single-point electronic energy plus that log’s thermal correction — not the combined total the program printed, which used the lower-level energy.');
        return h;
    }

    function secConf() {
        const s = BL().state.settings, T = BL().thermoT(), u = unit(), d = dig();
        const list = species().filter(sp => sp.role !== 'balance');
        const groups = new Map();
        list.forEach(sp => { const g = (sp.confGroup || '').trim(); if (g) { const k = g.toLowerCase(); if (!groups.has(k)) groups.set(k, { name: g, members: [] }); groups.get(k).members.push(sp); } });
        let h = card('Settings', `<div class="agrid">
            <label class="af">Combine conformers by<select data-set="confMode">${opt('boltzmann', 'Boltzmann-weighted average', s.confMode)}${opt('lowest', 'Lowest conformer only', s.confMode)}${opt('ensemble', 'Ensemble free energy (−RT ln Σ e^(−G/RT))', s.confMode)}</select></label>
            <div class="af"><span>Groups</span><span class="abtns"><button type="button" class="mini blue" data-a="conf-auto">Group by Name</button><button type="button" class="mini" data-a="conf-clear">Clear All Groups</button></span></div>
        </div>` + note(`Structures with the same conformer group become one point in the profile. Weights use G (or E when there is no G) at ${fx(T, 2)} K. "Group by name" joins names such as <code>Int1_conf2</code>, <code>Int1-c3</code> or <code>TS2_rot1</code> that have the same atoms and charge.`));
        const gcards = Array.from(groups.values()).map(g => {
            // same rule as the profile: G only when every conformer has it, otherwise E for all
            const useG = g.members.every(m => m.sumElecThermalG !== null && m.sumElecThermalG !== undefined);
            const E = g.members.map(m => (useG ? m.sumElecThermalG : m.elecEnergy));
            const w = A().boltzmannWeights(E, T);
            const min = Math.min(...E.filter(v => v !== null && v !== undefined));
            const ens = A().ensembleEnergy(E, T, s.confMode);
            const rows = g.members.map((m, i) => `<tr data-id="${esc(m.id)}"><td class="nm">${esc(m.title)}</td><td class="n">${f6(E[i])}</td><td class="n">${E[i] === null || E[i] === undefined ? 'n/a' : sg(conv(E[i] - min), d)}</td><td class="n"><span class="abar" style="--w:${((w[i] || 0) * 100).toFixed(1)}%"></span>${fx((w[i] || 0) * 100, 1)}%</td></tr>`).join('');
            return card(`Group “${esc(g.name)}” · ${g.members.length} conformer${g.members.length === 1 ? '' : 's'}`, `<table class="tbl"><thead><tr><th>Conformer</th><th class="n">${useG ? 'G' : 'E'} (Eh)</th><th class="n">rel. (${esc(u.label)})</th><th class="n">Weight</th></tr></thead><tbody>${rows}</tbody></table>`
                + note((ens === null || ens === undefined || !isFinite(ens) ? 'No combined value: a conformer has no energy.' : `Combined value used in the profile: ${f6(ens)} Eh (${sg(conv(ens - min), d)} ${esc(u.label)} vs the lowest).`) + (useG ? '' : ' Not every conformer has G, so the weights use E.') + `${g.members.length < 2 ? ' A group needs at least two structures.' : ''}`));
        }).join('');
        h += gcards || card('Groups', empty('No conformer groups yet. Use "Group by name", or type a group in the table below.'));
        h += card('Assign groups', `<div class="ascroll"><table class="tbl"><thead><tr><th>Structure</th><th>Formula</th><th>Conformer group</th></tr></thead><tbody>${list.map(sp => `<tr><td class="nm">${esc(sp.title)}</td><td>${esc(sp.formula)}</td><td><input class="fld" data-a="conf-set" data-id="${esc(sp.id)}" value="${esc(sp.confGroup || '')}" placeholder="none"></td></tr>`).join('')}</tbody></table></div>`);
        return h;
    }

    function plottedStages() {
        const prof = BL().currentProfile();
        return { prof, stages: prof.stages.filter(st => st.status === 'ok' && st.rel !== null) };
    }

    function secSpan() {
        const { stages } = plottedStages();
        const u = unit(), d = dig(), type = BL().typeInfo();
        if (stages.length < 3) return card('Energetic span model', empty('Build a profile with at least a start, one transition state and an end point.'));
        const from = stages.find(s => s.key === ui.span.from) || stages[0];
        const to = stages.find(s => s.key === ui.span.to) || stages.slice().reverse().find(s => !s.isTS) || stages[stages.length - 1];
        const i0 = stages.indexOf(from), i1 = stages.indexOf(to);
        let h = card('Cycle', `<div class="agrid"><label class="af">Start (catalyst + substrates)<select data-a="span-from">${stages.map(s => opt(s.key, s.label, from.key)).join('')}</select></label>
            <label class="af">End (catalyst regenerated + products)<select data-a="span-to">${stages.map(s => opt(s.key, s.label, to.key)).join('')}</select></label></div>`
            + note(`The states between start and end are taken in the order of the profile (drag rows in the table to change it). Energies: ${esc(type.label)}${type.symbol !== 'ΔG' ? ' <b>(the model is meant for Gibbs free energies)</b>' : ''}, T = ${fx(BL().thermoT(), 2)} K. Reference: S. Kozuch, S. Shaik, <i>Acc. Chem. Res.</i> 2011, 44, 101.`));
        if (i1 - i0 < 2) return h + card('Result', empty('Choose an end point at least two states after the start.'));
        const states = stages.slice(i0, i1 + 1).map(s => ({ label: s.label, isTS: s.isTS, G: s.value }));
        const r = A().energeticSpan(states, BL().thermoT());
        if (r.error) return h + card('Result', empty(esc(r.error)));
        const big = (v, lbl) => `<div class="akpi"><b>${v}</b><span>${lbl}</span></div>`;
        const tofTxt = r.tof === null ? 'n/a' : r.tof.toExponential(2);
        h += card('Result', `<div class="akpis">${big(sg(conv(r.dE !== null ? r.dE : r.simpleSpan), d), `energetic span δE (${esc(u.label)})`)}${big(tofTxt, 'TOF (s⁻¹)')}${big(r.tof === null ? 'n/a' : (r.tof * 3600).toExponential(2), 'TOF (h⁻¹)')}${big(sg(conv(r.dGr), d), `ΔG<sub>r</sub> (${esc(u.label)})`)}</div>`
            + `<p class="ap">TOF-determining transition state (TDTS): <b>${esc(r.tdts)}</b> · TOF-determining intermediate (TDI): <b>${esc(r.tdi)}</b>${r.tdtsBeforeTdi ? ' (the TDTS comes before the TDI, so ΔG<sub>r</sub> is added)' : ''}.
               Span from the TDTS / TDI pair alone: ${sg(conv(r.simpleSpan), d)} ${esc(u.label)}.</p>`
            + (r.endergonic ? '<div class="awarn">The cycle is endergonic (ΔGr ≥ 0): it has no positive turnover frequency.</div>' : ''));
        const rows = arr => arr.map(x => `<tr><td class="nm">${esc(x.label)}</td><td class="n"><span class="abar" style="--w:${(x.x * 100).toFixed(1)}%"></span>${fx(x.x * 100, 1)}%</td></tr>`).join('');
        h += card('Degree of TOF control', `<div class="acols"><table class="tbl"><thead><tr><th>Transition state</th><th class="n">X<sub>TOF</sub></th></tr></thead><tbody>${rows(r.xTS)}</tbody></table><table class="tbl"><thead><tr><th>Intermediate</th><th class="n">X<sub>TOF</sub></th></tr></thead><tbody>${rows(r.xI)}</tbody></table></div>`);
        return h;
    }

    function secHealth() {
        const hc = BL().state.health || [];
        if (!species().length) return card('Health check', empty('Load logs to check them.'));
        const icon = { error: '✖', warn: '⚠', info: 'ℹ' };
        const n = k => hc.filter(x => x.level === k).length;
        const body = hc.length ? `<ul class="ahc">${hc.map(x => `<li class="${x.level}"><i>${icon[x.level]}</i><b>${esc(x.who)}</b> ${esc(x.msg)}</li>`).join('')}</ul>` : '<p class="aok">✔ No problems found: every job terminated normally, transition states have one imaginary frequency, minima have none, spin contamination is low and the methods agree.</p>';
        return card(`Health check <small>${n('error')} error${n('error') === 1 ? '' : 's'} · ${n('warn')} warning${n('warn') === 1 ? '' : 's'} · ${n('info')} note${n('info') === 1 ? '' : 's'}</small>`, body
            + note('Checked: normal termination, number and size of imaginary frequencies (and names that say TS), low real frequencies, last optimisation step, ⟨S²⟩ against S(S+1), charge / multiplicity parity, and whether every structure uses the same single-point method, opt / freq method, solvent, temperature and program.'));
    }

    function secOpt() {
        const { list, l } = pickLog('opt', x => x.optSteps && x.optSteps.length);
        if (!l) return card('Optimisation', empty('No optimisation steps found. Load an optimisation (or opt + freq) log.'));
        const st = l.optSteps, u = unit(), d = dig();
        const eFinal = st[st.length - 1].energy;
        const x = st.map((_, i) => i + 1), y = st.map(s => (s.energy === null || eFinal === null ? null : (s.energy - eFinal) * u.factor));
        let h = card('Energy', logSelect('opt', list, l) + chart({ x, y, xLabel: 'Optimisation step', yLabel: `E − E(final) (${u.label})`, dots: st.length < 80, tip: i => `Step ${i + 1}<br>${sg(y[i], d)} ${esc(u.label)}<br>${f6(st[i].energy)} Eh` }));
        const names = Array.from(new Set(st.flatMap(s => s.conv.map(c => c.name))));
        const multiples = names.map(nm => {
            const vals = st.map(s => { const c = s.conv.find(q => q.name === nm); return c && c.value !== null ? Math.abs(c.value) : null; });
            const thr = (st.find(s => s.conv.find(q => q.name === nm)) || { conv: [] }).conv.find(q => q.name === nm).threshold;
            const ok = vals.filter(v => v > 0);
            if (!ok.length) return '';
            return `<div class="amult"><h4>${esc(nm)}</h4>${chart({ w: 320, h: 190, x, y: vals.map(v => (v > 0 ? v : null)), logY: true, hlines: [{ y: thr, label: 'threshold' }], xLabel: 'Step', yLabel: '|value|', tip: i => `Step ${i + 1}<br>${vals[i] === null ? 'n/a' : vals[i].toExponential(2)} (threshold ${thr.toExponential(1)})` })}</div>`;
        }).join('');
        h += card('Convergence criteria', `<div class="amults">${multiples}</div>`);
        const last = st[st.length - 1];
        h += card(`Last step (${st.length})`, `<table class="tbl"><thead><tr><th>Criterion</th><th class="n">Value</th><th class="n">Threshold</th><th>Converged</th></tr></thead><tbody>${last.conv.map(c => `<tr><td>${esc(c.name)}</td><td class="n">${c.value === null ? 'n/a' : c.value.toExponential(3)}</td><td class="n">${c.threshold.toExponential(3)}</td><td class="${c.ok ? 'gok' : 'gbad'}">${c.ok ? 'YES' : 'NO'}</td></tr>`).join('')}</tbody></table>`);
        return h;
    }

    let pathViewer = null;
    function secPath() {
        const { list, l } = pickLog('path', x => x.path && x.path.points && x.path.points.length > 1);
        if (!l) return card('IRC / scan / NEB', empty('No reaction path found. Load a Gaussian IRC or relaxed scan (opt=modredundant) log, or an ORCA IRC, NEB or relaxed-scan output. These logs stay out of the energy profile.'));
        const p = l.path, u = unit(), d = dig();
        const pts = p.points;
        const ref = p.kind === 'irc' ? (pts.find(q => q.x === 0) || pts.reduce((a, b) => (b.energy > a.energy ? b : a))) : pts[0];
        const y = pts.map(q => (q.energy === null || ref.energy === null ? null : (q.energy - ref.energy) * u.factor));
        if (ui.pathIdx >= pts.length) ui.pathIdx = 0;
        const i = ui.pathIdx, hasGeom = pts.some(q => q.atoms && q.atoms.length);
        const kind = { irc: 'IRC', scan: 'Relaxed scan', neb: 'NEB path' }[p.kind];
        let h = card(`${kind} · ${pts.length} points`, logSelect('path', list, l)
            + chart({ x: pts.map(q => q.x), y, xLabel: p.xLabel, yLabel: `E − E(${p.kind === 'irc' ? 'TS' : 'first'}) (${u.label})`, dots: true, mark: i, tip: k => `${esc(p.xLabel)}: ${fx(pts[k].x, 4)}<br>${sg(y[k], d)} ${esc(u.label)}` , click: true })
            + `<div class="arow"><label class="af grow">Point ${i + 1} / ${pts.length}<input type="range" min="0" max="${pts.length - 1}" value="${i}" data-a="path-i"></label>
               <span class="ap mono">x = ${fx(pts[i].x, 4)} · ${sg(y[i], d)} ${esc(u.label)}</span></div>`
            + `<div class="abtns"><button type="button" class="mini" data-a="path-csv">CSV</button>${hasGeom ? '<button type="button" class="mini" data-a="path-xyz">Multi-frame XYZ</button><button type="button" class="mini" data-a="path-builder">Open Point in Builder</button>' : ''}<button type="button" class="mini" data-a="path-svg">SVG</button></div>`);
        h += card('Structure at this point', hasGeom ? (pts[i].atoms ? '<div class="amol" id="pathMol"></div>' : empty('No geometry was matched to this point.')) : empty(p.kind === 'irc' && l.program === 'ORCA' ? 'ORCA writes IRC geometries to a separate _IRC_Full_trj.xyz file; open it in the Builder.' : 'This log does not contain the geometries of the path points.'));
        return h;
    }

    function mountPathViewer() {
        const el = $('#pathMol');
        if (pathViewer) { try { pathViewer.destroy(); } catch (e) { /* ignore */ } pathViewer = null; }
        if (!el || !root.$3Dmol) return;
        const { l } = pickLog('path', x => x.path && x.path.points && x.path.points.length > 1);
        const pt = l && l.path.points[ui.pathIdx];
        if (!pt || !pt.atoms) return;
        const light = BL().state.settings.vpBg === 'light';
        try { pathViewer = new NS.MolViewer({ title: 'point', atoms: pt.atoms, imaginaryModes: [] }, el, { style: 'pub', labels: 'none', hideH: false, bg: light ? 'blenderlight' : 'blender', spin: false, measure: false }, {}); } catch (e) { pathViewer = null; }
    }

    function bestOrbitalLog(sp) {
        const ls = BL().propertyLogs(sp).filter(l => l.orbitals);
        return ls.find(l => l === sp._sp) || ls[0] || null;
    }

    function secOrb() {
        const list = species().filter(sp => bestOrbitalLog(sp));
        if (!list.length) return card('Orbitals & reactivity', empty('No orbital energies found in the loaded logs.'));
        const rows = list.map(sp => {
            const l = bestOrbitalLog(sp), o = l.orbitals, r = A().reactivityIndices(o.homo, o.lumo);
            const open = o.homoBeta !== null && o.homoBeta !== undefined;
            return `<tr data-id="${esc(sp.id)}"><td class="nm">${esc(sp.title)}</td><td class="mono sm">${esc(l.fileName)}</td><td class="n">${fx(r && r.homo, 3)}</td><td class="n">${fx(r && r.lumo, 3)}</td><td class="n">${fx(r && r.gap, 3)}</td><td class="n">${fx(r && r.mu, 3)}</td><td class="n">${fx(r && r.eta, 3)}</td><td class="n">${fx(r && r.softness, 3)}</td><td class="n b">${fx(r && r.omega, 3)}</td><td>${open ? 'open shell (α/β)' : ''}</td></tr>`;
        }).join('');
        return card('Frontier orbitals and global reactivity indices (eV)', `<div class="ascroll"><table class="tbl"><thead><tr><th>Structure</th><th>Log</th><th class="n">ε<sub>HOMO</sub></th><th class="n">ε<sub>LUMO</sub></th><th class="n">Gap</th><th class="n">μ</th><th class="n">η</th><th class="n">S = 1/η</th><th class="n">ω</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
            + note('μ = (ε<sub>HOMO</sub> + ε<sub>LUMO</sub>)/2 (electronic chemical potential), η = ε<sub>LUMO</sub> − ε<sub>HOMO</sub> (chemical hardness), ω = μ²/2η (electrophilicity; R. G. Parr, L. v. Szentpály, S. Liu, <i>J. Am. Chem. Soc.</i> 1999, 121, 1922). Orbital energies come from the single-point log when there is one. For open shells the highest occupied and lowest unoccupied of α and β are used.')
            + `<div class="abtns"><button type="button" class="mini" data-a="orb-csv">CSV</button></div>`);
    }

    function secCharges() {
        const sp = BL().active();
        if (!sp) return card('Atomic charges', empty('Select a structure.'));
        const sets = sp.chargeSets || {};
        const keys = Object.keys(sets);
        const NAMES = { mulliken: 'Mulliken', apt: 'APT', hirshfeld: 'Hirshfeld', cm5: 'CM5', nbo: 'NBO (natural)', loewdin: 'Löwdin' };
        if (!keys.length) return card(`Atomic charges · ${esc(sp.title)}`, empty('No charges in the logs of this structure. Run a population analysis (pop=nbo / pop=hirshfeld in Gaussian; ORCA prints Mulliken and Löwdin by default), or load such a log with the same geometry.'));
        const cur = BL().state.settings.chargeScheme && sets[BL().state.settings.chargeScheme] ? BL().state.settings.chargeScheme : keys.find(k => sets[k] === sp.viewCharges) || keys[0];
        const rows = sp.atoms.map((a, i) => `<tr><td class="n">${i + 1}</td><td>${esc(a.symbol)}</td>${keys.map(k => `<td class="n${k === cur ? ' b' : ''}">${sg(sets[k][i], 4)}</td>`).join('')}</tr>`).join('');
        const sums = keys.map(k => sets[k].reduce((t, v) => t + v, 0));
        return card(`Atomic charges · ${esc(sp.title)}`, `<div class="arow"><label class="af">Show in 3D viewer<select data-a="charge-scheme">${keys.map(k => opt(k, NAMES[k] || k, cur)).join('')}</select></label><span class="abtns"><button type="button" class="mini blue" data-a="charge-show">Label Atoms with These Charges</button><button type="button" class="mini" data-a="charge-csv">CSV</button></span></div>`
            + `<div class="ascroll tall"><table class="tbl"><thead><tr><th class="n">#</th><th>Atom</th>${keys.map(k => `<th class="n">${esc(NAMES[k] || k)}</th>`).join('')}</tr></thead><tbody>${rows}<tr class="sum"><td></td><td>Σ</td>${sums.map(v => `<td class="n">${sg(v, 4)}</td>`).join('')}</tr></tbody></table></div>`);
    }

    const NMR_EL = ['H', 'C', 'N', 'O', 'F', 'Si', 'P'];
    function secNMR() {
        const { list, l } = pickLog('nmr', x => x.nmr && x.nmr.length);
        if (!l) return card('NMR shifts', empty('No NMR shielding tensors found. Load a Gaussian (NMR keyword) or ORCA (NMR) output.'));
        const els = Array.from(new Set(l.nmr.map(r => r.symbol))).sort((a, b) => NMR_EL.indexOf(a) - NMR_EL.indexOf(b));
        const refs = ui.nmr.refs;
        const refLogs = logs().filter(x => x.nmr && x.nmr.length && x !== l);
        const refRows = els.map(el => {
            const r = refs[el] || (refs[el] = { mode: 'ref', sigma: '', slope: '', intercept: '' });
            return `<tr><td><b>${esc(el)}</b></td><td><select class="fld" data-a="nmr-mode" data-el="${esc(el)}">${opt('ref', 'δ = σ(ref) − σ', r.mode)}${opt('scale', 'δ = (b − σ) / −m (scaling)', r.mode)}</select></td>
                <td>${r.mode === 'scale' ? `<input class="fld sm" type="number" step="any" data-a="nmr-slope" data-el="${esc(el)}" value="${esc(r.slope)}" placeholder="slope m"> <input class="fld sm" type="number" step="any" data-a="nmr-int" data-el="${esc(el)}" value="${esc(r.intercept)}" placeholder="intercept b">` : `<input class="fld sm" type="number" step="any" data-a="nmr-sigma" data-el="${esc(el)}" value="${esc(r.sigma)}" placeholder="σ(ref), ppm">`}</td></tr>`;
        }).join('');
        const R = {};
        els.forEach(el => { const r = refs[el]; R[el] = r.mode === 'scale' ? { mode: 'scale', slope: parseFloat(r.slope), intercept: parseFloat(r.intercept) } : { mode: 'ref', sigma: r.sigma === '' ? null : parseFloat(r.sigma) }; });
        const groups = String(ui.nmr.groups || '').split(/\n+/).map(t => A().parseAtomList(t)).filter(g => g.length > 1);
        const rows = A().nmrShifts(l.nmr, R, groups);
        let h = card('Reference', logSelect('nmr', list, l) + `<table class="tbl"><thead><tr><th>Nucleus</th><th>Conversion</th><th>Parameters</th></tr></thead><tbody>${refRows}</tbody></table>`
            + (refLogs.length ? `<div class="arow"><label class="af">Take σ(ref) from a reference log (e.g. TMS at the same level)<select data-a="nmr-reflog"><option value="">choose…</option>${refLogs.map(x => opt(x.id, x.fileName, '')).join('')}</select></label></div>` : '')
            + note('Use the shielding of a reference (TMS for ¹H / ¹³C, CH₃NO₂ or NH₃ for ¹⁵N, CFCl₃ for ¹⁹F, H₃PO₄ for ³¹P) computed at the same level, or linear-scaling parameters for your level of theory (e.g. from the CHESHIRE repository). Equivalent atoms (CH₃ protons, symmetric carbons) can be averaged below.'));
        h += card('Equivalent atoms and experimental shifts', `<div class="acols"><label class="af">Average these atoms (one group per line, e.g. 7,8,9)<textarea class="fld" rows="4" data-a="nmr-groups">${esc(ui.nmr.groups)}</textarea></label>
            <label class="af">Experimental shifts (one nucleus per line, e.g. C: 170.2, 128.4, 21.0)<textarea class="fld" rows="4" data-a="nmr-exp">${esc(ui.nmr.exp)}</textarea></label></div>`);
        const tbl = `<div class="ascroll tall"><table class="tbl"><thead><tr><th>Atoms</th><th>Nucleus</th><th class="n">σ (ppm)</th><th class="n">δ (ppm)</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.atoms.join(', '))}</td><td>${esc(r.symbol)}</td><td class="n">${fx(r.sigma, 2)}</td><td class="n b">${fx(r.delta, 2)}</td></tr>`).join('')}</tbody></table></div><div class="abtns"><button type="button" class="mini" data-a="nmr-csv">CSV</button></div>`;
        h += card('Calculated shifts', tbl);
        // comparison with experiment
        const expBy = {};
        String(ui.nmr.exp || '').split(/\n+/).forEach(line => {
            const m = line.match(/^\s*([A-Z][a-z]?)\s*[:=]\s*(.+)$/);
            if (m) expBy[m[1]] = (expBy[m[1]] || []).concat((m[2].match(/-?\d+(\.\d+)?/g) || []).map(Number));
        });
        const cmp = Object.keys(expBy).map(el => {
            const c = A().compareShifts(rows.filter(r => r.symbol === el).map(r => r.delta), expBy[el]);
            if (!c) return `<p class="ap"><b>${esc(el)}</b>: need at least two calculated δ (set the reference) and two experimental shifts.</p>`;
            return `<h4>${esc(el)} · ${c.n} pairs${c.unmatched ? ` (${c.unmatched} left unmatched)` : ''}</h4><p class="ap mono">MAE ${fx(c.mae, 2)} ppm · CMAE ${fx(c.cmae, 2)} ppm · max |Δ| ${fx(c.maxErr, 2)} ppm · δ<sub>exp</sub> = ${fx(c.slope, 4)}·δ<sub>calc</sub> ${c.intercept >= 0 ? '+' : '−'} ${fx(Math.abs(c.intercept), 3)} · R² ${fx(c.r2, 4)}</p>
                <div class="ascroll"><table class="tbl"><thead><tr><th class="n">δ calc</th><th class="n">δ exp</th><th class="n">Δ</th><th class="n">δ corrected</th></tr></thead><tbody>${c.pairs.map(p => `<tr><td class="n">${fx(p.calc, 2)}</td><td class="n">${fx(p.exp, 2)}</td><td class="n">${sg(p.err, 2)}</td><td class="n">${fx(p.corr, 2)}</td></tr>`).join('')}</tbody></table></div>`;
        }).join('');
        if (cmp) h += card('Comparison with experiment', cmp + note('Shifts are matched by rank (largest with largest), which is right for an unambiguous assignment; check crowded regions by hand. CMAE uses the linear fit of experimental against calculated shifts.'));
        return h;
    }

    function secUV() {
        const { list, l } = pickLog('uv', x => x.excitations && x.excitations.length);
        if (!l) return card('UV-Vis (TD-DFT)', empty('No excited states found. Load a Gaussian TD / TDA or ORCA %tddft output.'));
        const o = ui.uv;
        const sp = A().uvSpectrum(l.excitations, { sigma: Number(o.sigma) || 0.4, min: Number(o.min) || 180, max: Number(o.max) || 700 });
        const maxEps = Math.max(...sp.y);
        let h = card('Spectrum', logSelect('uv', list, l) + `<div class="agrid"><label class="af">Broadening σ (eV)<input type="number" step="0.01" min="0.05" max="2" data-a="uv" data-k="sigma" value="${esc(o.sigma)}"></label><label class="af">From (nm)<input type="number" data-a="uv" data-k="min" value="${esc(o.min)}"></label><label class="af">To (nm)<input type="number" data-a="uv" data-k="max" value="${esc(o.max)}"></label></div>`
            + chart({ x: sp.x, y: sp.y, xLabel: 'Wavelength (nm)', yLabel: 'ε (L mol⁻¹ cm⁻¹)', yMin: 0, sticks: sp.sticks.map(s => ({ x: s.x, y: s.f })), yFmt: v => (Math.abs(v) >= 1e4 ? (v / 1000).toFixed(0) + 'k' : v.toFixed(0)), tip: i => `${sp.x[i]} nm<br>ε = ${sp.y[i].toFixed(0)}` })
            + note(`Gaussian band shape with half-width σ = ${esc(o.sigma)} eV at 1/e, ε = Σ 1.306×10⁸ f / σ̃ · exp(−((ν̃ − ν̃ᵢ)/σ̃)²); sticks show the oscillator strengths. Max ε = ${maxEps.toFixed(0)} L mol⁻¹ cm⁻¹.`)
            + `<div class="abtns"><button type="button" class="mini" data-a="uv-csv">Spectrum CSV</button><button type="button" class="mini" data-a="uv-svg">SVG</button></div>`);
        h += card('Excited states', `<div class="ascroll tall"><table class="tbl"><thead><tr><th class="n">#</th><th>State</th><th class="n">E (eV)</th><th class="n">λ (nm)</th><th class="n">f</th></tr></thead><tbody>${l.excitations.map(e => `<tr><td class="n">${e.n}</td><td>${esc(e.label)}</td><td class="n">${fx(e.eV, 4)}</td><td class="n">${fx(e.nm, 1)}</td><td class="n${e.f > 0.1 ? ' b' : ''}">${fx(e.f, 4)}</td></tr>`).join('')}</tbody></table></div>`);
        return h;
    }

    function secIR() {
        const { list, l } = pickLog('ir', x => x.freqs && x.freqs.length && x.irIntensities && x.irIntensities.length);
        if (!l) return card('IR spectrum', empty('No frequencies with IR intensities found. Load a frequency log (Gaussian or ORCA) or an ORCA .hess file.'));
        const o = ui.ir;
        const sp = A().irSpectrum(l.freqs, l.irIntensities, { scale: Number(o.scale) || 1, fwhm: Number(o.fwhm) || 12, min: Number(o.min) || 400, max: Number(o.max) || 4000 });
        const top = sp.sticks.slice().sort((a, b) => b.raw - a.raw).slice(0, 12).sort((a, b) => b.x - a.x);
        let h = card('Spectrum', logSelect('ir', list, l) + `<div class="agrid"><label class="af">Scale factor<input type="number" step="0.001" min="0.8" max="1.1" data-a="ir" data-k="scale" value="${esc(o.scale)}"></label><label class="af">FWHM (cm⁻¹)<input type="number" step="1" min="1" max="200" data-a="ir" data-k="fwhm" value="${esc(o.fwhm)}"></label><label class="af">From (cm⁻¹)<input type="number" data-a="ir" data-k="min" value="${esc(o.min)}"></label><label class="af">To (cm⁻¹)<input type="number" data-a="ir" data-k="max" value="${esc(o.max)}"></label></div>`
            + chart({ x: sp.x, y: sp.y, xRev: true, xLabel: 'Wavenumber (cm⁻¹)', yLabel: 'Absorbance (relative)', yMin: 0, yMax: 1.05, sticks: sp.sticks, stickMax: 0.966, tip: i => `${sp.x[i]} cm⁻¹<br>${(sp.y[i] * 100).toFixed(1)}%` })
            + note(`Lorentzian bands (FWHM ${esc(o.fwhm)} cm⁻¹) from ${sp.sticks.length} harmonic frequencies × ${esc(o.scale)}; imaginary modes are left out. Scale factors for your method are tabulated in the NIST CCCBDB.`)
            + `<div class="abtns"><button type="button" class="mini" data-a="ir-csv">Spectrum CSV</button><button type="button" class="mini" data-a="ir-svg">SVG</button></div>`);
        h += card('Strongest bands', `<table class="tbl"><thead><tr><th class="n">ν̃ scaled (cm⁻¹)</th><th class="n">Intensity (km/mol)</th></tr></thead><tbody>${top.map(s => `<tr><td class="n">${fx(s.x, 1)}</td><td class="n">${fx(s.raw, 1)}</td></tr>`).join('')}</tbody></table>`);
        return h;
    }

    function secRMSD() {
        const a = BL().active();
        if (!a) return card('Overlay & RMSD', empty('Select a structure.'));
        const others = species().filter(s => s !== a && s.atoms.length === a.atoms.length);
        const b = others.find(s => s.id === ui.rmsd.other) || others[0];
        let h = card(`Overlay & RMSD · ${esc(a.title)}`, others.length ? `<div class="agrid"><label class="af">Compare with${speciesSelect('rmsd-other', b ? b.id : '', s => s !== a && s.atoms.length === a.atoms.length)}</label><label class="ac"><input type="checkbox" data-a="rmsd-heavy"${ui.rmsd.heavy ? ' checked' : ''}> Fit on heavy atoms only</label></div>` : empty('No other structure has the same number of atoms. RMSD needs the same atoms in the same order (for example a reactant and its TS, or two conformers).'));
        if (!b) return h;
        const same = a.atoms.every((x, i) => x.symbol === b.atoms[i].symbol);
        if (!same) return h + card('Result', empty('The atoms are in a different order in the two structures, so they cannot be compared atom by atom.'));
        const use = ui.rmsd.heavy ? a.atoms.map((x, i) => (x.symbol !== 'H' ? i : -1)).filter(i => i >= 0) : null;
        const r = A().superpose(a.atoms, b.atoms, use);
        const worst = r.perAtom.map((d, i) => ({ d, i })).sort((p, q) => q.d - p.d).slice(0, 8);
        h += card('Result', `<div class="akpis"><div class="akpi"><b>${fx(r.rmsd, 3)} Å</b><span>RMSD (${r.nFit} fitted atoms)</span></div><div class="akpi"><b>${fx(r.rmsdAll, 3)} Å</b><span>RMSD, all atoms</span></div><div class="akpi"><b>${fx(r.perAtom[r.maxIdx], 3)} Å</b><span>largest shift: ${esc(a.atoms[r.maxIdx].symbol)}${r.maxIdx + 1}</span></div></div>
            <div class="abtns"><button type="button" class="mini blue" data-a="rmsd-show" data-id="${esc(b.id)}">Show Overlay in the 3D Viewer</button><button type="button" class="mini" data-a="rmsd-xyz" data-id="${esc(b.id)}">Download Aligned XYZ</button></div>`
            + `<table class="tbl"><thead><tr><th>Atom</th><th class="n">Shift after fit (Å)</th></tr></thead><tbody>${worst.map(w => `<tr><td>${esc(a.atoms[w.i].symbol)}${w.i + 1}</td><td class="n">${fx(w.d, 3)}</td></tr>`).join('')}</tbody></table>`
            + note('Best-fit superposition (quaternion / Kabsch method). The overlaid structure is drawn as thin magenta sticks.'));
        return h;
    }

    // ---- distortion / interaction

    function logsWithEnergy() { return logs().filter(l => l.elecEnergy !== null && l.elecEnergy !== undefined); }

    function secDist() {
        const list = species().filter(s => s.atoms.length > 1);
        if (!list.length) return card('Distortion / interaction', empty('Load the TS (or any complex) first.'));
        const d = ui.dist;
        const sp = list.find(s => s.id === d.sp) || BL().active() || list[0];
        const n = sp.atoms.length;
        if (!d.fragA) { const fr = A().fragments(sp.atoms); d.fragA = fr.length > 1 ? fr[0].join(',') : ''; }
        const fa = A().parseAtomList(d.fragA, n), fb = sp.atoms.map((_, i) => i + 1).filter(i => !fa.includes(i));
        const lev = d.level || A().routeLevel((sp._sp || sp._freq || {}).route, sp.program);
        const prog = d.program || sp.program;
        const form = idx => NS.hillFormula(idx.map(i => sp.atoms[i - 1]));
        let h = card('1 · Fragments at the TS geometry', `<div class="agrid">
            <label class="af">Structure (TS or complex)${speciesSelect('dist-sp', sp.id, s => s.atoms.length > 1)}</label>
            <label class="af">Fragment A atoms (e.g. 1-12, 20)<input class="fld" data-a="dist" data-k="fragA" value="${esc(d.fragA)}" placeholder="1-12"></label>
            <div class="af"><span>&nbsp;</span><button type="button" class="mini" data-a="dist-auto">Split by Bonding</button></div>
            <label class="af">Charge / mult. A<span class="cols"><input type="number" data-a="dist" data-k="qa" value="${esc(d.qa)}"><input type="number" min="1" data-a="dist" data-k="ma" value="${esc(d.ma)}"></span></label>
            <label class="af">Charge / mult. B<span class="cols"><input type="number" data-a="dist" data-k="qb" value="${esc(d.qb)}"><input type="number" min="1" data-a="dist" data-k="mb" value="${esc(d.mb)}"></span></label>
            <label class="af">Program<select data-a="dist" data-k="program">${opt('Gaussian', 'Gaussian', prog)}${opt('ORCA', 'ORCA', prog)}</select></label>
            <label class="af wide">Method line (no job keywords)<input class="fld" data-a="dist" data-k="level" value="${esc(lev)}"></label></div>
            <p class="ap">A: ${fa.length} atoms (${esc(form(fa) || '—')}) · B: ${fb.length} atoms (${esc(form(fb) || '—')}) · total charge ${sp.charge === null ? '?' : sp.charge}${(Number(d.qa) + Number(d.qb)) !== sp.charge && sp.charge !== null ? ' <span class="wtx">(A + B charges do not add up)</span>' : ''}</p>
            <div class="abtns"><button type="button" class="mini blue" data-a="dist-inputs"${fa.length && fb.length ? '' : ' disabled'}>Download Fragment Single-Point Inputs (.zip)</button></div>`
            + note('Run these single points at the same level as the TS energy. Logs named <code>*_fragA_dist</code> / <code>*_fragB_dist</code> are kept out of the profile automatically when loaded.'));
        const pool = logsWithEnergy();
        const pick = (k, guess) => {
            let id = d.picks[k];
            if (!pool.find(l => l.id === id)) { const g = guess(); id = g ? g.id : ''; }
            return id;
        };
        const tsLog = sp._sp || sp._freq;
        const stem = fileSafe(sp.title).toLowerCase();
        const ids = {
            ts: pick('ts', () => tsLog),
            aTS: pick('aTS', () => pool.find(l => /fraga_dist/i.test(l.fileName) && l.fileName.toLowerCase().includes(stem)) || pool.find(l => /fraga_dist/i.test(l.fileName))),
            bTS: pick('bTS', () => pool.find(l => /fragb_dist/i.test(l.fileName) && l.fileName.toLowerCase().includes(stem)) || pool.find(l => /fragb_dist/i.test(l.fileName))),
            aOpt: pick('aOpt', () => null), bOpt: pick('bOpt', () => null)
        };
        const sel = (k, label) => `<label class="af">${label}<select data-a="dist-pick" data-k="${k}"><option value="">choose a log…</option>${pool.map(l => opt(l.id, `${l.fileName} (${f6(l.elecEnergy)})`, ids[k])).join('')}</select></label>`;
        h += card('2 · Energies (electronic, same level)', `<div class="agrid">${sel('ts', 'Complex / TS')}${sel('aTS', 'Fragment A at TS geometry')}${sel('bTS', 'Fragment B at TS geometry')}${sel('aOpt', 'Fragment A relaxed')}${sel('bOpt', 'Fragment B relaxed')}</div>`);
        const E = k => { const l = pool.find(x => x.id === ids[k]); return l ? l.elecEnergy : null; };
        const [eTS, eA, eB, eAo, eBo] = ['ts', 'aTS', 'bTS', 'aOpt', 'bOpt'].map(E);
        const u = unit(), dg = dig();
        const val = v => sg(conv(v), dg);
        const dA = eA !== null && eAo !== null ? eA - eAo : null, dB = eB !== null && eBo !== null ? eB - eBo : null;
        const inter = eTS !== null && eA !== null && eB !== null ? eTS - eA - eB : null;
        const total = eTS !== null && eAo !== null && eBo !== null ? eTS - eAo - eBo : null;
        const dist = dA !== null && dB !== null ? dA + dB : null;
        h += card('3 · Activation strain analysis', `<table class="tbl"><thead><tr><th>Term</th><th class="n">${esc(u.label)}</th></tr></thead><tbody>
            <tr><td>ΔE<sub>dist</sub>(A) = E(A@TS) − E(A relaxed)</td><td class="n">${val(dA)}</td></tr>
            <tr><td>ΔE<sub>dist</sub>(B) = E(B@TS) − E(B relaxed)</td><td class="n">${val(dB)}</td></tr>
            <tr><td><b>ΔE<sub>dist</sub></b> total</td><td class="n b">${val(dist)}</td></tr>
            <tr><td><b>ΔE<sub>int</sub></b> = E(TS) − E(A@TS) − E(B@TS)</td><td class="n b">${val(inter)}</td></tr>
            <tr><td><b>ΔE<sup>‡</sup></b> = E(TS) − E(A relaxed) − E(B relaxed)</td><td class="n b">${val(total)}</td></tr>
            </tbody></table>` + (dist !== null && inter !== null && total !== null ? note(`Check: ΔE<sub>dist</sub> + ΔE<sub>int</sub> = ${val(dist + inter)} ${esc(u.label)} (should equal ΔE‡). Reference: F. M. Bickelhaupt, K. N. Houk, <i>Angew. Chem. Int. Ed.</i> 2017, 56, 10070.`) : note('Choose the five logs above to compute the terms.')));
        return h;
    }

    // ---- follow-up inputs

    function batchFiles() {
        const b = ui.batch;
        const sp = species().find(s => s.id === b.sp) || BL().active();
        if (!sp) return { sp: null, files: [] };
        const prog = b.program || sp.program;
        const level = b.level || A().routeLevel((sp._freq || sp._sp || {}).route, prog);
        const spLevel = b.spLevel || A().routeLevel((sp._sp || sp._freq || {}).route, prog);
        const base = fileSafe(sp.title);
        const common = { program: prog, atoms: sp.atoms, charge: sp.charge || 0, mult: sp.multiplicity || 1, nproc: b.nproc, mem: b.mem, ircPoints: b.points, ircStep: b.step, title: sp.title };
        const files = [];
        const add = (job, suffix, lev) => { const r = A().writeInput(Object.assign({}, common, { job, level: lev, name: `${base}_${suffix}` })); files.push(r); };
        if (b.jobs['irc-f']) add('irc-f', 'irc_fwd', level);
        if (b.jobs['irc-r']) add('irc-r', 'irc_rev', level);
        if (b.jobs.freq) add('freq', 'freq', level);
        if (b.jobs.optfreq) add(sp.imaginaryFreqCount ? 'tsfreq' : 'optfreq', sp.imaginaryFreqCount ? 'tsopt' : 'optfreq', level);
        if (b.jobs.sp) add('sp', 'sp', spLevel);
        return { sp, files, level, spLevel, prog };
    }

    function secBatch() {
        const b = ui.batch;
        const { sp, files, level, spLevel, prog } = batchFiles();
        if (!sp) return card('Follow-up inputs', empty('Select a structure.'));
        const chk = (k, label) => `<label class="ac"><input type="checkbox" data-a="batch-job" data-k="${k}"${b.jobs[k] ? ' checked' : ''}> ${label}</label>`;
        let h = card('Jobs', `<div class="agrid">
            <label class="af">Structure${speciesSelect('batch-sp', sp.id)}</label>
            <label class="af">Program<select data-a="batch" data-k="program">${opt('Gaussian', 'Gaussian (.gjf)', prog)}${opt('ORCA', 'ORCA (.inp)', prog)}</select></label>
            <label class="af wide">Method line for IRC / freq / opt<input class="fld" data-a="batch" data-k="level" value="${esc(level)}"></label>
            <label class="af wide">Method line for the single point<input class="fld" data-a="batch" data-k="spLevel" value="${esc(spLevel)}"></label>
            <label class="af">Cores<input type="number" min="1" data-a="batch" data-k="nproc" value="${esc(b.nproc)}"></label>
            <label class="af">Memory (GB)<input type="number" min="1" data-a="batch" data-k="mem" value="${esc(b.mem)}"></label>
            <label class="af">IRC points per direction<input type="number" min="5" data-a="batch" data-k="points" value="${esc(b.points)}"></label>
            ${prog === 'Gaussian' ? `<label class="af">IRC step size (0.01 amu½ bohr)<input type="number" min="1" data-a="batch" data-k="step" value="${esc(b.step)}"></label>` : ''}
            </div><div class="agrid">${chk('irc-f', 'IRC forward')}${chk('irc-r', 'IRC reverse')}${chk('freq', 'Frequencies')}${chk('optfreq', sp.imaginaryFreqCount ? 'TS re-optimisation + freq' : 'Opt + freq')}${chk('sp', 'Single point')}</div>`
            + note(`Charge ${sp.charge === null ? '0 (not found)' : sp.charge}, multiplicity ${sp.multiplicity || 1}, geometry of ${esc(sp.title)}. The method lines come from the routes in the logs with job keywords removed; check them, and add ORCA blocks such as %cpcm by hand.`)
            + `<div class="abtns"><button type="button" class="mini blue" data-a="batch-zip"${files.length ? '' : ' disabled'}>Download ${files.length} Input File${files.length === 1 ? '' : 's'} (.zip)</button></div>`);
        h += card('Preview', files.length ? files.map(f => `<h4>${esc(f.name)}</h4><pre class="apre">${esc(f.text)}</pre>`).join('') : empty('Tick at least one job.'));
        return h;
    }

    // ---- export

    const WIDTHS = {
        acs1: ['ACS single column (8.25 cm)', 82.5], acs2: ['ACS double column (17.78 cm)', 177.8],
        rsc1: ['RSC single column (8.3 cm)', 83], rsc2: ['RSC double column (17.1 cm)', 171],
        wiley1: ['Wiley single column (8.5 cm)', 85], wiley2: ['Wiley double column (17.5 cm)', 175],
        els1: ['Elsevier single column (9.0 cm)', 90], els2: ['Elsevier double column (19.0 cm)', 190],
        slide: ['Slide (25 cm)', 250]
    };

    function energyRows() {
        const prof = BL().currentProfile(), u = unit(), dg = dig(), type = BL().typeInfo();
        const header = ['Structure', 'Nimag', 'E (Eh)', `${type.symbol.replace(/^Δ/, '')} corr. (Eh)`, `${type.symbol.replace(/^Δ/, '')} (Eh)`, `${type.symbol} (${u.label})`];
        const corrKey = { G: 'thermalGibbsCorr', H: 'thermalEnthalpyCorr', E0: 'zpeCorr' }[BL().state.settings.energyType];
        const rows = species().map(sp => {
            const st = sp.role === 'balance' ? null : NS.stageOf(prof, sp);
            const ok = st && st.status === 'ok' && st.rel !== null;
            return [sp.title, String(sp.imaginaryFreqCount || 0), f6(sp.elecEnergy), corrKey ? f6(sp[corrKey]) : '—', f6(sp[type.key]), sp.role === 'balance' ? 'balancing' : ok ? (st.rel * u.factor).toFixed(dg) : 'N/A'];
        });
        return { header, rows, caption: `Computed energies${species().some(s => s.thermoLabel) ? ' (' + species().find(s => s.thermoLabel).thermoLabel + ')' : ''}` };
    }

    function secExport() {
        const e = ui.exp;
        const has = species().length > 0;
        if (!has) return card('Export', empty('Load logs first.'));
        let h = card('Energy table', `<div class="abtns"><button type="button" class="mini blue" data-a="exp-latex-copy">Copy LaTeX (booktabs)</button><button type="button" class="mini" data-a="exp-latex">Download .tex</button>
            <button type="button" class="mini blue" data-a="exp-word-copy">Copy for Word</button><button type="button" class="mini" data-a="exp-word">Download Word-ready .html</button><button type="button" class="mini" data-do="export-csv">CSV</button></div>`
            + note('“Copy for Word” puts a formatted table on the clipboard: paste it straight into Word or Google Docs. The .html file opens in Word too.'));
        h += card('Structures', `<div class="abtns"><button type="button" class="mini" data-a="exp-mol">Active as .mol</button><button type="button" class="mini" data-a="exp-cif">Active as .cif</button><button type="button" class="mini blue" data-a="exp-sdf-all">All as One .sdf</button><button type="button" class="mini" data-a="exp-xyz-all">All as .xyz (.zip)</button><button type="button" class="mini" data-a="exp-cif-all">All as .cif (.zip)</button></div>`
            + note('Bonds in .mol / .sdf come from interatomic distances (all single bonds). The SDF records carry the energies as data fields. CIF files place each molecule in a P1 box with 10 Å of space around it.'));
        h += card('Energy profile for a journal', `<div class="agrid"><label class="af">Width<select data-a="exp" data-k="width">${Object.keys(WIDTHS).map(k => opt(k, WIDTHS[k][0], e.width)).join('')}</select></label>
            <label class="af">Text size (pt)<select data-a="exp" data-k="font">${[6, 7, 8, 9, 10, 12].map(v => opt(v, v + ' pt', e.font)).join('')}</select></label>
            <label class="af">Format<select data-a="exp" data-k="fmt">${opt('svg', 'SVG (vector)', e.fmt)}${opt('png600', 'PNG, 600 dpi', e.fmt)}${opt('png300', 'PNG, 300 dpi', e.fmt)}</select></label>
            <div class="af"><span>&nbsp;</span><button type="button" class="mini blue" data-a="exp-fig">Save Figure</button></div></div>`
            + `<p class="ap" id="figInfo">${esc(figureInfo())}</p>` + note('The figure uses the light palette and the colours, lines and pathway set in the Profile menu. Physical size is written into the SVG, so it imports at the right width.'));
        return h;
    }

    function buildFigure() {
        const e = ui.exp, mm = WIDTHS[e.width][1], pt = Number(e.font) || 8;
        const k = pt / 12.5;                                   // pt per SVG unit for the base 12.5-unit text
        const wantW = (mm / 25.4 * 72) / k;                    // SVG units
        const built = BL().profileSVG(BL().currentProfile(), 'light', Math.round(wantW * 0.75), Math.round(wantW));
        if (!built.svg) return null;
        const m = built.svg.match(/viewBox="0 0 (\d+) (\d+)"/);
        const W = +m[1], H = +m[2];
        const realPt = 12.5 * (mm / 25.4 * 72) / W;
        const hmm = mm * H / W;
        const svg = built.svg.replace(/width="\d+" height="\d+"/, `width="${mm}mm" height="${hmm.toFixed(2)}mm"`);
        return { svg, W, H, mm, hmm, realPt };
    }
    function figureInfo() { const f = buildFigure(); return f ? `${f.mm} × ${f.hmm.toFixed(1)} mm, text ≈ ${f.realPt.toFixed(1)} pt${f.realPt < (Number(ui.exp.font) || 8) - 0.4 ? ' (the profile has many stages, so the text is smaller than asked: choose a wider figure)' : ''}.` : 'No profile to export yet.'; }

    // ------------------------------------------------------------------ render & events

    const RENDER = { thermo: secThermo, conf: secConf, span: secSpan, health: secHealth, opt: secOpt, path: secPath, orb: secOrb, charges: secCharges, nmr: secNMR, uv: secUV, ir: secIR, rmsd: secRMSD, dist: secDist, batch: secBatch, export: secExport };

    function nav() {
        let grp = '';
        const hc = BL().state.health || [];
        const errs = hc.filter(x => x.level === 'error').length, warns = hc.filter(x => x.level === 'warn').length;
        return SECTIONS.map(([k, label, g]) => {
            let pre = '';
            if (g !== grp) { pre = `<div class="anav-g">${esc(g)}</div>`; grp = g; }
            const badge = k === 'health' && (errs || warns) ? `<em class="${errs ? 'e' : 'w'}">${errs + warns}</em>` : '';
            return pre + `<button type="button" class="anav-b${ui.sec === k ? ' on' : ''}" data-a="sec" data-k="${k}">${esc(label)}${badge}</button>`;
        }).join('');
    }

    function render() {
        const box = $('#anaBody'), nv = $('#anaNav');
        if (!box || !BL()) return;
        nv.innerHTML = nav();
        const sp = BL().active();
        $('#anaFor').textContent = sp ? `Active structure: ${sp.title}` : '';
        const keep = box.scrollTop;
        let html;
        try { html = RENDER[ui.sec](); } catch (err) { console.error(err); html = card('Error', empty('Could not build this view: ' + esc(err.message))); }
        if (pathViewer && ui.sec !== 'path') { try { pathViewer.destroy(); } catch (e) { /* ignore */ } pathViewer = null; }
        box.innerHTML = html;
        box.scrollTop = keep;
        if (ui.sec === 'path') mountPathViewer();
    }

    const setting = (k, v) => { BL().state.settings[k] = v; BL().refresh(); };

    function csv(rows) { return rows.map(r => r.map(c => NS.csvCell(c)).join(',')).join('\n'); }

    function onAction(el, ev) {
        const a = el.dataset.a, k = el.dataset.k;
        const bl = BL();
        switch (a) {
            case 'sec': ui.sec = k; render(); $('#anaBody').scrollTop = 0; return;
            case 'log': ui.log[k] = el.value; ui.pathIdx = 0; render(); return;
            case 'conf-auto': {
                const by = new Map();
                species().filter(s => s.role !== 'balance').forEach(s => { const st = NS.conformerStem(s.title); if (!st) return; const key = st.toLowerCase() + '|' + JSON.stringify(s.comp); if (!by.has(key)) by.set(key, { st, m: [] }); by.get(key).m.push(s); });
                let n = 0;
                by.forEach(g => { if (g.m.length > 1) { g.m.forEach(s => { s.confGroup = g.st; }); n++; } });
                bl.refresh(); bl.toast(n ? `Made ${n} conformer group${n === 1 ? '' : 's'}.` : 'No names of the form Name_conf1 / Name_c2 / Name_rot3 with matching atoms were found.', n ? 'success' : 'info');
                return;
            }
            case 'conf-clear': species().forEach(s => { s.confGroup = ''; }); bl.refresh(); return;
            case 'conf-set': { const s = species().find(x => x.id === el.dataset.id); if (s) { s.confGroup = el.value.trim(); bl.refresh(); } return; }
            case 'span-from': ui.span.from = el.value; render(); return;
            case 'span-to': ui.span.to = el.value; render(); return;
            case 'path-i': ui.pathIdx = Number(el.value); render(); return;
            case 'path-csv': case 'path-xyz': case 'path-svg': case 'path-builder': {
                const { l } = pickLog('path', x => x.path && x.path.points && x.path.points.length > 1);
                if (!l) return;
                const pts = l.path.points, name = fileSafe(l.title);
                if (a === 'path-csv') bl.downloadText(csv([[l.path.xLabel, 'E (Eh)']].concat(pts.map(p => [p.x, p.energy === null ? '' : p.energy.toFixed(8)]))), name + '_path.csv', 'text/csv');
                else if (a === 'path-xyz') bl.downloadText(pts.filter(p => p.atoms).map(p => NS.toXYZ({ title: `${l.title} x=${p.x} E=${p.energy}`, atoms: p.atoms })).join(''), name + '_path.xyz', 'chemical/x-xyz');
                else if (a === 'path-svg') { const s = $('#anaBody .achart svg'); if (s) bl.downloadText(chartExport(s), name + '_path.svg', 'image/svg+xml'); }
                else if (a === 'path-builder') {
                    const p = pts[ui.pathIdx];
                    if (p && p.atoms && NS.builder && NS.builder._import3D) {
                        NS.builder.setMode('builder');
                        NS.builder._import3D(p.atoms.map(q => ({ el: q.symbol, x: q.x, y: q.y, z: q.z })), null, `${l.title}_point${ui.pathIdx + 1}`, l.charge || 0);
                    }
                    else if (p && p.atoms) bl.downloadText(NS.toXYZ({ title: `${l.title} point ${ui.pathIdx + 1}`, atoms: p.atoms }), `${name}_point${ui.pathIdx + 1}.xyz`, 'chemical/x-xyz');
                }
                return;
            }
            case 'orb-csv': {
                const rows = [['Structure', 'Log', 'HOMO (eV)', 'LUMO (eV)', 'Gap (eV)', 'mu (eV)', 'eta (eV)', 'S (1/eV)', 'omega (eV)']];
                species().forEach(sp => { const l = bestOrbitalLog(sp); if (!l) return; const r = A().reactivityIndices(l.orbitals.homo, l.orbitals.lumo) || {}; rows.push([sp.title, l.fileName].concat(['homo', 'lumo', 'gap', 'mu', 'eta', 'softness', 'omega'].map(q => (r[q] === null || r[q] === undefined ? '' : r[q].toFixed(4))))); });
                bl.downloadText(csv(rows), 'LogiDFT_reactivity.csv', 'text/csv'); return;
            }
            case 'charge-scheme': bl.state.settings.chargeScheme = el.value; bl.state.files.forEach(bl.collectProperties); bl.save(); render(); if (bl.state.viewer) { bl.state.viewer.file.viewCharges = bl.active().viewCharges; if (bl.state.view.labels === 'charge') bl.setView('labels', 'charge'); } return;
            case 'charge-show': {
                const sp = bl.active(); if (!sp) return;
                const keys = Object.keys(sp.chargeSets || {});
                if (!bl.state.settings.chargeScheme || !sp.chargeSets[bl.state.settings.chargeScheme]) bl.state.settings.chargeScheme = keys.find(q => sp.chargeSets[q] === sp.viewCharges) || keys[0];
                bl.state.files.forEach(bl.collectProperties);
                bl.setWs('structures'); bl.setView('labels', 'charge'); $('#labelsSel').value = 'charge';
                if (bl.state.viewer) { bl.state.viewer.file.viewCharges = bl.active().viewCharges; bl.setView('labels', 'charge'); }
                return;
            }
            case 'charge-csv': {
                const sp = bl.active(); if (!sp) return;
                const keys = Object.keys(sp.chargeSets || {});
                bl.downloadText(csv([['#', 'Atom'].concat(keys)].concat(sp.atoms.map((at, i) => [i + 1, at.symbol].concat(keys.map(q => sp.chargeSets[q][i].toFixed(6)))))), fileSafe(sp.title) + '_charges.csv', 'text/csv'); return;
            }
            case 'nmr-mode': ui.nmr.refs[el.dataset.el].mode = el.value; render(); return;
            case 'nmr-sigma': ui.nmr.refs[el.dataset.el].sigma = el.value; render(); return;
            case 'nmr-slope': ui.nmr.refs[el.dataset.el].slope = el.value; render(); return;
            case 'nmr-int': ui.nmr.refs[el.dataset.el].intercept = el.value; render(); return;
            case 'nmr-groups': ui.nmr.groups = el.value; render(); return;
            case 'nmr-exp': ui.nmr.exp = el.value; render(); return;
            case 'nmr-reflog': {
                const l = logs().find(x => x.id === el.value); if (!l) return;
                const by = {};
                l.nmr.forEach(r => { (by[r.symbol] = by[r.symbol] || []).push(r.iso); });
                Object.keys(by).forEach(s => { ui.nmr.refs[s] = { mode: 'ref', sigma: (by[s].reduce((t, v) => t + v, 0) / by[s].length).toFixed(3), slope: '', intercept: '' }; });
                bl.toast(`Reference shieldings taken from ${l.fileName}: ${Object.keys(by).map(s => `${s} ${ui.nmr.refs[s].sigma}`).join(', ')} ppm.`, 'success');
                render(); return;
            }
            case 'nmr-csv': {
                const { l } = pickLog('nmr', x => x.nmr && x.nmr.length); if (!l) return;
                const R = {}; Object.keys(ui.nmr.refs).forEach(el2 => { const r = ui.nmr.refs[el2]; R[el2] = r.mode === 'scale' ? { mode: 'scale', slope: parseFloat(r.slope), intercept: parseFloat(r.intercept) } : { mode: 'ref', sigma: r.sigma === '' ? null : parseFloat(r.sigma) }; });
                const groups = String(ui.nmr.groups || '').split(/\n+/).map(t => A().parseAtomList(t)).filter(g => g.length > 1);
                const rows = A().nmrShifts(l.nmr, R, groups);
                bl.downloadText(csv([['Atoms', 'Nucleus', 'sigma (ppm)', 'delta (ppm)']].concat(rows.map(r => [r.atoms.join(' '), r.symbol, r.sigma.toFixed(3), r.delta === null ? '' : r.delta.toFixed(3)]))), fileSafe(l.title) + '_nmr.csv', 'text/csv'); return;
            }
            case 'uv': ui.uv[k] = el.value; render(); return;
            case 'ir': ui.ir[k] = el.value; render(); return;
            case 'uv-csv': case 'ir-csv': {
                const isUV = a === 'uv-csv';
                const { l } = isUV ? pickLog('uv', x => x.excitations && x.excitations.length) : pickLog('ir', x => x.freqs && x.freqs.length && x.irIntensities && x.irIntensities.length);
                if (!l) return;
                const o = isUV ? ui.uv : ui.ir;
                const s = isUV ? A().uvSpectrum(l.excitations, { sigma: Number(o.sigma) || 0.4, min: Number(o.min) || 180, max: Number(o.max) || 700 }) : A().irSpectrum(l.freqs, l.irIntensities, { scale: Number(o.scale) || 1, fwhm: Number(o.fwhm) || 12, min: Number(o.min) || 400, max: Number(o.max) || 4000 });
                bl.downloadText(csv([[isUV ? 'wavelength (nm)' : 'wavenumber (cm-1)', isUV ? 'epsilon (L/mol/cm)' : 'absorbance (rel)']].concat(s.x.map((x, i) => [x, s.y[i].toPrecision(6)]))), fileSafe(l.title) + (isUV ? '_uv.csv' : '_ir.csv'), 'text/csv'); return;
            }
            case 'uv-svg': case 'ir-svg': { const s = $('#anaBody .achart svg'); if (s) bl.downloadText(chartExport(s), `LogiDFT_${a === 'uv-svg' ? 'uv' : 'ir'}.svg`, 'image/svg+xml'); return; }
            case 'rmsd-other': ui.rmsd.other = el.value; render(); return;
            case 'rmsd-heavy': ui.rmsd.heavy = el.checked; render(); return;
            case 'rmsd-show': case 'rmsd-xyz': {
                const a0 = bl.active(), b = species().find(s => s.id === el.dataset.id); if (!a0 || !b) return;
                const use = ui.rmsd.heavy ? a0.atoms.map((x, i) => (x.symbol !== 'H' ? i : -1)).filter(i => i >= 0) : null;
                const r = A().superpose(a0.atoms, b.atoms, use);
                if (a === 'rmsd-xyz') { bl.downloadText(NS.toXYZ({ title: `${b.title} aligned on ${a0.title} (RMSD ${r.rmsd.toFixed(3)} A)`, atoms: r.aligned }), fileSafe(b.title) + '_aligned.xyz', 'chemical/x-xyz'); return; }
                bl.state.overlay = { forId: a0.id, atoms: r.aligned };
                bl.setWs('structures');
                if (bl.state.viewer) bl.state.viewer.setOverlay(r.aligned);
                bl.toast(`${b.title} superposed on ${a0.title}: RMSD ${r.rmsd.toFixed(3)} Å (magenta). Select another structure to clear it.`, 'success');
                return;
            }
            case 'dist-sp': ui.dist.sp = el.value; ui.dist.fragA = ''; render(); return;
            case 'dist': ui.dist[k] = el.value; render(); return;
            case 'dist-auto': {
                const sp = species().find(s => s.id === ui.dist.sp) || bl.active(); if (!sp) return;
                const fr = A().fragments(sp.atoms);
                if (fr.length > 1) { ui.dist.fragA = fr[0].join(','); render(); bl.toast(`Found ${fr.length} bonded fragments; fragment A is the largest. Edit the list if needed.`, 'success'); }
                else bl.toast('All atoms are bonded into one piece at this geometry (typical for a TS): type the atoms of fragment A by hand.', 'info');
                return;
            }
            case 'dist-pick': ui.dist.picks[k] = el.value; render(); return;
            case 'dist-inputs': {
                const d = ui.dist, sp = species().find(s => s.id === d.sp) || bl.active(); if (!sp) return;
                const fa = A().parseAtomList(d.fragA, sp.atoms.length), fb = sp.atoms.map((_, i) => i + 1).filter(i => !fa.includes(i));
                const prog = d.program || sp.program, lev = d.level || A().routeLevel((sp._sp || sp._freq || {}).route, prog);
                const base = fileSafe(sp.title);
                const files = [
                    A().writeInput({ program: prog, job: 'sp', level: lev, name: `${base}_fragA_dist`, title: `${sp.title} fragment A at TS geometry`, atoms: fa.map(i => sp.atoms[i - 1]), charge: Number(d.qa) || 0, mult: Number(d.ma) || 1 }),
                    A().writeInput({ program: prog, job: 'sp', level: lev, name: `${base}_fragB_dist`, title: `${sp.title} fragment B at TS geometry`, atoms: fb.map(i => sp.atoms[i - 1]), charge: Number(d.qb) || 0, mult: Number(d.mb) || 1 })
                ];
                bl.download(new Blob([A().makeZip(files)], { type: 'application/zip' }), `${base}_distortion_inputs.zip`);
                return;
            }
            case 'batch-sp': ui.batch.sp = el.value; ui.batch.level = ''; ui.batch.spLevel = ''; ui.batch.program = ''; render(); return;
            case 'batch': ui.batch[k] = ['nproc', 'mem', 'points', 'step'].includes(k) ? Math.max(1, parseInt(el.value, 10) || 1) : el.value; if (k === 'program') { ui.batch.level = ''; ui.batch.spLevel = ''; } render(); return;
            case 'batch-job': ui.batch.jobs[k] = el.checked; render(); return;
            case 'batch-zip': { const { sp, files } = batchFiles(); if (!files.length) return; bl.download(new Blob([A().makeZip(files)], { type: 'application/zip' }), `${fileSafe(sp.title)}_inputs.zip`); return; }
            case 'exp': { ui.exp[k] = el.value; const fi = $('#figInfo'); if (fi) fi.textContent = figureInfo(); return; }
            case 'exp-latex': case 'exp-latex-copy': { const t = energyRows(); const tex = A().latexTable(t.header, t.rows, t.caption, 'tab:energies'); if (a === 'exp-latex') bl.downloadText(tex, 'LogiDFT_energies.tex', 'application/x-tex'); else bl.copyText(tex, 'Copied the LaTeX table (needs \\usepackage{booktabs}).'); return; }
            case 'exp-word': { const t = energyRows(); bl.downloadText(`<!doctype html><html><head><meta charset="utf-8"><title>Energies</title></head><body>${A().htmlTable(t.header, t.rows, t.caption)}</body></html>`, 'LogiDFT_energies.html', 'text/html'); return; }
            case 'exp-word-copy': {
                const t = energyRows(), html = A().htmlTable(t.header, t.rows, t.caption);
                const plain = [t.header].concat(t.rows).map(r => r.join('\t')).join('\n');
                if (root.ClipboardItem && root.navigator.clipboard && root.isSecureContext) {
                    root.navigator.clipboard.write([new root.ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([plain], { type: 'text/plain' }) })])
                        .then(() => bl.toast('Copied a formatted table. Paste it into Word.', 'success'), () => bl.copyText(plain, 'Copied the table as text (this browser blocked rich copy).'));
                } else bl.copyText(plain, 'Copied the table as text (this browser cannot copy formatted tables).');
                return;
            }
            case 'exp-mol': case 'exp-cif': {
                const sp = bl.active(); if (!sp) { bl.toast('Select a structure.', 'error'); return; }
                if (a === 'exp-mol') bl.downloadText(A().molBlock(sp), fileSafe(sp.title) + '.mol', 'chemical/x-mdl-molfile');
                else bl.downloadText(A().cifFile(sp), fileSafe(sp.title) + '.cif', 'chemical/x-cif');
                return;
            }
            case 'exp-sdf-all': {
                const prof = bl.currentProfile(), u = unit();
                const list = species().filter(s => s.atoms.length).map(sp => {
                    const st = sp.role === 'balance' ? null : NS.stageOf(prof, sp);
                    const props = { NAME: sp.title, CHARGE: sp.charge, MULTIPLICITY: sp.multiplicity, N_IMAG: sp.imaginaryFreqCount || 0, E_HARTREE: f6(sp.elecEnergy), G_HARTREE: f6(sp.sumElecThermalG), H_HARTREE: f6(sp.sumElecThermalH) };
                    if (st && st.status === 'ok' && st.rel !== null) props[`REL_${bl.state.settings.energyType}_${u.label.replace(/\W+/g, '_')}`] = (st.rel * u.factor).toFixed(dig());
                    return Object.assign({}, sp, { props });
                });
                bl.downloadText(A().sdfFile(list), 'LogiDFT_structures.sdf', 'chemical/x-mdl-sdfile'); return;
            }
            case 'exp-xyz-all': case 'exp-cif-all': {
                const list = species().filter(s => s.atoms.length);
                const files = list.map(sp => (a === 'exp-xyz-all' ? { name: fileSafe(sp.title) + '.xyz', text: NS.toXYZ(sp) } : { name: fileSafe(sp.title) + '.cif', text: A().cifFile(sp) }));
                bl.download(new Blob([A().makeZip(uniqueNames(files))], { type: 'application/zip' }), a === 'exp-xyz-all' ? 'LogiDFT_xyz.zip' : 'LogiDFT_cif.zip'); return;
            }
            case 'exp-fig': {
                const f = buildFigure(); if (!f) { bl.toast('Nothing to export yet.', 'error'); return; }
                const name = `LogiDFT_profile_${ui.exp.width}`;
                if (ui.exp.fmt === 'svg') { bl.downloadText(f.svg, name + '.svg', 'image/svg+xml'); return; }
                const dpi = ui.exp.fmt === 'png600' ? 600 : 300;
                const scale = (f.mm / 25.4 * dpi) / f.W;
                NS.svgToPngBlob(f.svg.replace(/width="[^"]+" height="[^"]+"/, `width="${f.W}" height="${f.H}"`), scale).then(b => { if (b) bl.download(b, `${name}_${dpi}dpi.png`); else bl.toast('Could not render the PNG.', 'error'); });
                return;
            }
            default:
        }
        if (el.dataset.set) {
            const kk = el.dataset.set;
            const v = el.type === 'checkbox' ? el.checked : el.value;
            if (kk === 'thT') setting(kk, v === '' ? '' : Math.max(1, Math.min(2000, Number(v) || 298.15)));
            else if (kk === 'thCut') setting(kk, Math.max(10, Math.min(500, Number(v) || 100)));
            else if (kk === 'thScale') setting(kk, Math.max(0.8, Math.min(1.2, Number(v) || 1)));
            else if (kk === 'thConc') setting(kk, Math.max(1e-4, Number(v) || 1));
            else setting(kk, v);
        }
        void ev;
    }

    /** Standalone copy of an on-screen chart with its colours inlined (for download). */
    function chartExport(svg) {
        const c = svg.cloneNode(true);
        c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const vb = c.getAttribute('viewBox').split(' ');
        c.setAttribute('width', vb[2]); c.setAttribute('height', vb[3]);
        const css = '.ag{stroke:#e5e7eb}.aax,.atk{stroke:#374151}.at{fill:#374151;font:11px Arial,sans-serif}.al{fill:#111827;font:600 12px Arial,sans-serif}.as{fill:none;stroke:#1d4ed8;stroke-width:2}.ast{stroke:#9ca3af;stroke-width:1.5}.ah{stroke:#b45309;stroke-dasharray:5 4}.ad{fill:#1d4ed8;stroke:#fff;stroke-width:2}.ad.on{fill:#f5921e}.ax{display:none}';
        c.insertAdjacentHTML('afterbegin', `<style>${css}</style><rect width="100%" height="100%" fill="#fff"/>`);
        return new XMLSerializer().serializeToString(c);
    }

    function init() {
        const view = $('#anaView');
        if (!view) return;
        const handler = ev => {
            const el = ev.target.closest('[data-a], [data-set]');
            if (!el || !view.contains(el)) return;
            const tag = el.tagName;
            const isField = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
            if (ev.type === 'click' && isField) return;
            if (ev.type === 'input' && !(el.type === 'range')) return;
            // re-rendering while a slider is dragged would end the drag: only the label follows it, the view updates on release
            if (ev.type === 'input') { const lab = el.closest('label'); if (lab && lab.firstChild && lab.firstChild.nodeType === 3) lab.firstChild.textContent = lab.firstChild.textContent.replace(/\d+(?= \/)/, String(Number(el.value) + 1)); return; }
            onAction(el, ev);
        };
        view.addEventListener('click', handler);
        view.addEventListener('change', handler);
        view.addEventListener('input', handler);
        view.addEventListener('mousemove', chartHover);
        view.addEventListener('mouseout', e => { if (!e.relatedTarget || !e.target.closest('.achart') || !e.target.closest('.achart').contains(e.relatedTarget)) chartLeave(e); });
        view.addEventListener('click', e => {
            const box = e.target.closest('.achart');
            if (!box || box._hover === undefined) return;
            const c = charts[box.dataset.chart];
            if (c && c.click && ui.sec === 'path') { ui.pathIdx = box._hover; render(); }
        });
        // rows that name a structure select it
        view.addEventListener('dblclick', e => { const r = e.target.closest('tr[data-id]'); if (r) { BL().select(r.dataset.id); render(); } });
    }

    NS.AnalysisUI = { render, ui };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(window);
