/*
 * LogiDFT Job Doctor - corrected input files for failed or doubtful jobs.
 *
 * Starts from the job's own input (Gaussian: Link 0 lines, route, title, charge/multiplicity as echoed in the log;
 * ORCA: the input file ORCA prints at the top of its output) and changes only what the fix needs: the geometry
 * (last structure, or pushed along a normal mode as in pyQRC) and a few keywords.  Gaussian sections after the
 * geometry (gen basis, ECP, modredundant) are not in the log: they are copied from the original input file when it
 * was added, otherwise the result says so.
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
        let warn = '';
        if (needsTail(r.text())) {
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

    // ------------------------------------------------------------------ the fixes
    const G = 'Gaussian', isG = rec => rec.p.program === G;
    const memUp = l => l.replace(/(\d+(?:\.\d+)?)\s*(gb|mb|gw|mw)/i, (x, n, u) => `${Math.round(parseFloat(n) * 2)}${u}`);
    const coreUp = l => l.replace(/(\d+)/, n => String(Math.round(parseInt(n, 10) * 1.5)));
    /**
     * fix(rec, code, opts) -> {name, text, warn, note} or {error}.  Codes: imag-min, ts-none, ts-many, steps, scf,
     * formbx, restart, memory, noguess, freq, qrc-f, qrc-r, irc.  opts.original: text of the original input file.
     */
    function fix(rec, code, opts) {
        opts = opts || {};
        const last = rec.last, modes = rec.p.imaginaryModes || [], base = stem(rec.fileName);
        if (!last || !last.length) return { error: 'No geometry in this log to start from.' };
        const ts = rec.isTS;
        let atoms = last, note, name = base + '_fix', route = null, orca = null, mem = null, maxcore = null;
        const mode = k => (modes[k] && modes[k].disp && modes[k].disp.length === last.length ? modes[k].disp : null);
        switch (code) {
            case 'imag-min': {
                const v = mode(0); if (!v) return { error: 'The normal mode of the imaginary frequency is not in the log (Gaussian prints it with freq; ORCA in the frequency section).' };
                atoms = displace(last, v, 0.2); note = 'pushed 0.2 A along the imaginary mode, re-optimised as a minimum';
                route = r => { r.opt(['calcfc', 'tight'], ['ts', 'noeigentest', 'noeigen', 'qst2', 'qst3', 'calcall', 'readfc']); r.set('freq', (r.get('freq') || { opts: [] }).opts); if (/09/.test(rec.level.version || '') && !r.get('int') && !r.get('integral')) r.set('int', ['ultrafine']); };
                orca = k => { k.drop('OptTS').add(k.has('TightOpt') ? 'TightOpt' : 'TightOpt').drop('Opt'); if (!k.has('Freq') && !k.has('NumFreq')) k.add('Freq'); k.block('geom', ['Calc_Hess true']); };
                break;
            }
            case 'ts-none':
                note = 'TS search again from the last structure with computed force constants';
                route = r => { r.opt(['ts', 'calcfc', 'noeigentest'], ['qst2', 'qst3', 'tight']); r.set('freq', (r.get('freq') || { opts: [] }).opts); };
                orca = k => { k.drop('Opt', 'TightOpt', 'LooseOpt').add('OptTS'); if (!k.has('Freq') && !k.has('NumFreq')) k.add('Freq'); k.block('geom', ['Calc_Hess true', 'Recalc_Hess 5']); };
                break;
            case 'ts-many': {
                const v = mode(1); if (!v) return { error: 'The second imaginary mode is not in the log.' };
                atoms = displace(last, v, 0.2); note = 'pushed 0.2 A along the second imaginary mode, TS search again';
                route = r => { r.opt(['ts', 'calcfc', 'noeigentest'], ['qst2', 'qst3']); r.set('freq', (r.get('freq') || { opts: [] }).opts); };
                orca = k => { k.drop('Opt', 'TightOpt', 'LooseOpt').add('OptTS'); if (!k.has('Freq') && !k.has('NumFreq')) k.add('Freq'); k.block('geom', ['Calc_Hess true', 'Recalc_Hess 5']); };
                break;
            }
            case 'steps':
                note = rec.osc ? 'restart from the last structure, smaller steps' : 'restart from the last structure with computed force constants';
                route = r => r.opt(['calcfc', 'maxcycles=200'].concat(rec.osc ? ['maxstep=10'] : []), ['readfc']);
                orca = k => k.block('geom', ['MaxIter 200', 'Calc_Hess true'].concat(rec.osc ? ['Trust -0.1'] : []));
                break;
            case 'scf':
                note = 'restart with a more robust SCF';
                route = r => { r.drop('scf'); r.set('scf', ['xqc', 'maxcycle=512']); };
                orca = k => { k.drop('NormalSCF', 'LooseSCF').add('SlowConv'); if (!k.has('TightSCF') && !k.has('VeryTightSCF')) k.add('TightSCF'); k.block('scf', ['MaxIter 500']); };
                break;
            case 'formbx':
                note = 'restart in Cartesian coordinates (linear angle)';
                route = r => r.opt(['cartesian', 'calcfc'], ['redundant', 'z-matrix']);
                orca = k => k.add('COpt');
                break;
            case 'restart':
                note = 'restart from the last structure';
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
                note = 'frequencies on the optimised structure'; name = base + '_freq';
                route = r => { r.drop('opt'); r.set('freq', []); };
                orca = k => { k.drop('Opt', 'OptTS', 'TightOpt', 'LooseOpt', 'VeryTightOpt', 'COpt'); k.add('Freq'); };
                break;
            case 'qrc-f': case 'qrc-r': {
                const v = mode(0); if (!v) return { error: 'The imaginary mode is not in the log.' };
                const sgn = code === 'qrc-f' ? 1 : -1;
                atoms = displace(last, v, 0.3 * sgn); name = base + (sgn > 0 ? '_qrcF' : '_qrcR');
                note = `QRC: TS pushed 0.3 A ${sgn > 0 ? 'forward' : 'backward'} along the imaginary mode, optimised to the minimum it falls into`;
                route = r => { r.opt(['calcfc'], ['ts', 'noeigentest', 'noeigen', 'qst2', 'qst3', 'calcall', 'readfc']); r.set('freq', (r.get('freq') || { opts: [] }).opts); };
                orca = k => { k.drop('OptTS').add('Opt'); if (!k.has('Freq') && !k.has('NumFreq')) k.add('Freq'); k.block('geom', ['Calc_Hess true']); };
                break;
            }
            case 'irc':
                name = base + '_irc'; note = 'IRC in both directions from the TS';
                route = r => { r.drop('opt'); r.drop('freq'); r.set('irc', ['calcfc', 'maxpoints=50', 'stepsize=10']); };
                orca = k => { k.drop('Opt', 'OptTS', 'TightOpt', 'LooseOpt', 'Freq', 'NumFreq').add('IRC'); k.block('irc', ['MaxIter 60', 'InitHess calc_anfreq']); };
                break;
            default: return { error: 'No automatic fix for this problem.' };
        }
        const o = { atoms, note, name, route, orca, mem, maxcore, original: opts.original || '' };
        const out = isG(rec) ? gaussianInputText(rec, o) : rec.p.program === 'ORCA' ? orcaInputText(rec, o) : null;
        if (!out) return { error: 'Only Gaussian and ORCA inputs can be written.' };
        out.note = note;
        if (ts && code === 'imag-min') out.warn = (out.warn ? out.warn + ' ' : '') + 'This is a TS file: are you sure it should become a minimum?';
        return out;
    }
    const FIX_LABEL = {
        'imag-min': 'Push Along the Mode and Re-optimise', 'ts-none': 'Search the TS Again', 'ts-many': 'Remove the Extra Imaginary Mode',
        steps: 'Restart the Optimisation', scf: 'Restart with a Robust SCF', formbx: 'Restart in Cartesian Coordinates', restart: 'Restart from the Last Structure',
        memory: 'Same Job with More Memory', noguess: 'Without guess=read', freq: 'Write the Frequency Job', 'qrc-f': 'QRC Forward', 'qrc-r': 'QRC Backward', irc: 'IRC Input'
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
            let nm = fl.name.replace(/[\\/:*?"<>|]+/g, '_'); let k = 2; const s = nm.replace(/(\.[^.]+)?$/, ''), e = (nm.match(/\.[^.]+$/) || [''])[0];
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

    Object.assign(JD, { fix, FIX_LABEL, zip, Route, displace, gaussianTail, needsTail });
    if (typeof module !== 'undefined' && module.exports) module.exports = JD;
})(typeof window !== 'undefined' ? window : globalThis);
