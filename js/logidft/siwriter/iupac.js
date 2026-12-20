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
 * Stereochemistry: CIP R/S (rules 1a/1b) for stereocentres drawn with wedged or hashed bonds, also at sulfoxide,
 * sulfinamide and P(V) centres ((S)-2-methylpropane-2-sulfinamide); E/Z of C=C, C=N and N=N double bonds from the drawing
 * (oximes, hydrazones, (E)-diphenyldiazene); axial chirality of biaryls ((Ra)-[1,1'-binaphthalene]-2,2'-diol, Ra = M);
 * pseudo-asymmetric r/s for cis/trans across a ring (CIP rule 5: (1r,4r)-4-methylcyclohexan-1-ol); stereo that is not
 * covered (adamantane positions, ring centres decided by CIP rule 4) is reported in a note.
 * Also: ureas, thioureas, guanidines, carbonates, anhydrides (incl. dicarbonates and sulfonic anhydrides), imines and oximes,
 * hydrazines, hydrazides and hydrazones, diazenes, diazo groups, amidines, thiones, thioamides, thioesters, N-oxides; partly
 * hydrogenated heterocycles (hydro prefixes + indicated hydrogen), Hantzsch-Widman names of any saturated monocycle with
 * O S Se N P Si Ge Sn B, N-bridgehead and other fused bicycles (imidazo[1,2-a]pyridine, purine, azaindoles, naphthyridines,
 * azulene, benzazepines), benzo-fused heterocycles named by Hantzsch-Widman (1,4-benzodiazepine, 2,1,3-benzothiadiazole),
 * thieno[3,2-b]thiophene, pyrrolizine and other 5-5 / 5-6 systems, bridged fused systems (1,4-methanonaphthalene,
 * 4,7-methanoindene), carbolines, 1,10-phenanthroline, acenaphthylene, pyrene, chrysene, triphenylene, tetracene, the
 * steroid skeleton (cyclopenta[a]phenanthrene), pentacene; spiro unions of rings and fused systems (spiro-oxindoles,
 * 1,1'-spirobi[indene]), dispiro and tricyclo von Baeyer systems (cyclophanes), macrocycles by replacement names
 * (oxacyclotetradecan-2-one); ring assemblies (1,1'-biphenyl, 2,2'-bipyridine), multiplicative names
 * (4,4'-methylenedianiline, 4,4'-oxydibenzoic acid), amino acids (N-(tert-butoxycarbonyl)-L-phenylalanine) and sugars
 * (β-D-glucopyranose); isotopes ((²H₃)methoxy, (¹³C)); formamides and formates, chloroformates and carbamoyl chlorides,
 * carbamic acids, semicarbazides, isonitriles, peroxides and peracids, nitroso groups, N-halo amines, acyl ureas and imides;
 * and salts / hydrates named as cation + anion (sodium benzoate, 1-methylpyridin-1-ium iodide, ... hydrochloride, ... dihydrate).
 * Style: IUPAC 2013 forms by default; name(mol, { style: 'chemdraw' }) gives ChemDraw forms (parentheses only, tosyl, p-tolyl, (tert-butyl), carbamates without N-, propionate,
 * pivalate, acrylate, malonate, indoline, chromane, benzo[d]thiazole, triphenylphosphine oxide, ketone oximes, -d3 labels,
 * one stereodescriptor in front). Also hydroxylamines, NHPI
 * esters, disulfanes, sulfates / sulfamates, imidates, acyl azides, peptides, benzo[7]annulene, cubane.
 * Also: onium ions (sulfanium / sulfonium, oxidanium, iodanium, sulfoxonium), diazonium, nitrilium, iminium, amidinium
 * and guanidinium ions, pyrylium, ylides, carbocations and carbanions (ylium / ide), thiolates, betaines (azaniumyl /
 * ammonio); hypervalent λ names (diacetoxy(phenyl)-λ3-iodane, triphenyl-λ5-phosphanylidene, sulfoximines, IBX / DMP);
 * sulfenamides, sulfenyl halides, polysulfanes and diselanes; selenocyanates, selones and selenoesters; thio- and mixed
 * carboxylic-sulfonic anhydrides, diacyl peroxides, thiosulfonates, sulfonyl azides, sulfites; thiocarbonates,
 * xanthates, trithiocarbonates and (di)thiocarbamates (also as carbonothioyl prefixes); ketenes, ketenimines,
 * carbodiimides, cyanamides, triazenes, azoxy compounds, nitramines, nitrile oxides, nitronates, hydroximoyl halides,
 * amidrazones, azidoformates, carbamoyl azides, diphosphates, carbonic monoesters, amine-boranes.
 * Not covered (the result says so instead of guessing): other fused systems and ring systems of six or more rings,
 * metal complexes and organometallics, polymers, sulfamides.
 *
 * name(mol) -> { ok: true, name, notes: [] } | { ok: false, reason }
 * mol: { atoms: [{ el, charge?, radical? }], bonds: [{ a, b, order (1-3), stereo? }] } (hydrogens implicit or drawn).
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT = root.LogiDFT || {};
    const SIW = NS.SIW = NS.SIW || {};

    class NoName extends Error {}
    // IUPAC 2013 names by default; name(mol, { style: 'chemdraw' }) gives ChemDraw-style names: parentheses only,
    // (benzyloxy), (tert-butyl), tosyl, p-tolyl, (methylsulfonyl), tert-butyl (2-hydroxyethyl)carbamate,
    // propionate / pivalate / acrylate, indoline, chromane, (S)-... in front.
    let CD = false;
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

    const SUP = d => String(d).replace(/\d/g, x => '⁰¹²³⁴⁵⁶⁷⁸⁹'[x]), SUB = d => String(d).replace(/\d/g, x => '₀₁₂₃₄₅₆₇₈₉'[x]);
    const ISO_DESC = /^\((?:[\d',]*-)?[⁰¹²³⁴⁵⁶⁷⁸⁹]+[A-Z][a-z]?[₀₁₂₃₄₅₆₇₈₉]*(?:,(?:[\d',]*-)?[⁰¹²³⁴⁵⁶⁷⁸⁹]+[A-Z][a-z]?[₀₁₂₃₄₅₆₇₈₉]*)*\)/;
    /** "(1,1-²H₂)" for the labelled atoms of one parent or substituent (locants left out for a one-atom part) */
    function isoDesc(M, atoms, locOf, omitLoc) {
        if (!M.isoTotal || !Object.keys(M.isoTotal).length) return '';
        const items = {};
        const push = (k, l) => { (items[k] = items[k] || []).push(l); };
        atoms.forEach(a => {
            const l = locOf(a);
            if (M.isoM[a]) push(M.isoM[a] + M.el[a], l);
            Object.entries(M.isoH[a] || {}).forEach(([m, k]) => { for (let t = 0; t < k; t++) push(m + 'H', l); });
        });
        const keys = Object.keys(items).sort((x, y) => { const ex = x.replace(/\d/g, ''), ey = y.replace(/\d/g, ''); return ex < ey ? -1 : ex > ey ? 1 : parseInt(x, 10) - parseInt(y, 10); });
        if (!keys.length) return '';
        const L = x => (typeof x === 'string' ? x : lab(x));
        return '(' + keys.map(k => { const ls = items[k].slice().sort((a, b) => (typeof a === 'string' ? -1 : typeof b === 'string' ? 1 : a - b)), mm = /^(\d+)(\D+)$/.exec(k); return (omitLoc ? '' : ls.map(L).join(',') + '-') + SUP(mm[1]) + mm[2] + (ls.length > 1 ? SUB(ls.length) : ''); }).join(',') + ')';
    }
    // common monosaccharides: their fully specified systematic names (as this generator writes them) -> carbohydrate names
    const SUGARS = {
        "(2S,3R,4S,5S,6R)-6-(hydroxymethyl)tetrahydro-2H-pyran-2,3,4,5-tetrol": "α-D-glucopyranose",
        "(2R,3R,4S,5S,6R)-6-(hydroxymethyl)tetrahydro-2H-pyran-2,3,4,5-tetrol": "β-D-glucopyranose",
        "(2S,3R,4S,5R,6R)-6-(hydroxymethyl)tetrahydro-2H-pyran-2,3,4,5-tetrol": "α-D-galactopyranose",
        "(2R,3R,4S,5R,6R)-6-(hydroxymethyl)tetrahydro-2H-pyran-2,3,4,5-tetrol": "β-D-galactopyranose",
        "(2S,3S,4S,5S,6R)-6-(hydroxymethyl)tetrahydro-2H-pyran-2,3,4,5-tetrol": "α-D-mannopyranose",
        "(2R,3S,4S,5S,6R)-6-(hydroxymethyl)tetrahydro-2H-pyran-2,3,4,5-tetrol": "β-D-mannopyranose",
        "(2R,3S,4R,5R,6S)-6-(hydroxymethyl)tetrahydro-2H-pyran-2,3,4,5-tetrol": "α-L-glucopyranose",
        "(2S,3S,4R,5R,6S)-6-(hydroxymethyl)tetrahydro-2H-pyran-2,3,4,5-tetrol": "β-L-glucopyranose",
        "(2S,3R,4S,5R)-tetrahydro-2H-pyran-2,3,4,5-tetrol": "α-D-xylopyranose",
        "(2R,3R,4S,5R)-tetrahydro-2H-pyran-2,3,4,5-tetrol": "β-D-xylopyranose",
        "(2R,3R,4S,5S)-tetrahydro-2H-pyran-2,3,4,5-tetrol": "α-L-arabinopyranose",
        "(2S,3R,4S,5S)-tetrahydro-2H-pyran-2,3,4,5-tetrol": "β-L-arabinopyranose",
        "(2R,3S,4R,5S,6S)-6-methyltetrahydro-2H-pyran-2,3,4,5-tetrol": "α-L-fucopyranose",
        "(2S,3S,4R,5S,6S)-6-methyltetrahydro-2H-pyran-2,3,4,5-tetrol": "β-L-fucopyranose",
        "(2R,3R,4R,5R,6S)-6-methyltetrahydro-2H-pyran-2,3,4,5-tetrol": "α-L-rhamnopyranose",
        "(2S,3R,4S,5R)-5-(hydroxymethyl)tetrahydrofuran-2,3,4-triol": "α-D-ribofuranose",
        "(2R,3R,4S,5R)-5-(hydroxymethyl)tetrahydrofuran-2,3,4-triol": "β-D-ribofuranose",
        "(2S,4S,5R)-5-(hydroxymethyl)tetrahydrofuran-2,4-diol": "2-deoxy-α-D-ribofuranose",
        "(2R,4S,5R)-5-(hydroxymethyl)tetrahydrofuran-2,4-diol": "2-deoxy-β-D-ribofuranose",
        "(2R,3S,4R,5R)-2-(hydroxymethyl)tetrahydro-2H-pyran-2,3,4,5-tetrol": "β-D-fructopyranose",
        "(2R,3S,4S,5R)-2,5-bis(hydroxymethyl)tetrahydrofuran-2,3,4-triol": "β-D-fructofuranose",
        "(2S,3S,4S,5R)-2,5-bis(hydroxymethyl)tetrahydrofuran-2,3,4-triol": "α-D-fructofuranose",
        "(2R,3S,4S,5R,6S)-2-(hydroxymethyl)-6-methoxytetrahydro-2H-pyran-3,4,5-triol": "methyl α-D-glucopyranoside",
        "(2R,3S,4S,5R,6R)-2-(hydroxymethyl)-6-methoxytetrahydro-2H-pyran-3,4,5-triol": "methyl β-D-glucopyranoside",
        "(2R,3R,4S,5R,6S)-2-(hydroxymethyl)-6-methoxytetrahydro-2H-pyran-3,4,5-triol": "methyl α-D-galactopyranoside",
        "(2R,3R,4S,5R,6R)-2-(hydroxymethyl)-6-methoxytetrahydro-2H-pyran-3,4,5-triol": "methyl β-D-galactopyranoside",
        "(2R,3S,4S,5S,6S)-2-(hydroxymethyl)-6-methoxytetrahydro-2H-pyran-3,4,5-triol": "methyl α-D-mannopyranoside",
        "N-[(2R,3R,4R,5S,6R)-2,4,5-trihydroxy-6-(hydroxymethyl)tetrahydro-2H-pyran-3-yl]acetamide": "2-acetamido-2-deoxy-β-D-glucopyranose",
        "N-[(2S,3R,4R,5S,6R)-2,4,5-trihydroxy-6-(hydroxymethyl)tetrahydro-2H-pyran-3-yl]acetamide": "2-acetamido-2-deoxy-α-D-glucopyranose",
        "(2R,3R,4R,5S,6R)-3-amino-6-(hydroxymethyl)tetrahydro-2H-pyran-2,4,5-triol": "2-amino-2-deoxy-β-D-glucopyranose",
        "(2R,3R,4R,5S)-hexane-1,2,3,4,5,6-hexol": "D-glucitol",
        "(2R,3R,4R,5R)-hexane-1,2,3,4,5,6-hexol": "D-mannitol"
    };
    const SUGARS_N = {}; Object.keys(SUGARS).forEach(k => { SUGARS_N[k.replace(/[\[{]/g, '(').replace(/[\]}]/g, ')')] = SUGARS[k]; });
    /**
     * ChemDraw forms of whole-name pieces: benzenesulfonamide, indoline, isoindoline-1,3-dione, chromane, chroman-4-one,
     * 2H-chromen-2-one. A hydro prefix that joins a substituent prefix loses its hyphen (5-chloroindoline).
     */
    function cdPost(nm) {
        const B = '(^|[\\s(\\[]|-)';
        const R = [
            [new RegExp(B + '1,3-dihydro-2H-indol-2-one', 'g'), '$1indolin-2-one'],
            [new RegExp(B + '2H-indole-2,3\\(1H\\)-dione', 'g'), '$1indoline-2,3-dione'],
            [new RegExp(B + '1H-isoindole-1,3\\(2H\\)-dione', 'g'), '$1isoindoline-1,3-dione'],
            [new RegExp(B + '(\\d+(?:,\\d+)?-(?:di)?oxo)-1,3-dihydro-2H-isoindol-2-yl', 'g'), '$1$2isoindolin-2-yl'],
            [new RegExp(B + '2,3-dihydro-1H-isoindol-1-one', 'g'), '$1isoindolin-1-one'],
            [new RegExp(B + '2,3-dihydro-1H-isoindol(?=e|-)', 'g'), '$1isoindolin'],
            [new RegExp(B + '2,3-dihydro-1H-indol(?=e|-)', 'g'), '$1indolin'],
            [new RegExp(B + "spiro\\[(.*?)-indol\\]-2'\\(1'H\\)-one", 'g'), "$1spiro[$2-indolin]-2'-one"],
            [new RegExp(B + '2,3-dihydro-4H-chromen-4-one', 'g'), '$1chroman-4-one'],
            [new RegExp(B + '3,4-dihydro-2H-chromen(?=e|-)', 'g'), '$1chroman'],
            [new RegExp(B + '3,4-dihydro-1H-isochromen(?=e|-)', 'g'), '$1isochroman'],
            [/(chroman)e(?=-\d)/g, '$1'],
            // fusion names ChemDraw writes with letters: benzo[d]thiazole, benzo[b]thiophene, benzo[d][1,3]dioxole
            [new RegExp(B + '1-benzothiophen', 'g'), '$1benzo[b]thiophen'], [new RegExp(B + '1-benzofuran', 'g'), '$1benzofuran'],
            [new RegExp(B + '1,3-benzothiazol', 'g'), '$1benzo[d]thiazol'], [new RegExp(B + '1,3-benzoxazol', 'g'), '$1benzo[d]oxazol'],
            [new RegExp(B + '(\\d+H-)?benzimidazol', 'g'), '$1$2benzo[d]imidazol'], [new RegExp(B + '(?:2H-)?1,3-benzodioxol', 'g'), '$1benzo[d][1,3]dioxol'],
            [new RegExp(B + '2,1,3-benzothiadiazol', 'g'), '$1benzo[c][1,2,5]thiadiazol'], [new RegExp(B + '2,1,3-benzoxadiazol', 'g'), '$1benzo[c][1,2,5]oxadiazol'],
            [new RegExp(B + '(\\d+H-)?1,2,3-benzotriazol', 'g'), '$1$2benzo[d][1,2,3]triazol'], [new RegExp(B + '1,4-benzodioxin', 'g'), '$1benzo[b][1,4]dioxin'],
            [new RegExp(B + '(\\d+H-)?1,4-benzodiazepin', 'g'), '$1$2benzo[e][1,4]diazepin'], [new RegExp(B + '(\\d+H-)?1,4-benzoxazin', 'g'), '$1$2benzo[b][1,4]oxazin'],
            [new RegExp(B + '(\\d+H-)?1,4-benzothiazin', 'g'), '$1$2benzo[b][1,4]thiazin']
        ];
        let out = nm.replace(/benzene-1-sulf(on|in)/g, 'benzenesulf$1').replace(/1-benzopyran/g, 'chromene').replace(/2-benzopyran/g, 'isochromene').replace(/(chromene)-([\d,]+(?:\(\d+H\))?-)(?=[aeiouy])/g, 'chromen-$2');
        R.forEach(([re, to]) => {
            out = out.replace(re, (...m) => {
                const pre = m[1], body = to.replace(/\$(\d)/g, (_, d) => (d === '1' ? '' : m[Number(d)] || ''));
                return (pre === '-' && !/^\d/.test(body) ? '' : pre) + body;
            });
        });
        // deuterium as ChemDraw writes it: (methoxy-d3)benzene, N-(methyl-d3)aniline, benzene-d6
        out = out.replace(/(^|[\s(\[-])\((?:([\d',]+)-)?²H([₀₁₂₃₄₅₆₇₈₉]*)\)([a-z]+)(?=$|[)\s\]-])/g, (m0, pre, locs, n, word, off, str) => {
            const k = n ? n.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, x => '₀₁₂₃₄₅₆₇₈₉'.indexOf(x)) : '';
            const t = word + '-' + (locs && !(word === 'benzene' && k === '6') ? locs + '-' : '') + 'd' + k;
            const after = str[off + m0.length];
            const whole = (pre === '' || pre === ' ') && (after === undefined || (after === ' ' && /yl$/.test(word)));
            if (whole || (pre === '(' && after === ')')) return pre + t;
            return m0;
        });
        out = out.replace(/chromane-(\d)/g, 'chroman-$1').replace(/indoline-(\d+)-yl/g, 'indolin-$1-yl');
        return out;
    }
    /**
     * ChemDraw: a name with one stereodescriptor carries it in front of the word it belongs to:
     * N-((S)-1-phenylethyl)acetamide -> (S)-N-(1-phenylethyl)acetamide; methyl (S)-2-... stays.
     */
    function cdHoist(nm) {
        const re = /\((?:[\dN'a-d]*(?:Ra|Sa|[RSEZrs]))(?:,[\dN'a-d]*(?:Ra|Sa|[RSEZrs]))*\)-/g;
        const all = nm.match(re) || [];
        if (all.length !== 1 || all[0].includes(',')) return nm;
        const g = all[0], at = nm.indexOf(g);
        // the word (space-separated at bracket depth 0) that holds it
        let d = 0, start = 0;
        for (let i = 0; i < at; i++) { const ch = nm[i]; if ('([{'.includes(ch)) d++; else if (')]}'.includes(ch)) d--; else if (ch === ' ' && d === 0) start = i + 1; }
        if (at === start) return nm;
        let rest = nm.slice(at + g.length), head = nm.slice(start, at);
        // 4-((E)-styryl)benzoic acid -> (E)-4-styrylbenzoic acid
        if (head.endsWith('(')) {
            let d2 = 0, j = 0;
            for (; j < rest.length; j++) { const ch = rest[j]; if ('([{'.includes(ch)) d2++; else if (')]}'.includes(ch)) { if (!d2) break; d2--; } }
            const inner = rest.slice(0, j);
            if (j < rest.length && isSimple(inner)) { head = head.slice(0, -1); rest = inner + rest.slice(j + 1); }
        }
        return nm.slice(0, start) + g + head + rest;
    }
    /** Brackets nest as ( ), [ ( ) ], { [ ( ) ] }. */
    function wrap(s) {
        if (CD) return '(' + s + ')';
        if (s.includes('{')) return '(' + s + ')';
        if (s.includes('[') && !/^\w*spiro\[|bicyclo\[/.test(s.replace(/^[\d,-]*/, '')) && /\[[^\]]*\(/.test(s)) return '{' + s + '}';
        if (/\((?![\d.]+\))/.test(s.replace(/(spiro|bicyclo)\[[\d.]+\]/g, ''))) return '[' + s + ']';
        return '(' + s + ')';
    }
    // a substituent needs brackets when it holds locants, is substituted, or starts with something that could be read on
    const SIMPLE = /^(methyl|ethyl|propyl|butyl|pentyl|hexyl|heptyl|octyl|nonyl|decyl|isopropyl|isobutyl|sec-butyl|tert-butyl|vinyl|allyl|ethynyl|phenyl|benzyl|cyclo\w+yl|methoxy|ethoxy|propoxy|isopropoxy|butoxy|tert-butoxy|phenoxy|benzyloxy|hydroxy|amino|nitro|cyano|formyl|carboxy|carbamoyl|acetyl|benzoyl|acetoxy|oxo|fluoro|chloro|bromo|iodo|sulfanyl|sulfamoyl|azido|diazo|isocyano|nitroso|hydroperoxy|formamido|formyloxy|imino|azaniumyl|carboxylato|sulfonato|oxido|sulfido|isocyanato|isothiocyanato|cyanato|thiocyanato|selenocyanato|isoselenocyanato|sulfino|borono|phosphono|sulfo|selanyl|methylidene|acetamido|benzamido|methoxycarbonyl|ethoxycarbonyl)$/;
    const SIMPLE_CD = /^(methyl|ethyl|propyl|butyl|pentyl|hexyl|heptyl|octyl|nonyl|decyl|isopropyl|isobutyl|isopentyl|neopentyl|vinyl|allyl|ethynyl|phenyl|benzyl|phenethyl|benzhydryl|trityl|mesityl|cyclo\w+yl|methoxy|ethoxy|propoxy|isopropoxy|butoxy|phenoxy|hydroxy|amino|nitro|cyano|formyl|carboxy|carbamoyl|acetyl|benzoyl|acetoxy|oxo|thioxo|fluoro|chloro|bromo|iodo|mercapto|sulfamoyl|azido|diazo|isocyano|nitroso|hydroperoxy|formamido|formyloxy|carboxylato|sulfonato|oxido|sulfido|isocyanato|isothiocyanato|cyanato|thiocyanato|selenocyanato|isoselenocyanato|sulfino|borono|phosphono|sulfo|selanyl|methylidene|acetamido|benzamido|styryl|ammonio|guanidino|ureido|tosyl|propionyl|butyryl|isobutyryl|pivaloyl|acryloyl|methacryloyl|propionamido|butyramido|isobutyramido|pivalamido|acrylamido|imino|hydrazinyl|carbamimidoyl|carbamothioyl)$/;
    const isSimple = s => { const t = String(s).replace(ISO_DESC, ''); if (CD && t !== String(s)) return false; return CD ? SIMPLE_CD.test(t) || /^(methyl|ethyl|propyl|butyl|benzyl|isopropyl|cyclo[a-z]+)idene$/.test(t) : SIMPLE.test(t); };
    // tert-butyl is bracketed on its own in ChemDraw names, but multiplied without brackets: 4-(tert-butyl)phenol, 2,6-di-tert-butylphenol
    const isSimpleMult = s => isSimple(s) || (CD && /^(tert|sec)-(butyl|butoxy|pentyl)$/.test(s));
    // alphanumerical order: italic and multiplying parts of a simple prefix do not count, those inside a compound one do
    const noStereo = s => s.replace(/\((?:[\dNa-d']*(?:Ra|Sa|[RSEZrs]),?)+\)-/g, '').replace(/\((?:[\d',]*-)?[⁰¹²³⁴⁵⁶⁷⁸⁹][^()]*\)/g, '');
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
            const sm = isSimpleMult(nm);
            const k = locs.length, body = k === 1 ? (simple ? nm : wrap(nm)) : (sm ? mult(k) + (/^(tert|sec)-/.test(nm) ? '-' : '') + nm : (MULTC[k] || fail('too many identical groups')) + wrap(nm));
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
        const wedges = [], hpos = Array.from({ length: n }, () => []), isoH = Array.from({ length: n }, () => ({}));
        A.forEach((a, i) => {
            if (!keep[i]) return;
            if (typeof a.el !== 'string' || !/^[A-Z][a-z]?$/.test(a.el)) fail('The drawing has an atom with an unknown element.');
            if (!(a.el in VAL)) fail(/^(He|Ne|Ar|Kr|Xe|Te|As|Sb|Bi|At|Po)$/.test(a.el) ? `${a.el} is outside what the name generator covers (C, H, N, O, S, Se, P, B, Si, Ge, Sn, F, Cl, Br, I).` : `${a.el}: metal complexes and organometallic compounds are not covered (they are named by coordination nomenclature). Salts of simple metal ions are named when the ions are drawn as separate pieces.`);
            if (a.radical) fail('Radicals are not covered.');
        });
        for (const b of mol.bonds) {
            if (!(b.a >= 0 && b.a < n0 && b.b >= 0 && b.b < n0) || b.a === b.b || ![1, 2, 3].includes(b.order)) fail('The drawing has a bond that cannot be read.');
            const ia = idx[b.a], ib = idx[b.b];
            if (ia < 0 && ib < 0) continue;
            if (ia < 0 || ib < 0) {
                const hv = ia < 0 ? ib : ia, H = A[ia < 0 ? b.a : b.b];
                hx[hv] += 1;
                if (H.iso && H.iso !== 1) isoH[hv][H.iso] = (isoH[hv][H.iso] || 0) + 1;   // ²H, ³H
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
            if ((e === 'S' || e === 'Se') && !charge[i] && sumO(i) > 2) v = sumO(i) <= 4 ? 4 : 6;          // S(IV) / S(VI): sorted out with the groups
            if ((e === 'S' || e === 'Se') && charge[i] === 1) v = sumO(i) > 3 ? 5 : 3;                       // sulfonium, sulfoxonium
            if ((e === 'S' || e === 'Se') && charge[i] === -1) v = 1;                                        // thiolate
            if (e === 'I' && !charge[i] && sumO(i) > 1) v = sumO(i) <= 3 ? 3 : sumO(i) <= 5 ? 5 : 7;         // λ3- and λ5-iodanes
            if (e === 'I' && charge[i] === 1) v = 2;                                                         // iodonium
            if (e === 'O' && charge[i] === 1) v = 3;                                                         // oxonium, pyrylium
            if (e === 'C' && charge[i]) v = 3;                                                               // carbocations and carbanions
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
            const nitroN = el[i] === 'N' && q === 1 && (nb[i].filter(x => el[x.to] === 'O').length === 2 || (nb[i].length === 3 && nb[i].every(x => el[x.to] === 'O')));   // nitro, nitrate ester
            const nitroO = el[i] === 'O' && q === -1 && nb[i].length === 1 && el[nb[i][0].to] === 'N' && charge[nb[i][0].to] === 1;
            const azN = azideMid(i) || (el[i] === 'N' && q === -1 && nb[i].length === 1 && azideMid(nb[i][0].to));
            const diazoN = el[i] === 'N' && q === 1 && nb[i].length === 2 && nb[i].every(x => x.o === 2) && nb[i].some(x => el[x.to] === 'C') && nb[i].some(x => el[x.to] === 'N' && charge[x.to] === -1);
            const diazoT = el[i] === 'N' && q === -1 && nb[i].length === 1 && nb[i][0].o === 2 && el[nb[i][0].to] === 'N' && charge[nb[i][0].to] === 1;
            const ammonium = el[i] === 'N' && q === 1 && nb[i].every(x => !charge[x.to]) && nb[i].filter(x => x.o === 2).length <= 1;   // aminium, pyridinium, iminium
            const onium = (el[i] === 'P' && q === 1 || el[i] === 'B' && q === -1) && nb[i].every(x => x.o === 1);
            const isocy = (el[i] === 'N' && q === 1 && nb[i].length === 2 && nb[i].some(x => x.o === 3 && el[x.to] === 'C' && charge[x.to] === -1 && nb[x.to].length === 1)) || (el[i] === 'C' && q === -1 && nb[i].length === 1 && nb[i][0].o === 3 && el[nb[i][0].to] === 'N' && charge[nb[i][0].to] === 1);
            const oxide = el[i] === 'O' && q === -1 && nb[i].length === 1 && nb[i][0].o === 1 && /^(C|S|P)$/.test(el[nb[i][0].to]);   // carboxylate, alkoxide, sulfonate, phosphate
            const chalc = /^(S|Se)$/.test(el[i]) && ((q === 1 && nb[i].length >= 3) || (q === -1 && nb[i].length === 1 && el[nb[i][0].to] === 'C'));   // sulfonium, sulfoxonium, thiolate
            const oxon = el[i] === 'O' && q === 1 && nb[i].reduce((t, x) => t + x.o, 0) === 3;                     // oxonium, pyrylium
            const iodon = el[i] === 'I' && q === 1 && nb[i].length === 2 && nb[i].every(x => x.o === 1 && el[x.to] === 'C');
            const carb = el[i] === 'C' && (q === 1 || q === -1) && nb[i].every(x => !charge[x.to] || (el[x.to] === 'N' && charge[x.to] === 1));   // carbenium, carbanion, pyridinium ylide
            const diazon = el[i] === 'N' && q === 1 && nb[i].length === 2 && nb[i].some(x => x.o === 3 && el[x.to] === 'N' && nb[x.to].length === 1) && nb[i].some(x => x.o === 1 && el[x.to] === 'C');
            const nitril = el[i] === 'N' && q === 1 && nb[i].some(x => x.o === 3 && el[x.to] === 'C') && !nb[i].some(x => charge[x.to]);
            const ylN = el[i] === 'N' && q === 1 && nb[i].some(x => el[x.to] === 'C' && charge[x.to] === -1);
            const nitron = el[i] === 'N' && q === 1 && nb[i].length === 3 && nb[i].filter(x => el[x.to] === 'O' && charge[x.to] === -1).length >= 1 && nb[i].some(x => x.o === 2);   // nitronate, azoxy, nitrone
            if (!nitroN && !nitroO && !azN && !diazoN && !diazoT && !ammonium && !onium && !oxide && !isocy && !chalc && !oxon && !iodon && !carb && !diazon && !nitril && !nitron && !ylN) fail('These charged atoms are not covered (covered: nitro, azido, diazo, ammonium, pyridinium-type, phosphonium, borate, carboxylate, sulfonate, alkoxide).');
        });
        {   // a zwitterion (inner salt) is not named here
            const pos = charge.some((q, i) => q > 0 && !(el[i] === 'N' && nb[i].some(x => charge[x.to] < 0))), neg = charge.some((q, i) => q < 0 && !nb[i].some(x => charge[x.to] > 0));   // isonitriles pair up too
            // phosphate inner salts with a quaternary ammonium (phosphocholine) are named; other zwitterions are not
            // inner salts named here: ammonium with a carboxylate, sulfonate or phosphate (betaines, amino acids, taurine, phosphocholine)
            const pz = charge.every((q, i) => !q || (q < 0 && el[i] === 'O' && nb[i].length === 1 && /^(C|S|P)$/.test(el[nb[i][0].to])) || (q > 0 && el[i] === 'N' && nb[i].every(x => x.o === 1 && el[x.to] === 'C')) || (q > 0 && nb[i].some(x => charge[x.to] < 0)) || (q < 0 && nb[i].some(x => charge[x.to] > 0)));
            if (pos && neg && !pz) fail('Zwitterions (inner salts) are not covered.');
        }
        const M = { n, el, h, nb, charge, stereo: stereo.length > 0, xy, hasXY, wedges, hpos };
        M.noxide = []; A.forEach((a, i) => { if (keep[i] && a._noxide) M.noxide.push(idx[i]); });
        M.soxide = new Map(); A.forEach((a, i) => { if (keep[i] && a._soxide) M.soxide.set(idx[i], a._soxide); });
        // isotope labels: ²H / ³H on carbon, ¹³C / ¹⁴C and ¹⁵N in the skeleton
        M.isoH = isoH; M.isoM = new Array(n).fill(0); M.isoTotal = {};
        A.forEach((a, i) => { if (keep[i] && a.iso && a.iso !== { C: 12, N: 14, O: 16, S: 32 }[a.el]) M.isoM[idx[i]] = a.iso; });
        for (let i = 0; i < n; i++) {
            if (Object.keys(isoH[i]).length && el[i] !== 'C') fail('Isotope labels on hydrogens of O, N or S are not covered (only on carbon).');
            if (M.isoM[i] && el[i] !== 'C' && el[i] !== 'N') fail('Isotope labels on this element are not covered (covered: ²H, ³H, ¹³C, ¹⁴C, ¹⁵N).');
            Object.entries(isoH[i]).forEach(([m, k]) => { M.isoTotal[m + 'H'] = (M.isoTotal[m + 'H'] || 0) + k; });
            if (M.isoM[i]) M.isoTotal[M.isoM[i] + el[i]] = (M.isoTotal[M.isoM[i] + el[i]] || 0) + 1;
        }
        A.forEach((a, i) => { if (!keep[i] && a.iso && a.iso !== 1 && !mol.bonds.some(b => b.a === i || b.b === i)) fail('A lone isotope-labelled hydrogen is drawn.'); });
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
        } else if (s.blocks.length === 3 && s.blocks.every(b => cyc(b) === 1)) {
            // dispiro[4.2.4^8.2^5]tetradecane: a middle ring sharing one atom with each end ring
            const sh = (x, y) => [...x.atoms].filter(a => y.atoms.has(a));
            const mid = s.blocks.find(b => s.blocks.every(c => c === b || sh(b, c).length === 1));
            if (!mid) fail('This ring system is not covered.');
            const ends = s.blocks.filter(b => b !== mid);
            if (sh(ends[0], ends[1]).length) fail('This ring system is not covered.');
            const sps = ends.map(b => sh(b, mid)[0]);
            if (sps[0] === sps[1]) fail('Ring systems with three rings on one spiro atom are not covered.');
            const cyOf = b => cycleOrder(M, [...b.atoms]);
            if ([mid, ...ends].some(b => aromatic(M, cyOf(b)))) fail('Spiro compounds with an aromatic ring are not covered.');
            s.type = 'dispiro'; s.mid = cyOf(mid); s.ends = ends.map(cyOf); s.sps = sps;
        } else if (s.blocks.length === 2 && s.blocks.every(b => cyc(b) <= 4)) {
            // spiro union of rings and ortho-fused bicycles: spiro[cyclopentane-1,3'-indole], 1,1'-spirobi[indene]
            const shared = [...s.blocks[0].atoms].filter(a => s.blocks[1].atoms.has(a));
            if (shared.length !== 1) fail('This ring system is not covered.');
            const comps = s.blocks.map(b => { const x = { blocks: [b], atoms: b.atoms }; classify(M, x); return x; });
            if (comps.some(x => !(x.type === 'mono' && !x.arom) && x.type !== 'fused')) fail('Spiro compounds of these rings are not covered.');
            s.type = 'spirounion'; s.comps = comps; s.spiro = shared[0];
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
                const bm = benzoFused(M, heads, [smallest[1], smallest[2]]);
                if (bm.length) { s.type = 'fused'; s.fused = bm; return; }
            }
            if (aromatic(M, ringA) || aromatic(M, ringB)) fail('This fused ring system is not covered yet (covered: naphthalene, quinoline, isoquinoline, quinoxaline, quinazoline, indole, indene, benzofuran, benzothiophene, benzimidazole, indazole, benzoxazole, benzothiazole, 1,3-benzodioxole, chromene and their hydro forms).');
        } else if (s.blocks.length === 1 && cyc(s.blocks[0]) === 3) {
            // a two-carbon bridge is etheno when it carries the double bond, ethano otherwise
            const bridgeOk = m => { if (!/eth[ae]no/.test(m.entry.name)) return true; const b9 = m.order[m.entry.pos.indexOf(9)], b10 = m.order[m.entry.pos.indexOf(10)]; if (b9 === undefined || b10 === undefined) return false; return (M.ord(b9, b10) === 2) === /etheno/.test(m.entry.name); };
            const at = [...s.atoms], fm = [].concat(...T3.map(T => templateMatches(M, at, T)), ...TB.map(T => templateMatches(M, at, T).filter(bridgeOk)));
            if (!fm.length && vonBaeyer3(M, s)) return;
            if (!fm.length) fail('This three-ring system is not covered (covered: carbazole, fluorene, anthracene, phenanthrene, acridine, phenanthridine, dibenzofuran, dibenzothiophene, xanthene, thioxanthene, phenothiazine, phenoxazine, phenazine, adamantane and their hydro forms).');
            s.type = 'fused'; s.fused = fm;
        } else if (s.blocks.length === 1 && cyc(s.blocks[0]) === 4) {
            const at = [...s.atoms], fm = [].concat(...T4.map(T => templateMatches(M, at, T)));
            if (!fm.length) fail('This four-ring system is not covered (covered: pyrene, chrysene, triphenylene, tetracene and their hydro forms; steroids are named by steroid nomenclature, which is not covered).');
            s.type = 'fused'; s.fused = fm;
        } else if (s.blocks.length === 1 && cyc(s.blocks[0]) === 5) {
            const at = [...s.atoms], fm = [].concat(...T5.map(T => templateMatches(M, at, T)));
            if (!fm.length) fail('This five-ring system is not covered (covered: pentacene, cubane).');
            s.type = 'fused'; s.fused = fm;
        } else fail('Ring systems with six or more rings are not covered.');
    }
    /** Tricyclic von Baeyer system (cyclophanes, bridged bicycles): tricyclo[8.2.2.2^4,7]hexadecane. True when set up. */
    function vonBaeyer3(M, s) {
        const at = [...s.atoms], inS = new Set(at), adj = a => M.nb[a].map(x => x.to).filter(v => inS.has(v));
        if (at.length > 40) return false;
        // no aromatic ring may be ortho-fused (that needs a fusion name)
        const cycles = [], seen = new Set();
        const dfs = (start, cur, path, used) => {
            for (const v of adj(cur)) {
                if (v === start && path.length > 2) { const key = path.slice().sort((p, q) => p - q).join(); if (!seen.has(key)) { seen.add(key); cycles.push(path.slice()); } continue; }
                if (used.has(v) || v < start) continue;
                used.add(v); path.push(v); dfs(start, v, path, used); path.pop(); used.delete(v);
            }
        };
        at.forEach(a => dfs(a, a, [a], new Set([a])));
        if (cycles.length > 60) return false;
        const edgeSet = c => new Set(c.map((a, i) => [a, c[(i + 1) % c.length]].sort((p, q) => p - q).join()));
        const smallRings = cycles.filter(c => c.length <= 6 && aromatic(M, c));
        for (const c of smallRings) { const e = edgeSet(c); if (cycles.some(d => d !== c && d.length <= 8 && [...edgeSet(d)].some(x => e.has(x)))) return false; }
        const maxL = Math.max(...cycles.map(c => c.length));
        const cands = [];
        for (const R of cycles.filter(c => c.length === maxL)) {
            const inR = new Set(R), pos = new Map(R.map((a, i) => [a, i])), rE = edgeSet(R);
            // bridges: paths between two main-ring atoms through atoms outside it (or one chord bond)
            const paths = [];
            R.forEach(a => adj(a).forEach(v => {
                if (inR.has(v)) { if (!rE.has([a, v].sort((p, q) => p - q).join()) && a < v) paths.push([a, v]); return; }
                const walk = (path) => { const cur = path[path.length - 1]; for (const w of adj(cur)) { if (path.includes(w)) continue; if (inR.has(w)) { if (w !== a) paths.push(path.concat(w)); continue; } walk(path.concat(w)); } };
                walk([a, v]);
            }));
            const maxB = Math.max(...paths.map(p => p.length));
            for (const B of paths.filter(p => p.length === maxB)) {
                if (B[0] > B[B.length - 1] && paths.some(q => q.join() === B.slice().reverse().join())) continue;
                const inner = B.slice(1, -1), used = new Set([...R, ...inner]);
                const rest = at.filter(a => !used.has(a));
                const usedE = new Set([...rE, ...B.slice(1).map((a, i) => [a, B[i]].sort((p, q) => p - q).join())]);
                // the secondary bridge: remaining atoms (or one remaining bond) joining two numbered atoms
                let sec = null;
                if (!rest.length) { const e = []; at.forEach(a => adj(a).forEach(v => { if (a < v && !usedE.has([a, v].join())) e.push([a, v]); })); if (e.length !== 1) continue; sec = e[0]; }
                else {
                    const ends = rest.filter(a => adj(a).some(v => used.has(v)));
                    if (rest.some(a => adj(a).filter(v => rest.includes(v) || used.has(v)).length !== 2) || ends.length > 2) continue;
                    const e0 = ends[0], path = [adj(e0).find(v => used.has(v)), e0];
                    while (path.length < rest.length + 1) { const nx = adj(path[path.length - 1]).find(v => rest.includes(v) && !path.includes(v)); if (nx === undefined) break; path.push(nx); }
                    const last = path[path.length - 1], tails = adj(last).filter(v => used.has(v) && v !== path[0]);
                    if (path.length !== rest.length + 1) continue;
                    const endT = rest.length === 1 ? adj(last).filter(v => used.has(v)).find(v => v !== path[0]) : tails[0];
                    if (endT === undefined) continue;
                    sec = path.concat(endT);
                }
                const h1s = [B[0], B[B.length - 1]];
                for (const h1 of h1s) {
                    const h2 = h1 === B[0] ? B[B.length - 1] : B[0], br = h1 === B[0] ? inner : inner.slice().reverse();
                    const n = R.length, i1 = pos.get(h1);
                    for (const dir of [1, -1]) {
                        const seg1 = []; let k = (i1 + dir + n) % n;
                        while (R[k] !== h2) { seg1.push(R[k]); k = (k + dir + n) % n; }
                        const seg2 = []; k = (k + dir + n) % n;
                        while (R[k] !== h1) { seg2.push(R[k]); k = (k + dir + n) % n; }
                        if (seg1.length < seg2.length) continue;
                        const order = [h1, ...seg1, h2, ...seg2, ...br];
                        const loc = new Map(order.map((a, i) => [a, i + 1]));
                        let sAt = sec.slice(1, -1), x = loc.get(sec[0]), y = loc.get(sec[sec.length - 1]);
                        if (x < y) { sAt = sAt.reverse(); }          // numbered from the end nearer the higher-numbered atom
                        const ord2 = order.concat(sAt);
                        cands.push({ order: ord2, kind: 'vb', sym: seg1.length - seg2.length, sup: [Math.min(x, y), Math.max(x, y)], vbName: `tricyclo[${seg1.length}.${seg2.length}.${br.length}.${sAt.length}${SUP(Math.min(x, y))},${SUP(Math.max(x, y))}]` });
                    }
                }
            }
        }
        if (!cands.length) return false;
        const best = cands.reduce((b, c) => (!b || c.sym < b.sym || (c.sym === b.sym && cmpSet(c.sup, b.sup) < 0) ? c : b), null);
        s.type = 'vb'; s.vb = cands.filter(c => c.sym === best.sym && !cmpSet(c.sup, best.sup));
        return true;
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
        const valSum = a => M.nb[a].reduce((t, x) => t + x.o, 0) + M.h[a];
        const hyper = (a, b) => [a, b].some(u => (M.el[u] === 'S' && valSum(u) > 2) || (M.el[u] === 'P' && valSum(u) > 3)) && [a, b].some(u => /^[OSN]$/.test(M.el[u]) && M.nb[u].length === 1);
        const node = (a, parent, path, dup) => ({ a, z: a < 0 ? (a === -1 ? 1 : 0) : ZNUM[M.el[a]], parent, path, dup });
        const kids = n => {
            if (n.kids) return n.kids;
            if (--budget < 0) throw new NoName('stereo-budget');
            const out = [];
            if (n.a < 0) { n.kids = out; return out; }
            if (n.dup) { for (let k = 0; k < 3; k++) out.push(node(-2, n.a, n.path, true)); n.kids = out; return out; }
            const path = new Set(n.path); path.add(n.a);
            for (const x of M.nb[n.a]) {
                // S=O and P=O of sulfoxides, sulfones and P(V) count as single bonds (no duplicate atoms), as in RDKit and OPSIN
                const o = hyper(n.a, x.to) ? 1 : x.o;
                if (x.to === n.parent) { for (let k = 1; k < o; k++) out.push(node(x.to, n.a, path, true)); continue; }
                out.push(n.path.has(x.to) ? node(x.to, n.a, path, true) : node(x.to, n.a, path, false));
                for (let k = 1; k < o; k++) out.push(node(x.to, n.a, path, true));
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
        // four drawn ligands with some wedged: the plain bonds lean the other way (a cross drawing is otherwise flat)
        const plainZ = c => { if (M.nb[c].length + M.h[c] !== 4 || M.h[c]) return 0; const z = M.wedges.filter(q => q.c === c).reduce((t, q) => t + q.z, 0); return z ? -0.3 * Math.sign(z) : 0; };
        /** 'R' or 'S' of centre c for ligands (atom indices, -1 = implicit H) in falling priority; null when flat */
        function hand(c, tos) {
            const vec = to => {
                if (to >= 0) {
                    const [ux, uy] = unit(M.xy[to].x - M.xy[c].x, M.xy[to].y - M.xy[c].y);
                    const w = M.wedges.find(q => q.c === c && q.t === to);
                    return [ux, -uy, w ? 0.9 * w.z : plainZ(c)];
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
            if (x.o !== 2 || b < a || !/^[CN]$/.test(M.el[a]) || !/^[CN]$/.test(M.el[b])) continue;
            if (M.inRing[a] && M.inRing[b] && M.sysOf[a] === M.sysOf[b] && smallRingBond(M, a, b)) continue;
            // carbon: three ligands; neutral nitrogen: one ligand and a lone pair (oximes, imines, hydrazones, diazenes)
            const okEnd = (u, v) => (M.el[u] === 'C' ? M.deg(u) + M.h[u] === 3 : !M.charge[u] && M.deg(u) + M.h[u] === 2 && M.nb[u].some(y => y.to !== v));
            if (!okEnd(a, b) || !okEnd(b, a)) continue;
            if ((M.el[a] === 'N' || M.el[b] === 'N') && (M.azide.has(a) || M.azide.has(b))) continue;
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
        // axial chirality of a biaryl (BINOL): a wedge on a bond from an axis atom to its ortho atom.
        // Near ligands rank above far ones; Ra when they run clockwise seen along the axis (Ra = M, Sa = P)
        M.axial = [];
        for (let a = 0; a < M.n; a++) for (const x of M.nb[a]) {
            const b = x.to;
            if (b < a || x.o !== 1 || !M.inRing[a] || !M.inRing[b] || M.sysOf[a] === M.sysOf[b]) continue;
            const ortho = (u, v) => M.nb[u].filter(y => y.to !== v).map(y => y.to);
            const oa = ortho(a, b), ob = ortho(b, a);
            if (oa.length !== 2 || ob.length !== 2 || M.h[a] || M.h[b]) continue;
            const zOf = new Map();
            for (const [c, os] of [[a, oa], [b, ob]]) for (const w of M.wedges) {
                const t = w.c === c && os.includes(w.t) ? w.t : w.t === c && os.includes(w.c) ? w.c : null;
                if (t === null) continue;
                const z = w.c === c ? w.z : -w.z;
                zOf.set(t, z); zOf.set(os.find(y => y !== t), -z);
            }
            if (!zOf.size) continue;
            let Ra, Rb; try { Ra = C.ranked(a, b); Rb = C.ranked(b, a); } catch (er) { continue; }
            if (!Ra || !Rb) { unexpressed++; continue; }
            const mx = (M.xy[a].x + M.xy[b].x) / 2, my = (M.xy[a].y + M.xy[b].y) / 2, bl = Math.hypot(M.xy[a].x - M.xy[b].x, M.xy[a].y - M.xy[b].y) || 1;
            const P = u => [(M.xy[u].x - mx) / bl, -(M.xy[u].y - my) / bl, 0.9 * (zOf.get(u) || 0)];
            const [p1, p2, q1, q2] = [Ra[0].to, Ra[1].to, Rb[0].to, Rb[1].to].map(P), sb = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
            const u = sb(p1, q2), v = sb(p2, q2), w = sb(q1, q2);
            const det = u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0]);
            if (Math.abs(det) < 1e-6) continue;
            M.axial.push({ a, b, d: det < 0 ? 'Ra' : 'Sa' });
        }
        // allenes R2C=C=CR2: the same rule along the C=C=C axis, wedges on the bonds at either end
        for (let m = 0; m < M.n; m++) {
            if (M.el[m] !== 'C' || M.nb[m].length !== 2 || !M.nb[m].every(x => x.o === 2 && M.el[x.to] === 'C')) continue;
            const [a, b] = M.nb[m].map(x => x.to);
            if (b < a) continue;
            const lig = u => M.nb[u].filter(y => y.to !== m);
            if ([a, b].some(u => lig(u).length + M.h[u] !== 2 || lig(u).some(y => y.o !== 1) || M.nb[u].length + M.h[u] !== 3)) continue;
            const zOf = new Map();
            for (const u of [a, b]) for (const w of M.wedges) {
                const t = w.c === u && lig(u).some(y => y.to === w.t) ? w.t : w.t === u && lig(u).some(y => y.to === w.c) ? w.c : null;
                if (t === null) continue;
                const z = w.c === u ? w.z : -w.z;
                zOf.set(t, z); const o2 = lig(u).find(y => y.to !== t); if (o2) zOf.set(o2.to, -z); else zOf.set('H' + u, -z);
            }
            if (!zOf.size) continue;
            let Ra, Rb; try { Ra = C.ranked(a, m); Rb = C.ranked(b, m); } catch (er) { continue; }
            if (!Ra || !Rb) { unexpressed++; continue; }
            const mx = M.xy[m].x, my = M.xy[m].y, bl = Math.hypot(M.xy[a].x - mx, M.xy[a].y - my) || 1;
            // an implicit H mirrors the drawn ligand across the axis
            const P = (u, end) => {
                if (u >= 0) return [(M.xy[u].x - mx) / bl, -(M.xy[u].y - my) / bl, 0.9 * (zOf.get(u) || 0)];
                const L = lig(end)[0].to, ax = [M.xy[end].x - mx, M.xy[end].y - my], al = Math.hypot(ax[0], ax[1]) || 1, ex = [ax[0] / al, ax[1] / al];
                const v = [M.xy[L].x - M.xy[end].x, M.xy[L].y - M.xy[end].y], dp = v[0] * ex[0] + v[1] * ex[1], r = [2 * dp * ex[0] - v[0], 2 * dp * ex[1] - v[1]];
                return [(M.xy[end].x + r[0] - mx) / bl, -(M.xy[end].y + r[1] - my) / bl, 0.9 * (zOf.get('H' + end) || -(zOf.get(L) || 0))];
            };
            const [p1, p2] = Ra.slice(0, 2).map(l => P(l.to, a)), [q1, q2] = Rb.slice(0, 2).map(l => P(l.to, b)), sb = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
            const u = sb(p1, q2), v = sb(p2, q2), w = sb(q1, q2);
            const det = u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0]);
            if (Math.abs(det) < 1e-6) continue;
            M.axial.push({ a, b, d: det < 0 ? 'Ra' : 'Sa', allene: true });
        }
        // sulfoxides, sulfinamides, sulfinates (the lone pair ranks lowest) and P(V) with four different ligands
        M.rsHet = new Map();
        for (let c = 0; c < M.n; c++) {
            const e = M.el[c], d = M.deg(c) + M.h[c], dbl = M.nb[c].filter(x => x.o === 2);
            const isS = e === 'S' && !M.charge[c] && d === 3 && !M.h[c] && dbl.length === 1 && /^[ON]$/.test(M.el[dbl[0].to]);
            const isP = e === 'P' && !M.charge[c] && d === 4 && !M.h[c] && dbl.length === 1 && /^[OS]$/.test(M.el[dbl[0].to]);
            if (!(isS || isP) || !wedgedAt(c)) continue;
            let R; try { R = C.ranked(c, -1); } catch (er) { continue; }
            if (!R) { unexpressed++; continue; }
            const h = hand(c, isS ? R.map(l => l.to).concat([-1]) : R.map(l => l.to));
            if (!h) { M.stereoNotes.push('A wedged stereocentre is drawn so that R/S is ambiguous: redraw its bonds.'); continue; }
            M.rsHet.set(c, h);
        }
        for (let c = 0; c < M.n; c++) {
            // tetrahedral carbon with four different ligands
            if (M.el[c] !== 'C' || M.deg(c) + M.h[c] !== 4 || M.h[c] > 1 || M.nb[c].some(x => x.o !== 1)) { if (wedgedAt(c) && M.el[c] !== 'C' && !M.rsHet.has(c)) unexpressed++; continue; }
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
                    return [ux, -uy, w ? 0.9 * w.z : plainZ(c)];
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
            // stereo in c's own substituents (a chiral side chain): CIP rule 4 decides, not covered
            { const seenC = new Set(cyc), stc = M.nb[c].filter(x => !seenC.has(x.to)).map(x => x.to);
              while (stc.length && !extra) { const u = stc.pop(); if (seenC.has(u)) continue; seenC.add(u); if (wedgedAt(u) || ezAt(u)) extra = true; M.nb[u].forEach(x => { if (!seenC.has(x.to)) stc.push(x.to); }); } }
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
        if (unexpressed) M.stereoNotes.push('Some of the drawn stereochemistry (for example cis/trans across a ring decided by another stereocentre) cannot be expressed as R/S here and is missing from the name: add it yourself.');
        if (cage) M.stereoNotes.push('R/S is not given for positions of the adamantane cage: add it yourself.');
        // stereocentres drawn without wedges are simply left unspecified (no note): wedges are drawn when R/S is wanted
        void undefinedCentres;
    }

    function smallRingBond(M, a, b) {
        const s = M.systems[M.sysOf[a]];
        if (!s) return false;
        if (s.type === 'mono') return s.cycle.length < 8;
        return true;
    }

    // ------------------------------------------------------------------ characteristic groups
    // seniority of the principal group (lower = more senior)
    const SEN = { carboxylate: 0.1, sulfanion: 0.2, olate: 0.3, ium: 0.6, aminium: 0.7, acid: 1, peracid: 1.05, perester: 2.02, thioacylhalide: 2.56, selone: 6.15, selenoester: 2.055, sulfthio: 2.21, ide: 0.15, thiolate: 0.31, ylium: 0.58, diazonium: 0.6, nitrilium: 0.62, iminium: 0.63, amidinium: 0.64, sulfacid: 1.5, sulfinacid: 1.55, sulfinester: 2.25, thioacidS: 1.02, thioacidO: 1.03, dithioacid: 1.04, thionoester: 2.06, dithioester: 2.07, thial: 5.02, ester: 2, imidate: 2.08, thioester: 2.05, imidoylhalide: 2.55, sulfester: 2.2, acidhalide: 2.5, sulfhalide: 2.6, amide: 3, thioamide: 3.05, hydrazide: 3.1, amidine: 3.15, sulfonamide: 3.5, sulfonohydrazide: 3.55, sulfinamide: 3.6, nitrile: 4, thione: 6.1, imine: 9.5, aldehyde: 5, ketone: 6, alcohol: 7, thiol: 8, amine: 9 };
    function groups(M) {
        const { n, el, h, nb } = M, fg = [], role = new Array(n).fill(null);
        const exoO2 = c => nb[c].find(x => x.o === 2 && el[x.to] === 'O' && M.deg(x.to) === 1);
        M.cyan = new Map(); M.nitrateO = new Set(); M.onium = []; M.azanium = []; M.perox = []; M.cx = []; M.cdi = []; M.cyanC = new Map(); M.nitronate = [];
        M.anh = []; M.carb = []; M.ureas = []; M.guan = []; M.cfx = []; M.carbamic = []; M.semi = [];
        const ureas = M.ureas, guan = M.guan;
        for (let i = 0; i < n; i++) if (el[i] === 'N' && M.charge[i] === 1 && nb[i].length === 3 && nb[i].every(x => el[x.to] === 'O')) {   // R-O-NO2: nitrooxy
            const oR = nb[i].filter(x => x.o === 1 && !M.charge[x.to] && nb[x.to].length === 2);
            if (oR.length !== 1) fail('This nitrate is not covered.');
            M.nitrateO.add(oR[0].to); role[i] = 'fg'; nb[i].forEach(x => { if (x.to !== oR[0].to) role[x.to] = 'fg'; });
        }
        // sulfonyl R-S(=O)2-X and sulfinyl R-S(=O)-X groups outside rings
        const sulfonyl = M.sulfonyl = new Set(), sulfinyl = M.sulfinyl = new Set(), sfg = [];
        const sulfX = M.sulfX = new Map();          // S(=O)2 with two hetero atoms: sulfates, sulfamates, sulfamides, sulfamoyl chlorides
        for (let i = 0; i < n; i++) {
            if (el[i] !== 'S' || M.inRing[i] || M.charge[i]) continue;
            const dbl = nb[i].filter(x => x.o === 2), sgl = nb[i].filter(x => x.o === 1);
            if (!dbl.length || dbl.some(x => el[x.to] !== 'O')) continue;          // S=C: thioketones, isothiocyanates (below)
            if (!dbl.every(x => M.deg(x.to) === 1) || dbl.length > 2 || sgl.length !== 2 || h[i]) fail('This S(IV)/S(VI) group is not covered.');
            const kind = dbl.length === 2 ? 'sulfon' : 'sulfin';
            const sS = sgl.find(x => el[x.to] === 'S');
            if (sS) {                                                       // thiosulfonates: S-methyl benzenesulfonothioate
                const Cx = sgl.find(x => el[x.to] === 'C'), Rs = nb[sS.to].find(x => x.to !== i);
                if (kind !== 'sulfon' || !Cx || !Rs || el[Rs.to] !== 'C' || M.inRing[sS.to] || nb[sS.to].length !== 2) fail('S-S bonded sulfonyl groups are not covered.');
                sulfonyl.add(i); dbl.forEach(x => { role[x.to] = 'fg'; });
                sfg.push({ type: 'sulfthio', C: i, X: Cx.to, O2: sS.to, R: Rs.to, atoms: dbl.map(x => x.to).concat([sS.to]) }); role[sS.to] = 'fg';
                continue;
            }
            const het = sgl.filter(x => el[x.to] !== 'C');
            if (het.length === 2) {
                if (kind !== 'sulfon' && !het.every(x => el[x.to] === 'O')) fail('Sulfamides, sulfates, sulfuric and sulfamic acid derivatives are not covered.');
                if (kind !== 'sulfon') M.sulfite = true;
                if (!het.every(x => /^(N|O|F|Cl|Br|I)$/.test(el[x.to]) && !M.inRing[x.to] && !M.charge[x.to])) fail('Sulfamides, sulfates, sulfuric and sulfamic acid derivatives are not covered.');
                sulfX.set(i, het.map(x => x.to)); role[i] = 'sulfX'; dbl.forEach(x => { role[x.to] = 'fg'; }); het.forEach(x => { if (HALO[el[x.to]]) role[x.to] = 'fg'; });
                continue;
            }
            if (het.length && !/^(N|O|F|Cl|Br|I)$/.test(el[het[0].to])) fail('This sulfonyl group is not covered.');
            const X = sgl.find(x => el[x.to] === 'C').to, Y = het.length ? het[0].to : null;
            (kind === 'sulfon' ? sulfonyl : sulfinyl).add(i); dbl.forEach(x => { role[x.to] = 'fg'; });
            if (Y === null) continue;
            const atoms = dbl.map(x => x.to);
            const azY = el[Y] === 'N' && nb[Y].length === 2 && nb[Y].some(z => z.o === 2 && el[z.to] === 'N' && M.charge[z.to] === 1);
            if (azY && kind === 'sulfon') {                                 // sulfonyl azides: 4-methylbenzene-1-sulfonyl azide
                const Nm = nb[Y].find(z => z.to !== i).to, Nt = nb[Nm].find(z => z.to !== Y).to;
                sfg.push({ type: 'sulfhalide', C: i, X, hal: Y, azide: true, atoms: atoms.concat([Y, Nm, Nt]) }); role[Y] = role[Nm] = role[Nt] = 'fg'; role[i] = 'acylS';
                continue;
            }
            if (HALO[el[Y]]) {
                if (kind !== 'sulfon') fail('Sulfinyl halides are not covered.');
                sfg.push({ type: 'sulfhalide', C: i, X, hal: Y, atoms: atoms.concat([Y]) }); role[Y] = 'fg'; role[i] = 'acylS';
            } else if (el[Y] === 'O') {
                if (M.inRing[Y]) fail('Cyclic sulfonate esters (sultones) are not covered.');
                const R = nb[Y].find(x => x.to !== i);
                if (kind !== 'sulfon') {                                   // sulfinic acids R-S(=O)OH and sulfinates R-S(=O)OR'
                    if (!R && !M.charge[Y]) { sfg.push({ type: 'sulfinacid', C: i, X, atoms: atoms.concat([Y]) }); role[Y] = 'fg'; role[i] = 'acylS'; continue; }
                    if (R && (el[R.to] === 'C' || el[R.to] === 'Si') && !M.charge[Y]) { sfg.push({ type: 'sulfinester', C: i, X, O2: Y, R: R.to, atoms: atoms.concat([Y]) }); continue; }
                    fail('This sulfinic acid derivative is not covered.');
                }
                if (M.charge[Y] === -1) { sfg.push({ type: 'sulfanion', C: i, X, atoms: atoms.concat([Y]) }); role[Y] = 'fg'; role[i] = 'acylS'; }
                else if (!R) { sfg.push({ type: 'sulfacid', C: i, X, atoms: atoms.concat([Y]) }); role[Y] = 'fg'; role[i] = 'acylS'; }
                else if (el[R.to] === 'C' && nb[R.to].some(z => z.o === 2 && el[z.to] === 'O' && M.deg(z.to) === 1) && !M.inRing[R.to]) { if (!M.anh.some(a => a.O === Y)) M.anh.push({ O: Y, A: R.to, B: i, mixed: true }); role[Y] = 'fg'; role[i] = 'anhS'; }
                else if (el[R.to] === 'C' || el[R.to] === 'Si') sfg.push({ type: 'sulfester', C: i, X, O2: Y, R: R.to, atoms: atoms.concat([Y]) });   // trimethylsilyl triflate too
                else if (el[R.to] === 'S') { if (!M.anh.some(a => a.O === Y)) M.anh.push({ O: Y, A: i, B: R.to, sulf: true }); role[Y] = 'fg'; role[i] = 'anhS'; }
                else fail('This sulfonate is not covered.');
            }
        }
        const sulfonylNb = i => nb[i].some(x => sulfonyl.has(x.to) || sulfinyl.has(x.to));
        // hypervalent S, Se, I and P (λ convention): imino(methyl)oxo(phenyl)-λ6-sulfane, diacetoxy(phenyl)-λ3-iodane,
        // methylidene(triphenyl)-λ5-phosphane, methyl(oxo)phenyl-λ4-selane
        const lam = M.lam = [];
        for (let i = 0; i < n; i++) {
            if (M.charge[i] || M.inRing[i] || sulfonyl.has(i) || sulfinyl.has(i) || sulfX.has(i)) continue;
            const e = el[i], sum = nb[i].reduce((t, x) => t + x.o, 0) + h[i];
            const hv = ((e === 'S' || e === 'Se') && sum > 2) || (e === 'I' && sum > 1) || (e === 'P' && nb[i].some(x => x.o === 2 && el[x.to] !== 'O'));
            if (!hv) continue;
            if (nb[i].some(x => x.o === 3 || M.charge[x.to]) || h[i]) fail('This hypervalent group is not covered.');
            lam.push(i); role[i] = 'lamE';
            nb[i].forEach(x => { if (x.o === 2 && (el[x.to] === 'O' || el[x.to] === 'S') && M.deg(x.to) === 1) role[x.to] = 'fg'; });
        }
        // isocyanates and isothiocyanates R-N=C=O / R-N=C=S
        const iso = M.iso = new Map();
        for (let c = 0; c < n; c++) {
            if (el[c] !== 'C' || M.inRing[c] || nb[c].length !== 2 || !nb[c].every(x => x.o === 2)) continue;
            const N = nb[c].find(x => el[x.to] === 'N'), Z = nb[c].find(x => (el[x.to] === 'O' || el[x.to] === 'S' || el[x.to] === 'Se') && M.deg(x.to) === 1);
            if (!N || !Z || M.inRing[N.to]) continue;
            iso.set(N.to, el[Z.to] === 'O' ? 'isocyanato' : el[Z.to] === 'S' ? 'isothiocyanato' : 'isoselenocyanato'); role[c] = 'isoC'; role[Z.to] = 'fg';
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
        // isonitriles R-[N+]#[C-]; nitroso groups R-N=O
        const isocy = M.isocy = new Set(), nitroso = M.nitroso = new Set();
        for (let i = 0; i < n; i++) {
            if (el[i] === 'N' && M.charge[i] === 1 && nb[i].some(x => x.o === 3 && M.charge[x.to] === -1)) { isocy.add(i); role[i] = 'isocN'; role[nb[i].find(x => x.o === 3).to] = 'fg'; }
            if (el[i] === 'N' && !M.charge[i] && !M.inRing[i] && nb[i].length === 2 && nb[i].some(x => x.o === 2 && el[x.to] === 'O' && M.deg(x.to) === 1)) { nitroso.add(i); role[i] = 'nitrosoN'; role[nb[i].find(x => x.o === 2).to] = 'fg'; }
        }
        const okHetero = new Set(['B', 'Si', 'Ge', 'Sn', 'P']);
        const nNeutral = j => el[j] === 'N' && !M.charge[j] && !azide.has(j) && !nitroso.has(j);
        const x1Single = (p, q) => M.ord(p, q) === 1 && !M.nb[q].some(y => y.o > 1);
        for (let i = 0; i < n; i++) {
            const e = el[i];
            if (e === 'S' && (sulfonyl.has(i) || sulfinyl.has(i) || sulfX.has(i))) continue;
            if ((e === 'S' || e === 'Se') && role[i] === 'fg') continue;       // isothiocyanate S, isoselenocyanate Se
            if (e === 'Se' && nb[i].length === 1 && nb[i][0].o === 2 && el[nb[i][0].to] === 'C') continue;   // C=Se: selones
            if (e === 'S' && nb[i].length === 1 && nb[i][0].o === 2 && el[nb[i][0].to] === 'C') continue;   // C=S: thiones, thioamides, thioureas
            if ((e === 'S' || e === 'Se') && M.charge[i]) continue;              // sulfonium, sulfoxonium, thiolate: named with the ions
            if (e === 'I' && M.inRing[i]) {                                   // λ5-iodane ring atom (IBX, DMP)
                nb[i].filter(x => x.o === 2 && el[x.to] === 'O').forEach(x => { fg.push({ type: 'ketone', C: i, X: i, atoms: [x.to] }); role[x.to] = 'fg'; });
                continue;
            }
            if (lam.includes(i)) continue;
            if (e === 'S' || e === 'Se') {
                const exo = nb[i].filter(x => x.o === 2 && el[x.to] === 'O' && M.deg(x.to) === 1);
                if (e === 'S' && M.inRing[i] && exo.length && M.systems[M.sysOf[i]].type === 'mono' && nb[i].filter(x => x.o === 1).length === 2) {
                    exo.forEach(x => { fg.push({ type: 'ketone', C: i, X: i, atoms: [x.to] }); role[x.to] = 'fg'; });   // 1λ6-thiolane-1,1-dione
                    continue;
                }
                if (nb[i].some(x => x.o > 1 && !(M.inRing[i] && M.inRing[x.to])) || M.deg(i) + h[i] !== 2) fail(`This ${e === 'S' ? 'sulfur' : 'selenium'} group is not covered.`);
                // sulfenyl halides, sulfenic acids and esters, sulfenamides, polysulfanes, diselanes, selenenyl halides
                const disulf = x => x.o === 1 && !M.inRing[i] && !M.charge[x.to] && /^(N|O|S|Se|F|Cl|Br|I)$/.test(el[x.to]) && !sulfonyl.has(x.to) && !sulfinyl.has(x.to) && !lam.includes(x.to) && !sulfX.has(x.to);
                const badX = nb[i].find(x => el[x.to] !== 'C' && !(M.inRing[i] && M.inRing[x.to] && ringBond(M, i, x.to)) && !(e === 'S' && el[x.to] === 'C') && !disulf(x));
                if (badX) fail(el[badX.to] === 'N' ? 'Sulfenamides (S-N single bonds) are not covered.' : `${e} bonded to N, O, S or halogen outside a ring is not covered.`);
            }
            if (okHetero.has(e)) {
                if (M.charge[i] && !(e === 'P' && M.charge[i] === 1) && !(e === 'B' && M.charge[i] === -1)) fail('Charged B, Si, Ge or Sn atoms are not covered.');
                if (e !== 'P' && nb[i].some(x => x.o > 1)) fail('Double bonds to B, Si, Ge or Sn are not covered.');
                if (e === 'P' && !lam.includes(i) && nb[i].some(x => x.o > 1 && !(el[x.to] === 'O' && M.deg(x.to) === 1 && x.o === 2))) fail('P=S, P=N and P=C groups are not covered.');
                if (M.inRing[i] && M.systems[M.sysOf[i]].type !== 'mono') fail('Fused, spiro and bridged rings containing B, Si, Ge, Sn or P are not covered.');
                nb[i].forEach(x => { if (x.o === 2) role[x.to] = 'fg'; });
            }
            if (e === 'N' && !M.charge[i] && !azide.has(i) && !nitroso.has(i)) {
                const sameRing = j => M.inRing[i] && M.inRing[j] && M.sysOf[i] === M.sysOf[j] && ringBond(M, i, j);
                // N-O: alkoxyamines, oximes, Weinreb amides, hydroxamic acids (single bonds only)
                const nO = j => el[j] === 'O' && !M.charge[j] && !M.inRing[j] && M.ord(i, j) === 1 && nb[j].every(y => y.to === i || el[y.to] === 'C');
                const okNp = j => el[j] === 'N' && M.charge[j] === 1 && (nb[j].every(y => y.o === 1 && !M.charge[y.to]) || nb[j].some(y => y.o === 3 && y.to === i) || (nb[j].filter(y => el[y.to] === 'O').length === 2 && nb[j].length === 3));   // azanium, diazonium, nitro (nitramines)
                const badN = nb[i].find(x => ((el[x.to] === 'N' && !nNeutral(x.to) && !nitroso.has(x.to) && !okNp(x.to)) || (el[x.to] === 'O' && !nO(x.to)) || (el[x.to] === 'S' && !sulfonyl.has(x.to) && !sulfinyl.has(x.to) && !sulfX.has(x.to) && !lam.includes(x.to) && !(nb[x.to].length === 2 && nb[x.to].every(y => y.o === 1) && !M.inRing[x.to] && !M.charge[x.to])) || (HALO[el[x.to]] && x.o !== 1)) && !sameRing(x.to));
                if (badN) fail(el[badN.to] === 'S' && x1Single(i, badN.to) ? 'Sulfenamides (S-N single bonds) are not covered.' : 'N-halogen, N-nitroso, N-S and these N-O / N-N groups outside a ring are not covered.');
                if (nb[i].some(x => el[x.to] === 'N' && x.o === 2 && (M.inRing[i] || M.inRing[x.to]) && !sameRing(x.to))) fail('Ring N=N bonds to an outside N are not covered.');
            }
            if (e === 'O' && nb[i].some(x => el[x.to] === 'O' && x.o !== 1)) fail('This O-O group is not covered.');
            if (e === 'O' && !M.charge[i] && !(nb[i].length === 1 && nb[i][0].o === 2 && /^(S|Se|I|P)$/.test(el[nb[i][0].to])) && nb[i].some(x => el[x.to] !== 'C' && el[x.to] !== 'O' && !(el[x.to] === 'N' && nitroso.has(x.to)) && !sulfonyl.has(x.to) && !sulfX.has(x.to) && !lam.includes(x.to) && !(el[x.to] === 'I' && M.inRing[x.to]) && !(/^(S|Se)$/.test(el[x.to]) && x.o === 1 && !M.charge[x.to] && nb[x.to].every(y => y.o === 1) && !M.inRing[x.to]) && !(HALO[el[x.to]] && x.o === 1) && !(el[x.to] === 'S' && x.o === 2 && M.inRing[x.to]) && !sulfinyl.has(x.to) && !okHetero.has(el[x.to]) && !(el[x.to] === 'N' && (M.charge[x.to] === 1 || (!M.charge[x.to] && M.ord(i, x.to) === 1 && nb[i].every(y => y.to === x.to || el[y.to] === 'C')))) && !(M.inRing[i] && M.inRing[x.to] && M.sysOf[i] === M.sysOf[x.to] && ringBond(M, i, x.to)))) fail('N-acyloxy, ring N-O and other O-N or O-S groups outside a ring are not covered.');
        }
        const isAcylC = a => el[a] === 'C' && !M.inRing[a] && nb[a].some(y => y.o === 2 && (el[y.to] === 'O' || el[y.to] === 'S') && M.deg(y.to) === 1);
        for (let c = 0; c < n; c++) {
            if (el[c] !== 'C' || role[c] === 'isoC' || role[c] === 'fg') continue;
            const trip = nb[c].find(x => x.o === 3 && el[x.to] === 'N');
            if (trip) {
                if (M.charge[trip.to] === 1 && M.deg(trip.to) === 2 && !nb[trip.to].some(x => M.charge[x.to])) {           // nitrilium: N-methylacetonitrilium
                    const other = nb[c].filter(x => x.to !== trip.to);
                    if (other.length !== 1 || el[other[0].to] !== 'C') fail('This nitrilium ion is not covered.');
                    fg.push({ type: 'nitrilium', C: c, X: other[0].to, N: trip.to, atoms: [] }); role[c] = 'acylC'; role[trip.to] = 'amideN';
                    continue;
                }
                if (M.deg(trip.to) !== 1) fail('Isocyanides and similar groups are not covered.');
                const other = nb[c].filter(x => x.to !== trip.to);
                if (other.length !== 1) fail('HCN is not covered.');
                const Y0 = other[0].to;
                if ((el[Y0] === 'O' || el[Y0] === 'S' || el[Y0] === 'Se') && !M.inRing[Y0] && other[0].o === 1) {          // cyanates, thiocyanates, selenocyanates
                    if (nb[Y0].length !== 2 || M.charge[Y0]) fail('This cyanate is not covered.');
                    M.cyan.set(Y0, el[Y0] === 'O' ? 'cyanato' : el[Y0] === 'S' ? 'thiocyanato' : 'selenocyanato'); role[c] = 'isoC'; role[trip.to] = 'fg'; role[Y0] = 'fg';
                    continue;
                }
                if (el[Y0] === 'N' && !M.inRing[Y0] && !M.charge[Y0] && nb[Y0].every(x => x.o === 1)) { M.cyanC.set(c, Y0); role[c] = 'isoC'; role[trip.to] = 'fg'; continue; }   // cyanamides
                fg.push({ type: 'nitrile', C: c, X: other[0].to, atoms: [trip.to] }); role[c] = 'nitrileC'; role[trip.to] = 'fg';
                continue;
            }
            if (nb[c].some(x => x.o === 2 && diazo.has(x.to))) continue;                 // C=[N+]=[N-]: a diazo prefix
            const dO = exoO2(c);
            const dS = nb[c].find(x => x.o === 2 && el[x.to] === 'S' && M.deg(x.to) === 1);
            const dN = nb[c].find(x => x.o === 2 && el[x.to] === 'N' && !M.inRing[x.to] && !M.charge[x.to] && !iso.has(x.to));
            const dSe = nb[c].find(x => x.o === 2 && el[x.to] === 'Se' && M.deg(x.to) === 1);
            if (dSe && !dO && !dS) {                                       // selones: propane-2-selone
                const others = nb[c].filter(x => x.to !== dSe.to);
                if (others.length !== 2 || others.some(x => x.o !== 1 || el[x.to] !== 'C')) fail('This selenocarbonyl group is not covered.');
                fg.push({ type: 'selone', C: c, X: c, atoms: [dSe.to] }); role[dSe.to] = 'fg'; continue;
            }
            if (dS && !dO) {
                // thiones, thioamides, thioureas
                const S = dS.to, others = nb[c].filter(x => x.to !== S);
                role[S] = 'fg';
                if (M.inRing[c]) { fg.push({ type: 'thione', C: c, X: c, atoms: [S] }); continue; }
                if (others.some(x => x.o !== 1)) fail('Thioketenes are not covered.');
                const het2 = others.filter(x => /^(O|S|N|F|Cl|Br|I)$/.test(el[x.to]) && x.o === 1 && !M.inRing[x.to] && !M.charge[x.to]);
                if (others.length === 2 && het2.length === 2 && !het2.every(x => el[x.to] === 'N')) {   // xanthates, dithiocarbamates, thiocarbonates, thiophosgene
                    M.cx.push({ C: c, D: S, Y: het2.map(x => x.to) }); role[c] = 'carbC';
                    het2.forEach(x => { role[x.to] = el[x.to] === 'N' ? 'ureaN' : 'fg'; }); continue;
                }
                if (others.length === 2 && others.some(x => HALO[el[x.to]]) && others.some(x => el[x.to] === 'C')) {   // benzenecarbothioyl chloride
                    const hal = others.find(x => HALO[el[x.to]]).to, X = others.find(x => el[x.to] === 'C').to;
                    fg.push({ type: 'thioacylhalide', C: c, X, hal, atoms: [S, hal] }); role[hal] = 'fg'; role[c] = 'acylC'; continue;
                }
                const oS = others.filter(x => (el[x.to] === 'O' || el[x.to] === 'S') && !M.inRing[x.to] && !M.charge[x.to]);
                if (oS.length === 1 && others.length === 2 && el[others.find(x => x !== oS[0]).to] === 'C') {
                    // thioic O-acids, thionoesters, dithioic acids, dithioates: ethanethioic O-acid, O-methyl ethanethioate, methyl ethanedithioate
                    const Y = oS[0].to, X = others.find(x => x !== oS[0]).to, R = nb[Y].find(x => x.to !== c);
                    if (R && (el[R.to] !== 'C' || isAcylC(R.to))) fail('This thio acid derivative is not covered.');
                    const type = el[Y] === 'O' ? (R ? 'thionoester' : 'thioacidO') : (R ? 'dithioester' : 'dithioacid');
                    fg.push(R ? { type, C: c, X, O2: Y, R: R.to, atoms: [S, Y] } : { type, C: c, X, atoms: [S, Y] }); role[Y] = 'fg'; role[c] = 'acylC'; continue;
                }
                if (others.some(x => el[x.to] !== 'N' && el[x.to] !== 'C')) fail('Thionoesters, dithioesters, thiocarbonates and thioacyl halides are not covered.');
                const ns = others.filter(x => el[x.to] === 'N').map(x => x.to), cs = others.filter(x => el[x.to] === 'C').map(x => x.to);
                if (ns.length === 2) {
                    if (ns.some(a => M.inRing[a])) { fg.push({ type: 'thione', C: c, X: c, atoms: [S] }); continue; }
                    const hzN = ns.find(a => nb[a].some(x => x.to !== c && el[x.to] === 'N'));
                    if (hzN !== undefined) {
                        const Nt = nb[hzN].find(x => x.to !== c && el[x.to] === 'N').to, Na = ns.find(a => a !== hzN);
                        if (M.inRing[Nt] || nb[Nt].some(x => x.to !== hzN && (isAcylC(x.to) || el[x.to] === 'N'))) fail('This thiosemicarbazide is not covered.');
                        M.semi.push({ C: c, O: S, Na, Nh: hzN, Nt, thio: true }); role[c] = 'ureaC'; [Na, hzN, Nt].forEach(a => { role[a] = 'ureaN'; }); continue;
                    }
                    if (ns.some(a => nb[a].some(x => x.to !== c && isAcylC(x.to)))) { role[c] = 'ureaC'; continue; }
                    ureas.push({ C: c, O: S, N: ns, thio: true }); role[c] = 'ureaC'; ns.forEach(a => { role[a] = 'ureaN'; }); continue;
                }
                if (ns.length === 1) {
                    if (!cs.length) { fg.push({ type: 'thioamide', C: c, X: undefined, N: ns[0], atoms: [S] }); role[c] = 'acylC'; role[ns[0]] = 'amideN'; continue; }   // methanethioamide
                    if (M.inRing[ns[0]]) { fg.push({ type: 'thione', C: c, X: c, atoms: [S] }); continue; }
                    fg.push({ type: 'thioamide', C: c, X: cs[0], N: ns[0], atoms: [S] }); role[c] = 'acylC'; role[ns[0]] = 'amideN'; continue;
                }
                if (cs.length === 2) { fg.push({ type: 'thione', C: c, X: c, atoms: [S] }); continue; }
                if (cs.length <= 1) { fg.push({ type: 'thial', C: c, X: cs.length ? cs[0] : undefined, atoms: [S] }); role[c] = 'acylC'; continue; }   // ethanethial, methanethial
                fail('This thiocarbonyl group is not covered.');
            }
            const dNp = nb[c].find(x => x.o === 2 && el[x.to] === 'N' && !M.inRing[x.to] && M.charge[x.to] === 1 && nb[x.to].every(y => !M.charge[y.to] && el[y.to] !== 'O'));
            if (dNp && !dO && !dS) {
                // iminium (N,N-dimethylethaniminium), amidinium (ethanimidamidium), guanidinium
                const N = dNp.to, others = nb[c].filter(x => x.to !== N);
                if (others.some(x => x.o !== 1) || nb[N].some(x => x.to !== c && el[x.to] !== 'C')) fail('This iminium ion is not covered.');
                const ns = others.filter(x => el[x.to] === 'N').map(x => x.to), cs = others.filter(x => el[x.to] === 'C').map(x => x.to);
                if (ns.length + cs.length !== others.length || ns.some(a => M.inRing[a] || nb[a].some(x => x.to !== c && (el[x.to] !== 'C' || isAcylC(x.to))))) fail('This iminium ion is not covered.');
                if (M.inRing[c] && ns.length) fail('This iminium ion is not covered.');
                if (ns.length === 2) { guan.push({ C: c, Ni: N, Na: ns, ium: true }); role[c] = 'guanC'; [N, ...ns].forEach(a => { role[a] = 'guanN'; }); continue; }
                if (ns.length === 1 && cs.length === 1) { fg.push({ type: 'amidinium', C: c, X: cs[0], N: ns[0], Ni: N, atoms: [] }); role[c] = 'acylC'; role[ns[0]] = role[N] = 'amideN'; continue; }
                if (!ns.length) { fg.push({ type: 'iminium', C: c, X: c, N, atoms: [N] }); role[N] = 'imineN'; continue; }
                fail('This iminium ion is not covered.');
            }
            if (dN && !dO && !dS) {
                // imines, oximes (C=N-OH), amidines, guanidines; a hydrazone C=N-N is named on the hydrazine
                const N = dN.to, others = nb[c].filter(x => x.to !== N);
                if (others.length === 1 && others[0].o === 2 && el[others[0].to] === 'N' && !M.inRing[others[0].to] && !M.charge[others[0].to] && !M.inRing[c]) {   // carbodiimides
                    M.cdi.push({ C: c, N1: N, N2: others[0].to }); role[c] = 'isoC'; role[N] = role[others[0].to] = 'fg'; continue;
                }
                if (others.length === 1 && others[0].o === 2 && el[others[0].to] === 'C' && !M.inRing[c] && !nb[N].some(x => x.to !== c && el[x.to] !== 'C')) { fg.push({ type: 'imine', C: c, X: c, N, atoms: [N] }); role[N] = 'imineN'; continue; }   // ketenimines
                if (others.some(x => x.o !== 1)) fail('Ketenimines and similar groups are not covered.');
                const oX = others.filter(x => el[x.to] === 'O' || HALO[el[x.to]]);
                if (oX.length) {                                          // imidates C(=NR)OR' (methyl benzimidate), imidoyl halides (N-phenylbenzimidoyl chloride)
                    const Y = oX[0].to, Xo = others.find(x => x.to !== Y);
                    if (oX.length !== 1 || !Xo || el[Xo.to] !== 'C' || M.inRing[c] || nb[N].some(x => x.to !== c && el[x.to] !== 'C' && !(el[x.to] === 'O' && x.o === 1 && HALO[el[Y]]))) fail('Imidates, imidoyl halides and similar C=N groups are not covered.');
                    if (HALO[el[Y]]) { fg.push({ type: 'imidoylhalide', C: c, X: Xo.to, N, hal: Y, atoms: [Y] }); role[Y] = 'fg'; role[c] = 'acylC'; role[N] = 'amideN'; continue; }
                    const R = nb[Y].find(x => x.to !== c);
                    if (!R || el[R.to] !== 'C' || M.inRing[Y] || isAcylC(R.to)) fail('Imidates, imidoyl halides and similar C=N groups are not covered.');
                    fg.push({ type: 'imidate', C: c, X: Xo.to, N, O2: Y, R: R.to, atoms: [Y] }); role[Y] = 'fg'; role[c] = 'acylC'; role[N] = 'amideN'; continue;
                }
                if (others.some(x => el[x.to] !== 'N' && el[x.to] !== 'C')) fail('Imidates, imidoyl halides and similar C=N groups are not covered.');
                const ns = others.filter(x => el[x.to] === 'N' && !M.charge[x.to]).map(x => x.to), cs = others.filter(x => el[x.to] === 'C').map(x => x.to);
                if (ns.length && M.inRing[c]) fail('Exocyclic C=N on a ring carbon next to N is not covered.');
                if (ns.some(a => M.inRing[a]) && ns.length) fail('Amidines and guanidines with a ring N are not covered.');
                if (nb[N].some(x => x.to !== c && (role[x.to] === 'acylC' || isAcylC(x.to))) && ns.length) continue;   // N-acyl amidines: named on the amide (N-(1-iminoethyl)acetamide)
                if (nb[N].some(x => x.to !== c && el[x.to] === 'N' && (M.charge[x.to] || nb[x.to].some(y => y.to !== N && (y.o !== 1 || el[y.to] !== 'C')))) && ns.length) fail('N-acyl, N-amino amidines and guanidines are not covered.');
                if (ns.length === 2) { guan.push({ C: c, Ni: N, Na: ns }); role[c] = 'guanC'; [N, ...ns].forEach(a => { role[a] = 'guanN'; }); continue; }
                if (ns.length === 1) {
                    if (nb[ns[0]].some(x => x.to !== c && isAcylC(x.to))) continue;              // N-acyl amidine: an amide with a 1-iminoalkyl group
                    if (nb[ns[0]].some(x => x.to !== c && el[x.to] === 'N')) fail('N-amino amidines are not covered.');
                    if (!cs.length) { fg.push({ type: 'amidine', C: c, X: undefined, N: ns[0], Ni: N, atoms: [] }); role[c] = 'acylC'; role[ns[0]] = role[N] = 'amideN'; continue; }   // formamidines
                    fg.push({ type: 'amidine', C: c, X: cs[0], N: ns[0], Ni: N, atoms: [] }); role[c] = 'acylC'; role[ns[0]] = role[N] = 'amideN'; continue;
                }
                if (nb[N].some(x => x.to !== c && el[x.to] === 'N')) { role[N] = 'hzN'; continue; }
                if (nb[N].some(x => x.to !== c && isAcylC(x.to))) continue;                   // N-acyl imine: the amide names it (N-benzylidenebenzamide)
                fg.push({ type: 'imine', C: c, X: c, N, atoms: [N] }); role[N] = 'imineN'; continue;
            }
            if (!dO) continue;
            const O = dO.to, others = nb[c].filter(x => x.to !== O);
            if (M.inRing[c]) { fg.push({ type: 'ketone', C: c, X: c, atoms: [O] }); role[O] = 'fg'; continue; }   // ring C=O: ...-one (lactones, lactams too)
            if (others.length === 1 && others[0].o === 2 && el[others[0].to] === 'C' && !M.inRing[c]) { fg.push({ type: 'ketone', C: c, X: c, atoms: [O] }); role[O] = 'fg'; continue; }   // ketenes: prop-1-en-1-one
            if (others.some(x => x.o !== 1)) fail('Ketenes and similar groups are not covered.');
            const nbE = others.map(x => el[x.to]);
            if (others.length === 0) fail('Formaldehyde is not covered.');
            if (others.length === 1) {
                const Y = others[0].to;
                if (nbE[0] === 'C' || (nbE[0] === 'N' && M.inRing[Y])) { fg.push({ type: 'aldehyde', C: c, X: Y, atoms: [O] }); role[O] = 'fg'; role[c] = 'acylC'; continue; }
                // formic acid derivatives: formamides, formates, formic acid, formohydrazides
                if (nbE[0] === 'N' && !M.charge[Y] && !nb[Y].some(x => x.o !== 1)) {
                    const N2 = nb[Y].find(x => x.to !== c && el[x.to] === 'N' && !M.inRing[x.to] && !nitroso.has(x.to));
                    if (N2) { fg.push({ type: 'hydrazide', C: c, X: undefined, N: Y, N2: N2.to, atoms: [O] }); role[O] = 'fg'; role[c] = 'acylC'; role[Y] = 'amideN'; role[N2.to] = 'amideN2'; continue; }
                    fg.push({ type: 'amide', C: c, X: undefined, N: Y, atoms: [O] }); role[O] = 'fg'; role[c] = 'acylC'; role[Y] = 'amideN'; continue;
                }
                if (nbE[0] === 'O' && !M.inRing[Y]) {
                    if (M.charge[Y] === -1) { fg.push({ type: 'carboxylate', C: c, X: undefined, atoms: [O, Y] }); role[O] = role[Y] = 'fg'; role[c] = 'acylC'; continue; }
                    if (h[Y] === 1) { fg.push({ type: 'acid', C: c, X: undefined, atoms: [O, Y] }); role[O] = role[Y] = 'fg'; role[c] = 'acylC'; continue; }
                    const R = nb[Y].find(x => x.to !== c).to;
                    if (el[R] === 'C' && !isAcylC(R)) { fg.push({ type: 'ester', C: c, X: undefined, O2: Y, R, atoms: [O, Y] }); role[O] = role[Y] = 'fg'; role[c] = 'acylC'; continue; }
                }
                fail('This formic acid derivative is not covered.');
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
                if (HALO[el[X]]) { M.cfx.push({ kind: 'phosgene', C: c, hal, hal2: X }); role[c] = 'carbC'; role[O] = role[hal] = role[X] = 'fg'; continue; }   // carbonyl dichloride
                if (el[X] === 'O' && !M.inRing[X] && !h[X] && !M.charge[X]) {                 // ClC(=O)OR: R carbonochloridate
                    const R = nb[X].find(y => y.to !== c).to;
                    if (el[R] !== 'C' || isAcylC(R)) fail('This acid halide is not covered.');
                    M.cfx.push({ kind: 'formate', C: c, hal, O: X, R }); role[c] = 'carbC'; role[O] = role[hal] = role[X] = 'fg'; continue;
                }
                if (el[X] === 'N' && !M.inRing[X] && !M.charge[X]) {                             // ClC(=O)NR2: R2-carbamic chloride
                    if (nb[X].some(y => y.to !== c && (isAcylC(y.to) || el[y.to] === 'N' || y.o !== 1))) fail('This carbamoyl halide is not covered.');
                    M.cfx.push({ kind: 'carbamic', C: c, hal, N: X }); role[c] = 'carbC'; role[O] = role[hal] = 'fg'; role[X] = 'ureaN'; continue;
                }
                if (el[X] !== 'C' && !(el[X] === 'N' && M.inRing[X])) fail('This acid halide is not covered.');
                fg.push({ type: 'acidhalide', C: c, X, hal, atoms: [O, hal] }); role[O] = role[hal] = 'fg'; role[c] = 'acylC'; continue;
            }
            if (om !== undefined) {
                const X = p === om ? q : p;
                if (el[X] !== 'C') fail('Carbonate and carbamate anions are not covered.');
                fg.push({ type: 'carboxylate', C: c, X, atoms: [O, om] }); role[O] = role[om] = 'fg'; role[c] = 'acylC'; continue;
            }
            const seR = [p, q].find(a => el[a] === 'Se');
            if (seR !== undefined) {                                      // Se-methyl ethaneselenoate
                const X = p === seR ? q : p, R = nb[seR].find(x => x.to !== c);
                if (!R || el[R.to] !== 'C' || el[X] !== 'C' || M.inRing[seR] || isAcylC(R.to)) fail('This selenium acid derivative is not covered.');
                fg.push({ type: 'selenoester', C: c, X, O2: seR, R: R.to, atoms: [O, seR] }); role[O] = role[seR] = 'fg'; role[c] = 'acylC'; continue;
            }
            const sR = [p, q].find(a => el[a] === 'S');
            if (sR !== undefined) {
                const X = p === sR ? q : p, R = nb[sR].find(x => x.to !== c);
                if (R && el[R.to] === 'C' && !isAcylC(R.to) && /^(N|O|S)$/.test(el[X]) && !M.inRing[X] && !M.charge[X] && !M.inRing[sR]) {   // S-methyl dimethylcarbamothioate, S,S-dimethyl carbonodithioate
                    M.cx.push({ C: c, D: O, Y: [sR, X] }); role[c] = 'carbC'; role[O] = role[sR] = 'fg'; role[X] = el[X] === 'N' ? 'ureaN' : 'fg'; continue;
                }
                if (R && isAcylC(R.to) && el[X] === 'C' && !M.inRing[sR]) {        // acetic thioanhydride
                    if (!M.anh.some(a => a.O === sR)) M.anh.push({ O: sR, A: c, B: R.to, thio: true });
                    role[O] = role[sR] = 'fg'; role[c] = 'anhC'; continue;
                }
                if (!R && el[X] === 'C' && !M.inRing[sR] && !M.charge[sR]) { fg.push({ type: 'thioacidS', C: c, X, atoms: [O, sR] }); role[O] = role[sR] = 'fg'; role[c] = 'acylC'; continue; }   // ethanethioic S-acid
                if (!R || el[R.to] !== 'C' || el[X] !== 'C' || M.inRing[sR]) fail('Thioacids, thiocarbonates and thiocarbamates are not covered.');
                fg.push({ type: 'thioester', C: c, X, O2: sR, R: R.to, atoms: [O, sR] }); role[O] = role[sR] = 'fg'; role[c] = 'acylC'; continue;
            }
            if (oh !== undefined) {
                const X = p === oh ? q : p;
                if (el[X] === 'N' && !M.inRing[X] && !M.charge[X] && !nb[X].some(y => y.to !== c && (isAcylC(y.to) || el[y.to] === 'N' || y.o !== 1))) {
                    M.carbamic.push({ C: c, N: X }); role[c] = 'carbC'; role[O] = role[oh] = 'fg'; role[X] = 'ureaN'; continue;   // benzylcarbamic acid
                }
                if (el[X] === 'O' && !M.inRing[X] && !M.charge[X] && nb[X].length === 2 && el[nb[X].find(y => y.to !== c).to] === 'C') {   // methyl hydrogen carbonate
                    M.carb.push({ C: c, O, Os: [X, oh], Rs: [nb[X].find(y => y.to !== c).to, null] }); role[c] = 'carbC'; role[O] = role[oh] = role[X] = 'fg'; continue;
                }
                if (el[X] !== 'C' && !(el[X] === 'N' && M.inRing[X])) fail('Carbonic acid and this carbamic acid are not covered.');
                fg.push({ type: 'acid', C: c, X, atoms: [O, oh] }); role[O] = role[oh] = 'fg'; role[c] = 'acylC'; continue;
            }
            if (or !== undefined) {
                const X = p === or ? q : p;
                const R = nb[or].find(x => x.to !== c).to;
                if (M.azide.has(X)) {                                    // N3C(=O)OEt: ethyl carbonazidate
                    if (el[R] !== 'C' || isAcylC(R)) fail('This acyl azide is not covered.');
                    M.cfx.push({ kind: 'formate', C: c, hal: X, O: or, R, azide: true }); role[c] = 'carbC'; role[O] = role[or] = 'fg'; continue;
                }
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
                if (el[R] === 'O' && el[X] === 'C') {                                         // peroxy acids and their esters
                    const R2 = nb[R].find(y => y.to !== or);
                    if (!R2) { fg.push({ type: 'peracid', C: c, X, atoms: [O, or, R] }); role[O] = role[or] = role[R] = 'fg'; role[c] = 'acylC'; continue; }
                    if (el[R2.to] === 'C' && !isAcylC(R2.to)) { fg.push({ type: 'perester', C: c, X, O2: R, R: R2.to, atoms: [O, or, R] }); role[O] = role[or] = role[R] = 'fg'; role[c] = 'acylC'; continue; }
                    if (R2 && isAcylC(R2.to)) {                             // dibenzoyl peroxide
                        if (!M.perox.some(x => x.A === R2.to)) M.perox.push({ A: c, B: R2.to, O1: or, O2: R });
                        role[O] = role[or] = role[R] = 'fg'; role[c] = 'anhC'; continue;
                    }
                    fail('This peroxide is not covered.');
                }
                if (sulfonyl.has(R)) {                                       // R-C(=O)-O-SO2-R': mixed anhydride
                    if (!M.anh.some(a => a.O === or)) M.anh.push({ O: or, A: c, B: R, mixed: true });
                    role[O] = role[or] = 'fg'; role[c] = 'anhC'; continue;
                }
                if (lam.includes(R) || el[R] === 'I') { role[c] = 'anhC'; continue; }   // PhI(OAc)2, DMP: acetoxy groups of the iodane
                if (el[R] === 'N' && !M.charge[R]) {
                    if (M.inRing[R]) { fg.push({ type: 'ester', C: c, X, O2: or, R, atoms: [O, or] }); role[O] = role[or] = 'fg'; role[c] = 'acylC'; continue; }   // 1,3-dioxoisoindolin-2-yl acetate
                    role[c] = 'anhC'; continue;                          // N-(pivaloyloxy)benzamide, O-benzoyl-N,N-dibenzylhydroxylamine
                }
                if (el[R] !== 'C') fail('This ester is not covered.');
                fg.push({ type: 'ester', C: c, X, O2: or, R, atoms: [O, or] }); role[O] = role[or] = 'fg'; role[c] = 'acylC'; continue;
            }
            if (nn.some(a => M.azide.has(a))) {                     // benzoyl azide
                const Na = nn.find(a => M.azide.has(a)), X = p === Na ? q : p;
                if (el[X] === 'N' && !M.inRing[X] && !M.charge[X] && nb[X].every(y => y.to === c || (y.o === 1 && el[y.to] === 'C'))) {   // dimethylcarbamoyl azide
                    M.cfx.push({ kind: 'carbamic', C: c, hal: Na, N: X, azide: true }); role[c] = 'carbC'; role[O] = 'fg'; role[X] = 'ureaN'; continue;
                }
                if (el[X] !== 'C') fail('This acyl azide is not covered.');
                fg.push({ type: 'acidhalide', C: c, X, hal: Na, atoms: [O, Na].concat(nb[Na].filter(x => el[x.to] === 'N').map(x => x.to)), azide: true });
                role[O] = 'fg'; role[c] = 'acylC'; continue;
            }
            if (nn.length === 2) {
                const ring = nn.filter(a => M.inRing[a]);
                if (ring.length === 2) { fg.push({ type: 'ketone', C: c, X: c, atoms: [O] }); role[O] = 'fg'; continue; }   // (piperidin-1-yl)(pyrrolidin-1-yl)methanone
                if (ring.length === 1) {                                 // piperidine-1-carboxamide
                    const N = nn.find(a => !M.inRing[a]), X = ring[0];
                    if (nb[N].some(x => x.to !== c && (el[x.to] === 'N' || isAcylC(x.to)))) fail('N-acyl and N-amino ureas are not covered.');
                    fg.push({ type: 'amide', C: c, X, N, atoms: [O] }); role[O] = 'fg'; role[c] = 'acylC'; role[N] = 'amideN'; continue;
                }
                if (nn.some(a => nb[a].some(x => x.to !== c && isAcylC(x.to)))) { role[c] = 'ureaC'; role[O] = 'fg'; continue; }   // acylureas: N-carbamoylacetamide
                const hzN = nn.find(a => nb[a].some(x => x.to !== c && el[x.to] === 'N' && !nitroso.has(x.to)));
                if (hzN !== undefined) {                                                     // semicarbazides: hydrazine-1-carboxamide
                    const Nt = nb[hzN].find(x => x.to !== c && el[x.to] === 'N').to, Na = nn.find(a => a !== hzN);
                    if (M.inRing[Nt] || nb[Nt].some(x => x.to !== hzN && (isAcylC(x.to) || el[x.to] === 'N')) || nb[Na].some(x => x.to !== c && el[x.to] === 'N')) fail('This semicarbazide is not covered.');
                    M.semi.push({ C: c, O, Na, Nh: hzN, Nt, thio: false }); role[c] = 'ureaC'; role[O] = 'fg'; [Na, hzN, Nt].forEach(a => { role[a] = 'ureaN'; }); continue;
                }
                ureas.push({ C: c, O, N: nn }); role[c] = 'ureaC'; role[O] = 'fg'; nn.forEach(a => { role[a] = 'ureaN'; }); continue;
            }
            if (nn.length === 1) {
                const N = nn[0], X = p === N ? q : p;
                if (M.inRing[N]) { fg.push({ type: 'ketone', C: c, X: c, atoms: [O] }); role[O] = 'fg'; continue; }   // N-acyl ring: ...-1-yl ...-one
                if (nb[N].some(x => x.o === 2 && el[x.to] === 'N')) { fg.push({ type: 'ketone', C: c, X: c, atoms: [O] }); role[O] = 'fg'; continue; }   // acyl diazene: phenyl(phenyldiazenyl)methanone
                if (nb[N].some(x => x.o === 2 && el[x.to] !== 'C' && !lam.includes(x.to))) fail('This acyl group is not covered.');
                const N2 = nb[N].find(x => x.to !== c && el[x.to] === 'N' && !M.inRing[x.to] && !nitroso.has(x.to));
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
            if (M.inRing[N] || M.charge[N] || role[N] === 'fg') return;     // N-sulfonyl rings: a sulfonyl prefix on the ring N; sulfonyl azides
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
            if (el[i] === 'S' && h[i] === 1 && M.deg(i) === 1 && el[nb[i][0].to] === 'C') fg.push({ type: 'thiol', C: nb[i][0].to, X: nb[i][0].to, atoms: [i], anchors: [nb[i][0].to] });
            if (el[i] === 'S' && M.charge[i] === -1 && M.deg(i) === 1 && el[nb[i][0].to] === 'C') fg.push({ type: 'thiolate', C: nb[i][0].to, X: nb[i][0].to, atoms: [i], anchors: [nb[i][0].to] });
            if (el[i] === 'C' && M.charge[i]) { fg.push({ type: M.charge[i] > 0 ? 'ylium' : 'ide', C: i, X: i, atoms: [] }); continue; }   // cyclohepta-2,4,6-trien-1-ylium, cyclopenta-2,4-dien-1-ide
            if (/^(O|S|Se|I)$/.test(el[i]) && M.charge[i] === 1) {                       // oxonium, sulfonium, sulfoxonium, selenonium, iodonium
                if (!M.inRing[i]) { M.onium.push(i); nb[i].forEach(x => { if (x.o === 2) role[x.to] = 'fg'; }); }
                continue;
            }
            if (el[i] === 'N' && M.charge[i] === 1 && !M.inRing[i] && nb[i].length === 3 && nb[i].filter(x => x.o === 1 && el[x.to] === 'O' && nb[x.to].length === 1).length === 2 && nb[i].some(x => x.o === 2 && el[x.to] === 'C')) {   // nitronates: methylideneazinate
                M.nitronate.push(i); nb[i].forEach(x => { if (el[x.to] === 'O') role[x.to] = 'fg'; }); role[i] = 'fg';
                continue;
            }
            if (el[i] === 'N' && M.charge[i] === 1 && nb[i].length === 2 && nb[i].some(x => x.o === 3 && el[x.to] === 'N')) {   // arenediazonium
                const Nt = nb[i].find(x => x.o === 3).to, C = nb[i].find(x => x.o === 1);
                fg.push({ type: 'diazonium', C: i, X: C.to, atoms: [Nt] }); role[Nt] = 'fg';
                continue;
            }
            if (el[i] === 'N' && M.charge[i] === 1 && !azide.has(i) && !diazo.has(i) && !nb[i].some(x => M.charge[x.to] === -1)) {
                if (M.inRing[i]) { fg.push({ type: 'ium', C: i, X: i, atoms: [] }); continue; }
                const hx2 = nb[i].filter(x => el[x.to] === 'N' || el[x.to] === 'O');
                if (hx2.length === 1 && nb[i].every(x => x.o === 1) && !M.charge[hx2[0].to] && !M.inRing[hx2[0].to]) { M.azanium.push(i); continue; }   // hydrazinium, hydroxylammonium
                if (nb[i].some(x => el[x.to] !== 'C' || role[x.to] === 'acylC' || isAcylC(x.to))) fail('This ammonium ion is not covered.');
                fg.push({ type: 'aminium', N: i, atoms: [i], anchors: nb[i].map(x => x.to) });
                continue;
            }
            if (el[i] === 'N' && !M.inRing[i] && !M.charge[i] && !sulfonylNb(i) && !nitroso.has(i) && nb[i].some(x => el[x.to] === 'C') && nb[i].every(x => x.o === 1 && (el[x.to] === 'C' || HALO[el[x.to]] || nitroso.has(x.to) || (el[x.to] === 'N' && M.charge[x.to] === 1 && nb[x.to].filter(y => el[y.to] === 'O').length === 2) || (el[x.to] === 'O' && nb[x.to].every(y => y.to === i || el[y.to] === 'C'))))) {
                // an N bonded to an acyl carbon is an amide or carbamate N, not an amine
                if (nb[i].some(x => role[x.to] === 'acylC' || isAcylC(x.to) || fg.some(f => f.type === 'ester' && f.X === i) || M.cyanC.has(x.to))) continue;
                fg.push({ type: 'amine', N: i, atoms: [i], anchors: nb[i].map(x => x.to).filter(a => el[a] === 'C' && !(fg.some(f => f.type === 'ketone' && f.C === a && !M.inRing[a]))) });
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
        ['1H-tetrazole', 'N n n n c', 1], ['1,3,4-oxadiazole', 'o c n n c', 1], ['1,2,4-oxadiazole', 'o n c n c', 1], ['1,3,4-thiadiazole', 's c n n c', 1], ['pyrylium', 'q c c c c c', 1],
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
        ['1-benzoxepine', '1 2 3 4 5 5a 6 7 8 9 9a', { 1: 'O' }, [['5a', '9a']], 0],
        ['thieno[3,2-b]thiophene', '1 2 3 3a 4 5 6 6a', { 1: 'S', 4: 'S' }, [['3a', '6a']], 0],
        ['thieno[2,3-b]thiophene', '1 2 3 3a 4 5 6 6a', { 1: 'S', 6: 'S' }, [['3a', '6a']], 0],
        ['furo[3,2-b]furan', '1 2 3 3a 4 5 6 6a', { 1: 'O', 4: 'O' }, [['3a', '6a']], 0],
        ['pyrrolizine', '1 2 3 4 5 6 7 7a', { 4: 'N' }, [['4', '7a']], 1],
        ['1,2-benziodoxole', '1 2 3 3a 4 5 6 7 7a', { 1: 'I', 2: 'O' }, [['3a', '7a']], 0],   // IBX, Dess-Martin periodinane
        ['imidazo[2,1-b][1,3]thiazole', '1 2 3 4 5 6 7 7a', { 1: 'S', 4: 'N', 7: 'N' }, [['4', '7a']], 0],
        ['imidazo[1,2-b]pyridazine', '1 2 3 4 5 6 7 8 8a', { 1: 'N', 4: 'N', 5: 'N' }, [['4', '8a']], 0],
        ['cyclopenta[b]pyridine', '1 2 3 4 4a 5 6 7 7a', { 1: 'N' }, [['4a', '7a']], 1],
        ['cyclopenta[c]pyridine', '1 2 3 4 4a 5 6 7 7a', { 2: 'N' }, [['4a', '7a']], 1],
        ['pentalene', '1 2 3 3a 4 5 6 6a', {}, [['3a', '6a']], 0]
    ], 2);
    // bridged fused systems (the bridge atoms are listed in `bridge`) and the steroid skeleton
    const TB = tpl([
        ['1,4-methanonaphthalene', '1 2 3 4 4a 5 6 7 8 8a 9', {}, [['4a', '8a'], ['1', '9'], ['4', '9']], 0, 10],
        ['1,4-epoxynaphthalene', '1 2 3 4 4a 5 6 7 8 8a 9', { 9: 'O' }, [['4a', '8a'], ['1', '9'], ['4', '9']], 0, 10],
        ['1,4-ethanonaphthalene', '1 2 3 4 4a 5 6 7 8 8a 9 10', {}, [['4a', '8a'], ['4', '9'], ['9', '10'], ['10', '1']], 0, 10],
        ['1,4-ethenonaphthalene', '1 2 3 4 4a 5 6 7 8 8a 9 10', {}, [['4a', '8a'], ['4', '9'], ['9', '10'], ['10', '1']], 0, 10],
        ['4,7-methanoindene', '1 2 3 3a 4 5 6 7 7a 8', {}, [['3a', '7a'], ['4', '8'], ['7', '8']], 1, 9],
        ['4,7-epoxyisoindole', '1 2 3 3a 4 5 6 7 7a 8', { 2: 'N', 8: 'O' }, [['3a', '7a'], ['4', '8'], ['7', '8']], 1, 9]
    ], 3);
    const TB_BRIDGE = { '1,4-methanonaphthalene': [9], '1,4-epoxynaphthalene': [9], '1,4-ethanonaphthalene': [9, 10], '1,4-ethenonaphthalene': [9, 10], '4,7-methanoindene': [8], '4,7-epoxyisoindole': [8] };
    TB.forEach(T => { T.bridge = new Set(TB_BRIDGE[T.name]); });
    const T5 = tpl([
        ['pentacene', '1 2 3 4 4a 5 5a 6 6a 7 7a 8 9 10 11 11a 12 12a 13 13a 14 14a', {}, [['4a', '14a'], ['5a', '13a'], ['6a', '12a'], ['7a', '11a']], 0]
    ], 5);
    // cubane (a cage, like adamantane): main ring 1-8 and four cross bonds
    T5.push({ name: 'cubane', ind: false, kind: 'cage', pos: [1, 2, 3, 4, 5, 6, 7, 8], els: Array(8).fill('C'), edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [0, 5], [1, 4], [2, 7], [3, 6]], n: 8, rings: 5 });
    const T4 = tpl([
        ['cyclopenta[a]phenanthrene', '1 2 3 4 5 6 7 8 14 15 16 17 13 12 11 9 10', {}, [['5', '10'], ['8', '9'], ['13', '14']], 1],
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
    /**
     * Benzo-fused heteromonocycles named from the Hantzsch-Widman name of the heterocycle: 2,1,3-benzothiadiazole,
     * 1H-1,2,3-benzotriazole, 4H-3,1-benzoxazine, 1H-1,4-benzodiazepine, 3,4-dihydro-2H-1,5-benzodioxepine.
     * The heterocycle is numbered first, heteroatoms as low as possible (then O > S > Se > N > P > Si > B).
     */
    function benzoFused(M, heads, bridges) {
        const isBenz = br => br.length === 4 && br.every(a => M.el[a] === 'C');
        const bi = bridges.findIndex(isBenz);
        if (bi < 0 || heads.some(a => M.el[a] !== 'C')) return [];
        const Bz = bridges[bi], Ht = bridges[1 - bi], h = Ht.length + 2;
        if ((h === 7 || h === 8) && Ht.every(a => M.el[a] === 'C')) {
            // benzo[7]annulene, benzo[8]annulene: the benzene ring is numbered first (1-4, 4a, 5-9, 9a)
            const fwdB = (br, from) => (M.nb[from].some(x => x.to === br[0]) ? br : br.slice().reverse());
            const ords = [0, 1].map(k => { const hx = heads[k], hy = heads[1 - k]; return [...fwdB(Bz, hx), hy, ...fwdB(Ht, hy), hx]; });
            const n2 = Ht.length, pos2 = [1, 2, 3, 4, 4.5].concat([...Array(n2).keys()].map(i => 5 + i), [4 + n2 + 0.5]);
            const all = ords[0];
            const can = all.filter(a => M.el[a] === 'C'), set = new Set(can), used = new Set();
            const match = () => { const a = can.find(x => !used.has(x)); if (a === undefined) return true; used.add(a); for (const y of M.nb[a]) if (set.has(y.to) && !used.has(y.to)) { used.add(y.to); if (match()) return true; used.delete(y.to); } used.delete(a); return false; };
            const entry = { name: `benzo[${h}]annulene`, ind: can.length % 2 === 1 || !match(), pos: pos2, rings: 2 };
            return ords.map(o => ({ order: o, kind: 'fused', entry, loc: new Map(o.map((a, i) => [a, pos2[i]])) }));
        }
        if (h < 5 || h > 8 || !Ht.some(a => M.el[a] !== 'C') || Ht.some(a => M.el[a] !== 'C' && !HW_PRE[M.el[a]])) return [];
        // the two orders: the heterocycle from the atom next to fusion atom fa, then fb, the benzene ring, fa
        const fwd = br => (M.nb[heads[0]].some(x => x.to === br[0]) ? br : br.slice().reverse());   // from heads[0]'s side
        const H0 = fwd(Ht), B0 = fwd(Bz);
        const orders = [
            [...H0, heads[1], ...B0.slice().reverse(), heads[0]],
            [...H0.slice().reverse(), heads[0], ...B0, heads[1]]
        ];
        const n = h - 2, pos = [...Array(n).keys()].map(i => i + 1).concat([n + 0.5, n + 1, n + 2, n + 3, n + 4, n + 4.5]);
        const key = o => { const l = o.slice(0, n).map((a, i) => (M.el[a] !== 'C' ? i + 1 : 0)).filter(Boolean); return [l, [].concat(...HW_ORDER.map(e => o.slice(0, n).map((a, i) => (M.el[a] === e ? i + 1 : 0)).filter(Boolean)))]; };
        const cmp = (x, y) => cmpSet(x[0], y[0]) || cmpSet(x[1], y[1]);
        const kb = orders.map(key).reduce((b, k) => (!b || cmp(k, b) < 0 ? k : b), null);
        const keep = orders.filter(o => !cmp(key(o), kb));
        const o0 = keep[0], present = HW_ORDER.filter(e => o0.slice(0, n).some(a => M.el[a] === e));
        const locs = [], parts = [];
        present.forEach(e => { const l = o0.slice(0, n).map((a, i) => (M.el[a] === e ? i + 1 : 0)).filter(Boolean); locs.push(...l); parts.push((l.length > 1 ? mult(l.length) : '') + HW_PRE[e]); });
        const last = present[present.length - 1];
        const stemEnd = { 5: 'ole', 6: /^(B|P)$/.test(last) ? 'inine' : 'ine', 7: 'epine', 8: 'ocine' }[h];
        let word = '';
        parts.concat([stemEnd]).forEach(p2 => { word = word && /a$/.test(word) && /^[aeiou]/.test(p2) ? word.slice(0, -1) + p2 : word + p2; });
        const name = locs.join(',') + '-benz' + (/^[aeiou]/.test(word) ? '' : 'o') + word;
        // indicated hydrogen: needed when the C and N atoms cannot all take part in double bonds
        const can = o0.filter(a => M.el[a] === 'C' || M.el[a] === 'N' || M.el[a] === 'P'), set = new Set(can), used = new Set();
        const match = () => { const a = can.find(x => !used.has(x)); if (a === undefined) return true; used.add(a); for (const y of M.nb[a]) if (set.has(y.to) && !used.has(y.to) && o0.includes(y.to)) { used.add(y.to); if (match()) return true; used.delete(y.to); } used.delete(a); return false; };
        const ind = can.length % 2 === 1 || !match();
        const entry = { name, ind, pos, rings: 2 };
        return keep.map(o => ({ order: o, kind: 'fused', entry, loc: new Map(o.map((a, i) => [a, pos[i]])) }));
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
        let sat = o.order.filter(a => !M.nb[a].some(x => x.o === 2 && set.has(x.to)) && M.el[a] !== 'O' && M.el[a] !== 'S' && !(M.el[a] === 'N' && M.nb[a].filter(x => set.has(x.to)).length === 3) && !(o.entry.bridge && o.entry.bridge.has(loc.get(a)))).map(a => loc.get(a)).sort((p, q) => p - q);
        let ind = null; const added = new Map();
        // can the mancude parent carry double bonds on all its C/N atoms other than these positions?
        const byLoc = new Map(o.order.map(a => [loc.get(a), a]));
        const mancudeOk = skip => {
            const can = o.order.filter(a => !skip.includes(loc.get(a)) && M.el[a] !== 'O' && M.el[a] !== 'S' && !(M.el[a] === 'N' && M.nb[a].filter(x => set.has(x.to)).length === 3) && !(o.entry.bridge && o.entry.bridge.has(loc.get(a))));
            const cs = new Set(can), used = new Set();
            const match = () => { const a = can.find(x => !used.has(x)); if (a === undefined) return true; used.add(a); for (const y of M.nb[a]) if (cs.has(y.to) && !used.has(y.to)) { used.add(y.to); if (match()) return true; used.delete(y.to); } used.delete(a); return false; };
            return can.length % 2 === 0 && match();
        };
        void byLoc;
        if (o.entry.ind && sat.length) {
            const valid = sat.filter(p => o.entry.rings !== 1 || mancudeOk([p]));
            const pool = valid.length ? valid : sat;
            const pref = pool.filter(p => (prefer || []).includes(p));
            ind = pref.length ? pref[0] : pool[0];
            sat = sat.filter(p => p !== ind);
        }
        // ring ketones that fit the mancude parent need no added hydrogen: dihydrofuran-2,5-dione
        const onesIn = (ones || []).filter(p => sat.includes(p) && p !== ind);
        if (onesIn.length >= 2 && mancudeOk(onesIn.concat(ind === null ? [] : [ind])) && (sat.length - onesIn.length) % 2 === 0) sat = sat.filter(p => !onesIn.includes(p));
        (ones || []).forEach(p => {
            if (p === ind || !sat.includes(p)) return;
            const q = sat.find(x => x !== p && !(ones || []).includes(x));
            if (q === undefined) return;
            added.set(p, q); sat = sat.filter(x => x !== p && x !== q);
        });
        if (sat.length % 2) fail('This partly hydrogenated ring system cannot be named here.');
        const all = sat.length === o.order.length || (CD && o.entry.rings === 1 && !o.order.some((a, i) => M.ord(a, o.order[(i + 1) % o.order.length]) === 2));
        const hydro = sat.length ? (all ? '' : sat.map(lab).join(',') + '-') + mult(sat.length) + 'hydro' + (ind === null && !all ? '' : '') : '';
        let ename = o.entry.name;
        const ringI = o.order.find(a => M.el[a] === 'I');
        if (ringI !== undefined) { const bs = M.nb[ringI].reduce((t, x) => t + x.o, 0); if (bs > 1) ename = ename.replace(/^(\d+)(?=,)/, `$1λ${bs}`); }   // 1λ5,2-benziodoxole
        let name = (ind !== null ? lab(ind) + 'H-' : '') + ename;
        if (hydro) name = hydro + (/^\d/.test(name) ? '-' : '') + name;
        return { name, ind, added, hydro: sat };
    }

    /** Hydro prefixes, indicated and added hydrogen of a spiro union, in the combined (primed) numbering. */
    function spiroInfo(M, o, prefer, ones) {
        const spP = o.P.loc.get(o.sp), spQ = o.Q.loc.get(o.sp);
        let hydro = [], ind = '', indLoc = null; const added = new Map();
        [[o.P, l => l], [o.Q, l => (l === spQ ? spP : 1000 + l)]].forEach(([X, comb]) => {
            if (X.kind !== 'fused') return;
            const back = new Map(X.order.map(a => [o.loc.get(a), X.loc.get(a)]));
            const onesX = (ones || []).filter(x => back.has(x)).map(x => back.get(x));
            const fi = fusedInfo(M, { order: X.order, loc: X.loc, entry: X.entry }, [X.loc.get(o.sp)], onesX);   // indicated hydrogen on the spiro atom
            let h = fi.hydro.slice(), iL = fi.ind;
            const spl = X.loc.get(o.sp);
            if (iL === null && h.includes(spl)) {   // the spiro atom takes its hydrogen from the union: 1,2-dihydro -> 2'H
                const nbL = M.nb[o.sp].filter(x => X.loc.has(x.to)).map(x => X.loc.get(x.to)).filter(l => h.includes(l)).sort((p2, q2) => p2 - q2);
                if (nbL.length) { iL = nbL[0]; h = h.filter(l => l !== spl && l !== iL); }
            }
            hydro = hydro.concat(h.map(comb));
            fi.added.forEach((v, k) => added.set(comb(k), comb(v)));
            if (iL !== null && iL !== spl) { ind += lab(comb(iL)) + 'H-'; indLoc = comb(iL); }
        });
        const hk = l => (l % 1000) + (l >= 1000 ? 0.5 : 0);
        hydro.sort((p2, q2) => hk(p2) - hk(q2));
        const nm = X => (X.kind === 'fused' ? X.entry.name.replace(/^([\d,]+)-/, '[$1]') : ringName(M, X, [], []));
        const core = o.same ? `${lab(spP)},${lab(1000 + spQ)}-spirobi[${nm(o.P)}]` : `spiro[${nm(o.P)}-${lab(spP)},${lab(1000 + spQ)}-${nm(o.Q)}]`;
        const hydroT = hydro.length ? hydro.map(lab).join(',') + '-' + mult(hydro.length) + 'hydro' : '';
        const head = ind + core;
        return { name: hydroT + (hydroT && /^\d/.test(head) ? '-' : '') + head, ind: indLoc, added, hydro };
    }
    function atomMatches(M, a, p, arom) {
        const e = M.el[a];
        if (arom) {
            if (p === 'c') return e === 'C';
            if (p === 'o') return e === 'O' && !M.charge[a];
            if (p === 'q') return e === 'O' && M.charge[a] === 1;   // pyrylium O+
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
            } else if (L > 10) {
                // macrocycles: replacement names, 1,4,7,10,13,16-hexaoxacyclooctadecane, oxacyclotetradec-11-en-2-one
                if (c.some(a => M.el[a] !== 'C' && !HW_PRE[M.el[a]])) fail('This macrocycle is not covered.');
                const key = o => [o.map((a, i) => (M.el[a] !== 'C' ? i + 1 : 0)).filter(Boolean), [].concat(...HW_ORDER.map(e => o.map((a, i) => (M.el[a] === e ? i + 1 : 0)).filter(Boolean)))];
                const cmp = (x, y) => cmpSet(x[0], y[0]) || cmpSet(x[1], y[1]);
                const kb = orders.map(key).reduce((b, k) => (!b || cmp(k, b) < 0 ? k : b), null);
                orders.filter(o => !cmp(key(o), kb)).forEach(o => out.push({ order: o, kind: 'repl', size: L }));
            } else if (dbl.length || (CD && (L === 5 || L === 6) && c.filter(a => M.el[a] !== 'C').length === 1 && c.some(a => /^[OS]$/.test(M.el[a])) &&
                c.some(a => M.el[a] === 'C' && M.nb[a].some(x => x.o === 2 && M.el[x.to] === 'O' && !c.includes(x.to))))) {
                // ChemDraw names a saturated O / S ring ketone on the mancude parent: dihydrofuran-3(2H)-one, tetrahydro-4H-pyran-4-one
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
            const sp = s.spiro;
            const name = o => (o.kind === 'fused' ? o.entry.name.replace(/^([\d,]+)-/, '[$1]') : ringName(M, o, [], []));
            const pick = x => {
                const N = numberings(M, x), mn = Math.min(...N.map(o => o.loc.get(sp)));
                let L = N.filter(o => o.loc.get(sp) === mn);
                if (L[0].kind !== 'fused') { const mbk = o => (o.mb || []).map(y => bondLocNum(o, y)).sort((p2, q2) => p2 - q2); const best = L.map(mbk).reduce((b2, k) => (!b2 || cmpSet(k, b2) < 0 ? k : b2), null); L = L.filter(o => !cmpSet(mbk(o), best)); }
                return L;
            };
            const L0 = pick(s.comps[0]), L1 = pick(s.comps[1]), n0 = name(L0[0]), n1 = name(L1[0]), key = x => x.replace(/[^a-z]/gi, '').toLowerCase();
            const swap = key(n1) < key(n0), Ls = swap ? [L1, L0] : [L0, L1];
            if (Ls[1][0].kind !== 'fused' && (Ls[1][0].mb || []).length) fail('Spiro compounds with an unsaturated ring as the second component are not covered.');
            for (const P of Ls[0]) for (const Q of Ls[1]) {
                const loc = new Map();
                P.order.forEach(a => loc.set(a, P.loc.get(a)));
                Q.order.forEach(a => { if (a !== sp) loc.set(a, 1000 + Q.loc.get(a)); });
                out.push({ order: P.order.concat(Q.order.filter(a => a !== sp)), loc, kind: 'spirounion', P, Q, sp, same: n0 === n1, entry: { rings: 3 } });
            }
        } else if (s.type === 'vb') {
            s.vb.forEach(c => out.push({ order: c.order, kind: 'vb', vbName: c.vbName }));
        } else if (s.type === 'dispiro') {
            // start next to a spiro atom in an end ring, number round it, through the middle ring by one side, round the other end ring, back by the other side
            const rot = (c, a) => { const i = c.indexOf(a); return c.slice(i).concat(c.slice(0, i)); };
            for (const e of [0, 1]) {
                const s1 = s.sps[e], s2 = s.sps[1 - e], A = rot(s.ends[e], s1), C = rot(s.ends[1 - e], s2), Bm = rot(s.mid, s1);
                const j = Bm.indexOf(s2), sideP = Bm.slice(1, j), sideQ = Bm.slice(j + 1).reverse();
                for (const [p, q] of [[sideP, sideQ], [sideQ, sideP]]) for (const da of [A.slice(1), A.slice(1).reverse()]) for (const dc of [C.slice(1), C.slice(1).reverse()]) {
                    const order = [...da, s1, ...p, s2, ...dc, ...q.slice().reverse()];
                    const l1 = da.length + 1, l2 = l1 + p.length + 1;
                    out.push({ order, kind: 'dispiro', spl: [l1, l2], vbName: `dispiro[${da.length}.${p.length}.${dc.length}${SUP(l2)}.${q.length}${SUP(l1)}]` });
                }
            }
            const key = o => o.spl;
            const bk = out.reduce((b, o) => (!b || cmpSet(key(o), b) < 0 ? key(o) : b), null);
            for (let i = out.length - 1; i >= 0; i--) if (cmpSet(key(out[i]), bk)) out.splice(i, 1);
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
        if ((o.kind === 'carbo' || o.kind === 'repl') && lo === 1 && hi === L) return String(L);
        return `${lo}(${hi})`;
    }
    const bondLocNum = (o, x) => { const p = o.loc.get(x.a), q = o.loc.get(x.b); const lo = Math.min(p, q), hi = Math.max(p, q); return (o.kind === 'carbo' || o.kind === 'repl') && lo === 1 && hi === o.order.length ? hi : lo; };

    /** Parent hydride name of a ring numbering (ends in "e"): benzene, pyridine, cyclohex-2-ene, 2-azaspiro[3.5]nonane. */
    function ringName(M, o, prefer, ones) {
        if (o.kind === 'benzene') return o.name;
        if (o.kind === 'fused') return fusedInfo(M, o, prefer, ones).name;
        if (o.kind === 'assembly') {          // 1,1'-biphenyl, 2,2'-bipyridine, 1,1'-bi(cyclohexane), 1,1'-binaphthalene
            const nm = o.A.kind === 'benzene' ? 'phenyl' : ringName(M, o.A, [], []), la = lab(o.loc.get(o.a)), lb = lab(o.loc.get(o.b));
            return `${la},${lb}-bi` + (o.A.kind === 'carbo' || /[\d(]/.test(nm) ? '(' + nm + ')' : nm);
        }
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
        if (o.kind === 'repl') {
            const nh = o.order.filter(a => M.el[a] !== 'C').length;     // one heteroatom: azacyclododecane (no locant)
            HW_ORDER.forEach(e => { const locs = o.order.map((a, i) => (M.el[a] === e ? i + 1 : 0)).filter(Boolean); if (locs.length) hetero.push((nh > 1 ? locs.join(',') + '-' : '') + (locs.length > 1 ? mult(locs.length) : '') + HW_PRE[e]); });
        }
        else if (o.kind !== 'carbo') HETERO_ORDER.forEach(e => { const locs = o.order.map((a, i) => (M.el[a] === e ? i + 1 : 0)).filter(Boolean); if (locs.length) hetero.push(locs.join(',') + '-' + (locs.length > 1 ? mult(locs.length) : '') + REPL[e]); });
        let core = o.vbName ? o.vbName + stem(L) : o.kind === 'carbo' || o.kind === 'repl' ? 'cyclo' + stem(L) : o.kind === 'spiro' ? `spiro[${o.x}.${o.y}]${stem(L)}` : `bicyclo[${o.br.join('.')}]${stem(L)}`;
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
        const chainC = a => M.el[a] === 'C' && !M.inRing[a] && !/^(isoC|ureaC|carbC|guanC|anhC|fg)$/.test(M.role[a] || '') && !(M.role[a] === 'nitrileC' && PRINC !== 'nitrile');

        // ---------------- substituent prefix for the branch at r, reached from atom p of the parent (bond order bo)
        function sub(r, p, bo) {
            const key = r + '|' + p + '|' + bo;
            if (memo.has(key)) return memo.get(key);
            const v = subRaw(r, p, bo); memo.set(key, v); return v;
        }
        function subRaw(r, p, bo) {
            const e = M.el[r];
            if (M.cyan.has(r)) return M.cyan.get(r);                    // cyanato, thiocyanato
            if (M.cyanC.has(r)) return 'cyano';
            if (M.nitrateO.has(r)) return 'nitrooxy';
            if (M.lam.includes(r)) {                                      // λ substituents: (triphenyl-λ5-phosphanylidene), [methyl(oxo)-λ4-selanyl]
                const n2 = M.nb[r].reduce((t, x) => t + x.o, 0);
                const ligs = M.nb[r].filter(x => x.to !== p).map(x => (x.o === 1 ? (acylName(x.to, r) || sub(x.to, r, 1)) : sub(x.to, r, x.o)));
                return ligandText(ligs) + `-λ${n2}-` + { S: 'sulfanyl', Se: 'selanyl', I: 'iodanyl', P: 'phosphanyl' }[e] + (bo === 2 ? 'idene' : '');
            }
            if (bo === 2) {
                if (e === 'O') return 'oxo';
                if (e === 'S') return CD ? 'thioxo' : 'sulfanylidene';
                if (e === 'N' && M.diazo.has(r)) return 'diazo';
                if (e === 'N' && !M.charge[r] && !M.inRing[r]) {
                    const rest = M.nb[r].filter(x => x.to !== p);
                    if (!rest.length) return 'imino';
                    const q = rest[0].to, qe = M.el[q];
                    if (qe === 'O') { if (M.nb[q].length === 1) return 'hydroxyimino'; const ox = oxyName(sub(M.nb[q].find(x => x.to !== r).to, q, 1)); return (CD && isSimple(ox) ? ox : wrap(ox)) + 'imino'; }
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
                if (M.cyan.has(r)) return M.cyan.get(r);
                const rest = M.nb[r].filter(x => x.to !== p);
                if (!rest.length) return 'selanyl';
                const s2 = sub(rest[0].to, r, 1);
                return (isSimple(s2) ? s2 : wrap(s2)) + 'selanyl';
            }
            if (e === 'S' && M.sulfinyl.has(r)) return sulfonylName(r, p, 'sulfinyl');
            if (e === 'N' && M.azide.has(r)) return 'azido';
            if (e === 'N' && M.isocy.has(r)) return 'isocyano';
            if (e === 'N' && M.nitroso.has(r)) return 'nitroso';
            if (e === 'N' && M.iso.has(r)) return M.iso.get(r);
            if (e === 'N' && !M.charge[r] && !M.inRing[r]) {
                const g = M.guan.find(x => x.Na.includes(r));
                if (g) {                                                  // -NH-C(=NH)-NH2
                    const others = [g.Ni, ...g.Na.filter(a => a !== r)];
                    if (M.nb[r].some(x => x.to !== p && x.to !== g.C) || others.some(a => M.nb[a].length > 1)) fail('Substituted guanidino groups are not covered.');
                    return CD ? 'guanidino' : 'carbamimidamido';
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
                    const s2 = sub(R.to, az.to, 1), dz = M.ez.get(Math.min(r, az.to) + '-' + Math.max(r, az.to));
                    const t = (isSimple(s2) ? s2 : wrap(s2)) + 'diazenyl';
                    return dz ? `(${dz})-${t}` : t;
                }
                const hz = M.nb[r].find(x => x.to !== p && x.o === 1 && M.el[x.to] === 'N' && !M.charge[x.to] && !M.inRing[x.to] && !M.azide.has(x.to) && !M.nitroso.has(x.to));
                if (hz) {                                                 // -NH-NH-R: hydrazinyl, 2-phenylhydrazinyl, 2-(propan-2-ylidene)hydrazinyl
                    const pre2 = M.nb[r].filter(x => x.to !== p && x.to !== hz.to).map(x => ({ loc: '1', name: sub(x.to, r, x.o) }))
                        .concat(M.nb[hz.to].filter(x => x.to !== r).map(x => ({ loc: '2', name: sub(x.to, hz.to, x.o) })));
                    return joinPrefix(prefixText(pre2, false), 'hydrazinyl');
                }
            }
            if (e === 'O') {
                const rest = M.nb[r].filter(x => x.to !== p);
                if (M.charge[r] === -1) { if (!rest.length) return 'oxido'; fail('Charged O is not covered.'); }
                if (!rest.length) return 'hydroxy';
                const q = rest[0].to;
                if (M.inRing[r]) fail('Ring O reached as a substituent.');
                if (M.el[q] === 'O') {                                     // -O-OH hydroperoxy, -O-O-R alkylperoxy
                    const R2 = M.nb[q].find(x => x.to !== r);
                    if (!R2) return 'hydroperoxy';
                    const s2 = sub(R2.to, q, 1);
                    return (isSimple(s2) ? s2 : wrap(s2)) + 'peroxy';
                }
                if (HALO[M.el[q]]) return HALO[M.el[q]] + 'oxy';                 // (chlorooxy): hypochlorite esters
                if (M.sulfonyl.has(q)) { const sn = sulfonylName(q, r); return (CD && sn === 'tosyl' ? sn : wrap(sn)) + 'oxy'; }
                if (M.sulfinyl.has(q)) fail('Sulfinate esters are not covered.');
                const qa = acylName(q, r);
                if (qa) return qa === 'acetyl' ? 'acetoxy' : qa === 'benzoyl' ? 'benzoyloxy' : qa === 'formyl' ? 'formyloxy' : (CD && isSimple(qa) ? qa : wrap(qa)) + 'oxy';
                return oxyName(sub(q, r, 1));
            }
            if (e === 'S' && M.sulfonyl.has(r)) return sulfonylName(r, p);
            if (e === 'S') {
                const rest = M.nb[r].filter(x => x.to !== p);
                if (!rest.length) return M.charge[r] === -1 ? 'sulfido' : CD ? 'mercapto' : 'sulfanyl';
                if (M.el[rest[0].to] !== 'C' && M.el[rest[0].to] !== 'S') {   // -S-Cl, -S-OH, -S-OR, -S-NR2: (chlorosulfanyl), (hydroxysulfanyl), (dimethylamino)sulfanyl
                    const t = sub(rest[0].to, r, 1);
                    return (isSimple(t) ? t : wrap(t)) + 'sulfanyl';
                }
                if (M.el[rest[0].to] === 'S') {                            // R-S-S-: (phenyldisulfanyl)
                    const S2 = rest[0].to, R2 = M.nb[S2].find(x => x.to !== r), s2 = sub(R2.to, S2, 1);
                    return (isSimple(s2) ? s2 : wrap(s2)) + 'disulfanyl';
                }
                const s = sub(rest[0].to, r, 1);
                return (isSimple(s) ? s : wrap(s)) + 'thio';
            }
            if (e === 'N') {
                if (M.charge[r] === 1 && M.nb[r].some(x => M.el[x.to] === 'O')) return 'nitro';
                if (M.charge[r] === 1 && !M.inRing[r]) {                   // -N+(CH3)3: trimethylazaniumyl (ChemDraw: trimethylammonio)
                    const ls = M.nb[r].filter(x => x.to !== p).map(x => sub(x.to, r, 1));
                    return ligandText(ls) + (CD ? 'ammonio' : 'azaniumyl');
                }
                if (M.inRing[r]) return ringSub(M.systems[M.sysOf[r]], r, p);
                const rest = M.nb[r].filter(x => x.to !== p).map(x => x.to);
                if (!rest.length) return 'amino';
                const acyl = rest.filter(a => acylName(a, r));
                if (acyl.length === 1 && rest.length === 1) {
                    const an = acylName(acyl[0], r);
                    if (an === 'acetyl') return 'acetamido';
                    if (an === 'formyl') return 'formamido';
                    if (an === 'benzoyl') return 'benzamido';
                    if (CD) {
                        // ChemDraw: pivalamido, 2-phenylacetamido, 4-methoxybenzamido, cyclohexanecarboxamido, 3-phenylureido
                        const q = acyl[0], qn = M.nb[q].filter(x => x.to !== r && x.o === 1).map(x => x.to)[0];
                        if (qn !== undefined && M.el[qn] === 'N' && !M.inRing[qn] && !M.nb[r].some(x => x.to !== p && x.to !== q)) {
                            const ns = M.nb[qn].filter(x => x.to !== q).map(x => sub(x.to, qn, 1));
                            if (!ns.length) return 'ureido';
                            const t = ns.length === 2 && ns[0] === ns[1] ? '3,3-' + mult(2) + (isSimpleMult(ns[0]) ? ns[0] : wrap(ns[0])) : prefixText(ns.map(x => ({ loc: '3', name: x })), false);
                            return t + 'ureido';
                        }
                        if (qn !== undefined && M.el[qn] === 'C' || qn === undefined) {
                            if (/oyl$/.test(an) && !/carbonyl$/.test(an)) return an.replace(/oyl$/, 'amido');
                            if (/(acetyl|benzoyl)$/.test(an)) return an.replace(/yl$/, 'amido').replace(/benzoamido$/, 'benzamido').replace(/acetamido$/, 'acetamido');
                            if (/carbonyl$/.test(an) && !/oxycarbonyl$/.test(an)) return an.replace(/carbonyl$/, 'carboxamido');
                            if (/^(propionyl|butyryl|isobutyryl|pivaloyl|acryloyl|methacryloyl)$/.test(an)) return { propionyl: 'propionamido', butyryl: 'butyramido', isobutyryl: 'isobutyramido', pivaloyl: 'pivalamido', acryloyl: 'acrylamido', methacryloyl: 'methacrylamido' }[an];
                        }
                    }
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
                if (dS && rest.length === 1 && (M.el[q] === 'O' || M.el[q] === 'S') && !M.inRing[q] && !M.charge[q] && M.nb[q].length === 2) {   // (ethoxy)carbonothioyl, (methylsulfanyl)carbonothioyl
                    const R = M.nb[q].find(x => x.to !== r).to;
                    if (M.el[R] !== 'C' || M.nb[R].some(x => x.o === 2 && /^(O|S)$/.test(M.el[x.to]))) return null;
                    const t = sub(q, r, 1);
                    return (isSimple(t) ? t : wrap(t)) + 'carbonothioyl';
                }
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
                const ox = oxyName(rn);
                return (CD && !isSimpleMult(ox) && !/^[\(\[]/.test(ox) ? wrap(ox) : ox) + 'carbonyl';   // ((benzyloxy)carbonyl), (tert-butoxycarbonyl)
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
            if (nm === 'sulfino') return nm;
            if (nm === 'tosyl') return 'p-tolylsulfinyl';
            if (!/sulfonyl$/.test(nm)) fail('This sulfinyl group is not covered.');
            return nm.replace(/sulfonyl$/, 'sulfinyl');
        }
        /** trifluoromethanesulfonic, 4-methylbenzenesulfonic (for anhydride names, whatever the style) */
        function sulfonicWord(S, O) {
            const sn = sulfonylName(S, O);
            if (!CD) return sn.replace(/sulfonyl$/, 'sulfonic');
            if (sn === 'tosyl') return '4-methylbenzenesulfonic';
            const m = /^\(?(.+?)\)?sulfonyl$/.exec(sn), r = m ? m[1] : sn;
            return r.replace(/phenyl$/, 'benzene').replace(/yl$/, 'ane') + 'sulfonic';
        }
        function sulfonylName0(S, p) {
            const rest = M.nb[S].filter(x => x.o === 1 && x.to !== p).map(x => x.to);
            if (rest.length !== 1) fail('This sulfonyl group is not covered.');
            const q = rest[0], qe = M.el[q];
            if (HALO[qe]) return HALO[qe] + 'sulfonyl';                          // chlorosulfonyl
            if (qe === 'O' && !M.nb[q].some(x => x.to !== S)) return M.charge[q] === -1 ? 'sulfonato' : M.sulfinyl.has(S) ? 'sulfino' : 'sulfo';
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
            if (CD) {                                                           // tosyl, (methylsulfonyl), ((4-nitrophenyl)sulfonyl)
                const rn = sub(q, S, 1);
                if (rn === 'p-tolyl') return 'tosyl';
                return (isSimple(rn) || /^(p|m|o)-tolyl$/.test(rn) ? rn : wrap(rn)) + 'sulfonyl';
            }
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
                const sm = isSimpleMult(nm);
                const t = k > 1 ? (sm ? mult(k) + (/^(tert|sec)-/.test(nm) ? '-' : '') + nm : MULTC[k] + wrap(nm)) : nm;
                // ChemDraw: tert-butyldimethylsilyl, (benzyloxy)(tert-butyl)dimethylsilane, trimethyl(phenyl)silane
                if (CD) return (i === 0 && sm) || (k > 1 && sm) ? t : wrap(t);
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
            // hypervalent centres by the λ convention
            if (M.lam.length && !PRINC) {
                if (M.lam.length > 1) fail('Compounds with two hypervalent S, Se, I or P centres are not covered.');
                const E = M.lam[0], n2 = M.nb[E].reduce((t, x) => t + x.o, 0);
                const ligs = M.nb[E].map(x => (x.o === 1 ? (acylName(x.to, E) || sub(x.to, E, 1)) : sub(x.to, E, 2)));
                return ligandText(ligs) + `-λ${n2}-` + { S: 'sulfane', Se: 'selane', I: 'iodane', P: 'phosphane' }[M.el[E]];
            }
            // thiocarbonic and thiocarbamic esters: O-ethyl S-methyl carbonodithioate, methyl N,N-dimethylcarbamodithioate
            if (M.cx.length && !(PRINC && sen(PRINC) < 2.1)) {
                if (M.cx.length > 1) fail('Compounds with two thiocarbonic acid groups are not covered.');
                const x = M.cx[0], Ys = x.Y, HWs = { F: 'fluoride', Cl: 'chloride', Br: 'bromide', I: 'iodide' };
                const Ns = Ys.filter(a => M.el[a] === 'N'), Ch = Ys.filter(a => M.el[a] === 'O' || M.el[a] === 'S'), Hs = Ys.filter(a => HALO[M.el[a]]);
                const sc = (M.el[x.D] === 'S' ? 1 : 0) + Ch.filter(a => M.el[a] === 'S').length;
                const rOf = a => { const R = M.nb[a].find(y => y.to !== x.C); return R ? stripWrap(sub(R.to, a, 1)) : null; };
                const nTxt = N => { const ns = M.nb[N].filter(y => y.to !== x.C).map(y => sub(y.to, N, 1)); if (!ns.length) return ''; return CD ? (ns.length === 1 ? (isSimple(ns[0]) ? ns[0] : wrap(ns[0])) : ligandText(ns)) : prefixText(ns.map(nm => ({ loc: 'N', name: nm })), false); };
                if (Ns.length === 1 && Ch.length === 1) {
                    const r = rOf(Ch[0]); if (!r) fail('Thiocarbamic acids are not covered.');
                    return `${sc === 1 ? M.el[Ch[0]] + '-' : ''}${r} ${nTxt(Ns[0])}${['carbamate', 'carbamothioate', 'carbamodithioate'][sc]}`;
                }
                if (Ch.length === 2) {
                    const rs = Ch.map(a => ({ r: rOf(a), e: M.el[a] }));
                    if (rs.some(z => !z.r)) fail('Thiocarbonic acid hydrogen esters are not covered.');
                    const showLoc = sc > 0 && sc < 3, word = ['carbonate', 'carbonothioate', 'carbonodithioate', 'carbonotrithioate'][sc];
                    if (rs[0].r === rs[1].r) return `${showLoc ? rs.map(z => z.e).sort().join(',') + '-' : ''}${isSimpleMult(rs[0].r) ? mult(2) + rs[0].r : MULTC[2] + wrap(rs[0].r)} ${word}`;
                    return rs.sort((p2, q2) => (sortKey(p2.r) < sortKey(q2.r) ? -1 : 1)).map(z => (showLoc ? z.e + '-' : '') + z.r).join(' ') + ' ' + word;
                }
                if (Hs.length === 2 && M.el[x.D] === 'S' && M.el[Hs[0]] === M.el[Hs[1]]) return 'carbonothioyl di' + HWs[M.el[Hs[0]]];
                if (Ns.length === 1 && Hs.length === 1 && M.el[x.D] === 'S') { const t2 = nTxt(Ns[0]); return (CD || !t2 ? t2 : ligandText(M.nb[Ns[0]].filter(y => y.to !== x.C).map(y => sub(y.to, Ns[0], 1)))) + 'carbamothioyl ' + HWs[M.el[Hs[0]]]; }
                fail('This thiocarbonic acid derivative is not covered.');
            }
            // carbodiimides: N,N'-dicyclohexylmethanediimine
            if (M.cdi.length && !PRINC) {
                if (M.cdi.length > 1) fail('Compounds with two carbodiimide groups are not covered.');
                const x = M.cdi[0], s1 = M.nb[x.N1].filter(y => y.to !== x.C).map(y => sub(y.to, x.N1, 1)), s2 = M.nb[x.N2].filter(y => y.to !== x.C).map(y => sub(y.to, x.N2, 1));
                const opts = [[s1, s2], [s2, s1]].map(([a, b]) => joinPrefix(prefixText(a.map(nm => ({ loc: 'N', name: nm })).concat(b.map(nm => ({ loc: "N'", name: nm }))), false), 'methanediimine'));
                return opts.sort(cmpNames)[0];
            }
            // cyanamides: N,N-dimethylcyanamide
            if (M.cyanC.size && !PRINC) {
                if (M.cyanC.size > 1) fail('Compounds with two cyanamide groups are not covered.');
                const [C, N] = [...M.cyanC.entries()][0], ns = M.nb[N].filter(y => y.to !== C).map(y => sub(y.to, N, 1));
                if (!ns.length) return 'cyanamide';
                return CD ? (ns.length === 1 ? (isSimple(ns[0]) ? ns[0] : wrap(ns[0])) : ligandText(ns)) + 'cyanamide' : joinPrefix(prefixText(ns.map(nm => ({ loc: 'N', name: nm })), false), 'cyanamide');
            }
            // nitronates: methylideneazinate, propan-2-ylideneazinic acid
            if (M.nitronate.length) {
                if (M.nitronate.length > 1 || PRINC) fail('This nitronate is not covered.');
                const N = M.nitronate[0], C = M.nb[N].find(y => y.o === 2).to, Os = M.nb[N].filter(y => M.el[y.to] === 'O').map(y => y.to);
                const yl = sub(C, N, 2), acid = Os.some(o => !M.charge[o]);
                return (isSimple(yl) || !/[\(\[]/.test(yl) ? yl : wrap(yl)) + (acid ? 'azinic acid' : 'azinate');
            }
            // diacyl peroxides: dibenzoyl peroxide, acetyl benzoyl peroxide
            if (M.perox.length && sen(PRINC) > 2) {
                if (M.perox.length > 1) fail('Compounds with two peroxide groups are not covered.');
                const x = M.perox[0], a1 = stripWrap(acylName(x.A, x.O1)), a2 = stripWrap(acylName(x.B, x.O2));
                return (a1 === a2 ? (isSimpleMult(a1) ? mult(2) + a1 : MULTC[2] + wrap(a1)) : [a1, a2].sort((p2, q2) => (sortKey(p2) < sortKey(q2) ? -1 : 1)).join(' ')) + ' peroxide';
            }
            // onium cations: trimethylsulfanium, triethyloxidanium, diphenyliodanium, trimethyl(oxo)-λ4-sulfanium
            if (M.onium.length) {
                if (M.onium.length > 1) fail('Compounds with two onium centres are not covered.');
                const X = M.onium[0], E = M.el[X];
                if (M.nb[X].some(x => x.o === 1 && M.el[x.to] !== 'C')) fail('This onium ion is not covered.');
                const ligs = M.nb[X].filter(x => x.o === 1).map(x => sub(x.to, X, 1)), oxo = M.nb[X].some(x => x.o === 2 && M.el[x.to] === 'O');
                if (E === 'S' && oxo) return CD ? ligandText(ligs) + 'sulfoxonium' : ligandText(ligs.concat(['oxo'])) + '-λ4-sulfanium';
                if (M.nb[X].some(x => x.o !== 1)) fail('This onium ion is not covered.');
                return ligandText(ligs) + { S: CD ? 'sulfonium' : 'sulfanium', Se: CD ? 'selenonium' : 'selanium', O: CD ? 'oxonium' : 'oxidanium', I: CD ? 'iodonium' : 'iodanium' }[E];
            }
            // hydrazinium and hydroxylammonium ions: 1,1-dimethylhydrazin-1-ium, hydroxyazanium, methoxy(methyl)azanium
            if (M.azanium.length) {
                if (M.azanium.length > 1) fail('Compounds with two of these ammonium ions are not covered.');
                const N = M.azanium[0], Y = M.nb[N].find(x => M.el[x.to] === 'N' || M.el[x.to] === 'O').to;
                if (M.el[Y] === 'N') return numberedParent([[[1, N, [Y]], [2, Y, [N]]]], 'hydrazin-1-ium', false);
                const R = M.nb[Y].find(x => x.to !== N);
                const ligs = M.nb[N].filter(x => x.to !== Y).map(x => sub(x.to, N, 1)).concat([R ? oxyName(sub(R.to, Y, 1)) : 'hydroxy']);
                return ligandText(ligs) + 'azanium';
            }
            // anhydrides: acetic anhydride, acetic benzoic anhydride, di-tert-butyl dicarbonate, trifluoromethanesulfonic anhydride
            if (M.anh.length) {
                if (sen(PRINC) < 1.8) fail('Anhydrides that are not the principal group are not covered.');
                if (M.anh.length > 1) fail('Compounds with two anhydride groups are not covered.');
                const a = M.anh[0];
                if (a.sulf) {
                    const nm = [sulfonicWord(a.A, a.O), sulfonicWord(a.B, a.O)];
                    return (nm[0] === nm[1] ? nm[0] : nm.sort().join(' ')) + ' anhydride';
                }
                if (a.mixed) {                                               // benzoic trifluoromethanesulfonic anhydride
                    const acid1 = (x => (/^acetyl$/.test(x) ? 'acetic' : /(oxy|amino|amido|thio|sulfanyl|azanyl)carbonyl\)?$|carbamoyl$|^carbonyl/.test(x) ? null : /benzoyl$/.test(x) ? x.replace(/benzoyl$/, 'benzoic') : /oyl$/.test(x) ? x.replace(/oyl$/, 'oic') : /carbonyl$/.test(x) ? x.replace(/carbonyl$/, 'carboxylic') : null))(stripWrap(acylName(a.A, a.O)));
                    if (!acid1) fail('This anhydride is not covered.');
                    const sn = sulfonicWord(a.B, a.O);
                    return [acid1, sn].sort((x, y) => (sortKey(x) < sortKey(y) ? -1 : 1)).join(' ') + ' anhydride';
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
                return (nm[0] === nm[1] ? nm[0] : nm.sort((x, y) => (sortKey(x) < sortKey(y) ? -1 : 1)).join(' ')) + (a.thio ? ' thioanhydride' : ' anhydride');
            }
            // chloroformates (benzyl carbonochloridate), carbamoyl halides (dimethylcarbamic chloride), phosgene (carbonyl dichloride)
            if (M.cfx.length && sen(PRINC) > 2.5) {
                if (M.cfx.length > 1) fail('Compounds with two of these acid halide groups are not covered.');
                const x = M.cfx[0], HW = { F: ['fluor', 'fluoride'], Cl: ['chlor', 'chloride'], Br: ['brom', 'bromide'], I: ['iod', 'iodide'], N: ['azid', 'azide'] }, h1 = HW[M.el[x.hal]];
                if (x.kind === 'formate') return `${stripWrap(sub(x.R, x.O, 1))} ${x.azide ? 'carbonazidate' : `carbono${h1[0]}idate`}`;
                if (x.kind === 'carbamic') { const lt = ligandText(M.nb[x.N].filter(y => y.to !== x.C).map(y => sub(y.to, x.N, 1))); return x.azide ? `${lt}carbamoyl azide` : `${lt}carbamic ${h1[1]}`; }
                const h2 = HW[M.el[x.hal2]];
                return h1 === h2 ? `carbonyl di${h1[1]}` : `carbonyl ${[h1[1], h2[1]].sort().join(' ')}`;
            }
            // carbamic acids: benzylcarbamic acid, dimethylcarbamic acid
            if (M.carbamic.length && sen(PRINC) > 1) {
                if (M.carbamic.length > 1) fail('Compounds with two carbamic acid groups are not covered.');
                const x = M.carbamic[0];
                return ligandText(M.nb[x.N].filter(y => y.to !== x.C).map(y => sub(y.to, x.N, 1))) + 'carbamic acid';
            }
            // semicarbazides and semicarbazones: 2-(propan-2-ylidene)hydrazine-1-carboxamide
            if (M.semi.length && sen(PRINC) > 3) {
                if (M.semi.length > 1) fail('Compounds with two semicarbazide groups are not covered.');
                const x = M.semi[0], pre = [];
                M.nb[x.Nt].forEach(y => { if (y.to !== x.Nh) pre.push({ loc: '2', name: sub(y.to, x.Nt, y.o) }); });
                M.nb[x.Nh].forEach(y => { if (y.to !== x.C && y.to !== x.Nt) pre.push({ loc: '1', name: sub(y.to, x.Nh, y.o) }); });
                M.nb[x.Na].forEach(y => { if (y.to !== x.C) pre.push({ loc: 'N', name: sub(y.to, x.Na, y.o) }); });
                return joinPrefix(prefixText(pre, false), x.thio ? 'hydrazine-1-carbothioamide' : 'hydrazine-1-carboxamide');
            }
            // carbonates: dimethyl carbonate, tert-butyl phenyl carbonate
            if (M.carb.length && sen(PRINC) > 2.1) {
                if (M.carb.length > 1) fail('Compounds with two carbonate groups are not covered.');
                const cb = M.carb[0];
                if (cb.Rs[1] === null) return stripWrap(sub(cb.Rs[0], cb.Os[0], 1)) + ' hydrogen carbonate';
                const alk = cb.Rs.map((R, k) => stripWrap(sub(R, cb.Os[k], 1)));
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
                return numberedParent([[[1, a, [g.C]], [2, g.Ni, [g.C]], [3, b, [g.C]]], [[1, b, [g.C]], [2, g.Ni, [g.C]], [3, a, [g.C]]]], g.ium ? 'guanidinium' : 'guanidine', false);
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
            const pOm = a => M.el[a] === 'O' && M.charge[a] === -1 && M.nb[a].length === 1;
            if (pX.length === 2 && (!PRINC || SEN[PRINC] >= SEN.amide)) {       // methyl trihydrogen diphosphate, tetraethyl diphosphate
                const [P1, P2] = pX, br = M.nb[P1].find(x => x.o === 1 && M.el[x.to] === 'O' && M.nb[x.to].some(y => y.to === P2));
                if (br) {
                    const L = [P1, P2].map(P => M.nb[P].filter(x => x.o === 1 && x.to !== br.to).map(x => x.to)).flat();
                    if (L.length !== 4 || L.some(a => M.el[a] !== 'O' || M.charge[a])) fail('This diphosphate is not covered.');
                    const est = L.filter(a => M.nb[a].length === 2), acd = L.filter(isOH);
                    if (est.length + acd.length !== 4 || est.some(a => M.el[M.nb[a].find(x => !pX.includes(x.to)).to] !== 'C')) fail('This diphosphate is not covered.');
                    if (!est.length) return 'diphosphoric acid';
                    const alk = est.map(o => stripWrap(sub(M.nb[o].find(x => !pX.includes(x.to)).to, o, 1)));
                    const same = alk.every(x => x === alk[0]);
                    const alkT = same ? (alk.length > 1 ? (isSimple(alk[0]) ? mult(alk.length) + alk[0] : MULTC[alk.length] + wrap(alk[0])) : alk[0]) : alk.slice().sort((x, y) => (sortKey(x) < sortKey(y) ? -1 : 1)).join(' ');
                    return `${alkT} ${{ 0: '', 1: 'hydrogen ', 2: 'dihydrogen ', 3: 'trihydrogen ' }[acd.length]}diphosphate`;
                }
            }
            if (pX.length === 1 && (!PRINC || SEN[PRINC] >= SEN.amide || (PRINC === 'aminium' && M.nb[pX[0]].some(x => pOm(x.to))))) {
                const P = pX[0], L = M.nb[P].filter(x => x.o === 1).map(x => x.to);
                const est = L.filter(a => M.el[a] === 'O' && M.nb[a].length === 2 && M.el[M.nb[a].find(x => x.to !== P).to] === 'C');
                const acd = L.filter(isOH), cs = L.filter(a => M.el[a] === 'C'), om = L.filter(pOm);
                if (est.length + acd.length + cs.length + om.length === 3 && (!om.length || est.length)) {
                    if (est.length && (acd.length || om.length)) {           // methyl dihydrogen phosphate, dimethyl hydrogen phosphate, 2-(trimethylazaniumyl)ethyl hydrogen phosphate
                        const word = cs.length === 0 ? 'phosphate' : cs.length === 1 ? 'phosphonate' : 'phosphinate';
                        const org = cs.length ? ligandText(cs.map(c => sub(c, P, 1))) : '';
                        const orgT = cs.length === 1 && !isSimple(org) && !/^\(/.test(org) ? wrap(org) : org;
                        const alk = est.map(o => stripWrap(sub(M.nb[o].find(x => x.to !== P).to, o, 1)));
                        const same = alk.every(x => x === alk[0]);
                        const alkT = same ? (alk.length > 1 ? (isSimple(alk[0]) ? mult(alk.length) + alk[0] : MULTC[alk.length] + wrap(alk[0])) : alk[0]) : alk.slice().sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1)).join(' ');
                        const hyd = acd.length === 2 ? 'dihydrogen ' : acd.length === 1 ? 'hydrogen ' : '';
                        return `${alkT} ${hyd}${orgT}${word}`;
                    }
                    if (om.length) fail('Phosphate anions are not covered here.');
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
            // sulfates, sulfamates, sulfamides, sulfamoyl chlorides: dimethyl sulfate, phenyl dimethylsulfamate, dimethylsulfamoyl chloride
            if (M.sulfX.size) {
                if (M.sulfX.size > 1 || (PRINC && sen(PRINC) < 2.2)) fail('Sulfamides, sulfates, sulfuric and sulfamic acid derivatives are not covered here.');
                const [S, het] = [...M.sulfX.entries()][0];
                const Os = het.filter(a => M.el[a] === 'O'), Ns = het.filter(a => M.el[a] === 'N'), Hs = het.filter(a => HALO[M.el[a]]);
                const oR = a => { const R = M.nb[a].find(x => x.to !== S); if (!R) return null; return stripWrap(sub(R.to, a, 1)); };
                const nSub = a => M.nb[a].filter(x => x.to !== S).map(x => sub(x.to, a, 1));
                const nText = (a, lc) => { const ns = nSub(a); if (!ns.length) return ''; if (CD && lc === 'N') return ns.length === 1 ? (isSimple(ns[0]) ? ns[0] : wrap(ns[0])) : ligandText(ns); return prefixText(ns.map(x => ({ loc: lc, name: x })), false); };
                const HWs = { F: 'fluoride', Cl: 'chloride', Br: 'bromide', I: 'iodide' };
                if (Os.length === 2 && (!oR(Os[0]) || !oR(Os[1]))) {            // methyl hydrogen sulfate
                    const a = oR(Os[0]) || oR(Os[1]);
                    if (!a || M.sulfite) fail('Sulfuric acid and hydrogen sulfites are not covered.');
                    return a + ' hydrogen sulfate';
                }
                if (Os.length === 2 && M.sulfite) { const a = oR(Os[0]), b = oR(Os[1]); return (a === b ? (isSimpleMult(a) ? mult(2) + a : MULTC[2] + wrap(a)) : [a, b].sort((x, y) => (sortKey(x) < sortKey(y) ? -1 : 1)).join(' ')) + ' sulfite'; }
                if (Os.length === 2) { const a = oR(Os[0]), b = oR(Os[1]); return (a === b ? (isSimpleMult(a) ? mult(2) + (/^(tert|sec)-/.test(a) ? '-' : '') + a : MULTC[2] + wrap(a)) : [a, b].sort((x, y) => (sortKey(x) < sortKey(y) ? -1 : 1)).join(' ')) + ' sulfate'; }
                if (Os.length === 1 && Ns.length === 1) return oR(Os[0]) + ' ' + nText(Ns[0], 'N') + 'sulfamate';
                if (Ns.length === 1 && Hs.length === 1) { const t2 = nText(Ns[0], 'N'); return (t2 && CD ? t2 : t2 ? t2.replace(/^N,N-/, '').replace(/^N-/, '') : '') + 'sulfamoyl ' + HWs[M.el[Hs[0]]]; }
                if (Os.length === 1 && Hs.length === 1) return oR(Os[0]) + ' sulfuro' + HWs[M.el[Hs[0]]].replace(/ide$/, 'idate');
                if (Hs.length === 2 && M.el[Hs[0]] === M.el[Hs[1]]) return 'sulfuryl di' + HWs[M.el[Hs[0]]];
                if (Ns.length === 2) {
                    const opts = [[Ns[0], Ns[1]], [Ns[1], Ns[0]]].map(([a, b]) => joinPrefix(prefixText(nSub(a).map(x => ({ loc: 'N', name: x })).concat(nSub(b).map(x => ({ loc: "N'", name: x }))), false), 'sulfamide'));
                    return opts.sort(cmpNames)[0].replace(/^-/, '');
                }
                fail('This sulfuric acid derivative is not covered.');
            }
            // hydroxylamines: O-benzylhydroxylamine, N,N-diethylhydroxylamine, O-benzoyl-N,N-dibenzylhydroxylamine
            const NO = [];
            for (let i = 0; i < M.n; i++) if (M.el[i] === 'N' && !M.charge[i] && !M.inRing[i] && !M.role[i] && !M.fg.some(f => f.type !== 'amine' && (f.N === i || f.C === i))) for (const x of M.nb[i]) if (M.el[x.to] === 'O' && x.o === 1 && !M.inRing[x.to] && !M.charge[x.to] && M.nb[x.to].every(y => y.to === i || M.el[y.to] === 'C')) NO.push([i, x.to]);
            if (NO.length === 1 && (!PRINC || (PRINC === 'amine' && M.fg.filter(f => f.type === 'amine').every(f => f.N === NO[0][0])))) {
                const [N, O] = NO[0];
                if (M.nb[N].some(x => x.o !== 1)) fail('This hydroxylamine is not covered.');
                const list = M.nb[N].filter(x => x.to !== O).map(x => ({ loc: 'N', name: acylName(x.to, N) || sub(x.to, N, 1) }));
                const R = M.nb[O].find(x => x.to !== N);
                if (R) list.push({ loc: 'O', name: acylName(R.to, O) || sub(R.to, O, 1) });
                return joinPrefix(prefixText(list, false), 'hydroxylamine');
            }
            if (PRINC) return null;
            // hydrazines and hydrazones (phenylhydrazine, 1-benzylidene-2-phenylhydrazine) and diazenes (diphenyldiazene)
            const NN = [];
            for (let i = 0; i < M.n; i++) for (const x of M.nb[i]) if (x.to > i && M.el[i] === 'N' && M.el[x.to] === 'N' && !M.charge[i] && !M.charge[x.to] && !M.inRing[i] && !M.inRing[x.to] && !M.azide.has(i) && !M.azide.has(x.to) && !M.nitroso.has(i) && !M.nitroso.has(x.to)) NN.push([i, x.to, x.o]);
            if (NN.length === 1) {
                const [a, b, bo] = NN[0];
                if (bo === 2 && M.noxide && M.noxide.some(N => N === a || N === b)) {   // azoxy: 1,2-diphenyldiazene 1-oxide
                    const ox = M.noxide.find(N => N === a || N === b), o2 = ox === a ? b : a, dz = M.ez.get(a + '-' + b);
                    const R1 = M.nb[ox].find(x => x.to !== o2), R2 = M.nb[o2].find(x => x.to !== ox);
                    if (!R1 || !R2) fail('This azoxy compound is not covered.');
                    return (dz ? `(${dz})-` : '') + prefixText([{ loc: '1', name: sub(R1.to, ox, 1) }, { loc: '2', name: sub(R2.to, o2, 1) }], false) + 'diazene 1-oxide';
                }
                if (bo === 2) { const dz = M.ez.get(a + '-' + b); return (dz ? `(${dz})-` : '') + ligandText([a, b].map(N => { const R = M.nb[N].find(x => x.to !== a && x.to !== b); if (!R) fail('Diazene itself is not covered.'); return sub(R.to, N, 1); })) + 'diazene'; }
                return numberedParent([[[1, a, [b]], [2, b, [a]]], [[1, b, [a]], [2, a, [b]]]], 'hydrazine', true);
            }
            if (NN.length === 2) {                                          // triazenes: 3,3-dimethyl-1-phenyltriaz-1-ene
                const d = NN.find(x => x[2] === 2), sg = NN.find(x => x[2] === 1);
                if (d && sg) {
                    const mid = [d[0], d[1]].find(a => a === sg[0] || a === sg[1]), n1 = d[0] === mid ? d[1] : d[0], n3 = sg[0] === mid ? sg[1] : sg[0];
                    if (mid !== undefined && M.nb[mid].length === 2) return numberedParent([[[1, n1, [mid]], [3, n3, [mid]]]], 'triaz-1-ene', false);
                }
            }
            if (NN.length > 1) fail('Compounds with two hydrazine or diazene groups are not covered.');
            // disulfides and polysulfides: 1,2-diphenyldisulfane, 1,3-dimethyltrisulfane, ethyldisulfane, dimethyldiselane
            for (const E of ['S', 'Se']) {
                const chal = [...Array(M.n).keys()].filter(i => M.el[i] === E && !M.inRing[i] && !M.charge[i] && M.nb[i].some(x => M.el[x.to] === E));
                if (!chal.length) continue;
                const ends = chal.filter(i => M.nb[i].filter(x => M.el[x.to] === E).length === 1);
                if (ends.length !== 2 || chal.some(i => M.nb[i].filter(x => M.el[x.to] === E).length > 2)) fail('Compounds with two polysulfide groups are not covered.');
                const path = [ends[0]]; while (path.length < chal.length) { const nx = M.nb[path[path.length - 1]].find(x => M.el[x.to] === E && !path.includes(x.to)); if (!nx) break; path.push(nx.to); }
                if (path.length !== chal.length || path.length > 4) fail('This polysulfide is not covered.');
                if (path.slice(1, -1).some(a => M.nb[a].length !== 2)) fail('This polysulfide is not covered.');
                const k = path.length, word = { 2: 'di', 3: 'tri', 4: 'tetra' }[k] + (E === 'S' ? 'sulfane' : 'selane'), a = path[0], b = path[k - 1];
                return numberedParent([[[1, a, [path[1]]], [k, b, [path[k - 2]]]], [[1, b, [path[k - 2]]], [k, a, [path[1]]]]], word, true);
            }
            // no principal group: the senior parent atom N > P > Si > Ge > Sn > B > O > S > C (P-44.1.2)
            if (M.systems.some(sy => [...sy.atoms].some(a => M.el[a] === 'N'))) return null;
            for (const E of CENTER_ORDER) {
                const at = acyc(E);
                if (!at.length) continue;
                const names = at.map(a => {
                    const oxo = M.nb[a].some(x => x.o === 2);
                    const lt = ligandText(M.nb[a].filter(x => x.o === 1).map(x => sub(x.to, a, 1)));
                    if (E === 'P' && oxo && CD) return lt + 'phosphine ' + (M.nb[a].some(x => x.o === 2 && M.el[x.to] === 'S') ? 'sulfide' : 'oxide');   // triphenylphosphine oxide
                    return E === 'P' && oxo ? lt + '-λ5-phosphanone' : lt + CENTER[E][0];
                });
                return names.sort((x, y) => x.length - y.length || (x < y ? -1 : 1))[0];
            }
            return null;
        }
        /** R-yl -> R-oxy (methoxy, 2-methoxyethoxy, phenoxy, 4-chlorophenoxy, tert-butoxy, cyclohexyloxy, (pyridin-3-yl)oxy) */
        function oxyName(rn) {
            const dm = ISO_DESC.exec(rn);
            if (dm) { const r2 = oxyName(rn.slice(dm[0].length)); if (!/^[\[\(\{]/.test(r2)) return dm[0] + r2; }   // (²H₃)methoxy
            if (/^([a-z]*amino)$/.test(rn) && isSimple(rn)) return rn + 'oxy';                            // aminooxy
            const map = { methyl: 'methoxy', ethyl: 'ethoxy', propyl: 'propoxy', isopropyl: 'isopropoxy', butyl: 'butoxy', 'tert-butyl': 'tert-butoxy', phenyl: 'phenoxy', benzyl: 'benzyloxy' };
            if (map[rn]) return map[rn];
            const m = /^(.*?)(methyl|ethyl|propyl|butyl|phenyl)$/.exec(rn);
            if (m && !/\)$/.test(m[1]) && !/yl$/.test(m[1].replace(/-$/, '')) || m && /^[\d,]+-.*[a-z]$/.test(m[1]) || (CD && m && /^[\d,]+-\(.*\)$/.test(m[1]) && balanced(m[1]))) {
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
            // an acid, ester or amide carbon of a substituent chain is cited as carboxy, alkoxycarbonyl, carbamoyl ... (2-carboxyethyl)
            const acylF = acyl ? new Set() : M.acylFC || (M.acylFC = new Set(M.fg.filter(f => /^(acid|carboxylate)$/.test(f.type)).map(f => f.C)));
            while (st.length) { const u = st.pop(); M.nb[u].forEach(({ to }) => { if (to !== p && !T.has(to) && chainC(to) && !(M.role[to] === 'nitrileC') && !acylF.has(to)) { T.add(to); st.push(to); } }); }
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
            const isSub = ctx.free !== undefined && !ctx.mult;
            const suff = [];          // { fg, at (parent atom) }
            const skip = new Set();   // atoms already expressed by the suffix
            if (ctx.from !== undefined) skip.add(ctx.from);
            if (!isSub && PRINC) {
                for (const f of M.fg) {
                    if (!isPrincipal(f)) continue;
                    if (['acid', 'ester', 'amide', 'aldehyde', 'nitrile', 'acidhalide', 'carboxylate', 'thioamide', 'hydrazide', 'amidine', 'thioester', 'peracid', 'perester', 'imidate', 'imidoylhalide', 'thioacidS', 'thioacidO', 'dithioacid', 'thionoester', 'dithioester', 'thial', 'nitrilium', 'amidinium', 'selenoester', 'thioacylhalide'].includes(f.type)) {
                        if (o.kind === 'chain' && inP.has(f.C)) { suff.push({ fg: f, at: f.C }); f.atoms.forEach(a => skip.add(a)); if (f.N !== undefined) skip.add(f.N); if (f.Ni !== undefined) skip.add(f.Ni); }
                        else if (o.kind !== 'chain' && inP.has(f.X) && !inP.has(f.C)) { suff.push({ fg: f, at: f.X }); skip.add(f.C); }
                    } else if (/^(sulfonamide|sulfinamide|sulfacid|sulfester|sulfhalide|sulfanion|sulfonohydrazide|sulfinacid|sulfinester|diazonium|sulfthio)$/.test(f.type)) {
                        if (inP.has(f.X)) { suff.push({ fg: f, at: f.X }); skip.add(f.C); }
                    } else if (f.type === 'ketone' || f.type === 'thione' || f.type === 'selone' || f.type === 'ium' || f.type === 'ylium' || f.type === 'ide') {
                        if (inP.has(f.C)) { suff.push({ fg: f, at: f.C }); f.atoms.forEach(a => skip.add(a)); }
                    } else if (f.type === 'imine' || f.type === 'iminium') {
                        if (inP.has(f.C)) { suff.push({ fg: f, at: f.C }); skip.add(f.N); }
                    } else if (f.type === 'alcohol' || f.type === 'thiol' || f.type === 'olate' || f.type === 'thiolate') {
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
            if (ctx.mult) pre.push({ at: ctx.free, name: ctx.mult, mult: true });   // the multiplying group counts as a prefix for numbering
            // ring double bonds (rings) or chain multiple bonds
            let mb = o.mb || [];
            if (o.kind === 'chain') {
                mb = [];
                for (let i = 0; i + 1 < atoms.length; i++) { const bo = M.ord(atoms[i], atoms[i + 1]); if (bo > 1) mb.push({ a: atoms[i], b: atoms[i + 1], o: bo }); }
            }
            const L = atoms.length;
            const mbLoc = x => (o.kind === 'chain' ? Math.min(loc.get(x.a), loc.get(x.b)) : bondLocNum(o, x));
            const heteroLocs = o.kind === 'spiro' || o.kind === 'bicyclo' || o.kind === 'repl' || o.kind === 'vb' || o.kind === 'dispiro' ? atoms.map((a, i) => (M.el[a] !== 'C' ? i + 1 : 0)).filter(Boolean) : [];
            const heteroSeq = o.kind === 'spiro' || o.kind === 'bicyclo' || o.kind === 'repl' || o.kind === 'vb' || o.kind === 'dispiro' ? [].concat(...HETERO_ORDER.map(e => atoms.map((a, i) => (M.el[a] === e ? i + 1 : 0)).filter(Boolean))) : [];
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
        function stereoDesc(o, mb, from) {
            const items = [], inO = new Set(o.order);
            o.order.forEach(a => { const d = M.rs.get(a); if (d) items.push([o.loc.get(a), lab(o.loc.get(a)) + d]); });
            // a double bond from a numbered atom to an atom outside: (2E)-2-ethylidene..., (1E)-N-hydroxy...-1-imine.
            // A carbon parent cites it; a group on a nitrogen parent cites it itself: 1-[(2E)-butan-2-ylidene]-2-phenylhydrazine
            o.order.forEach(a => M.nb[a].forEach(x => {
                if (x.o !== 2 || inO.has(x.to) || M.el[a] !== 'C') return;
                if (x.to === from && M.el[from] === 'C') return;
                const d = M.ez.get(Math.min(a, x.to) + '-' + Math.max(a, x.to)); if (d) items.push([o.loc.get(a), lab(o.loc.get(a)) + d]);
            }));
            (mb || []).forEach(x => {
                if (x.o !== 2) return;
                const d = M.ez.get(Math.min(x.a, x.b) + '-' + Math.max(x.a, x.b)); if (!d) return;
                const l = o.kind === 'chain' ? Math.min(o.loc.get(x.a), o.loc.get(x.b)) : bondLocNum(o, x);
                items.push([l, (o.kind === 'chain' ? lab(l) : bondLoc(o, x)) + d]);
            });
            items.sort((p, q) => p[0] - q[0]);
            if (CD && items.length === 1) return '(' + items[0][1].replace(/^[\d()a-d']+(?=[RSEZrs]$)/, '') + ')-';   // ChemDraw: (S)-, (E)-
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
            if (M.soxide && o.kind !== 'chain') M.soxide.forEach((k, S) => { if (loc.has(S)) for (let u = 0; u < k; u++) preList.push({ loc: lab(loc.get(S)), name: 'oxido' }); });   // 1,1-dioxidotetrahydrothiophen-3-yl
            if (o.kind === 'chain') {
                const L = o.order.length;
                if (ctx.acyl) {
                    // alkanoyl: the carbonyl carbon is C1 and its =O is part of the name
                    const own = preList.filter(x => !(x.loc === '1' && x.name === 'oxo'));
                    const base = chainBase(o, c.mb);
                    let nm = elide(base, 'oyl') + 'oyl';
                    if (L === 2 && !own.length && !c.mb.length) nm = 'acetyl';
                    if (L === 2 && !c.mb.length && own.length) nm = 'acetyl';
                    const pre = prefixText(own, L === 1), idA = isoDesc(M, o.order, a => loc.get(a), L === 1);
                    if (idA) nm = elide(chainBase(o, c.mb), 'oyl') + 'oyl';
                    let acylT = joinPrefix(pre, idA + nm);
                    if (CD) acylT = { propanoyl: 'propionyl', butanoyl: 'butyryl', '2-methylpropanoyl': 'isobutyryl', '2,2-dimethylpropanoyl': 'pivaloyl', 'prop-2-enoyl': 'acryloyl', '2-methylprop-2-enoyl': 'methacryloyl' }[acylT] || acylT;
                    return { subName: stereoDesc(o, c.mb, ctx.from) + acylT };
                }
                let base = chainBase(o, c.mb);
                const yl = ctx.ylidene ? 'ylidene' : 'yl';
                let nm;
                if (free === 1 && !c.mb.length) nm = stem(L) + yl;
                else nm = elide(base, 'yl') + (L === 1 ? '' : `-${free}-`) + yl;
                if (L === 1) nm = 'meth' + yl;
                const omit = L === 1;
                const idC = isoDesc(M, o.order, a => loc.get(a), L === 1);
                let pre = prefixText(preList, omit), full = joinPrefix(pre, idC + nm);
                if (idC) return { subName: stereoDesc(o, c.mb, ctx.from) + full };          // (²H₃)methyl, 2-chloro(1,1-²H₂)ethyl
                const SPECIAL = { 'propan-2-yl': 'isopropyl', 'butan-2-yl': 'sec-butyl', '2-methylpropan-2-yl': 'tert-butyl', '2-methylpropyl': 'isobutyl', 'ethenyl': 'vinyl', 'eth-1-enyl': 'vinyl', 'prop-2-en-1-yl': 'allyl', 'phenylmethyl': 'benzyl', 'ethynyl': 'ethynyl', 'eth-1-ynyl': 'ethynyl' };
                const sd = stereoDesc(o, c.mb, ctx.from);
                if (L === 2 && c.mb.length === 1 && free === 1 && !ctx.ylidene) full = joinPrefix(pre, c.mb[0].o === 2 ? 'vinyl' : 'ethynyl');
                if (SPECIAL[full] && !sd) full = SPECIAL[full];
                if (CD && full === '2-phenylvinyl') full = 'styryl';
                if (CD && full === 'phenylmethylidene') full = 'benzylidene';
                if (CD && !sd) {
                    const CDS = { 'phenylmethylidene': 'benzylidene', '3-methylbutyl': 'isopentyl', '2,2-dimethylpropyl': 'neopentyl', '2-phenylethyl': 'phenethyl', 'diphenylmethyl': 'benzhydryl', 'triphenylmethyl': 'trityl' };
                    if (CDS[full]) full = CDS[full];
                    // substituted benzyl and phenethyl: 4-methoxybenzyl, 4-methylbenzyl, 3,4-dimethoxyphenethyl
                    const ARYL = { 'p-tolyl': '4-methyl', 'm-tolyl': '3-methyl', 'o-tolyl': '2-methyl', mesityl: '2,4,6-trimethyl' };
                    let bm = /^\((.+)phenyl\)methyl$/.exec(full), am = /^\((p-tolyl|m-tolyl|o-tolyl|mesityl)\)methyl$/.exec(full) || /^(p-tolyl|m-tolyl|o-tolyl|mesityl)methyl$/.exec(full);
                    if (am) full = ARYL[am[1]] + 'benzyl';
                    else if (bm && balanced(bm[1]) && /^[\d,]+-/.test(bm[1])) full = bm[1] + 'benzyl';
                    let pm = /^2-\((.+)phenyl\)ethyl$/.exec(full), pa = /^2-\((p-tolyl|m-tolyl|o-tolyl|mesityl)\)ethyl$/.exec(full);
                    if (pa) full = ARYL[pa[1]] + 'phenethyl';
                    else if (pm && balanced(pm[1]) && /^[\d,]+-/.test(pm[1])) full = pm[1] + 'phenethyl';
                }
                return { subName: sd + full };
            }
            // ring substituent
            const base = o.kind === 'assembly' ? '[' + ringName(M, o, [], []) + ']' : ringName(M, o, [], []);
            const benzene = o.kind === 'benzene';
            const carbo = o.kind === 'carbo' && !c.mb.length;
            const pre = prefixText(preList, false), sd = stereoDesc(o, c.mb, ctx.from), idR = isoDesc(M, o.order, a => loc.get(a), false);
            if (idR) return { subName: sd + joinPrefix(pre, idR + (benzene ? 'phenyl' : carbo ? base.replace(/ane$/, 'yl') : elide(base, 'yl') + `-${lab(free)}-yl`)), prefix: pre, base, attachLoc: carbo || benzene ? '' : lab(free), iso: true };
            if (benzene) {
                let sn = joinPrefix(pre, 'phenyl');
                if (CD) sn = { '4-methylphenyl': 'p-tolyl', '3-methylphenyl': 'm-tolyl', '2-methylphenyl': 'o-tolyl', '2,4,6-trimethylphenyl': 'mesityl' }[sn] || sn;
                // a phenyl on the phenyl: [1,1'-biphenyl]-4-yl, 4'-methoxy-[1,1'-biphenyl]-4-yl
                const bp = /^([234])-(phenyl|\((.+)phenyl\))phenyl$/.exec(sn);
                if (bp && (!bp[3] || (balanced(bp[3]) && /^[\d,]+-/.test(bp[3])))) sn = (bp[3] ? primeTop(bp[3]) + '-' : '') + "[1,1'-biphenyl]-" + bp[1] + '-yl';
                return { subName: sn, prefix: pre, benzene: true, base: 'benzene', attachLoc: '' };
            }
            if (carbo) return { subName: sd + joinPrefix(pre, base.replace(/ane$/, 'yl')), prefix: pre, base, attachLoc: '' };
            if (M.el[ctx.free] === 'N' && M.charge[ctx.free] === 1) return { subName: sd + joinPrefix(pre, elide(base, 'ium') + `-${lab(free)}-ium-${lab(free)}-yl`), prefix: pre, base, attachLoc: lab(free) };   // pyridin-1-ium-1-yl
            return { subName: sd + joinPrefix(pre, elide(base, 'yl') + `-${lab(free)}-yl`), prefix: pre, base, attachLoc: lab(free) };
        }

        // ---------------- the whole molecule
        function assemblies() {
            const out = [], S = M.systems;
            for (let i = 0; i < S.length; i++) for (let j = 0; j < S.length; j++) {
                if (i === j) continue;
                const links = [];
                S[i].atoms.forEach(a => M.nb[a].forEach(x => { if (S[j].atoms.has(x.to)) links.push([a, x.to, x.o]); }));
                if (links.length !== 1 || links[0][2] !== 1) continue;
                const [a, b] = links[0];
                const NA = numberings(M, S[i]), NB = numberings(M, S[j]);
                const okKind = o => /^(benzene|table|carbo|fused)$/.test(o.kind) && !(o.mb && o.mb.length) && !(o.kind === 'fused' && (o.entry.ind || o.order.some(x => !M.nb[x].some(y => y.o === 2 && S[i].atoms.has(y.to) || y.o === 2 && S[j].atoms.has(y.to)))));
                if (!NA.length || !NB.length || !okKind(NA[0]) || !okKind(NB[0])) continue;
                const name = o => (o.kind === 'benzene' ? 'benzene' : ringName(M, o, [], []));
                if (NA[0].kind !== NB[0].kind || name(NA[0]) !== name(NB[0]) || NA[0].order.length !== NB[0].order.length) continue;
                const minA = Math.min(...NA.map(o => o.loc.get(a))), minB = Math.min(...NB.map(o => o.loc.get(b)));
                NA.filter(o => o.loc.get(a) === minA).forEach(oa => NB.filter(o => o.loc.get(b) === minB).forEach(ob => {
                    const loc = new Map(); oa.order.forEach(x => loc.set(x, oa.loc.get(x))); ob.order.forEach(x => loc.set(x, 1000 + ob.loc.get(x)));
                    out.push({ order: oa.order.concat(ob.order), loc, kind: 'assembly', A: oa, B: ob, a, b, mb: [], entry: { rings: 2 * ((oa.entry && oa.entry.rings) || 1) } });
                }));
            }
            return out;
        }
        function candidates() {
            const out = [];
            M.systems.forEach(s => numberings(M, s).forEach(o => out.push(o)));
            assemblies().forEach(o => out.push(o));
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
        /** 4,4'-methylenedianiline, 4,4'-oxybis(benzoic acid): two identical parents with their principal groups on a symmetric link */
        function multiplicative(subst) {
            if (!PRINC || M.n > 120) return null;
            const nPr = M.fg.filter(f => f.type === PRINC).length;
            if (nPr < 2 || subst.suff.length >= nPr) return null;
            // linkers: one atom, or two (ethane-1,2-diyl, ethene-1,2-diyl, ethyne-1,2-diyl)
            const linkName = (L, ends) => {
                if (L.length === 1) {
                    const x = L[0], e = M.el[x], other = M.nb[x].filter(y => !ends.includes(y.to));
                    if (M.inRing[x]) return null;
                    if (e === 'O' && !other.length) return 'oxy';
                    if (e === 'S' && !other.length) return 'sulfanediyl';
                    if (e === 'S' && other.length === 2 && other.every(y => y.o === 2 && M.el[y.to] === 'O')) return 'sulfonyl';
                    if (e === 'S' && other.length === 1 && other[0].o === 2 && M.el[other[0].to] === 'O') return 'sulfinyl';
                    if (e === 'N' && !other.length && !M.charge[x]) return 'azanediyl';
                    if (e === 'N' && other.length === 1 && M.el[other[0].to] === 'C' && M.deg(other[0].to) === 1) return 'methylazanediyl';
                    if (e === 'C' && !other.length) return 'methylene';
                    if (e === 'C' && other.length === 1 && other[0].o === 2 && M.el[other[0].to] === 'O') return 'carbonyl';
                    if (e === 'C' && other.length === 1 && M.el[other[0].to] === 'C' && M.deg(other[0].to) === 1 && other[0].o === 1) return 'ethane-1,1-diyl';
                    if (e === 'C' && other.length === 2 && other.every(y => M.el[y.to] === 'C' && M.deg(y.to) === 1 && y.o === 1)) return 'propane-2,2-diyl';
                    return null;
                }
                const [x, y] = L;
                if (M.el[x] !== 'C' || M.el[y] !== 'C' || M.inRing[x] || M.inRing[y] || M.deg(x) !== 2 || M.deg(y) !== 2) return null;
                return { 1: 'ethane-1,2-diyl', 2: 'ethene-1,2-diyl', 3: 'ethyne-1,2-diyl' }[M.ord(x, y)];
            };
            const comp = (start, block) => { const seen = new Set([start]), st = [start]; while (st.length) { const u = st.pop(); M.nb[u].forEach(z => { if (!block.has(z.to) && !seen.has(z.to)) { seen.add(z.to); st.push(z.to); } }); } return seen; };
            const tries = [];
            for (let x = 0; x < M.n; x++) {
                const hv = M.nb[x].filter(y => M.el[y.to] !== 'H');
                const ends1 = hv.filter(y => y.o === 1).map(y => y.to);
                if (M.inRing[x]) continue;
                // one-atom links: the two neighbours that lead to big parts
                for (let i = 0; i < ends1.length; i++) for (let j = i + 1; j < ends1.length; j++) tries.push({ L: [x], ends: [ends1[i], ends1[j]] });
                M.nb[x].forEach(y => { if (y.to > x && M.el[y.to] === 'C' && M.el[x] === 'C') { const ex = M.nb[x].filter(z => z.to !== y.to).map(z => z.to), ey = M.nb[y.to].filter(z => z.to !== x).map(z => z.to); if (ex.length === 1 && ey.length === 1) tries.push({ L: [x, y.to], ends: [ex[0], ey[0]] }); } });
            }
            for (const t of tries) {
                const ln = linkName(t.L, t.ends);
                if (!ln || t.L.some(z => /^(amideN|amideN2|acylC|ureaC|ureaN)$/.test(M.role[z] || ''))) continue;
                const block = new Set(t.L), A = comp(t.ends[0], block), B = comp(t.ends[1], block);
                if (A.has(t.ends[1]) || A.size !== B.size || A.size + B.size + t.L.length + t.L.reduce((q, z) => q + M.nb[z].filter(y => !A.has(y.to) && !B.has(y.to) && !t.L.includes(y.to)).length, 0) !== M.n) continue;
                if (M.fg.filter(f => f.type === PRINC && (A.has(f.C) || A.has(f.N))).length !== nPr / 2) continue;
                const half = (root, from, part) => {
                    let best = null;
                    for (const o of candidates()) {
                        if (!o.order.includes(root) || o.order.some(z => !part.has(z))) continue;
                        let c; try { c = evalParent(o, { free: root, from, mult: ln }); } catch (e) { if (e instanceof NoName) continue; throw e; }
                        if (!best || cmpCand(c, best) < 0) best = c;
                    }
                    if (!best || best.suff.length !== nPr / 2) return null;
                    return { name: assemble(best), loc: best.o.loc.get(root) };
                };
                let ha, hb;
                try { ha = half(t.ends[0], t.L[0], A); hb = half(t.ends[1], t.L[t.L.length - 1], B); } catch (e) { if (e instanceof NoName) continue; throw e; }
                if (!ha || !hb || ha.name !== hb.name || ha.loc !== hb.loc || (/ /.test(ha.name) && !/ acid$/.test(ha.name))) continue;
                const l = lab(ha.loc), mulT = /^[a-z]+( acid)?$/.test(ha.name) ? 'di' + ha.name : 'bis' + wrap(ha.name);   // 4,4'-oxydibenzoic acid
                return `${l},${l}'-${/^[a-z]+$/.test(ln) ? ln : '(' + ln + ')'}${mulT}`;
            }
            return null;
        }
        // ---------------- alpha-amino acids by their retained names (L-alanine, N-(tert-butoxycarbonyl)-L-alanine, methyl L-alaninate)
        const AA_SIDE = { '': 'glycine', methyl: 'alanine', isopropyl: 'valine', isobutyl: 'leucine', 'sec-butyl': 'isoleucine', benzyl: 'phenylalanine',
            hydroxymethyl: 'serine', '1-hydroxyethyl': 'threonine', sulfanylmethyl: 'cysteine', '2-(methylthio)ethyl': 'methionine', '(4-hydroxyphenyl)methyl': 'tyrosine',
            '(1H-indol-3-yl)methyl': 'tryptophan', carboxymethyl: 'aspartic acid', '2-carboxyethyl': 'glutamic acid', carbamoylmethyl: 'asparagine', '2-carbamoylethyl': 'glutamine',
            '4-aminobutyl': 'lysine', '3-(carbamimidamido)propyl': 'arginine', '3-guanidinopropyl': 'arginine', '2-amino-2-oxoethyl': 'asparagine', '3-amino-3-oxopropyl': 'glutamine', mercaptomethyl: 'cysteine', '4-hydroxybenzyl': 'tyrosine', '(1H-imidazol-4-yl)methyl': 'histidine', '(1H-imidazol-5-yl)methyl': 'histidine' };
        const grab = (start, stop) => { const seen = new Set([start]), st = [start]; while (st.length) { const u = st.pop(); M.nb[u].forEach(y => { if (!stop.has(y.to) && !seen.has(y.to)) { seen.add(y.to); st.push(y.to); } }); } return seen; };
        /** The amino acid at alpha carbon ca (amino N, acyl carbon cO): { aa, side, proline, others } or null */
        function aaCore(ca, N, cO) {
            const others = M.nb[ca].filter(x => x.to !== cO && x.to !== N);
            if (others.some(x => x.o !== 1)) return null;
            let aa = null, side = new Set(), proline = false;
            if (M.inRing[ca] && M.inRing[N] && M.sysOf[ca] === M.sysOf[N]) {
                const sy = M.systems[M.sysOf[ca]];
                if (sy.type !== 'mono' || sy.cycle.length !== 5 || sy.cycle.some(a => a !== N && M.el[a] !== 'C') || sy.cycle.some(a => M.nb[a].some(y => !sy.atoms.has(y.to) && a !== ca && a !== N))) return null;
                aa = 'proline'; proline = true; sy.cycle.forEach(a => { if (a !== ca && a !== N) side.add(a); });
            } else if (M.inRing[ca]) return null;
            else if (!others.length) aa = 'glycine';
            else if (others.length === 1) {
                const sn = noStereo(sub(others[0].to, ca, 1)).replace(/^\[(.*)\]$/, '$1').replace(/^\((.*)\)$/, '$1');
                aa = AA_SIDE[sn] || (sn === 'butan-2-yl' ? 'isoleucine' : null);
                side = grab(others[0].to, new Set([ca]));
            }
            if (!aa) return null;
            if ([...side].some(a => M.rs.has(a) && !(aa === 'threonine' || aa === 'isoleucine'))) return null;
            return { aa, side, proline, others };
        }
        /** L-, D-, L-allo- ... ; null when the configuration cannot be expressed */
        function aaCfg(ca, core) {
            const d = M.rs.get(ca), aa = core.aa;
            if (!d || aa === 'glycine') return d && aa !== 'glycine' ? null : '';
            let cfg = (aa === 'cysteine' ? d === 'R' : d === 'S') ? 'L-' : 'D-';
            if (aa === 'threonine' || aa === 'isoleucine') {
                const d2 = M.rs.get(core.others[0].to);
                if (!d2) return null;
                const natural = aa === 'threonine' ? (d === 'S' ? 'R' : 'S') : d;
                if (d2 !== natural) cfg += 'allo-';
            }
            return cfg;
        }
        const AA_ACYL = { glycine: 'glycyl', alanine: 'alanyl', valine: 'valyl', leucine: 'leucyl', isoleucine: 'isoleucyl', phenylalanine: 'phenylalanyl', proline: 'prolyl', serine: 'seryl',
            threonine: 'threonyl', cysteine: 'cysteinyl', methionine: 'methionyl', tyrosine: 'tyrosyl', tryptophan: 'tryptophyl', asparagine: 'asparaginyl', glutamine: 'glutaminyl',
            lysine: 'lysyl', arginine: 'arginyl', histidine: 'histidyl' };
        /**
         * N-terminal part on amino N "N" (excluding atom "skip"): "(tert-butoxycarbonyl)-L-alanyl-" for a peptide, or the
         * usual N-substituent prefixes. Returns { text, atoms (Set), stereo ok } or null.
         */
        function aaNTerm(N, skipSet, proline) {
            const nSub = M.nb[N].filter(x => !skipSet.has(x.to));
            if (nSub.some(x => x.o !== 1 || M.el[x.to] !== 'C')) return null;
            const atoms = new Set();
            // a peptide bond: N-acyl carbon of another amino acid residue
            const res = nSub.map(x => {
                const c = x.to, dO = M.nb[c].find(y => y.o === 2 && M.el[y.to] === 'O' && M.deg(y.to) === 1);
                if (!dO || M.inRing[c]) return null;
                const rest = M.nb[c].filter(y => y.to !== dO.to && y.to !== N);
                if (rest.length !== 1 || M.el[rest[0].to] !== 'C') return null;
                const ca = rest[0].to, nA = M.nb[ca].filter(y => M.el[y.to] === 'N' && y.o === 1 && !M.charge[y.to]);
                if (nA.length !== 1) return null;
                const core = aaCore(ca, nA[0].to, c);
                if (!core || !AA_ACYL[core.aa] || (M.inRing[nA[0].to] && !core.proline)) return null;
                const cfg = aaCfg(ca, core);
                if (cfg === null) return null;
                const inner = aaNTerm(nA[0].to, new Set([ca, ...core.side]), core.proline);
                if (!inner) return null;
                return { c, text: (cfg ? inner.text : inner.text.replace(/-$/, '')) + cfg + AA_ACYL[core.aa], atoms: new Set([c, dO.to, ca, nA[0].to, ...core.side, ...inner.atoms]) };
            });
            if (res.some(Boolean)) {
                if (nSub.length !== 1) return null;                       // one residue on this N
                res[0].atoms.forEach(a => atoms.add(a));
                return { text: res[0].text + '-', atoms };
            }
            nSub.forEach(x => grab(x.to, new Set([N])).forEach(a => atoms.add(a)));
            if ([...atoms].some(a => M.rs.has(a))) return null;
            const ns = nSub.map(x => sub(x.to, N, 1)).sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
            const nl = proline ? '1' : 'N';
            let pre = !ns.length ? '' : ns.length === 2 && ns[0] === ns[1] ? `${nl},${nl}-di${isSimple(ns[0]) ? ns[0] : wrap(ns[0])}-` : ns.map(x => `${nl}-${isSimple(x) ? x : wrap(x)}-`).join('');
            if (CD && ns.length === 1) pre = (isSimple(ns[0]) ? ns[0] : wrap(ns[0])) + '-';   // (tert-butoxycarbonyl)-L-phenylalanine
            return { text: pre, atoms };
        }
        function aminoAcidName() {
            if (!/^(acid|ester|amide|carboxylate)$/.test(PRINC || '') || M.n > 120) return null;
            for (const f of M.fg) {
                if (f.type !== PRINC || f.X === undefined || M.el[f.X] !== 'C' || M.inRing[f.C] && !M.inRing[f.X]) continue;
                const ca = f.X, nAt = M.nb[ca].filter(x => M.el[x.to] === 'N' && x.o === 1 && !M.charge[x.to]);
                if (nAt.length !== 1) continue;
                const N = nAt[0].to;
                const core = aaCore(ca, N, f.C);
                if (!core) continue;
                const { aa, side, proline } = core;
                if (M.inRing[N] && !proline) continue;
                const nt = aaNTerm(N, new Set([ca, ...side]), proline);
                if (!nt) continue;
                const tail = new Set(f.atoms); if (f.type === 'ester') grab(f.R, new Set([f.O2])).forEach(a => tail.add(a));
                if (f.type === 'amide' && M.nb[f.N].length > 1) continue;
                if (f.type === 'amide') tail.add(f.N);
                if (1 + 1 + 1 + side.size + nt.atoms.size + tail.size !== M.n) continue;
                if ([...tail].some(a => M.rs.has(a))) continue;
                const cfg = aaCfg(ca, core);
                if (cfg === null) continue;
                const pre = nt.text;
                const preJ = !cfg ? pre.replace(/-$/, '') : pre;
                if (f.type === 'acid') return preJ + cfg + aa;
                if (/acid$/.test(aa)) continue;                            // esters of aspartic / glutamic acid: systematic name
                const stemA = aa.replace(/ine$/, 'in').replace(/an$/, 'an');
                if (f.type === 'carboxylate') return preJ + cfg + stemA + 'ate';
                if (f.type === 'amide') return preJ + cfg + stemA + 'amide';
                return `${stripWrap(sub(f.R, f.O2, 1))} ${preJ}${cfg}${stemA}ate`;
            }
            return null;
        }
        function wholeName() {
            const sp = specialParent();
            if (sp) return sp;
            const aaN = (() => { try { return aminoAcidName(); } catch (e) { if (e instanceof NoName) return null; throw e; } })();
            if (aaN) return aaN;
            // a lone carbamate: R O-C(=O)-N(...) named "R N-...carbamate"
            const est = M.fg.filter(f => f.type === 'ester');
            if (PRINC === 'ester' && est.some(f => f.carbamate)) {
                if (est.length > 1) {                    // tert-butyl (2-((tert-butoxycarbonyl)amino)ethyl)carbamate
                    if (!est.every(f => f.carbamate)) fail('A carbamate together with another ester is not covered.');
                    const names = est.map(f => { try { return carbamateName(f); } catch (e) { if (e instanceof NoName) return null; throw e; } }).filter(Boolean);
                    if (!names.length) fail('This dicarbamate is not covered.');
                    return names.sort((a, b) => a.length - b.length || cmpNames(a, b))[0];
                }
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
            const mu = (() => { try { return multiplicative(best); } catch (e) { if (e instanceof NoName) return null; throw e; } })();
            if (mu) return mu;
            if (ties.length > 1) {
                const names = ties.map(c2 => { try { return assemble(c2); } catch (e) { return null; } }).filter(Boolean);
                if (names.length) return names.sort(cmpNames)[0];
            }
            return assemble(best);
        }
        function carbamateName(f) {
            const N = f.X, rn = sub(f.R, f.O2, 1);
            if (CD) {                     // tert-butyl (2-hydroxyethyl)carbamate, tert-butyl methyl(phenyl)carbamate
                const ns = M.nb[N].filter(x => x.to !== f.C).map(x => sub(x.to, N, 1));
                const t = !ns.length ? ' ' : ns.length === 1 ? ' ' + (isSimple(ns[0]) ? ns[0] : wrap(ns[0])) : ' ' + ligandText(ns);
                return stripWrap(rn) + t + 'carbamate';
            }
            const ns = M.nb[N].filter(x => x.to !== f.C).map(x => ({ loc: 'N', name: sub(x.to, N, 1) }));
            const pre = prefixText(ns, false);
            const alk = stripWrap(rn);
            return `${alk} ${pre ? pre + '-' : ''}carbamate`.replace(/ -/, ' ').replace(/N-([^ ]*)-carbamate$/, 'N-$1carbamate');
        }
        /** "4-methoxy" -> "4'-methoxy", "3,4-dichloro" -> "3',4'-dichloro" (locants at the top level only) */
        function primeTop(t) {
            let d = 0, out = '', i = 0;
            while (i < t.length) {
                const ch = t[i];
                if (d === 0 && /\d/.test(ch) && (i === 0 || t[i - 1] === '-' || t[i - 1] === ',')) {
                    let j = i; while (j < t.length && /\d/.test(t[j])) j++;
                    if (t[j] === ',' || t[j] === '-') { out += t.slice(i, j) + "'"; i = j; continue; }
                }
                if ('([{'.includes(ch)) d++; else if (')]}'.includes(ch)) d--;
                out += ch; i++;
            }
            return out;
        }
        const stripWrap = s => (/^[\(\[\{].*[\)\]\}]$/.test(s) && balanced(s.slice(1, -1)) ? s.slice(1, -1) : s);
        function balanced(s) { let d = 0; for (const ch of s) { if ('([{'.includes(ch)) d++; else if (')]}'.includes(ch)) { d--; if (d < 0) return false; } } return d === 0; }

        function assemble(c) {
            const o = c.o, loc = o.loc, L = o.order.length;
            const chain = o.kind === 'chain';
            const pre = c.pre.filter(x => !x.mult).map(x => ({ loc: lab(loc.get(x.at)), name: x.name }));
            // N-substituents of a principal amine or amide
            let esterGroups = [];
            const NTYPES = /^(amine|amide|sulfonamide|sulfinamide|aminium|imine|thioamide|hydrazide|amidine|sulfonohydrazide|imidate|imidoylhalide|iminium|nitrilium|amidinium)$/;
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
                if (f.type === 'ester' || f.type === 'sulfester' || f.type === 'perester' || f.type === 'imidate') esterGroups.push({ loc: loc.get(s.at), name: stripWrap(sub(f.R, f.O2, 1)) });
                if (f.type === 'thioester') esterGroups.push({ loc: loc.get(s.at), name: 'S-' + stripWrap(sub(f.R, f.O2, 1)) });
                if (f.type === 'selenoester') esterGroups.push({ loc: loc.get(s.at), name: 'Se-' + stripWrap(sub(f.R, f.O2, 1)) });
                if (f.type === 'sulfthio') esterGroups.push({ loc: loc.get(s.at), name: 'S-' + stripWrap(sub(f.R, f.O2, 1)) });
                if (f.type === 'thionoester') esterGroups.push({ loc: loc.get(s.at), name: 'O-' + stripWrap(sub(f.R, f.O2, 1)) });
                if (f.type === 'dithioester' || f.type === 'sulfinester') esterGroups.push({ loc: loc.get(s.at), name: stripWrap(sub(f.R, f.O2, 1)) });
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
            if (o.kind === 'assembly' && t && k) base = '[' + base + ']';
            if (o.kind === 'carbo' && c.mb.length === 1 && c.mb[0].o === 2 && !nAttach) base = 'cyclo' + stem(L) + 'ene';
            // a ring ketone of a fused system may need "added hydrogen": naphthalen-1(2H)-one
            const fi = o.kind === 'fused' ? fusedInfo(M, o, PRINC === 'ketone' ? sl : [], PRINC === 'ketone' ? sl : []) : o.kind === 'spirounion' ? spiroInfo(M, o, PRINC === 'ketone' ? sl : [], PRINC === 'ketone' ? sl : []) : null;
            const locStr = (arr) => (omit ? '' : arr.map(x => lab(x) + (fi && fi.added.has(x) ? `(${lab(fi.added.get(x))}H)` : '')).join(','));
            let name;
            const ringAcyl = !chain;          // ring: carboxylic acid, carboxylate, carbonitrile ...
            const HWd = { F: 'fluoride', Cl: 'chloride', Br: 'bromide', I: 'iodide' }, hw = (t === 'acidhalide' || t === 'imidoylhalide' || t === 'thioacylhalide') && k ? (c.suff[0].fg.azide ? 'azide' : HWd[M.el[c.suff[0].fg.hal]]) : '';
            if (t === 'acidhalide' && k > 1 && (!chain || k > 2 || new Set(c.suff.map(x => M.el[x.fg.hal])).size > 1)) fail('This polyacid halide is not covered.');
            const acylSuffixes = { acid: ['oic acid', 'carboxylic acid'], ester: ['oate', 'carboxylate'], amide: ['amide', 'carboxamide'], nitrile: ['nitrile', 'carbonitrile'], aldehyde: ['al', 'carbaldehyde'], acidhalide: ['oyl ' + hw, 'carbonyl ' + hw],
                carboxylate: ['oate', 'carboxylate'], thioamide: ['thioamide', 'carbothioamide'], hydrazide: ['hydrazide', 'carbohydrazide'], amidine: ['imidamide', 'carboximidamide'], thioester: ['thioate', 'carbothioate'],
                peracid: ['peroxoic acid', 'carboperoxoic acid'], perester: ['peroxoate', 'carboperoxoate'], imidate: ['imidate', 'carboximidate'], imidoylhalide: ['imidoyl ' + hw, 'carbimidoyl ' + hw],
                thioacidS: ['thioic S-acid', 'carbothioic S-acid'], thioacidO: ['thioic O-acid', 'carbothioic O-acid'], dithioacid: ['dithioic acid', 'carbodithioic acid'],
                thionoester: ['thioate', 'carbothioate'], dithioester: ['dithioate', 'carbodithioate'], thial: ['thial', 'carbothialdehyde'],
                nitrilium: ['nitrilium', 'carbonitrilium'], amidinium: ['imidamidium', 'carboximidamidium'], selenoester: ['selenoate', 'carboselenoate'], thioacylhalide: ['thioyl ' + hw, 'carbothioyl ' + hw] };
            const simpleSuffix = { ketone: 'one', alcohol: 'ol', thiol: 'thiol', amine: 'amine', thione: 'thione', selone: 'selone', olate: 'olate', aminium: 'aminium', imine: 'imine', ium: 'ium', iminium: 'iminium', ylium: 'ylium', ide: 'ide', thiolate: 'thiolate' };
            let retained = false, cdDiacid = false;
            if (!t || !k) name = base;
            else if (/^(sulfonamide|sulfinamide|sulfacid|sulfester|sulfhalide|sulfanion|sulfonohydrazide|sulfinacid|sulfinester|diazonium|sulfthio)$/.test(t)) {
                // methanesulfonamide, propane-1-sulfonamide, benzenesulfonic acid, 4-methylbenzene-1-sulfonyl chloride
                const HW = { F: 'fluoride', Cl: 'chloride', Br: 'bromide', I: 'iodide' };
                if (k > 1 && t === 'sulfhalide') fail('Disulfonyl halides are not covered.');
                const m = k > 1 ? mult(k) : '';
                const word = { sulfonamide: 'sulfonamide', sulfinamide: 'sulfinamide', sulfacid: 'sulfonic acid', sulfester: 'sulfonate', sulfanion: 'sulfonate', sulfinacid: 'sulfinic acid', sulfinester: 'sulfinate', diazonium: 'diazonium', sulfthio: 'sulfonothioate', sulfonohydrazide: 'sulfonohydrazide', sulfhalide: 'sulfonyl ' + (c.suff[0].fg.azide ? 'azide' : HW[M.el[c.suff[0].fg.hal]] || '') }[t];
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
                    const R = { nitrilium: 'benzonitrilium', imidate: 'benzimidate', imidoylhalide: 'benzimidoyl ' + hw, acid: 'benzoic acid', ester: 'benzoate', amide: 'benzamide', nitrile: 'benzonitrile', aldehyde: 'benzaldehyde', acidhalide: 'benzoyl ' + hw, carboxylate: 'benzoate', hydrazide: 'benzohydrazide' }[t];
                    if (R) { name = R; retained = true; }
                }
                if (chain && L === 2 && !c.mb.length) {
                    const R = { nitrilium: 'acetonitrilium', imidate: 'acetimidate', imidoylhalide: 'acetimidoyl ' + hw, acid: 'acetic acid', ester: 'acetate', amide: 'acetamide', nitrile: 'acetonitrile', aldehyde: 'acetaldehyde', acidhalide: 'acetyl ' + hw, carboxylate: 'acetate', hydrazide: 'acetohydrazide' }[t];
                    if (R) { name = R; retained = true; }
                }
                if (chain && L === 1) {                   // formic acid, formate, formamide, formohydrazide
                    const R = { acid: 'formic acid', ester: 'formate', amide: 'formamide', carboxylate: 'formate', hydrazide: 'formohydrazide', thial: 'methanethial', thioamide: 'methanethioamide', amidine: CD ? 'formimidamide' : 'methanimidamide' }[t];
                    if (!R || k > 1) fail('This formic acid derivative is not covered.');
                    name = R; retained = true;
                }
                if (CD && chain && k === 1 && L >= 3 && L <= 4) {   // propionate, butyrate, isobutyrate, pivalate, acrylate, methacrylate
                    const cp = pre.filter(x => !/^N/.test(x.loc)), sat = !c.mb.length, acr = c.mb.length === 1 && c.mb[0].o === 2 && Math.min(loc.get(c.mb[0].a), loc.get(c.mb[0].b)) === 2;
                    const only = (...ns) => cp.length === ns.length && cp.every((x, i) => x.loc === '2' && x.name === ns[i]);
                    let st = null, used = 0;
                    if (L === 3 && sat && !cp.length) st = 'propion';
                    else if (L === 4 && sat && !cp.length) st = 'butyr';
                    else if (L === 3 && sat && only('methyl')) { st = 'isobutyr'; used = 1; }
                    else if (L === 3 && sat && only('methyl', 'methyl')) { st = 'pival'; used = 2; }
                    else if (L === 3 && acr && only('methyl')) { st = 'methacryl'; used = 1; }
                    else if (L === 3 && acr) st = 'acryl';
                    const F = { acid: 'ic acid', ester: 'ate', carboxylate: 'ate', amide: 'amide', nitrile: 'onitrile', aldehyde: 'aldehyde', acidhalide: 'yl ' + hw };
                    if (st && F[t]) {
                        name = st + F[t];
                        if (st === 'pival') name = name.replace(/^pivalyl/, 'pivaloyl');
                        if (st === 'acryl' || st === 'methacryl') name = name.replace(/acrylyl/, 'acryloyl');
                        if (st === 'propion' && t === 'nitrile') name = 'propionitrile';
                        if (st === 'pival' && t === 'nitrile') name = 'pivalonitrile';
                        if (st === 'acryl' && t === 'nitrile') name = 'acrylonitrile';
                        if (st === 'methacryl' && t === 'nitrile') name = 'methacrylonitrile';
                        for (let u = 0; u < used; u++) pre.splice(pre.findIndex(x => x.loc === '2' && x.name === 'methyl'), 1);
                        retained = true;
                    }
                }
                if (CD && benzene && k === 1 && t === 'thioamide') { name = 'benzothioamide'; retained = true; }
                // ChemDraw: oxalate, malonate, succinate, glutarate, adipate (and their acids, amides)
                if (CD && chain && k === 2 && L >= 2 && L <= 6 && !c.mb.length && sl[0] === 1 && sl[1] === L && c.suff.every(x => x.fg.type === t)) {
                    const st = { 2: 'oxal', 3: 'malon', 4: 'succin', 5: 'glutar', 6: 'adip' }[L];
                    const F = { acid: 'ic acid', ester: 'ate', carboxylate: 'ate', amide: 'amide' };
                    if (F[t]) { name = st + F[t]; retained = true; cdDiacid = true; }
                }
                if (t === 'acidhalide' && k === 2 && chain) name = L === 2 && !c.mb.length ? 'oxalyl di' + hw : elide(base, 'dioyl') + 'dioyl di' + hw;   // oxalyl dichloride, butanedioyl dichloride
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
            // labels on the N of a principal amine / amide go with the parent: N-methyl(¹⁵N)aniline
            const sufN = c.suff.map(x => x.fg.N).filter(a => a !== undefined && M.isoM[a]);
            const isoP = isoDesc(M, o.order.concat(sufN), a => (sufN.includes(a) ? 'N' : loc.get(a)), (chain && L === 1) || (!o.order.some(a => M.isoM[a] || Object.keys(M.isoH[a] || {}).length) && sufN.length === 1));
            // ChemDraw oximes: (E)-1-phenylethan-1-one oxime, cyclohexanone O-methyl oxime, 4-nitrobenzaldehyde oxime
            if (CD && t === 'imine' && k === 1 && !isoP) {
                const f = c.suff[0].fg, xs = M.nb[f.N].filter(x => x.to !== f.C);
                if (xs.length === 1 && M.el[xs[0].to] === 'O') {
                    const O = xs[0].to, R = M.nb[O].find(x => x.to !== f.N);
                    const rn0 = R ? stripWrap(sub(R.to, O, 1)) : '', oxw = R ? ' O-' + (isSimple(rn0) ? rn0 : wrap(rn0)) + ' oxime' : ' oxime';
                    const pN = pre.filter(x => x.loc !== 'N'), ald = M.h[f.C] === 1;
                    let nm2 = null;
                    if (!ald && /imine$/.test(name)) nm2 = joinPrefix(prefixText(pN, omit), name.replace(/imine$/, 'one'));
                    else if (ald && chain && L >= 2 && /-1-imine$/.test(name)) nm2 = joinPrefix(prefixText(pN, false), name.replace(/-1-imine$/, 'al'));
                    else if (ald && chain && L === 1 && pN.length === 1) { const bm = /^(phenyl|([\d,]+-.+)phenyl|p-tolyl)$/.exec(pN[0].name); if (bm) nm2 = bm[1] === 'phenyl' ? 'benzaldehyde' : bm[1] === 'p-tolyl' ? '4-methylbenzaldehyde' : bm[2] + 'benzaldehyde'; }
                    if (nm2) return stereoDesc(o, c.mb) + nm2 + oxw;
                }
            }
            let full = stereoDesc(o, c.mb) + joinPrefix(preT, isoP + name);
            if ((t === 'ester' || t === 'sulfester' || t === 'thioester' || t === 'perester' || t === 'imidate' || t === 'thionoester' || t === 'dithioester' || t === 'sulfinester' || t === 'selenoester' || t === 'sulfthio') && k) {
                const g = esterGroups;
                let alk;
                if (g.every(x => x.name === g[0].name)) alk = g.length > 1 ? (isSimple(g[0].name) ? mult(g.length) + g[0].name : MULTC[g.length] + wrap(g[0].name)) : g[0].name;
                else if (CD && cdDiacid && !pre.some(x => !/^N/.test(x.loc))) alk = g.map(x => x.name).sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1)).join(' ');   // ethyl methyl succinate
                else alk = g.sort((p, q) => p.loc - q.loc).map(x => `${lab(x.loc)}-${/^[\d(]/.test(x.name) || !isSimple(x.name) && /[\d,]/.test(x.name) ? wrap(x.name) : x.name}`).join(' ');
                full = alk + ' ' + full;
            }
            if (M.soxide && M.soxide.size) {                // tetrahydrothiophene 1,1-dioxide
                const parts = [];
                M.soxide.forEach((k, S) => { if (loc.has(S) && !chain) { for (let u = 0; u < k; u++) parts.push(lab(loc.get(S))); } });
                if (parts.length) full += ' ' + parts.join(',') + '-' + (parts.length > 1 ? mult(parts.length) : '') + 'oxide';
            }
            if (M.noxide && M.noxide.length && M.noxide.every(N => c.suff.some(sx => sx.fg.type === 'nitrile' && sx.fg.atoms.includes(N)))) { full += ' oxide'; M.noxideDone = true; }   // benzonitrile oxide
            else if (M.noxide && M.noxide.length) {               // pyridine 1-oxide, N,N-dimethylmethanamine N-oxide
                const ls = M.noxide.map(N => (loc.has(N) && !chain ? lab(loc.get(N)) : c.suff.some(s => s.fg.N === N) ? 'N' : null));
                if (ls.some(x => x === null)) fail('This N-oxide is not covered.');
                full += ' ' + ls.join(',') + '-' + (ls.length > 1 ? mult(ls.length) : '') + 'oxide';
            }
            return full;
        }

        let nm = wholeName();
        if (M.noxide && M.noxide.length && !/oxide/.test(nm)) fail('This N-oxide is not covered.');   // never drop an N-oxide silently
        const sk = nm.replace(/[\[{]/g, '(').replace(/[\]}]/g, ')');
        if (SUGARS_N[sk]) nm = SUGARS_N[sk];
        if (Object.keys(M.isoTotal || {}).length) {     // every label must be in the name
            const got = {};
            (nm.match(/\((?:[\d',]*-)?[⁰¹²³⁴⁵⁶⁷⁸⁹][^()]*\)/g) || []).forEach(d => {
                const re = /[⁰¹²³⁴⁵⁶⁷⁸⁹]+([A-Z][a-z]?)([₀₁₂₃₄₅₆₇₈₉]*)/g; let m;
                while ((m = re.exec(d))) { const mass = m[0].slice(0, m[0].length - m[1].length - m[2].length).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, x => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(x)); const k = mass + m[1]; got[k] = (got[k] || 0) + (m[2] ? parseInt(m[2].replace(/[₀₁₂₃₄₅₆₇₈₉]/g, x => '₀₁₂₃₄₅₆₇₈₉'.indexOf(x)), 10) : 1); }
            });
            if (Object.keys(M.isoTotal).some(k => got[k] !== M.isoTotal[k])) fail('Isotope labels at some of these positions cannot be placed in the name here.');
        }
        if (CD) nm = cdPost(nm);
        // R/S at sulfur or phosphorus: (S)-2-methylpropane-2-sulfinamide, methyl (R)-methyl(phenyl)phosphinate
        if (M.rsHet && M.rsHet.size) {
            if (M.rsHet.size === 1 && (!(M.rs.size || M.ez.size) || CD)) {
                const d = `(${[...M.rsHet.values()][0]})-`, m = nm.match(/^([a-z0-9,'-]*yl) (\S.*)$/);
                nm = m && !/ (acid|oxide|sulfide|selenide)$/.test(nm) ? `${m[1]} ${d}${m[2]}` : d + nm;
            } else notes.push('The R/S configuration at sulfur or phosphorus is not in the name: add it yourself.');
        }
        if (M.axial && M.axial.length) {                     // (Ra)-[1,1'-binaphthalene]-2,2'-diol
            if (M.axial.length === 1 && ((!M.rs.size && !M.ez.size && !(M.rsHet && M.rsHet.size)) || CD)) nm = `(${CD ? M.axial[0].d.replace(/a$/, '') : M.axial[0].d})-${nm}`;   // ChemDraw: (R)-BINOL
            else notes.push('The axial chirality (Ra/Sa) is not in the name: add it yourself.');
        }
        if (CD) nm = cdHoist(nm);
        const ezN = (nm.match(/(?:\(|,)[\d']*[EZ](?=[,)])/g) || []).length;
        if (ezN < M.ez.size) notes.push('The E/Z configuration of some double bonds is not in the name: add it yourself.');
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
    const NEUTRAL_ADD = { 'F1|0': 'hydrofluoride', 'Cl1|0': 'hydrochloride', 'Br1|0': 'hydrobromide', 'I1|0': 'hydroiodide', 'O1|0': 'hydrate', 'B1|0': 'borane' };
    /** The separate pieces of a drawing (salts, hydrates), each as its own molecule. */
    /**
     * Drawings with charge-separated bonds are named on their usual form: P+-C- / S+-C- / P+-N- ylides and S+-O- / Se+-O-
     * become double bonds; a dative B- <- N+ bond (amine-borane, MIDA boronate) is taken apart.
     */
    function normalizeDrawn(mol) {
        const atoms = mol.atoms.map(a => Object.assign({}, a)); let bonds = mol.bonds.map(b => Object.assign({}, b));
        const deg = i => bonds.filter(b => b.a === i || b.b === i).length;
        bonds = bonds.filter(b => {
            for (const [x, y] of [[b.a, b.b], [b.b, b.a]]) {
                const X = atoms[x], Y = atoms[y];
                if (b.order === 1 && /^(P|S|Se|As)$/.test(X.el) && X.charge === 1 && /^(C|N|O)$/.test(Y.el) && Y.charge === -1 && !(Y.el === 'O' && X.el === 'P' && false)) { b.order = 2; X.charge = 0; Y.charge = 0; return true; }
                if (b.order === 1 && X.el === 'B' && X.charge === -1 && Y.el === 'N' && Y.charge === 1) { void deg; X.charge = 0; Y.charge = 0; return false; }
            }
            return true;
        });
        return { atoms, bonds };
    }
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
    /** S lies on a ring (a path back to S from one neighbour to the other without using S). */
    function inRingBond(mol, S) {
        const nb = i => mol.bonds.filter(x => x.a === i || x.b === i).map(x => (x.a === i ? x.b : x.a));
        const ns = nb(S).filter(i => mol.atoms[i].el !== 'O'); if (ns.length < 2) return false;
        const seen = new Set([S, ns[0]]), st = [ns[0]];
        while (st.length) { const u = st.pop(); for (const v of nb(u)) { if (v === S) continue; if (v === ns[1]) return true; if (!seen.has(v)) { seen.add(v); st.push(v); } } }
        return false;
    }
    function stripNOxides(mol) {
        const A = mol.atoms, drop = new Set(), atoms = A.map(a => Object.assign({}, a));
        mol.bonds.forEach(b => {
            [[b.a, b.b], [b.b, b.a]].forEach(([N, O]) => {
                if (A[N].el !== 'N' || A[N].charge !== 1 || A[O].el !== 'O' || A[O].charge !== -1 || b.order !== 1) return;
                const os = mol.bonds.filter(x => (x.a === N || x.b === N) && A[x.a === N ? x.b : x.a].el === 'O');
                const ox = mol.bonds.filter(x => x.a === O || x.b === O);
                if (os.length !== 1 || ox.length !== 1) return;              // nitro groups keep their charges
                const nn = mol.bonds.filter(x => (x.a === N || x.b === N) && A[x.a === N ? x.b : x.a].el === 'N');
                const azoxy = nn.length === 1 && nn[0].order === 2 && mol.bonds.filter(x => x.a === N || x.b === N).length === 3 && A[nn[0].a === N ? nn[0].b : nn[0].a].charge === 0;
                if (nn.some(x => x.order === 2) && !azoxy) return;            // azides, diazo (azoxy N-oxides are taken)
                drop.add(O); atoms[N].charge = 0; atoms[N]._noxide = true;
            });
        });
        // ChemDraw: a ring sulfoxide / sulfone is named as the sulfide + "1-oxide" / "1,1-dioxide" (tetrahydrothiophene 1,1-dioxide)
        if (CD) A.forEach((a, S) => {
            if (a.el !== 'S' || a.charge) return;
            const bs = mol.bonds.filter(x => x.a === S || x.b === S), oth = b => (b.a === S ? b.b : b.a);
            const ox = bs.filter(b => b.order === 2 && A[oth(b)].el === 'O' && mol.bonds.filter(x => x.a === oth(b) || x.b === oth(b)).length === 1);
            const cs = bs.filter(b => b.order === 1 && A[oth(b)].el === 'C');
            if (!ox.length || ox.length + cs.length !== bs.length || cs.length !== 2 || !inRingBond(mol, S)) return;
            ox.forEach(b => drop.add(oth(b))); atoms[S]._soxide = ox.length;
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
    function name(mol, opts) {
        CD = !!(opts && opts.style === 'chemdraw');
        try {
            if (!mol || !Array.isArray(mol.atoms) || !Array.isArray(mol.bonds)) fail('Nothing is drawn.');
            const na = mol.atoms.length;
            if (mol.bonds.some(b => !b || !(Number.isInteger(b.a) && Number.isInteger(b.b) && b.a >= 0 && b.b >= 0 && b.a < na && b.b < na) || b.a === b.b || ![1, 2, 3].includes(b.order))) fail('The drawing has a bond that cannot be read.');
            mol = normalizeDrawn(mol);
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
