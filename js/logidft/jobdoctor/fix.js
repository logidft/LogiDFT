/*
 * LogiDFT Job Doctor - corrected input files for failed or doubtful jobs.
 *
 * Starts from the job's own input (Gaussian: Link 0 lines, route, title, charge/multiplicity as echoed in the log;
 * ORCA: the input file ORCA prints at the top of its output) and changes only what the fix needs: the geometry
 * (last structure, or pushed along a normal mode as in pyQRC) and a few keywords.  Gaussian sections after the
 * geometry (gen basis, ECP, modredundant) are not in the log: they are copied from the original input file when it
 * was added, otherwise the result says so.
 *
 * The recipes follow QCORR from AQME (MIT licence, github.com/jvalegre/aqme): restart from the step with the lowest RMS
 * force, scf=xqc then scf=qc (ORCA SlowConv), every extra imaginary mode pushed 0.2 x its displacement with
 * opt=(calcfc,maxstep=5) (ORCA Calc_Hess true, MaxStep 0.05), freq without opt for a missing frequency job, and
 * symmetry=(PG=Cinfv) for linear molecules.  The displacement along a mode is that of pyQRC (MIT licence, Paton lab).
 * TS guesses: a relaxed scan along the reacting bond, QST2/QST3 (Gaussian) or NEB-TS (ORCA) from the reactant and
 * product, and a TS search from the highest point of a finished scan.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const JD = (NS.JD = NS.JD || {});

    // ------------------------------------------------------------------ Gaussian route as a list of keywords
    function splitRoute(route) {
        const out = []; let cur = '', depth = 0;
        for (const ch of route) {
            if (ch === '(') depth++;
            if (ch === ')') depth = Math.max(0, depth - 1);
            if (/\s/.test(ch) && !depth) { if (cur) out.push(cur); cur = ''; } else cur += ch;
        }
        if (cur) out.push(cur);
        return out;
    }
    function parseKw(tok) {
        if (tok.includes('/') && !/^[a-z]+\s*[=(]/i.test(tok.split('/')[0] + '=')) return { name: tok, opts: [], raw: tok };   // method/basis, e.g. UB3LYP/6-31G(d)
        const m = /^([^=(]+)(?:=?\((.*)\)|=(.*))?$/.exec(tok);
        if (!m) return { name: tok, opts: [] };
        const body = m[2] !== undefined ? m[2] : m[3];
        return { name: m[1], opts: body ? body.split(/,(?![^(]*\))/).map(s => s.trim()).filter(Boolean) : [] };
    }
    const kwText = k => k.raw && !k.opts.length ? k.raw : k.opts.length ? `${k.name}=${k.opts.length > 1 || /[=,]/.test(k.opts[0]) ? '(' + k.opts.join(',') + ')' : k.opts[0]}` : k.name;
    /** Route editor: {prefix, list: [{name, opts}], get(name), set(name, opts), drop(name), text()} */
    function Route(route) {
        const toks = splitRoute(route.trim());
        const prefix = toks.length && /^#/.test(toks[0]) ? toks.shift() : '#p';
        // "#p" written together with the first keyword ("#pB3LYP") is rare; "# opt" gives prefix "#"
        const list = toks.map(parseKw);
        const is = (k, n) => k.name.toLowerCase() === n || k.name.toLowerCase().startsWith(n + '(');
        const api = {
            prefix, list,
            get: n => list.find(k => is(k, n)),
            set(n, opts) { const k = api.get(n); if (k) k.opts = opts; else list.push({ name: n, opts }); return api; },
            drop(n) { for (let i = list.length - 1; i >= 0; i--) if (is(list[i], n)) list.splice(i, 1); return api; },
            opt(add, remove) {
                const k = api.get('opt') || (list.push({ name: 'opt', opts: [] }), list[list.length - 1]);
                const low = o => o.toLowerCase().split('=')[0];
                k.opts = k.opts.filter(o => !(remove || []).includes(low(o)));
                (add || []).forEach(a => { const key = low(a); k.opts = k.opts.filter(o => low(o) !== key); k.opts.push(a); });
                return api;
            },
            text: () => [prefix, ...list.map(kwText)].join(' ')
        };
        return api;
    }

    // ------------------------------------------------------------------ geometry helpers
    const f = v => (v >= 0 ? ' ' : '') + v.toFixed(6);
    const xyzLines = atoms => atoms.map(a => `${a.el.padEnd(2)}   ${f(a.x)}   ${f(a.y)}   ${f(a.z)}`);
    /** Atoms pushed along a normal mode so that the atom that moves most moves `amp` angstrom. */
    function displace(atoms, disp, amp) {
        const big = Math.max(...disp.map(d => Math.hypot(d[0], d[1], d[2]))) || 1, s = amp / big;
        return atoms.map((a, i) => ({ el: a.el, x: a.x + s * disp[i][0], y: a.y + s * disp[i][1], z: a.z + s * disp[i][2] }));
    }
    const stem = name => name.replace(/\.[^.]+$/, '');
    // a file name that is safe in a %chk line, an ORCA block and a zip entry: no control characters, folders or reserved characters
    const safeBase = n => String(n || '').replace(/[\u0000-\u001f\u007f\\/:*?"<>|]+/g, '_').replace(/^[.\s]+/, '').trim().slice(0, 120) || 'job';

    // ------------------------------------------------------------------ original input files (optional)
    /** Sections after the geometry in a Gaussian input (gen basis, ECP, modredundant ...). */
    function gaussianTail(text) {
        const blocks = text.replace(/\r/g, '').split(/\n\s*\n/);
        // blocks: link0+route, title, charge/mult + geometry, then the rest
        const iRoute = blocks.findIndex(b => /^\s*#/m.test(b));
        if (iRoute < 0 || blocks.length < iRoute + 4) return '';
        return blocks.slice(iRoute + 3).join('\n\n').trim();
    }
    const needsTail = route => /\b(gen|genecp|gen\/auxiliary|modredundant|modr|readfield|extrabasis|pseudo\s*=\s*read|scrf\s*=\s*\([^)]*read|nbo\w*read|external)\b/i.test(route);

    // ------------------------------------------------------------------ Gaussian
    function gaussianInputText(rec, o) {
        const r = Route(rec.raw.route || ('# ' + (rec.p.route || '')));
        r.drop('geom'); r.drop('guess');                     // the geometry is written out; a fresh guess is safer
        if (o.route) o.route(r);
        const name = o.name;
        const link0 = (rec.raw.link0 || []).map(l => (/^%chk=/i.test(l) ? `%chk=${name}.chk` : /^%oldchk=/i.test(l) ? null : l)).filter(Boolean);
        if (!link0.some(l => /^%chk=/i.test(l))) link0.push(`%chk=${name}.chk`);
        if (o.mem) for (let i = 0; i < link0.length; i++) if (/^%mem=/i.test(link0[i])) link0[i] = o.mem(link0[i]);
        const title = (rec.raw.title || name) + ' - ' + o.note;
        const q = rec.p.charge ?? 0, m = rec.p.multiplicity ?? 1;
        let text = [...link0, r.text(), '', title, '', `${q} ${m}`, ...xyzLines(o.atoms), ''].join('\n');
        (o.more || []).forEach(x => { text += [x.title, '', `${q} ${m}`, ...xyzLines(x.atoms), ''].join('\n') + '\n'; });
        if (o.after) text += o.after.join('\n') + '\n';
        let warn = '';
        if (needsTail(r.text()) && !(o.after && /\bmodr/i.test(r.text()) && !/\bgen|pseudo/i.test(r.text()))) {
            if (o.original) { const t = gaussianTail(o.original); text += t ? t + '\n\n' : '\n'; }
            else warn = 'This job reads sections after the geometry (gen basis, ECP or modredundant), which are not in the log. Add the original input file (.gjf/.com) to copy them, or paste them at the end of this file.';
        } else text += '\n';
        return { name: name + '.gjf', text, warn, route: r.text() };
    }

    // ------------------------------------------------------------------ ORCA
    function orcaInputText(rec, o) {
        const src = (rec.raw.input || []).slice();
        let kw = src.filter(l => /^\s*!/.test(l)).join(' ').replace(/!/g, ' ').split(/\s+/).filter(Boolean);
        const blocks = [];
        // keep every %block except the geometry
        let i = 0;
        const body = src.filter(l => !/^\s*!/.test(l));
        while (i < body.length) {
            const l = body[i];
            if (/^\s*\*\s*(xyz|int|gzmt|xyzfile)/i.test(l)) {            // geometry: replaced below
                if (!/xyzfile/i.test(l)) { i++; while (i < body.length && !/^\s*\*\s*$/.test(body[i])) i++; }
                i++; continue;
            }
            if (/^\s*%\w+/.test(l)) {
                const one = /^\s*%(maxcore|pal\s+nprocs\s+\d+\s+end|\w+\s+\S+\s*$)/i.test(l) && !/^\s*%\w+\s*$/.test(l);
                const b = [l];
                if (!one || /^\s*%(geom|scf|irc|freq|cpcm|tddft|eprnmr|method|basis|output|pal)\s*$/i.test(l)) {
                    i++; while (i < body.length && !/^\s*end\s*$/i.test(body[i])) { b.push(body[i]); i++; }
                    if (i < body.length) b.push(body[i]);
                }
                blocks.push(b); i++; continue;
            }
            i++;
        }
        const api = {
            has: t => kw.some(k => k.toLowerCase() === t.toLowerCase()),
            add: t => { if (!api.has(t)) kw.push(t); return api; },
            raw: lines => { blocks.push(lines); return api; },
            drop: (...ts) => { kw = kw.filter(k => !ts.map(x => x.toLowerCase()).includes(k.toLowerCase())); return api; },
            block(name, lines) {
                const b = blocks.find(x => new RegExp('^\\s*%' + name + '\\b', 'i').test(x[0]));
                if (!b) { blocks.push([`%${name}`, ...lines.map(l => '  ' + l), 'end']); return api; }
                lines.forEach(l => {
                    const key = l.trim().split(/\s+/)[0].toLowerCase();
                    const at = b.findIndex((x, k) => k > 0 && x.trim().split(/\s+/)[0].toLowerCase() === key);
                    if (at > 0) b[at] = '  ' + l; else b.splice(b.length - 1, 0, '  ' + l);
                });
                return api;
            }
        };
        if (o.orca) o.orca(api);
        if (o.maxcore) blocks.forEach((b, k) => { if (/^\s*%maxcore/i.test(b[0])) blocks[k] = [o.maxcore(b[0])]; });
        const q = rec.p.charge ?? 0, m = rec.p.multiplicity ?? 1;
        const text = [`# ${o.note}`, '! ' + kw.join(' '), ...blocks.map(b => b.join('\n')), '', `* xyz ${q} ${m}`, ...xyzLines(o.atoms), '*', ''].join('\n');
        return { name: o.name + '.inp', text, warn: '', route: '! ' + kw.join(' ') };
    }


    // ------------------------------------------------------------------ the other program
    // A copy of the record as if it had come from the other program: the same level of theory (method, basis,
    // dispersion, solvent), job type, cores and memory, written in that program's keywords. Each fix then adds
    // its own job keywords as usual. Returns { rec, notes }.
    const M_G2O = { PBE1PBE: 'PBE0', M062X: 'M06-2X', M06L: 'M06L', M06: 'M06', WB97XD: 'wB97X-D3', WB97X: 'wB97X', CAMB3LYP: 'CAM-B3LYP', B3PW91: 'B3PW91', TPSSTPSS: 'TPSS', TPSSH: 'TPSSh', BP86: 'BP86', B97D3: 'B97-D3', B2PLYPD3: 'B2PLYP', HF: 'HF', MP2: 'MP2' };
    const M_O2G = { PBE0: 'PBE1PBE', 'M06-2X': 'M062X', 'WB97X-D3': 'wB97XD', 'WB97X-D': 'wB97XD', 'CAM-B3LYP': 'CAM-B3LYP', TPSS: 'TPSSTPSS', 'B97-D3': 'B97D3', R2SCAN: 'r2SCAN', 'R2SCAN-3C': 'B3LYP', 'B97-3C': 'B3LYP', 'PBEH-3C': 'B3LYP' };
    function asProgram(rec, prog) {
        const JD = NS.JD, notes = [];
        const L = rec.level && (rec.level.method || rec.level.basis) ? rec.level : (JD._levelOf ? JD._levelOf(rec.p, rec.raw, rec.text || '') : {});
        const kind = rec.kind || 'sp';
        const route0 = String(rec.raw.route || rec.p.route || '');
        const wantFreq = /\b(freq|numfreq|anfreq)\b/i.test(route0) || kind === 'freq';
        const solv = /^(SMD|CPCM|PCM)\((.+)\)$/i.exec(String(L.solvent || '').trim()) || /^(CPCM|SMD)\s*\(?([\w,-]*)\)?/i.exec(String(L.solvent || '').trim());
        let nproc = 0, memMB = 0;
        (rec.raw.link0 || []).forEach(l => {
            let m = /^%nproc\w*=\s*(\d+)/i.exec(l); if (m) nproc = +m[1];
            m = /^%mem=\s*(\d+(?:\.\d+)?)\s*(gb|mb|gw|mw)?/i.exec(l); if (m) memMB = parseFloat(m[1]) * (/g/i.test(m[2] || 'mb') ? 1024 : 1) * (/w/i.test(m[2] || '') ? 8 : 1);
        });
        const inp = (rec.raw.input || []).join('\n');
        let m = /%pal\s+nprocs\s+(\d+)/i.exec(inp) || /\bPAL(\d+)\b/i.exec((rec.raw.keywords || []).join(' ')); if (m && !nproc) nproc = +m[1];
        m = /%maxcore\s+(\d+)/i.exec(inp); const maxcore = m ? +m[1] : 0;
        const c = Object.assign({}, rec, { p: Object.assign({}, rec.p, { program: prog }) });
        if (prog === 'ORCA') {
            const mU = String(L.method || 'B3LYP').toUpperCase();
            const method = M_G2O[mU] || L.method || 'B3LYP';
            let basis = String(L.basis || '').replace(/^DEF2/i, 'def2-').replace(/^def2--/, 'def2-').replace(/^def2-(\w+)/i, (x, b) => 'def2-' + b.toUpperCase()).replace(/\(([^)]*)\)/, (x, b) => '(' + b.toLowerCase() + ')');
            if (!basis || /^GEN/i.test(basis)) { basis = 'def2-SVP'; notes.push('the Gaussian job used a general basis (gen/genecp): def2-SVP is written here, change it to your basis'); }
            const kw = [method, basis];
            const d = String(L.disp || '').toUpperCase();
            if (/GD3BJ/.test(d)) kw.push('D3BJ'); else if (/GD3/.test(d)) kw.push('D3ZERO'); else if (/GD2/.test(d)) kw.push('D2');
            if (/WB97XD/i.test(mU) && !d) notes.push('ωB97X-D is written as wB97X-D3');
            if (kind === 'ts') kw.push('OptTS'); else if (kind === 'min') kw.push('Opt');
            if (wantFreq) kw.push('Freq');
            const lines = ['! ' + kw.join(' ')];
            if (nproc > 1) lines.push(`%pal nprocs ${nproc} end`);
            if (memMB) lines.push(`%maxcore ${Math.max(500, Math.floor(memMB * 0.75 / Math.max(1, nproc)))}`);
            if (solv) {
                const model = solv[1].toUpperCase(), sol = (solv[2] || 'water').replace(/,.*$/, '').toLowerCase();
                lines[0] += ` CPCM(${sol})`;
                if (model === 'SMD') lines.push('%cpcm', '  smd true', `  SMDsolvent "${sol}"`, 'end');
                if (model === 'PCM') notes.push('Gaussian PCM is written as CPCM');
            }
            c.raw = { route: lines[0].slice(2), link0: [], title: rec.raw.title || '', input: lines, keywords: [lines[0].slice(2)] };
        } else {
            const mU = String(L.method || 'B3LYP').toUpperCase();
            const method = M_O2G[mU] || L.method || 'B3LYP';
            if (/-3C$/i.test(mU)) notes.push(`${L.method} has no Gaussian equivalent: B3LYP is written here, change the method`);
            let basis = String(L.basis || '').split(/\s+/)[0] || '';
            basis = basis.replace(/^DEF2-/i, 'def2').replace(/^def2(\w+)/i, (x, b) => 'def2' + b.toUpperCase()).replace(/\(([^)]*)\)/, (x, b) => '(' + b.toLowerCase() + ')');
            if (!basis) { basis = 'def2SVP'; notes.push('no basis set was found: def2SVP is written here'); }
            const r = ['#p', method + '/' + basis];
            if (kind === 'ts') r.push('opt=(ts,calcfc,noeigentest)'); else if (kind === 'min') r.push('opt');
            if (wantFreq) r.push('freq');
            const d = String(L.disp || '').toUpperCase();
            if (/D3BJ/.test(d)) r.push('empiricaldispersion=gd3bj'); else if (/D3/.test(d)) r.push('empiricaldispersion=gd3'); else if (/D4/.test(d)) { r.push('empiricaldispersion=gd3bj'); notes.push('Gaussian has no D4: D3(BJ) is written instead'); }
            if (solv) r.push(`scrf=(${/SMD/i.test(solv[1]) || /smd\s+true/i.test(inp) ? 'smd' : 'cpcm'},solvent=${(solv[2] || 'water').replace(/,.*$/, '').toLowerCase()})`);
            const link0 = [];
            if (nproc > 0) link0.push(`%nprocshared=${nproc}`);
            if (maxcore) link0.push(`%mem=${Math.max(1, Math.round(maxcore * Math.max(1, nproc) / 1024))}GB`);
            c.raw = { route: r.join(' '), link0, title: rec.raw.title || stem(String(rec.fileName || 'job')), input: [], keywords: [] };
        }
        return { rec: c, notes };
    }

    // ------------------------------------------------------------------ the fixes
    const G = 'Gaussian', isG = rec => rec.p.program === G;
    const memUp = l => l.replace(/(\d+(?:\.\d+)?)\s*(gb|mb|gw|mw)/i, (x, n, u) => `${Math.round(parseFloat(n) * 2)}${u}`);
    const coreUp = l => l.replace(/(\d+)/, n => String(Math.round(parseInt(n, 10) * 1.5)));
    /** Typical length of a forming/breaking bond at a TS: about 1.45x the single-bond length (1.25x with hydrogen). */
    function tsLength(a, b) {
        const C = NS.chem, r = el => (C && C.covR ? C.covR(el) : 0.76);
        return Math.round((r(a) + r(b)) * (a === 'H' || b === 'H' ? 1.25 : 1.45) * 100) / 100;
    }
    const dist = (at, i, j) => Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y, at[i].z - at[j].z);
    const sameAtoms = (a, b) => a && b && a.length === b.length && a.every((p, i) => p.el === b[i].el);
    /** Pushes along every extra imaginary mode (all but the TS mode), 0.2 x the printed displacement (AQME QCORR, pyQRC). */
    function pushExtra(rec) {
        const modes = (rec.p.imaginaryModes || []).filter(m => m && m.disp && m.disp.length === rec.last.length);
        const use = rec.isTS ? modes.slice(1) : modes;
        if (!use.length) return null;
        return rec.last.map((a, i) => use.reduce((p, m) => ({ el: p.el, x: p.x + 0.2 * m.disp[i][0], y: p.y + 0.2 * m.disp[i][1], z: p.z + 0.2 * m.disp[i][2] }), { el: a.el, x: a.x, y: a.y, z: a.z }));
    }
    const restartFrom = rec => (rec.best && (rec.err || rec.conv === false) ? rec.best : null);
    const keepFreq = r => r.set('freq', (r.get('freq') || { opts: [] }).opts);
    const ORCA_OPT = ['Opt', 'OptTS', 'TightOpt', 'LooseOpt', 'VeryTightOpt', 'COpt', 'ZOpt'];
    /**
     * fix(rec, code, opts) -> {name, text, warn, note, files?} or {error}.  Codes: imag-min, ts-none, ts-many, steps,
     * scf, formbx, restart, memory, noguess, freq, freq-noconv, linear, qrc-f, qrc-r, irc, and the TS guesses scan
     * (opts.i, opts.j 0-based, opts.target A, opts.n steps), qst2 / qst3 / nebts (opts.react, opts.prod: records),
     * ts-from-scan.  opts.original: text of the original input file.
     */
    function fix(rec, code, opts) {
        opts = opts || {};
        if (opts.program && /^(Gaussian|ORCA)$/.test(opts.program) && rec.p && /^(Gaussian|ORCA)$/.test(rec.p.program) && opts.program !== rec.p.program) {
            const cv = asProgram(rec, opts.program);
            const conv = x => (x && x.p && x.p.program !== opts.program && x.last ? asProgram(x, opts.program).rec : x);
            const out = fix(cv.rec, code, Object.assign({}, opts, { program: null, original: '', react: conv(opts.react), prod: conv(opts.prod) }));
            if (!out.error) {
                out.note = (out.note || '') + `; written for ${opts.program} from a ${rec.p.program} job`;
                const w = `Converted from ${rec.p.program}: check the keywords` + (cv.notes.length ? ' (' + cv.notes.join('; ') + ')' : '') + '.';
                out.warn = out.warn ? out.warn + ' ' + w : w;
            }
            return out;
        }
        const last = rec.last, base = safeBase(opts.base || stem(String(rec.fileName || '')));
        if (!last || !last.length) return { error: 'No geometry in this log to start from.' };
        const ts = rec.isTS;
        let atoms = last, note, name = base + '_fix', route = null, orca = null, mem = null, maxcore = null, more = null, after = null, files = null;
        const from = restartFrom(rec);
        const fromNote = from ? ` (step ${from.step} of ${from.of}, the lowest RMS force)` : ' (last structure)';
        const optTs = ['ts', 'noeigentest', 'noeigen', 'qst2', 'qst3', 'calcall', 'readfc', 'tight'];
        switch (code) {
            case 'imag-min': {
                const v = pushExtra(Object.assign({}, rec, { isTS: false })); if (!v) return { error: 'The normal mode of the imaginary frequency is not in the log (Gaussian prints it with freq; ORCA in the frequency section).' };
                atoms = v; note = 'every imaginary mode pushed 0.2 x its displacement, re-optimised as a minimum with computed force constants and small steps (AQME QCORR)';
                route = r => { r.opt(['calcfc', 'maxstep=5'], optTs); keepFreq(r); };
                orca = k => { k.drop(...ORCA_OPT).add('Opt'); if (!k.has('Freq') && !k.has('NumFreq')) k.add('Freq'); k.block('geom', ['Calc_Hess true', 'MaxStep 0.05']); };
                break;
            }
            case 'ts-none':
                note = 'TS search again from the last structure with computed force constants. If it finds no imaginary mode again, the guess is wrong: build a TS guess below';
                route = r => { r.opt(['ts', 'calcfc', 'noeigentest'], ['qst2', 'qst3', 'tight']); keepFreq(r); };
                orca = k => { k.drop(...ORCA_OPT).add('OptTS'); if (!k.has('Freq') && !k.has('NumFreq')) k.add('Freq'); k.block('geom', ['Calc_Hess true', 'Recalc_Hess 5']); };
                break;
            case 'ts-many': {
                const v = pushExtra(rec); if (!v) return { error: 'The extra imaginary mode is not in the log.' };
                atoms = v; note = 'the extra imaginary mode(s) pushed 0.2 x their displacement, TS search again with small steps (AQME QCORR)';
                route = r => { r.opt(['ts', 'noeigentest', 'calcfc', 'maxstep=5'], ['qst2', 'qst3', 'tight']); keepFreq(r); };
                orca = k => { k.drop(...ORCA_OPT).add('OptTS'); if (!k.has('Freq') && !k.has('NumFreq')) k.add('Freq'); k.block('geom', ['Calc_Hess true', 'MaxStep 0.05']); };
                break;
            }
            case 'steps':
                if (from) atoms = from.atoms;
                note = (rec.osc ? 'restart with smaller steps' : 'restart with computed force constants') + fromNote;
                route = r => r.opt(['calcfc', 'maxcycles=200'].concat(rec.osc ? ['maxstep=5'] : []), ['readfc']);
                orca = k => k.block('geom', ['MaxIter 200', 'Calc_Hess true'].concat(rec.osc ? ['MaxStep 0.05'] : []));
                break;
            case 'scf': {
                if (from) atoms = from.atoms;
                const had = rec.p.program === 'Gaussian' ? (/scf\s*=\s*\(?[^\s)]*\bxqc\b/i.test(rec.raw.route) ? 'xqc' : /scf\s*=\s*\(?[^\s)]*\bqc\b/i.test(rec.raw.route) ? 'qc' : '') : '';
                note = (had ? `scf=${had} was not enough: scf=qc (AQME QCORR)` : 'restart with scf=xqc (AQME QCORR)') + fromNote;
                route = r => { r.drop('scf'); r.set('scf', had ? ['qc', 'maxcycle=512'] : ['xqc', 'maxcycle=512']); };
                orca = k => { k.drop('NormalSCF', 'LooseSCF').add('SlowConv'); if (!k.has('TightSCF') && !k.has('VeryTightSCF')) k.add('TightSCF'); k.block('scf', ['MaxIter 500']); };
                break;
            }
            case 'formbx':
                if (from) atoms = from.atoms;
                note = 'restart in Cartesian coordinates (linear angle)' + fromNote;
                route = r => r.opt(['cartesian', 'calcfc'], ['redundant', 'z-matrix']);
                orca = k => k.add('COpt');
                break;
            case 'restart':
                if (from) atoms = from.atoms;
                note = 'restart' + fromNote;
                route = r => { if (r.get('opt')) r.opt(['calcfc'], ['readfc', 'restart']); };
                break;
            case 'memory':
                note = 'same job with more memory'; mem = memUp; maxcore = coreUp;
                if (isG(rec) && !(rec.raw.link0 || []).some(l => /^%mem=/i.test(l))) rec = Object.assign({}, rec, { raw: Object.assign({}, rec.raw, { link0: rec.raw.link0.concat(['%mem=8GB']) }) });
                break;
            case 'noguess':
                note = 'without guess=read (the checkpoint guess failed)';
                break;
            case 'freq':
                note = 'frequencies on the optimised structure (opt removed, AQME QCORR)'; name = base + '_freq';
                route = r => { r.drop('opt'); r.set('freq', []); };
                orca = k => { k.drop(...ORCA_OPT); k.add('Freq'); };
                break;
            case 'freq-noconv':
                note = 're-optimised from the frequency geometry with computed force constants and small steps (AQME QCORR)';
                route = r => { r.opt(ts ? ['ts', 'noeigentest', 'calcfc', 'maxstep=5'] : ['calcfc', 'maxstep=5'], ts ? ['tight'] : optTs); keepFreq(r); };
                orca = k => { if (!ORCA_OPT.some(t => k.has(t))) k.add(ts ? 'OptTS' : 'Opt'); if (!k.has('Freq') && !k.has('NumFreq')) k.add('Freq'); k.block('geom', ['Calc_Hess true', 'MaxStep 0.05']); };
                break;
            case 'linear':
                note = 'linear molecule: point group set to C∞v so it gets 3N-5 vibrations (AQME QCORR)';
                route = r => { r.set('symmetry', ['PG=Cinfv']); if (!r.get('opt')) r.set('opt', []); keepFreq(r); };
                orca = k => { if (!k.has('Freq') && !k.has('NumFreq')) k.add('Freq'); };
                break;
            case 'qrc-f': case 'qrc-r': {
                const m = (rec.p.imaginaryModes || [])[0]; if (!m || !m.disp || m.disp.length !== last.length) return { error: 'The imaginary mode is not in the log.' };
                const sgn = code === 'qrc-f' ? 1 : -1;
                atoms = displace(last, m.disp, 0.3 * sgn); name = base + (sgn > 0 ? '_qrcF' : '_qrcR');
                note = `QRC: TS pushed 0.3 A ${sgn > 0 ? 'forward' : 'backward'} along the imaginary mode, optimised to the minimum it falls into`;
                route = r => { r.opt(['calcfc'], optTs); keepFreq(r); };
                orca = k => { k.drop(...ORCA_OPT).add('Opt'); if (!k.has('Freq') && !k.has('NumFreq')) k.add('Freq'); k.block('geom', ['Calc_Hess true']); };
                break;
            }
            case 'irc':
                name = base + '_irc'; note = 'IRC in both directions from the TS';
                route = r => { r.drop('opt'); r.drop('freq'); r.set('irc', ['calcfc', 'maxpoints=50', 'stepsize=10']); };
                orca = k => { k.drop(...ORCA_OPT, 'Freq', 'NumFreq').add('IRC'); k.block('irc', ['MaxIter 60', 'InitHess calc_anfreq']); };
                break;
            // ---------------------------------------------------------- TS guesses
            case 'scan': {
                const i = opts.i, j = opts.j, n = Math.max(2, Math.min(40, Math.round(opts.n || 10)));
                if (!(i >= 0 && j >= 0 && i < last.length && j < last.length) || i === j) return { error: 'Choose two different atoms for the reacting bond.' };
                const d0 = dist(last, i, j), target = Number.isFinite(opts.target) && opts.target > 0.5 ? opts.target : tsLength(last[i].el, last[j].el);
                const step = (target - d0) / n;
                if (Math.abs(step) < 0.005) return { error: `The ${last[i].el}${i + 1}–${last[j].el}${j + 1} distance is already ${d0.toFixed(2)} Å: choose another target.` };
                name = base + '_scan';
                note = `relaxed scan of ${last[i].el}${i + 1}–${last[j].el}${j + 1} from ${d0.toFixed(2)} to ${target.toFixed(2)} A in ${n} steps; the highest point is the TS guess (then use "TS Input from the Highest Point" on the scan log)`;
                route = r => { r.drop('opt'); r.drop('freq'); r.drop('irc'); r.set('opt', ['modredundant', 'calcfc']); };
                after = [`B ${i + 1} ${j + 1} S ${n} ${step.toFixed(4)}`, ''];
                orca = k => { k.drop(...ORCA_OPT, 'Freq', 'NumFreq', 'IRC').add('Opt'); k.raw(['%geom Scan', `  B ${i} ${j} = ${d0.toFixed(3)}, ${target.toFixed(3)}, ${n + 1}`, '  end', 'end']); };
                break;
            }
            case 'qst2': case 'qst3': case 'nebts': {
                const R = opts.react, P = opts.prod;
                if (!R || !P) return { error: 'Choose the reactant and the product (optimised minima of the same atoms, in the same order).' };
                if (R === P || R.id === P.id) return { error: 'The reactant and the product are the same file: choose two different minima.' };
                if (!sameAtoms(R.last, P.last) || !sameAtoms(R.last, last)) return { error: 'The reactant, the product and this structure must have the same atoms in the same order (build them from one another).' };
                if (code === 'nebts' || rec.p.program === 'ORCA') {
                    name = base + '_nebts';
                    const xyz = `${P.last.length}\nproduct ${P.fileName}\n` + xyzLines(P.last).join('\n') + '\n';
                    atoms = R.last; note = `NEB-TS between ${R.fileName} and ${P.fileName}: finds the path and the TS on it (ORCA)`;
                    orca = k => { k.drop(...ORCA_OPT, 'Freq', 'NumFreq', 'IRC').add('NEB-TS').add('Freq'); k.block('neb', [`NEB_End_XYZFile "${base}_product.xyz"`, 'Nimages 8']); };
                    files = [{ name: base + '_product.xyz', text: xyz }];
                    if (rec.p.program !== 'ORCA') return { error: 'NEB-TS is an ORCA job; this log is from Gaussian (use QST2 or QST3).' };
                    break;
                }
                name = base + '_' + code;
                atoms = R.last; more = [{ title: `product ${P.fileName}`, atoms: P.last }].concat(code === 'qst3' ? [{ title: opts.guess ? 'TS guess (interpolated)' : `TS guess ${rec.fileName}`, atoms: opts.guess || last }] : []);
                note = code === 'qst3' ? `QST3 from ${R.fileName}, ${P.fileName} and this structure as the TS guess` : `QST2 between ${R.fileName} and ${P.fileName}`;
                route = r => { r.drop('irc'); r.set('opt', [code, 'calcfc']); keepFreq(r); };
                break;
            }
            case 'ts-from-geom': {
                if (!opts.atoms || opts.atoms.length !== last.length) return { error: 'No TS guess geometry.' };
                atoms = opts.atoms; name = base + '_tsguess';
                note = opts.note || 'TS search from the guess structure with computed force constants';
                route = r => { r.drop('irc'); r.drop('geom'); r.set('opt', ['ts', 'calcfc', 'noeigentest']); r.set('freq', (r.get('freq') || { opts: [] }).opts); };
                orca = k2 => { k2.drop(...ORCA_OPT, 'IRC', 'NEB-TS', 'NEB').add('OptTS'); if (!k2.has('Freq') && !k2.has('NumFreq')) k2.add('Freq'); k2.block('geom', ['Calc_Hess true', 'Recalc_Hess 5']); };
                break;
            }
            case 'ts-from-scan': {
                const pts = rec.p.path && rec.p.path.points ? rec.p.path.points.filter(q => q.atoms && q.atoms.length) : [];
                if (pts.length < 3) return { error: 'This scan has fewer than three points with a geometry.' };
                let k = 0; pts.forEach((q, t) => { if (q.energy > pts[k].energy) k = t; });
                const top = pts[k].atoms.map(a => ({ el: a.symbol || a.el, x: a.x, y: a.y, z: a.z }));
                if (k === 0 || k === pts.length - 1) return { error: 'The energy is highest at an end of the scan: there is no maximum to start from. Extend the scan further.' };
                atoms = top; name = base + '_tsguess';
                note = `TS search from the highest point of the scan (point ${k + 1} of ${pts.length})`;
                route = r => { r.drop('irc'); r.set('opt', ['ts', 'calcfc', 'noeigentest']); r.set('freq', []); };
                orca = k2 => { k2.drop(...ORCA_OPT).add('OptTS'); if (!k2.has('Freq')) k2.add('Freq'); k2.block('geom', ['Calc_Hess true', 'Recalc_Hess 5']); };
                break;
            }
            default: return { error: 'No automatic fix for this problem.' };
        }
        const o = { atoms, note, name, route, orca, mem, maxcore, more, after, original: opts.original || '' };
        const out = isG(rec) ? gaussianInputText(rec, o) : rec.p.program === 'ORCA' ? orcaInputText(rec, o) : null;
        if (!out) return { error: 'Only Gaussian and ORCA inputs can be written.' };
        out.note = note;
        if (files) out.files = [{ name: out.name, text: out.text }].concat(files);
        if (ts && code === 'imag-min') out.warn = (out.warn ? out.warn + ' ' : '') + 'This is a TS file: are you sure it should become a minimum?';
        return out;
    }
    const FIX_LABEL = {
        'imag-min': 'Push Along the Mode and Re-optimise', 'ts-none': 'Search the TS Again', 'ts-many': 'Remove the Extra Imaginary Mode',
        steps: 'Restart the Optimisation', scf: 'Restart with a Robust SCF', formbx: 'Restart in Cartesian Coordinates', restart: 'Restart from the Last Structure',
        memory: 'Same Job with More Memory', noguess: 'Without guess=read', freq: 'Write the Frequency Job', 'qrc-f': 'QRC Forward', 'qrc-r': 'QRC Backward', irc: 'IRC Input',
        'ts-from-geom': 'TS Guess Input', 'freq-noconv': 'Re-optimise with Small Steps', linear: 'Set the Linear Point Group', scan: 'Relaxed Scan Input', qst2: 'QST2 Input', qst3: 'QST3 Input', nebts: 'NEB-TS Input', 'ts-from-scan': 'TS Input from the Highest Point'
    };

    // ------------------------------------------------------------------ a zip file (stored, no compression)
    const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    /** files: [{name, text}] -> Uint8Array of a .zip */
    function zip(files) {
        const enc = new TextEncoder(), parts = [], central = [];
        let off = 0;
        const d = new Date(), dosT = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dosD = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
        const used = new Set();
        files.forEach(fl => {
            let nm = String(fl.name || '').replace(/[\u0000-\u001f\u007f\\/:*?"<>|]+/g, '_').replace(/^[.\s]+/, '') || 'file.txt'; let k = 2; const s = nm.replace(/(\.[^.]+)?$/, ''), e = (nm.match(/\.[^.]+$/) || [''])[0];
            while (used.has(nm)) nm = `${s}_${k++}${e}`; used.add(nm);
            const name = enc.encode(nm), data = enc.encode(fl.text), crc = crc32(data);
            const h = new DataView(new ArrayBuffer(30));
            h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
            h.setUint16(10, dosT, true); h.setUint16(12, dosD, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
            h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
            parts.push(new Uint8Array(h.buffer), name, data);
            const c = new DataView(new ArrayBuffer(46));
            c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
            c.setUint16(12, dosT, true); c.setUint16(14, dosD, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
            c.setUint16(28, name.length, true); c.setUint32(42, off, true);
            central.push(new Uint8Array(c.buffer), name);
            off += 30 + name.length + data.length;
        });
        const cdSize = central.reduce((s, p) => s + p.length, 0);
        const end = new DataView(new ArrayBuffer(22));
        end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
        const all = parts.concat(central, [new Uint8Array(end.buffer)]);
        const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
        let p = 0; all.forEach(a => { out.set(a, p); p += a.length; });
        return out;
    }

    Object.assign(JD, { fix, FIX_LABEL, zip, Route, displace, gaussianTail, needsTail, tsLength });
    if (typeof module !== 'undefined' && module.exports) module.exports = JD;
})(typeof window !== 'undefined' ? window : globalThis);
