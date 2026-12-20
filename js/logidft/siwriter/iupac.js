/*
 * LogiDFT SI Writer - IUPAC names from a drawn structure, offline (substitutive nomenclature, 2013 recommendations,
 * with the shorter names most SI documents use: tert-butyl, isopropyl, vinyl, allyl, benzyl, acetoxy ...).
 *
 * Covered: acyclic chains; monocycles (benzene, common heteroaromatics, saturated rings with retained or
 * Hantzsch-Widman names, cycloalkanes / -enes); fused bicycles from a table (naphthalene, quinoline, isoquinoline,
 * quinoxaline, quinazoline, cinnoline, phthalazine, 1-benzopyran, 1,4-benzodioxine, indene, indole, isoindole,
 * benzofuran, benzothiophene, benzimidazole, indazole, benzoxazole, benzothiazole, 1,3-benzodioxole) with indicated
 * hydrogen, hydro prefixes and added hydrogen (quinolin-4(1H)-one); spiro[x.y] and bicyclo[x.y.z]
 * systems, with oxa / thia / aza replacement; principal groups carboxylic acid > ester (incl. carbamates) > amide > nitrile > aldehyde > ketone >
 * alcohol > thiol > amine; prefixes for halogens, ethers, sulfides, nitro, amino, acylamino, alkoxycarbonyl, acyl,
 * carbamoyl, cyano, formyl, sulfonyl and sulfinyl, azido, isocyanato, isothiocyanato, selanyl, silyl / germyl / stannyl,
 * boranyl and pinacolboronates (1,3,2-dioxaborolan-2-yl), phosphanyl and phosphoryl, and ring or chain substituents;
 * also sulfonamides, sulfinamides, sulfonic acids, sulfonate esters, sulfonyl and acyl halides as principal groups,
 * boronic acids, phosphoric / phosphonic / phosphinic acids and esters, and silane, phosphane, borane ... parents
 * when there is no principal group (senior parent atom N > P > Si > Ge > Sn > B). Ties are broken by the lowest locants
 * in order of citation, so a name never depends on the order the atoms were drawn.
 * Three-ring systems from a table: carbazole, fluorene, anthracene, phenanthrene, acridine, phenanthridine,
 * dibenzofuran, dibenzothiophene, xanthene, thioxanthene, phenothiazine, phenoxazine, phenazine, adamantane.
 * Stereochemistry: CIP R/S (rules 1a/1b) for stereocentres drawn with wedged or hashed bonds, E/Z of C=C double bonds
 * from the drawing; pseudo-asymmetric r/s for cis/trans across a ring (CIP rule 5: (1r,4r)-4-methylcyclohexan-1-ol);
 * stereo that is not covered (axial chirality, adamantane positions, ring centres decided by CIP rule 4) is reported
 * in a note.
 * Also: ureas, thioureas, guanidines, carbonates, anhydrides (incl. dicarbonates and sulfonic anhydrides), imines and oximes,
 * hydrazines, hydrazides and hydrazones, diazenes, diazo groups, amidines, thiones, thioamides, thioesters, N-oxides; partly
 * hydrogenated heterocycles (hydro prefixes + indicated hydrogen), Hantzsch-Widman names of any saturated monocycle with
 * O S Se N P Si Ge Sn B, N-bridgehead and other fused bicycles (imidazo[1,2-a]pyridine, purine, azaindoles, naphthyridines,
 * azulene, benzazepines), carbolines, 1,10-phenanthroline, acenaphthylene, pyrene, chrysene, triphenylene, tetracene, spiro
 * unions of a monocycle with a fused bicycle (spiro[cyclopentane-1,3'-indol]-2'(1'H)-one), and salts / hydrates named as
 * cation + anion (sodium benzoate, 1-methylpyridin-1-ium iodide, ... hydrochloride, ... dihydrate).
 * Not covered (the result says so instead of guessing): steroids and ring systems of five or more rings, other fused systems,
 * metal complexes and organometallics, zwitterions, imidates and imidoyl halides, acyl azides, sulfamides and sulfates,
 * axial chirality.
 *
 * name(mol) -> { ok: true, name, notes: [] } | { ok: false, reason }
 * mol: { atoms: [{ el, charge?, radical? }], bonds: [{ a, b, order (1-3), stereo? }] } (hydrogens implicit or drawn).
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT = root.LogiDFT || {};
    const SIW = NS.SIW = NS.SIW || {};

    class NoName extends Error {}
    const fail = msg => { throw new NoName(msg); };

    // ------------------------------------------------------------------ words
    const STEM = ['', 'meth', 'eth', 'prop', 'but', 'pent', 'hex', 'hept', 'oct', 'non', 'dec', 'undec', 'dodec', 'tridec', 'tetradec',
        'pentadec', 'hexadec', 'heptadec', 'octadec', 'nonadec', 'icos', 'henicos', 'docos', 'tricos', 'tetracos', 'pentacos', 'hexacos', 'heptacos',
        'octacos', 'nonacos', 'triacont', 'hentriacont', 'dotriacont', 'tritriacont', 'tetratriacont', 'pentatriacont', 'hexatriacont', 'heptatriacont',
        'octatriacont', 'nonatriacont', 'tetracont'];
    const MULT = ['', '', 'di', 'tri', 'tetra', 'penta', 'hexa', 'hepta', 'octa', 'nona', 'deca', 'undeca', 'dodeca', 'trideca', 'tetradeca', 'pentadeca', 'hexadeca'];
    const MULTC = ['', '', 'bis', 'tris', 'tetrakis', 'pentakis', 'hexakis', 'heptakis', 'octakis', 'nonakis', 'decakis'];
    const stem = n => STEM[n] || fail(`a chain of ${n} carbons is too long to name here`);
    const mult = n => MULT[n] || fail('too many identical groups');
    const HALO = { F: 'fluoro', Cl: 'chloro', Br: 'bromo', I: 'iodo' };
    const VAL = { C: 4, N: 3, O: 2, S: 2, F: 1, Cl: 1, Br: 1, I: 1, B: 3, Si: 4, Ge: 4, Sn: 4, P: 3, Se: 2 };
    // mononuclear parent hydrides and their substituent prefixes (silane / silyl ...); seniority of the parent atom P > Si > Ge > Sn > B
    const CENTER = { P: ['phosphane', 'phosphanyl'], Si: ['silane', 'silyl'], Ge: ['germane', 'germyl'], Sn: ['stannane', 'stannyl'], B: ['borane', 'boranyl'] };
    const CENTER_ORDER = ['P', 'Si', 'Ge', 'Sn', 'B'];
    const HETERO_ORDER = ['O', 'S', 'N'];                       // seniority for replacement prefixes and numbering
    const REPL = { O: 'oxa', S: 'thia', N: 'aza' };

    /** Brackets nest as ( ), [ ( ) ], { [ ( ) ] }. */
    function wrap(s) {
        if (s.includes('{')) return '(' + s + ')';
        if (s.includes('[') && !/^\w*spiro\[|bicyclo\[/.test(s.replace(/^[\d,-]*/, '')) && /\[[^\]]*\(/.test(s)) return '{' + s + '}';
        if (/\((?![\d.]+\))/.test(s.replace(/(spiro|bicyclo)\[[\d.]+\]/g, ''))) return '[' + s + ']';
        return '(' + s + ')';
    }
    // a substituent needs brackets when it holds locants, is substituted, or starts with something that could be read on
    const SIMPLE = /^(methyl|ethyl|propyl|butyl|pentyl|hexyl|heptyl|octyl|nonyl|decyl|isopropyl|isobutyl|sec-butyl|tert-butyl|vinyl|allyl|ethynyl|phenyl|benzyl|cyclo\w+yl|methoxy|ethoxy|propoxy|isopropoxy|butoxy|tert-butoxy|phenoxy|benzyloxy|hydroxy|amino|nitro|cyano|formyl|carboxy|carbamoyl|acetyl|benzoyl|acetoxy|oxo|fluoro|chloro|bromo|iodo|sulfanyl|sulfamoyl|azido|diazo|carboxylato|sulfonato|isocyanato|isothiocyanato|borono|phosphono|sulfo|selanyl|methylidene|acetamido|benzamido|methoxycarbonyl|ethoxycarbonyl)$/;
    const isSimple = s => SIMPLE.test(s);
    // alphanumerical order: italic and multiplying parts of a simple prefix do not count, those inside a compound one do
    const noStereo = s => s.replace(/\((?:[\dNa-d']+[RSEZrs],?)+\)-/g, '');
    const sortKey = s0 => { const s = noStereo(s0); return sortKey0(s); };
    const sortKey0 = s => (isSimple(s) ? s.replace(/^(tert|sec)-/, '') : s.replace(/^[\[\(\{]+/, '').replace(/^[\d,'a-d]+-/, '').replace(/^(N\d*'*,?)+-/, '').replace(/^[\[\(\{]+/, '').replace(/^(tert|sec)-/, '')).replace(/[^a-z]/gi, '').toLowerCase();
    const cmpLoc = (a, b) => {   // N, N1, N4 before numbers, numbers in order, primes after the plain number
        const nv = x => (x === 'N' ? -1000 : /^N\d/.test(x) ? -1000 + parseFloat(x.slice(1)) + (x.match(/'/g) || []).length * 0.1 : parseFloat(x));
        const na = nv(a), nb = nv(b);
        return na - nb || String(a).length - String(b).length;
    };
    /** "first point of difference" comparison of two locant sets (sorted ascending); shorter loses only after a tie */
    function cmpSet(a, b) {
        for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
        return 0;
    }
    // 3.5 -> 3a, 4.6 -> 4b; 1000 + n -> n' (the second component of a spiro union)
    const lab = n => (n >= 1000 ? lab(n - 1000) + "'" : Number.isInteger(n) ? String(n) : Math.floor(n) + 'abcd'[Math.round((n - Math.floor(n)) * 10) - 5]);
    const labNum = t => { const m = /^(\d+)([a-d]?)$/.exec(String(t)); return Number(m[1]) + (m[2] ? 0.5 + 'abcd'.indexOf(m[2]) / 10 : 0); };
    const elide = (base, next) => (/^[aeiouy]/.test(next) && /e\]?$/.test(base) ? base.replace(/e(\]?)$/, '$1') : base);   // spiro[...-indole] -> spiro[...-indol]-2'-one

    /**
     * Prefixes [{ loc (string or ''), name }] in alphanumerical order with multiplying prefixes:
     * "2,4-dichloro-1-(trifluoromethyl)". Returns the text that goes before the parent name.
     */
    function prefixText(list, omitLocants) {
        const groups = new Map();
        list.forEach(p => { if (!groups.has(p.name)) groups.set(p.name, []); groups.get(p.name).push(p.loc); });
        const out = [...groups.entries()].map(([nm, locs]) => {
            locs.sort(cmpLoc);
            const simple = isSimple(nm) || /^(tri|di)?(fluoro|chloro|bromo|iodo)methyl$/.test(nm) === false && false;
            const k = locs.length, body = k === 1 ? (simple ? nm : wrap(nm)) : (simple ? mult(k) + (/^(tert|sec)-/.test(nm) ? '-' : '') + nm : (MULTC[k] || fail('too many identical groups')) + wrap(nm));
            const single = k === 1 && !simple ? wrap(nm) : body;
            const showLoc = !omitLocants || locs.every(l => /^N\d*'*$/.test(l));   // N-locants are always cited (N-methylaniline)
            return { key: sortKey(nm), text: (showLoc ? locs.join(',') + '-' : '') + (k === 1 ? single : body), nloc: showLoc };
        }).sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
        if (omitLocants) {   // without locants, every prefix after the first is bracketed so it cannot be misread
            return out.map((o, i) => (i && !o.nloc && !/^[\[\(\{]/.test(o.text) ? wrap(o.text) : o.text)).join(out.some(o => o.nloc) ? '-' : '');
        }
        return out.map(o => o.text).join('-');
    }
    const joinPrefix = (pre, base) => (!pre ? base : /^[\d,]/.test(base) || /^N/.test(base) && /^N[,-]/.test(base) ? pre + '-' + base : pre + base);

    // ------------------------------------------------------------------ the molecule
    function analyse(mol) {
        const A = mol.atoms, n0 = A.length;
        if (!n0) fail('Nothing is drawn.');
        // explicit hydrogens become counts on their neighbours
        const keep = A.map(a => a.el !== 'H');
        const idx = []; let k = 0; keep.forEach((v, i) => { idx[i] = v ? k++ : -1; });
        const n = k;
        if (!n) fail('Only hydrogen is drawn.');
        const el = [], hx = new Array(n).fill(0), nb = Array.from({ length: n }, () => []), stereo = [];
        A.forEach((a, i) => { if (keep[i]) el.push(a.el); });
        // 2D positions (y down, as drawn) and wedges for R/S; drawn hydrogens keep their position
        const xy = A.filter((a, i) => keep[i]).map(a => ({ x: Number(a.x) || 0, y: Number(a.y) || 0 })), hasXY = A.some(a => Number.isFinite(a.x) && (a.x || a.y));
        const wedges = [], hpos = Array.from({ length: n }, () => []);
        A.forEach((a, i) => {
            if (!keep[i]) return;
            if (!(a.el in VAL)) fail(/^(He|Ne|Ar|Kr|Xe|Te|As|Sb|Bi|At|Po)$/.test(a.el) ? `${a.el} is outside what the name generator covers (C, H, N, O, S, Se, P, B, Si, Ge, Sn, F, Cl, Br, I).` : `${a.el}: metal complexes and organometallic compounds are not covered (they are named by coordination nomenclature). Salts of simple metal ions are named when the ions are drawn as separate pieces.`);
            if (a.radical) fail('Radicals are not covered.');
        });
        for (const b of mol.bonds) {
            const ia = idx[b.a], ib = idx[b.b];
            if (ia < 0 && ib < 0) continue;
            if (ia < 0 || ib < 0) {
                const hv = ia < 0 ? ib : ia, H = A[ia < 0 ? b.a : b.b];
                hx[hv] += 1;
                hpos[hv].push({ x: Number(H.x) || 0, y: Number(H.y) || 0, z: b.stereo && ia >= 0 ? (b.stereo > 0 ? 1 : -1) : 0 });   // narrow end on the heavy atom
                if (b.stereo) stereo.push(b);
                continue;
            }
            if (!(b.order >= 1 && b.order <= 3)) fail('Aromatic or unusual bond orders: draw alternating single and double bonds.');
            nb[ia].push({ to: ib, o: b.order }); nb[ib].push({ to: ia, o: b.order });
            if (b.stereo) { stereo.push(b); wedges.push({ c: ia, t: ib, z: b.stereo > 0 ? 1 : -1 }); }   // the narrow end (first atom) is the stereocentre
        }
        const charge = A.map(a => a.charge || 0).filter((c, i) => keep[i]);
        const sumO = i => nb[i].reduce((s, x) => s + x.o, 0);
        const h = el.map((e, i) => {
            let v = VAL[e] + (e === 'N' && charge[i] === 1 ? 1 : 0) - ((e === 'O' || e === 'N') && charge[i] === -1 ? 1 : 0);
            if (e === 'S' && sumO(i) > 2) v = sumO(i) <= 4 ? 4 : 6;          // S(IV) / S(VI): sorted out with the groups
            if (e === 'P' && sumO(i) > 3) v = 5;                              // P(V): phosphoryl, phosphonates
            if ((e === 'P' && charge[i] === 1) || (e === 'B' && charge[i] === -1)) v = 4;   // phosphonium, borate
            const left = v - sumO(i) - hx[i];
            if (left < 0) fail(`${e} has too many bonds (or a valence the name generator does not cover).`);
            return left + hx[i];
        });
        // connected?
        const seen = new Set([0]), st = [0];
        while (st.length) { const u = st.pop(); nb[u].forEach(x => { if (!seen.has(x.to)) { seen.add(x.to); st.push(x.to); } }); }
        if (seen.size !== n) fail('The drawing has more than one piece (salts and mixtures are not named).');
        // charges: only nitro ([N+](=O)[O-]) and azido (-N=[N+]=[N-]) groups are allowed
        const azideMid = i => el[i] === 'N' && charge[i] === 1 && nb[i].length === 2 && nb[i].every(x => x.o === 2 && el[x.to] === 'N');
        charge.forEach((q, i) => {
            if (!q) return;
            const nitroN = el[i] === 'N' && q === 1 && nb[i].filter(x => el[x.to] === 'O').length === 2;
            const nitroO = el[i] === 'O' && q === -1 && nb[i].length === 1 && el[nb[i][0].to] === 'N' && charge[nb[i][0].to] === 1;
            const azN = azideMid(i) || (el[i] === 'N' && q === -1 && nb[i].length === 1 && azideMid(nb[i][0].to));
            const diazoN = el[i] === 'N' && q === 1 && nb[i].length === 2 && nb[i].every(x => x.o === 2) && nb[i].some(x => el[x.to] === 'C') && nb[i].some(x => el[x.to] === 'N' && charge[x.to] === -1);
            const diazoT = el[i] === 'N' && q === -1 && nb[i].length === 1 && nb[i][0].o === 2 && el[nb[i][0].to] === 'N' && charge[nb[i][0].to] === 1;
            const ammonium = el[i] === 'N' && q === 1 && nb[i].every(x => !charge[x.to]) && nb[i].filter(x => x.o === 2).length <= 1;   // aminium, pyridinium, iminium
            const onium = (el[i] === 'P' && q === 1 || el[i] === 'B' && q === -1) && nb[i].every(x => x.o === 1);
            const oxide = el[i] === 'O' && q === -1 && nb[i].length === 1 && nb[i][0].o === 1 && /^(C|S)$/.test(el[nb[i][0].to]);   // carboxylate, alkoxide, sulfonate
            if (!nitroN && !nitroO && !azN && !diazoN && !diazoT && !ammonium && !onium && !oxide) fail('These charged atoms are not covered (covered: nitro, azido, diazo, ammonium, pyridinium-type, phosphonium, borate, carboxylate, sulfonate, alkoxide).');
        });
        {   // a zwitterion (inner salt) is not named here
            const pos = charge.some((q, i) => q > 0 && !(el[i] === 'N' && nb[i].some(x => charge[x.to] < 0))), neg = charge.some((q, i) => q < 0 && !nb[i].some(x => charge[x.to] > 0));
            if (pos && neg) fail('Zwitterions (inner salts) are not covered.');
        }
        const M = { n, el, h, nb, charge, stereo: stereo.length > 0, xy, hasXY, wedges, hpos };
        M.noxide = []; A.forEach((a, i) => { if (keep[i] && a._noxide) M.noxide.push(idx[i]); });
        M.ord = (i, j) => { const x = nb[i].find(y => y.to === j); return x ? x.o : 0; };
        M.deg = i => nb[i].length;
        rings(M);
        groups(M);
        stereochem(M);
        return M;
    }

    // ------------------------------------------------------------------ rings: blocks, systems, aromaticity
    function rings(M) {
        const { n, nb } = M;
        // biconnected components (Tarjan) -> blocks with a cycle
        const disc = new Array(n).fill(-1), low = new Array(n).fill(0), stack = [], blocks = [];
        let t = 0;
        const dfs = (u, pe) => {
            disc[u] = low[u] = t++;
            for (const { to: v } of nb[u]) {
                if (v === pe) continue;
                if (disc[v] < 0) {
                    stack.push([u, v]); dfs(v, u); low[u] = Math.min(low[u], low[v]);
                    if (low[v] >= disc[u]) {
                        const edges = []; let e;
                        do { e = stack.pop(); edges.push(e); } while (!(e[0] === u && e[1] === v));
                        const at = new Set(); edges.forEach(([a, b]) => { at.add(a); at.add(b); });
                        if (edges.length >= at.size) blocks.push({ atoms: at, edges });
                    }
                } else if (disc[v] < disc[u]) { stack.push([u, v]); low[u] = Math.min(low[u], disc[v]); }
            }
        };
        if (n > 400) fail('The structure is too large.');
        dfs(0, -1);
        M.inRing = new Array(n).fill(false);
        blocks.forEach(b => b.atoms.forEach(a => { M.inRing[a] = true; }));
        // ring systems: blocks joined at shared (spiro) atoms
        const sysOf = new Array(n).fill(-1), systems = [];
        blocks.forEach(b => {
            const touch = new Set([...b.atoms].map(a => sysOf[a]).filter(s => s >= 0));
            let s;
            if (!touch.size) { s = systems.length; systems.push({ blocks: [], atoms: new Set() }); }
            else {
                const ids = [...touch]; s = ids[0];
                ids.slice(1).forEach(o => { systems[o].blocks.forEach(x => systems[s].blocks.push(x)); systems[o].atoms.forEach(a => { systems[s].atoms.add(a); sysOf[a] = s; }); systems[o].dead = true; });
            }
            systems[s].blocks.push(b); b.atoms.forEach(a => { systems[s].atoms.add(a); sysOf[a] = s; });
        });
        M.systems = systems.filter(s => !s.dead).map((s, i) => { s.id = i; s.atoms.forEach(a => { sysOf[a] = i; }); return s; });
        M.sysOf = sysOf;
        M.systems.forEach(s => classify(M, s));
    }
    function cycleOrder(M, atoms) {   // atoms of a simple cycle in ring order
        const set = new Set(atoms), start = atoms[0], out = [start];
        let prev = -1, cur = start;
        while (true) {
            const nx = M.nb[cur].map(x => x.to).find(v => set.has(v) && v !== prev && (out.length < 2 || v !== out[out.length - 2]) && !out.includes(v));
            if (nx === undefined) break;
            out.push(nx); prev = cur; cur = nx;
        }
        if (out.length !== atoms.length) fail('Ring perception failed.');
        return out;
    }
    function classify(M, s) {
        const cyc = b => b.edges.length - b.atoms.size + 1;
        if (s.blocks.length === 1 && cyc(s.blocks[0]) === 1) {
            s.type = 'mono'; s.cycle = cycleOrder(M, [...s.atoms]);
            s.arom = aromatic(M, s.cycle);
        } else if (s.blocks.length === 2 && s.blocks.every(b => cyc(b) === 1)) {
            const shared = [...s.blocks[0].atoms].filter(a => s.blocks[1].atoms.has(a));
            if (shared.length !== 1) fail('This ring system is not covered.');
            s.type = 'spiro'; s.spiro = shared[0];
            s.cycles = s.blocks.map(b => { const c = cycleOrder(M, [...b.atoms]); const i = c.indexOf(shared[0]); return c.slice(i).concat(c.slice(0, i)); });
            if (s.cycles.some(c => aromatic(M, c))) fail('Spiro compounds with an aromatic ring are not covered.');
        } else if (s.blocks.length === 2 && s.blocks.map(cyc).sort().join() === '1,2') {
            // spiro union of a monocycle and an ortho-fused bicycle: spiro[cyclopentane-1,3'-indole]
            const small = s.blocks.find(b => cyc(b) === 1), big = s.blocks.find(b => cyc(b) === 2);
            const shared = [...small.atoms].filter(a => big.atoms.has(a));
            if (shared.length !== 1) fail('This ring system is not covered.');
            const sa = { blocks: [small], atoms: small.atoms }, sb = { blocks: [big], atoms: big.atoms };
            classify(M, sa); classify(M, sb);
            if (sa.type !== 'mono' || sa.arom || sb.type !== 'fused') fail('Spiro compounds of these rings are not covered (covered: a saturated monocycle spiro-fused to indole, indene, benzofuran, chromene and similar fused bicycles).');
            if (sa.cycle.some((a, i) => M.ord(a, sa.cycle[(i + 1) % sa.cycle.length]) > 1)) fail('Spiro compounds with an unsaturated monocycle on a fused ring are not covered.');
            s.type = 'spirounion'; s.A = sa; s.B = sb; s.spiro = shared[0];
        } else if (s.blocks.length === 1 && cyc(s.blocks[0]) === 2) {
            s.type = 'bicyclo';
            const at = [...s.atoms], deg = a => M.nb[a].filter(x => s.atoms.has(x.to)).length;
            const heads = at.filter(a => deg(a) === 3);
            if (heads.length !== 2) fail('This ring system is not covered.');
            s.heads = heads;
            // the three bridges between the bridgeheads
            const bridges = [];
            M.nb[heads[0]].forEach(({ to }) => {
                if (!s.atoms.has(to)) return;
                if (to === heads[1]) { bridges.push([]); return; }
                const path = [to]; let prev = heads[0], cur = to;
                while (cur !== heads[1]) {
                    const nx = M.nb[cur].map(x => x.to).find(v => s.atoms.has(v) && v !== prev);
                    path.push(nx); prev = cur; cur = nx;
                }
                path.pop(); bridges.push(path);
            });
            if (bridges.length !== 3) fail('This ring system is not covered.');
            s.bridges = bridges;
            const smallest = bridges.slice().sort((a, b) => a.length - b.length);
            const ringA = [heads[0], ...smallest[0], heads[1], ...smallest[1].slice().reverse()], ringB = [heads[0], ...smallest[0], heads[1], ...smallest[2].slice().reverse()];
            // ortho-fused (the bridgeheads are bonded): a fusion name such as naphthalene, 1H-indole, 2,3-dihydro-1H-indene
            if (!smallest[0].length) {
                const per = [heads[0], ...smallest[1], heads[1], ...smallest[2].slice().reverse()];
                const fm = fusedMatches(M, per, heads[0], heads[1]);
                if (fm.length) { s.type = 'fused'; s.fused = fm; return; }
                const tm = [].concat(...T2.map(T => templateMatches(M, [...s.atoms], T)));
                if (tm.length) { s.type = 'fused'; s.fused = tm; return; }
            }
            if (aromatic(M, ringA) || aromatic(M, ringB)) fail('This fused ring system is not covered yet (covered: naphthalene, quinoline, isoquinoline, quinoxaline, quinazoline, indole, indene, benzofuran, benzothiophene, benzimidazole, indazole, benzoxazole, benzothiazole, 1,3-benzodioxole, chromene and their hydro forms).');
        } else if (s.blocks.length === 1 && cyc(s.blocks[0]) === 3) {
            const at = [...s.atoms], fm = [].concat(...T3.map(T => templateMatches(M, at, T)));
            if (!fm.length) fail('This three-ring system is not covered (covered: carbazole, fluorene, anthracene, phenanthrene, acridine, phenanthridine, dibenzofuran, dibenzothiophene, xanthene, thioxanthene, phenothiazine, phenoxazine, phenazine, adamantane and their hydro forms).');
            s.type = 'fused'; s.fused = fm;
        } else if (s.blocks.length === 1 && cyc(s.blocks[0]) === 4) {
            const at = [...s.atoms], fm = [].concat(...T4.map(T => templateMatches(M, at, T)));
            if (!fm.length) fail('This four-ring system is not covered (covered: pyrene, chrysene, triphenylene, tetracene and their hydro forms; steroids are named by steroid nomenclature, which is not covered).');
            s.type = 'fused'; s.fused = fm;
        } else fail('Ring systems with five or more rings, and steroids, are not covered.');
    }
    /** Hückel test of one Kekulé ring (5- and 6-membered). */
    function aromatic(M, cyc) {
        if (cyc.length < 5 || cyc.length > 6) return false;
        let e = 0;
        for (let k = 0; k < cyc.length; k++) {
            const a = cyc[k], prev = cyc[(k + cyc.length - 1) % cyc.length], next = cyc[(k + 1) % cyc.length];
            const inDouble = M.ord(a, prev) === 2 || M.ord(a, next) === 2;
            const exoDouble = M.nb[a].some(x => x.o === 2 && x.to !== prev && x.to !== next);
            if (inDouble) { e += 1; continue; }
            if (exoDouble) return false;
            const el = M.el[a];
            if ((el === 'N' && M.deg(a) + M.h[a] === 3) || ((el === 'O' || el === 'S') && M.deg(a) === 2)) { e += 2; continue; }
            return false;
        }
        return e % 4 === 2;
    }

    function ringBond(M, i, j) {
        const s = M.systems[M.sysOf[i]];
        return !!s && s.blocks.some(b => b.atoms.has(i) && b.atoms.has(j));
    }
    // ------------------------------------------------------------------ stereochemistry: CIP priorities, R/S, E/Z
    const ZNUM = { H: 1, B: 5, C: 6, N: 7, O: 8, F: 9, Si: 14, P: 15, S: 16, Cl: 17, Ge: 32, Se: 34, Br: 35, Sn: 50, I: 53 };
    /**
     * Hierarchical digraph of the CIP rules 1a/1b: a node is an atom reached along a path; multiple bonds and ring
     * closures give duplicate atoms (whose own substituents are phantom atoms, Z = 0). Ligands are compared sphere by
     * sphere, the atoms of each sphere in the order of their branches.
     */
    function cip(M) {
        let budget = 300000;
        const node = (a, parent, path, dup) => ({ a, z: a < 0 ? (a === -1 ? 1 : 0) : ZNUM[M.el[a]], parent, path, dup });
        const kids = n => {
            if (n.kids) return n.kids;
            if (--budget < 0) throw new NoName('stereo-budget');
            const out = [];
            if (n.a < 0) { n.kids = out; return out; }
            if (n.dup) { for (let k = 0; k < 3; k++) out.push(node(-2, n.a, n.path, true)); n.kids = out; return out; }
            const path = new Set(n.path); path.add(n.a);
            for (const x of M.nb[n.a]) {
                if (x.to === n.parent) { for (let k = 1; k < x.o; k++) out.push(node(x.to, n.a, path, true)); continue; }
                out.push(n.path.has(x.to) ? node(x.to, n.a, path, true) : node(x.to, n.a, path, false));
                for (let k = 1; k < x.o; k++) out.push(node(x.to, n.a, path, true));
            }
            for (let k = 0; k < M.h[n.a]; k++) out.push(node(-1, n.a, path, false));
            out.sort((p, q) => cmp(q, p));
            n.kids = out;
            return out;
        };
        // > 0 when A has priority over B
        function cmp(A, B) {
            if (A.z !== B.z) return A.z - B.z;
            let la = [A], lb = [B];
            for (let d = 0; d < 40; d++) {
                const ca = [].concat(...la.map(kids)), cb = [].concat(...lb.map(kids));
                const L = Math.max(ca.length, cb.length);
                for (let i = 0; i < L; i++) {
                    const za = i < ca.length ? ca[i].z : -1, zb = i < cb.length ? cb[i].z : -1;
                    if (za !== zb) return za - zb;
                }
                if (!ca.length) return 0;
                la = ca; lb = cb;
            }
            return 0;
        }
        /** Ligands of atom c (as seen from c, optionally leaving out atom skip), highest priority first; null on a tie. */
        function ranked(c, skip) {
            const root = new Set([c]);
            const L = [];
            for (const x of M.nb[c]) { if (x.to === skip) continue; L.push({ to: x.to, n: node(x.to, c, root, false) }); }
            for (let k = 0; k < M.h[c]; k++) L.push({ to: -1, n: node(-1, c, root, false) });
            L.sort((p, q) => cmp(q.n, p.n));
            for (let i = 0; i + 1 < L.length; i++) if (cmp(L[i].n, L[i + 1].n) === 0) return null;
            return L;
        }
        /** As ranked(), but ties are returned: { L, ties: [index of the first of each tied pair] } */
        function rankedTies(c) {
            const root = new Set([c]), L = [];
            for (const x of M.nb[c]) L.push({ to: x.to, n: node(x.to, c, root, false) });
            for (let k = 0; k < M.h[c]; k++) L.push({ to: -1, n: node(-1, c, root, false) });
            L.sort((p, q) => cmp(q.n, p.n));
            const ties = []; for (let i = 0; i + 1 < L.length; i++) if (cmp(L[i].n, L[i + 1].n) === 0) ties.push(i);
            return { L, ties };
        }
        /**
         * Ligands of atom d as a node of the digraph rooted elsewhere (CIP auxiliary descriptor): the ligand back towards
         * the root is explored from d alone, the others continue the root's path (so reaching the root is a duplicate).
         */
        function rankedInBranch(d, parent, path) {
            const p = new Set(path), L = [];
            for (const x of M.nb[d]) L.push({ to: x.to, n: x.to === parent ? node(x.to, d, new Set([d]), false) : node(x.to, d, p, p.has(x.to)) });
            for (let k = 0; k < M.h[d]; k++) L.push({ to: -1, n: node(-1, d, p, false) });
            L.sort((a, b) => cmp(b.n, a.n));
            for (let i = 0; i + 1 < L.length; i++) if (cmp(L[i].n, L[i + 1].n) === 0) return null;
            return L;
        }
        return { ranked, rankedTies, rankedInBranch };
    }
    function stereochem(M) {
        M.rs = new Map(); M.ez = new Map(); M.stereoNotes = [];
        if (!M.hasXY) return;
        let C;
        try { C = cip(M); } catch (e) { return; }
        const unit = (dx, dy) => { const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
        /** 'R' or 'S' of centre c for ligands (atom indices, -1 = implicit H) in falling priority; null when flat */
        function hand(c, tos) {
            const vec = to => {
                if (to >= 0) {
                    const [ux, uy] = unit(M.xy[to].x - M.xy[c].x, M.xy[to].y - M.xy[c].y);
                    const w = M.wedges.find(q => q.c === c && q.t === to);
                    return [ux, -uy, w ? 0.9 * w.z : 0];
                }
                const p = M.hpos[c][0];
                if (p) { const [ux, uy] = unit(p.x - M.xy[c].x, p.y - M.xy[c].y); return [ux, -uy, 0.9 * p.z]; }
                return null;
            };
            const V = tos.map(vec);
            const miss = V.findIndex(v => !v);
            if (miss >= 0) { const s = [0, 0, 0]; V.forEach(v => { if (v) { s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; } }); V[miss] = [-s[0], -s[1], -s[2]]; }
            const [a, b, cc, d] = V, sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
            const u = sub(a, d), v = sub(b, d), w = sub(cc, d);
            const det = u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0]);
            if (Math.abs(det) < 1e-6) return null;
            return det < 0 ? 'R' : 'S';
        }
        // E/Z of C=C double bonds outside small rings (first: the r/s test below looks at them)
        for (let a = 0; a < M.n; a++) for (const x of M.nb[a]) {
            const b = x.to;
            if (x.o !== 2 || b < a || M.el[a] !== 'C' || M.el[b] !== 'C') continue;
            if (M.inRing[a] && M.inRing[b] && M.sysOf[a] === M.sysOf[b] && smallRingBond(M, a, b)) continue;
            if (M.deg(a) + M.h[a] !== 3 || M.deg(b) + M.h[b] !== 3) continue;
            let Ra, Rb;
            try { Ra = C.ranked(a, b); Rb = C.ranked(b, a); } catch (e) { continue; }
            if (!Ra || !Rb) continue;
            const side = (p, q, r) => (M.xy[q].x - M.xy[p].x) * (M.xy[r].y - M.xy[p].y) - (M.xy[q].y - M.xy[p].y) * (M.xy[r].x - M.xy[p].x);
            // the top ligand at each end (an implicit H lies opposite the other ligand)
            const s1 = Ra[0].to >= 0 ? side(a, b, Ra[0].to) : -side(a, b, Ra[1].to), s2 = Rb[0].to >= 0 ? side(a, b, Rb[0].to) : -side(a, b, Rb[1].to);
            if (Math.abs(s1) < 1e-3 || Math.abs(s2) < 1e-3) continue;
            M.ez.set(a + '-' + b, Math.sign(s1) === Math.sign(s2) ? 'Z' : 'E');
        }
        let undefinedCentres = 0, unexpressed = 0, cage = 0;
        const wedgedAt = c => M.wedges.some(w => w.c === c) || M.hpos[c].some(p => p.z);
        for (let c = 0; c < M.n; c++) {
            // tetrahedral carbon with four different ligands
            if (M.el[c] !== 'C' || M.deg(c) + M.h[c] !== 4 || M.h[c] > 1 || M.nb[c].some(x => x.o !== 1)) { if (wedgedAt(c) && M.el[c] !== 'C') unexpressed++; continue; }
            // in a cage (adamantane) the 2D wedges do not define R/S reliably
            const sys = M.inRing[c] ? M.systems[M.sysOf[c]] : null;
            if (sys && sys.type === 'fused' && sys.fused[0] && sys.fused[0].kind === 'cage') { if (wedgedAt(c)) cage++; continue; }
            let R;
            try { R = C.ranked(c, -1); } catch (e) { M.stereoNotes.push('The R/S of a stereocentre could not be worked out.'); continue; }
            // ligands that differ only in their own stereochemistry: cis/trans on a ring gives pseudo-asymmetric r/s
            if (!R) { if (wedgedAt(c)) { if (!pseudo(c)) unexpressed++; } continue; }
            const wedged = wedgedAt(c);
            if (!wedged) { undefinedCentres++; continue; }
            // 3D-ish vectors from the drawing: y up, wedge +z, hash -z
            const vec = to => {
                if (to >= 0) {
                    const [ux, uy] = unit(M.xy[to].x - M.xy[c].x, M.xy[to].y - M.xy[c].y);
                    const w = M.wedges.find(q => q.c === c && q.t === to);
                    return [ux, -uy, w ? 0.9 * w.z : 0];
                }
                const p = M.hpos[c][0];
                if (p) { const [ux, uy] = unit(p.x - M.xy[c].x, p.y - M.xy[c].y); return [ux, -uy, 0.9 * p.z]; }
                return null;   // implicit H: opposite the other three
            };
            const V = R.map(l => vec(l.to));
            const miss = V.findIndex(v => !v);
            if (miss >= 0) { const s = [0, 0, 0]; V.forEach(v => { if (v) { s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; } }); V[miss] = [-s[0], -s[1], -s[2]]; }
            const [a, b, cc, d] = V, sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
            const u = sub(a, d), v = sub(b, d), w = sub(cc, d);
            const det = u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0]);
            if (Math.abs(det) < 1e-6) { M.stereoNotes.push('A wedged stereocentre is drawn so that R/S is ambiguous: redraw its bonds.'); continue; }
            M.rs.set(c, det < 0 ? 'R' : 'S');
        }
        /**
         * r/s of a ring atom c whose two ring branches tie under rule 1 and meet at the opposite ring atom d (1,4 in a
         * six-membered ring, 1,3 in a four-membered ring ...). CIP rule 5: the branch in which d is R ranks above the
         * branch in which d is S; d's own ring ligands are then ordered with the one on that branch's side first.
         */
        function pseudo(c) {
            const sys = M.inRing[c] ? M.systems[M.sysOf[c]] : null;
            if (!sys || sys.type !== 'mono' || sys.cycle.length % 2) return false;
            const cyc = sys.cycle, n = cyc.length, i = cyc.indexOf(c), d = cyc[(i + n / 2) % n];
            const T = C.rankedTies(c), U = C.rankedTies(d);
            if (T.ties.length !== 1 || U.ties.length !== 1 || !wedgedAt(d)) return false;
            const tc = T.ties[0], td = U.ties[0], ringNb = a => M.nb[a].filter(x => cyc.includes(x.to)).map(x => x.to);
            // more stereo in the partner's substituents or elsewhere on the ring: CIP rule 4 decides, not covered
            const seen = new Set(cyc), st = M.nb[d].filter(x => !seen.has(x.to)).map(x => x.to);
            const ezAt = u => [...M.ez.keys()].some(k => k.split('-').map(Number).includes(u));
            const more = cyc.some(a => a !== c && a !== d && (wedgedAt(a) || ezAt(a)));
            let extra = more;
            while (st.length && !extra) { const u = st.pop(); if (seen.has(u)) continue; seen.add(u); if (wedgedAt(u) || ezAt(u)) extra = true; M.nb[u].forEach(x => { if (!seen.has(x.to)) st.push(x.to); }); }
            if (extra) return false;
            const [a1, b1] = [T.L[tc].to, T.L[tc + 1].to], [p1, p2] = ringNb(d);
            if (!ringNb(c).includes(a1) || !ringNb(c).includes(b1)) return false;
            if (!(ringNb(d).includes(U.L[td].to) && ringNb(d).includes(U.L[td + 1].to))) return false;
            // the path c -> a1 -> ... -> d, and d's ligands ranked as a node of that branch
            const path = [c]; { let pv = c, cur = a1; while (cur !== d) { path.push(cur); const nx = ringNb(cur).find(x => x !== pv); pv = cur; cur = nx; } }
            const RA = C.rankedInBranch(d, path[path.length - 1], path.concat([d]));
            if (!RA) return false;
            const dA = hand(d, RA.map(l => l.to));
            if (!dA) return false;
            void p1; void p2;
            const withOrder = (L, t, first, second) => L.map((l, k) => (k === t ? first : k === t + 1 ? second : l.to));
            const [hi, lo] = dA === 'R' ? [a1, b1] : [b1, a1];
            const h = hand(c, withOrder(T.L, tc, hi, lo));
            if (!h) return false;
            M.rs.set(c, h.toLowerCase());
            return true;
        }
        if (unexpressed) M.stereoNotes.push('Some of the drawn stereochemistry (for example cis/trans across a ring, or axial chirality) cannot be expressed as R/S here and is missing from the name: add it yourself.');
        if (cage) M.stereoNotes.push('R/S is not given for positions of the adamantane cage: add it yourself.');
        if (undefinedCentres && M.rs.size) M.stereoNotes.push('Stereocentres without a wedged or hashed bond are left unspecified.');
        else if (undefinedCentres) M.stereoNotes.push(`${undefinedCentres} stereocentre${undefinedCentres > 1 ? 's' : ''}: draw wedged or hashed bonds to get R/S in the name.`);
    }

    function smallRingBond(M, a, b) {
        const s = M.systems[M.sysOf[a]];
        if (!s) return false;
        if (s.type === 'mono') return s.cycle.length < 8;
        return true;
    }

    // ------------------------------------------------------------------ characteristic groups
    // seniority of the principal group (lower = more senior)
    const SEN = { carboxylate: 0.1, sulfanion: 0.2, olate: 0.3, ium: 0.6, aminium: 0.7, acid: 1, sulfacid: 1.5, ester: 2, thioester: 2.05, sulfester: 2.2, acidhalide: 2.5, sulfhalide: 2.6, amide: 3, thioamide: 3.05, hydrazide: 3.1, amidine: 3.15, sulfonamide: 3.5, sulfonohydrazide: 3.55, sulfinamide: 3.6, nitrile: 4, thione: 6.1, imine: 9.5, aldehyde: 5, ketone: 6, alcohol: 7, thiol: 8, amine: 9 };
    function groups(M) {
        const { n, el, h, nb } = M, fg = [], role = new Array(n).fill(null);
        const exoO2 = c => nb[c].find(x => x.o === 2 && el[x.to] === 'O' && M.deg(x.to) === 1);
        M.anh = []; M.carb = []; M.ureas = []; M.guan = [];
        const ureas = M.ureas, guan = M.guan;
        // sulfonyl R-S(=O)2-X and sulfinyl R-S(=O)-X groups outside rings
        const sulfonyl = M.sulfonyl = new Set(), sulfinyl = M.sulfinyl = new Set(), sfg = [];
        for (let i = 0; i < n; i++) {
            if (el[i] !== 'S' || M.inRing[i]) continue;
            const dbl = nb[i].filter(x => x.o === 2), sgl = nb[i].filter(x => x.o === 1);
            if (!dbl.length || dbl.some(x => el[x.to] !== 'O')) continue;          // S=C: thioketones, isothiocyanates (below)
            if (!dbl.every(x => M.deg(x.to) === 1) || dbl.length > 2 || sgl.length !== 2 || h[i]) fail('This S(IV)/S(VI) group is not covered.');
            const kind = dbl.length === 2 ? 'sulfon' : 'sulfin';
            if (sgl.some(x => el[x.to] === 'S')) fail('S-S bonded sulfonyl groups are not covered.');
            const het = sgl.filter(x => el[x.to] !== 'C');
            if (het.length === 2) fail('Sulfamides, sulfates, sulfuric and sulfamic acid derivatives are not covered.');
            if (het.length && !/^(N|O|F|Cl|Br|I)$/.test(el[het[0].to])) fail('This sulfonyl group is not covered.');
            const X = sgl.find(x => el[x.to] === 'C').to, Y = het.length ? het[0].to : null;
            (kind === 'sulfon' ? sulfonyl : sulfinyl).add(i); dbl.forEach(x => { role[x.to] = 'fg'; });
            if (Y === null) continue;
            const atoms = dbl.map(x => x.to);
            if (HALO[el[Y]]) {
                if (kind !== 'sulfon') fail('Sulfinyl halides are not covered.');
                sfg.push({ type: 'sulfhalide', C: i, X, hal: Y, atoms: atoms.concat([Y]) }); role[Y] = 'fg'; role[i] = 'acylS';
            } else if (el[Y] === 'O') {
                if (M.inRing[Y]) fail('Cyclic sulfonate esters (sultones) are not covered.');
                const R = nb[Y].find(x => x.to !== i);
                if (kind !== 'sulfon') fail('Sulfinic acids and their esters are not covered.');
                if (M.charge[Y] === -1) { sfg.push({ type: 'sulfanion', C: i, X, atoms: atoms.concat([Y]) }); role[Y] = 'fg'; role[i] = 'acylS'; }
                else if (!R) { sfg.push({ type: 'sulfacid', C: i, X, atoms: atoms.concat([Y]) }); role[Y] = 'fg'; role[i] = 'acylS'; }
                else if (el[R.to] === 'C') sfg.push({ type: 'sulfester', C: i, X, O2: Y, R: R.to, atoms: atoms.concat([Y]) });
                else if (el[R.to] === 'S') { if (!M.anh.some(a => a.O === Y)) M.anh.push({ O: Y, A: i, B: R.to, sulf: true }); role[Y] = 'fg'; role[i] = 'anhS'; }
                else fail('This sulfonate is not covered.');
            }
        }
        const sulfonylNb = i => nb[i].some(x => sulfonyl.has(x.to) || sulfinyl.has(x.to));
        // isocyanates and isothiocyanates R-N=C=O / R-N=C=S
        const iso = M.iso = new Map();
        for (let c = 0; c < n; c++) {
            if (el[c] !== 'C' || M.inRing[c] || nb[c].length !== 2 || !nb[c].every(x => x.o === 2)) continue;
            const N = nb[c].find(x => el[x.to] === 'N'), Z = nb[c].find(x => (el[x.to] === 'O' || el[x.to] === 'S') && M.deg(x.to) === 1);
            if (!N || !Z || M.inRing[N.to]) continue;
            iso.set(N.to, el[Z.to] === 'O' ? 'isocyanato' : 'isothiocyanato'); role[c] = 'isoC'; role[Z.to] = 'fg';
        }
        // azides R-N=[N+]=[N-]
        const azide = M.azide = new Set();
        for (let i = 0; i < n; i++) if (el[i] === 'N' && M.charge[i] === 1 && nb[i].length === 2 && nb[i].every(x => x.o === 2 && el[x.to] === 'N')) {
            const [p1, p2] = nb[i].map(x => x.to), term = M.charge[p1] === -1 ? p1 : p2, first = term === p1 ? p2 : p1;
            if (M.charge[first] || nb[first].length !== 2) fail('This azide is not covered.');
            azide.add(first); role[i] = role[term] = 'fg';
        }
        // diazo groups C=[N+]=[N-]
        const diazo = M.diazo = new Set();
        for (let i = 0; i < n; i++) if (el[i] === 'N' && M.charge[i] === 1 && nb[i].length === 2 && nb[i].every(x => x.o === 2)) {
            const t = nb[i].find(x => el[x.to] === 'N' && M.charge[x.to] === -1 && nb[x.to].length === 1);
            if (t && nb[i].some(x => el[x.to] === 'C')) { diazo.add(i); role[i] = role[t.to] = 'fg'; }
        }
        const okHetero = new Set(['B', 'Si', 'Ge', 'Sn', 'P']);
        const nNeutral = j => el[j] === 'N' && !M.charge[j] && !azide.has(j);
        for (let i = 0; i < n; i++) {
            const e = el[i];
            if (e === 'S' && (sulfonyl.has(i) || sulfinyl.has(i))) continue;
            if (e === 'S' && role[i] === 'fg') continue;                       // isothiocyanate S
            if (e === 'S' && nb[i].length === 1 && nb[i][0].o === 2 && el[nb[i][0].to] === 'C') continue;   // C=S: thiones, thioamides, thioureas
            if (e === 'S' || e === 'Se') {
                const exo = nb[i].filter(x => x.o === 2 && el[x.to] === 'O' && M.deg(x.to) === 1);
                if (e === 'S' && M.inRing[i] && exo.length && M.systems[M.sysOf[i]].type === 'mono' && nb[i].filter(x => x.o === 1).length === 2) {
                    exo.forEach(x => { fg.push({ type: 'ketone', C: i, X: i, atoms: [x.to] }); role[x.to] = 'fg'; });   // 1λ6-thiolane-1,1-dione
                    continue;
                }
                if (nb[i].some(x => x.o > 1 && !(M.inRing[i] && M.inRing[x.to])) || M.deg(i) + h[i] !== 2) fail(`This ${e === 'S' ? 'sulfur' : 'selenium'} group is not covered.`);
                if (nb[i].some(x => el[x.to] !== 'C' && !(M.inRing[i] && M.inRing[x.to] && ringBond(M, i, x.to)) && !(e === 'S' && el[x.to] === 'C'))) fail(`${e} bonded to N, O, S or halogen outside a ring is not covered.`);
            }
            if (okHetero.has(e)) {
                if (M.charge[i] && !(e === 'P' && M.charge[i] === 1) && !(e === 'B' && M.charge[i] === -1)) fail('Charged B, Si, Ge or Sn atoms are not covered.');
                if (e !== 'P' && nb[i].some(x => x.o > 1)) fail('Double bonds to B, Si, Ge or Sn are not covered.');
                if (e === 'P' && nb[i].some(x => x.o > 1 && !(el[x.to] === 'O' && M.deg(x.to) === 1 && x.o === 2))) fail('P=S, P=N and P=C groups are not covered.');
                if (M.inRing[i] && M.systems[M.sysOf[i]].type !== 'mono') fail('Fused, spiro and bridged rings containing B, Si, Ge, Sn or P are not covered.');
                nb[i].forEach(x => { if (x.o === 2) role[x.to] = 'fg'; });
            }
            if (e === 'N' && M.charge[i] === 1 && !azide.has(i) && !diazo.has(i) && !nb[i].some(x => M.charge[x.to] === -1) && nb[i].some(x => x.o === 2) && !M.inRing[i]) fail('Iminium ions are not covered.');
            if (e === 'N' && !M.charge[i] && !azide.has(i)) {
                const sameRing = j => M.inRing[i] && M.inRing[j] && M.sysOf[i] === M.sysOf[j] && ringBond(M, i, j);
                // N-O: alkoxyamines, oximes, Weinreb amides, hydroxamic acids (single bonds only)
                const nO = j => el[j] === 'O' && !M.charge[j] && !M.inRing[j] && M.ord(i, j) === 1 && nb[j].every(y => y.to === i || el[y.to] === 'C');
                if (nb[i].some(x => ((el[x.to] === 'N' && !nNeutral(x.to)) || (el[x.to] === 'O' && !nO(x.to)) || (el[x.to] === 'S' && !sulfonyl.has(x.to) && !sulfinyl.has(x.to)) || HALO[el[x.to]]) && !sameRing(x.to))) fail('N-halogen, N-nitroso, N-S and these N-O / N-N groups outside a ring are not covered.');
                if (nb[i].some(x => el[x.to] === 'N' && x.o === 2 && (M.inRing[i] || M.inRing[x.to]))) fail('Ring N=N bonds to an outside N are not covered.');
            }
            if (e === 'O' && nb[i].some(x => el[x.to] === 'O')) fail('Peroxides are not covered.');
            if (e === 'O' && !M.charge[i] && nb[i].some(x => el[x.to] !== 'C' && !sulfonyl.has(x.to) && !(el[x.to] === 'S' && x.o === 2 && M.inRing[x.to]) && !sulfinyl.has(x.to) && !okHetero.has(el[x.to]) && !(el[x.to] === 'N' && (M.charge[x.to] === 1 || (!M.inRing[x.to] && !M.charge[x.to] && M.ord(i, x.to) === 1))) && !(M.inRing[i] && M.inRing[x.to] && M.sysOf[i] === M.sysOf[x.to] && ringBond(M, i, x.to)))) fail('N-acyloxy, ring N-O and other O-N or O-S groups outside a ring are not covered.');
        }
        const isAcylC = a => el[a] === 'C' && !M.inRing[a] && nb[a].some(y => y.o === 2 && (el[y.to] === 'O' || el[y.to] === 'S') && M.deg(y.to) === 1);
        for (let c = 0; c < n; c++) {
            if (el[c] !== 'C' || role[c] === 'isoC') continue;
            const trip = nb[c].find(x => x.o === 3 && el[x.to] === 'N');
            if (trip) {
                if (M.deg(trip.to) !== 1) fail('Isocyanides and similar groups are not covered.');
                const other = nb[c].filter(x => x.to !== trip.to);
                if (other.length !== 1) fail('HCN is not covered.');
                fg.push({ type: 'nitrile', C: c, X: other[0].to, atoms: [trip.to] }); role[c] = 'nitrileC'; role[trip.to] = 'fg';
                continue;
            }
            if (nb[c].some(x => x.o === 2 && diazo.has(x.to))) continue;                 // C=[N+]=[N-]: a diazo prefix
            const dO = exoO2(c);
            const dS = nb[c].find(x => x.o === 2 && el[x.to] === 'S' && M.deg(x.to) === 1);
            const dN = nb[c].find(x => x.o === 2 && el[x.to] === 'N' && !M.inRing[x.to] && !M.charge[x.to] && !iso.has(x.to));
            if (dS && !dO) {
                // thiones, thioamides, thioureas
                const S = dS.to, others = nb[c].filter(x => x.to !== S);
                role[S] = 'fg';
                if (M.inRing[c]) { fg.push({ type: 'thione', C: c, X: c, atoms: [S] }); continue; }
                if (others.some(x => x.o !== 1)) fail('Thioketenes are not covered.');
                if (others.some(x => el[x.to] !== 'N' && el[x.to] !== 'C')) fail('Thionoesters, dithioesters, thiocarbonates and thioacyl halides are not covered.');
                const ns = others.filter(x => el[x.to] === 'N').map(x => x.to), cs = others.filter(x => el[x.to] === 'C').map(x => x.to);
                if (ns.length === 2) {
                    if (ns.some(a => M.inRing[a])) { fg.push({ type: 'thione', C: c, X: c, atoms: [S] }); continue; }
                    ureas.push({ C: c, O: S, N: ns, thio: true }); role[c] = 'ureaC'; ns.forEach(a => { role[a] = 'ureaN'; }); continue;
                }
                if (ns.length === 1) {
                    if (!cs.length) fail('Thioformamides are not covered.');
                    if (M.inRing[ns[0]]) { fg.push({ type: 'thione', C: c, X: c, atoms: [S] }); continue; }
                    fg.push({ type: 'thioamide', C: c, X: cs[0], N: ns[0], atoms: [S] }); role[c] = 'acylC'; role[ns[0]] = 'amideN'; continue;
                }
                if (cs.length === 2) { fg.push({ type: 'thione', C: c, X: c, atoms: [S] }); continue; }
                fail('Thioaldehydes are not covered.');
            }
            if (dN && !dO && !dS) {
                // imines, oximes (C=N-OH), amidines, guanidines; a hydrazone C=N-N is named on the hydrazine
                const N = dN.to, others = nb[c].filter(x => x.to !== N);
                if (others.some(x => x.o !== 1)) fail('Ketenimines and similar groups are not covered.');
                if (others.some(x => el[x.to] !== 'N' && el[x.to] !== 'C')) fail('Imidates, imidoyl halides and similar C=N groups are not covered.');
                const ns = others.filter(x => el[x.to] === 'N').map(x => x.to), cs = others.filter(x => el[x.to] === 'C').map(x => x.to);
                if (ns.length && M.inRing[c]) fail('Exocyclic C=N on a ring carbon next to N is not covered.');
                if (ns.some(a => M.inRing[a]) && ns.length) fail('Amidines and guanidines with a ring N are not covered.');
                if (nb[N].some(x => x.to !== c && (el[x.to] === 'N' || role[x.to] === 'acylC' || isAcylC(x.to))) && ns.length) fail('N-acyl, N-amino amidines and guanidines are not covered.');
                if (ns.length === 2) { guan.push({ C: c, Ni: N, Na: ns }); role[c] = 'guanC'; [N, ...ns].forEach(a => { role[a] = 'guanN'; }); continue; }
                if (ns.length === 1) {
                    if (!cs.length) fail('Formamidines are not covered.');
                    if (nb[ns[0]].some(x => x.to !== c && (el[x.to] === 'N' || isAcylC(x.to)))) fail('N-acyl and N-amino amidines are not covered.');
                    fg.push({ type: 'amidine', C: c, X: cs[0], N: ns[0], Ni: N, atoms: [] }); role[c] = 'acylC'; role[ns[0]] = role[N] = 'amideN'; continue;
                }
                if (nb[N].some(x => x.to !== c && el[x.to] === 'N')) { role[N] = 'hzN'; continue; }
                if (nb[N].some(x => x.to !== c && isAcylC(x.to))) fail('N-acyl imines are not covered.');
                fg.push({ type: 'imine', C: c, X: c, N, atoms: [N] }); role[N] = 'imineN'; continue;
            }
            if (!dO) continue;
            const O = dO.to, others = nb[c].filter(x => x.to !== O);
            if (M.inRing[c]) { fg.push({ type: 'ketone', C: c, X: c, atoms: [O] }); role[O] = 'fg'; continue; }   // ring C=O: ...-one (lactones, lactams too)
            if (others.some(x => x.o !== 1)) fail('Ketenes and similar groups are not covered.');
            const nbE = others.map(x => el[x.to]);
            if (others.length === 0) fail('Formaldehyde is not covered.');
            if (others.length === 1) {
                if (nbE[0] === 'C' || (nbE[0] === 'N' && M.inRing[others[0].to])) { fg.push({ type: 'aldehyde', C: c, X: others[0].to, atoms: [O] }); role[O] = 'fg'; role[c] = 'acylC'; continue; }
                fail('Formic acid derivatives are not covered.');
            }
            if (others.length !== 2) continue;
            const [p, q] = others.map(x => x.to);
            const om = [p, q].find(a => el[a] === 'O' && M.charge[a] === -1);
            const oh = [p, q].find(a => el[a] === 'O' && h[a] === 1);
            const or = [p, q].find(a => el[a] === 'O' && h[a] === 0 && !M.inRing[a] && !M.charge[a]);
            const nn = [p, q].filter(a => el[a] === 'N');
            const hal = [p, q].find(a => HALO[el[a]]);
            if (hal !== undefined) {
                const X = p === hal ? q : p;
                if (el[X] !== 'C') fail('Chloroformates, carbamoyl halides and oxalyl halides are not covered.');
                if (nb[X].some(y => y.o === 2 && el[y.to] === 'O') && !M.inRing[X]) fail('Oxalyl halides are not covered.');
                fg.push({ type: 'acidhalide', C: c, X, hal, atoms: [O, hal] }); role[O] = role[hal] = 'fg'; role[c] = 'acylC'; continue;
            }
            if (om !== undefined) {
                const X = p === om ? q : p;
                if (el[X] !== 'C') fail('Carbonate and carbamate anions are not covered.');
                fg.push({ type: 'carboxylate', C: c, X, atoms: [O, om] }); role[O] = role[om] = 'fg'; role[c] = 'acylC'; continue;
            }
            const sR = [p, q].find(a => el[a] === 'S');
            if (sR !== undefined) {
                const X = p === sR ? q : p, R = nb[sR].find(x => x.to !== c);
                if (!R || el[R.to] !== 'C' || el[X] !== 'C' || M.inRing[sR]) fail('Thioacids, thiocarbonates and thiocarbamates are not covered.');
                fg.push({ type: 'thioester', C: c, X, O2: sR, R: R.to, atoms: [O, sR] }); role[O] = role[sR] = 'fg'; role[c] = 'acylC'; continue;
            }
            if (oh !== undefined) {
                const X = p === oh ? q : p;
                if (el[X] !== 'C') fail('Carbamic and carbonic acids are not covered.');
                fg.push({ type: 'acid', C: c, X, atoms: [O, oh] }); role[O] = role[oh] = 'fg'; role[c] = 'acylC'; continue;
            }
            if (or !== undefined) {
                const X = p === or ? q : p;
                const R = nb[or].find(x => x.to !== c).to;
                if (isAcylC(R)) {                                        // anhydrides R-C(=O)-O-C(=O)-R (and dicarbonates, Boc2O)
                    if (!M.anh.some(a => a.O === or)) M.anh.push({ O: or, A: c, B: R });
                    role[O] = role[or] = 'fg'; role[c] = 'anhC'; continue;
                }
                if (el[X] === 'O') {                                     // carbonates RO-C(=O)-OR
                    if (h[X] || M.inRing[X] || M.charge[X]) fail('Carbonic acid monoesters are not covered.');
                    const R2 = nb[X].find(x => x.to !== c).to;
                    if (isAcylC(R2)) { if (!M.anh.some(a => a.O === X)) M.anh.push({ O: X, A: c, B: R2 }); role[O] = role[X] = 'fg'; role[c] = 'anhC'; continue; }
                    M.carb.push({ C: c, O, Os: [or, X], Rs: [R, R2] }); role[c] = 'carbC'; role[O] = role[or] = role[X] = 'fg'; continue;
                }
                if (el[R] !== 'C') fail('This ester is not covered.');
                fg.push({ type: 'ester', C: c, X, O2: or, R, atoms: [O, or] }); role[O] = role[or] = 'fg'; role[c] = 'acylC'; continue;
            }
            if (nn.some(a => M.azide.has(a))) fail('Acyl azides are not covered.');
            if (nn.length === 2) {
                const ring = nn.filter(a => M.inRing[a]);
                if (ring.length === 2) { fg.push({ type: 'ketone', C: c, X: c, atoms: [O] }); role[O] = 'fg'; continue; }   // (piperidin-1-yl)(pyrrolidin-1-yl)methanone
                if (ring.length === 1) {                                 // piperidine-1-carboxamide
                    const N = nn.find(a => !M.inRing[a]), X = ring[0];
                    if (nb[N].some(x => x.to !== c && (el[x.to] === 'N' || isAcylC(x.to)))) fail('N-acyl and N-amino ureas are not covered.');
                    fg.push({ type: 'amide', C: c, X, N, atoms: [O] }); role[O] = 'fg'; role[c] = 'acylC'; role[N] = 'amideN'; continue;
                }
                if (nn.some(a => nb[a].some(x => x.to !== c && (isAcylC(x.to) || el[x.to] === 'N')))) fail('Acylureas, semicarbazides and similar groups are not covered.');
                ureas.push({ C: c, O, N: nn }); role[c] = 'ureaC'; role[O] = 'fg'; nn.forEach(a => { role[a] = 'ureaN'; }); continue;
            }
            if (nn.length === 1) {
                const N = nn[0], X = p === N ? q : p;
                if (M.inRing[N]) { fg.push({ type: 'ketone', C: c, X: c, atoms: [O] }); role[O] = 'fg'; continue; }   // N-acyl ring: ...-1-yl ...-one
                if (nb[N].some(x => x.to !== c && nb[x.to].some(y => y.o === 2 && el[y.to] === 'O' && y.to !== O) && !M.inRing[x.to] && el[x.to] === 'C')) fail('Imides are not covered.');
                if (nb[N].some(x => x.o === 2)) fail('Acyl diazenes and acyl imines are not covered.');
                const N2 = nb[N].find(x => x.to !== c && el[x.to] === 'N' && !M.inRing[x.to]);
                if (N2) {                                                // hydrazides R-C(=O)-NH-NH2 (N'-ylidene hydrazides too)
                    if (nb[N2.to].some(x => x.to !== N && (el[x.to] === 'N' || sulfonyl.has(x.to)))) fail('This hydrazide is not covered.');
                    fg.push({ type: 'hydrazide', C: c, X, N, N2: N2.to, atoms: [O] }); role[O] = 'fg'; role[c] = 'acylC'; role[N] = 'amideN'; role[N2.to] = 'amideN2'; continue;
                }
                fg.push({ type: 'amide', C: c, X, N, atoms: [O] }); role[O] = 'fg'; role[c] = 'acylC'; role[N] = 'amideN'; continue;
            }
            fg.push({ type: 'ketone', C: c, X: c, atoms: [O] }); role[O] = 'fg';
        }
        // sulfonamides R-S(=O)2-N (N outside a ring): named like carboxamides (benzenesulfonamide, N-benzylmethanesulfonamide)
        sulfonyl.forEach(S => {
            if (role[S] === 'anhS') return;
            const ns = nb[S].filter(x => el[x.to] === 'N').map(x => x.to), cs = nb[S].filter(x => el[x.to] === 'C').map(x => x.to);
            if (ns.length !== 1 || cs.length !== 1) return;
            const N = ns[0];
            if (M.inRing[N] || M.charge[N]) return;                         // N-sulfonyl rings: a sulfonyl prefix on the ring N
            if (nb[N].some(x => x.to !== S && (role[x.to] === 'acylC' || sulfonyl.has(x.to) || isAcylC(x.to)))) fail('N-acyl and N,N-disulfonyl sulfonamides are not covered.');
            if (nb[N].some(x => x.o === 2)) fail('N-sulfonyl imines and diazenes are not covered.');
            const N2 = nb[N].find(x => x.to !== S && el[x.to] === 'N' && !M.inRing[x.to]);
            if (N2) {                                                        // sulfonohydrazides, Ts-hydrazones
                if (nb[N2.to].some(x => x.to !== N && (isAcylC(x.to) || el[x.to] === 'N' || sulfonyl.has(x.to)))) fail('This sulfonohydrazide is not covered.');
                fg.push({ type: 'sulfonohydrazide', C: S, X: cs[0], N, N2: N2.to, atoms: nb[S].filter(x => x.o === 2).map(x => x.to) }); role[S] = 'acylS'; role[N] = 'amideN'; role[N2.to] = 'amideN2';
                return;
            }
            fg.push({ type: 'sulfonamide', C: S, X: cs[0], N, atoms: nb[S].filter(x => x.o === 2).map(x => x.to) }); role[S] = 'acylS'; role[N] = 'amideN';
        });
        // sulfinamides R-S(=O)-N (Ellman's 2-methylpropane-2-sulfinamide)
        sulfinyl.forEach(S => {
            const ns = nb[S].filter(x => el[x.to] === 'N').map(x => x.to), cs = nb[S].filter(x => el[x.to] === 'C').map(x => x.to);
            if (ns.length !== 1 || cs.length !== 1) return;
            const N = ns[0];
            if (M.inRing[N] || M.charge[N]) return;
            if (nb[N].some(x => x.to !== S && (role[x.to] === 'acylC' || sulfonyl.has(x.to) || sulfinyl.has(x.to) || el[x.to] === 'N'))) fail('N-acyl and N-amino sulfinamides are not covered.');
            if (nb[N].some(x => x.o === 2)) fail('Sulfinimines (N-sulfinyl imines) are not covered.');
            fg.push({ type: 'sulfinamide', C: S, X: cs[0], N, atoms: nb[S].filter(x => x.o === 2).map(x => x.to) }); role[S] = 'acylS'; role[N] = 'amideN';
        });
        sfg.forEach(f => fg.push(f));
        // alcohols, thiols, amines; alkoxides, ammonium and ring -ium cations
        for (let i = 0; i < n; i++) {
            if (role[i]) continue;
            if (el[i] === 'O' && h[i] === 1 && M.deg(i) === 1 && el[nb[i][0].to] === 'C') fg.push({ type: 'alcohol', C: nb[i][0].to, X: nb[i][0].to, atoms: [i], anchors: [nb[i][0].to] });
            if (el[i] === 'O' && M.charge[i] === -1 && M.deg(i) === 1 && el[nb[i][0].to] === 'C') fg.push({ type: 'olate', C: nb[i][0].to, X: nb[i][0].to, atoms: [i], anchors: [nb[i][0].to] });
            if (el[i] === 'S' && h[i] === 1 && M.deg(i) === 1) fg.push({ type: 'thiol', C: nb[i][0].to, X: nb[i][0].to, atoms: [i], anchors: [nb[i][0].to] });
            if (el[i] === 'N' && M.charge[i] === 1 && !azide.has(i) && !diazo.has(i) && !nb[i].some(x => M.charge[x.to] === -1)) {
                if (M.inRing[i]) { fg.push({ type: 'ium', C: i, X: i, atoms: [] }); continue; }
                if (nb[i].some(x => el[x.to] !== 'C' || role[x.to] === 'acylC' || isAcylC(x.to))) fail('This ammonium ion is not covered.');
                fg.push({ type: 'aminium', N: i, atoms: [i], anchors: nb[i].map(x => x.to) });
                continue;
            }
            if (el[i] === 'N' && !M.inRing[i] && !M.charge[i] && !sulfonylNb(i) && nb[i].every(x => x.o === 1 && el[x.to] === 'C')) {
                // an N bonded to an acyl carbon is an amide or carbamate N, not an amine
                if (nb[i].some(x => role[x.to] === 'acylC' || isAcylC(x.to) || fg.some(f => f.type === 'ester' && f.X === i))) continue;
                fg.push({ type: 'amine', N: i, atoms: [i], anchors: nb[i].map(x => x.to).filter(a => !(fg.some(f => f.type === 'ketone' && f.C === a && !M.inRing[a]))) });
            }
        }
        M.fg = fg; M.role = role;
        const types = [...new Set(fg.map(f => f.type))].sort((a, b) => SEN[a] - SEN[b]);
        M.principal = types[0] || null;
        // the carbamate rule: an ester whose acyl carbon sits on an open-chain N is named as a carbamate, unless other
        // esters are present: then it is a [(tert-butoxycarbonyl)amino]-type prefix of their parent
        fg.forEach(f => { if (f.type === 'ester' && el[f.X] === 'N' && !M.inRing[f.X]) f.carbamate = true; });
        if (fg.some(f => f.type === 'ester' && !f.carbamate)) fg.forEach(f => { if (f.carbamate) f.type = 'carbamate'; });
        const types2 = [...new Set(fg.map(f => f.type))].filter(t => SEN[t]).sort((a, b) => SEN[a] - SEN[b]);
        M.principal = types2[0] || null;
    }

    // ------------------------------------------------------------------ ring parents: names and numberings
    // monocycles in numbering order: e = element, a = aromatic, k: 'pyr' N without H (2 bonds), 'nh' N with H or 3 bonds
    const MONO = [
        ['benzene', 'C6', 1], ['pyridine', 'n c c c c c', 1], ['pyrimidine', 'n c n c c c', 1], ['pyrazine', 'n c c n c c', 1], ['pyridazine', 'n n c c c c', 1],
        ['1,3,5-triazine', 'n c n c n c', 1], ['furan', 'o c c c c', 1], ['thiophene', 's c c c c', 1], ['1H-pyrrole', 'N c c c c', 1],
        ['1H-imidazole', 'N c n c c', 1], ['1H-pyrazole', 'N n c c c', 1], ['oxazole', 'o c n c c', 1], ['isoxazole', 'o n c c c', 1],
        ['thiazole', 's c n c c', 1], ['isothiazole', 's n c c c', 1], ['1H-1,2,4-triazole', 'N n c n c', 1], ['1H-1,2,3-triazole', 'N n n c c', 1],
        ['1H-tetrazole', 'N n n n c', 1], ['1,3,4-oxadiazole', 'o c n n c', 1], ['1,2,4-oxadiazole', 'o n c n c', 1], ['1,3,4-thiadiazole', 's c n n c', 1],
        // saturated
        ['aziridine', 'N C C', 0], ['azetidine', 'N C C C', 0], ['pyrrolidine', 'N C C C C', 0], ['piperidine', 'N C C C C C', 0], ['azepane', 'N C C C C C C', 0], ['azocane', 'N C C C C C C C', 0],
        ['oxirane', 'O C C', 0], ['oxetane', 'O C C C', 0], ['tetrahydrofuran|oxolane', 'O C C C C', 0], ['tetrahydro-2H-pyran|oxane', 'O C C C C C', 0], ['oxepane', 'O C C C C C C', 0],
        ['thiirane', 'S C C', 0], ['thietane', 'S C C C', 0], ['tetrahydrothiophene|thiolane', 'S C C C C', 0], ['thiane', 'S C C C C C', 0],
        ['piperazine', 'N C C N C C', 0], ['morpholine', 'O C C N C C', 0], ['thiomorpholine', 'S C C N C C', 0], ['1,4-dioxane', 'O C C O C C', 0],
        ['1,3-dioxane', 'O C O C C C', 0], ['1,3-dioxolane', 'O C O C C', 0], ['1,3-dithiolane', 'S C S C C', 0], ['1,3-dithiane', 'S C S C C C', 0],
        ['1,3,2-dioxaborolane', 'O B O C C', 0], ['1,3,2-dioxaborinane', 'O B O C C C', 0], ['imidazolidine', 'N C N C C', 0], ['pyrazolidine', 'N N C C C', 0], ['oxazolidine', 'O C N C C', 0], ['isoxazolidine', 'O N C C C', 0], ['thiazolidine', 'S C N C C', 0],
        ['1,3-oxazinane', 'O C N C C C', 0], ['hexahydropyrimidine', 'N C N C C C', 0], ['1,4-oxazepane', 'O C C N C C C', 0], ['1,4-diazepane', 'N C C N C C C', 0]
    ].map(([name, pat, arom]) => ({ name, arom: !!arom, pat: pat === 'C6' ? ['c', 'c', 'c', 'c', 'c', 'c'] : pat.split(' ') }));

    // mancude monocycles for partly hydrogenated rings (2,3-dihydrofuran, 3,4-dihydro-2H-pyran, 4,5-dihydro-1,3-oxazole, pyridin-2(1H)-one)
    const MANCUDE = [
        ['pyridine', 'N C C C C C', 0], ['pyrimidine', 'N C N C C C', 0], ['pyrazine', 'N C C N C C', 0], ['pyridazine', 'N N C C C C', 0], ['1,3,5-triazine', 'N C N C N C', 0],
        ['1,2,4-triazine', 'N N C N C C', 0], ['furan', 'O C C C C', 0], ['thiophene', 'S C C C C', 0], ['pyrrole', 'N C C C C', 1], ['imidazole', 'N C N C C', 1], ['pyrazole', 'N N C C C', 1],
        ['1,3-oxazole', 'O C N C C', 0], ['1,2-oxazole', 'O N C C C', 0], ['1,3-thiazole', 'S C N C C', 0], ['1,2-thiazole', 'S N C C C', 0], ['1,2,4-triazole', 'N N C N C', 1],
        ['1,2,3-triazole', 'N N N C C', 1], ['tetrazole', 'N N N N C', 1], ['1,3,4-oxadiazole', 'O C N N C', 0], ['1,2,4-oxadiazole', 'O N C N C', 0], ['1,3,4-thiadiazole', 'S C N N C', 0],
        ['pyran', 'O C C C C C', 1], ['thiopyran', 'S C C C C C', 1], ['1,4-dioxine', 'O C C O C C', 0], ['1,3-dioxole', 'O C O C C', 1], ['1,3-dithiole', 'S C S C C', 1],
        ['1,4-oxazine', 'O C C N C C', 1], ['1,3-oxazine', 'O C N C C C', 1], ['1,2-oxazine', 'O N C C C C', 1], ['1,4-thiazine', 'S C C N C C', 1], ['1,3-thiazine', 'S C N C C C', 1],
        ['azepine', 'N C C C C C C', 1], ['oxepine', 'O C C C C C C', 0], ['thiepine', 'S C C C C C C', 0], ['1,4-diazepine', 'N C C N C C C', 1], ['1,4-oxazepine', 'O C C N C C C', 1], ['azocine', 'N C C C C C C C', 1]
    ].map(([name, pat, ind]) => ({ name, ind: !!ind, pat: pat.split(' '), rings: 1 }));
    // Hantzsch-Widman names of saturated monocycles: 1,3-oxathiolane, silolane, 1,3,2-dioxaborinane, 1,4-thiazepane
    const HW_PRE = { O: 'oxa', S: 'thia', Se: 'selena', N: 'aza', P: 'phospha', Si: 'sila', Ge: 'germa', Sn: 'stanna', B: 'bora' };
    const HW_ORDER = ['O', 'S', 'Se', 'N', 'P', 'Si', 'Ge', 'Sn', 'B'];
    function hwSaturated(M, orders) {
        const L = orders[0].length;
        if (L < 3 || L > 10 || orders[0].some(a => M.el[a] !== 'C' && !HW_PRE[M.el[a]])) return [];
        const key = o => { const locs = o.map((a, i) => (M.el[a] !== 'C' ? i + 1 : 0)).filter(Boolean); return [locs, [].concat(...HW_ORDER.map(e => o.map((a, i) => (M.el[a] === e ? i + 1 : 0)).filter(Boolean)))]; };
        const cmp = (x, y) => cmpSet(x[0], y[0]) || cmpSet(x[1], y[1]);
        let best = null; orders.forEach(o => { const k = key(o); if (!best || cmp(k, best) < 0) best = k; });
        const keep = orders.filter(o => !cmp(key(o), best));
        const o = keep[0], present = HW_ORDER.filter(e => o.some(a => M.el[a] === e));
        const locs = [], parts = [];
        present.forEach(e => { const l = o.map((a, i) => (M.el[a] === e ? i + 1 : 0)).filter(Boolean); locs.push(...l); parts.push((l.length > 1 ? mult(l.length) : '') + HW_PRE[e]); });
        const last = present[present.length - 1], hasN = present.includes('N');
        const stemEnd = { 3: hasN ? 'iridine' : 'irane', 4: hasN ? 'etidine' : 'etane', 5: hasN ? 'olidine' : 'olane', 6: /^(O|S|Se)$/.test(last) ? 'ane' : 'inane', 7: 'epane', 8: 'ocane', 9: 'onane', 10: 'ecane' }[L];
        let word = '';
        parts.concat([stemEnd]).forEach(p => { word = word && /a$/.test(word) && /^[aeiou]/.test(p) ? word.slice(0, -1) + p : word + p; });
        const nm = (locs.length > 1 ? locs.join(',') + '-' : '') + word;
        return keep.map(ord => ({ order: ord, name: nm, kind: 'table' }));
    }

    // ortho-fused bicycles, periphery in numbering order ('*' = fusion carbon); ind: the mancude parent cites indicated hydrogen
    const P66 = [1, 2, 3, 4, 4.5, 5, 6, 7, 8, 8.5], P65 = [1, 2, 3, 3.5, 4, 5, 6, 7, 7.5], P56 = [1, 2, 3, 4, 4.5, 5, 6, 7, 7.5];
    const FUSED = [
        ['naphthalene', 'C C C C * C C C C *', 0], ['quinoline', 'N C C C * C C C C *', 0], ['isoquinoline', 'C N C C * C C C C *', 0],
        ['quinoxaline', 'N C C N * C C C C *', 0], ['quinazoline', 'N C N C * C C C C *', 0], ['cinnoline', 'N N C C * C C C C *', 0],
        ['phthalazine', 'C N N C * C C C C *', 0], ['1-benzopyran', 'O C C C * C C C C *', 1], ['2-benzopyran', 'C O C C * C C C C *', 1],
        ['1,4-benzodioxine', 'O C C O * C C C C *', 0], ['1,4-benzoxazine', 'O C C N * C C C C *', 1],
        ['indene', 'C C C * C C C C *', 1], ['indole', 'N C C * C C C C *', 1], ['isoindole', 'C N C * C C C C *', 1],
        ['1-benzofuran', 'O C C * C C C C *', 0], ['2-benzofuran', 'C O C * C C C C *', 0], ['1-benzothiophene', 'S C C * C C C C *', 0],
        ['benzimidazole', 'N C N * C C C C *', 1], ['indazole', 'N N C * C C C C *', 1], ['1,3-benzoxazole', 'O C N * C C C C *', 0],
        ['1,3-benzothiazole', 'S C N * C C C C *', 0], ['1,2-benzoxazole', 'O N C * C C C C *', 0], ['1,2-benzothiazole', 'S N C * C C C C *', 0],
        ['1,3-benzodioxole', 'O C O * C C C C *', 1],
        // aza-indoles, thieno-, furo- and imidazo-pyridines, naphthyridines, pteridine (fusion carbons)
        ['pyrrolo[2,3-b]pyridine', 'N C C * C C C N *', 1], ['pyrrolo[3,2-b]pyridine', 'N C C * N C C C *', 1], ['pyrrolo[2,3-c]pyridine', 'N C C * C C N C *', 1],
        ['pyrrolo[3,2-c]pyridine', 'N C C * C N C C *', 1], ['thieno[2,3-b]pyridine', 'S C C * C C C N *', 0], ['thieno[3,2-b]pyridine', 'S C C * N C C C *', 0],
        ['thieno[2,3-c]pyridine', 'S C C * C C N C *', 0], ['thieno[3,2-c]pyridine', 'S C C * C N C C *', 0], ['furo[2,3-b]pyridine', 'O C C * C C C N *', 0],
        ['furo[3,2-b]pyridine', 'O C C * N C C C *', 0], ['pyrazolo[3,4-b]pyridine', 'N N C * C C C N *', 1], ['imidazo[4,5-b]pyridine', 'N C N * N C C C *', 1],
        ['imidazo[4,5-c]pyridine', 'N C N * C N C C *', 1], ['pyrazolo[3,4-d]pyrimidine', 'N N C * C N C N *', 1],
        ['pyrrolo[2,3-d]pyrimidine', 'N C N C * C C N *', 1, 'P56'], ['thieno[2,3-d]pyrimidine', 'N C N C * C C S *', 0, 'P56'], ['thieno[3,2-d]pyrimidine', 'N C N C * S C C *', 0, 'P56'],
        ['furo[2,3-d]pyrimidine', 'N C N C * C C O *', 0, 'P56'],
        ['1,5-naphthyridine', 'N C C C * N C C C *', 0], ['1,6-naphthyridine', 'N C C C * C N C C *', 0], ['1,7-naphthyridine', 'N C C C * C C N C *', 0],
        ['1,8-naphthyridine', 'N C C C * C C C N *', 0], ['2,6-naphthyridine', 'C N C C * C N C C *', 0], ['2,7-naphthyridine', 'C N C C * C C N C *', 0],
        ['pteridine', 'N C N C * N C C N *', 0], ['1-benzothiopyran', 'S C C C * C C C C *', 1]
    ].map(([name, pat, ind, pos]) => { const p = pat.split(' '); return { name, ind: !!ind, pat: p, pos: pos === 'P56' ? P56 : p.length === 10 ? P66 : P65 }; });
    // ring systems of three rings: periphery (or main ring) in numbering order, element per position, extra bonds (chords)
    const T3 = [
        ['anthracene', '1 2 3 4 4a 10 10a 5 6 7 8 8a 9 9a', {}, [['4a', '9a'], ['8a', '10a']], 0],
        ['acridine', '1 2 3 4 4a 10 10a 5 6 7 8 8a 9 9a', { 10: 'N' }, [['4a', '9a'], ['8a', '10a']], 0],
        ['xanthene', '1 2 3 4 4a 10 10a 5 6 7 8 8a 9 9a', { 10: 'O' }, [['4a', '9a'], ['8a', '10a']], 1],
        ['thioxanthene', '1 2 3 4 4a 10 10a 5 6 7 8 8a 9 9a', { 10: 'S' }, [['4a', '9a'], ['8a', '10a']], 1],
        ['phenanthrene', '1 2 3 4 4a 4b 5 6 7 8 8a 9 10 10a', {}, [['4a', '10a'], ['4b', '8a']], 0],
        ['phenanthridine', '1 2 3 4 4a 5 6 6a 7 8 9 10 10a 10b', { 5: 'N' }, [['4a', '10b'], ['6a', '10a']], 0],
        ['fluorene', '1 2 3 4 4a 4b 5 6 7 8 8a 9 9a', {}, [['4a', '9a'], ['4b', '8a']], 1],
        ['carbazole', '1 2 3 4 4a 4b 5 6 7 8 8a 9 9a', { 9: 'N' }, [['4a', '9a'], ['4b', '8a']], 1],
        ['dibenzo[b,d]furan', '1 2 3 4 4a 5 5a 6 7 8 9 9a 9b', { 5: 'O' }, [['4a', '9b'], ['5a', '9a']], 0],
        ['dibenzo[b,d]thiophene', '1 2 3 4 4a 5 5a 6 7 8 9 9a 9b', { 5: 'S' }, [['4a', '9b'], ['5a', '9a']], 0],
        ['phenothiazine', '1 2 3 4 4a 5 5a 6 7 8 9 9a 10 10a', { 5: 'S', 10: 'N' }, [['4a', '10a'], ['5a', '9a']], 1],
        ['phenoxazine', '1 2 3 4 4a 5 5a 6 7 8 9 9a 10 10a', { 5: 'O', 10: 'N' }, [['4a', '10a'], ['5a', '9a']], 1],
        ['phenazine', '1 2 3 4 4a 5 5a 6 7 8 9 9a 10 10a', { 5: 'N', 10: 'N' }, [['4a', '10a'], ['5a', '9a']], 0],
        ['adamantane', '1 2 3 4 5 6 7 8 9 10', {}, [['1', '9'], ['9', '5'], ['3', '10'], ['10', '7']], 0, 'cage', 8],   // main ring 1-8, bridges 9 and 10
        ['pyrido[3,4-b]indole', '1 2 3 4 4a 4b 5 6 7 8 8a 9 9a', { 2: 'N', 9: 'N' }, [['4a', '9a'], ['4b', '8a']], 1],          // beta-carboline
        ['pyrido[2,3-b]indole', '1 2 3 4 4a 4b 5 6 7 8 8a 9 9a', { 1: 'N', 9: 'N' }, [['4a', '9a'], ['4b', '8a']], 1],          // alpha-carboline
        ['1,10-phenanthroline', '1 2 3 4 4a 5 6 6a 7 8 9 10 10a 10b', { 1: 'N', 10: 'N' }, [['4a', '10b'], ['6a', '10a']], 0],
        ['dibenzo[b,e][1,4]dioxine', '1 2 3 4 4a 5 5a 6 7 8 9 9a 10 10a', { 5: 'O', 10: 'O' }, [['4a', '10a'], ['5a', '9a']], 0],
        ['thianthrene', '1 2 3 4 4a 5 5a 6 7 8 9 9a 10 10a', { 5: 'S', 10: 'S' }, [['4a', '10a'], ['5a', '9a']], 0],
        ['acenaphthylene', '1 2 2a 3 4 5 5a 6 7 8 8a 8b', {}, [['2a', '8b'], ['5a', '8b'], ['8a', '8b']], 0, 'fused', 11]
    ].map(([name, labs, het, chords, ind, kind, open]) => {
        const L = labs.split(' '), n = L.length, idx = t => L.indexOf(String(t));
        const ring = open || n, edges = [];   // the first `ring` labels form the main ring
        for (let i = 0; i + 1 < ring; i++) edges.push([i, i + 1]);
        edges.push([ring - 1, 0]);
        chords.forEach(([a, b]) => edges.push([idx(a), idx(b)]));
        const els = L.map(t => het[t] || 'C');
        return { name, ind: !!ind, kind: kind || 'fused', pos: L.map(labNum), els, edges, n, rings: 3 };
    });
    // two rings with a fusion N or an unusual numbering, and four-ring aromatics (same layout as T3)
    const tpl = (list, rings) => list.map(([name, labs, het, chords, ind, open]) => {
        const L = labs.split(' '), n = L.length, idx = t => L.indexOf(String(t)), ring = open || n, edges = [];
        for (let i = 0; i + 1 < ring; i++) edges.push([i, i + 1]);
        edges.push([ring - 1, 0]);
        chords.forEach(([a, b]) => edges.push([idx(a), idx(b)]));
        return { name, ind: !!ind, kind: 'fused', pos: L.map(labNum), els: L.map(t => het[t] || 'C'), edges, n, rings };
    });
    const T2 = tpl([
        ['indolizine', '1 2 3 4 5 6 7 8 8a', { 4: 'N' }, [['4', '8a']], 0],
        ['imidazo[1,2-a]pyridine', '1 2 3 4 5 6 7 8 8a', { 1: 'N', 4: 'N' }, [['4', '8a']], 0],
        ['imidazo[1,2-a]pyrimidine', '1 2 3 4 5 6 7 8 8a', { 1: 'N', 4: 'N', 8: 'N' }, [['4', '8a']], 0],
        ['imidazo[1,2-a]pyrazine', '1 2 3 4 5 6 7 8 8a', { 1: 'N', 4: 'N', 7: 'N' }, [['4', '8a']], 0],
        ['[1,2,4]triazolo[4,3-a]pyridine', '1 2 3 4 5 6 7 8 8a', { 1: 'N', 2: 'N', 4: 'N' }, [['4', '8a']], 0],
        ['quinolizine', '1 2 3 4 5 6 7 8 9 9a', { 5: 'N' }, [['5', '9a']], 1],
        ['purine', '1 2 3 4 9 8 7 5 6', { 1: 'N', 3: 'N', 7: 'N', 9: 'N' }, [['4', '5']], 1],
        ['azulene', '1 2 3 3a 4 5 6 7 8 8a', {}, [['3a', '8a']], 0],
        ['1-benzazepine', '1 2 3 4 5 5a 6 7 8 9 9a', { 1: 'N' }, [['5a', '9a']], 1],
        ['3-benzazepine', '1 2 3 4 5 5a 6 7 8 9 9a', { 3: 'N' }, [['5a', '9a']], 1],
        ['1-benzoxepine', '1 2 3 4 5 5a 6 7 8 9 9a', { 1: 'O' }, [['5a', '9a']], 0]
    ], 2);
    const T4 = tpl([
        ['pyrene', '1 2 3 3a 4 5 5a 6 7 8 8a 9 10 10a 10b 10c', {}, [['3a', '10b'], ['10a', '10b'], ['5a', '10c'], ['8a', '10c'], ['10b', '10c']], 0, 14],
        ['chrysene', '1 2 3 4 4a 4b 5 6 6a 7 8 9 10 10a 10b 11 12 12a', {}, [['4a', '12a'], ['4b', '10b'], ['6a', '10a']], 0],
        ['triphenylene', '1 2 3 4 4a 4b 5 6 7 8 8a 8b 9 10 11 12 12a 12b', {}, [['4a', '12b'], ['4b', '8a'], ['8b', '12a']], 0],
        ['tetracene', '1 2 3 4 4a 5 5a 6 6a 7 8 9 10 10a 11 11a 12 12a', {}, [['4a', '12a'], ['5a', '11a'], ['6a', '10a']], 0]
    ], 4);
    /** Every way the atoms of a ring block map onto a template (backtracking, element and bond by bond). */
    function templateMatches(M, atoms, T) {
        if (atoms.length !== T.n) return [];
        const set = new Set(atoms), adjT = Array.from({ length: T.n }, () => []);
        T.edges.forEach(([a, b]) => { adjT[a].push(b); adjT[b].push(a); });
        const degB = a => M.nb[a].filter(x => set.has(x.to)).length;
        if (T.edges.length !== atoms.reduce((s, a) => s + degB(a), 0) / 2) return [];
        const out = [], map = new Array(T.n), used = new Set();
        const go = k => {
            if (out.length > 200) return;
            if (k === T.n) { const o = map.slice(); out.push({ order: o, kind: T.kind, entry: T, loc: new Map(o.map((a, i) => [a, T.pos[i]])) }); return; }
            for (const a of atoms) {
                if (used.has(a) || M.el[a] !== T.els[k] || degB(a) !== adjT[k].length) continue;
                if (!adjT[k].every(j => j > k || M.ord(a, map[j]) > 0)) continue;
                map[k] = a; used.add(a); go(k + 1); used.delete(a);
            }
        };
        go(0);
        return out;
    }
    /** Matches of an ortho-fused bicycle (periphery atoms in ring order, the two fusion atoms) against FUSED. */
    function fusedMatches(M, per, fa, fb) {
        const L = per.length, out = [];
        for (const f of FUSED) {
            if (f.pat.length !== L) continue;
            for (let st = 0; st < L; st++) for (const dir of [1, -1]) {
                const o = Array.from({ length: L }, (_, k) => per[((st + dir * k) % L + L) % L]);
                if (!o.every((a, k) => (f.pat[k] === '*' ? (a === fa || a === fb) && M.el[a] === 'C' : M.el[a] === f.pat[k] && a !== fa && a !== fb))) continue;
                out.push({ order: o, kind: 'fused', entry: f, loc: new Map(o.map((a, k) => [a, f.pos[k]])) });
            }
        }
        return out;
    }
    /**
     * Indicated hydrogen, added hydrogen and hydro prefixes of a fused bicycle: the positions without a ring double bond
     * (other than O and S) are "hydro" positions; one goes to indicated hydrogen when the parent needs it (preferably
     * where the suffix or free valence is), a ring ketone of a parent without one takes "added hydrogen".
     */
    function fusedInfo(M, o, prefer, ones) {
        const set = new Set(o.order), loc = o.loc;
        let sat = o.order.filter(a => !M.nb[a].some(x => x.o === 2 && set.has(x.to)) && M.el[a] !== 'O' && M.el[a] !== 'S' && !(M.el[a] === 'N' && M.nb[a].filter(x => set.has(x.to)).length === 3)).map(a => loc.get(a)).sort((p, q) => p - q);
        let ind = null; const added = new Map();
        if (o.entry.ind && sat.length) {
            const pref = sat.filter(p => (prefer || []).includes(p));
            ind = pref.length ? pref[0] : sat[0];
            sat = sat.filter(p => p !== ind);
        }
        (ones || []).forEach(p => {
            if (p === ind || !sat.includes(p)) return;
            const q = sat.find(x => x !== p && !(ones || []).includes(x));
            if (q === undefined) return;
            added.set(p, q); sat = sat.filter(x => x !== p && x !== q);
        });
        if (sat.length % 2) fail('This partly hydrogenated ring system cannot be named here.');
        const all = sat.length === o.order.length;
        const hydro = sat.length ? (all ? '' : sat.map(lab).join(',') + '-') + mult(sat.length) + 'hydro' + (ind === null && !all ? '' : '') : '';
        let name = (ind !== null ? lab(ind) + 'H-' : '') + o.entry.name;
        if (hydro) name = hydro + (/^\d/.test(name) ? '-' : '') + name;
        return { name, ind, added, hydro: sat };
    }

    /** Hydro prefixes, indicated and added hydrogen of a spiro union, in the combined (primed) numbering. */
    function spiroInfo(M, o, prefer, ones) {
        const offA = o.firstIsA ? 0 : 1000, offB = o.firstIsA ? 1000 : 0, spB = o.B.loc.get(o.sp);
        const comb = b => (b === spB ? o.loc.get(o.sp) : offB + b), back = new Map(o.B.order.map(a => [o.loc.get(a), o.B.loc.get(a)]));
        const onesB = (ones || []).filter(x => back.has(x)).map(x => back.get(x));
        const fi = fusedInfo(M, { order: o.B.order, loc: o.B.loc, entry: o.B.entry }, [spB], onesB);   // indicated hydrogen on the spiro atom
        const hydro = fi.hydro.map(comb), added = new Map([...fi.added.entries()].map(([k, v]) => [comb(k), comb(v)]));
        const nameA = ringName(M, o.A, [], []), nameB = o.B.entry.name.replace(/^([\d,]+)-/, '[$1]');
        const core = o.firstIsA ? `spiro[${nameA}-${lab(offA + o.A.loc.get(o.sp))},${lab(offB + spB)}-${nameB}]` : `spiro[${nameB}-${lab(offB + spB)},${lab(offA + o.A.loc.get(o.sp))}-${nameA}]`;
        const ind = fi.ind !== null && fi.ind !== spB ? lab(comb(fi.ind)) + 'H-' : '';
        const hydroT = hydro.length ? hydro.map(lab).join(',') + '-' + mult(hydro.length) + 'hydro' : '';
        return { name: hydroT + (hydroT && ind ? '-' : '') + ind + core, ind: fi.ind === null ? null : comb(fi.ind), added, hydro: hydro.slice().sort((a, b) => a - b) };
    }
    function atomMatches(M, a, p, arom) {
        const e = M.el[a];
        if (arom) {
            if (p === 'c') return e === 'C';
            if (p === 'o') return e === 'O';
            if (p === 's') return e === 'S';
            if (p === 'n') return e === 'N' && (M.deg(a) + M.h[a] === 2 && !M.charge[a] || M.charge[a] === 1 && M.deg(a) + M.h[a] === 3);   // pyridine / pyridinium N
            if (p === 'N') return e === 'N' && M.deg(a) + M.h[a] === 3 && !M.charge[a];
            return false;
        }
        return e === p;
    }
    /** Every numbering of a ring system: { order: atom for locant 1..n, name, ene: [[a,b] double bonds], hetero } */
    function numberings(M, s) {
        if (s.cache) return s.cache;
        const out = [];
        if (s.type === 'mono') {
            const c = s.cycle, L = c.length;
            const ringBonds = []; for (let i = 0; i < L; i++) ringBonds.push([c[i], c[(i + 1) % L]]);
            const dbl = ringBonds.filter(([a, b]) => M.ord(a, b) === 2), trp = ringBonds.filter(([a, b]) => M.ord(a, b) === 3);
            if (trp.length) fail('Triple bonds in rings are not covered.');
            const orders = [];
            for (let st = 0; st < L; st++) for (const dir of [1, -1]) orders.push(Array.from({ length: L }, (_, k) => c[((st + dir * k) % L + L) % L]));
            const hetero = c.some(a => M.el[a] !== 'C');
            if (s.arom) {
                const ents = MONO.filter(m => m.arom && m.pat.length === L);
                for (const o of orders) for (const m of ents) if (o.every((a, k) => atomMatches(M, a, m.pat[k], true))) out.push({ order: o, name: m.name, kind: m.name === 'benzene' ? 'benzene' : 'table' });
                if (!out.length) fail('This aromatic ring is not covered.');
            } else if (!hetero) {
                if (L > 20) fail('Ring too large.');
                for (const o of orders) out.push({ order: o, kind: 'carbo', size: L, ene: dbl });
            } else if (dbl.length) {
                // partly hydrogenated (or a ring C=O on a mancude ring): hydro prefixes and indicated hydrogen on the mancude parent
                for (const o of orders) for (const m of MANCUDE) if (m.pat.length === L && o.every((a, k) => M.el[a] === m.pat[k])) out.push({ order: o, kind: 'fused', entry: m, loc: new Map(o.map((a, k) => [a, k + 1])) });
                if (!out.length) fail('This partly unsaturated heterocycle is not covered.');
            } else {
                const ents = MONO.filter(m => !m.arom && m.pat.length === L);
                for (const o of orders) for (const m of ents) if (o.every((a, k) => atomMatches(M, a, m.pat[k], false))) out.push({ order: o, name: m.name, kind: 'table' });
                if (!out.length) hwSaturated(M, orders).forEach(x => out.push(x));
                if (!out.length) fail('This saturated heterocycle is not covered.');
            }
        } else if (s.type === 'fused') {
            s.fused.forEach(o => out.push(o));
        } else if (s.type === 'spirounion') {
            const sp = s.spiro, oAs = numberings(M, s.A), oBs = numberings(M, s.B);
            const minA = Math.min(...oAs.map(o => o.loc.get(sp))), minB = Math.min(...oBs.map(o => o.loc.get(sp)));
            const As = oAs.filter(o => o.loc.get(sp) === minA), Bs = oBs.filter(o => o.loc.get(sp) === minB);
            const nameA = ringName(M, As[0], [], []), nameB = Bs[0].entry.name, key = x => x.replace(/[^a-z]/gi, '').toLowerCase();
            const firstIsA = key(nameA) <= key(nameB), offA = firstIsA ? 0 : 1000, offB = firstIsA ? 1000 : 0;
            for (const oa of As) for (const ob of Bs) {
                const loc = new Map();
                oa.order.forEach(a => loc.set(a, offA + oa.loc.get(a)));
                ob.order.forEach(a => { if (a !== sp) loc.set(a, offB + ob.loc.get(a)); });
                out.push({ order: oa.order.concat(ob.order.filter(a => a !== sp)), loc, kind: 'spirounion', A: oa, B: ob, sp, firstIsA, entry: { rings: 3 } });
            }
        } else if ([...s.atoms].some(a => !/^(C|N|O|S)$/.test(M.el[a]))) {
            fail('Spiro and bridged rings with atoms other than C, N, O and S are not covered.');
        } else if (s.type === 'spiro') {
            const [c1, c2] = s.cycles, sp = s.spiro;
            const variants = c1.length === c2.length ? [[c1, c2], [c2, c1]] : c1.length < c2.length ? [[c1, c2]] : [[c2, c1]];
            for (const [sm, lg] of variants) {
                const a = sm.slice(1), b = lg.slice(1);
                for (const da of [a, a.slice().reverse()]) for (const db of [b, b.slice().reverse()]) out.push({ order: [...da, sp, ...db], kind: 'spiro', x: a.length, y: b.length });
            }
        } else {
            const [h1, h2] = s.heads, br = s.bridges;
            const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].filter(p => br[p[0]].length >= br[p[1]].length && br[p[1]].length >= br[p[2]].length);
            const fwd = (bridge, from) => (from === h1 ? bridge : bridge.slice().reverse());   // stored h1 -> h2
            for (const [first, second] of [[h1, h2], [h2, h1]]) for (const p of perms) {
                const A = br[p[0]], B = br[p[1]], C = br[p[2]];
                const main = fwd(A, first);                          // first -> second
                const back = fwd(B, second);                         // second -> first
                const last = fwd(C, first);                          // numbered from the end nearer the main bridgehead 1
                out.push({ order: [first, ...main, second, ...back, ...last], kind: 'bicyclo', br: [A.length, B.length, C.length] });
            }
        }
        // ring double bonds for numbering and the -ene ending
        out.forEach(o => {
            const set = new Set(o.order);
            if (o.kind === 'fused' || o.kind === 'cage' || o.kind === 'spirounion') { o.mb = []; return; }
            const loc = new Map(o.order.map((a, i) => [a, i + 1]));
            o.loc = loc;
            if (o.kind === 'table' || o.kind === 'benzene') { o.mb = []; return; }
            const mb = [];
            o.order.forEach(a => M.nb[a].forEach(x => { if (x.o > 1 && set.has(x.to) && loc.get(x.to) > loc.get(a)) mb.push({ a, b: x.to, o: x.o }); }));
            if (mb.some(x => x.o === 3) && o.kind !== 'carbo') fail('Triple bonds in rings are not covered.');
            o.mb = mb;
        });
        s.cache = out;
        return out;
    }
    /** "1(7)" style locant of a ring double bond when its atoms are not numbered one after the other. */
    function bondLoc(o, x) {
        const p = o.loc.get(x.a), q = o.loc.get(x.b), lo = Math.min(p, q), hi = Math.max(p, q);
        const L = o.order.length;
        if (hi - lo === 1) return String(lo);
        if (o.kind === 'carbo' && lo === 1 && hi === L) return String(L);
        return `${lo}(${hi})`;
    }
    const bondLocNum = (o, x) => { const p = o.loc.get(x.a), q = o.loc.get(x.b); const lo = Math.min(p, q), hi = Math.max(p, q); return o.kind === 'carbo' && lo === 1 && hi === o.order.length ? hi : lo; };

    /** Parent hydride name of a ring numbering (ends in "e"): benzene, pyridine, cyclohex-2-ene, 2-azaspiro[3.5]nonane. */
    function ringName(M, o, prefer, ones) {
        if (o.kind === 'benzene') return o.name;
        if (o.kind === 'fused') return fusedInfo(M, o, prefer, ones).name;
        if (o.kind === 'spirounion') return spiroInfo(M, o, prefer, ones).name;
        if (o.kind === 'cage') return o.entry.name;
        if (o.kind === 'table') {
            const [plain, hw] = o.name.split('|');
            // ring S with =O: 1λ4 (sulfoxide) or 1λ6 (sulfone) before the name: 1λ6-thiolane-1,1-dione
            const lam = o.order.map((a, i) => { if (M.el[a] !== 'S') return ''; const k = M.nb[a].filter(x => x.o === 2 && M.el[x.to] === 'O').length; return k ? `${i + 1}λ${2 + 2 * k}` : ''; }).filter(Boolean);
            const nm = hw && o.order.some(a => M.nb[a].some(x => x.o === 2 && M.el[x.to] === 'O')) ? hw : plain;
            return (lam.length ? lam.join(',') + '-' : '') + nm;
        }
        const L = o.order.length, hetero = [];
        if (o.kind !== 'carbo') HETERO_ORDER.forEach(e => { const locs = o.order.map((a, i) => (M.el[a] === e ? i + 1 : 0)).filter(Boolean); if (locs.length) hetero.push(locs.join(',') + '-' + (locs.length > 1 ? mult(locs.length) : '') + REPL[e]); });
        let core = o.kind === 'carbo' ? 'cyclo' + stem(L) : o.kind === 'spiro' ? `spiro[${o.x}.${o.y}]${stem(L)}` : `bicyclo[${o.br.join('.')}]${stem(L)}`;
        const ene = o.mb.filter(x => x.o === 2).map(x => bondLoc(o, x)), yne = o.mb.filter(x => x.o === 3).map(x => bondLoc(o, x));
        let tail;
        if (!ene.length && !yne.length) tail = 'ane';
        else {
            const sortL = a => a.sort((p, q) => parseFloat(p) - parseFloat(q));
            sortL(ene); sortL(yne);
            const needA = (ene.length > 1 && !yne.length) || yne.length > 1 || (ene.length && yne.length && ene.length > 1);
            tail = (needA ? 'a' : '') + (ene.length ? `-${ene.join(',')}-${ene.length > 1 ? mult(ene.length) : ''}ene` : '') + (yne.length ? `${ene.length ? '' : ''}-${yne.join(',')}-${yne.length > 1 ? mult(yne.length) : ''}yne` : '');
            if (ene.length && yne.length) tail = tail.replace(/ene-/, 'en-');
        }
        // a cycloalkene with one double bond has it at 1,2: the locant is not cited (cyclohexene)
        if (o.kind === 'carbo' && ene.length === 1 && !yne.length && ene[0] === '1' && o.omitEne) tail = 'ene';
        return (hetero.length ? hetero.join('-') : '') + core + tail;
    }

    // ------------------------------------------------------------------ the namer
    function namer(M) {
        const memo = new Map();
        const notes = [];
        const PRINC = M.principal;
        const isPrincipal = f => f.type === PRINC;
        // carbonyl carbons may be chain members; a nitrile carbon only when the nitrile is the principal group
        const chainC = a => M.el[a] === 'C' && !M.inRing[a] && !/^(isoC|ureaC|carbC|guanC|anhC)$/.test(M.role[a] || '') && !(M.role[a] === 'nitrileC' && PRINC !== 'nitrile');

        // ---------------- substituent prefix for the branch at r, reached from atom p of the parent (bond order bo)
        function sub(r, p, bo) {
            const key = r + '|' + p + '|' + bo;
            if (memo.has(key)) return memo.get(key);
            const v = subRaw(r, p, bo); memo.set(key, v); return v;
        }
        function subRaw(r, p, bo) {
            const e = M.el[r];
            if (bo === 2) {
                if (e === 'O') return 'oxo';
                if (e === 'S') return 'sulfanylidene';
                if (e === 'N' && M.diazo.has(r)) return 'diazo';
                if (e === 'N' && !M.charge[r] && !M.inRing[r]) {
                    const rest = M.nb[r].filter(x => x.to !== p);
                    if (!rest.length) return 'imino';
                    const q = rest[0].to, qe = M.el[q];
                    if (qe === 'O') return M.nb[q].length === 1 ? 'hydroxyimino' : wrap(oxyName(sub(M.nb[q].find(x => x.to !== r).to, q, 1))) + 'imino';
                    if (qe === 'N') {                                     // =N-NH-R: hydrazinylidene, 2-phenylhydrazinylidene
                        const pre2 = M.nb[q].filter(x => x.to !== r).map(x => ({ loc: '2', name: sub(x.to, q, x.o) }));
                        return joinPrefix(prefixText(pre2, false), 'hydrazinylidene');
                    }
                    const s2 = sub(q, r, 1);
                    return (isSimple(s2) ? s2 : wrap(s2)) + 'imino';
                }
                if (e === 'C' && !M.inRing[r]) { const s = chainSub(r, p, true); return s; }
                if (e === 'C' && M.inRing[r] && M.systems[M.sysOf[r]].type !== 'fused') {
                    const rs = ringSub(M.systems[M.sysOf[r]], r, p);
                    if (/yl$/.test(rs)) return rs.replace(/yl$/, 'ylidene');      // cyclohexylidene, oxan-4-ylidene
                }
                fail('This double-bonded group is not covered.');
            }
            if (bo === 3) fail('This triple-bonded group is not covered.');
            if (HALO[e]) return HALO[e];
            if (CENTER[e] && M.inRing[r]) return ringSub(M.systems[M.sysOf[r]], r, p);
            if (CENTER[e]) return centerSub(r, p);
            if (e === 'Se') {
                const rest = M.nb[r].filter(x => x.to !== p);
                if (!rest.length) return 'selanyl';
                const s2 = sub(rest[0].to, r, 1);
                return (isSimple(s2) ? s2 : wrap(s2)) + 'selanyl';
            }
            if (e === 'S' && M.sulfinyl.has(r)) return sulfonylName(r, p, 'sulfinyl');
            if (e === 'N' && M.azide.has(r)) return 'azido';
            if (e === 'N' && M.iso.has(r)) return M.iso.get(r);
            if (e === 'N' && !M.charge[r] && !M.inRing[r]) {
                const g = M.guan.find(x => x.Na.includes(r));
                if (g) {                                                  // -NH-C(=NH)-NH2
                    const others = [g.Ni, ...g.Na.filter(a => a !== r)];
                    if (M.nb[r].some(x => x.to !== p && x.to !== g.C) || others.some(a => M.nb[a].length > 1)) fail('Substituted guanidino groups are not covered.');
                    return 'carbamimidamido';
                }
                const yl = M.nb[r].find(x => x.to !== p && x.o === 2 && M.el[x.to] === 'C');
                if (yl) {                                                 // -N=CR2: (propan-2-ylidene)amino, benzylideneamino
                    const s2 = sub(yl.to, r, 2);
                    return (isSimple(s2) || !/[\(\[\{]/.test(s2) ? s2 : wrap(s2)) + 'amino';
                }
                const az = M.nb[r].find(x => x.to !== p && x.o === 2 && M.el[x.to] === 'N');
                if (az) {                                                 // -N=N-R: phenyldiazenyl
                    const R = M.nb[az.to].find(x => x.to !== r);
                    if (!R) return 'diazenyl';
                    const s2 = sub(R.to, az.to, 1);
                    return (isSimple(s2) ? s2 : wrap(s2)) + 'diazenyl';
                }
                const hz = M.nb[r].find(x => x.to !== p && x.o === 1 && M.el[x.to] === 'N' && !M.charge[x.to] && !M.inRing[x.to] && !M.azide.has(x.to));
                if (hz) {                                                 // -NH-NH-R: hydrazinyl, 2-phenylhydrazinyl, 2-(propan-2-ylidene)hydrazinyl
                    const pre2 = M.nb[r].filter(x => x.to !== p && x.to !== hz.to).map(x => ({ loc: '1', name: sub(x.to, r, x.o) }))
                        .concat(M.nb[hz.to].filter(x => x.to !== r).map(x => ({ loc: '2', name: sub(x.to, hz.to, x.o) })));
                    return joinPrefix(prefixText(pre2, false), 'hydrazinyl');
                }
            }
            if (e === 'O') {
                if (M.charge[r] === -1) fail('Charged O is not covered.');
                const rest = M.nb[r].filter(x => x.to !== p);
                if (!rest.length) return 'hydroxy';
                const q = rest[0].to;
                if (M.inRing[r]) fail('Ring O reached as a substituent.');
                if (M.sulfonyl.has(q)) return wrap(sulfonylName(q, r)) + 'oxy';
                if (M.sulfinyl.has(q)) fail('Sulfinate esters are not covered.');
                const qa = acylName(q, r);
                if (qa) return qa === 'acetyl' ? 'acetoxy' : qa === 'benzoyl' ? 'benzoyloxy' : wrap(qa) + 'oxy';
                return oxyName(sub(q, r, 1));
            }
            if (e === 'S' && M.sulfonyl.has(r)) return sulfonylName(r, p);
            if (e === 'S') {
                const rest = M.nb[r].filter(x => x.to !== p);
                if (!rest.length) return 'sulfanyl';
                const s = sub(rest[0].to, r, 1);
                return (isSimple(s) ? s : wrap(s)) + 'thio';
            }
            if (e === 'N') {
                if (M.charge[r] === 1) return 'nitro';
                if (M.inRing[r]) return ringSub(M.systems[M.sysOf[r]], r, p);
                const rest = M.nb[r].filter(x => x.to !== p).map(x => x.to);
                if (!rest.length) return 'amino';
                const acyl = rest.filter(a => acylName(a, r));
                if (acyl.length === 1 && rest.length === 1) {
                    const an = acylName(acyl[0], r);
                    if (an === 'acetyl') return 'acetamido';
                    if (an === 'benzoyl') return 'benzamido';
                    return wrap(an) + 'amino';
                }
                const names = rest.map(a => (acylName(a, r) || sub(a, r, 1)));
                if (names.length === 2 && names[0] === names[1]) return mult(2) + (isSimple(names[0]) ? names[0] : wrap(names[0])) + 'amino';
                const sorted = names.slice().sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
                return sorted.map((s, i) => (i === 0 ? (isSimple(s) ? s : wrap(s)) : wrap(s))).join('') + 'amino';
            }
            if (e !== 'C') fail('Unexpected atom.');
            if (M.inRing[r]) return ringSub(M.systems[M.sysOf[r]], r, p);
            const an = acylName(r, p);
            if (an) return an;
            if (M.role[r] === 'nitrileC') return 'cyano';
            return chainSub(r, p, false);
        }
        /** Acyl groups R-C(=O)- seen from atom p: acetyl, benzoyl, methoxycarbonyl, carbamoyl, formyl, carboxy ... (null if r is no acyl C) */
        function acylName(r, p) {
            if (M.el[r] !== 'C' || M.inRing[r]) return null;
            const dO = M.nb[r].find(x => x.o === 2 && M.el[x.to] === 'O' && M.deg(x.to) === 1);
            const dS = M.nb[r].find(x => x.o === 2 && M.el[x.to] === 'S' && M.deg(x.to) === 1);
            const dN = M.nb[r].find(x => x.o === 2 && M.el[x.to] === 'N' && !M.inRing[x.to]);
            if (!dO && (dS || dN)) {                                      // C(=S)NH2: carbamothioyl; C(=NH)NH2: carbamimidoyl
                const rest = M.nb[r].filter(x => x.to !== p && x.o === 1).map(x => x.to), q = rest[0];
                if (rest.length !== 1 || M.el[q] !== 'N' || M.inRing[q]) return null;
                if (dN && M.nb[dN.to].length > 1) fail('Substituted carbamimidoyl groups are not covered.');
                const ns = M.nb[q].filter(x => x.to !== r).map(x => sub(x.to, q, 1));
                const t = !ns.length ? '' : ns.length === 2 && ns[0] === ns[1] ? mult(2) + (isSimple(ns[0]) ? ns[0] : wrap(ns[0])) : ns.slice().sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1)).map((x, i) => (i || !isSimple(x) ? wrap(x) : x)).join('');
                return t + (dS ? 'carbamothioyl' : 'carbamimidoyl');
            }
            if (!dO) return null;
            const rest = M.nb[r].filter(x => x.to !== dO.to && x.to !== p).map(x => x.to);
            if (!rest.length) return 'formyl';
            if (rest.length > 1) return null;
            const q = rest[0], qe = M.el[q];
            if (HALO[qe]) return HALO[qe] + 'carbonyl';                         // chlorocarbonyl
            if (qe === 'O') {
                if (M.h[q] === 1) return 'carboxy';
                if (M.charge[q] === -1) return 'carboxylato';
                const R = M.nb[q].find(x => x.to !== r).to;
                const rn = sub(R, q, 1);
                return oxyName(rn) + 'carbonyl';
            }
            if (qe === 'N') {
                if (M.inRing[q]) return ringSub(M.systems[M.sysOf[q]], q, r).replace(/yl$/, 'ylcarbonyl').replace(/^(.*)$/, s => s);
                const ns = M.nb[q].filter(x => x.to !== r).map(x => x.to);
                if (!ns.length) return 'carbamoyl';
                const names = ns.map(a => sub(a, q, 1));
                const t = names.length === 2 && names[0] === names[1] ? mult(2) + (isSimple(names[0]) ? names[0] : wrap(names[0])) : names.slice().sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1)).map((s, i) => (i || !isSimple(s) ? wrap(s) : s)).join('');
                return t + 'carbamoyl';
            }
            if (qe === 'C') {
                if (M.inRing[q]) {
                    const s = M.systems[M.sysOf[q]];
                    const rs = ringSubParts(s, q, r);
                    if (rs.benzene) return joinPrefix(rs.prefix, 'benzoyl');
                    return joinPrefix(rs.prefix, rs.base + (rs.attachLoc ? `-${rs.attachLoc}-carbonyl` : 'carbonyl'));
                }
                // alkanoyl: the chain starts at the carbonyl carbon
                const s = chainSub(r, p, false, true);
                return s;
            }
            return null;
        }
        /**
         * R-S(=O)2- seen from atom p: the 2013 prefixes methanesulfonyl, trifluoromethanesulfonyl, benzenesulfonyl,
         * 4-methylbenzene-1-sulfonyl, naphthalene-2-sulfonyl; sulfamoyl for S-N; (R-oxy)sulfonyl for sulfonate S-O.
         */
        function sulfonylName(S, p, word) {
            const nm = sulfonylName0(S, p);
            if (word !== 'sulfinyl') return nm;
            if (!/sulfonyl$/.test(nm)) fail('This sulfinyl group is not covered.');
            return nm.replace(/sulfonyl$/, 'sulfinyl');
        }
        function sulfonylName0(S, p) {
            const rest = M.nb[S].filter(x => x.o === 1 && x.to !== p).map(x => x.to);
            if (rest.length !== 1) fail('This sulfonyl group is not covered.');
            const q = rest[0], qe = M.el[q];
            if (HALO[qe]) return HALO[qe] + 'sulfonyl';                          // chlorosulfonyl
            if (qe === 'O' && !M.nb[q].some(x => x.to !== S)) return M.charge[q] === -1 ? 'sulfonato' : 'sulfo';
            if (qe === 'N') {
                if (M.inRing[q]) return ringSub(M.systems[M.sysOf[q]], q, S) + 'sulfonyl';
                const ns = M.nb[q].filter(x => x.to !== S).map(x => x.to);
                if (!ns.length) return 'sulfamoyl';
                const names = ns.map(a => sub(a, q, 1));
                const t = names.length === 2 && names[0] === names[1] ? mult(2) + (isSimple(names[0]) ? names[0] : wrap(names[0])) : names.slice().sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1)).map((s, i) => (i || !isSimple(s) ? wrap(s) : s)).join('');
                return t + 'sulfamoyl';
            }
            if (qe === 'O') return wrap(oxyName(sub(M.nb[q].find(x => x.to !== S).to, q, 1))) + 'sulfonyl';
            if (qe !== 'C') fail('This sulfonyl group is not covered.');
            if (M.inRing[q]) {
                const rs = ringSubParts(M.systems[M.sysOf[q]], q, S);
                if (rs.benzene) return rs.prefix ? joinPrefix(rs.prefix, 'benzene-1-sulfonyl') : 'benzenesulfonyl';
                return joinPrefix(rs.prefix, rs.base + (rs.attachLoc ? `-${rs.attachLoc}-sulfonyl` : 'sulfonyl'));
            }
            const sn = sub(q, S, 1);
            const ALK = { methyl: 'methanesulfonyl', ethyl: 'ethanesulfonyl', propyl: 'propane-1-sulfonyl', isopropyl: 'propane-2-sulfonyl', butyl: 'butane-1-sulfonyl', 'tert-butyl': '2-methylpropane-2-sulfonyl', benzyl: 'phenylmethanesulfonyl', vinyl: 'ethenesulfonyl' };
            if (ALK[sn]) return ALK[sn];
            const hm = /^((?:di|tri)?(?:fluoro|chloro|bromo|iodo))methyl$/.exec(sn);
            if (hm) return hm[1] + 'methanesulfonyl';
            return wrap(sn) + 'sulfonyl';
        }
        /** Lowest locants at the first point of difference, in order of citation; then plain text order. */
        function cmpNames(a, b) {
            const la = (a.match(/\d+/g) || []).map(Number), lb = (b.match(/\d+/g) || []).map(Number);
            for (let i = 0; i < Math.min(la.length, lb.length); i++) if (la[i] !== lb[i]) return la[i] - lb[i];
            return la.length - lb.length || (a < b ? -1 : a > b ? 1 : 0);
        }
        /** Ligands on one atom, alphabetical, the first unbracketed: tert-butyl(dimethyl), trimethyl(phenyl), chloro(trimethyl) */
        function ligandText(names) {
            const g = new Map(); names.forEach(x => g.set(x, (g.get(x) || 0) + 1));
            const L = [...g.entries()].sort((a, b) => (sortKey(a[0]) < sortKey(b[0]) ? -1 : sortKey(a[0]) > sortKey(b[0]) ? 1 : 0));
            return L.map(([nm, k], i) => {
                const t = k > 1 ? (isSimple(nm) ? mult(k) + nm : MULTC[k] + wrap(nm)) : nm;
                return i === 0 && (isSimple(nm) || k > 1) ? t : wrap(t);
            }).join('');
        }
        /** silyl, germyl, stannyl, boranyl, phosphanyl / phosphoryl prefixes: trimethylsilyl, tert-butyl(dimethyl)silyl, borono, diethoxyphosphoryl */
        function centerSub(r, p) {
            const e = M.el[r], oxo = M.nb[r].some(x => x.o === 2);
            const ligs = M.nb[r].filter(x => x.to !== p && x.o === 1).map(x => sub(x.to, r, 1));
            for (let k = 0; k < M.h[r]; k++) void k;                          // hydrogens on the atom are implied by the prefix
            if (e === 'B' && ligs.length === 2 && ligs.every(l => l === 'hydroxy')) return 'borono';
            if (e === 'P' && oxo) return ligs.length === 2 && ligs.every(l => l === 'hydroxy') ? 'phosphono' : ligandText(ligs) + 'phosphoryl';
            return ligandText(ligs) + CENTER[e][1];
        }
        /** Parents that are not carbon chains or rings: boronic and phosphorus acids / esters, and silane, phosphane ... */
        /** Lowest locants, then the substituent cited first gets the lower locant: urea, guanidine, hydrazine. */
        function numberedParent(options, word, omitSingle) {
            const texts = options.map(sites => {
                const pre = [];
                sites.forEach(([loc, N, excl]) => M.nb[N].forEach(x => { if (!excl.includes(x.to)) pre.push({ loc: String(loc), name: sub(x.to, N, x.o) }); }));
                const omit = omitSingle && pre.length === 1;
                return { locs: pre.map(x => +x.loc).sort((a, b) => a - b), text: joinPrefix(prefixText(omit ? pre.map(x => ({ loc: x.loc, name: x.name })) : pre, omit), word) };
            });
            texts.sort((a, b) => { for (let i = 0; i < Math.min(a.locs.length, b.locs.length); i++) if (a.locs[i] !== b.locs[i]) return a.locs[i] - b.locs[i]; return cmpNames(a.text, b.text); });
            return texts[0].text;
        }
        function specialParent() {
            const acyc = e => { const out = []; for (let i = 0; i < M.n; i++) if (M.el[i] === e && !M.inRing[i]) out.push(i); return out; };
            const isOH = a => M.el[a] === 'O' && M.deg(a) === 1 && M.h[a] === 1;
            const sen = t => (t ? SEN[t] : 99);
            // phosphonium cations and borate anions: methyl(triphenyl)phosphanium, trifluoro(phenyl)borate
            for (let i = 0; i < M.n; i++) if ((M.el[i] === 'P' && M.charge[i] === 1) || (M.el[i] === 'B' && M.charge[i] === -1)) {
                if (M.inRing[i]) fail('Ring phosphonium and borate ions are not covered.');
                return ligandText(M.nb[i].map(x => sub(x.to, i, 1))) + (M.el[i] === 'P' ? 'phosphanium' : 'boranuide');
            }
            // anhydrides: acetic anhydride, acetic benzoic anhydride, di-tert-butyl dicarbonate, trifluoromethanesulfonic anhydride
            if (M.anh.length) {
                if (sen(PRINC) < 1.8) fail('Anhydrides that are not the principal group are not covered.');
                if (M.anh.length > 1) fail('Compounds with two anhydride groups are not covered.');
                const a = M.anh[0];
                if (a.sulf) {
                    const nm = [sulfonylName(a.A, a.O), sulfonylName(a.B, a.O)].map(x => x.replace(/sulfonyl$/, 'sulfonic'));
                    return (nm[0] === nm[1] ? nm[0] : nm.sort().join(' ')) + ' anhydride';
                }
                const ac = [a.A, a.B].map(C => acylName(C, a.O));
                if (ac.every(x => /oxycarbonyl$/.test(x))) {                // R-O-C(=O)-O-C(=O)-O-R: dicarbonates
                    const alk = [a.A, a.B].map(C => { const O2 = M.nb[C].find(x => x.o === 1 && x.to !== a.O && M.el[x.to] === 'O').to; return stripWrap(sub(M.nb[O2].find(x => x.to !== C).to, O2, 1)); });
                    const same = alk[0] === alk[1];
                    return (same ? (isSimple(alk[0]) ? 'di' + (/^(tert|sec)-/.test(alk[0]) ? '-' : '') + alk[0] : 'bis' + wrap(alk[0])) : alk.sort((x, y) => (sortKey(x) < sortKey(y) ? -1 : 1)).join(' ')) + ' dicarbonate';
                }
                const acid = x => (/^acetyl$/.test(x) ? 'acetic' : /benzoyl$/.test(x) ? x.replace(/benzoyl$/, 'benzoic') : /oyl$/.test(x) ? x.replace(/oyl$/, 'oic') : /carbonyl$/.test(x) && !/oxycarbonyl$/.test(x) ? x.replace(/carbonyl$/, 'carboxylic') : /acetyl$/.test(x) ? x.replace(/acetyl$/, 'acetic') : null);
                const nm = ac.map(x => stripWrap(x)).map(acid);
                if (nm.some(x => !x)) fail('This anhydride is not covered.');
                return (nm[0] === nm[1] ? nm[0] : nm.sort((x, y) => (sortKey(x) < sortKey(y) ? -1 : 1)).join(' ')) + ' anhydride';
            }
            // carbonates: dimethyl carbonate, tert-butyl phenyl carbonate
            if (M.carb.length && sen(PRINC) > 2.1) {
                if (M.carb.length > 1) fail('Compounds with two carbonate groups are not covered.');
                const cb = M.carb[0], alk = cb.Rs.map((R, k) => stripWrap(sub(R, cb.Os[k], 1)));
                const same = alk[0] === alk[1];
                return (same ? (isSimple(alk[0]) ? 'di' + (/^(tert|sec)-/.test(alk[0]) ? '-' : '') + alk[0] : 'bis' + wrap(alk[0])) : alk.sort((x, y) => (sortKey(x) < sortKey(y) ? -1 : 1)).join(' ')) + ' carbonate';
            }
            // ureas (1-benzyl-3-phenylurea, thiourea) and guanidines (1-phenylguanidine)
            if (M.ureas.length && sen(PRINC) > 3.2) {
                if (M.ureas.length > 1) fail('Compounds with two urea groups are not covered.');
                const u = M.ureas[0], [a, b] = u.N;
                return numberedParent([[[1, a, [u.C]], [3, b, [u.C]]], [[1, b, [u.C]], [3, a, [u.C]]]], u.thio ? 'thiourea' : 'urea', false);
            }
            if (M.guan.length && sen(PRINC) > 3.3) {
                if (M.guan.length > 1) fail('Compounds with two guanidine groups are not covered.');
                const g = M.guan[0], [a, b] = g.Na;
                return numberedParent([[[1, a, [g.C]], [2, g.Ni, [g.C]], [3, b, [g.C]]], [[1, b, [g.C]], [2, g.Ni, [g.C]], [3, a, [g.C]]]], 'guanidine', false);
            }
            // boronic acids R-B(OH)2: an acid; named on boron unless a carboxylic or sulfonic acid is present
            const bAcid = acyc('B').filter(b => { const L = M.nb[b]; return L.length === 3 && L.filter(x => isOH(x.to)).length === 2 && L.filter(x => M.el[x.to] === 'C').length === 1; });
            if (bAcid.length && !['acid', 'sulfacid'].includes(PRINC)) {
                if (bAcid.length > 1) fail('Compounds with two boronic acid groups are not covered.');
                const B = bAcid[0], C = M.nb[B].find(x => M.el[x.to] === 'C').to, s2 = sub(C, B, 1);
                return (isSimple(s2) ? s2 : wrap(s2)) + 'boronic acid';
            }
            // phosphoric / phosphonic / phosphinic acids and esters: senior to amides, ketones, alcohols, amines
            const pX = acyc('P').filter(a => M.nb[a].some(x => x.o === 2) && M.nb[a].some(x => x.o === 1 && M.el[x.to] === 'O'));
            if (pX.length === 1 && (!PRINC || SEN[PRINC] >= SEN.amide)) {
                const P = pX[0], L = M.nb[P].filter(x => x.o === 1).map(x => x.to);
                const est = L.filter(a => M.el[a] === 'O' && M.nb[a].length === 2 && M.el[M.nb[a].find(x => x.to !== P).to] === 'C');
                const acd = L.filter(isOH), cs = L.filter(a => M.el[a] === 'C');
                if (est.length + acd.length + cs.length === 3) {
                    if (est.length && acd.length) fail('Partial phosphorus esters (hydrogen phosphonates) are not covered.');
                    const word = cs.length === 0 ? 'phosph' + 'ate' : cs.length === 1 ? 'phosphonate' : 'phosphinate';
                    const org = cs.length ? ligandText(cs.map(c => sub(c, P, 1))) : '';
                    const orgT = cs.length === 1 && !isSimple(org) && !/^\(/.test(org) ? wrap(org) : org;
                    if (acd.length) return orgT + word.replace(/ate$/, 'ic acid');
                    const alk = est.map(o => stripWrap(sub(M.nb[o].find(x => x.to !== P).to, o, 1)));
                    const same = alk.every(x => x === alk[0]);
                    const alkT = same ? (alk.length > 1 ? (isSimple(alk[0]) ? mult(alk.length) + alk[0] : MULTC[alk.length] + wrap(alk[0])) : alk[0]) : alk.slice().sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1)).join(' ');
                    return `${alkT} ${orgT}${word}`;
                }
            }
            if (PRINC) return null;
            // hydrazines and hydrazones (phenylhydrazine, 1-benzylidene-2-phenylhydrazine) and diazenes (diphenyldiazene)
            const NN = [];
            for (let i = 0; i < M.n; i++) for (const x of M.nb[i]) if (x.to > i && M.el[i] === 'N' && M.el[x.to] === 'N' && !M.charge[i] && !M.charge[x.to] && !M.inRing[i] && !M.inRing[x.to] && !M.azide.has(i) && !M.azide.has(x.to)) NN.push([i, x.to, x.o]);
            if (NN.length === 1) {
                const [a, b, bo] = NN[0];
                if (bo === 2) return ligandText([a, b].map(N => { const R = M.nb[N].find(x => x.to !== a && x.to !== b); if (!R) fail('Diazene itself is not covered.'); return sub(R.to, N, 1); })) + 'diazene';
                return numberedParent([[[1, a, [b]], [2, b, [a]]], [[1, b, [a]], [2, a, [b]]]], 'hydrazine', true);
            }
            if (NN.length > 1) fail('Compounds with two hydrazine or diazene groups are not covered.');
            // no principal group: the senior parent atom N > P > Si > Ge > Sn > B > O > S > C (P-44.1.2)
            if (M.systems.some(sy => [...sy.atoms].some(a => M.el[a] === 'N'))) return null;
            for (const E of CENTER_ORDER) {
                const at = acyc(E);
                if (!at.length) continue;
                const names = at.map(a => {
                    const oxo = M.nb[a].some(x => x.o === 2);
                    const lt = ligandText(M.nb[a].filter(x => x.o === 1).map(x => sub(x.to, a, 1)));
                    return E === 'P' && oxo ? lt + '-λ5-phosphanone' : lt + CENTER[E][0];
                });
                return names.sort((x, y) => x.length - y.length || (x < y ? -1 : 1))[0];
            }
            return null;
        }
        /** R-yl -> R-oxy (methoxy, 2-methoxyethoxy, phenoxy, 4-chlorophenoxy, tert-butoxy, cyclohexyloxy, (pyridin-3-yl)oxy) */
        function oxyName(rn) {
            const map = { methyl: 'methoxy', ethyl: 'ethoxy', propyl: 'propoxy', isopropyl: 'isopropoxy', butyl: 'butoxy', 'tert-butyl': 'tert-butoxy', phenyl: 'phenoxy', benzyl: 'benzyloxy' };
            if (map[rn]) return map[rn];
            const m = /^(.*?)(methyl|ethyl|propyl|butyl|phenyl)$/.exec(rn);
            if (m && !/\)$/.test(m[1]) && !/yl$/.test(m[1].replace(/-$/, '')) || m && /^[\d,]+-.*[a-z]$/.test(m[1])) {
                const tail = { methyl: 'methoxy', ethyl: 'ethoxy', propyl: 'propoxy', butyl: 'butoxy', phenyl: 'phenoxy' }[m[2]];
                return m[1] + tail;
            }
            if (/(silyl|germyl|stannyl|boranyl|phosphanyl|phosphoryl)$/.test(rn)) return wrap(rn) + 'oxy';   // [(trimethylsilyl)oxy]
            const ym = /^([a-z]+yl)methyl$/.exec(rn);
            if (ym) return ym[1] + 'methoxy';                                                                  // cyclohexylmethoxy
            if (/^cyclo[a-z]+yl$/.test(rn) || /^[a-z]+yl$/.test(rn)) return rn + 'oxy';
            return wrap(rn) + 'oxy';
        }

        // ---------------- chain substituents: longest chain through r, free valence as low as possible
        function chainSub(r, p, ylidene, acyl) {
            const T = new Set(), st = [r]; T.add(r);
            while (st.length) { const u = st.pop(); M.nb[u].forEach(({ to }) => { if (to !== p && !T.has(to) && chainC(to) && !(M.role[to] === 'nitrileC')) { T.add(to); st.push(to); } }); }
            // in an acyl group the chain starts at the carbonyl carbon r
            const chains = acyl ? pathsFrom(r, T) : pathsThrough(r, T);
            let best = null;
            let err = null;
            for (const path of chains) {
                const o = { order: path, loc: new Map(path.map((a, i) => [a, i + 1])), kind: 'chain' };
                let cand; try { cand = evalParent(o, { free: r, from: p, ylidene, acyl }); } catch (e) { if (e instanceof NoName) { err = e; continue; } throw e; }
                if (!best || cmpCand(cand, best) < 0) best = cand;
            }
            if (!best) throw err || new NoName('This group is not covered.');
            return best.subName;
        }
        function pathsThrough(r, T) {
            // all simple paths in the tree T that contain r, as atom arrays (both directions)
            const out = [], adj = a => M.nb[a].map(x => x.to).filter(v => T.has(v));
            const longest = (u, prev) => { let bestP = [u]; for (const v of adj(u)) if (v !== prev) { const q = longest(v, u); if (q.length + 1 > bestP.length) bestP = [u, ...q]; } return bestP; };
            const allFrom = (u, prev) => { const res = [[u]]; for (const v of adj(u)) if (v !== prev) allFrom(v, u).forEach(q => res.push([u, ...q])); return res; };
            const branches = adj(r);
            const arms = [[]].concat(...branches.map(b => allFrom(b, r)));
            for (const a of arms) for (const b of arms) {
                if (a.length && b.length && a[0] === b[0]) continue;
                out.push([...a.slice().reverse(), r, ...b]);
            }
            void longest;
            return out;
        }
        function pathsFrom(r, T) {
            const adj = a => M.nb[a].map(x => x.to).filter(v => T.has(v));
            const all = (u, prev) => { const res = [[u]]; for (const v of adj(u)) if (v !== prev) all(v, u).forEach(q => res.push([u, ...q])); return res; };
            return all(r, -1);
        }

        // ---------------- ring substituents
        function ringSubParts(s, r, p) {
            let best = null, err = null;
            for (const o of numberings(M, s)) {
                let cand; try { cand = evalParent(o, { free: r, from: p, ringSys: s }); } catch (e) { if (e instanceof NoName) { err = e; continue; } throw e; }
                if (!best || cmpCand(cand, best) < 0) best = cand;
            }
            if (!best) throw err || new NoName('This ring is not covered.');
            // equal on every criterion: the name with the lowest locants in order of citation (independent of drawing order)
            const ties = []; for (const o of numberings(M, s)) { let c2; try { c2 = evalParent(o, { free: r, from: p, ringSys: s }); } catch (e) { continue; } if (!cmpCand(c2, best)) ties.push(c2); }
            if (ties.length > 1) return ties.map(c2 => c2.parts).sort((x, y) => cmpNames(x.subName, y.subName))[0];
            return best.parts;
        }
        function ringSub(s, r, p) {
            const parts = ringSubParts(s, r, p);
            return parts.subName;
        }

        // ---------------- evaluating one parent with one numbering
        /**
         * o: a numbering ({ order, loc, kind, ... }); ctx: { free (substituent attachment), from, ylidene, acyl } or {} for the
         * whole molecule. Returns { key: [...] for comparison, name / subName }.
         */
        function evalParent(o, ctx) {
            const atoms = o.order, inP = new Set(atoms), loc = o.loc;
            const isSub = ctx.free !== undefined;
            const suff = [];          // { fg, at (parent atom) }
            const skip = new Set();   // atoms already expressed by the suffix
            if (ctx.from !== undefined) skip.add(ctx.from);
            if (!isSub && PRINC) {
                for (const f of M.fg) {
                    if (!isPrincipal(f)) continue;
                    if (['acid', 'ester', 'amide', 'aldehyde', 'nitrile', 'acidhalide', 'carboxylate', 'thioamide', 'hydrazide', 'amidine', 'thioester'].includes(f.type)) {
                        if (o.kind === 'chain' && inP.has(f.C)) { suff.push({ fg: f, at: f.C }); f.atoms.forEach(a => skip.add(a)); if (f.N !== undefined) skip.add(f.N); if (f.Ni !== undefined) skip.add(f.Ni); }
                        else if (o.kind !== 'chain' && inP.has(f.X) && !inP.has(f.C)) { suff.push({ fg: f, at: f.X }); skip.add(f.C); }
                    } else if (/^(sulfonamide|sulfinamide|sulfacid|sulfester|sulfhalide|sulfanion|sulfonohydrazide)$/.test(f.type)) {
                        if (inP.has(f.X)) { suff.push({ fg: f, at: f.X }); skip.add(f.C); }
                    } else if (f.type === 'ketone' || f.type === 'thione' || f.type === 'ium') {
                        if (inP.has(f.C)) { suff.push({ fg: f, at: f.C }); f.atoms.forEach(a => skip.add(a)); }
                    } else if (f.type === 'imine') {
                        if (inP.has(f.C)) { suff.push({ fg: f, at: f.C }); skip.add(f.N); }
                    } else if (f.type === 'alcohol' || f.type === 'thiol' || f.type === 'olate') {
                        if (inP.has(f.C)) { suff.push({ fg: f, at: f.C }); f.atoms.forEach(a => skip.add(a)); }
                    } else if (f.type === 'amine' || f.type === 'aminium') {
                        const an = f.anchors.find(a => inP.has(a));
                        if (an !== undefined) { suff.push({ fg: f, at: an }); skip.add(f.N); }
                    }
                }
            }
            // prefixes on the parent atoms
            const pre = [];
            for (const a of atoms) {
                for (const x of M.nb[a]) {
                    if (inP.has(x.to) || skip.has(x.to)) continue;
                    if (isSub && x.to === ctx.from) continue;
                    pre.push({ at: a, name: sub(x.to, a, x.o) });
                }
            }
            // ring double bonds (rings) or chain multiple bonds
            let mb = o.mb || [];
            if (o.kind === 'chain') {
                mb = [];
                for (let i = 0; i + 1 < atoms.length; i++) { const bo = M.ord(atoms[i], atoms[i + 1]); if (bo > 1) mb.push({ a: atoms[i], b: atoms[i + 1], o: bo }); }
            }
            const L = atoms.length;
            const mbLoc = x => (o.kind === 'chain' ? Math.min(loc.get(x.a), loc.get(x.b)) : bondLocNum(o, x));
            const heteroLocs = o.kind === 'spiro' || o.kind === 'bicyclo' ? atoms.map((a, i) => (M.el[a] !== 'C' ? i + 1 : 0)).filter(Boolean) : [];
            const heteroSeq = o.kind === 'spiro' || o.kind === 'bicyclo' ? [].concat(...HETERO_ORDER.map(e => atoms.map((a, i) => (M.el[a] === e ? i + 1 : 0)).filter(Boolean))) : [];
            const suffLocs = suff.map(s => loc.get(s.at)).sort((p, q) => p - q);
            const freeLoc = isSub ? [loc.get(ctx.free)] : [];
            let mbLocs = mb.map(mbLoc).sort((p, q) => p - q), eneLocs = mb.filter(x => x.o === 2).map(mbLoc).sort((p, q) => p - q), indLoc = [];
            if (o.kind === 'fused' || o.kind === 'spirounion') {   // indicated hydrogen, then hydro prefixes take the place of the -ene locants
                const ones = !isSub && PRINC === 'ketone' ? suffLocs : [];   // only =O pulls the indicated hydrogen to its position
                const fi = o.kind === 'fused' ? fusedInfo(M, o, ones, ones) : spiroInfo(M, o, ones, ones);
                indLoc = fi.ind === null ? [] : [fi.ind]; mbLocs = fi.hydro;
            }
            const preLocs = pre.map(x => loc.get(x.at)).sort((p, q) => p - q);
            const alpha = pre.slice().sort((x, y) => (sortKey(x.name) < sortKey(y.name) ? -1 : sortKey(x.name) > sortKey(y.name) ? 1 : loc.get(x.at) - loc.get(y.at))).map(x => loc.get(x.at));
            // parent seniority (larger is better, so negate for ascending comparison)
            const ringSen = o.kind === 'chain' ? [] : [
                -(atoms.some(a => M.el[a] === 'N') ? 1 : 0), -(atoms.some(a => M.el[a] !== 'C') ? 1 : 0),
                -(o.entry && o.entry.rings ? o.entry.rings : o.kind === 'benzene' || o.kind === 'table' || o.kind === 'carbo' ? 1 : 2), -L,
                -atoms.filter(a => M.el[a] !== 'C').length
            ];
            const key = {
                nSuff: -suff.length, ringFirst: o.kind === 'chain' ? 1 : 0, ringSen, len: o.kind === 'chain' ? -L : 0,
                nMb: -mb.length, nDb: -mb.filter(x => x.o === 2).length,
                hetero: heteroLocs, heteroSeq, ind: indLoc, free: freeLoc, suff: suffLocs, mb: mbLocs, ene: eneLocs,
                nPre: -pre.length, pre: preLocs, alpha,
                // diesters with different alkyl groups: the group first in alphabetical order gets the lower locant
                rz: atoms.filter(a => M.rs.get(a) === 'R' || M.rs.get(a) === 'r').map(a => loc.get(a)).sort((p, q) => p - q),
                esterAlpha: suff.filter(x => x.fg.type === 'ester').map(x => ({ l: loc.get(x.at), k: sortKey(sub(x.fg.R, x.fg.O2, 1)) })).sort((x, y) => (x.k < y.k ? -1 : x.k > y.k ? 1 : x.l - y.l)).map(x => x.l)
            };
            const cand = { key, o, suff, pre, mb, ctx };
            if (isSub) { cand.parts = subParts(cand); cand.subName = cand.parts.subName; }
            return cand;
        }
        function cmpCand(A, B) {
            const a = A.key, b = B.key;
            const order = ['nSuff', 'ringFirst', 'ringSen', 'len', 'nMb', 'nDb', 'hetero', 'heteroSeq', 'ind', 'free', 'suff', 'mb', 'ene', 'nPre', 'pre', 'alpha', 'esterAlpha', 'rz'];
            for (const k of order) {
                const x = a[k], y = b[k];
                const d = Array.isArray(x) ? cmpSet(x, y) : x - y;
                if (d) return d;
            }
            return 0;
        }

        /** "(2R,3E)-" for the stereocentres and double bonds numbered in this fragment */
        function stereoDesc(o, mb) {
            const items = [];
            o.order.forEach(a => { const d = M.rs.get(a); if (d) items.push([o.loc.get(a), lab(o.loc.get(a)) + d]); });
            (mb || []).forEach(x => {
                if (x.o !== 2) return;
                const d = M.ez.get(Math.min(x.a, x.b) + '-' + Math.max(x.a, x.b)); if (!d) return;
                const l = o.kind === 'chain' ? Math.min(o.loc.get(x.a), o.loc.get(x.b)) : bondLocNum(o, x);
                items.push([l, (o.kind === 'chain' ? lab(l) : bondLoc(o, x)) + d]);
            });
            items.sort((p, q) => p[0] - q[0]);
            return items.length ? '(' + items.map(i => i[1]).join(',') + ')-' : '';
        }
        // ---------------- names
        function chainBase(o, mb, endsInCarbonGroup) {
            const L = o.order.length;
            const ene = mb.filter(x => x.o === 2).map(x => Math.min(o.loc.get(x.a), o.loc.get(x.b))).sort((p, q) => p - q);
            const yne = mb.filter(x => x.o === 3).map(x => Math.min(o.loc.get(x.a), o.loc.get(x.b))).sort((p, q) => p - q);
            void endsInCarbonGroup;
            if (!ene.length && !yne.length) return stem(L) + 'ane';
            const omit = L === 2;   // ethene, ethyne
            const needA = ene.length > 1 || yne.length > 1;
            let t = stem(L) + (needA ? 'a' : '');
            if (ene.length) t += (omit ? '' : `-${ene.join(',')}-`) + (ene.length > 1 ? mult(ene.length) : '') + 'en' + (yne.length ? '' : 'e');
            if (yne.length) t += (omit ? '' : `-${yne.join(',')}-`) + (yne.length > 1 ? mult(yne.length) : '') + 'yne';
            return t;
        }
        /** The name of a substituent group from its best numbering. */
        function subParts(c) {
            const o = c.o, ctx = c.ctx, loc = o.loc;
            const free = loc.get(ctx.free);
            const preList = c.pre.map(x => ({ loc: lab(loc.get(x.at)), name: x.name }));
            if (o.kind === 'chain') {
                const L = o.order.length;
                if (ctx.acyl) {
                    // alkanoyl: the carbonyl carbon is C1 and its =O is part of the name
                    const own = preList.filter(x => !(x.loc === '1' && x.name === 'oxo'));
                    const base = chainBase(o, c.mb);
                    let nm = elide(base, 'oyl') + 'oyl';
                    if (L === 2 && !own.length && !c.mb.length) nm = 'acetyl';
                    if (L === 2 && !c.mb.length && own.length) nm = 'acetyl';
                    const pre = prefixText(own, L === 1);
                    return { subName: stereoDesc(o, c.mb) + joinPrefix(pre, nm) };
                }
                let base = chainBase(o, c.mb);
                const yl = ctx.ylidene ? 'ylidene' : 'yl';
                let nm;
                if (free === 1 && !c.mb.length) nm = stem(L) + yl;
                else nm = elide(base, 'yl') + (L === 1 ? '' : `-${free}-`) + yl;
                if (L === 1) nm = 'meth' + yl;
                const omit = L === 1;
                let pre = prefixText(preList, omit), full = joinPrefix(pre, nm);
                const SPECIAL = { 'propan-2-yl': 'isopropyl', 'butan-2-yl': 'sec-butyl', '2-methylpropan-2-yl': 'tert-butyl', '2-methylpropyl': 'isobutyl', 'ethenyl': 'vinyl', 'eth-1-enyl': 'vinyl', 'prop-2-en-1-yl': 'allyl', 'phenylmethyl': 'benzyl', 'ethynyl': 'ethynyl', 'eth-1-ynyl': 'ethynyl' };
                const sd = stereoDesc(o, c.mb);
                if (L === 2 && c.mb.length === 1 && free === 1 && !ctx.ylidene) full = joinPrefix(pre, c.mb[0].o === 2 ? 'vinyl' : 'ethynyl');
                if (SPECIAL[full] && !sd) full = SPECIAL[full];
                return { subName: sd + full };
            }
            // ring substituent
            const base = ringName(M, o, [], []);
            const benzene = o.kind === 'benzene';
            const carbo = o.kind === 'carbo' && !c.mb.length;
            const pre = prefixText(preList, false), sd = stereoDesc(o, c.mb);
            if (benzene) return { subName: joinPrefix(pre, 'phenyl'), prefix: pre, benzene: true, base: 'benzene', attachLoc: '' };
            if (carbo) return { subName: sd + joinPrefix(pre, base.replace(/ane$/, 'yl')), prefix: pre, base, attachLoc: '' };
            return { subName: sd + joinPrefix(pre, elide(base, 'yl') + `-${lab(free)}-yl`), prefix: pre, base, attachLoc: lab(free) };
        }

        // ---------------- the whole molecule
        function candidates() {
            const out = [];
            M.systems.forEach(s => numberings(M, s).forEach(o => out.push(o)));
            // chains: every path of chain carbons
            const T = new Set(); for (let i = 0; i < M.n; i++) if (chainC(i)) T.add(i);
            const adj = a => M.nb[a].map(x => x.to).filter(v => T.has(v));
            const done = new Set();
            T.forEach(st => {
                const walk = (u, prev, path) => {
                    const p2 = [...path, u];
                    const k = p2.join(',');
                    if (!done.has(k)) { done.add(k); out.push({ order: p2, loc: new Map(p2.map((a, i) => [a, i + 1])), kind: 'chain' }); }
                    adj(u).forEach(v => { if (v !== prev) walk(v, u, p2); });
                };
                walk(st, -1, []);
            });
            return out;
        }
        function wholeName() {
            const sp = specialParent();
            if (sp) return sp;
            // a lone carbamate: R O-C(=O)-N(...) named "R N-...carbamate"
            const est = M.fg.filter(f => f.type === 'ester');
            if (PRINC === 'ester' && est.some(f => f.carbamate)) {
                if (est.length > 1) fail('A carbamate together with another ester is not covered.');
                return carbamateName(est[0]);
            }
            const cands = candidates();
            if (!cands.length) fail('Nothing to name.');
            let best = null, err = null;
            for (const o of cands) {
                let c; try { c = evalParent(o, {}); } catch (e) { if (e instanceof NoName) { err = e; continue; } throw e; }
                if (!best || cmpCand(c, best) < 0) best = c;
            }
            if (!best) throw err || new NoName('Nothing to name.');
            if (PRINC && !best.suff.length) fail('The principal group could not be placed on a parent.');
            // equal on every criterion: the name with the lowest locants in order of citation (independent of drawing order)
            const ties = [];
            for (const o of cands) { let c2; try { c2 = evalParent(o, {}); } catch (e) { continue; } if (!cmpCand(c2, best)) ties.push(c2); }
            if (ties.length > 1) {
                const names = ties.map(c2 => { try { return assemble(c2); } catch (e) { return null; } }).filter(Boolean);
                if (names.length) return names.sort(cmpNames)[0];
            }
            return assemble(best);
        }
        function carbamateName(f) {
            const N = f.X, rn = sub(f.R, f.O2, 1);
            const ns = M.nb[N].filter(x => x.to !== f.C).map(x => ({ loc: 'N', name: sub(x.to, N, 1) }));
            const pre = prefixText(ns, false);
            const alk = stripWrap(rn);
            return `${alk} ${pre ? pre + '-' : ''}carbamate`.replace(/ -/, ' ').replace(/N-([^ ]*)-carbamate$/, 'N-$1carbamate');
        }
        const stripWrap = s => (/^[\(\[\{].*[\)\]\}]$/.test(s) && balanced(s.slice(1, -1)) ? s.slice(1, -1) : s);
        function balanced(s) { let d = 0; for (const ch of s) { if ('([{'.includes(ch)) d++; else if (')]}'.includes(ch)) { d--; if (d < 0) return false; } } return d === 0; }

        function assemble(c) {
            const o = c.o, loc = o.loc, L = o.order.length;
            const chain = o.kind === 'chain';
            const pre = c.pre.map(x => ({ loc: lab(loc.get(x.at)), name: x.name }));
            // N-substituents of a principal amine or amide
            let esterGroups = [];
            const NTYPES = /^(amine|amide|sulfonamide|sulfinamide|aminium|imine|thioamide|hydrazide|amidine|sulfonohydrazide)$/;
            const nS = c.suff.filter(s => NTYPES.test(s.fg.type)), nN = nS.length;
            if (nN > 1 && nS.some(s => /hydrazide|amidine/.test(s.fg.type))) fail('Two hydrazide or amidine groups are not covered.');
            // N1, N4 ... for groups on different atoms; N, N', N'' when two sit on one atom (1,1-dicarboxamide)
            const primes = new Set(nS.map(s => loc.get(s.at))).size < nN;
            let order = nS.slice().sort((p, q) => loc.get(p.at) - loc.get(q.at));
            if (primes && nN <= 4) {
                // N, N', N'' on one atom: the prefix cited first (alphabetically) gets the lowest locant
                const perms = []; const permute = (arr, k) => { if (k === arr.length) { perms.push(arr.slice()); return; } for (let i = k; i < arr.length; i++) { [arr[k], arr[i]] = [arr[i], arr[k]]; permute(arr, k + 1); [arr[k], arr[i]] = [arr[i], arr[k]]; } };
                permute(nS.slice(), 0);
                const seq = pm => [].concat(...pm.map((sx, i) => M.nb[sx.fg.N].filter(x => x.to !== sx.at && x.to !== sx.fg.C).map(x => [sortKey(sub(x.to, sx.fg.N, x.o)), i])))
                    .sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1])).map(x => x[1]);
                order = perms.map(pm => ({ pm, q: seq(pm) })).sort((x, y) => cmpSet(x.q, y.q))[0].pm;
            }
            c.suff.forEach(s => {
                const f = s.fg;
                if (NTYPES.test(f.type)) {
                    const N = f.N, nl = nN < 2 ? 'N' : primes ? 'N' + "'".repeat(order.indexOf(s)) : 'N' + lab(loc.get(s.at));
                    M.nb[N].forEach(x => { if (x.to !== s.at && x.to !== f.C && x.to !== f.N2) pre.push({ loc: nl, name: sub(x.to, N, x.o) }); });
                    // the second N of a hydrazide (N') and the =N of an amidine (N')
                    const N2 = f.N2 !== undefined ? f.N2 : f.Ni;
                    if (N2 !== undefined) M.nb[N2].forEach(x => { if (x.to !== N && x.to !== f.C) pre.push({ loc: "N'", name: sub(x.to, N2, x.o) }); });
                }
                if (f.type === 'ester' || f.type === 'sulfester') esterGroups.push({ loc: loc.get(s.at), name: stripWrap(sub(f.R, f.O2, 1)) });
                if (f.type === 'thioester') esterGroups.push({ loc: loc.get(s.at), name: 'S-' + stripWrap(sub(f.R, f.O2, 1)) });
            });
            const t = PRINC, k = c.suff.length, sl = c.suff.map(s => loc.get(s.at)).sort((p, q) => p - q);
            const nAttach = pre.filter(p => !/^N\d*'*$/.test(p.loc)).length + k;
            if (/^(ium)$/.test(t) && k > 1) fail('Dications are not covered.');
            // locants are left out where nothing else is possible
            const symmetric = o.kind === 'benzene' || (o.kind === 'carbo' && !c.mb.length);
            let omit = (symmetric && nAttach === 1) || (chain && L === 1) || (chain && L === 2 && !c.mb.length && nAttach === 1);
            if (chain && L === 2 && c.mb.length && nAttach <= 1) omit = true;
            const benzene = o.kind === 'benzene';
            let base = chain ? chainBase(o, c.mb) : ringName(M, Object.assign({}, o, { omitEne: false }), PRINC === 'ketone' ? sl : [], PRINC === 'ketone' ? sl : []);
            if (o.kind === 'carbo' && c.mb.length === 1 && c.mb[0].o === 2 && !nAttach) base = 'cyclo' + stem(L) + 'ene';
            // a ring ketone of a fused system may need "added hydrogen": naphthalen-1(2H)-one
            const fi = o.kind === 'fused' ? fusedInfo(M, o, PRINC === 'ketone' ? sl : [], PRINC === 'ketone' ? sl : []) : o.kind === 'spirounion' ? spiroInfo(M, o, PRINC === 'ketone' ? sl : [], PRINC === 'ketone' ? sl : []) : null;
            const locStr = (arr) => (omit ? '' : arr.map(x => lab(x) + (fi && fi.added.has(x) ? `(${lab(fi.added.get(x))}H)` : '')).join(','));
            let name;
            const ringAcyl = !chain;          // ring: carboxylic acid, carboxylate, carbonitrile ...
            const HWd = { F: 'fluoride', Cl: 'chloride', Br: 'bromide', I: 'iodide' }, hw = t === 'acidhalide' && k ? HWd[M.el[c.suff[0].fg.hal]] : '';
            if (t === 'acidhalide' && k > 1) fail('Diacid dihalides are not covered.');
            const acylSuffixes = { acid: ['oic acid', 'carboxylic acid'], ester: ['oate', 'carboxylate'], amide: ['amide', 'carboxamide'], nitrile: ['nitrile', 'carbonitrile'], aldehyde: ['al', 'carbaldehyde'], acidhalide: ['oyl ' + hw, 'carbonyl ' + hw],
                carboxylate: ['oate', 'carboxylate'], thioamide: ['thioamide', 'carbothioamide'], hydrazide: ['hydrazide', 'carbohydrazide'], amidine: ['imidamide', 'carboximidamide'], thioester: ['thioate', 'carbothioate'] };
            const simpleSuffix = { ketone: 'one', alcohol: 'ol', thiol: 'thiol', amine: 'amine', thione: 'thione', olate: 'olate', aminium: 'aminium', imine: 'imine', ium: 'ium' };
            let retained = false;
            if (!t || !k) name = base;
            else if (/^(sulfonamide|sulfinamide|sulfacid|sulfester|sulfhalide|sulfanion|sulfonohydrazide)$/.test(t)) {
                // methanesulfonamide, propane-1-sulfonamide, benzenesulfonic acid, 4-methylbenzene-1-sulfonyl chloride
                const HW = { F: 'fluoride', Cl: 'chloride', Br: 'bromide', I: 'iodide' };
                if (k > 1 && t === 'sulfhalide') fail('Disulfonyl halides are not covered.');
                const m = k > 1 ? mult(k) : '';
                const word = { sulfonamide: 'sulfonamide', sulfinamide: 'sulfinamide', sulfacid: 'sulfonic acid', sulfester: 'sulfonate', sulfanion: 'sulfonate', sulfonohydrazide: 'sulfonohydrazide', sulfhalide: 'sulfonyl ' + (HW[M.el[c.suff[0].fg.hal]] || '') }[t];
                name = base + (omit ? '' : `-${locStr(sl)}-`) + m + word;
            }
            else if (acylSuffixes[t]) {
                const [chs, rs] = acylSuffixes[t];
                if (chain) {
                    const m = k > 1 ? mult(k) : '';
                    name = (m ? base : elide(base, chs)) + m + chs;   // butanoic acid, hexanedioic acid (C1 locant not cited)
                } else {
                    const m = k > 1 ? mult(k) : '';
                    name = base + (omit ? '' : `-${locStr(sl)}-`) + m + rs;
                }
                // retained names: benzoic acid, benzoate, benzamide, benzonitrile, benzaldehyde; acetic acid ...
                if (benzene && k === 1) {
                    const R = { acid: 'benzoic acid', ester: 'benzoate', amide: 'benzamide', nitrile: 'benzonitrile', aldehyde: 'benzaldehyde', acidhalide: 'benzoyl ' + hw, carboxylate: 'benzoate', hydrazide: 'benzohydrazide' }[t];
                    if (R) { name = R; retained = true; }
                }
                if (chain && L === 2 && !c.mb.length) {
                    const R = { acid: 'acetic acid', ester: 'acetate', amide: 'acetamide', nitrile: 'acetonitrile', aldehyde: 'acetaldehyde', acidhalide: 'acetyl ' + hw, carboxylate: 'acetate', hydrazide: 'acetohydrazide' }[t];
                    if (R) { name = R; retained = true; }
                }
                if (chain && L === 1) fail('Formic acid derivatives are not covered.');
            } else {
                const sfx = simpleSuffix[t], m0 = k > 1 ? mult(k) : '', m = /a$/.test(m0) && /^o/.test(sfx) ? m0.slice(0, -1) : m0;
                name = (omit ? elide(base, m + sfx) : (m ? base : elide(base, sfx)) + `-${locStr(sl)}-`) + m + sfx;
                if (omit) name = (m ? base : elide(base, sfx)) + m + sfx;
                if (benzene && k === 1 && t === 'alcohol') { name = 'phenol'; retained = true; }
                if (benzene && k === 1 && t === 'amine') { name = 'aniline'; retained = true; }
                if (benzene && k === 1 && t === 'olate') { name = 'phenolate'; retained = true; }
                if (benzene && k === 1 && t === 'aminium') { name = 'anilinium'; retained = true; }
            }
            // numbering of a retained benzene name starts at the suffix: prefix locants are already relative to it
            // N-substituents next to C-substituents keep their locants: N,1-diphenylmethanimine
            const keepLoc = pre.some(p => /^N/.test(p.loc)) && pre.some(p => !/^N/.test(p.loc));
            let preT = prefixText(pre, (omit && !keepLoc) || (retained && pre.length === 1 && pre.every(p => p.loc === 'N') && false));
            if (retained && !pre.filter(p => p.loc !== 'N').length && omit) preT = prefixText(pre, true);
            let full = stereoDesc(o, c.mb) + joinPrefix(preT, name);
            if ((t === 'ester' || t === 'sulfester' || t === 'thioester') && k) {
                const g = esterGroups;
                let alk;
                if (g.every(x => x.name === g[0].name)) alk = g.length > 1 ? (isSimple(g[0].name) ? mult(g.length) + g[0].name : MULTC[g.length] + wrap(g[0].name)) : g[0].name;
                else alk = g.sort((p, q) => p.loc - q.loc).map(x => `${lab(x.loc)}-${x.name}`).join(' ');
                full = alk + ' ' + full;
            }
            if (M.noxide && M.noxide.length) {               // pyridine 1-oxide, N,N-dimethylmethanamine N-oxide
                const ls = M.noxide.map(N => (loc.has(N) && !chain ? lab(loc.get(N)) : c.suff.some(s => s.fg.N === N) ? 'N' : null));
                if (ls.some(x => x === null)) fail('This N-oxide is not covered.');
                full += ' ' + ls.join(',') + '-' + (ls.length > 1 ? mult(ls.length) : '') + 'oxide';
            }
            return full;
        }

        const nm = wholeName();
        M.stereoNotes.forEach(t => notes.push(t));
        return { name: nm, notes };
    }
    function hasStereoDouble(M) {
        for (let a = 0; a < M.n; a++) for (const x of M.nb[a]) {
            if (x.o !== 2 || x.to < a || (M.inRing[a] && M.inRing[x.to])) continue;
            const side = (u, v) => M.nb[u].filter(y => y.to !== v).length + M.h[u];
            if (M.el[a] === 'C' && M.el[x.to] === 'C' && side(a, x.to) === 2 && side(x.to, a) === 2 && M.h[a] < 2 && M.h[x.to] < 2) {
                const subs = u => M.nb[u].filter(y => y.to !== (u === a ? x.to : a)).length;
                if (subs(a) >= 1 && subs(x.to) >= 1 && !(subs(a) === 2 && M.h[a] === 0 && false)) {
                    const two = u => M.nb[u].filter(y => y.to !== (u === a ? x.to : a)).map(y => y.to);
                    const same = u => { const t = two(u); return t.length === 2 && false; };
                    if (!same(a) && !same(x.to)) return true;
                }
            }
        }
        return false;
    }

    // ------------------------------------------------------------------ salts, hydrates and N-oxides
    const METAL = { Li: ['lithium', 1], Na: ['sodium', 1], K: ['potassium', 1], Rb: ['rubidium', 1], Cs: ['caesium', 1], Ag: ['silver', 1], Mg: ['magnesium', 2], Ca: ['calcium', 2], Sr: ['strontium', 2], Ba: ['barium', 2], Zn: ['zinc', 2], Al: ['aluminium', 3] };
    const INORG = { 'F1|-1': 'fluoride', 'Cl1|-1': 'chloride', 'Br1|-1': 'bromide', 'I1|-1': 'iodide', 'O1|-1': 'hydroxide', 'N1|1': 'ammonium',
        'B1F4|-1': 'tetrafluoroborate', 'F6P1|-1': 'hexafluorophosphate', 'F6Sb1|-1': 'hexafluoroantimonate', 'Cl1O4|-1': 'perchlorate', 'N1O3|-1': 'nitrate',
        'O4S1|-1': 'hydrogen sulfate', 'O4S1|-2': 'sulfate', 'C1O3|-1': 'hydrogen carbonate', 'C1O3|-2': 'carbonate', 'O4P1|-3': 'phosphate', 'O4P1|-2': 'hydrogen phosphate',
        'O4P1|-1': 'dihydrogen phosphate', 'C1N1|-1': 'cyanide', 'N3|-1': 'azide' };
    const NEUTRAL_ADD = { 'F1|0': 'hydrofluoride', 'Cl1|0': 'hydrochloride', 'Br1|0': 'hydrobromide', 'I1|0': 'hydroiodide', 'O1|0': 'hydrate' };
    /** The separate pieces of a drawing (salts, hydrates), each as its own molecule. */
    function pieces(mol) {
        const n = mol.atoms.length, adj = Array.from({ length: n }, () => []);
        mol.bonds.forEach(b => { adj[b.a].push(b.b); adj[b.b].push(b.a); });
        const comp = new Array(n).fill(-1); let k = 0;
        for (let i = 0; i < n; i++) { if (comp[i] >= 0) continue; const st = [i]; comp[i] = k; while (st.length) { const u = st.pop(); adj[u].forEach(v => { if (comp[v] < 0) { comp[v] = k; st.push(v); } }); } k++; }
        const out = [];
        for (let c = 0; c < k; c++) {
            const map = new Map(), atoms = [];
            mol.atoms.forEach((a, i) => { if (comp[i] === c) { map.set(i, atoms.length); atoms.push(a); } });
            if (atoms.every(a => a.el === 'H') && atoms.length === 1) continue;           // a stray H
            out.push({ atoms, bonds: mol.bonds.filter(b => map.has(b.a)).map(b => Object.assign({}, b, { a: map.get(b.a), b: map.get(b.b) })) });
        }
        return out;
    }
    /** A piece that is a simple inorganic ion or HCl / water: { name, charge, add } */
    function simpleIon(m) {
        const heavy = m.atoms.filter(a => a.el !== 'H'), q = m.atoms.reduce((t, a) => t + (a.charge || 0), 0);
        if (heavy.length === 1 && METAL[heavy[0].el]) {
            if (q !== METAL[heavy[0].el][1]) fail(`${heavy[0].el} with charge ${q} is not covered.`);
            return { name: METAL[heavy[0].el][0], charge: q };
        }
        const cnt = {}; heavy.forEach(a => { cnt[a.el] = (cnt[a.el] || 0) + 1; });
        const key = Object.keys(cnt).sort().map(e => e + cnt[e]).join('') + '|' + q;
        if (INORG[key] && !(key === 'N1|1' && m.atoms.length > 1 && m.atoms.some(a => a.el === 'C'))) return { name: INORG[key], charge: q };
        if (NEUTRAL_ADD[key]) return { name: NEUTRAL_ADD[key], charge: 0, add: true };
        if (heavy.some(a => METAL[a.el] || /^(Pd|Pt|Ni|Cu|Fe|Co|Rh|Ru|Ir|Mn|Cr|Ti|Au|Hg|Sn)$/.test(a.el) && heavy.length > 1 && a.el !== 'Sn')) fail('Metal complexes and organometallic compounds are not covered (they are named by coordination nomenclature).');
        return null;
    }
    /** N-oxides: drawn as N+-O-; named on the neutral parent and "N-oxide" / "1-oxide" added. */
    function stripNOxides(mol) {
        const A = mol.atoms, drop = new Set(), atoms = A.map(a => Object.assign({}, a));
        mol.bonds.forEach(b => {
            [[b.a, b.b], [b.b, b.a]].forEach(([N, O]) => {
                if (A[N].el !== 'N' || A[N].charge !== 1 || A[O].el !== 'O' || A[O].charge !== -1 || b.order !== 1) return;
                const os = mol.bonds.filter(x => (x.a === N || x.b === N) && A[x.a === N ? x.b : x.a].el === 'O');
                const ox = mol.bonds.filter(x => x.a === O || x.b === O);
                if (os.length !== 1 || ox.length !== 1) return;              // nitro groups keep their charges
                const nn = mol.bonds.filter(x => (x.a === N || x.b === N) && A[x.a === N ? x.b : x.a].el === 'N');
                if (nn.some(x => x.order === 2)) return;                    // azides, diazo
                drop.add(O); atoms[N].charge = 0; atoms[N]._noxide = true;
            });
        });
        if (!drop.size) return mol;
        const map = new Map(), out = [];
        atoms.forEach((a, i) => { if (!drop.has(i)) { map.set(i, out.length); out.push(a); } });
        return { atoms: out, bonds: mol.bonds.filter(b => map.has(b.a) && map.has(b.b)).map(b => Object.assign({}, b, { a: map.get(b.a), b: map.get(b.b) })) };
    }
    function nameOne(mol) {
        const M = analyse(stripNOxides(mol));
        return namer(M);
    }
    function name(mol) {
        try {
            const ps = pieces(mol);
            if (ps.length <= 1) { const r = nameOne(mol); return { ok: true, name: r.name, notes: r.notes }; }
            // salts and hydrates: each piece named on its own
            const parts = ps.map(m => {
                const si = simpleIon(m);
                if (si) return si;
                const r = nameOne(m);
                return { name: r.name, charge: m.atoms.reduce((t, a) => t + (a.charge || 0), 0), notes: r.notes };
            });
            if (parts.reduce((t, x) => t + x.charge, 0) !== 0) fail('The charges of this salt do not balance.');
            const group = list => { const g = new Map(); list.forEach(x => g.set(x.name, (g.get(x.name) || 0) + 1)); return [...g.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)); };
            const multName = (nm, k) => (k === 1 ? nm : /^[a-z]+$/.test(nm) ? mult(k) + nm : MULTC[k] + wrap(nm));
            const notes = [].concat(...parts.map(x => x.notes || []));
            const adds = parts.filter(x => x.add), main = parts.filter(x => !x.add && !x.charge), ions = parts.filter(x => x.charge);
            let txt;
            if (ions.length) {
                if (main.length) fail('A salt together with a neutral compound is not covered.');
                const cat = group(ions.filter(x => x.charge > 0)), an = group(ions.filter(x => x.charge < 0));
                txt = cat.concat(an).map(([nm, k]) => multName(nm, k)).join(' ');
            } else {
                if (main.length !== 1) fail('Mixtures of compounds are not named.');
                txt = main[0].name;
            }
            group(adds).forEach(([nm, k]) => { txt += ' ' + (k > 1 ? mult(k) : '') + nm; });   // hydrochloride, dihydrate
            return { ok: true, name: txt, notes };
        } catch (e) {
            if (e instanceof NoName) return { ok: false, reason: e.message };
            return { ok: false, reason: 'The name generator could not handle this structure (' + (e && e.message ? e.message : e) + ').' };
        }
    }

    SIW.iupac = { name, _stereo: mol => { try { const M = analyse(mol); return [...M.rs.entries()]; } catch (e) { return []; } } };
    if (typeof module !== 'undefined' && module.exports) module.exports = SIW.iupac;
})(typeof window !== 'undefined' ? window : globalThis);
