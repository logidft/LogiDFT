/*
 * LogiDFT SI Writer - spelling and SI style check, and the phrase suggestions for procedures.
 * The word lists (lexicon.js, about 400 kB) and the chemical names (chemnames.js) are loaded the first time they are needed.
 * check(text) -> [{ kind: 'spell' | 'style', at, len, bad, msg, fixes: [replacement strings] }]
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const SIW = (NS.SIW = NS.SIW || {});

    let dict = null, byLen = null, loading = null;
    const extra = new Set();   // the project's own words (compound names, "Add to dictionary")

    function ready() {
        if (dict) return Promise.resolve(true);
        if (loading) return loading;
        loading = new Promise(res => {
            const done = () => { build(); res(!!dict); };
            if (SIW.lexicon && SIW.chemnames) return done();
            // two files: the word lists, and the chemical names (ChEBI, Wikidata, PubChem); the names are optional
            const me = [...document.scripts].find(x => /siwriter\/spell\.js/.test(x.src));
            const url = f => me ? me.src.replace(/spell\.js(\?.*)?$/, f) : 'js/logidft/siwriter/' + f;
            const load = f => new Promise(ok => {
                const s = document.createElement('script');
                s.src = url(f); s.onload = () => ok(true); s.onerror = () => ok(false);
                document.head.appendChild(s);
            });
            Promise.all([SIW.lexicon ? true : load('lexicon.js?v=1'), SIW.chemnames ? true : load('chemnames.js?v=1')])
                .then(([lex]) => lex ? done() : res(false));
        });
        return loading;
    }
    // ligand / photocatalyst abbreviations and lab words common in SIs that the word lists lack
    const LIGANDS = 'ppy bpy dtbbpy dtbpy dmbpy phen dmphen tpy terpy dF tmhd TMHD Tp czipn CzIPN acac hfacac cod dba dppf dppe dppp ketal ketals acetal acetals alkylated alkylation alkylations triflic triflate triflates mesylate tosylate nosylate pinacolate'.toLowerCase().split(' ');
    function build() {
        if (dict || !SIW.lexicon) return;
        dict = new Set(SIW.lexicon.en.split(' ').concat(SIW.lexicon.chem.split(' '), LIGANDS, SIW.chemnames ? SIW.chemnames.words.split(' ') : []));
        byLen = {};
        dict.forEach(w => { const k = w.length; (byLen[k] = byLen[k] || []).push(w); });
    }
    const isReady = () => !!dict;
    let extraSig = '';
    function setProjectWords(words) {
        const sig = (words || []).join(' ');
        if (sig === extraSig) return;
        extraSig = sig; extra.clear(); (words || []).forEach(w => w && extra.add(String(w).toLowerCase()));
    }

    // ---- chemical word parts: a name such as "bromoacetophenone" is accepted when it splits into these
    const MORPH = ('meth eth prop but pent hex hept oct non dec undec dodec tridec tetradec hexadec icos cosa ' +
        'an ane en ene yn yne yl ylene ylidene idene ol diol triol one dione al ial oic oate ate ite ide ium inium amine amin amide amid imide imine imin ' +
        'nitrile nitril carbonitrile carbaldehyde carboxylic carboxylate carboxamide carbonyl carboxy sulfonyl sulfonate sulfonamide sulfinyl sulfanyl sulfide thio thiol ' +
        'fluoro chloro bromo iodo nitro nitroso amino hydroxy hydro dihydro tetrahydro hexahydro octahydro methoxy ethoxy propoxy butoxy phenoxy benzyloxy oxy oxo oxa aza thia ' +
        'cyano formyl acetyl acetoxy benzoyl benzoyloxy pivaloyl tosyl mesyl triflyl silyl stannyl boryl phosphoryl phosphino phosphonate phosphate ' +
        'phenyl phen benz benzo benzyl benzylidene tolyl xylyl mesityl naphth naphthyl naphthalen anthr anthracen phenanthr pyren biphenyl styryl vinyl allyl propargyl ethynyl ethenyl ' +
        'cyclo bicyclo spiro tricyclo iso neo sec tert di tri tetra penta hexa hepta octa nona deca bis tris tetrakis mono per ' +
        'pyr pyrid pyridin pyridine pyridyl pyrimidin pyrimidine pyrazin pyrazine pyridazin pyrazol pyrazole pyrrol pyrrole pyrrolidin pyrrolidine piperidin piperidine piperazin piperazine morpholin morpholine ' +
        'furan furanyl furyl thiophen thiophene thienyl oxazol oxazole isoxazol thiazol thiazole imidazol imidazole triazol triazole tetrazol tetrazole indol indole indolin indoline isoindolin ' +
        'quinolin quinoline isoquinolin quinazolin quinoxalin chromen chromene chroman chromon coumarin xanthen carbazol acridin azet azetidin oxetan oxiran aziridin azepan azepin oxazin thiazin dioxol dioxolan dioxan ' +
        'lactone lactam ketone aldehyde ester ether amine alcohol acid oxime hydrazone hydrazine hydrazide azide azido diazo carbamate urea thiourea guanidine imidazolidin ' +
        'methyl ethyl propyl butyl pentyl hexyl heptyl octyl nonyl decyl dodecyl isopropyl isobutyl adamantyl cyclopropyl cyclobutyl cyclopentyl cyclohexyl ' +
        'fluor chlor brom iod trifluoromethyl difluoromethyl trifluoro difluoro perfluoro trichloro dichloro tribromo dibromo ' +
        'ylidene ylmethyl ylethyl ylamino ylcarbonyl ylsulfonyl ylidene ylene ylium o a e i yl ' +
        'acet acetic acetate acetonitrile anilin aniline anisol anisole phenol phenolate benzoic benzoate benzaldehyde acetophenone benzophenone styrene stilbene chalcone ' +
        'boron boronic boronate pyrimid furo benzofuro thieno triol cyclized cyclization esterification triazin oxazepin azepin naphthyridin phosphin phosphon phosphinate phosphonite sulfonic silylated borylated ated ic ylic nitrone anis succinimide imide alaninate inate propion propionate formamide azido lithium ammonium ruthen ruthenate zincate cymene keto hydrazide acyl trityl anomer anomeric oxaborolidine borolidine ethano epoxy ' +
        'glyc gluc ose oside pyranos furanos amino ala gly val leu ile phe tyr trp ser thr cys met asp glu lys arg his pro').split(' ');
    const MSET = new Set(MORPH.filter(Boolean));
    const MMAX = Math.max(...MORPH.map(m => m.length));
    function chemWord(w) {
        w = w.toLowerCase();
        if (w.length < 5) return false;
        // dp: fewest pieces; one-letter joints (a, o, e, i) count as pieces but a name needs two real parts
        const best = new Array(w.length + 1).fill(Infinity); best[0] = 0;
        const real = new Array(w.length + 1).fill(0);
        for (let i = 0; i < w.length; i++) {
            if (best[i] === Infinity) continue;
            for (let L = 1; L <= MMAX && i + L <= w.length; L++) {
                const piece = w.slice(i, i + L);
                if (!MSET.has(piece)) continue;
                if (best[i] + 1 < best[i + L] || (best[i] + 1 === best[i + L] && real[i] + (L > 1) > real[i + L])) { best[i + L] = best[i] + 1; real[i + L] = real[i] + (L > 1 ? 1 : 0); }
            }
        }
        return best[w.length] !== Infinity && (real[w.length] >= 2 || w.length >= 5);
    }
    const known = w => { const l = w.toLowerCase(); return dict.has(l) || extra.has(l) || dict.has(l.replace(/'s$/, '')) || dict.has(l.replace(/s$/, '')) || chemWord(l); };

    // ---- suggestions: Damerau-Levenshtein against words of about the same length
    function dist(a, b, max) {
        const m = a.length, n = b.length;
        if (Math.abs(m - n) > max) return max + 1;
        let prev2 = null, prev = Array.from({ length: n + 1 }, (_, j) => j);
        for (let i = 1; i <= m; i++) {
            const cur = [i]; let rowMin = i;
            for (let j = 1; j <= n; j++) {
                let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
                if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
                cur.push(v); if (v < rowMin) rowMin = v;
            }
            if (rowMin > max) return max + 1;
            prev2 = prev; prev = cur;
        }
        return prev[n];
    }
    let chemSet = null, corpRank = null;
    function suggest(word, n) {
        if (!dict) return [];
        const ck = word + '|' + (n || 3);
        if (sugCache.has(ck)) return sugCache.get(ck).slice();
        const res = suggestRaw(word, n);
        sugCache.set(ck, res);
        return res.slice();
    }
    function suggestRaw(word, n) {
        const w = word.toLowerCase(), max = w.length > 7 ? 2 : 1, out = [];
        for (let L = w.length - max; L <= w.length + max; L++) (byLen[L] || []).forEach(c => {
            if (c[0] !== w[0] && w.length < 9 && c[1] !== w[1]) return;
            const d = dist(w, c, max); if (d <= max) out.push([c, d]);
        });
        // chemistry words first at equal distance, then frequency (the English list is in frequency order)
        if (!chemSet) { chemSet = new Set(SIW.lexicon.chem.split(' ')); corpRank = new Map((SIW.lexicon.corpus || '').split(' ').map((w, i) => [w, i])); }
        const pos = c => { const i = (' ' + SIW.lexicon.en + ' ').indexOf(' ' + c + ' '); return i < 0 ? 1e7 : i; };
        const cr = c => corpRank.has(c) ? corpRank.get(c) : 1e6;
        out.sort((a, b) => a[1] - b[1] || cr(a[0]) - cr(b[0]) || (chemSet.has(b[0]) - chemSet.has(a[0])) || pos(a[0]) - pos(b[0]));
        const keepCase = s => word[0] === word[0].toUpperCase() ? s[0].toUpperCase() + s.slice(1) : s;
        return out.slice(0, n || 3).map(x => keepCase(x[0]));
    }

    // ---- formulas and abbreviations with a fixed spelling: CDCl3, Na2SO4, Pd(OAc)2 …
    const CANON = ('CDCl3 CD2Cl2 CD3OD CD3CN C6D6 D2O DMSO-d6 acetone-d6 THF-d8 toluene-d8 Na2SO4 MgSO4 NaHCO3 Na2CO3 K2CO3 Cs2CO3 KHCO3 K3PO4 K2HPO4 KH2PO4 NH4Cl NH4OH NaCl NaOH KOH LiOH NaH KH CaH2 ' +
        'Et3N Et2O EtOAc MeOH EtOH iPrOH MeCN CH2Cl2 CHCl3 CCl4 DMF DMSO THF DCM DCE DME DMA DMAc NMP HFIP TFE TBME MTBE AcOH TFA TfOH MsOH HCl HBr HI H2SO4 HNO3 H3PO4 H2O H2O2 ' +
        'Pd(OAc)2 Pd(PPh3)4 PdCl2 Pd2(dba)3 Pd(dba)2 Pd/C PdCl2(PPh3)2 Pd(dppf)Cl2 Ni(cod)2 Ni(acac)2 NiCl2 NiBr2 Cu(OAc)2 CuI CuBr CuCl CuCN Cu(OTf)2 AgOAc Ag2CO3 AgOTf FeCl3 Fe(acac)3 CoCl2 RuCl3 [Ir(dF(CF3)ppy)2(dtbbpy)]PF6 Ir(ppy)3 Ru(bpy)3Cl2 ' +
        'PPh3 PCy3 P(tBu)3 XPhos SPhos RuPhos BrettPhos JohnPhos DavePhos BINAP dppf dppe dppp Xantphos DPEphos ' +
        'NaBH4 NaBH3CN NaBH(OAc)3 LiAlH4 DIBAL-H LiBH4 BH3 9-BBN n-BuLi s-BuLi t-BuLi KOtBu NaOtBu LiOtBu KHMDS NaHMDS LiHMDS LDA DBU DBN DABCO DMAP DIPEA TMEDA HMPA ' +
        'NBS NCS NIS DDQ mCPBA TBAF TBAB TBAI TBSCl TBSOTf TMSCl TMSOTf TIPSCl TESCl Boc2O CbzCl FmocCl Ac2O AcCl BzCl TsCl MsCl Tf2O PCC PDC DMP IBX TEMPO AIBN BPO DTBP TBHP ' +
        'HATU HBTU EDC EDCI DCC DIC HOBt SiO2 Al2O3 KMnO4 OsO4 NaIO4 MnO2 I2 Br2 Cl2 KI NaI LiCl LiBr ZnCl2 ZnBr2 Zn(OTf)2 Sc(OTf)3 In(OTf)3 Bi(OTf)3 BF3·OEt2 TiCl4 Ti(OiPr)4 AlCl3 SnCl4 ' +
        'B2pin2 HBpin Rf ESI APCI HRMS TLC HPLC NMR IR UV LED LEDs MHz Hz ppm mmol µmol mL µL mg equiv').split(' ');
    const CANON_LC = new Map(CANON.map(c => [c.toLowerCase(), c]));
    const CANON_RE = new RegExp('(^|[^A-Za-z0-9])(' + CANON.slice().sort((a, b) => b.length - a.length).map(c => c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|') + ')(?![A-Za-z0-9])', 'gi');

    // ---- SI style rules (ACS conventions); each gives a message and the replacement for the matched text
    const UNITS = 'mL|µL|L|mg|g|kg|mmol|µmol|mol|h|min|s|MHz|Hz|nm|equiv|M|mM|bar|atm|W|K';
    const RULES = [
        { re: /\b(\d+(?:\.\d+)?)\s?(?:ml|Ml|ML)\b/g, msg: 'Millilitre is written mL.', to: (m, a) => `${a} mL` },
        { re: /\b(\d+(?:\.\d+)?)\s?(?:ul|uL|μl|µl|μL)\b/g, msg: 'Microlitre is written µL.', to: (m, a) => `${a} µL` },
        { re: /\b(\d+(?:\.\d+)?)\s?(?:umol)\b/g, msg: 'Micromole is written µmol.', to: (m, a) => `${a} µmol` },
        { re: /(?<![\d.])(\d+(?:\.\d+)?)\s*(?:o|º|˚)\s?C\b/g, msg: 'Degree sign: write °C.', to: (m, a) => `${a} °C` },
        { re: /(?<![\d.])(\d+(?:\.\d+)?)\s?°\s+C\b|(?<![\d.])(\d+(?:\.\d+)?)°C/g, msg: 'Write the temperature as "25 °C" (space before °C).', to: (m, a, b) => `${a || b} °C` },
        { re: new RegExp(`(?<![\\d.A-Za-z])(\\d+(?:\\.\\d+)?)(${UNITS})\\b`, 'g'), msg: 'Put a space between the number and the unit.', to: (m, a, u) => `${a} ${u}`, skip: (t, i, m) => /^\d+(h|s|M|K|g)$/.test(m) && /[A-Za-z]$/.test(t.slice(Math.max(0, i - 1), i)) },
        { re: /(?<![\d.])(\d+(?:\.\d+)?)\s*(?:hrs?|hours?)\b/g, msg: 'Hours are written h in an SI.', to: (m, a) => `${a} h` },
        { re: /(?<![\d.])(\d+(?:\.\d+)?)\s*(?:mins?\.?|minutes?)(?=[\s,;.)]|$)/g, msg: 'Minutes are written min.', to: (m, a) => `${a} min` },
        { re: /(?<![\d.])(\d+(?:\.\d+)?)\s*(?:eq\.?|equiv\.|equivs?\.?|equivalents?)(?=[\s,;)]|$)/g, msg: 'Equivalents are written equiv (no full stop).', to: (m, a) => `${a} equiv` },
        // "mol%" and "mol %" are both accepted (journals differ); no rule
        { re: /\b(?:r\.t\.|R\.T\.|RT|r\.t)(?=[\s,;.)]|$)/g, msg: 'Room temperature is written rt (or "room temperature").', to: () => 'rt' },
        { re: /\bJ\s*=\s*(?=\d)|\bJ=|\bJ =(?=\d)|\bJ= (?=\d)/g, msg: 'Coupling constants: "J = 8.0 Hz".', to: () => 'J = ', same: m => m === 'J = ' },
        { re: /\b(\d+(?:\.\d+)?)\s*(?:MHZ|Mhz|mhz|mHz)\b/g, msg: 'Write MHz.', to: (m, a) => `${a} MHz` },
        { re: /\b(\d+)\s*[xX*]\s*(\d+(?:\.\d+)?)\s*(mL|µL|L)\b/g, msg: 'Use the multiplication sign: 3 × 10 mL.', to: (m, a, b, u) => `${a} × ${b} ${u}` },
        { re: /(?<![\d.\-–])(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*(°C|h|min|%|mol ?%|equiv)/g, msg: 'Ranges take an en dash: 1–2 h.', to: (m, a, b, u) => `${a}–${b} ${u}` },
        { re: /\binsitu\b/g, msg: 'Write in situ.', to: () => 'in situ' },
        { re: /\bin-vacuo\b|\binvacuo\b/g, msg: 'Write in vacuo.', to: () => 'in vacuo' },
        { re: /\b(\w+) \1\b/gi, msg: 'Repeated word.', to: (m, a) => a, skip: (t, i, m) => /^\d/.test(m) || /^(that|had|is)\b/i.test(m) },
        { re: / {2,}/g, msg: 'Double space.', to: () => ' ' },
        { re: / +([,;:.)])(?!\d)/g, msg: 'No space before punctuation.', to: (m, a) => a, skip: (t, i) => /\.\.\.$/.test(t.slice(i, i + 4)) || /\(\s*$/.test(t.slice(Math.max(0, i - 2), i + 1)) },
        { re: /,(?=[A-Za-z])/g, msg: 'Space after the comma.', to: () => ', ', skip: (t, i) => /[0-9A-Z'′]/.test(t.charAt(i - 1)) },
        { re: /‹[^›]*›/g, msg: 'Placeholder still to be filled in.', to: null, level: 'warn' }
    ];

    const cache = new Map(), sugCache = new Map();
    /** All problems of one text (tokens such as {{compound:1a}} are skipped); results are cached per text. */
    function check(text, opts) {
        const o = opts || {}, key = (o.spell === false || !dict ? 0 : 1) + (o.style === false ? 'n' : 's') + extraSig + '|' + text;
        if (cache.has(key)) return cache.get(key).map(x => Object.assign({}, x));
        const r = checkRaw(text, o);
        if (cache.size > 800) cache.clear();
        cache.set(key, r);
        return r.map(x => Object.assign({}, x));
    }
    function checkRaw(text, opts) {
        const o = opts || {}, out = [];
        const t = String(text || '').replace(/\{\{[^}]*\}\}/g, m => '§'.repeat(m.length)).replace(/\{[a-z]+\}/g, m => '§'.repeat(m.length)).replace(/\*\*|\^\{|_\{/g, m => '§'.repeat(m.length));
        if (o.style !== false) RULES.forEach(r => {
            r.re.lastIndex = 0; let m;
            while ((m = r.re.exec(t))) {
                if (m[0] === '') { r.re.lastIndex++; continue; }
                if (r.skip && r.skip(t, m.index, m[0])) continue;
                const rep = r.to ? r.to(...m) : null;
                if (rep === m[0] || (r.same && r.same(m[0]))) continue;
                out.push({ kind: 'style', at: m.index, len: m[0].length, bad: m[0], msg: r.msg, fixes: rep === null ? [] : [rep], level: r.level });
            }
        });
        // formulas and abbreviations with a fixed spelling
        const covered = [];
        CANON_RE.lastIndex = 0; let m;
        while ((m = CANON_RE.exec(t))) {
            const canon = CANON_LC.get(m[2].toLowerCase()), at = m.index + m[1].length;
            covered.push([at, at + m[2].length]);
            const elementLike = /^[A-Z][a-z]$/.test(m[2]) && (t[at - 1] === '[' || /[(\d]/.test(t[at + m[2].length] || ''));   // [Ir(ppy)2…]: iridium, not IR
            if (canon && canon !== m[2] && !elementLike && o.style !== false) out.push({ kind: 'style', at, len: m[2].length, bad: m[2], msg: `Write ${canon}.`, fixes: [canon] });
            if (m[0].length === 0) CANON_RE.lastIndex++;
        }
        // tokens: runs without spaces; formula-like ones only have their longer word parts checked
        const tokRe = /[^\s,;:()[\]{}"“”/§]+/g;
        while ((m = tokRe.exec(t))) {
            let tok = m[0].replace(/[.!?]+$/, ''), at = m.index;
            if (!tok || covered.some(([a, b]) => at >= a && at < b)) continue;
            if (/[a-z][A-Z]/.test(tok) && !/[A-Za-z]{6,}/.test(tok)) continue;   // iPr, tBu, nBuLi …
            if (!dict || o.spell === false) continue;
            if (/[0-9]/.test(tok) || /[A-Z].*[A-Z]/.test(tok) || /[^A-Za-z'\-]/.test(tok)) {
                // chemical-looking token: check its longer alphabetic parts only
                tok.replace(/[A-Za-z]{6,}/g, (part, off) => {
                    if (/[A-Z]/.test(part.slice(1)) || known(part)) return part;
                    const s = suggest(part); if (s.length) out.push({ kind: 'spell', at: at + off, len: part.length, bad: part, msg: `Spelling: "${part}"?`, fixes: s });
                    return part;
                });
                continue;
            }
            tok.split('-').reduce((off, part) => {
                const w = part.replace(/^'+|'+$/g, '');
                if (w.length >= 3 && !/^[A-Z]+$/.test(w) && !known(w)) {
                    const s = suggest(w);
                    // capitalised unknown words are usually names: flag only when a close word exists
                    if (!(w[0] === w[0].toUpperCase() && !s.length)) out.push({ kind: 'spell', at: at + off, len: part.length, bad: part, msg: s.length ? `Spelling: "${w}"?` : `Unknown word "${w}".`, fixes: s });
                }
                return off + part.length + 1;
            }, 0);
        }
        out.sort((a, b) => a.at - b.at || b.len - a.len);
        return out.filter((x, i) => !out.slice(0, i).some(y => x.at < y.at + y.len && y.at < x.at + x.len));
    }

    /** Replace the problem in the original text (indices are the same: tokens were blanked, not removed). */
    function apply(text, iss, rep) {
        const s = String(text || '');
        if (s.substr(iss.at, iss.len) === iss.bad) return s.slice(0, iss.at) + rep + s.slice(iss.at + iss.len);
        const i = s.indexOf(iss.bad);
        return i < 0 ? s : s.slice(0, i) + rep + s.slice(i + iss.bad.length);
    }

    /** Words used with two spellings (UK / US) in one document. */
    const PAIRS = [['colourless', 'colorless'], ['sulphate', 'sulfate'], ['sulphonyl', 'sulfonyl'], ['aluminium', 'aluminum'], ['vapour', 'vapor'], ['analysed', 'analyzed'], ['crystallised', 'crystallized'], ['recrystallised', 'recrystallized'], ['ionisation', 'ionization'], ['cyclisation', 'cyclization'], ['caesium', 'cesium'], ['litre', 'liter'], ['centre', 'center']];
    function mixedSpellings(texts) {
        const all = texts.join(' ').toLowerCase(), out = [];
        PAIRS.forEach(([uk, us]) => {
            const a = (all.match(new RegExp('\\b' + uk + '\\b', 'gi')) || []).length, b = (all.match(new RegExp('\\b' + us + '\\b', 'gi')) || []).length;
            if (a && b) out.push({ uk, us, a, b, to: a > b ? uk : us, from: a > b ? us : uk });
        });
        return out;
    }

    /** Phrase continuations learned from published experimental sections, for the words before the cursor. */
    function phrases(before) {
        const L = SIW.lexicon; if (!L || !L.phrases) return [];
        const ws = String(before || '').replace(/\([^()]*\)/g, ' ').match(/[A-Za-z0-9][A-Za-z0-9\-]*|[.,;]/g) || [];
        if (ws.length < 2 || /[.,;]/.test(ws[ws.length - 1])) return [];
        const norm = w => /^[A-Z]?[a-z\-]+$/.test(w) ? w.toLowerCase() : w;
        const key = norm(ws[ws.length - 2]) + ' ' + norm(ws[ws.length - 1]);
        return L.phrases[key] || [];
    }

    SIW.spell = { ready, isReady, check, apply, suggest, chemWord, mixedSpellings, phrases, setProjectWords, CANON };
})(typeof window !== 'undefined' ? window : globalThis);
