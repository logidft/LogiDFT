/*
 * LogiDFT SI Writer - "Draw a Scheme": a reaction scheme drawn with the same tools as "Draw or Find a Structure",
 * plus reaction arrows, plus signs, text, group labels written on a bond end (CO2Me, OTBS …), colours and rotation
 * by a typed angle. It is the SI Writer's own sketcher (a subclass of the Builder's): the Builder is not changed.
 *
 * Reads the scheme (reactants, reagents above / below the arrow, products, compound numbers, equiv, mol %, yield)
 * and can fill the compound's reaction table from it. Copies to and pastes from ChemDraw as CDXML text, opens and
 * saves .cdxml files, and is inserted into the SI as a sharp picture; the drawing is kept so it opens here again.
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT, SIW = NS.SIW, doc = root.document;
    if (!NS || !NS.Sketcher || !SIW) return;
    const C = NS.chem;
    const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const $ = (s, r) => (r || doc).querySelector(s);
    const has = v => v !== undefined && v !== null && String(v).trim() !== '';
    const clone = o => JSON.parse(JSON.stringify(o));
    const RAD = Math.PI / 180;
    const MAX_ATOMS = 600, MAX_OBJS = 300;
    const PT_PER_UNIT = 14.4;          // one bond = 14.4 pt on the page (ChemDraw's ACS style)
    const EXPORT_K = 4;                // picture pixels per point (about 290 dpi)
    const BG = { dark: '#171b22', light: '#fbfbfb' }, GRID = { dark: '#1f252e', light: '#ececec' }, INK = { dark: '#d6d9df', light: '#2b2f36' }, SEL = { dark: '#3b82f6', light: '#2563eb' };
    const COLOURS = ['#ef4444', '#2563eb', '#16a34a', '#f59e0b', '#9333ea'];
    const isCol = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
    // the last 12 colours the person used, kept across sessions and shared by every colour picker (structure, highlight, ring fill)
    const RKEY = 'logidft.siw.recentCols';
    function recentCols() { try { const a = JSON.parse(root.localStorage.getItem(RKEY) || '[]'); return Array.isArray(a) ? a.filter(isCol).slice(0, 12) : []; } catch (e) { return []; } }
    function pushRecent(c) { if (!isCol(c)) return; try { const a = recentCols().filter(x => x.toLowerCase() !== c.toLowerCase()); a.unshift(c); root.localStorage.setItem(RKEY, JSON.stringify(a.slice(0, 12))); } catch (e) { /* private mode */ } }
    const HILITE_COLS = ['#fde047', '#fca5a5', '#86efac', '#93c5fd', '#f0abfc', '#fdba74', '#a5f3fc', '#d9f99d'];
    const FILL_COLS = ['#bfdbfe', '#fef08a', '#bbf7d0', '#fecaca', '#e9d5ff', '#fed7aa', '#a7f3d0', '#fbcfe8'];
    const TWO = ['arrow', 'bracket', 'box', 'tlc', 'table', 'cut'];          // objects defined by two points
    const FONTS = ['Arial', 'Helvetica', 'Times New Roman', 'Calibri', 'Courier New'];
    const ORBITALS = [['p', 'p orbital'], ['s', 's orbital'], ['sp3', 'sp³ hybrid'], ['d', 'd orbital']];
    const ARROWS = ['full', 'dash', 'eq', 'res', 'retro', 'nogo', 'curve', 'fish', 'line'], BOND_DISP = ['bold', 'hollow', 'wavy', 'dash', 'dative', 'hashed'];
    /** Templates: [name, SMILES or 'chair', [[atom index in the SMILES, wanted CIP label], …]] (wedges are set to give these). */
    const TEMPLATES = [
        ['Rings', [['Cyclohexane (chair)', 'chair'], ['Adamantane', 'adamantane'], ['Norbornane', 'norbornane'], ['Cyclooctane', 'C1CCCCCCC1'], ['Cyclopentadiene', 'C1=CCC=C1'], ['Naphthalene', 'c1ccc2ccccc2c1'], ['Indole', 'c1ccc2[nH]ccc2c1'], ['Pyridine', 'c1ccncc1'], ['Pyrrole', 'c1cc[nH]c1'], ['Furan', 'c1ccoc1'], ['Thiophene', 'c1ccsc1'], ['Imidazole', 'c1cnc[nH]1'], ['Piperidine', 'C1CCNCC1'], ['Morpholine', 'C1COCCN1'], ['Tetrahydrofuran', 'C1CCOC1']]],
        ['Amino acids (L)', [['Glycine', 'NCC(=O)O'], ['Alanine', 'NC(C)C(=O)O', [[1, 'S']]], ['Valine', 'NC(C(C)C)C(=O)O', [[1, 'S']]], ['Leucine', 'NC(CC(C)C)C(=O)O', [[1, 'S']]], ['Isoleucine', 'NC(C(C)CC)C(=O)O', [[1, 'S'], [2, 'S']]], ['Phenylalanine', 'NC(Cc1ccccc1)C(=O)O', [[1, 'S']]], ['Tyrosine', 'NC(Cc1ccc(O)cc1)C(=O)O', [[1, 'S']]], ['Tryptophan', 'NC(Cc1c[nH]c2ccccc12)C(=O)O', [[1, 'S']]], ['Serine', 'NC(CO)C(=O)O', [[1, 'S']]], ['Threonine', 'NC(C(O)C)C(=O)O', [[1, 'S'], [2, 'R']]], ['Cysteine', 'NC(CS)C(=O)O', [[1, 'R']]], ['Methionine', 'NC(CCSC)C(=O)O', [[1, 'S']]], ['Aspartic acid', 'NC(CC(=O)O)C(=O)O', [[1, 'S']]], ['Glutamic acid', 'NC(CCC(=O)O)C(=O)O', [[1, 'S']]], ['Lysine', 'NC(CCCCN)C(=O)O', [[1, 'S']]], ['Proline', 'OC(=O)C1CCCN1', [[3, 'S']]]]],
        ['Sugars', [['β-D-Glucopyranose', 'OCC1OC(O)C(O)C(O)C1O', [[2, 'R'], [4, 'R'], [6, 'R'], [8, 'S'], [10, 'S']]], ['β-D-Ribofuranose', 'OCC1OC(O)C(O)C1O', [[2, 'R'], [4, 'R'], [6, 'R'], [8, 'S']]]]]
    ];
    const EXPAND = { Me: 'C', Et: 'CC', nPr: 'CCC', iPr: 'C(C)C', nBu: 'CCCC', tBu: 'C(C)(C)C', Ph: 'c1ccccc1', Bn: 'Cc1ccccc1', OH: 'O', OMe: 'OC', OEt: 'OCC', OPh: 'Oc1ccccc1', OBn: 'OCc1ccccc1', SH: 'S', SMe: 'SC', NH2: 'N', NHMe: 'NC', NMe2: 'N(C)C', NHAc: 'NC(C)=O', NHBoc: 'NC(=O)OC(C)(C)C', NHCbz: 'NC(=O)OCc1ccccc1', CN: 'C#N', NO2: '[N+](=O)[O-]', CF3: 'C(F)(F)F', CHO: 'C=O', Ac: 'C(C)=O', CO2H: 'C(=O)O', CO2Me: 'C(=O)OC', CO2Et: 'C(=O)OCC', CO2tBu: 'C(=O)OC(C)(C)C', CONH2: 'C(N)=O', OAc: 'OC(C)=O', Bz: 'C(=O)c1ccccc1', OBz: 'OC(=O)c1ccccc1', Boc: 'C(=O)OC(C)(C)C', Cbz: 'C(=O)OCc1ccccc1', Ts: 'S(=O)(=O)c1ccc(C)cc1', OTs: 'OS(=O)(=O)c1ccc(C)cc1', Ms: 'S(=O)(=O)C', OMs: 'OS(=O)(=O)C', Tf: 'S(=O)(=O)C(F)(F)F', OTf: 'OS(=O)(=O)C(F)(F)F', SO2Me: 'S(=O)(=O)C', SO2Ph: 'S(=O)(=O)c1ccccc1', TMS: '[Si](C)(C)C', OTMS: 'O[Si](C)(C)C', TBS: '[Si](C)(C)C(C)(C)C', OTBS: 'O[Si](C)(C)C(C)(C)C', TIPS: '[Si](C(C)C)(C(C)C)C(C)C', OTIPS: 'O[Si](C(C)C)(C(C)C)C(C)C', Bpin: 'B1OC(C)(C)C(C)(C)O1', 'B(OH)2': 'B(O)O', PPh2: 'P(c1ccccc1)c1ccccc1', N3: 'N=[N+]=[N-]', OCF3: 'OC(F)(F)F', Cy: 'C1CCCCC1', vinyl: 'C=C', allyl: 'CC=C' };
    // Offline Name -> Structure: common solvents, reagents, bases/acids and building blocks (public chemistry). SMILES, keys lower-case.
    const NAMES = {
        // solvents
        'water': 'O', 'heavy water': '[2H]O[2H]', 'methanol': 'CO', 'ethanol': 'CCO', 'etoh': 'CCO', 'meoh': 'CO',
        'isopropanol': 'CC(C)O', 'ipa': 'CC(C)O', 'isopropyl alcohol': 'CC(C)O', '2-propanol': 'CC(C)O', 'n-propanol': 'CCCO', '1-propanol': 'CCCO',
        'n-butanol': 'CCCCO', '1-butanol': 'CCCCO', 'tert-butanol': 'CC(C)(C)O', 't-buoh': 'CC(C)(C)O', 'tert-butyl alcohol': 'CC(C)(C)O', 'isobutanol': 'CC(C)CO',
        'ethylene glycol': 'OCCO', 'glycerol': 'OCC(O)CO', 'trifluoroethanol': 'OCC(F)(F)F', 'tfe': 'OCC(F)(F)F', 'hfip': 'OC(C(F)(F)F)C(F)(F)F',
        'acetone': 'CC(C)=O', 'butanone': 'CCC(C)=O', 'mek': 'CCC(C)=O', 'cyclohexanone': 'O=C1CCCCC1',
        'dmso': 'CS(C)=O', 'dimethyl sulfoxide': 'CS(C)=O', 'dmf': 'CN(C)C=O', 'dimethylformamide': 'CN(C)C=O', 'dma': 'CN(C)C(C)=O', 'dimethylacetamide': 'CN(C)C(C)=O',
        'nmp': 'CN1CCCC1=O', 'dmpu': 'O=C1N(C)CCCN1C', 'hmpa': 'O=P(N(C)C)(N(C)C)N(C)C', 'sulfolane': 'O=S1(=O)CCCC1',
        'thf': 'C1CCOC1', 'tetrahydrofuran': 'C1CCOC1', '2-methyltetrahydrofuran': 'CC1CCCO1', '2-metthf': 'CC1CCCO1', 'me-thf': 'CC1CCCO1',
        'dioxane': 'C1COCCO1', '1,4-dioxane': 'C1COCCO1', 'dme': 'COCCOC', 'glyme': 'COCCOC', 'dimethoxyethane': 'COCCOC', 'diglyme': 'COCCOCCOC',
        'diethyl ether': 'CCOCC', 'ether': 'CCOCC', 'et2o': 'CCOCC', 'diethylether': 'CCOCC', 'mtbe': 'COC(C)(C)C', 'cpme': 'COC1CCCC1', 'diisopropyl ether': 'CC(C)OC(C)C',
        'dcm': 'ClCCl', 'dichloromethane': 'ClCCl', 'methylene chloride': 'ClCCl', 'chloroform': 'ClC(Cl)Cl', 'carbon tetrachloride': 'ClC(Cl)(Cl)Cl', 'ccl4': 'ClC(Cl)(Cl)Cl',
        'dce': 'ClCCCl', '1,2-dichloroethane': 'ClCCCl', 'chlorobenzene': 'Clc1ccccc1', 'o-dichlorobenzene': 'Clc1ccccc1Cl', 'odcb': 'Clc1ccccc1Cl',
        'acetonitrile': 'CC#N', 'mecn': 'CC#N', 'acn': 'CC#N', 'benzonitrile': 'N#Cc1ccccc1',
        'ethyl acetate': 'CCOC(C)=O', 'etoac': 'CCOC(C)=O', 'methyl acetate': 'COC(C)=O', 'isopropyl acetate': 'CC(C)OC(C)=O', 'butyl acetate': 'CCCCOC(C)=O',
        'benzene': 'c1ccccc1', 'toluene': 'Cc1ccccc1', 'xylene': 'Cc1ccccc1C', 'o-xylene': 'Cc1ccccc1C', 'm-xylene': 'Cc1cccc(C)c1', 'p-xylene': 'Cc1ccc(C)cc1', 'mesitylene': 'Cc1cc(C)cc(C)c1',
        'pentane': 'CCCCC', 'hexane': 'CCCCCC', 'n-hexane': 'CCCCCC', 'heptane': 'CCCCCCC', 'octane': 'CCCCCCCC', 'cyclohexane': 'C1CCCCC1', 'cyclopentane': 'C1CCCC1', 'methylcyclohexane': 'CC1CCCCC1',
        'pyridine': 'c1ccncc1', 'lutidine': 'Cc1cccc(C)n1', '2,6-lutidine': 'Cc1cccc(C)n1', 'collidine': 'Cc1cc(C)nc(C)c1', 'quinoline': 'c1ccc2ncccc2c1',
        'acetic acid': 'CC(=O)O', 'aor': 'CC(=O)O', 'acetic anhydride': 'CC(=O)OC(C)=O', 'ac2o': 'CC(=O)OC(C)=O', 'formic acid': 'OC=O', 'propionic acid': 'CCC(=O)O',
        'trifluoroacetic acid': 'OC(=O)C(F)(F)F', 'tfa': 'OC(=O)C(F)(F)F', 'trifluoroacetic anhydride': 'O=C(OC(=O)C(F)(F)F)C(F)(F)F', 'tfaa': 'O=C(OC(=O)C(F)(F)F)C(F)(F)F',
        'nitromethane': 'C[N+](=O)[O-]', 'nitrobenzene': 'O=[N+]([O-])c1ccccc1', 'carbon disulfide': 'S=C=S', 'cs2': 'S=C=S', 'petroleum ether': 'CCCCCC', 'pet ether': 'CCCCCC',
        // amine bases
        'triethylamine': 'CCN(CC)CC', 'et3n': 'CCN(CC)CC', 'tea': 'CCN(CC)CC', 'nmm': 'CN1CCOCC1', 'n-methylmorpholine': 'CN1CCOCC1', 'morpholine': 'C1COCCN1', 'piperidine': 'C1CCNCC1', 'pyrrolidine': 'C1CCNC1',
        'diisopropylethylamine': 'CCN(C(C)C)C(C)C', 'dipea': 'CCN(C(C)C)C(C)C', "hunig's base": 'CCN(C(C)C)C(C)C', 'hunigs base': 'CCN(C(C)C)C(C)C',
        'dbu': 'C1CCC2=NCCCN2CC1', 'dabco': 'C1CN2CCN1CC2', 'dmap': 'CN(C)c1ccncc1', 'dimethylaminopyridine': 'CN(C)c1ccncc1', 'tmeda': 'CN(C)CCN(C)C', 'imidazole': 'c1c[nH]cn1',
        'aniline': 'Nc1ccccc1', 'benzylamine': 'NCc1ccccc1', 'diethylamine': 'CCNCC', 'dimethylamine': 'CNC', 'methylamine': 'CN', 'ethylenediamine': 'NCCN', 'tert-butylamine': 'CC(C)(C)N',
        // acids / mineral
        'hydrochloric acid': 'Cl', 'hcl': 'Cl', 'sulfuric acid': 'OS(=O)(=O)O', 'h2so4': 'OS(=O)(=O)O', 'nitric acid': 'O[N+](=O)[O-]', 'hno3': 'O[N+](=O)[O-]',
        'phosphoric acid': 'OP(=O)(O)O', 'h3po4': 'OP(=O)(O)O', 'methanesulfonic acid': 'CS(=O)(=O)O', 'msoh': 'CS(=O)(=O)O', 'p-toluenesulfonic acid': 'Cc1ccc(S(=O)(=O)O)cc1', 'tsoh': 'Cc1ccc(S(=O)(=O)O)cc1', 'triflic acid': 'OS(=O)(=O)C(F)(F)F', 'tfoh': 'OS(=O)(=O)C(F)(F)F',
        // inorganic reagents / salts (neutral / covalent forms)
        'hydrogen peroxide': 'OO', 'h2o2': 'OO', 'bromine': 'BrBr', 'br2': 'BrBr', 'iodine': 'II', 'i2': 'II', 'chlorine': 'ClCl',
        'thionyl chloride': 'O=S(Cl)Cl', 'socl2': 'O=S(Cl)Cl', 'sulfuryl chloride': 'O=S(=O)(Cl)Cl', 'so2cl2': 'O=S(=O)(Cl)Cl', 'oxalyl chloride': 'O=C(Cl)C(=O)Cl',
        'phosphorus tribromide': 'BrP(Br)Br', 'pbr3': 'BrP(Br)Br', 'phosphorus trichloride': 'ClP(Cl)Cl', 'pcl3': 'ClP(Cl)Cl', 'phosphoryl chloride': 'O=P(Cl)(Cl)Cl', 'pocl3': 'O=P(Cl)(Cl)Cl', 'phosphorus pentachloride': 'ClP(Cl)(Cl)(Cl)Cl', 'pcl5': 'ClP(Cl)(Cl)(Cl)Cl',
        'boron trifluoride': 'FB(F)F', 'bf3': 'FB(F)F', 'bf3 etherate': 'CCOCC.FB(F)F', 'titanium tetrachloride': 'Cl[Ti](Cl)(Cl)Cl', 'ticl4': 'Cl[Ti](Cl)(Cl)Cl', 'tin tetrachloride': 'Cl[Sn](Cl)(Cl)Cl', 'aluminium chloride': 'Cl[Al](Cl)Cl', 'alcl3': 'Cl[Al](Cl)Cl',
        'trimethylsilyl chloride': 'C[Si](C)(C)Cl', 'tmscl': 'C[Si](C)(C)Cl', 'tbscl': 'CC(C)(C)[Si](C)(C)Cl', 'tbsotf': 'CC(C)(C)[Si](C)(C)OS(=O)(=O)C(F)(F)F', 'tmsotf': 'C[Si](C)(C)OS(=O)(=O)C(F)(F)F', 'tms triflate': 'C[Si](C)(C)OS(=O)(=O)C(F)(F)F', 'tipscl': 'CC(C)[Si](C(C)C)(C(C)C)Cl', 'tmsch n2': 'C[Si](C)(C)[CH-]=[N+]=[N-]',
        'tosyl chloride': 'Cc1ccc(S(=O)(=O)Cl)cc1', 'tscl': 'Cc1ccc(S(=O)(=O)Cl)cc1', 'p-toluenesulfonyl chloride': 'Cc1ccc(S(=O)(=O)Cl)cc1', 'mesyl chloride': 'CS(=O)(=O)Cl', 'mscl': 'CS(=O)(=O)Cl', 'methanesulfonyl chloride': 'CS(=O)(=O)Cl', 'triflic anhydride': 'O=S(=O)(OS(=O)(=O)C(F)(F)F)C(F)(F)F', 'tf2o': 'O=S(=O)(OS(=O)(=O)C(F)(F)F)C(F)(F)F',
        // oxidants
        'mcpba': 'OOC(=O)c1cccc(Cl)c1', 'm-cpba': 'OOC(=O)c1cccc(Cl)c1', 'dess-martin periodinane': 'CC(=O)OI1(OC(C)=O)(OC(C)=O)OC(=O)c2ccccc21', 'dmp': 'CC(=O)OI1(OC(C)=O)(OC(C)=O)OC(=O)c2ccccc21', 'ibx': 'O=C1OI(O)(=O)c2ccccc21',
        'ddq': 'N#CC1=C(Cl)C(=O)C(Cl)=C(C#N)C1=O', 'tempo': 'CC1(C)CCCC(C)(C)N1[O]', 'oxone': 'O=S(=O)(O)OO', 'tbhp': 'CC(C)(C)OO', 'tert-butyl hydroperoxide': 'CC(C)(C)OO', 'pcc': 'O=Cl(=O)=O', 'selectfluor': 'F[N+]12CC[N+](CCl)(CC1)CC2', 'nfsi': 'O=S(=O)(c1ccccc1)N(F)S(=O)(=O)c1ccccc1', 'dast': 'CCN(CC)S(F)(F)F',
        'nbs': 'O=C1CCC(=O)N1Br', 'n-bromosuccinimide': 'O=C1CCC(=O)N1Br', 'ncs': 'O=C1CCC(=O)N1Cl', 'n-chlorosuccinimide': 'O=C1CCC(=O)N1Cl', 'nis': 'O=C1CCC(=O)N1I', 'n-iodosuccinimide': 'O=C1CCC(=O)N1I',
        // reductants
        'sodium borohydride': '[BH4-].[Na+]', 'nabh4': '[BH4-].[Na+]', 'lithium aluminium hydride': '[AlH4-].[Li+]', 'lialh4': '[AlH4-].[Li+]', 'lah': '[AlH4-].[Li+]',
        'sodium cyanoborohydride': '[Na+].[BH3]C#N', 'nabh3cn': '[Na+].[BH3]C#N', 'sodium triacetoxyborohydride': 'CC(=O)O[BH-](OC(C)=O)OC(C)=O.[Na+]', 'nabh(oac)3': 'CC(=O)O[BH-](OC(C)=O)OC(C)=O.[Na+]', 'dibal': '[AlH]([CH2]C(C)C)CC(C)C', 'dibal-h': '[AlH]([CH2]C(C)C)CC(C)C',
        'borane': 'B', 'bh3': 'B', 'bh3-thf': 'B.C1CCOC1', 'pinacolborane': 'B1OC(C)(C)C(C)(C)O1', 'hbpin': 'B1OC(C)(C)C(C)(C)O1', 'catecholborane': 'B1Oc2ccccc2O1', 'b2pin2': 'CC1(C)OB(B2OC(C)(C)C(C)(C)O2)OC1(C)C', 'bis(pinacolato)diboron': 'CC1(C)OB(B2OC(C)(C)C(C)(C)O2)OC1(C)C',
        // coupling / amide reagents & protecting-group reagents
        'boc anhydride': 'CC(C)(C)OC(=O)OC(=O)OC(C)(C)C', 'boc2o': 'CC(C)(C)OC(=O)OC(=O)OC(C)(C)C', 'di-tert-butyl dicarbonate': 'CC(C)(C)OC(=O)OC(=O)OC(C)(C)C', 'cdi': 'O=C(n1ccnc1)n1ccnc1', 'dcc': 'C(=NC1CCCCC1)=NC1CCCCC1', 'edc': 'CCN=C=NCCCN(C)C', 'edci': 'CCN=C=NCCCN(C)C.Cl', 'dic': 'CC(C)N=C=NC(C)C', 'hobt': 'On1nnc2ccccc21', 'triphosgene': 'O=C(OC(Cl)(Cl)Cl)OC(Cl)(Cl)Cl', 'diphosgene': 'O=C(Cl)OC(Cl)(Cl)Cl',
        // phosphines / Wittig / Mitsunobu
        'triphenylphosphine': 'c1ccc(P(c2ccccc2)c2ccccc2)cc1', 'pph3': 'c1ccc(P(c2ccccc2)c2ccccc2)cc1', 'tricyclohexylphosphine': 'C1CCC(CC1)P(C1CCCCC1)C1CCCCC1', 'pcy3': 'C1CCC(CC1)P(C1CCCCC1)C1CCCCC1', 'dppf': 'C1=CC=C(C1)P(c1ccccc1)c1ccccc1', 'diad': 'CC(C)OC(=O)N=NC(=O)OC(C)C', 'dead': 'CCOC(=O)N=NC(=O)OCC',
        // common building blocks / substrates
        'phenol': 'Oc1ccccc1', 'benzaldehyde': 'O=Cc1ccccc1', 'benzoic acid': 'O=C(O)c1ccccc1', 'acetophenone': 'CC(=O)c1ccccc1', 'styrene': 'C=Cc1ccccc1', 'anisole': 'COc1ccccc1', 'phenylacetylene': 'C#Cc1ccccc1', 'nitrobenzene ': 'O=[N+]([O-])c1ccccc1', 'bromobenzene': 'Brc1ccccc1', 'iodobenzene': 'Ic1ccccc1', 'benzyl bromide': 'BrCc1ccccc1', 'benzyl chloride': 'ClCc1ccccc1', 'allyl bromide': 'C=CCBr', 'methyl iodide': 'CI', 'mei': 'CI', 'ethyl bromide': 'CCBr', 'propargyl bromide': 'C#CCBr',
        'formaldehyde': 'C=O', 'acetaldehyde': 'CC=O', 'paraformaldehyde': 'C=O', 'glyoxal': 'O=CC=O', 'acetic ester': 'CCOC(C)=O', 'malononitrile': 'N#CCC#N', 'diethyl malonate': 'CCOC(=O)CC(=O)OCC', 'dimethyl malonate': 'COC(=O)CC(=O)OC', 'ethyl acetoacetate': 'CCOC(=O)CC(C)=O', 'acetylacetone': 'CC(=O)CC(C)=O', 'dimedone': 'CC1(C)CC(=O)CC(=O)C1',
        'furan': 'c1ccoc1', 'thiophene': 'c1ccsc1', 'pyrrole': 'c1cc[nH]c1', 'indole': 'c1ccc2[nH]ccc2c1', 'imidazole ': 'c1c[nH]cn1', 'pyrazole': 'c1cc[nH]n1', 'oxazole': 'c1ocnc1', 'thiazole': 'c1cscn1', 'pyrimidine': 'c1cncnc1', 'pyrazine': 'c1cnccn1', 'piperazine': 'C1CNCCN1', 'tetrahydropyran': 'C1CCOCC1', 'thp': 'C1CCOCC1', 'naphthalene': 'c1ccc2ccccc2c1', 'biphenyl': 'c1ccc(-c2ccccc2)cc1', 'anthracene': 'c1ccc2cc3ccccc3cc2c1',
        'urea': 'NC(N)=O', 'thiourea': 'NC(N)=S', 'guanidine': 'N=C(N)N', 'formamide': 'NC=O', 'acetamide': 'CC(N)=O', 'dimethyl carbonate': 'COC(=O)OC', 'ethylene carbonate': 'O=C1OCCO1', 'diphenyl ether': 'c1ccc(Oc2ccccc2)cc1',
        // azides / cyanides covalent forms
        'tms azide': 'C[Si](C)(C)N=[N+]=[N-]', 'tmsn3': 'C[Si](C)(C)N=[N+]=[N-]', 'tms cyanide': 'C[Si](C)(C)C#N', 'tmscn': 'C[Si](C)(C)C#N', 'hydrazine': 'NN', 'hydroxylamine': 'NO', 'aibn': 'CC(C)(C#N)N=NC(C)(C)C#N', 'bpo': 'O=C(OOC(=O)c1ccccc1)c1ccccc1'
    };
    const ALKANE = ['meth', 'eth', 'prop', 'but', 'pent', 'hex', 'hept', 'oct', 'non', 'dec', 'undec', 'dodec', 'tridec', 'tetradec', 'pentadec', 'hexadec', 'heptadec', 'octadec', 'nonadec', 'icos'];
    /** A small systematic parser: straight-chain alkanes/alkenes/alkynes/alcohols/acids and 1-haloalkanes. Returns SMILES or ''. */
    function systematic(name) {
        let k = name.replace(/^n-/, '').trim();
        const stem = (w) => { const i = ALKANE.indexOf(w); return i < 0 ? 0 : i + 1; };
        let m;
        if ((m = /^(\w+?)ane$/.exec(k)) && stem(m[1])) return 'C'.repeat(stem(m[1]));
        if ((m = /^(\w+?)an-?1-?ol$/.exec(k)) || (m = /^(\w+?)anol$/.exec(k))) { const n = stem(m[1]); if (n) return 'C'.repeat(n) + 'O'; }
        if ((m = /^(\w+?)anoic acid$/.exec(k))) { const n = stem(m[1]); if (n >= 1) return 'C'.repeat(n - 1) + 'C(=O)O'; }
        if ((m = /^(\w+?)anal$/.exec(k))) { const n = stem(m[1]); if (n >= 1) return 'C'.repeat(n - 1) + 'C=O'; }
        if ((m = /^1-(bromo|chloro|iodo|fluoro)(\w+?)ane$/.exec(k))) { const n = stem(m[2]); const x = { bromo: 'Br', chloro: 'Cl', iodo: 'I', fluoro: 'F' }[m[1]]; if (n) return x + 'C'.repeat(n); }
        return '';
    }
    /** Offline name/SMILES -> a drawing (model), or null when unknown (caller may fall back to PubChem). */
    function nameToStructure(q) {
        const raw = String(q || '').trim(); if (!raw) return null;
        const read = (smi, nm) => { try { const m = SIW.draw.readStructure(smi); if (m && m.atoms && m.atoms.length) { m._name = nm; return m; } } catch (e) { /* bad SMILES */ } return null; };
        if (/^[A-Za-z0-9@+\-\[\]()=#$%.\\\/]+$/.test(raw) && /[=#\[\]()]|[0-9]/.test(raw) && !/\s/.test(raw) && /[A-Za-z]/.test(raw)) { const m = read(raw, raw); if (m) return m; }   // looks like SMILES
        let key = raw.toLowerCase().replace(/\s+/g, ' ').trim();
        key = key.replace(/^\(\s*[\u00b1dlrs,+\-\/ ]*\)\s*-?/, '').replace(/^(rac|dl|d|l)-/, '').trim();   // drop (±)-, (R)-, rac- etc.
        let smi = NAMES[key] || NAMES[key.replace(/-/g, ' ')] || NAMES[key.replace(/ /g, '-')] || systematic(key);
        return smi ? read(smi, raw) : null;
    }
    const segDist = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / L2)); return Math.hypot(px - (a[0] + dx * t), py - (a[1] + dy * t)); };

    // ------------------------------------------------------------------ text: sub- and superscripts
    /** Runs of a text: **bold**, explicit _{…} / ^{…}, and (unless raw) digits after a letter or ')' as subscripts (CH2Cl2, Pd2(dba)3). */
    function runs(s, raw) {
        const out = [];
        String(s).split('**').forEach((part, k) => part.split(/(?<![A-Za-z0-9])\*(?=\S)|(?<=\S)\*(?![A-Za-z0-9])/).forEach((q, j) => runs1(q, raw).forEach(r => { if (k % 2) r.b = true; if (j % 2) r.i = true; out.push(r); })));
        return out;
    }
    function runs1(s, raw) {
        const out = [], push = (t, k) => { if (t) out.push({ t, k }); };
        const re = /([_^])\{([^}]*)\}/g; let last = 0, m;
        const plain = t => {
            if (raw) { push(t, ''); return; }
            let buf = '';
            for (let i = 0; i < t.length; i++) {
                const ch = t[i];
                if (/\d/.test(ch) && i > 0 && /[A-Za-z)\]]/.test(t[i - 1])) {
                    let j = i; while (j < t.length && /\d/.test(t[j])) j++;
                    push(buf, ''); buf = ''; push(t.slice(i, j), 'sub'); i = j - 1;
                } else buf += ch;
            }
            push(buf, '');
        };
        while ((m = re.exec(s))) { plain(s.slice(last, m.index)); push(m[2], m[1] === '_' ? 'sub' : 'sup'); last = re.lastIndex; }
        plain(s.slice(last));
        return out;
    }
    /** A group label split into parts as ChemDraw does, so it can be written backwards (CO2Me → MeO2C, OTBS → TBSO). */
    const ABBR = ['TBDPS', 'TIPS', 'TBS', 'TMS', 'TES', 'Boc', 'Cbz', 'Fmoc', 'Alloc', 'Troc', 'Piv', 'PMB', 'MOM', 'SEM', 'THP', 'Mes', 'Tol', 'pin', 'cat', 'Bn', 'Bz', 'Ac', 'Ts', 'Ms', 'Tf', 'Ns', 'Nf', 'Ph', 'Me', 'Et', 'iPr', 'nPr', 'Pr', 'tBu', 'nBu', 'sBu', 'iBu', 'Bu', 'Cy', 'Ar', 'Tr'];
    function labelParts(s) {
        const parts = []; let i = 0;
        while (i < s.length) {
            let tok = '';
            if (s[i] === '(') { const j = s.indexOf(')', i); tok = j > i ? s.slice(i, j + 1) : s.slice(i); }
            else {
                const ab = ABBR.find(a => s.startsWith(a, i));
                if (ab) tok = ab;
                else if (/[A-Z]/.test(s[i]) && /[a-z]/.test(s[i + 1] || '') && C.known(s.slice(i, i + 2))) tok = s.slice(i, i + 2);
                else tok = s[i];
            }
            i += tok.length;
            while (i < s.length && /\d/.test(s[i])) tok += s[i++];
            parts.push(tok);
        }
        return parts;
    }
    /** Molecular formula counts of a group label (via the reagent formula reader), or null when it is not known. */
    function labelCounts(lab) {
        const A = SIW.auto, K = SIW.chem; if (!A || !K) return null;
        const e = A.expand(String(lab || '').replace(/[·•]/g, ''));
        if (!e) return null;
        const f = K.parseFormula(e);
        return f.error || !Object.keys(f.counts || {}).length ? null : f.counts;
    }

    // ------------------------------------------------------------------ chemistry of a drawing with labels
    /** Formula counts of atoms idx (a set) of mol: implicit H included, labels counted from their text. */
    function countsOf(mol, idx) {
        const ids = idx ? Array.from(idx).sort((p, q) => p - q) : mol.atoms.map((a, i) => i);
        const map = new Map(ids.map((v, k) => [v, k]));
        const sub = { atoms: ids.map(i => ({ el: mol.atoms[i].lab ? 'C' : mol.atoms[i].el, x: mol.atoms[i].x, y: mol.atoms[i].y, charge: mol.atoms[i].charge || 0, radical: mol.atoms[i].radical || 0 })), bonds: mol.bonds.filter(b => map.has(b.a) && map.has(b.b)).map(b => ({ a: map.get(b.a), b: map.get(b.b), order: b.order, stereo: 0 })) };
        const counts = {}; const unknown = [];
        if (!sub.atoms.length) return { counts, unknown };
        const g = C.buildGraph(sub);
        const isLab = k => !!mol.atoms[ids[k]].lab;
        g.atoms.forEach(a => {
            if (a.heavy) { const k = g.atoms.indexOf(a); if (isLab(k)) return; }
            else if (a.parent >= 0 && isLab(a.parent)) return;
            counts[a.el] = (counts[a.el] || 0) + 1;
        });
        ids.forEach(i => { const lab = mol.atoms[i].lab; if (!lab) return; const c = labelCounts(lab); if (!c) { unknown.push(lab); return; } Object.keys(c).forEach(e => { counts[e] = (counts[e] || 0) + c[e]; }); });
        return { counts, unknown };
    }
    function formulaInfo(mol, idx) {
        const { counts, unknown } = countsOf(mol, idx), K = SIW.chem;
        if (!Object.keys(counts).length) return { formula: '', mw: null, unknown };
        const formula = K.hill(counts);
        let mw = null; try { mw = K.molarMass(counts); } catch (e) { mw = null; }
        return { formula, mw: Number.isFinite(mw) ? mw : null, unknown };
    }

    // ------------------------------------------------------------------ the sketcher
    class SchemeSketcher extends NS.Sketcher {
        constructor(canvas, hooks) {
            super(canvas, hooks);
            this.osel = new Set();
            this.mol.objs = [];
            this.undoStack = [this.snapshot()];
            this._real = this.ctx; this.ctx = this._proxy(this._real);
            canvas.addEventListener('dblclick', e => {
                const [px, py] = this._pt(e), ai = this.hitAtom(px, py); if (ai >= 0 && this.tool !== 'lasso') { this.editAtomText(ai); return; }
                const k = this.hitObj(px, py); if (k < 0) return; const o = this.O()[k];
                if (o.t === 'text') this.editText(k);
                else if (o.t === 'bracket') this._editor('input', this.sx(o.x2) + 4, this.sy(o.y2) - 6, o.lab || '', 13, v => { if (v === null) { this.draw(); return; } v = v.trim().slice(0, 12); if (v) o.lab = v; else delete o.lab; this.commit('text'); });
                else if (o.t === 'tlc' || o.t === 'table') this.editObj(k);
                else if (o.t === 'orb') { o.ang = (o.ang || 0) + Math.PI / 4; this.commit('rotate'); }
                else if (o.t === 'arrow' && /^(curve|fish)$/.test(o.k)) { o.bend = -(Number.isFinite(o.bend) ? o.bend : 0.35); this.commit('flip'); }
            });
        }
        O() { if (!this.mol.objs) this.mol.objs = []; return this.mol.objs; }
        _fills() { if (!this.mol.fills) this.mol.fills = []; return this.mol.fills; }
        /** The smallest ring (atom indices) whose polygon contains model point (mx, my), or null. */
        _ringAtPoint(mx, my) {
            let G; try { G = C.buildGraph(this.mol); } catch (e) { return null; }
            const rings = (G.rings || []).slice().sort((a, b) => a.length - b.length);
            for (const r of rings) {
                const pts = r.map(i => [this.mol.atoms[i].x, this.mol.atoms[i].y]);
                let inside = false;
                for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1]; if (((yi > my) !== (yj > my)) && (mx < (xj - xi) * (my - yi) / (yj - yi) + xi)) inside = !inside; }
                if (inside) return r.slice();
            }
            return null;
        }
        removeAtom(i) {
            if (this.mol.fills) this.mol.fills = this.mol.fills.filter(f => !f.ring.includes(i)).map(f => ({ ring: f.ring.map(k => k > i ? k - 1 : k), col: f.col }));
            super.removeAtom(i);
        }
        /** Labels and text at print size (10 pt on a 14.4 pt bond, as in ChemDraw), on screen and in the picture. */
        fsPrint() { return ratioOf(this.mol.style) * this.scale; }
        _lw() { const st = this.mol.style; return (st && st.lw) || 0.75; }
        _bond() { const st = this.mol.style; return (st && st.bond) || PT_PER_UNIT; }
        /** Points (of the document) to screen pixels. */
        _pt2px(v) { return v * this.scale / this._bond(); }
        _st(k, d) { const st = this.mol.style; return st && st[k] !== undefined ? st[k] : d; }
        /** Drawn as it prints: in the picture, and on the white page of the scheme window. */
        _print() { return !!(this.exporting || this.paper); }
        /**
         * The Builder's drawing code is used as it is, through this context: its atom labels are scaled to print size,
         * and in the picture its lines are print lines on white paper without the dot grid.
         */
        _proxy(real) {
            const me = this;
            return new Proxy(real, {
                get(t, p) {
                    if (p === 'fillRect' && me._print()) return (x, y, w, h) => { const f = t.fillStyle; if (f === GRID.light) return; if (f === BG.light) { if (me._skipBg) return; t.fillStyle = '#ffffff'; t.fillRect(x, y, w, h); t.fillStyle = f; me._afterBg && me._afterBg(); return; } t.fillRect(x, y, w, h); };
                    const v = t[p]; return typeof v === 'function' ? v.bind(t) : v;
                },
                set(t, p, v) {
                    if (p === 'lineWidth') t.lineWidth = me._print() ? Math.max(0.8, v * (me._lw() * me.scale / me._bond()) / 2) : v;
                    else if (p === 'font') {
                        const k = me.fsPrint() / Math.max(12, Math.min(19, me.scale * 0.38));
                        let f = String(v).replace(/([\d.]+)px/, (x, n) => (Number(n) * k).toFixed(2) + 'px');
                        if (me._print()) f = f.replace(/^600 /, (me._curBold ? 700 : 400) + ' ').replace(/Inter, system-ui, sans-serif/, 'Arial, Helvetica, sans-serif');
                        t.font = f;
                    }
                    else t[p] = v;
                    return true;
                }
            });
        }
        setMol(mol, opts) { const m = clone(mol || { atoms: [], bonds: [] }); m.objs = m.objs || []; this.osel = new Set(); super.setMol(m, opts); }
        clear() { if (!this.mol.atoms.length && !this.O().length) return; this.mol = { atoms: [], bonds: [], objs: [] }; this.hover = null; this.osel = new Set(); this.sel = new Set(); this._selChanged(); this.commit('clear'); }
        changed(label) {
            if (label === 'colour') label = 'move';   // keep the selection while trying colours
            if (!['move', 'sel', 'paste', 'flip', 'rotate'].includes(label) && this.osel && this.osel.size) { this.osel = new Set(); this._selChanged(); }
            super.changed(label);
        }
        _selChanged() { if (!this.osel) this.osel = new Set(); if (this.hooks.onSelect) this.hooks.onSelect(this.sel.size, this.osel.size); }
        clearSel() { this.osel = new Set(); this.setSel(new Set()); }
        selectAll() { this.osel = new Set(this.O().map((o, i) => i)); super.selectAll(); }

        // -------------------------------------------------------- geometry of objects
        textSize(o) { return (o.size || 1) * this.fsPrint(); }
        _font(fs, o) { const f = o && FONTS.includes(o.f) ? `"${o.f}", ` : ''; return `${o && o.i ? 'italic ' : ''}${o && o.b ? '700 ' : ''}${fs}px ${f}Arial, Helvetica, sans-serif`; }
        /** Lines of a text with their runs and widths (px), for drawing and hit testing. */
        _layout(o) {
            const ctx = this._real, fs = this.textSize(o);
            const lines = String(o.s || '').split('\n').map(line => {
                const rs = runs(line, o.raw); let w = 0;
                rs.forEach(r => { ctx.font = this._font(r.k ? fs * 0.7 : fs, { b: r.b || (o && o.b), i: r.i, f: o && o.f }); r.w = ctx.measureText(r.t).width; w += r.w; });
                return { rs, w };
            });
            lines.forEach(l => { l.adv = fs * (l.rs.some(r => r.k === 'sup') ? 1.45 : 1.15); });
            return { lines, fs, w: Math.max(0, ...lines.map(l => l.w)), lh: fs * 1.15 };
        }
        objBox(o) {
            if (o.t === 'curve') { const xs = o.pts.map(q => this.sx(q[0])), ys = o.pts.map(q => this.sy(q[1])); return [Math.min(...xs) - 5, Math.min(...ys) - 5, Math.max(...xs) + 5, Math.max(...ys) + 5]; }
            if (o.t === 'orb') { const r = (o.size || 1) * this.scale * 0.75; return [this.sx(o.x) - r, this.sy(o.y) - r, this.sx(o.x) + r, this.sy(o.y) + r]; }
            if (o.t === 'tlc') { const b = [this.sx(o.x1), this.sy(o.y1), this.sx(o.x2), this.sy(o.y2)]; return [b[0] - 4, b[1] - 4, b[2] + 4, b[3] + this.fsPrint() * 1.6]; }
            if (o.t === 'cut') { const xs = [this.sx(o.x1), this.sx(o.x2)], ys = [this.sy(o.y1), this.sy(o.y2)]; return [Math.min(...xs) - 6, Math.min(...ys) - 6, Math.max(...xs) + 6, Math.max(...ys) + 6]; }
            if (TWO.includes(o.t) && o.t !== 'arrow') { const x1 = this.sx(Math.min(o.x1, o.x2)), y1 = this.sy(Math.min(o.y1, o.y2)), x2 = this.sx(Math.max(o.x1, o.x2)), y2 = this.sy(Math.max(o.y1, o.y2)); return [x1 - 4, y1 - 4, x2 + 4, y2 + 4]; }
            if (o.t === 'arrow' && /^(curve|fish)$/.test(o.k)) { const P = this._curvePts(o); const xs = P.map(q => q[0]), ys = P.map(q => q[1]); return [Math.min(...xs) - 6, Math.min(...ys) - 6, Math.max(...xs) + 6, Math.max(...ys) + 6]; }
            if (o.t === 'arrow') { const x1 = this.sx(o.x1), y1 = this.sy(o.y1), x2 = this.sx(o.x2), y2 = this.sy(o.y2); return [Math.min(x1, x2) - 6, Math.min(y1, y2) - 6, Math.max(x1, x2) + 6, Math.max(y1, y2) + 6]; }
            if (o.t === 'plus') { const r = this.scale * 0.3; return [this.sx(o.x) - r, this.sy(o.y) - r, this.sx(o.x) + r, this.sy(o.y) + r]; }
            const L = this._layout(o), x = this.sx(o.x), y = this.sy(o.y), x0 = o.al === 'l' ? x : o.al === 'r' ? x - L.w : x - L.w / 2;
            return [x0 - 2, y - L.fs * 0.85, x0 + L.w + 2, y - L.fs * 0.85 + L.lh * L.lines.length + 2];
        }
        objCentre(o) { if (o.t === 'curve') { const n = o.pts.length; return [o.pts.reduce((q, p2) => q + p2[0], 0) / n, o.pts.reduce((q, p2) => q + p2[1], 0) / n]; } if (TWO.includes(o.t)) return [(o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2]; return [o.x, o.y]; }
        /** Screen points along a curved arrow (a quadratic curve bent by o.bend × length to the left of tail → head). */
        _curvePts(o) {
            const x1 = this.sx(o.x1), y1 = this.sy(o.y1), x2 = this.sx(o.x2), y2 = this.sy(o.y2), L = Math.hypot(x2 - x1, y2 - y1) || 1;
            const b = (Number.isFinite(o.bend) ? o.bend : 0.35) * L, cx = (x1 + x2) / 2 + (y2 - y1) / L * b, cy = (y1 + y2) / 2 - (x2 - x1) / L * b;
            const P = []; for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t; P.push([u * u * x1 + 2 * u * t * cx + t * t * x2, u * u * y1 + 2 * u * t * cy + t * t * y2]); }
            P.c = [cx, cy]; return P;
        }
        hitObj(px, py) {
            const O = this.O();
            for (let k = O.length - 1; k >= 0; k--) {
                const o = O[k];
                if (o.t === 'curve') { for (let i = 1; i < o.pts.length; i++) { if (segDist(px, py, [this.sx(o.pts[i - 1][0]), this.sy(o.pts[i - 1][1])], [this.sx(o.pts[i][0]), this.sy(o.pts[i][1])]) < 6) return k; } continue; }
                if (o.t === 'cut') { if (segDist(px, py, [this.sx(o.x1), this.sy(o.y1)], [this.sx(o.x2), this.sy(o.y2)]) < 7) return k; continue; }
                if (o.t === 'arrow' || o.t === 'bracket' || o.t === 'box') {
                    // near the line itself (a box or brackets around a structure must not hide its bonds)
                    let P;
                    if (o.t === 'arrow') P = /^(curve|fish)$/.test(o.k) ? this._curvePts(o) : [[this.sx(o.x1), this.sy(o.y1)], [this.sx(o.x2), this.sy(o.y2)]];
                    else { const b = this.objBox(o); P = o.t === 'box' ? [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]] : null; if (!P) { if (py >= b[1] && py <= b[3] && (Math.abs(px - b[0] - 4) < 9 || Math.abs(px - b[2] + 4) < 9)) return k; continue; } }
                    for (let i = 1; i < P.length; i++) { if (segDist(px, py, P[i - 1], P[i]) < 7) return k; }
                } else { const b = this.objBox(o); if (px >= b[0] && px <= b[2] && py >= b[1] && py <= b[3]) return k; }
            }
            return -1;
        }
        _moveObj(o, dx, dy) { if (o.t === 'curve') { o.pts.forEach(q => { q[0] += dx; q[1] += dy; }); return; } if (TWO.includes(o.t)) { o.x1 += dx; o.y1 += dy; o.x2 += dx; o.y2 += dy; } else { o.x += dx; o.y += dy; } }
        _xfObj(o, f) {   // f maps a model point; text and plus signs stay upright
            if (o.t === 'curve') o.pts = o.pts.map(q => f(q[0], q[1]));
            else if (o.t === 'arrow' || o.t === 'cut') { [o.x1, o.y1] = f(o.x1, o.y1); [o.x2, o.y2] = f(o.x2, o.y2); }
            else if (o.t === 'orb') { const q = f(o.x + Math.cos(o.ang || 0), o.y + Math.sin(o.ang || 0)); [o.x, o.y] = f(o.x, o.y); o.ang = Math.atan2(q[1] - o.y, q[0] - o.x); }
            else if (TWO.includes(o.t)) { const c = [(o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2], n = f(c[0], c[1]); this._moveObj(o, n[0] - c[0], n[1] - c[1]); }   // boxes stay upright
            else { [o.x, o.y] = f(o.x, o.y); }
        }

        // -------------------------------------------------------- selection of atoms and objects together
        _selCentre() {
            const pts = []; this.sel.forEach(i => { const a = this.mol.atoms[i]; if (a) pts.push([a.x, a.y]); });
            this.osel.forEach(k => { const o = this.O()[k]; if (o) pts.push(this.objCentre(o)); });
            if (!pts.length) return [0, 0];
            return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
        }
        hasSel() { return this.sel.size + (this.osel ? this.osel.size : 0) > 0; }
        rotateSel(deg) {
            if (!this.hasSel()) return;
            const [cx, cy] = this._selCentre(), c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
            const f = (x, y) => { const dx = x - cx, dy = y - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; };
            this.sel.forEach(i => { const a = this.mol.atoms[i]; [a.x, a.y] = f(a.x, a.y); });
            this.osel.forEach(k => this._xfObj(this.O()[k], f));
            this.commit('rotate');
        }
        flipSel(axis) {
            if (!this.hasSel()) return;
            const [cx, cy] = this._selCentre(), f = (x, y) => axis === 'h' ? [2 * cx - x, y] : [x, 2 * cy - y];
            this.sel.forEach(i => { const a = this.mol.atoms[i]; [a.x, a.y] = f(a.x, a.y); });
            this.mol.bonds.forEach(b => { if (b.stereo && this.sel.has(b.a) && this.sel.has(b.b)) b.stereo = -b.stereo; });
            this.osel.forEach(k => this._xfObj(this.O()[k], f));
            this.commit('flip');
        }
        deleteSel() {
            if (!this.hasSel()) return false;
            const O = this.O(); Array.from(this.osel).sort((p, q) => q - p).forEach(k => O.splice(k, 1)); this.osel = new Set();
            if (this.sel.size) return super.deleteSel();
            this._selChanged(); this.commit('erase'); return true;
        }
        /** The selected part (atoms with their bonds, labels and colours, and objects) as a separate drawing. */
        part(all) {
            const ids = all ? this.mol.atoms.map((a, i) => i) : Array.from(this.sel).sort((p, q) => p - q), map = new Map(ids.map((v, k) => [v, k]));
            return {
                atoms: ids.map(i => clone(this.mol.atoms[i])),
                bonds: this.mol.bonds.filter(b => map.has(b.a) && map.has(b.b)).map(b => Object.assign(clone(b), { a: map.get(b.a), b: map.get(b.b) })),
                objs: (all ? this.O() : Array.from(this.osel).sort((p, q) => p - q).map(k => this.O()[k])).map(clone),
                style: this.mol.style ? clone(this.mol.style) : undefined
            };
        }
        /** Adds a drawing (atoms, bonds, objects; model units) at an offset; it becomes the selection. */
        _add(m, dx, dy) {
            const base = this.mol.atoms.length, ob = this.O().length;
            m.atoms.forEach(a => this.mol.atoms.push(Object.assign(clone(a), { x: a.x + dx, y: a.y + dy, charge: a.charge || 0, radical: a.radical || 0 })));
            m.bonds.forEach(b => this.mol.bonds.push(Object.assign(clone(b), { a: b.a + base, b: b.b + base, stereo: b.stereo || 0 })));
            (m.objs || []).forEach(o => { const c = clone(o); this._moveObj(c, dx, dy); this.O().push(c); });
            this.sel = new Set(m.atoms.map((a, k) => base + k));
            this.osel = new Set((m.objs || []).map((o, k) => ob + k));
            this._selChanged();
        }
        duplicateSel(offset) { if (!this.hasSel()) return false; const off = offset === undefined ? 0.9 : offset; this._add(this.part(), off, off); this.commit('paste'); return true; }
        copySel() { if (!this.hasSel()) return false; this._clip = this.part(); NS.Sketcher.clip = { atoms: this._clip.atoms, bonds: this._clip.bonds }; return true; }
        paste() { const c = this._clip; if (!c || (!c.atoms.length && !c.objs.length)) return false; this._add(c, 0.9, 0.9); c.atoms.forEach(a => { a.x += 0.9; a.y += 0.9; }); c.objs.forEach(o => this._moveObj(o, 0.9, 0.9)); this.commit('paste'); return true; }
        /** A pasted or opened drawing goes beside what is drawn (or replaces an empty canvas). */
        addFragment(m) {
            m = Object.assign({ atoms: [], bonds: [], objs: [] }, clone(m));
            if (!this.mol.atoms.length && !this.O().length) { this.setMol(m, { keepHistory: true }); return; }
            if (!this.mol.style && m.style) this.mol.style = m.style;
            const A = this.extent(), P = extentOf(m);
            this._add(m, A[2] + 1.8 - P[0], (A[1] + A[3]) / 2 - (P[1] + P[3]) / 2);
            this.fit(); this.commit('paste'); this.draw();
        }
        setColour(col) {
            if (!this.hasSel()) return false;
            const set = (o, k) => { if (col) o[k] = col; else delete o[k]; };
            this.sel.forEach(i => set(this.mol.atoms[i], 'col'));
            this.mol.bonds.forEach(b => { if (this.sel.has(b.a) && this.sel.has(b.b)) set(b, 'col'); });
            this.osel.forEach(k => set(this.O()[k], 'col'));
            this.commit('colour'); return true;
        }

        // -------------------------------------------------------- view
        /** [x0, y0, x1, y1] of everything drawn, in model units (labels and text included, roughly). */
        extent() { return extentOf(this.mol); }
        fit() {
            if (!this.mol.atoms.length && !this.O().length) { super.fit(); return; }
            const [x0, y0, x1, y1] = this.extent(), w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
            this.scale = Math.max(14, Math.min(58, Math.min((this.W - 60) / w, (this.H - 60) / h)));
            this.ox = this.W / 2 - ((x0 + x1) / 2) * this.scale; this.oy = this.H / 2 - ((y0 + y1) / 2) * this.scale; this.fitted = true;
        }

        // -------------------------------------------------------- pointer
        /** The selection's box on screen (for the scale handles), or null. */
        _selBox() {
            if (this.tool !== 'lasso' || !this.hasSel() || this.exporting) return null;
            if (this._loneArrow() >= 0) return null;   // a lone arrow uses end handles, not a scale box
            let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
            this.sel.forEach(i => { const a = this.mol.atoms[i]; x0 = Math.min(x0, this.sx(a.x)); x1 = Math.max(x1, this.sx(a.x)); y0 = Math.min(y0, this.sy(a.y)); y1 = Math.max(y1, this.sy(a.y)); });
            this.osel.forEach(k => { const b = this.objBox(this.O()[k]); x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[2]); y0 = Math.min(y0, b[1]); y1 = Math.max(y1, b[3]); });
            return x0 > x1 ? null : [x0 - 10, y0 - 10, x1 + 10, y1 + 10];
        }
        _handle() {
            if (this.tool !== 'lasso' || !this.hasSel() || this.exporting || this._loneArrow() >= 0) return null;
            let x0 = 1e9, y0 = 1e9, x1 = -1e9;
            this.sel.forEach(i => { const a = this.mol.atoms[i]; x0 = Math.min(x0, this.sx(a.x)); x1 = Math.max(x1, this.sx(a.x)); y0 = Math.min(y0, this.sy(a.y)); });
            this.osel.forEach(k => { const b = this.objBox(this.O()[k]); x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[2]); y0 = Math.min(y0, b[1]); });
            return [(x0 + x1) / 2, y0 - 34];
        }
        /** The one selected arrow or line, when exactly that is selected (for the end handles). */
        _loneArrow() {
            if (this.sel.size || this.osel.size !== 1) return -1;
            const k = Array.from(this.osel)[0], o = this.O()[k];
            return o && o.t === 'arrow' ? k : -1;
        }
        _down(e) {
            const [px, py] = this._pt(e);
            if (e.button !== 0 || e.altKey) { super._down(e); return; }
            this.cv.focus();
            // ChemDraw: grab the head or tail of a selected arrow to re-aim or lengthen it; the mid handle bends a curved arrow
            const la = this._loneArrow();
            if (la >= 0 && this.tool === 'lasso') {
                const o = this.O()[la], ends = [['tail', o.x1, o.y1], ['head', o.x2, o.y2]];
                const curved = /^(curve|fish)$/.test(o.k);
                for (const [which, mx, my] of ends) { if (Math.hypot(px - this.sx(mx), py - this.sy(my)) < 9) { this.drag = { kind: 'arrowend', k: la, which }; this.cv.setPointerCapture(e.pointerId); return; } }
                if (curved) { const L = Math.hypot(o.x2 - o.x1, o.y2 - o.y1) || 1, b = (Number.isFinite(o.bend) ? o.bend : 0.35) * L, bx = (o.x1 + o.x2) / 2 + (o.y2 - o.y1) / L * b, by = (o.y1 + o.y2) / 2 - (o.x2 - o.x1) / L * b; if (Math.hypot(px - this.sx(bx), py - this.sy(by)) < 9) { this.drag = { kind: 'arrowbend', k: la }; this.cv.setPointerCapture(e.pointerId); return; } }
            }
            const sb = this._selBox();
            if (sb) {
                const corners = [[sb[0], sb[1]], [sb[2], sb[1]], [sb[0], sb[3]], [sb[2], sb[3]]], hit = corners.find(q => Math.abs(px - q[0]) < 7 && Math.abs(py - q[1]) < 7);
                if (hit) {
                    const c = this._selCentre();
                    this.drag = { kind: 'scale', px, py, c, cs: [this.sx(c[0]), this.sy(c[1])], atoms: Array.from(this.sel).map(i => [i, this.mol.atoms[i].x, this.mol.atoms[i].y]), objs: Array.from(this.osel).map(k => [k, clone(this.O()[k])]) };
                    this.cv.setPointerCapture(e.pointerId); return;
                }
            }
            const hd = this._handle();
            if (hd && Math.hypot(px - hd[0], py - hd[1]) < 9) {
                const c = this._selCentre();
                this.drag = { kind: 'rot', c, a0: Math.atan2(py - this.sy(c[1]), px - this.sx(c[0])), atoms: Array.from(this.sel).map(i => [i, this.mol.atoms[i].x, this.mol.atoms[i].y]), objs: Array.from(this.osel).map(k => [k, clone(this.O()[k])]), deg: 0 };
                this.cv.setPointerCapture(e.pointerId); return;
            }
            const t = this.tool, ai = this.hitAtom(px, py), oi = ai < 0 ? this.hitObj(px, py) : -1;
            if (t === 'pen') { this.drag = { kind: 'pen', pts: [[this.mx(px), this.my(py)]] }; this.cv.setPointerCapture(e.pointerId); return; }
            if (t === 'glab') { const v = this.glab || 'R'; if (ai >= 0) { const a = this.mol.atoms[ai]; if (this.neighbours(ai).length > 1) { if (this.hooks.say) this.hooks.say('A generic label goes on a bond end.', true); return; } a.lab = v; a.el = 'C'; a.charge = 0; this.commit('label'); } else { this.addAtom('C', this.mx(px), this.my(py)); this.mol.atoms[this.mol.atoms.length - 1].lab = v; this.commit('label'); } return; }
            if (t === 'orb') { const o = { t: 'orb', x: ai >= 0 ? this.mol.atoms[ai].x : this.mx(px), y: ai >= 0 ? this.mol.atoms[ai].y : this.my(py), k: this.orbKind || 'p', ang: -Math.PI / 2 }; this.O().push(o); this.commit('orbital'); return; }
            if (t === 'map') { if (ai >= 0) { const a = this.mol.atoms[ai]; if (e.shiftKey || a.map) delete a.map; else { const used = new Set(this.mol.atoms.map(x => x.map).filter(Boolean)); let n = 1; while (used.has(n)) n++; a.map = n; } this.commit('charge'); } return; }
            if (t === 'frag') { const bj = ai < 0 ? this.hitBond(px, py) : -1; if (bj >= 0) this.cutBond(bj); return; }
            if (t === 'hilite') {
                const col = this.hiliteCol || '#fde047', bj = ai < 0 ? this.hitBond(px, py) : -1;
                if (ai >= 0) { const a = this.mol.atoms[ai]; a.hl = (a.hl === col) ? undefined : col; if (!a.hl) delete a.hl; this.commit('colour'); }
                else if (bj >= 0) { const b = this.mol.bonds[bj]; b.hl = (b.hl === col) ? undefined : col; if (!b.hl) delete b.hl; this.commit('colour'); }
                return;
            }
            if (t === 'erase' && this._fills().length && ai < 0 && this.hitBond(px, py) < 0) {
                const ring = this._ringAtPoint(this.mx(px), this.my(py));
                if (ring) { const key = ring.slice().sort((a2, b2) => a2 - b2).join(','), fills = this._fills(), at = fills.findIndex(f => f.ring.slice().sort((a2, b2) => a2 - b2).join(',') === key); if (at >= 0) { fills.splice(at, 1); this.commit('erase'); return; } }
            }
            if (t === 'rfill') {
                const ring = this._ringAtPoint(this.mx(px), this.my(py));
                if (!ring) { if (this.hooks.say) this.hooks.say('Click inside a ring to fill it.', true); return; }
                const key = ring.slice().sort((a2, b2) => a2 - b2).join(','), fills = this._fills();
                const at = fills.findIndex(f => f.ring.slice().sort((a2, b2) => a2 - b2).join(',') === key);
                if (at >= 0) fills.splice(at, 1); else fills.push({ ring, col: this.fillCol || '#bfdbfe' });
                this.commit('colour'); return;
            }
            if (t === 'arrow' || t === 'bracket' || t === 'box' || t === 'tlc' || t === 'table') { this.drag = { kind: t, px, py, cur: [px, py] }; this.cv.setPointerCapture(e.pointerId); return; }
            if (t === 'chain') { this.drag = { kind: 'chain', from: ai, px: ai >= 0 ? this.sx(this.mol.atoms[ai].x) : px, py: ai >= 0 ? this.sy(this.mol.atoms[ai].y) : py, cur: [px, py] }; this.cv.setPointerCapture(e.pointerId); return; }
            if (t === 'tpl') { const m = this.hooks.template && this.hooks.template(); if (m && m.atoms.length) { const [x0, y0, x1, y1] = extentOf(m); this._add(m, this.mx(px) - (x0 + x1) / 2, this.my(py) - (y0 + y1) / 2); this.commit('paste'); } return; }
            if (t === 'lp') { if (ai >= 0) { const a = this.mol.atoms[ai]; a.lp = ((a.lp || 0) + (e.shiftKey ? 3 : 1)) % 4; if (!a.lp) delete a.lp; this.commit('charge'); } return; }
            if (t === 'bstyle') {
                const bj = ai < 0 ? this.hitBond(px, py) : -1;
                if (bj >= 0) { const b = this.mol.bonds[bj], k = this.bondStyle || 'bold'; if (k === 'plain' || b.disp === k) delete b.disp; else { b.disp = k; b.order = 1; b.stereo = 0; } this.commit('bond'); return; }
                this._pendDisp = { k: this.bondStyle || 'bold', n: this.mol.bonds.length }; this.tool = 'bond'; super._down(e); this.tool = 'bstyle'; this._pendTool = true;
                return;
            }
            if (t === 'plus') { if (oi < 0) { this.O().push({ t: 'plus', x: this.mx(px), y: this.my(py) }); this.commit('plus'); } return; }
            if (t === 'text') { if (ai >= 0) this.editAtomText(ai); else if (oi >= 0 && this.O()[oi].t === 'text') this.editText(oi); else this.newText(this.mx(px), this.my(py)); return; }
            if (t === 'label') { if (ai >= 0) this.editLabel(ai); else if (this.hooks.say) this.hooks.say('Click the end of a bond (an atom) to write a group on it.', true); return; }
            if (oi >= 0) {
                if (t === 'erase') { this.O().splice(oi, 1); this.osel = new Set(); this.commit('erase'); return; }
                if (t === 'lasso' && !this.osel.has(oi) && !e.shiftKey) { this.sel = new Set(); this.osel = new Set([oi]); this._selChanged(); this._expandGroups(); }
                else if (t === 'lasso' && e.shiftKey) { if (this.osel.has(oi)) this.osel.delete(oi); else this.osel.add(oi); this._selChanged(); this.draw(); return; }
                const moveAll = t === 'lasso' && this.osel.has(oi);
                this.drag = { kind: 'moveObj', px, py, moved: false, objs: (moveAll ? Array.from(this.osel) : [oi]).map(k => [k, clone(this.O()[k])]), atoms: moveAll ? Array.from(this.sel).map(i => [i, this.mol.atoms[i].x, this.mol.atoms[i].y]) : [] };
                this.cv.setPointerCapture(e.pointerId); this.draw(); return;
            }
            super._down(e);
            if (this.drag && this.drag.kind === 'moveSel') this.drag.objs = Array.from(this.osel).map(k => [k, clone(this.O()[k])]);
        }
        _move(e) {
            const d = this.drag, [px, py] = this._pt(e);
            if (d && (d.kind === 'arrow' || d.kind === 'bracket' || d.kind === 'box' || d.kind === 'chain' || d.kind === 'tlc' || d.kind === 'table')) { d.cur = [px, py]; d.shift = e.shiftKey; this.draw(); return; }
            if (d && d.kind === 'rot') {
                let deg = (Math.atan2(py - this.sy(d.c[1]), px - this.sx(d.c[0])) - d.a0) / RAD;
                if (e.shiftKey) deg = Math.round(deg / 15) * 15;
                d.deg = deg;
                const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), f = (x, y) => { const dx = x - d.c[0], dy = y - d.c[1]; return [d.c[0] + dx * c - dy * s, d.c[1] + dx * s + dy * c]; };
                d.atoms.forEach(([i, x, y]) => { const a = this.mol.atoms[i]; [a.x, a.y] = f(x, y); });
                d.objs.forEach(([k, o0]) => { const o = clone(o0); this._xfObj(o, f); this.O()[k] = o; });
                this.info = null; this.draw(); return;
            }
            if (d && d.kind === 'moveObj') {
                if (Math.hypot(px - d.px, py - d.py) > 3) d.moved = true;
                if (d.moved) {
                    const dx = (px - d.px) / this.scale, dy = (py - d.py) / this.scale;
                    d.objs.forEach(([k, o0]) => { const o = clone(o0); this._moveObj(o, dx, dy); this.O()[k] = o; });
                    d.atoms.forEach(([i, x, y]) => { this.mol.atoms[i].x = x + dx; this.mol.atoms[i].y = y + dy; });
                    this.info = null; this.draw();
                }
                return;
            }
            if (d && d.kind === 'arrowend') {
                const o = this.O()[d.k]; let mx = this.mx(px), my = this.my(py);
                if (!e.shiftKey) { const ox = d.which === 'head' ? o.x1 : o.x2, oy = d.which === 'head' ? o.y1 : o.y2, ang = Math.round(Math.atan2(my - oy, mx - ox) / (15 * RAD)) * 15 * RAD, L = Math.hypot(mx - ox, my - oy); mx = ox + Math.cos(ang) * L; my = oy + Math.sin(ang) * L; }
                if (d.which === 'head') { o.x2 = mx; o.y2 = my; } else { o.x1 = mx; o.y1 = my; }
                this.draw(); return;
            }
            if (d && d.kind === 'arrowbend') {
                const o = this.O()[d.k], L = Math.hypot(o.x2 - o.x1, o.y2 - o.y1) || 1, nx = (o.y2 - o.y1) / L, ny = -(o.x2 - o.x1) / L;
                let bend = ((this.mx(px) - (o.x1 + o.x2) / 2) * nx + (this.my(py) - (o.y1 + o.y2) / 2) * ny) / L;
                o.bend = Math.max(-1.5, Math.min(1.5, Math.round(bend * 100) / 100)); this.draw(); return;
            }
            if (d && d.kind === 'pen') { const q = [this.mx(px), this.my(py)], l = d.pts[d.pts.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.12) d.pts.push(q); this.draw(); return; }
            if (d && d.kind === 'lasso' && this.marq) { d.pts = [[d.px, d.py], [px, d.py], [px, py], [d.px, py]]; this.draw(); return; }
            if (d && d.kind === 'scale') {
                const f = Math.max(0.1, Math.hypot(px - d.cs[0], py - d.cs[1]) / (Math.hypot(d.px - d.cs[0], d.py - d.cs[1]) || 1)), g = (x, y) => [d.c[0] + (x - d.c[0]) * f, d.c[1] + (y - d.c[1]) * f];
                d.atoms.forEach(([i, x, y]) => { [this.mol.atoms[i].x, this.mol.atoms[i].y] = g(x, y); });
                d.objs.forEach(([k, o0]) => { const o = clone(o0); if (TWO.includes(o.t)) { [o.x1, o.y1] = g(o.x1, o.y1); [o.x2, o.y2] = g(o.x2, o.y2); } else [o.x, o.y] = g(o.x, o.y); this.O()[k] = o; });
                d.f = f; this.info = null; this.draw(); return;
            }
            super._move(e);
            if (!d && this.hover) { if (this.hover.atom !== undefined && (this.hot !== this.hover.atom || this._keyMoved)) { this.hot = this.hover.atom; this._keyMoved = false; } else if (this.hover.bond !== undefined && this._keyMoved) this._keyMoved = false; }
            if (d && d.kind === 'moveSel' && d.moved && d.objs) {
                const dx = (px - d.px) / this.scale, dy = (py - d.py) / this.scale;
                d.objs.forEach(([k, o0]) => { const o = clone(o0); this._moveObj(o, dx, dy); this.O()[k] = o; });
                this.draw();
            }
        }
        _up(e) {
            const d = this.drag;
            if (d && (d.kind === 'arrowend' || d.kind === 'arrowbend')) { this.drag = null; try { this.cv.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ } this.commit('move'); return; }
            if (d && d.kind === 'pen') { this.drag = null; try { this.cv.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ } if (d.pts.length > 2) { this.O().push(Object.assign({ t: 'curve', pts: d.pts.slice(0, 400).map(q => [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000]) }, this.penDash ? { dash: true } : {})); this.commit('curve'); } else this.draw(); return; }
            if (d && d.kind === 'scale') { this.drag = null; try { this.cv.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ } if (d.f && d.f !== 1) this.commit('rotate'); else this.draw(); return; }
            if (d && (d.kind === 'arrow' || d.kind === 'rot' || d.kind === 'moveObj' || d.kind === 'bracket' || d.kind === 'box' || d.kind === 'chain' || d.kind === 'tlc' || d.kind === 'table')) {
                this.drag = null; try { this.cv.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ }
                if (d.kind === 'arrow') {
                    const x0 = this.mx(d.px), y0 = this.my(d.py); let x1 = this.mx(d.cur[0]), y1 = this.my(d.cur[1]);
                    let L = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
                    if (L < 0.6) { L = 3; ang = 0; } else if (!e.shiftKey) ang = Math.round(ang / (15 * RAD)) * 15 * RAD;
                    x1 = x0 + Math.cos(ang) * L; y1 = y0 + Math.sin(ang) * L;
                    const o = { t: 'arrow', x1: x0, y1: y0, x2: x1, y2: y1 }, k = this.arrowKind || 'full';
                    if (k !== 'full') o.k = k; if (/^(curve|fish)$/.test(k)) o.bend = e.shiftKey ? -0.35 : 0.35;
                    this.O().push(o); this.commit('arrow');
                } else if (d.kind === 'bracket' || d.kind === 'box' || d.kind === 'tlc' || d.kind === 'table') {
                    let x0 = this.mx(d.px), y0 = this.my(d.py), x1 = this.mx(d.cur[0]), y1 = this.my(d.cur[1]);
                    if (Math.abs(x1 - x0) < 0.3 || Math.abs(y1 - y0) < 0.3) { x1 = x0 + (d.kind === 'tlc' ? 3 : d.kind === 'table' ? 6 : 3); y1 = y0 + (d.kind === 'tlc' ? 4.5 : d.kind === 'table' ? 2.4 : 2); }
                    const o = { t: d.kind, x1: Math.min(x0, x1), y1: Math.min(y0, y1), x2: Math.max(x0, x1), y2: Math.max(y0, y1) };
                    if (d.kind === 'tlc') o.lanes = [{ l: 'SM', s: [0.55] }, { l: 'Co', s: [0.55, 0.3] }, { l: 'Rxn', s: [0.3] }];
                    if (d.kind === 'table') o.rows = [['Entry', 'Conditions', 'Yield (%)'], ['1', '', ''], ['2', '', '']];
                    if (d.kind === 'box' && this.boxKind === 'oval') o.oval = true;
                    if (d.kind === 'bracket' && this.bracketKind === 'rd') o.k = 'rd';
                    if (d.kind === 'box' && this.boxKind === 'dash') o.dash = true;
                    if (d.kind === 'tlc' || d.kind === 'table') { this.O().push(o); this.commit(d.kind); this.editObj(this.O().length - 1); return; }
                    this.O().push(o); this.commit(d.kind);
                } else if (d.kind === 'chain') {
                    const P = this._chainPts(d); if (P.length < 2) { this.draw(); return; }
                    let prev = d.from;
                    P.forEach((q, k) => {
                        if (k === 0 && prev >= 0) return;
                        const tgt = k === P.length - 1 ? this.hitAtom(this.sx(q[0]), this.sy(q[1]), 8) : -1;
                        const id = tgt >= 0 ? tgt : this.addAtom('C', q[0], q[1]);
                        if (prev >= 0 && prev !== id) this.addBond(prev, id, 1, 0);
                        prev = id;
                    });
                    this.commit('bond');
                } else if (d.kind === 'rot') { if (d.deg) this.commit('rotate'); else this.draw(); }
                else { if (d.moved) this.commit('move'); else this.draw(); }
                return;
            }
            if (d && d.kind === 'lasso') {
                const next = d.add ? new Set(this.osel) : new Set();
                const span = d.pts.length > 3 ? Math.max(...d.pts.map(p => Math.hypot(p[0] - d.px, p[1] - d.py))) : 0;
                if (span > 8) this.O().forEach((o, k) => { const c = this.objCentre(o); if (this._polyHit(d.pts, this.sx(c[0]), this.sy(c[1]))) next.add(k); });
                this.osel = next;
            }
            if (d && d.kind === 'moveSel' && d.moved && d.objs && d.objs.length && !this.sel.size) { this.drag = null; this.commit('move'); return; }
            if (this._pendTool) this.tool = 'bond';
            // ChemDraw: a click on empty paper with a bond tool draws a bond (at 30°), not a lone atom
            if (d && d.kind === 'bond' && d.from < 0 && !d.moved && this.tool !== 'atom') {
                this.drag = null; try { this.cv.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ }
                const [order, stereo] = this._bondSpec(), x0 = this.mx(d.px), y0 = this.my(d.py);
                const a1 = this.addAtom('C', x0, y0), a2 = this.addAtom('C', x0 + Math.cos(-30 * RAD), y0 + Math.sin(-30 * RAD));
                this.addBond(a1, a2, order, stereo);
                if (this._pendTool) { this.tool = 'bstyle'; this._pendTool = false; const pd = this._pendDisp; this._pendDisp = null; if (pd) { const bd = this.mol.bonds[this.mol.bonds.length - 1]; bd.disp = pd.k; bd.order = 1; bd.stereo = 0; } }
                this.commit('bond'); this.draw(); return;
            }
            super._up(e);
            if (this._pendTool) {
                this.tool = 'bstyle'; this._pendTool = false;
                const pd = this._pendDisp; this._pendDisp = null;
                if (pd && this.mol.bonds.length > pd.n) { for (let k = pd.n; k < this.mol.bonds.length; k++) { this.mol.bonds[k].disp = pd.k; this.mol.bonds[k].order = 1; this.mol.bonds[k].stereo = 0; } this.undoStack.pop(); this.commit('bond'); }
            }
            if (d && d.kind === 'lasso') this._expandGroups();
        }
        /** The zigzag of a chain being dragged: model points, one bond = 1, 120°, as many bonds as the drag is long. */
        _chainPts(d) {
            const x0 = this.mx(d.px), y0 = this.my(d.py), x1 = this.mx(d.cur[0]), y1 = this.my(d.cur[1]), L = Math.hypot(x1 - x0, y1 - y0);
            const n = Math.min(40, Math.round(L / 0.866)); if (n < 1) return [];
            let ang = Math.atan2(y1 - y0, x1 - x0); ang = Math.round(ang / (30 * RAD)) * 30 * RAD;
            const chainA = (this.mol.style && this.mol.style.chain || 120) * RAD, half = (Math.PI - chainA) / 2;   // the zigzag half-angle from the chain angle
            const ux = Math.cos(ang), uy = Math.sin(ang), side = d.shift ? 1 : -1;
            const P = [[x0, y0]]; let px = x0, py = y0, dir = ang - half * side;
            for (let k = 1; k <= n; k++) { px += Math.cos(dir); py += Math.sin(dir); P.push([px, py]); dir = (k % 2 ? ang + half * side : ang - half * side); }
            return P;
        }
        /** Mass fragmentation: a cut across bond j with the formula and exact mass of each side (H as in the whole molecule). */
        cutBond(j) {
            const m = this.mol, b = m.bonds[j];
            const side = start => { const seen = new Set([start]), st = [start]; while (st.length) { const a = st.pop(); m.bonds.forEach((x, k) => { if (k === j) return; const o = x.a === a ? x.b : x.b === a ? x.a : -1; if (o >= 0 && !seen.has(o)) { seen.add(o); st.push(o); } }); } return seen; };
            const A = side(b.a), B = side(b.b);
            if (A.has(b.b)) { if (this.hooks.say) this.hooks.say('That bond is in a ring: a ring needs two cuts, which this tool does not make.', true); return false; }
            const whole = new Set([...A, ...B]), ids = Array.from(whole).sort((p, q) => p - q), map = new Map(ids.map((v, k) => [v, k]));
            const sub = { atoms: ids.map(i => ({ el: m.atoms[i].lab ? 'C' : m.atoms[i].el, x: m.atoms[i].x, y: m.atoms[i].y, charge: m.atoms[i].charge || 0, radical: m.atoms[i].radical || 0 })), bonds: m.bonds.filter(x => map.has(x.a) && map.has(x.b)).map(x => ({ a: map.get(x.a), b: map.get(x.b), order: x.order, stereo: 0 })) };
            const g = C.buildGraph(sub), K = SIW.chem;
            const part = set => {
                const c = {};
                g.atoms.forEach((a, k) => { const owner = a.heavy ? ids[k] : ids[a.parent]; if (!set.has(owner) || m.atoms[owner].lab) return; c[a.el] = (c[a.el] || 0) + 1; });
                set.forEach(i => { const l = m.atoms[i].lab && labelCounts(m.atoms[i].lab); if (l) Object.keys(l).forEach(e => { c[e] = (c[e] || 0) + l[e]; }); });
                let mass = null; try { mass = K.monoMass(c); } catch (e) { mass = null; }
                return Object.keys(c).length ? `${K.hill(c).replace(/(\d+)/g, '_{$1}')}\n${Number.isFinite(mass) ? mass.toFixed(4) : ''}` : '';
            };
            const P = m.atoms[b.a], Q = m.atoms[b.b], mx = (P.x + Q.x) / 2, my = (P.y + Q.y) / 2, L = Math.hypot(Q.x - P.x, Q.y - P.y) || 1, nx = -(Q.y - P.y) / L, ny = (Q.x - P.x) / L;
            const ux = (Q.x - P.x) / L, uy = (Q.y - P.y) / L;
            // the first label goes on side A (towards atom a), the second on side B
            // the cut line and the two labels (ordinary text, grouped with the line: Ungroup to move a label on its own)
            const grp = 'g' + Date.now().toString(36).slice(-6) + Math.floor(Math.random() * 1e3);
            const x1 = mx + nx * 0.9, y1 = my + ny * 0.9, x2 = mx - nx * 0.9, y2 = my - ny * 0.9;
            this.O().push({ t: 'cut', x1, y1, x2, y2, ux, uy, g: grp });
            [[part(A), x1, y1, -1], [part(B), x2, y2, 1]].forEach(([lab, ex, ey, sg]) => {
                if (!lab) return;
                const ox = ex - mx, oy = ey - my, ol = Math.hypot(ox, oy) || 1;
                this.O().push({ t: 'text', x: ex + ox / ol * 0.9 + ux * sg * 1.3, y: ey + oy / ol * 0.9 + uy * sg * 1.3, s: lab, al: 'c', size: 0.8, raw: true, g: grp });
            });
            this.commit('cut'); return true;
        }
        /** Edits a TLC plate (lanes and Rf) or a table (rows, cells separated by | ) in a text box. */
        editObj(k) {
            const o = this.O()[k], b = this.objBox(o);
            if (o.t === 'tlc') {
                const txt = o.lanes.map(l => `${l.l}: ${l.s.join(', ')}`).join('\n');
                this._editor('textarea', b[0], b[3] + 4, txt, 13, v => {
                    if (v === null) { this.draw(); return; }
                    const lanes = v.split('\n').map(line => { const m2 = /^\s*([^:]{0,12}):?\s*(.*)$/.exec(line); if (!m2) return null; const s2 = m2[2].split(/[,;\s]+/).map(Number).filter(x => Number.isFinite(x) && x >= 0 && x <= 1).slice(0, 6); return m2[1].trim() || s2.length ? { l: m2[1].trim().slice(0, 12), s: s2 } : null; }).filter(Boolean).slice(0, 8);
                    if (lanes.length) o.lanes = lanes; this.commit('text');
                });
                if (this.hooks.say) this.hooks.say('One lane per line: label: Rf, Rf (for example "Co: 0.55, 0.30"). Enter keeps it; Shift+Enter starts a new lane.');
            } else if (o.t === 'table') {
                const txt = o.rows.map(r => r.join(' | ')).join('\n');
                this._editor('textarea', b[0], b[1], txt, 13, v => {
                    if (v === null) { this.draw(); return; }
                    const rows = v.split('\n').filter(l => l.trim()).slice(0, 30).map(l => l.split('|').map(c => c.trim().slice(0, 80)).slice(0, 10));
                    if (rows.length) o.rows = rows; this.commit('text');
                });
                if (this.hooks.say) this.hooks.say('One row per line, cells separated by | . The first row is the header. Enter keeps it; Shift+Enter starts a new row.');
            }
        }
        /** The selected atoms become one label (OTBS, CO2Me …) on the bond that joins them to the rest. */
        contractLabel() {
            const m = this.mol, S2 = this.sel;
            const out = m.bonds.filter(b => S2.has(b.a) !== S2.has(b.b));
            if (!S2.size || out.length !== 1 || S2.size === m.atoms.length) { if (this.hooks.say) this.hooks.say('Select the atoms of one group that is joined to the rest by a single bond.', true); return false; }
            const keep = S2.has(out[0].a) ? out[0].a : out[0].b, cnt = countsOf(m, S2).counts;
            this._editor('input', this.sx(m.atoms[keep].x) - 30, this.sy(m.atoms[keep].y) - 14, '', 15, v => {
                v = (v || '').trim().replace(/\s+/g, '');
                if (!v || !/^[A-Za-z0-9()[\]·•+\-']{1,24}$/.test(v)) { this.draw(); return; }
                // the selection's own formula, less the H that took the outside bond's place, must match the label
                const c = Object.assign({}, cnt); if (c.H) c.H -= 1; if (!c.H) delete c.H;
                const lc = labelCounts(v), same = lc && Object.keys(Object.assign({}, c, lc)).every(e => (c[e] || 0) === (lc[e] || 0));
                const a = m.atoms[keep]; a.lab = v; a.el = 'C'; a.charge = 0; a.radical = 0;
                Array.from(S2).filter(i => i !== keep).sort((p, q) => q - p).forEach(i => this.removeAtom(i));
                this.sel = new Set(); this._selChanged(); this.commit('label');
                if (this.hooks.say) this.hooks.say(same ? `Contracted to ${v}; the formula is unchanged.` : `${v} does not match the atoms it replaced: check the formula.`, !same);
            });
            return true;
        }
        setFont(f) {
            const T = Array.from(this.osel).map(k => this.O()[k]).filter(o => o.t === 'text');
            this.font0 = f; if (!T.length) return false;
            T.forEach(o => { if (f === 'Arial') delete o.f; else o.f = f; }); this.commit('colour'); return true;
        }
        numberArrows(on) {
            const A = this.O().filter(o => o.t === 'arrow' && o.k !== 'line').sort((p, q) => Math.min(p.x1, p.x2) - Math.min(q.x1, q.x2) || Math.min(p.y1, p.y2) - Math.min(q.y1, q.y2));
            A.forEach((o, k) => { if (on) o.n = k + 1; else delete o.n; }); this.commit('colour'); return A.length > 0;
        }
        /** Atoms and objects of the same group are selected and moved together (Group / Ungroup). */
        _expandGroups() {
            const gs = new Set(); this.sel.forEach(i => { const g = this.mol.atoms[i] && this.mol.atoms[i].g; if (g) gs.add(g); }); this.osel.forEach(k => { const g = this.O()[k] && this.O()[k].g; if (g) gs.add(g); });
            if (!gs.size) return;
            const sel = new Set(this.sel), osel = new Set(this.osel);
            this.mol.atoms.forEach((a, i) => { if (a.g && gs.has(a.g)) sel.add(i); }); this.O().forEach((o, k) => { if (o.g && gs.has(o.g)) osel.add(k); });
            this.sel = sel; this.osel = osel; this._selChanged(); this.draw();
        }
        group(on) {
            if (!this.hasSel()) { if (this.hooks.say) this.hooks.say('Select what to group first.', true); return false; }
            const g = on ? 'g' + Date.now().toString(36).slice(-6) + Math.floor(Math.random() * 1e3) : null;
            const set = o => { if (g) o.g = g; else delete o.g; };
            this.sel.forEach(i => set(this.mol.atoms[i])); this.osel.forEach(k => set(this.O()[k]));
            this.commit('colour'); return true;
        }
        /** Objects to the front (drawn last) or the back. */
        order(front) {
            if (!this.osel.size) { if (this.hooks.say) this.hooks.say('Select arrows, text, boxes or brackets first.', true); return false; }
            const O = this.O(), pick = O.filter((o, k) => this.osel.has(k)), rest = O.filter((o, k) => !this.osel.has(k));
            this.mol.objs = front ? rest.concat(pick) : pick.concat(rest);
            this.osel = new Set(pick.map((o, k) => front ? rest.length + k : k));
            this.commit('colour'); return true;
        }
        /** Labels (CO2Me, OTBS …) of the selected atoms, or all, drawn out as atoms and bonds. */
        expandLabels() {
            const ids = this.mol.atoms.map((a, i) => i).filter(i => this.mol.atoms[i].lab && (!this.sel.size || this.sel.has(i))).sort((p, q) => q - p);
            let n = 0, skipped = [];
            ids.forEach(i => {
                const a = this.mol.atoms[i], sm = EXPAND[a.lab], nb = this.neighbours(i);
                if (!sm || nb.length !== 1) { skipped.push(a.lab); return; }
                const j = nb[0], col = a.col, before = this.mol.atoms.length;
                this.removeAtom(i);
                const jj = j > i ? j - 1 : j;
                this.placeGroup(sm, jj, 0, 0);
                if (col) for (let k = before - 1; k < this.mol.atoms.length; k++) this.mol.atoms[k].col = col;
                n++;
            });
            if (n) { this.sel = new Set(); this.osel = new Set(); this._selChanged(); this.commit('group'); }
            if (this.hooks.say) this.hooks.say(n ? `Expanded ${n} label${n === 1 ? '' : 's'}.${skipped.length ? ' Not known: ' + skipped.join(', ') + '.' : ''}` : (skipped.length ? 'Not a known group: ' + skipped.join(', ') + '.' : 'Select a label (CO2Me, OTBS …) to expand.'), !n);
            return n > 0;
        }
        /** Bold or regular atom labels: the selected atoms, or the whole drawing when none is selected. */
        setLabelBold(on) {
            if (this.sel.size) this.sel.forEach(i => { this.mol.atoms[i].bold = on; });
            else { this.mol.style = Object.assign({}, this.mol.style, { labBold: on }); this.mol.atoms.forEach(a => { delete a.bold; }); }
            this.commit('colour'); return true;
        }
        setTextSize(size) {
            const T = Array.from(this.osel).map(k => this.O()[k]).filter(o => o.t === 'text');
            this.textSize0 = size;
            if (!T.length) return false;
            T.forEach(o => { if (size === 1) delete o.size; else o.size = size; });
            this.commit('colour'); return true;
        }
        /** CIP labels of the stereocentres drawn with wedges (from the IUPAC name code), for "Show R/S". */
        _drawRS() {
            if (!this.showRS || !SIW.iupac || !SIW.iupac._stereo) return;
            // one structure at a time (the name code reads one molecule), only those with a wedge or hash
            const m = this.mol, seen = new Set(), list = [];
            m.atoms.forEach((a0, i0) => {
                if (seen.has(i0)) return;
                const comp = Array.from(this.component(i0)).sort((p, q) => p - q); comp.forEach(k => seen.add(k));
                const map = new Map(comp.map((v, k) => [v, k])), bs = m.bonds.filter(b => map.has(b.a) && map.has(b.b));
                if (!bs.some(b => b.stereo)) return;
                const sub = { atoms: comp.map(i => { const a = m.atoms[i]; return { el: a.lab ? 'C' : a.el, x: a.x, y: a.y, charge: a.charge || 0, radical: a.radical || 0 }; }), bonds: bs.map(b => ({ a: map.get(b.a), b: map.get(b.b), order: b.order, stereo: b.stereo || 0 })) };
                try { (SIW.iupac._stereo(sub) || []).forEach(([k, d]) => list.push([comp[k], d])); } catch (e) { /* not namable */ }
            });
            const ctx = this._real, fs = this.fsPrint() * 0.72;
            ctx.save(); ctx.font = `italic ${fs}px Arial, Helvetica, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            list.forEach(([i, d]) => {
                const a = m.atoms[i]; if (!a || !/^[RSrs]$|^(Ra|Sa)$/.test(String(d))) return;
                // outside the ring: away from the mean of the neighbours, turned off any bond that points the same way
                const nb = this.neighbours(i), bx = nb.reduce((q, k) => q + m.atoms[k].x - a.x, 0), by = nb.reduce((q, k) => q + m.atoms[k].y - a.y, 0);
                let ang = nb.length ? Math.atan2(-by, -bx) : -Math.PI / 2;
                const dirs = nb.map(k => Math.atan2(m.atoms[k].y - a.y, m.atoms[k].x - a.x)), close = t => dirs.some(q => Math.abs(Math.atan2(Math.sin(q - t), Math.cos(q - t))) < 0.55);
                for (const off of [0, 0.7, -0.7, 1.3, -1.3]) { if (!close(ang + off)) { ang += off; break; } }
                const x = this.sx(a.x) + Math.cos(ang) * this.scale * 0.6, y = this.sy(a.y) + Math.sin(ang) * this.scale * 0.6;
                ctx.fillStyle = this._print() && this.exporting ? '#000000' : SEL[this.theme]; ctx.fillText(`(${d})`, x, y);
            });
            ctx.restore();
        }
        /** Align or space the selected structures and objects (a structure counts whole when any of its atoms is selected). */
        align(mode) {
            const items = [], done = new Set();
            this.sel.forEach(i => { if (done.has(i)) return; const c = this.component(i); c.forEach(k => done.add(k)); items.push({ atoms: Array.from(c), objs: [] }); });
            this.osel.forEach(k => items.push({ atoms: [], objs: [k] }));
            if (items.length < 2) { if (this.hooks.say) this.hooks.say('Select two or more structures or objects to align them.', true); return false; }
            items.forEach(it => { const m = { atoms: it.atoms.map(i => this.mol.atoms[i]), objs: it.objs.map(k => this.O()[k]) }; it.b = extentOf(m); it.cx = (it.b[0] + it.b[2]) / 2; it.cy = (it.b[1] + it.b[3]) / 2; });
            const U = [Math.min(...items.map(i => i.b[0])), Math.min(...items.map(i => i.b[1])), Math.max(...items.map(i => i.b[2])), Math.max(...items.map(i => i.b[3]))];
            const shift = (it, dx, dy) => { it.atoms.forEach(i => { this.mol.atoms[i].x += dx; this.mol.atoms[i].y += dy; }); it.objs.forEach(k => this._moveObj(this.O()[k], dx, dy)); };
            if (mode === 'left') items.forEach(it => shift(it, U[0] - it.b[0], 0));
            else if (mode === 'right') items.forEach(it => shift(it, U[2] - it.b[2], 0));
            else if (mode === 'centre') items.forEach(it => shift(it, (U[0] + U[2]) / 2 - it.cx, 0));
            else if (mode === 'top') items.forEach(it => shift(it, 0, U[1] - it.b[1]));
            else if (mode === 'bottom') items.forEach(it => shift(it, 0, U[3] - it.b[3]));
            else if (mode === 'middle') items.forEach(it => shift(it, 0, (U[1] + U[3]) / 2 - it.cy));
            else if (mode === 'hspace' || mode === 'vspace') {
                const h = mode === 'hspace', s2 = items.slice().sort((p, q) => h ? p.cx - q.cx : p.cy - q.cy), n = s2.length;
                const total = s2.reduce((a, it) => a + (h ? it.b[2] - it.b[0] : it.b[3] - it.b[1]), 0), gap = ((h ? U[2] - U[0] : U[3] - U[1]) - total) / (n - 1);
                let pos = h ? U[0] : U[1];
                s2.forEach(it => { if (h) shift(it, pos - it.b[0], 0); else shift(it, 0, pos - it.b[1]); pos += (h ? it.b[2] - it.b[0] : it.b[3] - it.b[1]) + gap; });
            } else return false;
            this.info = null; this.commit('move'); return true;
        }
        /** The atom keys act on: the hotspot after a key, else the atom under the pointer (ChemDraw's hotspot). */
        _hotAtom() {
            const h = this.hover, ok = i => i !== null && i !== undefined && i >= 0 && !!this.mol.atoms[i];
            if (this._keyMoved && ok(this.hot)) return this.hot;
            if (h && h.atom !== undefined && ok(h.atom)) return h.atom;
            return ok(this.hot) ? this.hot : -1;
        }
        _hotBond() { const h = this.hover; return !this._keyMoved && h && h.bond !== undefined && this.mol.bonds[h.bond] ? h.bond : -1; }
        _dirs(i) { const A = this.mol.atoms[i]; return this.neighbours(i).map(k => Math.atan2(this.mol.atoms[k].y - A.y, this.mol.atoms[k].x - A.x)); }
        /** Directions for a new bond from atom i: [zigzag (key 1), the other side (key 0)]. */
        _bondDirs(i) {
            const d = this._dirs(i), main = this.freeAngle(i);
            if (d.length === 1) { const c = [d[0] + 2 * Math.PI / 3, d[0] - 2 * Math.PI / 3]; const diff = t => Math.abs(Math.atan2(Math.sin(t - main), Math.cos(t - main))); const alt = diff(c[0]) < diff(c[1]) ? c[1] : c[0]; return [main, alt]; }
            if (!d.length) return [-30 * RAD, 30 * RAD];
            return [main, main];
        }
        _grow(i, ang, order, stereo, el) {
            const A = this.mol.atoms[i], n = this.addAtom(el || 'C', A.x + Math.cos(ang), A.y + Math.sin(ang));
            this.addBond(i, n, order || 1, stereo || 0); if (stereo && this.mol.bonds.length) { const b = this.mol.bonds[this.mol.bonds.length - 1]; if (b.a !== i) { b.b = b.a; b.a = i; } }
            return n;
        }
        /** A ring through atom i (the atom becomes a ring vertex), its centre in direction ang. */
        _ringThrough(i, n, arom, ang) {
            const A = this.mol.atoms[i], R = 1 / (2 * Math.sin(Math.PI / n)), cx = A.x + Math.cos(ang) * R, cy = A.y + Math.sin(ang) * R, a0 = ang + Math.PI;
            const ids = [i]; for (let k = 1; k < n; k++) ids.push(this.addAtom('C', cx + Math.cos(a0 + 2 * Math.PI * k / n) * R, cy + Math.sin(a0 + 2 * Math.PI * k / n) * R));
            for (let k = 0; k < n; k++) this.addBond(ids[k], ids[(k + 1) % n], arom && n === 6 && k % 2 === 1 ? 2 : 1, 0);
            return ids;
        }
        _ring(n, arom, px, py) { const k0 = this.ringN, a0 = this.arom; this.ringN = n; this.arom = !!arom; this.ringAt(px, py); this.ringN = k0; this.arom = a0; }
        /** ChemDraw's hotkeys over an atom (the hotspot): bonds, chains, rings, groups and labels; true when the key was one of them. */
        _atomKey(k, i) {
            const m = this.mol, A = m.atoms[i], deg = this.neighbours(i).length, [d1, d0] = this._bondDirs(i);
            const sx = this.sx(A.x), sy = this.sy(A.y);
            const LABEL = { o: 'OH', q: 'OH', O: 'OMe', n: 'NH2', w: 'NH2', N: 'NO2', s: 'SH', S: 'SiH3', p: 'PH2', P: 'Ph', f: 'F', F: 'CF3', l: 'Cl', C: 'Cl', L: 'Li', b: 'Br', B: 'BH2', h: 'H', H: 'Cbz', y: 'Boc', Q: 'Fmoc', m: 'Me', M: 'MgBr', c: 'CH3', i: 'I', d: 'D', A: 'Ac', e: 'Et', E: 'CO2Me', Z: 'N3' };
            const ELEM = { OH: 'O', NH2: 'N', SH: 'S', PH2: 'P', F: 'F', Cl: 'Cl', Br: 'Br', I: 'I', Li: 'Li', H: 'H', SiH3: 'Si', BH2: 'B' };
            const RING = { 3: [6, 1], a: [6, 1], j: [6, 1], J: [6, 1], 6: [6, 0], 7: [5, 0], v: [3, 0], u: [4, 0] };
            const straight = () => { const d = this._dirs(i); return d.length === 1 ? d[0] + Math.PI : d.length ? this.freeAngle(i) : 0; };
            let hot = null;
            if (LABEL[k]) {
                const v = LABEL[k];
                if (ELEM[v]) { delete A.lab; A.el = ELEM[v]; A.charge = 0; }
                else { if (deg > 1) { if (this.hooks.say) this.hooks.say(`${v} goes on a bond end; this atom has ${deg} bonds.`, true); return true; } A.lab = v; A.el = 'C'; A.charge = 0; }
                this.commit('label'); return true;
            }
            if (deg >= 2) {   // an atom inside a chain or ring: substituents and spiro rings
                if (k === '9') { const fr = this._freeDirs(i, 2); fr.forEach(t => this._grow(i, t)); }
                else if (k === 'K') { const fr = this._freeDirs(i, 2); this._grow(i, fr[0], 1, 1); this._grow(i, fr[1], 1, -1); }
                else if (k === '2') this._grow(i, d1, 2, 0, 'O');
                else if (k === '0' || k === '1') hot = this._grow(i, d1);
                else if (k === 'v' || k === 'u' || k === '7' || k === '6') this._ringThrough(i, RING[k][0], false, this.freeAngle(i));   // spiro
                else if (k === '8') hot = this._grow(i, d1, 2);
                else if (k === 'z') hot = this._grow(i, d1, 3);
                else return false;
            } else {   // an end atom: grow the chain
                if (k === '1') hot = this._grow(i, d1);
                else if (k === '0') hot = this._grow(i, d0);
                else if (k === '2') { hot = this._grow(i, d1); const [o1] = this._bondDirs(hot); this._grow(hot, o1, 2, 0, 'O'); }
                else if (k === '4') hot = this._grow(i, d1, 1, 1);
                else if (k === '5') hot = this._grow(i, d1, 1, -1);
                else if (k === '8') hot = this._grow(i, d1, 2);
                else if (k === 'z') hot = this._grow(i, d1, 3);
                else if (k === '9') { const fr = this._freeDirs(i, 2); fr.forEach(t => this._grow(i, t)); }
                else if (k === 'k') { hot = this._grow(i, d1, 1, 0, 'S'); const fr = this._freeDirs(hot, 3); this._grow(hot, fr[1], 2, 0, 'O'); this._grow(hot, fr[2], 2, 0, 'O'); }
                else if (RING[k]) this._ringThrough(i, RING[k][0], !!RING[k][1], straight());
                else if (k === 'K') { this._freeDirs(i, 3).forEach(t => this._grow(i, t)); }
                else return false;
            }
            if (hot !== null) { this.hot = hot; this._keyMoved = true; }
            this.commit('bond'); return true;
        }
        /** n free directions around atom i, spread through the largest gaps (for branches and spiro substituents). */
        _freeDirs(i, n) {
            const d = this._dirs(i).sort((p, q) => p - q);
            if (!d.length) return Array.from({ length: n }, (v, k) => -Math.PI / 2 + k * 2 * Math.PI / n);
            const gaps = d.map((v, k) => [v, (k + 1 < d.length ? d[k + 1] : d[0] + 2 * Math.PI) - v]).sort((p, q) => q[1] - p[1]);
            if (gaps.length === 1) return Array.from({ length: n }, (v, k) => gaps[0][0] + gaps[0][1] * (k + 1) / (n + 1));
            const out = []; for (let k = 0; out.length < n; k++) { const g = gaps[k % gaps.length], parts = Math.floor(k / gaps.length) + 1; out.push(g[0] + g[1] * parts / (parts + 1)); if (k > 12) break; }
            return out;
        }
        /** ChemDraw's hotkeys over a bond: style, order and fused rings. */
        _bondKey(k, j) {
            const b = this.mol.bonds[j], A = this.mol.atoms[b.a], B = this.mol.atoms[b.b], mx = this.sx((A.x + B.x) / 2), my = this.sy((A.y + B.y) / 2);
            const plain = () => { delete b.disp; b.stereo = 0; };
            if (k === 'w') { plain(); b.order = 1; b.stereo = b.stereo === 1 ? 0 : 1; b.stereo = 1; }
            else if (k === 'h' || k === 'W') { plain(); b.order = 1; b.stereo = -1; }
            else if (k === 'H') { plain(); b.order = 1; b.disp = 'hashed'; }
            else if (k === 'b') { plain(); b.order = 1; b.disp = 'bold'; }
            else if (k === 'B') { plain(); b.order = 2; b.disp = 'bold'; }
            else if (k === 'd') { plain(); b.order = 1; b.disp = 'dash'; }
            else if (k === 'D') { plain(); b.order = 2; b.disp = 'dash'; }
            else if (k === 'y') { plain(); b.order = 1; b.disp = 'wavy'; }
            else if (k === '1' || k === '2' || k === '3') { plain(); b.order = Number(k); }
            else if (k === 'a') this._ring(6, true, mx, my);
            else if (k === 'z') this._ring(5, true, mx, my);
            else if (k === 'v') this._ring(3, false, mx, my);
            else if (/^[45678]$/.test(k)) this._ring(Number(k), false, mx, my);
            else if (k === '9' || k === '0') this._ring(6, false, mx, my);
            else return false;
            this.commit('bond'); return true;
        }
        /** Ctrl+arrow: the selection copied beyond a reaction arrow (ChemDraw's reaction shortcut). */
        _reactionShortcut(dx, dy) {
            const part = this.part(), [x0, y0, x1, y1] = extentOf(part), w = x1 - x0, h = y1 - y0, gap = 1.2, L = 3;
            const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
            const sx2 = dx > 0 ? x1 + gap : dx < 0 ? x0 - gap : cx, sy2 = dy > 0 ? y1 + gap : dy < 0 ? y0 - gap : cy;
            const ex = sx2 + dx * L, ey = sy2 + dy * L;
            this.O().push({ t: 'arrow', x1: sx2, y1: sy2, x2: ex, y2: ey });
            const ox = dx ? (dx > 0 ? ex + gap - x0 : ex - gap - x1) : 0, oy = dy ? (dy > 0 ? ey + gap - y0 : ey - gap - y1) : 0;
            this._add(part, ox, oy); this.fit(); this.commit('paste');
        }
        _key(e) {
            if (this._editing) return;
            const mod = e.ctrlKey || e.metaKey, k = e.key;
            const AR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
            if (AR && this.hasSel()) {
                e.preventDefault();
                if (mod) { this._reactionShortcut(AR[0], AR[1]); return; }
                if (e.altKey) { this.rotateSel(AR[0] ? AR[0] * 15 : AR[1] * 90); return; }
                const st = (e.shiftKey ? 10 : 1) / this.scale;   // 1 or 10 pixels, as in ChemDraw
                this.sel.forEach(i => { this.mol.atoms[i].x += AR[0] * st; this.mol.atoms[i].y += AR[1] * st; }); this.osel.forEach(q => this._moveObj(this.O()[q], AR[0] * st, AR[1] * st)); this.info = null; this.commit('move'); return;
            }
            if (!mod && !e.altKey && k === 'Enter' && this.hasSel() && this.sel.size) { e.preventDefault(); this.hot = Array.from(this.sel)[0]; this._keyMoved = true; this.clearSel(); this.draw(); return; }   // molecule to hotspot
            if (!mod && !e.altKey && (k === ' ' || k === 'Tab')) { const i = this._hotAtom(); if (i >= 0) { e.preventDefault(); this.setSel(this.component(i)); this.hot = null; this._keyMoved = false; this.draw(); return; } }   // hotspot to molecule
            if (AR && !mod && !e.altKey) {   // move the hotspot to the neighbour that way
                const i = this._hotAtom(); if (i < 0) return;
                e.preventDefault();
                const want = Math.atan2(AR[1], AR[0]); let best = -1, bd = 1.2;
                this.neighbours(i).forEach(q => { const t = Math.atan2(this.mol.atoms[q].y - this.mol.atoms[i].y, this.mol.atoms[q].x - this.mol.atoms[i].x), dd = Math.abs(Math.atan2(Math.sin(t - want), Math.cos(t - want))); if (dd < bd) { bd = dd; best = q; } });
                if (best >= 0) { this.hot = best; this._keyMoved = true; this.draw(); }
                return;
            }
            if (!mod && !e.altKey && k.length === 1 && k !== '.' && k !== '+' && k !== '-' && k !== '=') {
                const j = this._hotBond();
                if (j >= 0 && this._bondKey(k, j)) { e.preventDefault(); return; }
                const i = j >= 0 ? -1 : this._hotAtom();
                if (i >= 0 && this._atomKey(k, i)) { e.preventDefault(); return; }
            }
            if (!mod && (k === '+' || k === '-' || k === '=') && this._keyMoved && this.hot >= 0 && this.mol.atoms[this.hot]) { this.mol.atoms[this.hot].charge = (this.mol.atoms[this.hot].charge || 0) + (k === '-' ? -1 : 1); this.commit('charge'); return; }
            if (!mod && e.key === 'Enter' && this._hotAtom() >= 0) { e.preventDefault(); this.editAtomText(this._hotAtom()); return; }
            if (!mod && /^Arrow(Left|Right|Up|Down)$/.test(e.key) && this.hasSel()) {
                e.preventDefault(); const st = e.shiftKey ? 1 : 0.1, dx = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, dy = e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0;
                this.sel.forEach(i => { this.mol.atoms[i].x += dx; this.mol.atoms[i].y += dy; }); this.osel.forEach(k => this._moveObj(this.O()[k], dx, dy)); this.info = null; this.commit('move'); return;
            }
            if (!mod && (e.key === 'Delete' || e.key === 'Backspace') && this.osel.size && !this.sel.size) { this.deleteSel(); e.preventDefault(); return; }
            if (!mod && e.key === 'Escape' && this.osel.size) { this.clearSel(); return; }
            const h = this.hover;
            if (!mod && h && h.atom !== undefined && this.mol.atoms[h.atom] && this.mol.atoms[h.atom].lab && /^[cnosfpbilrh]$/i.test(e.key)) delete this.mol.atoms[h.atom].lab;
            super._key(e);
        }

        // -------------------------------------------------------- clipboard: ChemDraw reads and writes CDXML text
        onCopy(e) {
            if (!e.clipboardData) return;
            let part;
            if (e.type === 'cut') { if (!this._cutPending) return; this._cutPending = false; part = this._clip; }
            else part = this.hasSel() ? this.part() : this.part(true);
            if (!part || (!part.atoms.length && !part.objs.length)) return;
            e.clipboardData.setData('text/plain', toCDXML(part));
            e.preventDefault();
        }
        handlePaste(e) {
            if (this._pasteTimer) { clearTimeout(this._pasteTimer); this._pasteTimer = 0; }
            const dt = e.clipboardData, text = dt ? (dt.getData('text/plain') || '') : '';
            const image = !!dt && (Array.from(dt.types || []).some(t => /^image\//.test(t)) || (dt.files && dt.files.length > 0));
            e.preventDefault();
            let m = null, err = null;
            if (text.trim()) { try { m = readAny(text); } catch (x) { err = x; } }
            if (m && (m.atoms.length || m.objs.length)) { this.addFragment(m); if (this.hooks.onPasted) this.hooks.onPasted({ mol: m }); return; }
            if (!err && !text.trim() && this._clip && !image) { this.paste(); return; }
            if (this.hooks.onPasted) this.hooks.onPasted({ error: err, image, empty: !text.trim() });
        }

        // -------------------------------------------------------- inline editors for text and labels
        _editor(tag, px, py, value, fs, done) {
            const host = this.cv.parentElement, ed = doc.createElement(tag);
            ed.className = 'sws-ed'; ed.value = value; ed.spellcheck = false;
            ed.style.left = Math.max(0, px) + 'px'; ed.style.top = Math.max(0, py) + 'px'; ed.style.fontSize = Math.max(12, fs) + 'px';
            if (tag === 'textarea') { ed.rows = Math.max(1, value.split('\n').length); }
            host.appendChild(ed); this._editing = true; this._ed = ed;
            let fin = false;
            const end = keep => { if (fin) return; fin = true; this._editing = false; this._ed = null; const v = ed.value; ed.remove(); done(keep ? v : null); this.cv.focus(); };
            ed.addEventListener('keydown', ev => {
                ev.stopPropagation();
                if (ev.key === 'Escape') { ev.preventDefault(); end(false); }
                else if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); end(true); }
                else if (tag === 'textarea') setTimeout(() => { ed.rows = Math.max(1, ed.value.split('\n').length); }, 0);
            });
            ed.addEventListener('blur', () => end(true));
            setTimeout(() => { ed.focus(); ed.select(); }, 0);
            return ed;
        }
        newText(x, y) {
            this._editor('textarea', this.sx(x) - 60, this.sy(y) - this.fsPrint(), '', this.fsPrint(), v => {
                if (v === null || !v.trim()) return;
                const o = { t: 'text', x, y, s: v.slice(0, 500), al: 'c' }; if (this.textSize0 && this.textSize0 !== 1) o.size = this.textSize0; if (this.font0 && this.font0 !== 'Arial') o.f = this.font0;
                this.O().push(o); this.commit('text');
            });
        }
        editText(k) {
            const o = this.O()[k], b = this.objBox(o);
            this._editor('textarea', b[0], b[1], o.s, this.textSize(o), v => {
                if (v === null) { this.draw(); return; }
                if (!v.trim()) { this.O().splice(k, 1); this.osel = new Set(); this.commit('erase'); return; }
                o.s = v.slice(0, 500); delete o.raw; this.commit('text');
            });
        }
        /** ChemDraw-style atom text: an element symbol changes the atom, anything else becomes a label on a bond end. */
        editAtomText(i) {
            const a = this.mol.atoms[i]; if (!a) return;
            this._editor('input', this.sx(a.x) - 30, this.sy(a.y) - 14, a.lab || (a.el === 'C' ? '' : a.el), 15, v => {
                if (v === null) { this.draw(); return; }
                v = v.trim().replace(/\s+/g, '').slice(0, 24);
                if (!v) { if (a.lab || a.el !== 'C') { delete a.lab; a.el = 'C'; this.commit('label'); } return; }
                if (C.known(v) && /^[A-Z][a-z]?$/.test(v)) { delete a.lab; a.el = v; this.commit('element'); return; }
                if (this.neighbours(i).length > 1) { if (this.hooks.say) this.hooks.say('A group label goes on the end of a bond (an atom with one bond); use an element symbol here.', true); return; }
                if (!/^[A-Za-z0-9()[\]·•+\-']+$/.test(v)) { if (this.hooks.say) this.hooks.say('A label uses letters, digits and brackets only (CO2Me, OTBS, N(Boc)2).', true); return; }
                a.lab = v; a.el = 'C'; a.charge = 0; a.radical = 0; this.commit('label');
                if (this.hooks.say) this.hooks.say(labelCounts(v) ? `${v}: counted in the formula.` : `${v} is not a known group: drawn but not counted in the formula.`, !labelCounts(v));
            });
        }
        /** Scales the selected atoms and objects about their centre (text keeps its size). */
        scaleSel(f) {
            if (!this.hasSel() || !(f > 0)) return;
            const [cx, cy] = this._selCentre(), g = (x, y) => [cx + (x - cx) * f, cy + (y - cy) * f];
            this.sel.forEach(i => { const a = this.mol.atoms[i]; [a.x, a.y] = g(a.x, a.y); });
            this.osel.forEach(k => { const o = this.O()[k]; if (TWO.includes(o.t)) { [o.x1, o.y1] = g(o.x1, o.y1); [o.x2, o.y2] = g(o.x2, o.y2); } else [o.x, o.y] = g(o.x, o.y); });
            this.info = null; this.commit('rotate');
        }
        /** Clean Up: tidy the whole drawing, or only the structures that the selection touches. */
        cleanUp() {
            if (!this.mol.atoms.length) return false;
            if (!this.sel.size) { const m = clone(this.mol); NS.layout2D(m, { keep: true }); m.objs = this.mol.objs; this.setMol(m, { keepHistory: true, fit: false }); return true; }
            // the components any selected atom belongs to
            const comps = [], done = new Set();
            this.sel.forEach(i => { if (done.has(i)) return; const c = Array.from(this.component(i)); c.forEach(k => done.add(k)); comps.push(c); });
            let any = false;
            comps.forEach(ids => {
                if (ids.length < 2) return;
                const map = new Map(ids.map((v, k) => [v, k]));
                const sub = { atoms: ids.map(i => { const a = this.mol.atoms[i]; return { el: a.el, x: a.x, y: a.y, charge: a.charge || 0, radical: a.radical || 0, lab: a.lab }; }), bonds: this.mol.bonds.filter(b => map.has(b.a) && map.has(b.b)).map(b => ({ a: map.get(b.a), b: map.get(b.b), order: b.order, stereo: b.stereo || 0 })) };
                const cx0 = ids.reduce((s, i) => s + this.mol.atoms[i].x, 0) / ids.length, cy0 = ids.reduce((s, i) => s + this.mol.atoms[i].y, 0) / ids.length;
                NS.layout2D(sub, { keep: true });
                const cx1 = sub.atoms.reduce((s, a) => s + a.x, 0) / sub.atoms.length, cy1 = sub.atoms.reduce((s, a) => s + a.y, 0) / sub.atoms.length;
                ids.forEach((i, k) => { this.mol.atoms[i].x = sub.atoms[k].x - cx1 + cx0; this.mol.atoms[i].y = sub.atoms[k].y - cy1 + cy0; });
                any = true;
            });
            if (any) { this.info = null; this.commit('move'); }
            return any;
        }
        editLabel(i) {
            const a = this.mol.atoms[i], nb = this.neighbours(i).length;
            if (nb > 1) { if (this.hooks.say) this.hooks.say('A group label goes on the end of a bond: an atom with one bond.', true); return; }
            this._editor('input', this.sx(a.x) - 30, this.sy(a.y) - 14, a.lab || '', 15, v => {
                if (v === null) { this.draw(); return; }
                v = v.trim().replace(/\s+/g, '').slice(0, 24);
                if (!v) { if (a.lab) { delete a.lab; a.el = 'C'; this.commit('label'); } return; }
                if (!/^[A-Za-z0-9()[\]·•+\-']+$/.test(v)) { if (this.hooks.say) this.hooks.say('A label uses letters, digits and brackets only (CO2Me, OTBS, N(Boc)2).', true); return; }
                a.lab = v; a.el = 'C'; a.charge = 0; a.radical = 0; this.commit('label');
                if (this.hooks.say) this.hooks.say(labelCounts(v) ? `${v}: written on the bond and counted in the formula.` : `${v} is not a known group: it is drawn but not counted in the formula.`, !labelCounts(v));
            });
        }

        // -------------------------------------------------------- drawing
        _ink() { return this._print() ? '#000000' : INK[this.theme]; }
        _labelled(i, info) { return this.mol.atoms[i].lab ? true : super._labelled(i, info); }
        /**
         * The text of atom i as ChemDraw writes it: runs (with subscripts), and which character sits on the atom.
         * A label facing right starts with the atom's character; facing left it ends with it (HN, MeO2C, TBSO).
         */
        _labelRuns(i, info) {
            const a = this.mol.atoms[i], nb = this.neighbours(i), m = this.mol;
            let left = false;
            if (nb.length) { const cx = nb.reduce((q, k) => q + m.atoms[k].x, 0) / nb.length; left = cx > a.x + 0.01; }
            if (a.lab && /^R\d{1,2}'?$/.test(a.lab)) return { rs: [{ t: 'R' }, { t: a.lab.slice(1), sup: true }], left: false };
            if (a.lab) {
                let parts = labelParts(a.lab); if (left && nb.length === 1) parts = parts.slice().reverse(); else left = false;
                const rs = []; parts.forEach(pc => { const mm = /^(.*?)(\d*)$/.exec(pc); if (mm[1]) rs.push({ t: mm[1] }); if (mm[2]) rs.push({ t: mm[2], sub: true }); });
                return { rs, left };
            }
            const nH = info && info.nH ? info.nH[i] : 0, rs = [];
            const hRuns = nH ? [{ t: 'H' }].concat(nH > 1 ? [{ t: String(nH), sub: true }] : []) : [];
            if (left && hRuns.length) rs.push(...hRuns, { t: a.el }); else rs.push({ t: a.el }, ...hRuns);
            return { rs, left: left && hRuns.length > 0 };
        }
        /** Lays out the label runs of atom i: x of each run, and the box of the character on the atom. */
        _labelLayout(i, info) {
            const a = this.mol.atoms[i], ctx = this._real, fs = this.fsPrint(), wt = this._labWeight(a);
            const L = this._labelRuns(i, info), font = sub => `${wt} ${sub ? fs * 0.7 : fs}px Arial, Helvetica, sans-serif`;
            L.rs.forEach(r => { ctx.font = font(r.sub || r.sup); r.w = ctx.measureText(r.t).width; });
            // the character on the atom: the first one, or the last when the label faces left
            const aRun = L.left ? L.rs[L.rs.length - 1] : L.rs[0];
            ctx.font = font(aRun.sub); const ch = L.left ? aRun.t.slice(-1) : aRun.t[0], cw = ctx.measureText(ch).width;
            const before = L.left ? L.rs.reduce((q, r) => q + r.w, 0) - cw : 0;
            return { rs: L.rs, font, x0: this.sx(a.x) - before - cw / 2, cw, fs };
        }
        /** Half width and height (px) of the character on atom i plus the document's margin, so a bond stops there as in ChemDraw. */
        _glyphBox(i) {
            const info = this.analyse(), Ly = this._labelLayout(i, info), margin = this._pt2px(this._st('mw', 2));
            return [Ly.cw / 2 + margin, Ly.fs * 0.43 + margin];
        }
        _drawLabelPrint(a, i, info, col) {
            const ctx = this._real, Ly = this._labelLayout(i, info), y = this.sy(a.y) + Ly.fs * 0.393;   // ChemDraw: the baseline 0.39 em below the atom
            ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
            const total = Ly.rs.reduce((q, r) => q + r.w, 0);
            ctx.fillStyle = '#ffffff'; ctx.fillRect(Ly.x0 - 1, y - Ly.fs * 0.82, total + 2, Ly.fs * 1.05);
            ctx.fillStyle = col; let x = Ly.x0;
            Ly.rs.forEach(r => { ctx.font = Ly.font(r.sub || r.sup); ctx.fillText(r.t, x, y + (r.sub ? Ly.fs * 0.22 : r.sup ? -Ly.fs * 0.38 : 0)); x += r.w; });
            if (a.charge) { const q = a.charge; ctx.font = Ly.font(true); ctx.fillText((Math.abs(q) > 1 ? Math.abs(q) : '') + (q > 0 ? '+' : '−'), x + 0.5, y - Ly.fs * 0.45); }
            ctx.restore();
        }
        _labWeight(a) { const st = this.mol.style || {}; return (a && a.bold !== undefined ? a.bold : st.labBold) ? 700 : 400; }
        _drawBondPrint(b, j, labelled, info, col) {
            const ctx = this._real, m = this.mol, A = m.atoms[b.a], B = m.atoms[b.b];
            const X1 = this.sx(A.x), Y1 = this.sy(A.y), X2 = this.sx(B.x), Y2 = this.sy(B.y), L = Math.hypot(X2 - X1, Y2 - Y1) || 1, ux = (X2 - X1) / L, uy = (Y2 - Y1) / L, nx = -uy, ny = ux;
            const lw = Math.max(0.8, this._lw() * this.scale / this._bond()), sp = ((m.style && m.style.sp) || 0.18) * this.scale;
            // where the bond leaves the letter and its margin: a rounded outline (ChemDraw clips at the letter's shape, not its box)
            const cutAt = i => { if (!labelled[i]) return 0; const [hw, hh] = this._glyphBox(i); return 1 / Math.sqrt((ux / hw) ** 2 + (uy / hh) ** 2); };
            const c1 = cutAt(b.a), c2 = cutAt(b.b);
            const sx1 = X1 + ux * c1, sy1 = Y1 + uy * c1, sx2 = X2 - ux * c2, sy2 = Y2 - uy * c2;
            ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            const line = (ax, ay, bx, by) => { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); };
            const ww = Math.max(lw * 1.4, sp * 0.6);   // half width of a wedge's wide end
            if (b.stereo === 1 || b.disp === 'hollow') {
                ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.lineTo(sx2 + nx * ww, sy2 + ny * ww); ctx.lineTo(sx2 - nx * ww, sy2 - ny * ww); ctx.closePath();
                if (b.disp === 'hollow') ctx.stroke(); else ctx.fill();
            } else if (b.stereo === -1) {
                const gap = Math.max(2, this._pt2px(this._st('hs', 2.7))), len = Math.hypot(sx2 - sx1, sy2 - sy1), n = Math.max(3, Math.floor(len / gap));
                for (let k = 1; k <= n; k++) { const t = k / n, px = sx1 + (sx2 - sx1) * t, py = sy1 + (sy2 - sy1) * t, w = ww * t; line(px + nx * w, py + ny * w, px - nx * w, py - ny * w); }
            } else if (b.disp === 'hashed' && b.order === 1) {
                const gap = Math.max(2, this._pt2px(this._st('hs', 2.7))), len = Math.hypot(sx2 - sx1, sy2 - sy1), n = Math.max(3, Math.floor(len / gap)), w = ww * 0.7;
                for (let k = 0; k <= n; k++) { const t = k / n, px = sx1 + (sx2 - sx1) * t, py = sy1 + (sy2 - sy1) * t; line(px + nx * w, py + ny * w, px - nx * w, py - ny * w); }
            } else if (b.disp === 'bold' && b.order === 1) { ctx.lineWidth = Math.max(lw * 1.5, this._pt2px(this._st('bw', 2))); ctx.lineCap = 'butt'; line(sx1, sy1, sx2, sy2); }
            else if (b.disp === 'dash' && b.order === 1) { ctx.setLineDash([this.scale * 0.1, this.scale * 0.08]); line(sx1, sy1, sx2, sy2); }
            else if (b.disp === 'wavy') {
                const len = Math.hypot(sx2 - sx1, sy2 - sy1), n = Math.max(2, Math.round(len / (this.scale * 0.17))), am = this.scale * 0.07;
                ctx.beginPath(); ctx.moveTo(sx1, sy1); for (let k = 1; k <= n * 8; k++) { const t = k / (n * 8), w = Math.sin(t * n * Math.PI * 2) * am; ctx.lineTo(sx1 + (sx2 - sx1) * t + nx * w, sy1 + (sy2 - sy1) * t + ny * w); } ctx.stroke();
            } else if (b.disp === 'dative') {
                const hl = this.scale * 0.22; line(sx1, sy1, sx2 - ux * hl * 0.8, sy2 - uy * hl * 0.8);
                ctx.beginPath(); ctx.moveTo(sx2, sy2); ctx.lineTo(sx2 - ux * hl + nx * ww, sy2 - uy * hl + ny * ww); ctx.lineTo(sx2 - ux * hl - nx * ww, sy2 - uy * hl - ny * ww); ctx.closePath(); ctx.fill();
            } else if (b.order === 3) { line(sx1, sy1, sx2, sy2); line(sx1 + nx * sp, sy1 + ny * sp, sx2 + nx * sp, sy2 + ny * sp); line(sx1 - nx * sp, sy1 - ny * sp, sx2 - nx * sp, sy2 - ny * sp); }
            else if (b.order === 2) {
                // ChemDraw: in a ring the second line goes inside, shortened; a double bond to an end atom (C=O, =CH2) is centred;
                // otherwise the second line goes to the side with more substituents
                const rc = info.ringCentre.get(j);
                let side = 0, centred = false;
                if (rc) side = ((this.sx(rc[0]) - X1) * nx + (this.sy(rc[1]) - Y1) * ny) >= 0 ? 1 : -1;
                else {
                    const nbA = this.neighbours(b.a).filter(k => k !== b.b), nbB = this.neighbours(b.b).filter(k => k !== b.a);
                    if (!nbA.length || !nbB.length) centred = true;
                    else { [...nbA, ...nbB].forEach(k => { const q = m.atoms[k]; side += Math.sign((this.sx(q.x) - X1) * nx + (this.sy(q.y) - Y1) * ny); }); side = side >= 0 ? 1 : -1; }
                }
                if (centred) { const h = sp / 2; line(sx1 + nx * h, sy1 + ny * h, sx2 + nx * h, sy2 + ny * h); line(sx1 - nx * h, sy1 - ny * h, sx2 - nx * h, sy2 - ny * h); }
                else {
                    // ChemDraw "Bold" on a double bond: the main line is bold (the front edge of a ring drawn in perspective)
                    if (b.disp === 'bold') { ctx.save(); ctx.lineWidth = Math.max(lw * 1.5, this._pt2px(this._st('bw', 2))); ctx.lineCap = 'butt'; line(sx1, sy1, sx2, sy2); ctx.restore(); } else line(sx1, sy1, sx2, sy2);
                    const t1 = labelled[b.a] ? 0 : sp * 0.62, t2 = labelled[b.b] ? 0 : sp * 0.62;   // shortened ends meet the neighbouring bonds
                    if (b.disp === 'dash') ctx.setLineDash([this.scale * 0.08, this.scale * 0.07]);   // a dashed double bond (delocalised)
                    line(sx1 + ux * t1 + nx * sp * side, sy1 + uy * t1 + ny * sp * side, sx2 - ux * t2 + nx * sp * side, sy2 - uy * t2 + ny * sp * side);
                    ctx.setLineDash([]);
                }
            } else line(sx1, sy1, sx2, sy2);
            ctx.restore();
        }
        _drawBond(b, j, labelled, info, pal) {
            if (this._print()) { this._drawBondPrint(b, j, labelled, info, b.col || '#000000'); return; }
            const col = b.col || (this._print() ? '#000000' : pal.bond);
            if (!b.disp || (b.order !== 1 && b.disp !== 'bold')) { super._drawBond(b, j, labelled, info, Object.assign({}, pal, { bond: col })); return; }
            const ctx = this.ctx, m = this.mol, A = m.atoms[b.a], B = m.atoms[b.b];
            let x1 = this.sx(A.x), y1 = this.sy(A.y), x2 = this.sx(B.x), y2 = this.sy(B.y);
            const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux, cut = this.scale * 0.3;
            if (labelled[b.a]) { x1 += ux * cut; y1 += uy * cut; } if (labelled[b.b]) { x2 -= ux * cut; y2 -= uy * cut; }
            ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 2;
            const w = this.scale * 0.13;
            if (b.disp === 'bold') { ctx.lineWidth = this._print() ? 2 * 2 / this._lw() * 1 : 6; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
            else if (b.disp === 'hollow') { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 + nx * w, y2 + ny * w); ctx.lineTo(x2 - nx * w, y2 - ny * w); ctx.closePath(); ctx.stroke(); }
            else if (b.disp === 'dash') { ctx.setLineDash([this.scale * 0.1, this.scale * 0.08]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
            else if (b.disp === 'wavy') {
                const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.round(len / (this.scale * 0.17))), a = this.scale * 0.07;
                ctx.beginPath(); ctx.moveTo(x1, y1);
                for (let i = 1; i <= n * 8; i++) { const t = i / (n * 8), s2 = Math.sin(t * n * Math.PI * 2) * a; ctx.lineTo(x1 + (x2 - x1) * t + nx * s2, y1 + (y2 - y1) * t + ny * s2); }
                ctx.stroke();
            } else if (b.disp === 'dative') {
                const hl = this.scale * 0.22; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - ux * hl * 0.8, y2 - uy * hl * 0.8); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - ux * hl + nx * w * 0.8, y2 - uy * hl + ny * w * 0.8); ctx.lineTo(x2 - ux * hl - nx * w * 0.8, y2 - uy * hl - ny * w * 0.8); ctx.closePath(); ctx.fill();
            }
            ctx.restore();
        }
        _drawLonePairs() {
            const ctx = this._real, m = this.mol, r = Math.max(1.2, this.scale * 0.035), gap = this.scale * 0.13, dist = Math.max(this.scale * 0.42, this.fsPrint() * 0.82);
            m.atoms.forEach((a, i) => {
                if (!a.lp) return;
                const nb = this.neighbours(i).map(k => Math.atan2(m.atoms[k].y - a.y, m.atoms[k].x - a.x)).sort((p, q) => p - q);
                const angs = [];
                if (!nb.length) [-90, 90, 0].forEach(d => angs.push(d * RAD));
                else {
                    // the largest free gaps between the bonds, as many as there are pairs
                    const gaps = nb.map((v, k) => { const nx = k + 1 < nb.length ? nb[k + 1] : nb[0] + 2 * Math.PI; return [v, nx - v]; }).sort((p, q) => q[1] - p[1]);
                    for (let k = 0; angs.length < a.lp && k < 6; k++) { const g = gaps[k % gaps.length], parts = k < gaps.length ? 1 : 2; angs.push(g[0] + g[1] * (k < gaps.length ? 0.5 : 0.3)); }
                    if (a.lp >= 2 && gaps.length === 1) { const g = gaps[0]; angs.length = 0; for (let k = 1; k <= a.lp; k++) angs.push(g[0] + g[1] * k / (a.lp + 1)); }
                }
                ctx.save(); ctx.fillStyle = a.col || this._ink();
                angs.slice(0, a.lp).forEach(t => {
                    const cx = this.sx(a.x) + Math.cos(t) * dist, cy = this.sy(a.y) + Math.sin(t) * dist, px = -Math.sin(t) * gap / 2, py = Math.cos(t) * gap / 2;
                    [1, -1].forEach(sg => { ctx.beginPath(); ctx.arc(cx + px * sg, cy + py * sg, r, 0, 7); ctx.fill(); });
                });
                ctx.restore();
            });
        }
        _drawOrbital(ctx, o, sc, lw) {
            const x = this.sx(o.x), y = this.sy(o.y), r = (o.size || 1) * sc * 0.7, a = o.ang || 0;
            const lobe = (ang, len, wid, fill) => {
                const tx = x + Math.cos(ang) * len, ty = y + Math.sin(ang) * len, px = -Math.sin(ang) * wid, py = Math.cos(ang) * wid;
                ctx.beginPath(); ctx.moveTo(x, y);
                ctx.bezierCurveTo(x + Math.cos(ang) * len * 0.3 + px * 1.3, y + Math.sin(ang) * len * 0.3 + py * 1.3, tx + px * 1.1, ty + py * 1.1, tx, ty);
                ctx.bezierCurveTo(tx - px * 1.1, ty - py * 1.1, x + Math.cos(ang) * len * 0.3 - px * 1.3, y + Math.sin(ang) * len * 0.3 - py * 1.3, x, y);
                ctx.closePath(); if (fill) { ctx.save(); ctx.globalAlpha = 0.35; ctx.fill(); ctx.restore(); } ctx.stroke();
            };
            ctx.lineWidth = lw * 0.8;
            if (o.k === 's') { ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, 7); ctx.save(); ctx.globalAlpha = 0.2; ctx.fill(); ctx.restore(); ctx.stroke(); }
            else if (o.k === 'sp3') { lobe(a, r * 1.1, r * 0.45, true); lobe(a + Math.PI, r * 0.4, r * 0.25, false); }
            else if (o.k === 'd') { [0, 1, 2, 3].forEach(q => lobe(a + Math.PI / 4 + q * Math.PI / 2, r * 0.85, r * 0.3, q % 2 === 0)); }
            else { lobe(a, r, r * 0.38, true); lobe(a + Math.PI, r, r * 0.38, false); }
        }
        _drawTLC(ctx, o, sc, lw) {
            const X1 = this.sx(o.x1), Y1 = this.sy(o.y1), X2 = this.sx(o.x2), Y2 = this.sy(o.y2), H = Y2 - Y1, base = Y2 - H * 0.12, front = Y1 + H * 0.1;
            ctx.lineWidth = lw * 0.8; ctx.strokeRect(X1, Y1, X2 - X1, H);
            ctx.save(); ctx.lineWidth = lw * 0.5; ctx.setLineDash([sc * 0.08, sc * 0.06]);
            ctx.beginPath(); ctx.moveTo(X1, base); ctx.lineTo(X2, base); ctx.moveTo(X1, front); ctx.lineTo(X2, front); ctx.stroke(); ctx.restore();
            const n = Math.max(1, (o.lanes || []).length), fs = this.fsPrint() * 0.75;
            (o.lanes || []).forEach((l, k) => {
                const cx = X1 + (X2 - X1) * (k + 0.5) / n;
                l.s.forEach(rf => { const cy = base - (base - front) * rf; ctx.beginPath(); ctx.ellipse(cx, cy, Math.min((X2 - X1) / n * 0.28, sc * 0.3), sc * 0.12, 0, 0, 2 * Math.PI); ctx.fill(); });
                ctx.font = this._font(fs, null); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(l.l, cx, Y2 + fs * 0.3);
            });
        }
        _drawTable(ctx, o, sc, lw) {
            const X1 = this.sx(o.x1), Y1 = this.sy(o.y1), X2 = this.sx(o.x2), Y2 = this.sy(o.y2), rows = o.rows || [], nr = Math.max(1, rows.length), nc = Math.max(1, ...rows.map(r => r.length));
            const rh = (Y2 - Y1) / nr; let fs = Math.min(this.fsPrint() * 0.9, rh * 0.7);
            // columns as wide as their longest cell, shared out over the table's width (smaller text if it does not fit)
            const need = Array.from({ length: nc }, (v, j) => Math.max(...rows.map((r, i) => { ctx.font = this._font(fs, { b: i === 0 }); return ctx.measureText(String(r[j] || '').replace(/[_^]\{|\}|\*/g, '')).width; })) + fs * 1.2);
            const tot = need.reduce((a, v) => a + v, 0); if (tot > X2 - X1) fs *= Math.max(0.6, (X2 - X1) / tot);
            const cwArr = need.map(v => v / tot * (X2 - X1)), left = cwArr.map((v, j) => X1 + cwArr.slice(0, j).reduce((a, q) => a + q, 0));
            ctx.lineWidth = lw * 0.7;
            ctx.beginPath(); ctx.moveTo(X1, Y1); ctx.lineTo(X2, Y1); ctx.moveTo(X1, Y1 + rh); ctx.lineTo(X2, Y1 + rh); ctx.moveTo(X1, Y2); ctx.lineTo(X2, Y2); ctx.stroke();   // table rules as in journals
            rows.forEach((r, i) => r.forEach((c, j) => {
                const rs = runs(c, false); let w = 0; rs.forEach(q => { ctx.font = this._font(q.k ? fs * 0.7 : fs, { b: i === 0 || q.b, i: q.i }); q.w = ctx.measureText(q.t).width; w += q.w; });
                let x = left[j] + cwArr[j] / 2 - w / 2; const y = Y1 + rh * (i + 0.5) + fs * 0.35;
                rs.forEach(q => { ctx.font = this._font(q.k ? fs * 0.7 : fs, { b: i === 0 || q.b, i: q.i }); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.fillText(q.t, x, y + (q.k === 'sub' ? fs * 0.25 : q.k === 'sup' ? -fs * 0.38 : 0)); x += q.w; });
            }));
        }
        _drawMaps() {
            const ctx = this._real, fs = this.fsPrint() * 0.6;
            ctx.save(); ctx.font = `700 ${fs}px Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = this.exporting ? '#000000' : '#16a34a';
            this.mol.atoms.forEach((a, i) => { if (!a.map) return; const ang = this.freeAngle(i) + 0.6; ctx.fillText(String(a.map), this.sx(a.x) + Math.cos(ang) * this.scale * 0.45, this.sy(a.y) + Math.sin(ang) * this.scale * 0.45); });
            ctx.restore();
        }
        _drawArrow(ctx, o, sc, lw) {
            const k = o.k || 'full', x1 = this.sx(o.x1), y1 = this.sy(o.y1), x2 = this.sx(o.x2), y2 = this.sy(o.y2), L = Math.hypot(x2 - x1, y2 - y1) || 1;
            let ux = (x2 - x1) / L, uy = (y2 - y1) / L;
            // ChemDraw: head length, centre (where the shaft meets the head) and half width in % of the line width
            const lwPt = this._lw(), toPx = v => this._pt2px(v / 100 * lwPt);
            const hl = Math.min(L * 0.5, toPx(o.hs || 660)), hc = Math.min(hl, toPx(o.hc || 577)), hw = toPx(o.hw || 200), nx = -uy, ny = ux;
            const head = (hx, hy, dx, dy, half) => {   // a filled head at (hx, hy) pointing along (dx, dy); half: 1 or -1 for one side only
                const px = -dy, py = dx;
                ctx.beginPath(); ctx.moveTo(hx, hy);
                ctx.lineTo(hx - dx * hl + (half === -1 ? 0 : px * hw), hy - dy * hl + (half === -1 ? 0 : py * hw));
                ctx.lineTo(hx - dx * hc, hy - dy * hc);
                ctx.lineTo(hx - dx * hl - (half === 1 ? 0 : px * hw), hy - dy * hl - (half === 1 ? 0 : py * hw));
                ctx.closePath(); ctx.fill();
            };
            const line = (ax, ay, bx, by) => { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); };
            if (k === 'curve' || k === 'fish') {
                const P = this._curvePts(o), n = P.length - 1, c = P.c;
                const tx = x2 - c[0], ty = y2 - c[1], tl = Math.hypot(tx, ty) || 1;
                ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < n; i++) ctx.lineTo(P[i][0], P[i][1]); ctx.lineTo(x2 - tx / tl * hc, y2 - ty / tl * hc); ctx.stroke();
                head(x2, y2, tx / tl, ty / tl, k === 'fish' ? (o.bend < 0 ? -1 : 1) : 0);
                return;
            }
            if (k === 'eq') {
                const o2 = hw * 0.75;
                line(x1 + nx * o2, y1 + ny * o2, x2 + nx * o2 - ux * hl * 0.5, y2 + ny * o2 - uy * hl * 0.5); head(x2 + nx * o2, y2 + ny * o2, ux, uy, 1);
                line(x2 - nx * o2, y2 - ny * o2, x1 - nx * o2 + ux * hl * 0.5, y1 - ny * o2 + uy * hl * 0.5); head(x1 - nx * o2, y1 - ny * o2, -ux, -uy, 1);
                return;
            }
            if (k === 'retro') {
                const o2 = hw * 0.6, e = hl * 0.9;
                line(x1 + nx * o2, y1 + ny * o2, x2 - ux * e + nx * o2, y2 - uy * e + ny * o2);
                line(x1 - nx * o2, y1 - ny * o2, x2 - ux * e - nx * o2, y2 - uy * e - ny * o2);
                ctx.beginPath(); ctx.moveTo(x2 - ux * hl * 1.3 + nx * hw * 2, y2 - uy * hl * 1.3 + ny * hw * 2); ctx.lineTo(x2, y2); ctx.lineTo(x2 - ux * hl * 1.3 - nx * hw * 2, y2 - uy * hl * 1.3 - ny * hw * 2); ctx.stroke();
                return;
            }
            if (k === 'line') { line(x1, y1, x2, y2); return; }
            if (k === 'dash') ctx.setLineDash([sc * 0.15, sc * 0.1]);
            const s0 = k === 'res' ? hl * 0.7 : 0;
            line(x1 + ux * (k === 'res' ? hc : 0), y1 + uy * (k === 'res' ? hc : 0), x2 - ux * hc, y2 - uy * hc);
            ctx.setLineDash([]);
            head(x2, y2, ux, uy, 0);
            if (k === 'res') head(x1, y1, -ux, -uy, 0);
            if (k === 'nogo') { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, r = hw * 1.6; line(mx - r, my - r, mx + r, my + r); line(mx - r, my + r, mx + r, my - r); }
        }
        _drawLabel(a, i, x, y, info, pal) {
            if (this._print()) { this._drawLabelPrint(a, i, info, a.col || '#000000'); return; }
            if (a.lab) { this._drawLab(a, i, x, y, pal); return; }
            this._curBold = this._labWeight(a) === 700;
            const col = a.col || (this._print() ? '#000000' : null);
            if (!col) { super._drawLabel(a, i, x, y, info, pal); this._curBold = false; return; }
            super._drawLabel(a, i, x, y, info, Object.assign({}, pal, { el: Object.assign({}, pal.el, { [a.el]: col, def: col }) }));
            this._curBold = false;
        }
        _drawLab(a, i, x, y, pal) {
            const ctx = this._real, fs = this.fsPrint();
            const nb = this.neighbours(i), left = nb.length === 1 && this.mol.atoms[nb[0]].x > a.x + 0.01;
            let parts = labelParts(a.lab); if (left) parts = parts.slice().reverse();
            const pieces = parts.map(p => { const m = /^(.*?)(\d*)$/.exec(p); return { t: m[1], n: m[2] }; });
            const wt = this._print() ? this._labWeight(a) : 600, fam = this._print() ? 'Arial, Helvetica, sans-serif' : 'Inter, Arial, sans-serif';
            const wOf = p => { ctx.font = `${wt} ${fs}px ${fam}`; let w = ctx.measureText(p.t).width; if (p.n) { ctx.font = `${wt} ${fs * 0.72}px ${fam}`; w += ctx.measureText(p.n).width; } return w; };
            const ws = pieces.map(wOf), total = ws.reduce((s, w) => s + w, 0);
            const ai = left ? pieces.length - 1 : 0;   // the piece on the atom
            let x0 = x - ws.slice(0, ai).reduce((s, w) => s + w, 0) - ws[ai] / 2;
            ctx.save();
            ctx.fillStyle = this._print() ? '#ffffff' : pal.bg; ctx.fillRect(x0 - 2, y - fs * 0.62, total + 4, fs * 1.3);
            ctx.fillStyle = a.col || this._ink(); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
            pieces.forEach((p, k) => {
                ctx.font = `${wt} ${fs}px ${fam}`; ctx.fillText(p.t, x0, y + 1); let w = ctx.measureText(p.t).width;
                if (p.n) { ctx.font = `${wt} ${fs * 0.72}px ${fam}`; ctx.fillText(p.n, x0 + w, y + fs * 0.3); }
                x0 += ws[k];
            });
            ctx.restore();
        }
        /** Ring fills and atom / bond highlights, drawn under the structure. */
        _drawFillsHilite() {
            const ctx = this._real; ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            (this.mol.fills || []).forEach(f => {
                if (f.ring.some(i => !this.mol.atoms[i])) return;
                ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = f.col; ctx.beginPath();
                f.ring.forEach((i, k) => { const a = this.mol.atoms[i]; if (k) ctx.lineTo(this.sx(a.x), this.sy(a.y)); else ctx.moveTo(this.sx(a.x), this.sy(a.y)); });
                ctx.closePath(); ctx.fill(); ctx.restore();
            });
            const hw = Math.max(5, this.scale * 0.28);
            ctx.save(); ctx.lineCap = 'round'; ctx.globalAlpha = 0.55;
            this.mol.bonds.forEach(b => { if (!b.hl) return; const A = this.mol.atoms[b.a], B = this.mol.atoms[b.b]; ctx.strokeStyle = b.hl; ctx.lineWidth = hw; ctx.beginPath(); ctx.moveTo(this.sx(A.x), this.sy(A.y)); ctx.lineTo(this.sx(B.x), this.sy(B.y)); ctx.stroke(); });
            this.mol.atoms.forEach(a => { if (!a.hl) return; ctx.fillStyle = a.hl; ctx.beginPath(); ctx.arc(this.sx(a.x), this.sy(a.y), hw * 0.62, 0, 7); ctx.fill(); });
            ctx.restore();
        }
        _drawObjs() {
            const ctx = this._real, sc = this.scale, lw = this._print() ? Math.max(0.8, this._lw() * this.scale / this._bond()) : 2;
            this.O().forEach((o, k) => {
                const col = o.col || this._ink();
                ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
                if (this.osel.has(k) && !this.exporting) {
                    const b = this.objBox(o); ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = SEL[this.theme]; ctx.fillRect(b[0] - 3, b[1] - 3, b[2] - b[0] + 6, b[3] - b[1] + 6); ctx.restore();
                }
                if (o.t === 'arrow') { this._drawArrow(ctx, o, sc, lw); if (o.n) { const mx = this.sx((o.x1 + o.x2) / 2), my = this.sy((o.y1 + o.y2) / 2), r = this.fsPrint() * 0.55; ctx.save(); ctx.lineWidth = lw * 0.7; ctx.beginPath(); ctx.arc(mx, my - r * 1.6, r, 0, 7); ctx.stroke(); ctx.font = this._font(r * 1.2, { b: true }); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(o.n), mx, my - r * 1.6 + 1); ctx.restore(); } }
                else if (o.t === 'orb') this._drawOrbital(ctx, o, sc, lw);
                else if (o.t === 'curve') {   // smooth: quadratic pieces through the midpoints
                    const P2 = o.pts.map(q => [this.sx(q[0]), this.sy(q[1])]); if (o.dash) ctx.setLineDash([sc * 0.12, sc * 0.09]);
                    ctx.beginPath(); ctx.moveTo(P2[0][0], P2[0][1]);
                    for (let i = 1; i < P2.length - 1; i++) ctx.quadraticCurveTo(P2[i][0], P2[i][1], (P2[i][0] + P2[i + 1][0]) / 2, (P2[i][1] + P2[i + 1][1]) / 2);
                    ctx.lineTo(P2[P2.length - 1][0], P2[P2.length - 1][1]); ctx.stroke();
                }
                else if (o.t === 'tlc') this._drawTLC(ctx, o, sc, lw);
                else if (o.t === 'table') this._drawTable(ctx, o, sc, lw);
                else if (o.t === 'cut') {
                    const X1 = this.sx(o.x1), Y1 = this.sy(o.y1), X2 = this.sx(o.x2), Y2 = this.sy(o.y2);
                    ctx.setLineDash([sc * 0.08, sc * 0.08]); ctx.beginPath(); ctx.moveTo(X1, Y1); ctx.lineTo(X2, Y2); ctx.stroke(); ctx.setLineDash([]);
                    const fs = this.fsPrint() * 0.75, ux = o.ux || 1, uy = o.uy || 0;
                    [[o.m1, -1], [o.m2, 1]].forEach(([lab, sg]) => {
                        if (!lab) return;
                        // beyond the end of the cut line, on its own side of the bond
                        const ex = sg < 0 ? X1 : X2, ey = sg < 0 ? Y1 : Y2, ox = ex - (X1 + X2) / 2, oy = ey - (Y1 + Y2) / 2, ol = Math.hypot(ox, oy) || 1;
                        const cx = ex + ox / ol * fs * 1.6 + ux * sg * fs * 1.8, cy = ey + oy / ol * fs * 1.6 + uy * sg * fs * 1.8 - fs * 0.5;
                        lab.split('\n').forEach((line, li) => { let x = cx; const rs = runs(line, true); let w = 0; rs.forEach(r => { ctx.font = this._font(r.k ? fs * 0.7 : fs, null); r.w = ctx.measureText(r.t).width; w += r.w; }); x -= w / 2; rs.forEach(r => { ctx.font = this._font(r.k ? fs * 0.7 : fs, null); ctx.textBaseline = 'alphabetic'; ctx.fillText(r.t, x, cy + li * fs * 1.2 + (r.k === 'sub' ? fs * 0.25 : 0)); x += r.w; }); });
                    });
                }
                else if (o.t === 'box') {
                    const b = [this.sx(o.x1), this.sy(o.y1), this.sx(o.x2), this.sy(o.y2)];
                    if (o.dash) ctx.setLineDash([sc * 0.12, sc * 0.09]);
                    if (o.oval) { ctx.beginPath(); ctx.ellipse((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.abs(b[2] - b[0]) / 2, Math.abs(b[3] - b[1]) / 2, 0, 0, 2 * Math.PI); ctx.stroke(); }
                    else { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(b[0], b[1], b[2] - b[0], b[3] - b[1], sc * 0.12); else ctx.rect(b[0], b[1], b[2] - b[0], b[3] - b[1]); ctx.stroke(); }
                } else if (o.t === 'bracket') {
                    const X1 = this.sx(o.x1), Y1 = this.sy(o.y1), X2 = this.sx(o.x2), Y2 = this.sy(o.y2), w = sc * 0.2;
                    ctx.beginPath();
                    if (o.k === 'rd') { ctx.moveTo(X1 + w, Y1); ctx.quadraticCurveTo(X1 - w * 0.7, (Y1 + Y2) / 2, X1 + w, Y2); ctx.moveTo(X2 - w, Y1); ctx.quadraticCurveTo(X2 + w * 0.7, (Y1 + Y2) / 2, X2 - w, Y2); }
                    else { ctx.moveTo(X1 + w, Y1); ctx.lineTo(X1, Y1); ctx.lineTo(X1, Y2); ctx.lineTo(X1 + w, Y2); ctx.moveTo(X2 - w, Y1); ctx.lineTo(X2, Y1); ctx.lineTo(X2, Y2); ctx.lineTo(X2 - w, Y2); }
                    ctx.stroke();
                    if (o.lab) { const fs = this.fsPrint() * 0.8; ctx.font = this._font(fs, null); ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.fillText(o.lab, X2 + sc * 0.06, Y2 - fs * 0.2); }
                } else if (o.t === 'plus') {
                    const r = sc * 0.22, x = this.sx(o.x), y = this.sy(o.y);
                    ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
                } else {
                    const L = this._layout(o), x = this.sx(o.x); let y = this.sy(o.y);
                    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
                    L.lines.forEach((line, li) => {
                        if (li) y += line.adv - L.lh;   // a line with a superscript sits lower, as in ChemDraw
                        let cx = o.al === 'l' ? x : o.al === 'r' ? x - line.w : x - line.w / 2;
                        line.rs.forEach(r => { ctx.font = this._font(r.k ? L.fs * 0.7 : L.fs, { b: r.b || (o && o.b), i: r.i, f: o && o.f }); ctx.fillText(r.t, cx, y + (r.k === 'sub' ? L.fs * 0.25 : r.k === 'sup' ? -L.fs * 0.38 : 0)); cx += r.w; });
                        y += L.lh;
                    });
                }
                ctx.restore();
            });
            this._drawLonePairs();
            if (!this.exporting && this.hot !== null && this.hot !== undefined && this.mol.atoms[this.hot] && this._keyMoved) { const a = this.mol.atoms[this.hot]; ctx.save(); ctx.fillStyle = 'rgba(59,130,246,0.35)'; ctx.beginPath(); ctx.arc(this.sx(a.x), this.sy(a.y), Math.max(6, this.scale * 0.2), 0, 7); ctx.fill(); ctx.restore(); }
            this._drawRS();
            this._drawMaps();
            if (this.showNums) { ctx.save(); ctx.font = `${this.fsPrint() * 0.5}px Arial, sans-serif`; ctx.fillStyle = '#d97706'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; this.mol.atoms.forEach((a, i) => { const ang = this.freeAngle(i) - 0.5; ctx.fillText(String(i + 1), this.sx(a.x) + Math.cos(ang) * this.scale * 0.42, this.sy(a.y) + Math.sin(ang) * this.scale * 0.42); }); ctx.restore(); }
            // handles on a single selected arrow: head, tail and (for a curved arrow) the bend point
            const la = !this.exporting ? this._loneArrow() : -1;
            if (la >= 0) {
                const o = this.O()[la]; ctx.save(); ctx.strokeStyle = SEL[this.theme]; ctx.fillStyle = '#ffffff'; ctx.lineWidth = 1.4;
                [[o.x1, o.y1], [o.x2, o.y2]].forEach(([mx, my]) => { const x = this.sx(mx), y = this.sy(my); ctx.fillRect(x - 4, y - 4, 8, 8); ctx.strokeRect(x - 4, y - 4, 8, 8); });
                if (/^(curve|fish)$/.test(o.k)) { const L = Math.hypot(o.x2 - o.x1, o.y2 - o.y1) || 1, b = (Number.isFinite(o.bend) ? o.bend : 0.35) * L, bx = (o.x1 + o.x2) / 2 + (o.y2 - o.y1) / L * b, by = (o.y1 + o.y2) / 2 - (o.x2 - o.x1) / L * b; ctx.fillStyle = SEL[this.theme]; ctx.beginPath(); ctx.arc(this.sx(bx), this.sy(by), 4.5, 0, 7); ctx.fill(); }
                ctx.restore();
            }
            const d = this.drag;
            if (d && d.kind === 'arrow') {
                ctx.save(); ctx.strokeStyle = SEL[this.theme]; ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(d.px, d.py); ctx.lineTo(d.cur[0], d.cur[1]); ctx.stroke(); ctx.restore();
            }
            if (d && (d.kind === 'bracket' || d.kind === 'box' || d.kind === 'tlc' || d.kind === 'table')) {
                ctx.save(); ctx.strokeStyle = SEL[this.theme]; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5; ctx.strokeRect(Math.min(d.px, d.cur[0]), Math.min(d.py, d.cur[1]), Math.abs(d.cur[0] - d.px), Math.abs(d.cur[1] - d.py)); ctx.restore();
            }
            if (d && d.kind === 'pen' && d.pts.length > 1) { ctx.save(); ctx.strokeStyle = SEL[this.theme]; ctx.lineWidth = 1.5; ctx.beginPath(); d.pts.forEach((q, k) => { if (k) ctx.lineTo(this.sx(q[0]), this.sy(q[1])); else ctx.moveTo(this.sx(q[0]), this.sy(q[1])); }); ctx.stroke(); ctx.restore(); }
            if (d && d.kind === 'chain') {
                const P = this._chainPts(d);
                if (P.length > 1) {
                    ctx.save(); ctx.strokeStyle = SEL[this.theme]; ctx.lineWidth = 2; ctx.beginPath(); P.forEach((q, k) => { const X = this.sx(q[0]), Y = this.sy(q[1]); if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }); ctx.stroke();
                    const e2 = P[P.length - 1]; ctx.fillStyle = SEL[this.theme]; ctx.font = '700 12px Inter, sans-serif'; ctx.fillText(String(P.length - 1 + (d.from >= 0 ? 0 : 1)), this.sx(e2[0]) + 8, this.sy(e2[1]) - 8); ctx.restore();
                }
            }
            const sb = this._selBox();
            if (sb) {
                ctx.save(); ctx.strokeStyle = SEL[this.theme]; ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.strokeRect(sb[0], sb[1], sb[2] - sb[0], sb[3] - sb[1]); ctx.setLineDash([]);
                ctx.fillStyle = '#ffffff'; [[sb[0], sb[1]], [sb[2], sb[1]], [sb[0], sb[3]], [sb[2], sb[3]]].forEach(q => { ctx.fillRect(q[0] - 4, q[1] - 4, 8, 8); ctx.strokeRect(q[0] - 4, q[1] - 4, 8, 8); });
                ctx.restore();
            }
            const hd = this._handle();
            if (hd) {
                ctx.save(); ctx.strokeStyle = SEL[this.theme]; ctx.fillStyle = SEL[this.theme]; ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(hd[0], hd[1] + 6); ctx.lineTo(hd[0], hd[1] + 18); ctx.stroke(); ctx.beginPath(); ctx.arc(hd[0], hd[1], 6, 0, 7); ctx.fill();
                if (d && d.kind === 'rot') { ctx.font = '700 12px Inter, sans-serif'; ctx.fillText(`${Math.round(-d.deg)}°`, hd[0] + 10, hd[1] + 4); }
                ctx.restore();
            }
        }
        draw() {
            if (!this.ctx || !this.W) return;
            if (!this.osel) this.osel = new Set();
            if (!this._real) { super.draw(); return; }   // the first draw, from the Builder's constructor
            if (!this.mol.atoms.length) {
                const ctx = this._real; ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
                ctx.fillStyle = BG[this.theme]; ctx.fillRect(0, 0, this.W, this.H);
                ctx.fillStyle = GRID[this.theme]; const gs = this.scale * 0.5, gx0 = ((this.ox % gs) + gs) % gs, gy0 = ((this.oy % gs) + gs) % gs;
                if (!this._print()) for (let x = gx0; x < this.W; x += gs) for (let y = gy0; y < this.H; y += gs) ctx.fillRect(x - 0.5, y - 0.5, 1.2, 1.2);
                if (this._print()) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, this.W, this.H); }
                if (!this.O().length && !this.exporting) {
                    ctx.fillStyle = '#7f8ba0'; ctx.font = '13px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
                    ['Draw structures, then an arrow, plus signs and text for the conditions', 'or paste a scheme from ChemDraw (Edit ▸ Copy As ▸ CDXML Text, then Ctrl+V here)'].forEach((l, k) => ctx.fillText(l, this.W / 2, this.H / 2 - 8 + k * 22));
                    return;
                }
            } else { this._afterBg = () => { this._afterBg = null; this._drawFillsHilite(); }; super.draw(); this._afterBg = null; }
            this._real.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this._drawObjs();
        }
        analyse() {
            const info = super.analyse();
            if (info && this.mol.atoms.some(a => a.lab)) { const f = formulaInfo(this.mol); info.formula = f.formula; }
            return info;
        }

        // -------------------------------------------------------- picture for the SI
        /** The drawing as a PNG on white, one bond = 14.4 pt: { canvas, w, h } with w, h in points. */
        /** The drawing as an SVG string at print sizes (one bond = the document bond length in pt). Vector, editable in Illustrator. */
        toSVG() {
            if (!this.mol.atoms.length && !this.O().length) return null;
            const [x0, y0, x1, y1] = this.extent(), m = 0.5, S = this._bond() * EXPORT_K;
            const W = (x1 - x0 + 2 * m) * S, H = (y1 - y0 + 2 * m) * S, K = EXPORT_K;
            const esc2 = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
            const keep = { cv: this.cv, ctx: this.ctx, _real: this._real, W: this.W, H: this.H, dpr: this.dpr, scale: this.scale, ox: this.ox, oy: this.oy, theme: this.theme, hover: this.hover, sel: this.sel, osel: this.osel, drag: this.drag };
            const out = [];
            // a 2D context that records strokes, fills and text as SVG instead of painting
            const rec = {
                _st: {}, strokeStyle: '#000', fillStyle: '#000', lineWidth: 1, globalAlpha: 1, font: '10px Arial', textAlign: 'left', textBaseline: 'alphabetic', lineCap: 'round', lineJoin: 'round', _p: [],
                setTransform() {}, save() { this._stk = this._stk || []; this._stk.push(Object.assign({}, this._cur())); }, restore() { if (this._stk && this._stk.length) Object.assign(this, this._stk.pop()); },
                _cur() { return { strokeStyle: this.strokeStyle, fillStyle: this.fillStyle, lineWidth: this.lineWidth, globalAlpha: this.globalAlpha, font: this.font, textAlign: this.textAlign, textBaseline: this.textBaseline, lineCap: this.lineCap, lineJoin: this.lineJoin, _dash: this._dash }; },
                beginPath() { this._p = []; }, moveTo(x, y) { this._p.push('M' + x.toFixed(2) + ' ' + y.toFixed(2)); }, lineTo(x, y) { this._p.push('L' + x.toFixed(2) + ' ' + y.toFixed(2)); },
                quadraticCurveTo(cx, cy, x, y) { this._p.push('Q' + cx.toFixed(2) + ' ' + cy.toFixed(2) + ' ' + x.toFixed(2) + ' ' + y.toFixed(2)); }, bezierCurveTo(a, b2, c, d, x, y) { this._p.push('C' + [a, b2, c, d, x, y].map(v => v.toFixed(2)).join(' ')); },
                arc(x, y, r, a0, a1) { this._p.push(`M${(x + r).toFixed(2)} ${y.toFixed(2)}A${r.toFixed(2)} ${r.toFixed(2)} 0 1 1 ${(x - r).toFixed(2)} ${y.toFixed(2)}A${r.toFixed(2)} ${r.toFixed(2)} 0 1 1 ${(x + r).toFixed(2)} ${y.toFixed(2)}`); },
                ellipse(x, y, rx, ry) { this._p.push(`M${(x + rx).toFixed(2)} ${y.toFixed(2)}A${rx.toFixed(2)} ${ry.toFixed(2)} 0 1 1 ${(x - rx).toFixed(2)} ${y.toFixed(2)}A${rx.toFixed(2)} ${ry.toFixed(2)} 0 1 1 ${(x + rx).toFixed(2)} ${y.toFixed(2)}`); },
                rect(x, y, w, h) { this._p.push(`M${x.toFixed(2)} ${y.toFixed(2)}h${w.toFixed(2)}v${h.toFixed(2)}h${(-w).toFixed(2)}z`); }, roundRect(x, y, w, h) { this.rect(x, y, w, h); },
                closePath() { this._p.push('Z'); }, setLineDash(d) { this._dash = d && d.length ? d.join(' ') : null; },
                _dashAttr() { return this._dash ? ` stroke-dasharray="${this._dash}"` : ''; },
                stroke() { if (this._p.length) out.push(`<path d="${this._p.join(' ')}" fill="none" stroke="${this.strokeStyle}" stroke-width="${this.lineWidth.toFixed(2)}" stroke-linecap="${this.lineCap}" stroke-linejoin="${this.lineJoin}"${this.globalAlpha < 1 ? ` stroke-opacity="${this.globalAlpha}"` : ''}${this._dashAttr()}/>`); },
                fill() { if (this._p.length) out.push(`<path d="${this._p.join(' ')}" fill="${this.fillStyle}"${this.globalAlpha < 1 ? ` fill-opacity="${this.globalAlpha}"` : ''}/>`); },
                fillRect(x, y, w, h) { const f = this.fillStyle; if (f === GRID.light || f === BG.light || f === '#ffffff') return; out.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="${f}"${this.globalAlpha < 1 ? ` fill-opacity="${this.globalAlpha}"` : ''}/>`); },
                strokeRect(x, y, w, h) { out.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="none" stroke="${this.strokeStyle}" stroke-width="${this.lineWidth.toFixed(2)}"${this._dashAttr()}/>`); },
                measureText(t) { const fs = parseFloat(this.font) || 10; return { width: String(t).length * fs * 0.55 }; },
                fillText(t, x, y) { if (!String(t).length) return; const mm = /(italic\s+)?(\d+)?\s*([\d.]+)px\s+(.+)/.exec(this.font) || [], fs = parseFloat(this.font) || 10, wt = /700|bold/.test(this.font) ? ' font-weight="700"' : '', it = /italic/.test(this.font) ? ' font-style="italic"' : ''; const anc = this.textAlign === 'center' ? ' text-anchor="middle"' : this.textAlign === 'right' ? ' text-anchor="end"' : ''; out.push(`<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-family="Arial, Helvetica, sans-serif" font-size="${fs.toFixed(1)}"${wt}${it}${anc} fill="${this.fillStyle}"${this.globalAlpha < 1 ? ` fill-opacity="${this.globalAlpha}"` : ''}>${esc2(t)}</text>`); }
            };
            try {
                this.exporting = true;
                Object.assign(this, { _real: rec, ctx: this._proxy(rec), W, H, dpr: 1, scale: S, ox: (m - x0) * S, oy: (m - y0) * S, theme: 'light', hover: null, sel: new Set(), osel: new Set(), drag: null, exporting: true });
                this.draw();
            } finally { this.exporting = false; Object.assign(this, keep); this.draw(); }
            // viewBox is in export pixels (EXPORT_K per pt); width/height in pt so the file is the real page size
            return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${(W / K).toFixed(1)}pt" height="${(H / K).toFixed(1)}pt" viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}"><rect width="100%" height="100%" fill="#ffffff"/>${out.join('')}</svg>\n`;
        }
        picture() {
            if (!this.mol.atoms.length && !this.O().length) return null;
            const st = this.mol.style, [x0, y0, x1, y1] = this.extent(), m = 0.5, S = ((st && st.bond) || PT_PER_UNIT) * EXPORT_K;
            const W = Math.ceil((x1 - x0 + 2 * m) * S), H = Math.ceil((y1 - y0 + 2 * m) * S);
            if (W * H > 60e6) throw new Error('The scheme is too large to make a picture.');
            const cv = doc.createElement('canvas'); cv.width = W; cv.height = H;
            const keep = { cv: this.cv, ctx: this.ctx, _real: this._real, W: this.W, H: this.H, dpr: this.dpr, scale: this.scale, ox: this.ox, oy: this.oy, theme: this.theme, hover: this.hover, sel: this.sel, osel: this.osel, drag: this.drag };
            const real = cv.getContext('2d');
            try {
                this.exporting = true;
                Object.assign(this, { cv, _real: real, ctx: this._proxy(real), W, H, dpr: 1, scale: S, ox: (m - x0) * S, oy: (m - y0) * S, theme: 'light', hover: null, sel: new Set(), osel: new Set(), drag: null, exporting: true });
                this.draw();
            } finally {
                this.exporting = false; Object.assign(this, keep); this.draw();
            }
            return { canvas: cv, w: W / EXPORT_K, h: H / EXPORT_K };
        }
    }

    /** Label size / bond length of a drawing's style (ChemDraw's ACS style: 10 pt on 14.4 pt is about 0.69; default 0.62). */
    function ratioOf(st) { return st && st.lab && st.bond ? Math.max(0.3, Math.min(1.2, st.lab / st.bond)) : 0.62; }
    /** [x0, y0, x1, y1] of a drawing in model units, labels and text estimated. */
    function extentOf(m) {
        const k = ratioOf(m.style) / 0.62;
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
        (m.atoms || []).forEach(a => { const r = a.lab ? (0.25 + a.lab.length * 0.33) * k : a.el !== 'C' ? 0.45 * k : 0.1; add(a.x - r, a.y - 0.4 * k); add(a.x + r, a.y + 0.4 * k); });
        (m.objs || []).forEach(o => {
            if (o.t === 'curve') { o.pts.forEach(q => add(q[0], q[1])); return; }
            if (o.t === 'orb') { const r = (o.size || 1) * 0.75; add(o.x - r, o.y - r); add(o.x + r, o.y + r); return; }
            if (o.t === 'tlc') { add(o.x1, o.y1); add(o.x2, o.y2 + 1); return; }
            if (o.t === 'cut') { add(o.x1, o.y1); add(o.x2, o.y2); [o.m1, o.m2].forEach((l, k) => { if (l) { const x = k ? o.x2 : o.x1, y = k ? o.y2 : o.y1; add(x - 1.6, y - 1.4); add(x + 1.6, y + 1.4); } }); return; }
            if (TWO.includes(o.t)) { add(o.x1, o.y1); add(o.x2, o.y2); if (o.t === 'arrow' && /^(curve|fish)$/.test(o.k)) { const L = Math.hypot(o.x2 - o.x1, o.y2 - o.y1), b = (o.bend || 0.35) * L; add((o.x1 + o.x2) / 2 + (o.y2 - o.y1) / (L || 1) * b * 0.5, (o.y1 + o.y2) / 2 - (o.x2 - o.x1) / (L || 1) * b * 0.5); } if (o.t === 'bracket' && o.lab) add(o.x2 + 0.3 + o.lab.length * 0.3, o.y2); return; }
            if (o.t === 'plus') { add(o.x - 0.3, o.y - 0.3); add(o.x + 0.3, o.y + 0.3); return; }
            const lines = String(o.s || '').split('\n'), w = Math.max(...lines.map(l => l.replace(/[_^]\{|\}|\*\*/g, '').length)) * 0.34 * k * (o.size || 1), h = lines.length * 0.82 * k * (o.size || 1);
            const xa = o.al === 'l' ? o.x : o.al === 'r' ? o.x - w : o.x - w / 2; add(xa, o.y - 0.6); add(xa + w, o.y - 0.6 + h);
        });
        if (x0 > x1) return [0, 0, 1, 1];
        return [x0, y0, x1, y1];
    }

    // ------------------------------------------------------------------ saved drawings (project files are untrusted)
    function cleanScheme(m) {
        if (!m || typeof m !== 'object' || !Array.isArray(m.atoms) || !Array.isArray(m.bonds)) return null;
        const fin = v => Number.isFinite(v) && Math.abs(v) < 1e4, atoms = [], bonds = [], objs = [];
        for (const a of m.atoms.slice(0, MAX_ATOMS)) {
            if (!a || typeof a.el !== 'string' || !C.known(a.el) || !fin(a.x) || !fin(a.y)) return null;
            const o = { el: a.el, x: a.x, y: a.y, charge: Number.isInteger(a.charge) && Math.abs(a.charge) < 8 ? a.charge : 0, radical: [0, 1, 2].includes(a.radical) ? a.radical : 0 };
            if (typeof a.lab === 'string' && /^[A-Za-z0-9()[\]·•+\-']{1,24}$/.test(a.lab)) o.lab = a.lab;
            if (isCol(a.col)) o.col = a.col;
            if ([1, 2, 3].includes(a.lp)) o.lp = a.lp;
            if (typeof a.g === 'string' && /^[a-z0-9]{1,16}$/.test(a.g)) o.g = a.g;
            if (Number.isInteger(a.map) && a.map > 0 && a.map < 1000) o.map = a.map;
            if (typeof a.bold === 'boolean') o.bold = a.bold;
            if (isCol(a.hl)) o.hl = a.hl;
            atoms.push(o);
        }
        for (const b of m.bonds.slice(0, MAX_ATOMS * 2)) {
            if (!b || !Number.isInteger(b.a) || !Number.isInteger(b.b) || b.a === b.b || !atoms[b.a] || !atoms[b.b]) return null;
            const o = { a: b.a, b: b.b, order: [1, 2, 3].includes(b.order) ? b.order : 1, stereo: [-1, 0, 1].includes(b.stereo) ? b.stereo : 0 };
            if (isCol(b.col)) o.col = b.col;
            if (BOND_DISP.includes(b.disp) && (o.order === 1 || ((b.disp === 'bold' || b.disp === 'dash') && o.order === 2))) o.disp = b.disp;
            if (isCol(b.hl)) o.hl = b.hl;
            bonds.push(o);
        }
        for (const x of (Array.isArray(m.objs) ? m.objs : []).slice(0, MAX_OBJS)) {
            if (!x || typeof x !== 'object') continue;
            let o = null;
            if (x.t === 'arrow' && [x.x1, x.y1, x.x2, x.y2].every(fin)) { o = { t: 'arrow', x1: x.x1, y1: x.y1, x2: x.x2, y2: x.y2 }; if (ARROWS.includes(x.k) && x.k !== 'full') o.k = x.k; if (Number.isFinite(x.bend) && Math.abs(x.bend) <= 2) o.bend = x.bend; if (Number.isInteger(x.n) && x.n > 0 && x.n < 100) o.n = x.n; ['hs', 'hc', 'hw'].forEach(k => { if (Number.isFinite(x[k]) && x[k] > 0 && x[k] < 5000) o[k] = x[k]; }); }
            else if (x.t === 'curve' && Array.isArray(x.pts) && x.pts.length >= 2) { const pts = x.pts.slice(0, 400).filter(q => Array.isArray(q) && fin(q[0]) && fin(q[1])).map(q => [q[0], q[1]]); if (pts.length >= 2) { o = { t: 'curve', pts }; if (x.dash === true) o.dash = true; } }
            else if (x.t === 'orb' && fin(x.x) && fin(x.y)) { o = { t: 'orb', x: x.x, y: x.y, k: ORBITALS.some(q => q[0] === x.k) ? x.k : 'p', ang: Number.isFinite(x.ang) ? x.ang : 0 }; if (Number.isFinite(x.size) && x.size >= 0.3 && x.size <= 4) o.size = x.size; }
            else if (x.t === 'tlc' && [x.x1, x.y1, x.x2, x.y2].every(fin) && Array.isArray(x.lanes)) { o = { t: 'tlc', x1: x.x1, y1: x.y1, x2: x.x2, y2: x.y2, lanes: x.lanes.slice(0, 8).filter(l => l && typeof l === 'object').map(l => ({ l: typeof l.l === 'string' ? l.l.slice(0, 12) : '', s: (Array.isArray(l.s) ? l.s : []).filter(v => Number.isFinite(v) && v >= 0 && v <= 1).slice(0, 6) })) }; }
            else if (x.t === 'table' && [x.x1, x.y1, x.x2, x.y2].every(fin) && Array.isArray(x.rows)) { o = { t: 'table', x1: x.x1, y1: x.y1, x2: x.x2, y2: x.y2, rows: x.rows.slice(0, 30).filter(Array.isArray).map(r => r.slice(0, 10).map(c => (typeof c === 'string' ? c.slice(0, 80) : ''))) }; }
            else if (x.t === 'cut' && [x.x1, x.y1, x.x2, x.y2].every(fin)) { o = { t: 'cut', x1: x.x1, y1: x.y1, x2: x.x2, y2: x.y2, ux: Number.isFinite(x.ux) ? x.ux : 1, uy: Number.isFinite(x.uy) ? x.uy : 0 }; ['m1', 'm2'].forEach(k => { if (typeof x[k] === 'string') o[k] = x[k].slice(0, 80); }); }
            else if ((x.t === 'bracket' || x.t === 'box') && [x.x1, x.y1, x.x2, x.y2].every(fin)) {
                o = { t: x.t, x1: x.x1, y1: x.y1, x2: x.x2, y2: x.y2 };
                if (x.t === 'bracket' && x.k === 'rd') o.k = 'rd'; if (x.t === 'box' && x.dash === true) o.dash = true; if (x.t === 'box' && x.oval === true) o.oval = true;
                if (x.t === 'bracket' && typeof x.lab === 'string' && /^[A-Za-z0-9‡+\-−⊕⊖•·*' ]{1,12}$/.test(x.lab)) o.lab = x.lab;
            }
            else if (x.t === 'plus' && fin(x.x) && fin(x.y)) o = { t: 'plus', x: x.x, y: x.y };
            else if (x.t === 'text' && fin(x.x) && fin(x.y) && typeof x.s === 'string' && x.s.trim()) {
                o = { t: 'text', x: x.x, y: x.y, s: x.s.slice(0, 500), al: ['l', 'r'].includes(x.al) ? x.al : 'c' };
                if (x.raw === true) o.raw = true; if (x.b === true) o.b = true; if (FONTS.includes(x.f)) o.f = x.f; if (Number.isFinite(x.size) && x.size >= 0.5 && x.size <= 3) o.size = x.size;
            }
            if (!o) continue;
            if (isCol(x.col)) o.col = x.col;
            if (typeof x.g === 'string' && /^[a-z0-9]{1,16}$/.test(x.g)) o.g = x.g;
            objs.push(o);
        }
        const out = { atoms, bonds, objs }, st = m.style;
        if (st && typeof st === 'object') {
            const v = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi;
            const o = {}; if (v(st.lw, 0.1, 5)) o.lw = st.lw; if (v(st.lab, 4, 30)) o.lab = st.lab; if (v(st.bond, 5, 60)) o.bond = st.bond; if (v(st.sp, 0.05, 0.4)) o.sp = st.sp; if (typeof st.labBold === 'boolean') o.labBold = st.labBold; if (v(st.bw, 0.2, 10)) o.bw = st.bw; if (v(st.hs, 0.5, 10)) o.hs = st.hs; if (v(st.mw, 0, 10)) o.mw = st.mw;
            if (Object.keys(o).length) out.style = o;
        }
        const fills = (Array.isArray(m.fills) ? m.fills : []).slice(0, 100).map(f => (f && Array.isArray(f.ring) && f.ring.every(i => Number.isInteger(i) && i >= 0 && i < atoms.length) && f.ring.length >= 3 && isCol(f.col)) ? { ring: f.ring.slice(0, 20), col: f.col } : null).filter(Boolean);
        if (fills.length) out.fills = fills;
        return atoms.length || objs.length || fills.length ? out : null;
    }

    // ------------------------------------------------------------------ ChemDraw CDXML: read
    const symOf = z => { if (!z) return 'C'; return Object.keys(C.ELEMENTS).find(k => C.Z(k) === z) || null; };
    /** CDXML text -> a drawing with structures, arrows, plus signs, text and colours (model units: one bond = 1). */
    function readCDXML(text) {
        if (text.length > 4e6) throw new Error('The CDXML is too large.');
        const xml = new root.DOMParser().parseFromString(text, 'application/xml');
        if (xml.getElementsByTagName('parsererror').length) throw new Error('This is not valid CDXML.');
        const top = xml.documentElement; if (!top || top.nodeName !== 'CDXML') throw new Error('This is not CDXML.');
        const colors = Array.from(top.getElementsByTagName('colortable')[0] ? top.getElementsByTagName('colortable')[0].getElementsByTagName('color') : []).map(c => {
            const h = v => Math.max(0, Math.min(255, Math.round(Number(c.getAttribute(v) || 0) * 255))).toString(16).padStart(2, '0');
            return '#' + h('r') + h('g') + h('b');
        });
        const colOf = el => {
            const i = Number(el && el.getAttribute('color')); if (!Number.isInteger(i) || i < 2) return null;
            const c = colors[i - 2]; if (!c || /^#(000000|ffffff)$/.test(c) || Math.max(...[1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16))) < 40) return null;
            return c;
        };
        const pt = s => { const v = String(s || '').trim().split(/\s+/).map(Number); return v.length >= 2 && v.every(Number.isFinite) ? v : null; };
        const atoms = [], bonds = [], objs = [], idMap = new Map(); let ignored = 0;
        const fontName = {}; Array.from(top.getElementsByTagName('font')).forEach(f => { fontName[f.getAttribute('id')] = f.getAttribute('name'); });
        const textOf = (t, raw) => Array.from(t.children).filter(s => s.nodeName === 's').map(s => {
            const f = Number(s.getAttribute('face') || 0), v = s.textContent.replace(/\r\n?/g, '\n');
            const bo = x => { if ((f & 2) && x.trim()) x = `*${x}*`; return (f & 1) && x.trim() ? `**${x}**` : x; };
            if ((f & 96) === 96) return bo(raw ? v.replace(/(\d+)/g, '_{$1}') : v);
            if (f & 32) return bo(`_{${v}}`); if (f & 64) return bo(`^{${v}}`); return bo(v);
        }).join('');
        const sCol = t => { const s = t.getElementsByTagName('s')[0]; return colOf(s) || colOf(t); };
        function fragment(f) {
            const ns = Array.from(f.children).filter(c => c.nodeName === 'n'), bs = Array.from(f.children).filter(c => c.nodeName === 'b');
            // a lone label (a reagent name typed with the label tool, "Et3N (1.0 equiv)") is text, not an atom
            if (ns.length === 1 && !bs.length) {
                const t = Array.from(ns[0].children).find(c => c.nodeName === 't'), p = t && pt(t.getAttribute('p')), z = Number(ns[0].getAttribute('Element') || 6);
                const str = t ? textOf(t, true).trim() : '';
                if (p && str && (z === 6 || (ns[0].getAttribute('NodeType') || 'Element') !== 'Element') && !/^[A-Z][a-z]?$/.test(str.replace(/\*\*/g, ''))) {
                    const j = t.getAttribute('Justification') || t.getAttribute('LabelJustification') || '';
                    const s0 = t.getElementsByTagName('s')[0], pts = Number(s0 && s0.getAttribute('size')) || 10;
                    const o = { t: 'text', x: p[0], y: p[1], s: str.slice(0, 500), al: j === 'Center' ? 'c' : j === 'Right' ? 'r' : 'l', raw: true, pt: pts };
                    const col = sCol(t); if (col) o.col = col;
                    objs.push(o); return;
                }
            }
            Array.from(f.children).forEach(n => {
                if (n.nodeName !== 'n') return;
                const p = pt(n.getAttribute('p')); if (!p) return;
                const type = n.getAttribute('NodeType') || 'Element';
                if (type === 'ExternalConnectionPoint') return;
                const z = Number(n.getAttribute('Element') || 6), el = symOf(z);
                const a = { el: el && C.known(el) ? el : 'C', x: p[0], y: p[1], charge: Number.isInteger(Number(n.getAttribute('Charge'))) ? Number(n.getAttribute('Charge') || 0) : 0, radical: 0 };
                const t = Array.from(n.children).find(c => c.nodeName === 't');
                if (t && type !== 'Element') { const lab = textOf(t, true).replace(/[_^]\{([^}]*)\}/g, '$1').replace(/\*\*/g, '').replace(/\s+/g, ''); if (/^[A-Za-z0-9()[\]·•+\-']{1,24}$/.test(lab)) { a.lab = lab; a.el = 'C'; a.charge = 0; } }
                const col = colOf(n) || (t ? sCol(t) : null); if (col) a.col = col;
                const s1 = t && t.getElementsByTagName('s')[0]; if (s1 && s1.getAttribute('face') !== null) a.bold = !!(Number(s1.getAttribute('face')) & 1);
                idMap.set(n.getAttribute('id'), atoms.length); atoms.push(a);
            });
            Array.from(f.children).forEach(b => {
                if (b.nodeName !== 'b') return;
                let A = idMap.get(b.getAttribute('B')), B = idMap.get(b.getAttribute('E'));
                if (A === undefined || B === undefined || A === B) return;
                const ord = Number(b.getAttribute('Order') || 1), disp = b.getAttribute('Display') || '';
                let stereo = 0;
                if (/^Wedge(Begin|End)$/.test(disp)) stereo = 1; else if (/^WedgedHash(Begin|End)$/.test(disp)) stereo = -1;
                if (/End$/.test(disp)) { const k = A; A = B; B = k; }
                const o = { a: A, b: B, order: ord >= 3 ? 3 : ord >= 1.5 ? 2 : 1, stereo: ord === 1 ? stereo : 0 };
                const dk = { Bold: 'bold', Wavy: 'wavy', Dash: 'dash', HollowWedgeBegin: 'hollow', HollowWedgeEnd: 'hollow', Dative: 'dative', Hash: 'hashed' }[disp];
                if (dk && (o.order === 1 || ((dk === 'bold' || dk === 'dash') && o.order === 2)) && !o.stereo) o.disp = dk;
                const col = colOf(b); if (col) o.col = col;
                bonds.push(o);
            });
        }
        function walk(el) {
            Array.from(el.children).forEach(c => {
                const nm = c.nodeName;
                if (nm === 'fragment') fragment(c);
                else if (nm === 'group' || nm === 'page' || nm === 'altgroup') walk(c);
                else if (nm === 't') {
                    const p = pt(c.getAttribute('p')); if (!p) return;
                    const s = textOf(c, false).trim(); if (!s) return;
                    const j = c.getAttribute('Justification') || c.getAttribute('CaptionJustification') || '';
                    const s0 = c.getElementsByTagName('s')[0], pts = Number(s0 && s0.getAttribute('size')) || Number(top.getAttribute('CaptionSize')) || 10;
                    const o = s === '+' ? { t: 'plus', x: p[0] + 3, y: p[1] - 3.5 } : { t: 'text', x: p[0], y: p[1], s: s.slice(0, 500), al: j === 'Center' ? 'c' : j === 'Right' ? 'r' : 'l', raw: true, pt: pts };
                    const fn = s0 && fontName[s0.getAttribute('font')]; if (o.t === 'text' && FONTS.includes(fn) && fn !== 'Arial') o.f = fn;
                    const col = sCol(c); if (col) o.col = col;
                    objs.push(o);
                } else if (nm === 'arrow') {
                    const h = pt(c.getAttribute('Head3D')), t = pt(c.getAttribute('Tail3D'));
                    if (h && t) {
                        const o = { t: 'arrow', x1: t[0], y1: t[1], x2: h[0], y2: h[1] }, at = k => c.getAttribute(k) || '';
                        const ang = Number(at('AngularSize')) || 0, half = /^Half/.test(at('ArrowheadHead'));
                        [['HeadSize', 'hs'], ['ArrowheadCenterSize', 'hc'], ['ArrowheadWidth', 'hw']].forEach(([k2, f2]) => { const v = Number(at(k2)); if (v > 0 && v < 5000) o[f2] = v; });
                        if (Math.abs(ang) > 1) {
                            o.k = half ? 'fish' : 'curve';
                            const L = Math.hypot(h[0] - t[0], h[1] - t[1]) || 1, ce = pt(at('Center3D')), ma = pt(at('MajorAxisEnd3D'));
                            const r = ce && ma ? Math.hypot(ma[0] - ce[0], ma[1] - ce[1]) : 0, th = Math.abs(ang) * Math.PI / 180;
                            const b = r > 0 ? 2 * r * (1 - Math.cos(Math.min(th, Math.PI) / 2)) / L : 0.35;
                            o.bend = Math.round(Math.max(0.05, Math.min(1.5, b)) * 100) / 100 * (ang > 0 ? 1 : -1);
                        }
                        else if (at('NoGo')) o.k = 'nogo';
                        else if (half && /^Half/.test(at('ArrowheadTail'))) o.k = 'eq';
                        else if (at('ArrowheadTail') === 'Full') o.k = 'res';
                        else if (/Double/.test(at('LineType')) || at('ArrowheadType') === 'Angle') o.k = 'retro';
                        else if (/Dash/.test(at('LineType'))) o.k = 'dash';
                        const col = colOf(c); if (col) o.col = col; objs.push(o);
                    } else ignored++;
                } else if (nm === 'graphic') {
                    if (c.getAttribute('SupersededBy')) return;
                    const bb = pt(c.getAttribute('BoundingBox')), gt = c.getAttribute('GraphicType');
                    if (bb && bb.length >= 4 && gt === 'Line' && c.getAttribute('ArrowType')) objs.push({ t: 'arrow', x1: bb[2], y1: bb[3], x2: bb[0], y2: bb[1] });
                    else if (bb && bb.length >= 4 && gt === 'Line') objs.push({ t: 'arrow', k: 'line', x1: bb[2], y1: bb[3], x2: bb[0], y2: bb[1] });
                    else if (bb && bb.length >= 4 && gt === 'Oval') { const rx = Math.abs(bb[2] - bb[0]), ry = Math.abs(bb[3] - bb[1]); objs.push({ t: 'box', oval: true, x1: bb[0] - rx, y1: bb[1] - ry, x2: bb[0] + rx, y2: bb[1] + ry, ...(/Dash/.test(c.getAttribute('OvalType') || '') ? { dash: true } : {}) }); }
                    else if (bb && bb.length >= 4 && gt === 'Symbol' && c.getAttribute('SymbolType') === 'Plus') objs.push({ t: 'plus', x: (bb[0] + bb[2]) / 2, y: (bb[1] + bb[3]) / 2 });
                    else if (bb && bb.length >= 4 && gt === 'Bracket' && /Pair$/.test(c.getAttribute('BracketType') || '')) objs.push({ t: 'bracket', x1: Math.min(bb[0], bb[2]), y1: Math.min(bb[1], bb[3]), x2: Math.max(bb[0], bb[2]), y2: Math.max(bb[1], bb[3]), ...(/^Round/.test(c.getAttribute('BracketType')) ? { k: 'rd' } : {}) });
                    else if (bb && bb.length >= 4 && gt === 'Rectangle') objs.push({ t: 'box', x1: Math.min(bb[0], bb[2]), y1: Math.min(bb[1], bb[3]), x2: Math.max(bb[0], bb[2]), y2: Math.max(bb[1], bb[3]), ...(/Dash/.test(c.getAttribute('RectangleType') || '') ? { dash: true } : {}) });
                    else ignored++;
                } else if (nm === 'curve') {
                    const v = String(c.getAttribute('CurvePoints') || '').trim().split(/\s+/).map(Number);
                    if (v.length >= 4 && v.every(Number.isFinite)) { const pts = []; for (let i = 0; i + 1 < v.length; i += 6) pts.push([v[i], v[i + 1]]); if (pts.length >= 2) { const o = { t: 'curve', pts }; if (/Dash/.test(c.getAttribute('LineType') || '')) o.dash = true; const col = colOf(c); if (col) o.col = col; objs.push(o); } else ignored++; } else ignored++;
                } else if (!/^(colortable|fonttable|color|font|templategrid|stylesheet|scheme|step|annotation|objecttag|chemicalproperty|represent|splitter)$/.test(nm)) ignored++;
            });
        }
        walk(top);
        if (atoms.length > MAX_ATOMS || objs.length > MAX_OBJS) throw new Error('The scheme is too large.');
        // the document's own style (ChemDraw: File > Document Settings): kept for the picture in the SI
        const nv = (k, lo, hi) => { const v = Number(top.getAttribute(k)); return Number.isFinite(v) && v >= lo && v <= hi ? v : null; };
        const style = {}; const lw = nv('LineWidth', 0.1, 5), ls = nv('LabelSize', 4, 30), bl = nv('BondLength', 5, 60), bs = nv('BondSpacing', 5, 40), lf = nv('LabelFace', 0, 255);
        if (lw) style.lw = lw; if (ls) style.lab = ls; if (bl) style.bond = bl; if (bs) style.sp = bs / 100; if (lf !== null) style.labBold = !!(lf & 1);
        const bw = nv('BoldWidth', 0.2, 10), hs = nv('HashSpacing', 0.5, 10), mw = nv('MarginWidth', 0, 10);
        if (bw) style.bw = bw; if (hs) style.hs = hs; if (mw !== null) style.mw = mw;
        // scale: the median bond becomes 1 unit; text sits a little lower in our model (we anchor text on its baseline too)
        const L = bonds.map(b => Math.hypot(atoms[b.a].x - atoms[b.b].x, atoms[b.a].y - atoms[b.b].y)).filter(v => v > 0).sort((p, q) => p - q);
        const unit = L.length ? L[Math.floor(L.length / 2)] : PT_PER_UNIT, f = 1 / unit;
        atoms.forEach(a => { a.x *= f; a.y *= f; });
        objs.forEach(o => {
            if (TWO.includes(o.t)) { o.x1 *= f; o.y1 *= f; o.x2 *= f; o.y2 *= f; } else { o.x *= f; o.y *= f; }
            if (o.t === 'curve') o.pts = o.pts.map(q => [q[0] * f, q[1] * f]);
            if (o.t === 'text') { o.size = Math.round(Math.max(0.5, Math.min(3, (o.pt / unit) / ratioOf(Object.keys(style).length ? style : null))) * 100) / 100; delete o.pt; }
        });
        return Object.keys(style).length ? { atoms, bonds, objs, ignored, style } : { atoms, bonds, objs, ignored };
    }
    /** CDXML, MOL / SDF or SMILES text -> a drawing, or null. */
    function readAny(text) {
        const t = String(text || '').replace(/^\uFEFF/, '').trim();
        if (/<CDXML[\s>]/.test(t)) return readCDXML(t);
        const m = SIW.draw.readStructure(t);
        return m ? Object.assign(m, { objs: [] }) : null;
    }

    // ------------------------------------------------------------------ ChemDraw CDXML: write
    const xa = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    /** A drawing -> CDXML text (ChemDraw opens it and pastes it as an editable drawing). */
    function toCDXML(m) {
        const U = (m.style && m.style.bond) || PT_PER_UNIT, [x0, y0] = extentOf(m), X = x => ((x - x0) * U + 40).toFixed(2), Y = y => ((y - y0) * U + 40).toFixed(2);
        const used = [];
        const ci = c => { if (!isCol(c)) return ''; let k = used.indexOf(c.toLowerCase()); if (k < 0) { used.push(c.toLowerCase()); k = used.length - 1; } return ` color="${k + 4}"`; };
        let id = 1; const nid = () => id++;
        const parts = []; const seen = new Set();
        const nb = m.atoms.map(() => []); m.bonds.forEach(b => { nb[b.a].push(b.b); nb[b.b].push(b.a); });
        m.atoms.forEach((a, i) => { if (seen.has(i)) return; const comp = []; const st = [i]; seen.add(i); while (st.length) { const k = st.pop(); comp.push(k); nb[k].forEach(j => { if (!seen.has(j)) { seen.add(j); st.push(j); } }); } parts.push(comp); });
        const fid = f => (FONTS.indexOf(f) >= 0 ? 3 + FONTS.indexOf(f) : 3);
        const runsXML = (s, raw, col, f) => runs(s, raw).map(r => `<s font="${fid(f)}" size="9.5" face="${(r.k === 'sub' ? 32 : r.k === 'sup' ? 64 : 0) + (r.b ? 1 : 0) + (r.i ? 2 : 0)}"${col}>${xa(r.t)}</s>`).join('');
        let body = '';
        parts.forEach(comp => {
            const ids = new Map(); let f = `<fragment id="${nid()}">`;
            comp.forEach(i => {
                const a = m.atoms[i], k = nid(); ids.set(i, k);
                const z = a.lab ? 0 : C.Z(a.el);
                f += `<n id="${k}" p="${X(a.x)} ${Y(a.y)}"${z && z !== 6 ? ` Element="${z}"` : ''}${a.charge ? ` Charge="${a.charge}"` : ''}${a.lab ? ' NodeType="Unspecified"' : ''}${ci(a.col)}`;
                if (a.lab) { const left = nb[i].length === 1 && m.atoms[nb[i][0]].x > a.x + 0.01; f += `><t p="${X(a.x - 0.25)} ${Y(a.y + 0.25)}"${left ? ' LabelJustification="Right" LabelAlignment="Right"' : ''}><s font="3" size="10" face="${96 + (a.bold ?? (m.style && m.style.labBold) ? 1 : 0)}"${ci(a.col)}>${xa(a.lab)}</s></t></n>`; }
                else f += '/>';
            });
            m.bonds.forEach(b => {
                if (!ids.has(b.a) || !ids.has(b.b)) return;
                f += `<b id="${nid()}" B="${ids.get(b.a)}" E="${ids.get(b.b)}"${b.order > 1 ? ` Order="${b.order}"` : ''}${b.stereo === 1 ? ' Display="WedgeBegin"' : b.stereo === -1 ? ' Display="WedgedHashBegin"' : b.disp ? ` Display="${{ bold: 'Bold', wavy: 'Wavy', dash: 'Dash', hollow: 'HollowWedgeBegin', dative: 'Dative', hashed: 'Hash' }[b.disp]}"` : ''}${ci(b.col)}/>`;
            });
            body += f + '</fragment>';
        });
        (m.objs || []).forEach(o => {
            if (o.t === 'arrow') {
                if (o.k === 'line') { body += `<graphic id="${nid()}" BoundingBox="${X(o.x2)} ${Y(o.y2)} ${X(o.x1)} ${Y(o.y1)}" GraphicType="Line"${ci(o.col)}/>`; return; }
                const k = o.k || 'full', extra = { res: ' ArrowheadTail="Full"', dash: ' LineType="Dashed"', eq: ' ArrowheadTail="HalfLeft" ArrowShaftSpacing="400"', retro: ' LineType="Double"', nogo: ' NoGo="Cross"', fish: '', curve: '', full: '' }[k] || '';
                const head = k === 'eq' || k === 'fish' ? 'HalfLeft' : 'Full', type = k === 'retro' ? 'Angle' : 'Solid';
                let arc = '';
                if (k === 'curve' || k === 'fish') {
                    // ChemDraw stores a curved arrow as an arc of a circle: centre, axis ends and the angle swept
                    const L = Math.hypot(o.x2 - o.x1, o.y2 - o.y1) || 1, bnd = Number.isFinite(o.bend) ? o.bend : 0.35, h = Math.abs(bnd) * L / 2, sg = bnd < 0 ? -1 : 1;
                    if (h > 1e-3) {
                        const r = (L * L / 4 + h * h) / (2 * h), nx = (o.y2 - o.y1) / L * sg, ny = -(o.x2 - o.x1) / L * sg, mx = (o.x1 + o.x2) / 2, my = (o.y1 + o.y2) / 2;
                        const cx = mx - nx * (r - h), cy = my - ny * (r - h), th = 2 * Math.asin(Math.min(1, L / (2 * r))) * 180 / Math.PI;
                        arc = ` Center3D="${X(cx)} ${Y(cy)} 0" MajorAxisEnd3D="${X(cx + r)} ${Y(cy)} 0" MinorAxisEnd3D="${X(cx)} ${Y(cy + r)} 0" AngularSize="${(th * sg).toFixed(2)}"`;
                    }
                }
                body += `<arrow id="${nid()}" BoundingBox="${X(Math.min(o.x1, o.x2))} ${Y(Math.min(o.y1, o.y2))} ${X(Math.max(o.x1, o.x2))} ${Y(Math.max(o.y1, o.y2))}" FillType="None" ArrowheadHead="${head}" ArrowheadType="${type}" HeadSize="${o.hs || 660}" ArrowheadCenterSize="${o.hc || 577}" ArrowheadWidth="${o.hw || 200}" Head3D="${X(o.x2)} ${Y(o.y2)} 0" Tail3D="${X(o.x1)} ${Y(o.y1)} 0"${arc}${extra}${ci(o.col)}/>`;
            }
            else if (o.t === 'curve') { const q = [X(o.pts[0][0]) + ' ' + Y(o.pts[0][1])]; for (let i = 1; i < o.pts.length; i++) { const a = o.pts[i - 1], b2 = o.pts[i]; q.push(`${X(a[0] + (b2[0] - a[0]) / 3)} ${Y(a[1] + (b2[1] - a[1]) / 3)}`, `${X(a[0] + 2 * (b2[0] - a[0]) / 3)} ${Y(a[1] + 2 * (b2[1] - a[1]) / 3)}`, `${X(b2[0])} ${Y(b2[1])}`); } body += `<curve id="${nid()}" CurvePoints="${q.join(' ')}"${o.dash ? ' LineType="Dashed"' : ''}${ci(o.col)}/>`; }
            else if (o.t === 'bracket') body += `<graphic id="${nid()}" BoundingBox="${X(o.x1)} ${Y(o.y1)} ${X(o.x2)} ${Y(o.y2)}" GraphicType="Bracket" BracketType="${o.k === 'rd' ? 'RoundPair' : 'SquarePair'}"${ci(o.col)}/>` + (o.lab ? `<t id="${nid()}" p="${X(o.x2 + 0.1)} ${Y(o.y2 + 0.3)}"><s font="3" size="8" face="0"${ci(o.col)}>${xa(o.lab)}</s></t>` : '');
            else if (o.t === 'box' && o.oval) body += `<graphic id="${nid()}" BoundingBox="${X((o.x1 + o.x2) / 2)} ${Y((o.y1 + o.y2) / 2)} ${X(o.x2)} ${Y(o.y2)}" GraphicType="Oval"${o.dash ? ' OvalType="Dashed"' : ''}${ci(o.col)}/>`;
            else if (o.t === 'box') body += `<graphic id="${nid()}" BoundingBox="${X(o.x1)} ${Y(o.y1)} ${X(o.x2)} ${Y(o.y2)}" GraphicType="Rectangle"${o.dash ? ' RectangleType="Dashed RoundEdge"' : ' RectangleType="RoundEdge"'}${ci(o.col)}/>`;
            else if (o.t === 'plus') body += `<t id="${nid()}" p="${X(o.x - 0.2)} ${Y(o.y + 0.25)}"><s font="3" size="10" face="0"${ci(o.col)}>+</s></t>`;
            else if (o.t === 'text') {
                const lines = String(o.s).split('\n'), j = o.al === 'c' ? 'Center' : o.al === 'r' ? 'Right' : '';
                body += `<t id="${nid()}" p="${X(o.x)} ${Y(o.y)}"${j ? ` Justification="${j}" CaptionJustification="${j}"` : ''}>${lines.map((l, k) => runsXML(l + (k < lines.length - 1 ? '\n' : ''), o.raw, ci(o.col), o.f)).join('')}</t>`;
            }
        });
        const table = ['<color r="1" g="1" b="1"/>', '<color r="0" g="0" b="0"/>'].concat(used.map(c => `<color r="${(parseInt(c.slice(1, 3), 16) / 255).toFixed(3)}" g="${(parseInt(c.slice(3, 5), 16) / 255).toFixed(3)}" b="${(parseInt(c.slice(5, 7), 16) / 255).toFixed(3)}"/>`)).join('');
        return `<?xml version="1.0" encoding="UTF-8" ?>\n<!DOCTYPE CDXML SYSTEM "http://www.cambridgesoft.com/xml/cdxml.dtd" >\n<CDXML CreationProgram="LogiDFT" BondLength="${U}" LabelFont="3" LabelSize="${(m.style && m.style.lab) || 10}" LabelFace="${m.style && m.style.labBold ? 97 : 96}" BondSpacing="${Math.round(((m.style && m.style.sp) || 0.18) * 100)}" CaptionFont="3" CaptionSize="${(m.style && m.style.lab) || 10}" LineWidth="${(m.style && m.style.lw) || 0.6}" BoldWidth="${(m.style && m.style.bw) || 2}" HashSpacing="${(m.style && m.style.hs) || 2.7}" MarginWidth="${m.style && m.style.mw !== undefined ? m.style.mw : 2}"><colortable>${table}</colortable><fonttable>${FONTS.map((f, k) => `<font id="${3 + k}" charset="iso-8859-1" name="${f}"/>`).join('')}</fonttable><page id="${nid()}">${body}</page></CDXML>\n`;
    }

    // ------------------------------------------------------------------ reading the scheme: roles and reaction table
    const SOLVENTS = ['toluene', 'benzene', 'THF', '2-MeTHF', 'CH2Cl2', 'DCM', 'CHCl3', 'MeCN', 'DMF', 'DMA', 'DMAc', 'DMSO', 'NMP', '1,4-dioxane', 'dioxane', 'DCE', '1,2-DCE', 'MeOH', 'EtOH', 'iPrOH', 'tBuOH', 'EtOAc', 'Et2O', 'MTBE', 'acetone', 'HFIP', 'TFE', 'PhCF3', 'DMC', 'water', 'H2O', 'hexane', 'hexanes', 'pentane', 'heptane', 'xylene', 'mesitylene', 'PhCl', 'AcOH', 'TFA', 'pyridine', 'CCl4', 'DME', 'CPME', 'sulfolane'];
    const isSolvent = s => s.split(/\s*[/:]\s*/).every(p => SOLVENTS.some(x => x.toLowerCase() === p.toLowerCase()));
    const plainText = s => String(s || '').replace(/\^\{\s*[o0°]\s*\}\s*C/g, '°C').replace(/[_^]\{([^}]*)\}/g, '$1').replace(/\*/g, '').replace(/(\d)\s*o\s*C\b/g, '$1 °C');
    /** Splits on commas, semicolons and line breaks outside brackets. */
    function items(s) {
        const out = []; let depth = 0, cur = '';
        for (const ch of s) {
            if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth = Math.max(0, depth - 1);
            if (depth === 0 && /[,;\n]/.test(ch)) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += ch;
        }
        if (cur.trim()) out.push(cur.trim());
        return out;
    }
    const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
    /** One item of the conditions: what it is and what it fills. */
    function classify(it) {
        const s = plainText(it).trim(), low = s.toLowerCase();
        let m;
        if (/^(rt|r\.t\.|room temp(erature)?|ambient temp(erature)?)$/i.test(s)) return { kind: 'temp', temp: 'rt', text: s };
        if (/^[-−–]?\d+(?:\.\d+)?\s*°\s*C\s*(?:to|→|-|–)\s*(?:rt|r\.t\.|room temp(?:erature)?|[-−–]?\d+(?:\.\d+)?\s*°\s*C)$/i.test(s)) return { kind: 'temp', temp: s.replace(/^[−–]/, '-'), text: s };
        if ((m = /^(-?\d+(?:\.\d+)?)\s*°?\s*C$/.exec(s)) || (m = /^(?:−|–)(\d+(?:\.\d+)?)\s*°?\s*C$/.exec(s))) return { kind: 'temp', temp: /^[−–]/.test(s) ? '-' + m[1] : m[1], text: s };
        if (/^\d+(?:\.\d+)?\s*(h|hr|hrs|min|d|days?|hours?|minutes?)$/i.test(s)) return { kind: 'time', time: s, text: s };
        if ((m = /\b(\d{3})\s*nm\b/.exec(s))) return { kind: 'light', light: m[1], text: s };
        if (/\bLEDs?\b|\bhν\b|\bhv\b|irradiat|\blight\b|\blamp\b/i.test(s)) return { kind: 'light', light: s, text: s };
        if ((m = /^(N2|N₂|Ar|argon|nitrogen|air|O2|O₂)(\s*\(?\d*\s*(atm|bar)?\)?)?(\s*atm(osphere)?)?$/i.exec(s))) { const g = m[1].toLowerCase(); return { kind: 'atm', atm: /^n/.test(g) ? 'N2' : /^ar/.test(g) ? 'Ar' : /^air/.test(g) ? 'air' : '', text: s }; }
        if ((m = /^(\d*\.?\d+)\s*M$/.exec(s))) return { kind: 'conc', conc: m[1], text: s };
        const par = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(s), name = (par ? par[1] : s).trim(), inside = par ? par[2] : '';
        if (name && isSolvent(name)) { const c = /(\d*\.?\d+)\s*M\b/.exec(inside); const v = /(\d*\.?\d+)\s*mL\b/.exec(inside); const ratio = /^\s*\d+(?:\.\d+)?\s*:\s*\d+(?:\.\d+)?(?:\s*:\s*\d+(?:\.\d+)?)?\s*$/.test(inside) ? ` (${inside.trim()})` : ''; return { kind: 'solvent', solvent: name + ratio, conc: c ? c[1] : '', vol: v ? v[1] : '', text: s }; }
        let equiv = '';
        if ((m = /(\d*\.?\d+)\s*mol\s*%/i.exec(inside || s))) equiv = String(Math.round(num(m[1]) * 10) / 1000);
        else if ((m = /(\d*\.?\d+)\s*equiv/i.exec(inside || s))) equiv = m[1];
        if (!name || low === '+') return null;
        return { kind: 'reagent', name: par && /mol\s*%|equiv/i.test(inside) ? name : (equiv ? name.replace(/\s*\d*\.?\d+\s*(mol\s*%|equiv\.?)/i, '').trim() : s), equiv, text: s };
    }
    /**
     * What the scheme says: structures (with formula, MW, compound number, equiv, yield) by side of the main arrow,
     * and the text above / below it read as reagents, solvent, temperature, time, light and atmosphere.
     */
    function readScheme(m, P, overrides) {
        overrides = overrides || {};
        const out = { items: [], arrow: null };
        const nb = m.atoms.map(() => []); m.bonds.forEach(b => { nb[b.a].push(b.b); nb[b.b].push(b.a); });
        const comps = [], seen = new Set();
        m.atoms.forEach((a, i) => { if (seen.has(i)) return; const c = []; const st = [i]; seen.add(i); while (st.length) { const k = st.pop(); c.push(k); nb[k].forEach(j => { if (!seen.has(j)) { seen.add(j); st.push(j); } }); } comps.push(c); });
        const arrows = (m.objs || []).filter(o => o.t === 'arrow').sort((p, q) => Math.hypot(q.x2 - q.x1, q.y2 - q.y1) - Math.hypot(p.x2 - p.x1, p.y2 - p.y1));
        const A = arrows[0] || null; out.arrow = A;
        const L = A ? Math.hypot(A.x2 - A.x1, A.y2 - A.y1) || 1 : 1, ux = A ? (A.x2 - A.x1) / L : 1, uy = A ? (A.y2 - A.y1) / L : 0;
        const along = (x, y) => A ? ((x - A.x1) * ux + (y - A.y1) * uy) / L : 0;
        const across = (x, y) => A ? ((x - A.x1) * uy - (y - A.y1) * ux) : 0;   // > 0 below a left-to-right arrow (y down)
        const texts = (m.objs || []).filter(o => o.t === 'text').map(o => ({ o, s: plainText(o.s), used: false }));
        const structs = comps.map(c => {
            let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; c.forEach(i => { const a = m.atoms[i]; x0 = Math.min(x0, a.x); x1 = Math.max(x1, a.x); y0 = Math.min(y0, a.y); y1 = Math.max(y1, a.y); });
            const f = formulaInfo(m, new Set(c));
            return { atoms: c, box: [x0, y0, x1, y1], cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, formula: f.formula, mw: f.mw, unknown: f.unknown };
        }).filter(s => s.formula);
        // captions: text under (or beside) a structure: compound number, equiv, yield
        structs.forEach(s => {
            texts.forEach(t => {
                if (t.used) return;
                const w = Math.max(...t.s.split('\n').map(l => l.length)) * 0.34 * (t.o.size || 1);
                const tx = t.o.al === 'l' ? t.o.x + w / 2 : t.o.al === 'r' ? t.o.x - w / 2 : t.o.x, ty = t.o.y;
                const inZone = A && along(tx, ty) >= -0.05 && along(tx, ty) <= 1.05 && Math.abs(across(tx, ty)) < 5;
                if (tx > s.box[0] - 1.2 && tx < s.box[2] + 1.2 && ty > s.box[3] - 0.2 && ty < s.box[3] + 3.2 && !inZone) {
                    t.used = true; s.caption = (s.caption ? s.caption + ' ' : '') + t.s;
                }
            });
            const cap = s.caption || '';
            const ids = (P && P.compounds || []).map(c => c.id);
            const tok = cap.replace(/\d*\.?\d+\s*(?:mmol|µmol|mol\s*%|equiv\.?|%|mg|g|mL|µL|M)(?![A-Za-z])/gi, ' ').split(/[\s,;()]+/).filter(Boolean);
            s.id = tok.find(x => ids.includes(x)) || (tok.find(x => /^\d+[a-z]{0,2}$/.test(x)) || '');
            s.known = !!s.id && ids.includes(s.id);
            let mm;
            if ((mm = /(\d*\.?\d+)\s*mmol/i.exec(cap))) s.mmol = mm[1];
            if ((mm = /(\d*\.?\d+)\s*equiv/i.exec(cap))) s.equiv = mm[1];
            else if ((mm = /(\d*\.?\d+)\s*mol\s*%/i.exec(cap))) s.equiv = String(Math.round(num(mm[1]) * 10) / 1000);
            if ((mm = /(\d+(?:\.\d+)?)\s*%(?!\s*ee)(?!\s*\w*\s*mol)/i.exec(cap)) && !/mol\s*%/i.test(cap)) s.yield = mm[1];
        });
        const role0 = s => {
            if (!A) return 'structure';
            const t = along(s.cx, s.cy);
            if (t < 0) return 'reactant'; if (t > 1) return 'product';
            return 'reagent';
        };
        structs.forEach(s => {
            const key = 's:' + s.cx.toFixed(1) + ',' + s.cy.toFixed(1);
            const role = overrides[key] || role0(s);
            out.items.push({ key, type: 'structure', atoms: s.atoms, role, label: s.id || s.formula, formula: s.formula, mw: s.mw, id: s.id, known: s.known, mmol: s.mmol || '', equiv: s.equiv || '', yield: s.yield || '', caption: s.caption || '', unknown: s.unknown });
        });
        if (A) {
            texts.forEach(t => {
                if (t.used) return;
                const w = Math.max(...t.s.split('\n').map(l => l.length)) * 0.34 * (t.o.size || 1);
                const tx = t.o.al === 'l' ? t.o.x + w / 2 : t.o.al === 'r' ? t.o.x - w / 2 : t.o.x;
                const along0 = along(tx, t.o.y), acr = across(tx, t.o.y);
                if (along0 < -0.15 || along0 > 1.15 || Math.abs(acr) > 5) return;
                items(t.s).forEach(it => {
                    const c = classify(it); if (!c) return;
                    const key = 't:' + it;
                    const role = overrides[key] || (c.kind === 'reagent' ? (num(c.equiv) !== null && num(c.equiv) < 0.5 ? 'catalyst' : 'reagent') : c.kind === 'solvent' ? 'solvent' : 'conditions');
                    out.items.push(Object.assign({ key, type: 'text', role, label: c.text }, c));
                });
            });
        }
        return out;
    }
    /** Atoms ids of drawing m as a plain molecule, group labels drawn out (CO2Me → atoms); { mol } or { reason }. */
    function plainMol(m, ids) {
        ids = ids.slice().sort((a, b) => a - b); const map = new Map(ids.map((v, k) => [v, k]));
        const sub = { atoms: ids.map(i => { const a = m.atoms[i]; return { el: a.lab ? 'C' : a.el, x: a.x, y: a.y, charge: a.charge || 0, radical: a.radical || 0, lab: a.lab }; }), bonds: m.bonds.filter(b => map.has(b.a) && map.has(b.b)).map(b => ({ a: map.get(b.a), b: map.get(b.b), order: b.order, stereo: b.stereo || 0 })) };
        if (!sub.atoms.some(a => a.lab)) return { mol: { atoms: sub.atoms.map(a => ({ el: a.el, x: a.x, y: a.y, charge: a.charge, radical: a.radical })), bonds: sub.bonds } };
        const bad = sub.atoms.filter(a => a.lab && !EXPAND[a.lab]).map(a => a.lab); if (bad.length) return { reason: `${bad.join(', ')} is not a known group.` };
        const tmp = new NS.Sketcher(doc.createElement('canvas'), {}); tmp.setMol(sub, { fit: false });
        for (let i = tmp.mol.atoms.length - 1; i >= 0; i--) {
            const a = tmp.mol.atoms[i]; if (!a.lab) continue;
            const nb = tmp.neighbours(i); if (nb.length !== 1) return { reason: `The label ${a.lab} is not on a bond end.` };
            const lab = a.lab; tmp.removeAtom(i); tmp.placeGroup(EXPAND[lab], nb[0] > i ? nb[0] - 1 : nb[0], 0, 0);
        }
        return { mol: { atoms: tmp.mol.atoms.map(a => ({ el: a.el, x: a.x, y: a.y, charge: a.charge || 0, radical: a.radical || 0 })), bonds: tmp.mol.bonds.map(b => ({ a: b.a, b: b.b, order: b.order, stereo: b.stereo || 0 })) } };
    }
    /**
     * The structure that names the compound: the only structure of a drawing without arrows, or the product of a scheme.
     * Labels are drawn out first (CO2Me → atoms), then named offline. { ok, name, formula, mol, which, id } or { ok: false, reason }.
     */
    function nameTarget(m, P) {
        if (!m || !m.atoms || !m.atoms.length || !SIW.iupac) return null;
        const R = readScheme(m, P, {}), arrows = (m.objs || []).some(o => o.t === 'arrow' && o.k !== 'line');
        let item = null, which = 'single';
        const S2 = R.items.filter(x => x.type === 'structure');
        if (!arrows) { if (S2.length !== 1) return { ok: false, reason: 'Draw one structure (or a scheme with an arrow) to name the compound.' }; item = S2[0]; }
        else { const pr = S2.filter(x => x.role === 'product'); if (pr.length !== 1) return { ok: false, reason: pr.length ? 'More than one product: the name is not filled in.' : 'No product right of the arrow.' }; item = pr[0]; which = 'product'; }
        const ids = item.atoms.slice().sort((a, b) => a - b), map = new Map(ids.map((v, k) => [v, k]));
        const sub = { atoms: ids.map(i => { const a = m.atoms[i]; return { el: a.lab ? 'C' : a.el, x: a.x, y: a.y, charge: a.charge || 0, radical: a.radical || 0, lab: a.lab }; }), bonds: m.bonds.filter(b => map.has(b.a) && map.has(b.b)).map(b => ({ a: map.get(b.a), b: map.get(b.b), order: b.order, stereo: b.stereo || 0 })) };
        let mol = sub;
        if (sub.atoms.some(a => a.lab)) {
            const bad = sub.atoms.filter(a => a.lab && !EXPAND[a.lab]).map(a => a.lab); if (bad.length) return { ok: false, reason: `${bad.join(', ')} is not a group the name code knows.` };
            const tmp = new NS.Sketcher(doc.createElement('canvas'), {}); tmp.setMol(sub, { fit: false });
            for (let i = tmp.mol.atoms.length - 1; i >= 0; i--) {
                const a = tmp.mol.atoms[i]; if (!a.lab) continue;
                const nb = tmp.neighbours(i); if (nb.length !== 1) return { ok: false, reason: `The label ${a.lab} is not on a bond end.` };
                const lab = a.lab; tmp.removeAtom(i); tmp.placeGroup(EXPAND[lab], nb[0] > i ? nb[0] - 1 : nb[0], 0, 0);
            }
            mol = { atoms: tmp.mol.atoms.map(a => ({ el: a.el, x: a.x, y: a.y, charge: a.charge || 0, radical: a.radical || 0 })), bonds: tmp.mol.bonds.map(b => ({ a: b.a, b: b.b, order: b.order, stereo: b.stereo || 0 })) };
        }
        let style = 'iupac'; try { if (root.localStorage.getItem('logidft.siw.nameStyle') === 'chemdraw') style = 'chemdraw'; } catch (e) { /* private mode */ }
        let g; try { g = SIW.iupac.name(mol, { style }); } catch (e) { g = { ok: false, reason: e.message }; }
        const f = formulaInfo(m, new Set(ids));
        return g.ok ? { ok: true, name: g.name, formula: f.formula, mol: SIW.draw.cleanMol(mol), which, id: item.id || '' } : { ok: false, reason: 'Cannot name: ' + g.reason, which };
    }
    /** The reaction table fields the scheme gives (only those it gives). */
    function toReaction(R) {
        const rows = [], fx = {};
        const reactants = R.items.filter(x => x.role === 'reactant').sort((p, q) => (num(p.equiv) || 1) - (num(q.equiv) || 1));
        const lim = reactants.find(x => !x.equiv || num(x.equiv) === 1) || reactants[0];
        const row = (x, eq) => ({ name: x.id || x.formula, equiv: eq, mw: x.known ? '' : (x.mw ? x.mw.toFixed(2) : '') });
        if (lim) { rows.push(row(lim, lim.equiv || '1.0')); if (num(lim.mmol)) fx.scale = String(Math.round(num(lim.mmol) / (num(lim.equiv) || 1) * 1000) / 1000); }
        reactants.filter(x => x !== lim).forEach(x => rows.push(row(x, x.equiv || '')));
        R.items.filter(x => x.role === 'reagent' || x.role === 'catalyst').forEach(x => {
            if (x.type === 'structure') rows.push(row(x, x.equiv || ''));
            else rows.push({ name: x.name || x.label, equiv: x.equiv || '', mw: '' });
        });
        R.items.filter(x => x.type === 'text').forEach(x => {
            if (x.role === 'solvent' || x.kind === 'solvent') { if (x.solvent) fx.solvent = x.solvent; if (x.conc) fx.conc = x.conc; if (x.vol) fx.vol = x.vol; }
            if (x.role === 'ignore') return;
            if (x.kind === 'temp') fx.temp = x.temp; if (x.kind === 'time') fx.time = x.time; if (x.kind === 'light') fx.light = x.light;
            if (x.kind === 'atm' && x.atm) fx.atm = x.atm; if (x.kind === 'conc') fx.conc = x.conc;
        });
        const prod = R.items.find(x => x.role === 'product');
        return { rows: rows.map(r => Object.assign({ conc: '', amount: '' }, r)), fields: fx, product: prod ? { id: prod.id, yield: prod.yield } : null };
    }

    /** A template as a drawing: chair coordinates, or a SMILES laid out with wedges chosen to give the wanted R/S. */
    function templateMol(name) {
        let t = null; TEMPLATES.forEach(g => g[1].forEach(x => { if (x[0] === name) t = x; }));
        if (!t) return null;
        if (t[1] === 'adamantane' || t[1] === 'norbornane') {
            let P3, B;
            if (t[1] === 'adamantane') { P3 = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1], [2, 0, 0], [-2, 0, 0], [0, 2, 0], [0, -2, 0], [0, 0, 2], [0, 0, -2]]; B = [[4, 0], [4, 1], [5, 2], [5, 3], [6, 0], [6, 2], [7, 1], [7, 3], [8, 0], [8, 3], [9, 1], [9, 2]]; }
            else { P3 = [[1.13, 0, 0], [0.78, 1.25, -0.45], [-0.78, 1.25, -0.45], [-1.13, 0, 0], [-0.78, -1.25, -0.45], [0.78, -1.25, -0.45], [0, 0, 0.95]]; B = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6], [3, 6]]; }
            const ry = 0, rx = t[1] === 'adamantane' ? 1.19 : -0.25;   // views found to separate atoms and bonds best
            const pr = ([x, y, z]) => { const x1 = x * Math.cos(ry) + z * Math.sin(ry), z1 = -x * Math.sin(ry) + z * Math.cos(ry); const y2 = y * Math.cos(rx) - z1 * Math.sin(rx); return [x1, -y2]; };
            const P = P3.map(pr), L = B.reduce((q, [a, b]) => q + Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]), 0) / B.length;
            return { atoms: P.map(([x, y]) => ({ el: 'C', x: x / L, y: y / L, charge: 0, radical: 0 })), bonds: B.map(([a, b]) => ({ a, b, order: 1, stereo: 0 })), objs: [] };
        }
        if (t[1] === 'chair') {
            const P = [[1, -0.24], [0.5, 0.465], [-0.5, -0.017], [-1, 0.24], [-0.5, -0.465], [0.5, 0.017]].map(([x, y]) => [x * 1.15, y * 1.15]);
            return { atoms: P.map(([x, y]) => ({ el: 'C', x, y, charge: 0, radical: 0 })), bonds: P.map((q, k) => ({ a: k, b: (k + 1) % 6, order: 1, stereo: 0 })), objs: [] };
        }
        const m = SIW.draw.readStructure(t[1]); if (!m) return null;
        m.objs = [];
        const want = t[2] || [];
        if (want.length && SIW.iupac && SIW.iupac._stereo) {
            const ring = new Set(); try { NS.chem.buildGraph(m).rings.forEach(r => r.forEach(k => ring.add(k))); } catch (e) { /* no rings */ }
            const rsOf = i => { try { const e = SIW.iupac._stereo(m).find(x => x[0] === i); return e ? e[1] : null; } catch (x) { return null; } };
            want.forEach(([i, lab]) => {
                const nb = m.bonds.map((b, j) => [b, j]).filter(([b]) => (b.a === i || b.b === i) && !b.stereo && b.order === 1);
                const pick = nb.find(([b]) => !ring.has(b.a === i ? b.b : b.a)) || nb[0]; if (!pick) return;
                const b = pick[0]; if (b.b === i) { b.b = b.a; b.a = i; }
                b.stereo = 1; if (rsOf(i) !== lab) b.stereo = -1; if (rsOf(i) !== lab) b.stereo = 0;
            });
        }
        return m;
    }

    // ------------------------------------------------------------------ the dialog
    // ------------------------------------------------------------------ the window (laid out like ChemDraw: menus, tool palette, white page)
    const S = { dlg: null, sk: null, opts: null, over: {}, R: null, timer: 0, size: { unit: '%', w: 100, h: 100, lock: true }, fly: {} };
    const ROLES = [['reactant', 'starting material'], ['reagent', 'reagent'], ['catalyst', 'catalyst'], ['solvent', 'solvent'], ['conditions', 'conditions'], ['product', 'product'], ['ignore', 'not in the table']];
    const svg = (d, extra) => `<svg viewBox="0 0 24 24" aria-hidden="true"${extra || ''}>${d}</svg>`;
    const P = d => `<path d="${d}"/>`;
    // sub-palettes: [value, title, icon]; the choice stays on the palette button, as in ChemDraw
    const FLY = {
        bond: { tool: 'bond', items: [
            ['bond', 'Single bond', svg(P('M5 19L19 5'))], ['double', 'Double bond', svg(P('M4 16L16 4M8 20L20 8'))], ['triple', 'Triple bond', svg(P('M3 15L15 3M6 18L18 6M9 21L21 9'))],
            ['wedge', 'Wedge (towards you)', svg('<path d="M5 19L19 4v8z" fill="currentColor"/>')], ['hash', 'Hashed wedge (away from you)', svg(P('M6 18l1-1M9 15l2-2M12 12l3-3M15 9l4-4'))],
            ['s:bold', 'Bold bond', svg('<path d="M5 19L19 5" stroke-width="4.500"/>')], ['s:hollow', 'Hollow wedge', svg(P('M5 19L19 4v8z'))], ['s:wavy', 'Wavy bond (unknown stereo)', svg(P('M4 18c2-1 1-3 3-4s3 0 4-2 1-3 3-4 3 0 4-2'))],
            ['s:dash', 'Dashed bond', svg(P('M5 19l2-2M9 15l2-2M13 11l2-2M17 7l2-2'))], ['s:dative', 'Dative bond', svg(P('M4 20L17 7M13 6h5v5'))]] },
        el: { tool: 'atom', items: ['C', 'H', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I', 'B', 'Si'].map(e => [e, 'Atom ' + e, `<b>${e}</b>`]).concat([['pt', 'Periodic table…', svg(P('M3 4h18v16H3zM3 9h18M3 14h18M8 4v16M13 4v16M18 4v16'))]]).concat(['R', 'R1', 'R2', 'R3', 'R4', 'X', 'Ar', 'Nu', 'E', 'LG', 'PG'].map(g => ['g:' + g, 'Generic label ' + g + ' (click an atom or empty space)', `<b>${g.replace(/^R(\d)$/, 'R<sup>$1</sup>')}</b>`])) },
        pen: { tool: 'pen', items: [['solid', 'Freehand curve', svg(P('M4 18c3-9 6 3 9-6s5-4 7-6'))], ['dash', 'Dashed freehand curve', svg('<path d="M4 18c3-9 6 3 9-6s5-4 7-6" stroke-dasharray="3 2"/>')]] },
        arrow: { tool: 'arrow', items: [
            ['full', 'Reaction arrow', svg(P('M3 12h16M14 8l5 4-5 4'))], ['dash', 'Dashed arrow', svg('<path d="M3 12h16M14 8l5 4-5 4" stroke-dasharray="3 2"/>')], ['eq', 'Equilibrium', svg(P('M3 9h17l-4-3M21 15H4l4 3'))],
            ['res', 'Resonance', svg(P('M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4'))], ['retro', 'Retrosynthetic', svg(P('M3 10h14M3 14h14M15 6l6 6-6 6'))], ['nogo', 'No reaction', svg(P('M3 12h16M14 8l5 4-5 4M8 9l4 6M12 9l-4 6'))],
            ['curve', 'Curved arrow (2 e⁻)', svg(P('M4 17C6 7 16 5 19 12M15 11l4 1 1-4'))], ['fish', 'Fishhook (1 e⁻)', svg(P('M4 17C6 7 16 5 19 12M15 11l4 1'))], ['line', 'Line', svg(P('M4 12h16'))]] },
        bracket: { tool: 'bracket', items: [['sq', 'Square brackets [ ]', svg(P('M8 4H5v16h3M16 4h3v16h-3'))], ['rd', 'Round brackets ( )', svg(P('M8 4c-4 4-4 12 0 16M16 4c4 4 4 12 0 16'))]] },
        sym: { tool: 'charge+', items: [['charge+', 'Positive charge (click an atom)', svg(P('M12 6v12M6 12h12'))], ['charge-', 'Negative charge (click an atom)', svg(P('M6 12h12'))], ['radical', 'Radical (click an atom)', svg('<circle cx="12" cy="12" r="3" fill="currentColor"/>')], ['lp', 'Lone pair (click an atom)', svg('<circle cx="9" cy="12" r="1.800" fill="currentColor"/><circle cx="15" cy="12" r="1.800" fill="currentColor"/>')], ['map', 'Atom-to-atom map number (click atoms in order)', `<b>1</b>`]] },
        box: { tool: 'box', items: [['solid', 'Box', svg('<rect x="4" y="6" width="16" height="12" rx="2"/>')], ['dash', 'Dashed box', svg('<rect x="4" y="6" width="16" height="12" rx="2" stroke-dasharray="3 2"/>')], ['oval', 'Oval', svg('<ellipse cx="12" cy="12" rx="8" ry="6"/>')]] },
        orb: { tool: 'orb', items: [['p', 'p orbital', svg(P('M12 12c-3-7 3-7 0 0zM12 12c3 7-3 7 0 0z'))], ['s', 's orbital', svg('<circle cx="12" cy="12" r="6"/>')], ['sp3', 'sp³ hybrid', svg(P('M12 13c-4-8 4-8 0 0zM12 13c1 3-1 3 0 0z'))], ['d', 'd orbital', svg(P('M12 12c-6-2-6-6 0 0zM12 12c6 2 6 6 0 0zM12 12c2-6 6-6 0 0zM12 12c-2 6-6 6 0 0z'))]] },
        tpl: { tool: 'tpl', items: [] }
    };
    TEMPLATES.forEach(g => g[1].forEach(t => FLY.tpl.items.push([t[0], t[0], `<span class="swc-tn">${esc(t[0])}</span>`, g[0]])));
    const RINGS_P = [[3, 0, 'Cyclopropane', 'M12 5l7 12H5z'], [4, 0, 'Cyclobutane', 'M6 6h12v12H6z'], [5, 0, 'Cyclopentane', 'M12 4l8 6-3 9H7l-3-9z'], [6, 0, 'Cyclohexane', 'M12 3l8 4.600v9.200L12 21l-8-4.200V7.600z'], ['chair', 0, 'Cyclohexane chair', 'M3 13l5-4 6 1 7-3-5 6-6-1z'], [6, 1, 'Benzene', 'M12 3l8 4.600v9.200L12 21l-8-4.200V7.600zM9.200 12a2.800 2.800 0 1 0 5.600 0a2.800 2.800 0 1 0 -5.600 0'], [7, 0, 'Cycloheptane', 'M12 3l7 3.500 1.800 7.500-5 6H8.200l-5-6L5 6.500z'], [8, 0, 'Cyclooctane', 'M9 3h6l5 5v8l-5 5H9l-5-5V8z']];
    const HINT = {
        hilite: 'Highlight: click an atom or bond to shade it (click again to clear). Click the tool again for the colour.', rfill: 'Ring fill: click inside a ring to shade it (click again to clear). Click the tool again for the colour.',
        lasso: 'Lasso: drag around atoms and objects; double-click a structure to select it. Drag the selection to move, a corner handle to scale, the blue dot to rotate. Arrow keys nudge.',
        bond: 'Bond: click an atom to grow a bond, click a bond to change its order, drag for any direction. Over an atom: type an element (C N O S F P B I L=Cl R=Br) or press Enter for a label.',
        atom: 'Element: click an atom to change it, click empty space to place one, drag to draw a bond to it.',
        text: 'Text: click empty space to type; click an atom to type its label (Me, CO2Me, OTBS). Select characters, then B / I / X₂ / X² in the bar.',
        chain: 'Chain: drag; the bond count follows the drag (Shift: other side).', arrow: 'Arrow: drag from tail to head (15° steps; Shift: any angle). A click makes a standard arrow.',
        plus: 'Plus: click to place.', bracket: 'Brackets: drag around a structure; double-click a bracket for its label (n, ‡).', box: 'Box: drag; click its edge to select it.',
        orb: 'Orbital: click an atom or empty space; double-click to turn it 45°.', tlc: 'TLC plate: drag, then type the lanes (Co: 0.55, 0.30).', pen: 'Pen: drag to draw a freehand curve.', glab: 'Generic label: click a bond end or empty space (R, R¹, X, Ar …).', table: 'Table: drag, then type rows with cells separated by |.',
        frag: 'Mass fragmentation: click a bond.', map: 'Atom map: click atoms in order; click again to remove.', ring: 'Ring: click empty space, an atom, or a bond to fuse it.', tpl: 'Template: click to place.',
        erase: 'Eraser: click an atom, bond or object.', move: 'Move: drag atoms; drag empty space to pan. Mouse wheel zooms.', group: 'Group: click an atom to attach the group.',
        'charge+': 'Charge: click an atom (Shift: the other sign).', 'charge-': 'Charge: click an atom (Shift: the other sign).', radical: 'Radical: click an atom.', lp: 'Lone pair: click an atom (Shift: remove).', bstyle: 'Bond style: click a bond, or draw a new bond with this style.'
    };
    const MENUS = [
        ['File', [['new', 'New'], ['open', 'Open .cdxml / .mol…'], ['save', 'Save as .cdxml'], ['savesvg', 'Save as SVG'], '-', ['copycd', 'Copy for ChemDraw'], ['copysvg', 'Copy as SVG'], ['insert', 'Insert into SI'], '-', ['docset', 'Document Settings…'], ['close', 'Close', 'Esc']]],
        ['Edit', [['undo', 'Undo', 'Ctrl+Z'], ['redo', 'Redo', 'Ctrl+Y'], '-', ['cut', 'Cut', 'Ctrl+X'], ['copy', 'Copy', 'Ctrl+C'], ['paste', 'Paste', 'Ctrl+V'], ['copycd', 'Copy As CDXML Text'], ['copymol', 'Copy As MOL Text'], '-', ['selall', 'Select All', 'Ctrl+A'], ['del', 'Delete', 'Del'], ['clear', 'Clear the Page']]],
        ['View', [['zin', 'Zoom In', 'Ctrl+wheel'], ['zout', 'Zoom Out'], ['z100', 'Actual Size (100%)'], ['fit', 'Fit to Window'], '-', ['rs', 'Show Stereochemistry (R/S)'], ['nums', 'Show Atom Numbers']]],
        ['Object', [['group', 'Group'], ['ungroup', 'Ungroup'], ['front', 'Bring to Front'], ['back', 'Send to Back'], '-', ['al:left', 'Align Left Edges'], ['al:centre', 'Align Centres'], ['al:right', 'Align Right Edges'], ['al:top', 'Align Tops'], ['al:middle', 'Align Middles'], ['al:bottom', 'Align Bottoms'], ['al:hspace', 'Distribute Horizontally'], ['al:vspace', 'Distribute Vertically'], '-', ['fliph', 'Flip Horizontal'], ['flipv', 'Flip Vertical'], ['rotate', 'Rotate…'], ['scale', 'Scale…'], '-', ['num', 'Number the Arrows'], ['unnum', 'Remove Arrow Numbers']]],
        ['Structure', [['expand', 'Expand Label'], ['contract', 'Contract Label…'], '-', ['clean', 'Clean Up Structure'], ['rs', 'Show Stereochemistry (R/S)'], ['check', 'Check Structure'], '-', ['analysis', 'Analysis (formula, MW, exact mass, EA)'], ['props', 'Chemical Properties…'], ['s2n', 'Structure to Name (IUPAC)'], ['n2s', 'Name to Structure…'], ['rgtable', 'R-Group Table…'], '-', ['t:map', 'Atom-to-Atom Map'], ['t:frag', 'Mass Fragmentation'], ['fill', 'Fill Reaction Table from Scheme']]],
        ['Text', [['labreg', 'Atom Labels: Regular'], ['labbold', 'Atom Labels: Bold'], '-', ['bold', 'Bold', 'Ctrl+B'], ['italic', 'Italic', 'Ctrl+I'], ['sub', 'Subscript'], ['sup', 'Superscript'], ['formula', 'Formula Style (auto subscripts)'], '-'].concat([['ts:0.8', 'Size 8'], ['ts:0.9', 'Size 9'], ['ts:1', 'Size 10'], ['ts:1.2', 'Size 12'], ['ts:1.4', 'Size 14'], ['ts:1.8', 'Size 18'], '-']).concat(FONTS.map(f => ['f:' + f, f]))],
        ['Help', [['guide', 'Guide: Drawing a Scheme'], ['keys', 'Keyboard Shortcuts']]]
    ];
    const tb = (act, title, inner, extra) => `<button type="button" class="swc-ib" data-act="${act}" title="${esc(title)}" aria-label="${esc(title)}"${extra || ''}>${inner}</button>`;
    function palBtn(key, title, icon, flyKey) { return `<button type="button" class="swc-pt${flyKey ? ' fly' : ''}" data-t="${key}"${flyKey ? ` data-fly="${flyKey}"` : ''} title="${esc(title)}${flyKey ? ' (click again for more)' : ''}" aria-label="${esc(title)}">${icon}</button>`; }
    function build() {
        const kit = SIW.draw.kit; kit.ensure();
        const d = doc.createElement('dialog');
        d.className = 'dlg sw-scheme swc'; d.id = 'swSchemeDlg'; d.setAttribute('aria-label', 'Draw a Scheme');
        const sw = c => `<button type="button" class="swc-sw" data-act="col" data-c="${c}" title="${c || 'Default (black)'}" aria-label="Colour ${c || 'default'}"><span style="background:${c || 'var(--swc-ink)'}"></span></button>`;
        d.innerHTML = `<div class="swc-title"><b>Draw a Scheme</b><span class="swd-for" id="swsFor"></span><button type="button" class="swd-x" data-act="close" aria-label="Close">×</button></div>
<div class="swc-menu" role="menubar">${MENUS.map((m, k) => `<button type="button" class="swc-m" data-menu="${k}" role="menuitem" aria-haspopup="true">${m[0]}</button>`).join('')}</div>
<div class="swc-tb" role="toolbar" aria-label="Document and text">
 ${tb('new', 'New', svg(P('M6 3h8l4 4v14H6z')))}${tb('open', 'Open .cdxml / .mol…', svg(P('M3 7h7l2 2h9v11H3z')))}${tb('save', 'Save as .cdxml', svg(P('M5 3h12l2 2v16H5zM8 3v6h8V3')))}<span class="swc-sep"></span>
 ${tb('undo', 'Undo (Ctrl+Z)', svg(P('M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3')))}${tb('redo', 'Redo (Ctrl+Y)', svg(P('M15 14l5-5-5-5M20 9H9a5 5 0 000 10h3')))}<span class="swc-sep"></span>
 ${tb('copycd', 'Copy for ChemDraw (CDXML)', svg(P('M8 8h12v12H8zM4 4h12v3M4 4v12h3')))}<span class="swc-sep"></span>
 <select id="swsZoom" class="swc-sel" aria-label="Zoom">${[50, 75, 100, 150, 200, 300, 400].map(z => `<option value="${z}">${z}%</option>`).join('')}<option value="fit" selected>Fit</option></select><span class="swc-sep"></span>
 <select id="swsFont" class="swc-sel" aria-label="Font">${FONTS.map(f => `<option>${f}</option>`).join('')}</select>
 <select id="swsTsize" class="swc-sel" aria-label="Text size">${[['0.8', 8], ['0.9', 9], ['1', 10], ['1.2', 12], ['1.4', 14], ['1.8', 18]].map(([v, l]) => `<option value="${v}"${v === '1' ? ' selected' : ''}>${l}</option>`).join('')}</select>
 ${tb('bold', 'Bold (Ctrl+B)', '<b>B</b>')}${tb('italic', 'Italic (Ctrl+I)', '<i>I</i>')}${tb('sub', 'Subscript', 'X<sub>2</sub>')}${tb('sup', 'Superscript', 'X<sup>2</sup>')}${tb('formula', 'Formula style: numbers after letters as subscripts', 'C<sub>n</sub>')}
 ${tb('al-l', 'Text aligned left', svg(P('M4 6h16M4 12h10M4 18h16')))}${tb('al-c', 'Text centred', svg(P('M4 6h16M7 12h10M4 18h16')))}<span class="swc-sep"></span>
 <button type="button" class="swc-sel swc-drop" data-pop="col" aria-haspopup="true"><span class="swc-cdot" id="swsColDot"></span>Colour ▾</button>
 <button type="button" class="swc-sel swc-drop" data-pop="align" aria-haspopup="true">Align ▾</button>
 <span class="swc-rot"><button type="button" class="swc-ib" data-sws="rot" data-dir="-1" title="Rotate anticlockwise by the angle">↺</button><input type="number" id="swsDeg" value="30" min="-360" max="360" aria-label="Angle (degrees)">°<button type="button" class="swc-ib" data-sws="rot" data-dir="1" title="Rotate clockwise by the angle">↻</button></span>
 <button type="button" class="swc-sel swc-drop" data-pop="flip" aria-haspopup="true">Flip ▾</button><button type="button" class="swc-sel swc-drop" data-pop="group" aria-haspopup="true">Group ▾</button>
</div>
<div class="swc-main">
 <div class="swc-pal" id="swsTools" role="toolbar" aria-label="Tools" aria-orientation="vertical">
  ${palBtn('lasso', 'Lasso', svg('<path d="M5 11c0-4 3-7 7-7s8 2 8 5-3 6-8 6c-1 0-2 0-3-.400L7 20l.600-4.200C6 15 5 13 5 11z" stroke-dasharray="3 2"/>'))}${palBtn('marquee', 'Marquee (rectangle select)', svg('<rect x="4" y="5" width="16" height="14" stroke-dasharray="3 2"/>'))}
  ${palBtn('erase', 'Eraser', svg(P('M5 15l8-9 6 6-6 7H8zM9 10l6 6')))}${palBtn('move', 'Move atoms / pan', svg(P('M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3')))}
  ${palBtn('bond', 'Bonds', svg(P('M5 19L19 5')), 'bond')}${palBtn('chain', 'Chain', svg(P('M3 16l4.500-7 4.500 7 4.500-7 4.500 7')))}
  ${palBtn('text', 'Text and atom labels', '<b class="swc-a">A</b>')}${palBtn('atom', 'Elements', '<b>C</b>', 'el')}
  ${palBtn('arrow', 'Arrows', svg(P('M3 12h16M14 8l5 4-5 4')), 'arrow')}${palBtn('plus', 'Plus sign', svg(P('M12 5v14M5 12h14')))}
  ${palBtn('bracket', 'Brackets', svg(P('M8 4H5v16h3M16 4h3v16h-3')), 'bracket')}${palBtn('sym', 'Charges, radicals, lone pairs, atom map', svg('<circle cx="12" cy="12" r="7"/>' + P('M12 8v8M8 12h8')), 'sym')}
  ${palBtn('box', 'Boxes and ovals', svg('<rect x="4" y="6" width="16" height="12" rx="2"/>'), 'box')}${palBtn('orb', 'Orbitals', svg(P('M12 12c-3-7 3-7 0 0zM12 12c3 7-3 7 0 0z')), 'orb')}
  ${palBtn('tlc', 'TLC plate', svg('<rect x="6" y="3" width="12" height="18" rx="1"/><circle cx="10" cy="15" r="1.300" fill="currentColor"/><circle cx="14" cy="9" r="1.300" fill="currentColor"/>'))}${palBtn('table', 'Table', svg(P('M3 5h18M3 10h18M3 19h18M9 5v14M15 5v14')))}
  ${palBtn('frag', 'Mass fragmentation', svg('<path d="M4 18L20 6M8 4l8 16" stroke-dasharray="2.500 2"/>'))}${palBtn('group', 'Functional groups', svg(P('M4 18l5-3 5 3 5-3M9 15V8M9 8l-3-3M9 8l3-3')), 'grp')}
  ${palBtn('pen', 'Pen (freehand curve)', svg(P('M4 18c3-9 6 3 9-6s5-4 7-6')), 'pen')}${palBtn('mapbtn', 'Atom numbers (View)', '<b style="font-size:11px">#1</b>')}
  ${palBtn('hilite', 'Highlight atoms and bonds (click to toggle; click the tool again to pick the colour)', svg('<path d="M4 20l3-1 10-10-2-2L5 17z"/><path d="M14 6l2 2"/>'), 'hilite')}${palBtn('rfill', 'Fill a ring (click inside; click again to clear). Click the tool again to pick the colour', svg('<path d="M12 3l8 4.600v9.200L12 21l-8-4.200V7.600z" fill="currentColor" opacity="0.300"/>'), 'rfill')}
  ${palBtn('tpl', 'Templates', svg(P('M4 15l4-7h8l4 7-4 5H8z')), 'tpl')}${palBtn('cleanbtn', 'Clean Up Structure', svg(P('M4 20l8-8M13 5l6 6-5 5-6-6z')))}
  <span class="swc-psep"></span>
  ${RINGS_P.map(r => `<button type="button" class="swc-pt" data-ring="${r[0]}" data-arom="${r[1]}" title="${r[2]}" aria-label="${r[2]}">${svg(P(r[3]))}</button>`).join('')}
 </div>
 <div class="swc-page"><canvas id="swsCanvas" aria-label="Scheme drawing"></canvas></div>
 <div class="swc-side">
  <div class="swd-sec">Read from the Scheme</div><div id="swsRead"></div>
  <button type="button" class="sw-bt" data-act="fill" id="swsFill">Fill Reaction Table</button>
  <div id="swsNameBox"><div class="swd-sec">Compound Name from the Drawing</div><p class="swc-name" id="swsName"></p><label class="swd-chk"><input type="checkbox" id="swsUseName" checked> <span id="swsUseNameL">Use it for the compound</span></label></div>
  <div class="swd-sec">Size in the SI</div><div class="sw-psize" id="swsSize"></div>
  <div class="swc-sidebtns"><button type="button" class="sw-bt" data-act="copycd">Copy for ChemDraw</button><button type="button" class="sw-bt" data-act="save">Save as .cdxml</button><button type="button" class="sw-bt pri" data-act="insert" id="swsInsert">Insert into SI</button></div>
 </div>
</div>
<div class="swc-status"><span id="swsHint"></span><span class="swd-msg" id="swsMsg" aria-live="polite"></span><span id="swsSelInfo"></span><span id="swsStyleInfo"></span></div>
<div class="swc-pop" id="swsPop" hidden role="menu"></div>
<select id="swsGroup" hidden aria-hidden="true">${$('#swdGroup', kit.ensure()).innerHTML}</select>`;
        doc.body.appendChild(d);
        d._sw = sw;
        d.addEventListener('mousedown', e => { if (e.target.closest('.swc-tb button, .swc-pop, .swc-pt')) { if (S.sk && S.sk._ed) e.preventDefault(); } });   // keep a text being typed while formatting it
        d.addEventListener('click', onClick);
        d.addEventListener('contextmenu', e => { const b = e.target.closest('[data-fly]'); if (b) { e.preventDefault(); openFly(b); } });
        d.addEventListener('change', e => {
            if (e.target.id === 'swsZoom') zoom(e.target.value);
            else if (e.target.id === 'swsFont') { if (!S.sk.setFont(e.target.value)) say(`New text in ${e.target.value}.`); }
            else if (e.target.id === 'swsTsize') { if (!S.sk.setTextSize(Number(e.target.value))) say(`New text at ${e.target.selectedOptions[0].textContent} pt.`); }
            else if (e.target.id === 'swsCustom') { const c = e.target.value; if (S.sk.tool === 'hilite') { S.sk.hiliteCol = c; say('Highlight colour set. Click atoms or bonds.'); } else if (S.sk.tool === 'rfill') { S.sk.fillCol = c; say('Ring-fill colour set. Click inside a ring.'); } else S.sk.setColour(c); pushRecent(c); const dot = $('#swsColDot', S.dlg); if (dot && S.sk.tool !== 'hilite' && S.sk.tool !== 'rfill') dot.style.background = c; }
            else if (e.target.id === 'swsFlyCol') { const k = e.target.dataset.flyk, c = e.target.value; if (k === 'hilite') { S.sk.hiliteCol = c; say('Highlight colour set. Click atoms or bonds.'); } else { S.sk.fillCol = c; say('Ring-fill colour set. Click inside a ring.'); } pushRecent(c); pickTool(k); }
            else if (e.target.id === 'swsGrpSel') { const sm = SIW.draw.kit.groupSmiles(e.target.value); if (sm) { S.sk.setTool('group', { group: sm }); markTool('group'); } }
            else if (e.target.matches('[data-role]')) { S.over[e.target.dataset.role] = e.target.value; renderRead(); }
            else if (e.target.matches('[data-sz]')) sizeInput(e.target, true);
        });
        d.addEventListener('input', e => { if (e.target.matches('[data-sz]') && e.target.type === 'number') sizeInput(e.target, false); });
        d.addEventListener('paste', e => { if (S.sk && e.target === S.sk.cv) S.sk.handlePaste(e); });
        doc.addEventListener('pointerdown', e => { if (!S.dlg || !S.dlg.open) return; if (!e.target.closest('#swsPop, [data-menu], [data-pop], [data-fly]')) closePop(); }, true);
        d.addEventListener('keydown', e => {
            if (e.key === 'Escape' && !$('#swsPop', d).hidden) { e.preventDefault(); closePop(); return; }
            if (!(e.ctrlKey || e.metaKey) || e.defaultPrevented) return;
            const k = e.key.toLowerCase();
            if (S.sk._ed && (k === 'b' || k === 'i')) { e.preventDefault(); act(k === 'b' ? 'bold' : 'italic'); return; }
            if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
            if (k === 'z') { e.preventDefault(); if (e.shiftKey) S.sk.redo(); else S.sk.undo(); } else if (k === 'y') { e.preventDefault(); S.sk.redo(); }
        });
        S.dlg = d;
        S.sk = new SchemeSketcher($('#swsCanvas', d), {
            onChange: () => { clearTimeout(S.timer); S.timer = setTimeout(() => { renderRead(); selInfo(); renderName(); }, 150); },
            template: () => templateMol(S.fly.tpl || 'Cyclohexane (chair)'),
            onSelect: () => selInfo(),
            onPasted: r => say(r.mol ? `Pasted ${r.mol.atoms.length} atoms${r.mol.objs && r.mol.objs.length ? ` and ${r.mol.objs.length} arrows / texts` : ''}${r.mol.ignored ? ` (${r.mol.ignored} other ChemDraw objects left out)` : ''}.` : r.error ? 'Could not paste: ' + r.error.message : r.image ? 'Only a picture came from the clipboard. In ChemDraw use Edit ▸ Copy As ▸ CDXML Text (or MOL Text) for an editable scheme.' : 'The clipboard holds no structure as text.', !r.mol),
            say
        });
        S.sk.paper = true;
    }
    function say(t, bad) { const m = $('#swsMsg', S.dlg); m.textContent = t || ''; m.classList.toggle('bad', !!bad); }
    function markTool(key) {
        S.dlg.querySelectorAll('#swsTools .swc-pt.on').forEach(b => b.classList.remove('on'));
        const b = key && S.dlg.querySelector(`#swsTools [data-t="${key}"], #swsTools [data-ring="${key}"]`); if (b) b.classList.add('on');
        const t = S.sk.tool; $('#swsHint', S.dlg).textContent = HINT[t === 'lasso' && S.sk.marq ? 'lasso' : t] || '';
    }
    /** A palette tool with its sub-palette choice (bonds, elements, arrows …). */
    function pickTool(key, val) {
        const sk = S.sk; closePop();
        if (key === 'lasso' || key === 'marquee') { sk.setTool('lasso'); sk.marq = key === 'marquee'; markTool(key); sk.draw(); return; }
        const f = FLY[key === 'atom' ? 'el' : key];
        if (val !== undefined && f) S.fly[key === 'atom' ? 'el' : key] = val;
        const v = f ? (S.fly[key === 'atom' ? 'el' : key] || f.items[0][0]) : null;
        if (key === 'bond') { if (/^s:/.test(v)) { sk.bondStyle = v.slice(2); sk.setTool('bstyle'); } else sk.setTool(v); }
        else if (key === 'atom') { if (v === 'pt') { showPT(); return; } if (/^g:/.test(v)) { sk.glab = v.slice(2); sk.setTool('glab'); } else sk.setTool('atom', { element: v }); }
        else if (key === 'pen') { sk.penDash = v === 'dash'; sk.setTool('pen'); }
        else if (key === 'arrow') { sk.arrowKind = v; sk.setTool('arrow'); }
        else if (key === 'bracket') { sk.bracketKind = v; sk.setTool('bracket'); }
        else if (key === 'box') { sk.boxKind = v; sk.setTool('box'); }
        else if (key === 'orb') { sk.orbKind = v; sk.setTool('orb'); }
        else if (key === 'sym') sk.setTool(v);
        else if (key === 'tpl') sk.setTool('tpl');
        else if (key === 'group') { const sel = $('#swsGrpSel', S.dlg) || $('#swsGroup', S.dlg); const sm = SIW.draw.kit.groupSmiles(sel.value); if (sm) sk.setTool('group', { group: sm }); }
        else sk.setTool(key);
        // the button shows the current choice
        const b = S.dlg.querySelector(`#swsTools [data-t="${key}"]`);
        if (b && f && key !== 'tpl') { const it = f.items.find(x => x[0] === v); if (it && v !== 'pt') b.innerHTML = it[2]; }
        markTool(key); sk.draw();
    }
    const UNITS = { pt: 1, 'in': 72, cm: 28.3465 };   // points per unit
    const DOC_DEF = { bond: PT_PER_UNIT, lw: 0.75, bw: 2, mw: 2, hs: 2.7, lab: 10, chain: 120 };
    function docSettings() {
        const sk = S.sk, st = sk.mol.style || (sk.mol.style = {});
        let unit = 'pt';
        let p2 = $('#swsDocDlg');
        const val = k => (st[k] !== undefined ? st[k] : DOC_DEF[k]);
        if (!p2) {
            p2 = doc.createElement('dialog'); p2.id = 'swsDocDlg'; p2.className = 'dlg swc-doc'; doc.body.appendChild(p2);
            p2.addEventListener('click', e => { if (e.target.closest('[data-dclose]')) p2.close(); });
        }
        const fld = (k, lab) => `<label class="swc-df"><span>${lab}</span><input type="number" step="any" min="0" data-dk="${k}" value="${Math.round(val(k) / UNITS[unit] * 1e4) / 1e4}"></label>`;
        const render = () => {
            const spMode = st.sp !== undefined ? (st.spAbs ? 'abs' : 'pct') : 'pct', spPct = Math.round((st.sp !== undefined ? st.sp : 0.18) * 100 * 10) / 10, spAbs = Math.round((st.sp !== undefined ? st.sp : 0.18) * val('bond') / UNITS[unit] * 1e4) / 1e4;
            p2.innerHTML = `<h3>Document Settings</h3>
            <div class="swc-doc-b">
              <div class="swc-sec">Bonds</div>
              <div class="swc-dg">${fld('bond', 'Fixed length')}
                <label class="swc-df"><span>Spacing</span><span class="swc-spx"><label><input type="radio" name="spm" value="pct" ${spMode === 'pct' ? 'checked' : ''}> % of length</label><input type="number" step="any" id="swsSpPct" value="${spPct}" ${spMode === 'pct' ? '' : 'disabled'} style="width:60px"></span></label>
                <label class="swc-df"><span></span><span class="swc-spx"><label><input type="radio" name="spm" value="abs" ${spMode === 'abs' ? 'checked' : ''}> absolute</label><input type="number" step="any" id="swsSpAbs" value="${spAbs}" ${spMode === 'abs' ? '' : 'disabled'} style="width:60px"></span></label>
                ${fld('lw', 'Line width')}${fld('bw', 'Bold width')}${fld('mw', 'Margin')}${fld('hs', 'Hash')}</div>
              <div class="swc-sec">Chains</div><div class="swc-dg">${fld('chain', 'Angle (degrees)').replace('data-dk="chain"', 'data-dk="chain" data-noconv="1"')}</div>
              <div class="swc-sec">Text &amp; labels</div>
              <div class="swc-dg"><label class="swc-df"><span>Label size</span><input type="number" step="any" min="4" data-dk="lab" data-noconv="1" value="${val('lab')}"></label>
                <label class="swc-df"><span>Bold labels</span><input type="checkbox" id="swsLabBold" ${st.labBold ? 'checked' : ''}></label>
                <label class="swc-df"><span>Caption font</span><select id="swsDocFont">${FONTS.map(f => `<option${(sk.font0 || 'Arial') === f ? ' selected' : ''}>${f}</option>`).join('')}</select></label></div>
              <div class="swc-sec">Indicators</div>
              <div class="swc-dg"><label class="swc-df"><span>Show stereochemistry (R/S)</span><input type="checkbox" id="swsIndRS" ${sk.showRS ? 'checked' : ''}></label>
                <label class="swc-df"><span>Show atom numbers</span><input type="checkbox" id="swsIndNum" ${sk.showNums ? 'checked' : ''}></label></div>
            </div>
            <div class="dlg-btns"><label class="swc-df" style="margin-right:auto"><span>Units</span><select id="swsDocUnit">${Object.keys(UNITS).map(u => `<option value="${u}"${u === unit ? ' selected' : ''}>${u === 'in' ? 'inches' : u === 'cm' ? 'cm' : 'points'}</option>`).join('')}</select></label><button type="button" class="btn" data-ddef="1">Reset to ACS</button><button type="button" class="btn pri" data-dclose="1">Done</button></div>`;
        };
        render();
        const apply = () => { sk.info = null; sk.commit('style'); };
        p2.onchange = e => {
            const t = e.target;
            if (t.id === 'swsDocUnit') { unit = t.value; render(); return; }
            if (t.dataset.ddef !== undefined) return;
            if (t.dataset.dk) { let v = Number(t.value); if (!(v >= 0)) return; if (!t.dataset.noconv) v *= UNITS[unit]; if (t.dataset.dk === 'chain') v = Math.max(30, Math.min(180, v)); st[t.dataset.dk] = Math.round(v * 1e4) / 1e4; apply(); return; }
            if (t.name === 'spm') { const abs = t.value === 'abs'; st.spAbs = abs || undefined; $('#swsSpPct', p2).disabled = abs; $('#swsSpAbs', p2).disabled = !abs; return; }
            if (t.id === 'swsSpPct') { st.sp = Math.max(0.02, Math.min(0.4, Number(t.value) / 100)); delete st.spAbs; apply(); return; }
            if (t.id === 'swsSpAbs') { st.sp = Math.max(0.02, Math.min(0.4, Number(t.value) * UNITS[unit] / val('bond'))); st.spAbs = true; apply(); return; }
            if (t.id === 'swsLabBold') { sk.setLabelBold(t.checked); return; }
            if (t.id === 'swsDocFont') { sk.font0 = t.value; sk.setFont(t.value); return; }
            if (t.id === 'swsIndRS') { sk.showRS = t.checked; sk.draw(); return; }
            if (t.id === 'swsIndNum') { sk.showNums = t.checked; sk.draw(); return; }
        };
        p2.onclick = e => { if (e.target.dataset.ddef !== undefined) { Object.assign(st, { bond: DOC_DEF.bond, lw: DOC_DEF.lw, bw: DOC_DEF.bw, mw: DOC_DEF.mw, hs: DOC_DEF.hs, lab: DOC_DEF.lab, chain: DOC_DEF.chain, sp: 0.12 }); delete st.spAbs; apply(); render(); } else if (e.target.closest('[data-dclose]')) p2.close(); };
        if (p2.showModal) p2.showModal(); else p2.setAttribute('open', '');
    }
    // ---- R-Group / Alternative-Groups table: a scope table (Entry | R1 | R2 ... | Yield) from the R-labels on the drawing,
    //      optionally laying out one labelled structure per row (ChemDraw's "Add Alternative Group" / R-group enumeration).
    function rgroupTable() {
        const sk = S.sk, atoms = sk.mol.atoms;
        const labs = [];
        atoms.forEach(a => { if (a.lab && /^R\d{0,2}'?$/.test(a.lab) && !labs.includes(a.lab)) labs.push(a.lab); });
        labs.sort((x, y) => (+(x.replace(/\D/g, '') || 0)) - (+(y.replace(/\D/g, '') || 0)) || x.localeCompare(y));
        if (!labs.length) { say('Draw a scaffold and label the variable atoms R, R1, R2 … with the R-group/generic-label tool, then open this again.', true); return; }
        let p3 = $('#swsRgDlg');
        if (!p3) { p3 = doc.createElement('dialog'); p3.id = 'swsRgDlg'; p3.className = 'dlg swc-doc swc-rg'; doc.body.appendChild(p3); }
        p3.innerHTML = `<h3>R-Group Table</h3>
            <p class="swc-rg-h">Substituents for each R-group — names (Me, Ph, OMe, 4-MeOC<sub>6</sub>H<sub>4</sub>) or SMILES, comma-separated. One row is made for every combination.</p>
            <div class="swc-doc-b">${labs.map((l, i) => `<label class="swc-df swc-rgf"><span>${esc(l)}</span><input type="text" data-rg="${esc(l)}" placeholder="${i ? 'H, F, OMe' : 'Me, Et, iPr, Ph'}" autocomplete="off" spellcheck="false"></label>`).join('')}
              <label class="swc-df swc-rgf"><span>Last column</span><input type="text" id="swsRgCol" value="Yield (%)" autocomplete="off"></label>
              <label class="swc-df" style="justify-content:flex-start;gap:8px"><input type="checkbox" id="swsRgEnum"> <span>Also lay out one labelled structure per row</span></label>
            </div>
            <div class="dlg-btns"><span id="swsRgN" style="margin-right:auto;color:#5b6472;font-size:12px"></span><button type="button" class="btn" data-rgx>Cancel</button><button type="button" class="btn pri" data-rgok>Make Table</button></div>`;
        const parse = () => labs.map(l => ({ l, vals: (($(`[data-rg="${l}"]`, p3).value) || '').split(',').map(v => v.trim()).filter(Boolean) }));
        const upd = () => { const ps = parse(); const n = ps.every(x => x.vals.length) ? ps.reduce((m, x) => m * x.vals.length, 1) : 0; $('#swsRgN', p3).textContent = n ? `${n} row${n > 1 ? 's' : ''}` : 'fill every R-group'; };
        p3.oninput = upd; upd();
        p3.onclick = e => {
            if (e.target.closest('[data-rgx]')) { p3.close(); return; }
            if (!e.target.closest('[data-rgok]')) return;
            const ps = parse();
            if (ps.some(x => !x.vals.length)) { $('#swsRgN', p3).textContent = 'give at least one substituent for every R-group'; return; }
            let rows = [[]]; ps.forEach(x => { const nxt = []; rows.forEach(r => x.vals.forEach(v => nxt.push(r.concat(v)))); rows = nxt; });
            const CAP = 28, over = rows.length > CAP; rows = rows.slice(0, CAP);
            const col = ($('#swsRgCol', p3).value || '').trim();
            const header = ['Entry', ...labs, ...(col ? [col] : [])].slice(0, 10);
            const body = rows.map((r, i) => [String(i + 1), ...r, ...(col ? [''] : [])].slice(0, 10));
            const ex = sk.extent(), x0 = ex[0], y1 = ex[3];
            const w = Math.max(6, header.length * 2.4), h = Math.max(2, (rows.length + 1) * 0.6), ty = y1 + 1.2;
            sk.O().push({ t: 'table', x1: x0, y1: ty, x2: x0 + w, y2: ty + h, rows: [header, ...body] });
            if ($('#swsRgEnum', p3).checked) layoutRgroups(labs, rows, x0, ty + h + 2.2);
            sk.commit('table'); sk.fit(); sk.draw(); p3.close();
            say(`Made an R-group table — ${rows.length} row${rows.length > 1 ? 's' : ''}${over ? `, capped at ${CAP}` : ''}.`);
        };
        if (p3.showModal) p3.showModal(); else p3.setAttribute('open', '');
        const f0 = $('[data-rg]', p3); if (f0) f0.focus();
    }
    /** Lays out one labelled copy of the scaffold per table row, substituent names written on the R atoms (Expand Label turns them into full structures). */
    function layoutRgroups(labs, rows, x0, top) {
        const sk = S.sk;
        const base = { atoms: sk.mol.atoms.map(clone), bonds: sk.mol.bonds.map(clone) };
        if (!base.atoms.length) return;
        const xs = base.atoms.map(a => a.x), ys = base.atoms.map(a => a.y);
        const bx = Math.min(...xs), byy = Math.min(...ys), bw = Math.max(1, Math.max(...xs) - bx), bh = Math.max(1, Math.max(...ys) - byy);
        base.atoms.forEach(a => { a.x -= bx; a.y -= byy; });
        const per = Math.max(1, Math.min(4, Math.floor(16 / (bw + 2.5)))) || 1, gx = bw + 2.5, gy = bh + 2.4, CAP = 24;
        rows.slice(0, CAP).forEach((r, i) => {
            const col = i % per, rowi = Math.floor(i / per);
            const m = { atoms: base.atoms.map(clone), bonds: base.bonds.map(clone), objs: [] };
            labs.forEach((l, k) => { const v = r[k]; m.atoms.forEach(a => { if (a.lab === l) { if (/^h$/i.test(v)) { delete a.lab; a.el = 'C'; } else { a.lab = v; a.el = 'C'; a.charge = 0; a.radical = 0; } } }); });
            const dx = x0 + col * gx, dy = top + rowi * gy;
            // coords are relative; _add offsets atoms AND objs by (dx, dy)
            m.objs.push({ t: 'text', x: bw / 2, y: bh + 0.7, s: String(i + 1), al: 'c', size: 1 });
            sk._add(m, dx, dy);
        });
        sk.setSel(new Set()); sk.clearSel && sk.clearSel();
    }
    function showPT() {
        let p = $('#swsPtDlg');
        if (!p) {
            p = doc.createElement('dialog'); p.id = 'swsPtDlg'; p.className = 'dlg bpt';
            p.innerHTML = `<h3>Periodic table</h3><p class="dlg-p bpt-sub">Pick an element, then click or drag on the drawing.</p><div class="bptgrid" role="grid" aria-label="Periodic table">${SIW.draw.kit.ptGrid()}</div><div class="dlg-btns"><span class="grow"></span><button type="button" class="btn" data-ptclose="1">Close</button></div>`;
            doc.body.appendChild(p);
            p.addEventListener('click', e => { if (e.target.closest('[data-ptclose]')) { p.close(); return; } const b = e.target.closest('[data-pt]'); if (!b || b.disabled) return; S.fly.el = b.dataset.pt; S.sk.setTool('atom', { element: b.dataset.pt }); const pb = S.dlg.querySelector('#swsTools [data-t="atom"]'); if (pb) pb.innerHTML = `<b>${esc(b.dataset.pt)}</b>`; markTool('atom'); p.close(); S.sk.cv.focus(); });
        }
        if (p.showModal) p.showModal(); else p.setAttribute('open', '');
    }
    // ---- pop-ups: menus, sub-palettes, toolbar drop-downs
    function closePop() { const p = S.dlg && $('#swsPop', S.dlg); if (p) { p.hidden = true; p.innerHTML = ''; } if (S.dlg) S.dlg.querySelectorAll('.swc-m.on').forEach(b => b.classList.remove('on')); }
    function showPop(anchor, html, side) {
        const p = $('#swsPop', S.dlg), r = anchor.getBoundingClientRect(), R = S.dlg.getBoundingClientRect();
        p.innerHTML = html; p.hidden = false;
        p.style.left = (side ? r.right - R.left + 4 : r.left - R.left) + 'px'; p.style.top = (side ? r.top - R.top : r.bottom - R.top + 2) + 'px';
        const pr = p.getBoundingClientRect(); if (pr.bottom > R.bottom - 8) p.style.top = Math.max(4, R.bottom - R.top - pr.height - 8) + 'px';
    }
    function openMenu(k, anchor) {
        const m = MENUS[k]; closePop(); anchor.classList.add('on');
        showPop(anchor, `<div class="swc-dd">${m[1].map(it => it === '-' ? '<hr>' : `<button type="button" data-act="${esc(it[0])}" role="menuitem">${esc(it[1])}${it[0] === 'rs' && S.sk.showRS ? ' ✓' : ''}<span>${esc(it[2] || '')}</span></button>`).join('')}</div>`);
    }
    /** A colour sub-palette for the highlight / ring-fill tool: presets + the recent 12 + a custom picker. */
    function openColFly(b, key) {
        const cur = (key === 'hilite' ? (S.sk.hiliteCol || '#fde047') : (S.sk.fillCol || '#bfdbfe')).toLowerCase();
        const presets = key === 'hilite' ? HILITE_COLS : FILL_COLS, recent = recentCols();
        const sw = c => `<button type="button" class="swc-sw${c.toLowerCase() === cur ? ' on' : ''}" data-flyv="${esc(c)}" data-flyk="${esc(key)}" title="${esc(c)}" aria-label="Colour ${esc(c)}"><span style="background:${esc(c)}"></span></button>`;
        showPop(b, `<div class="swc-fly"><div class="cap">${key === 'hilite' ? 'Highlight' : 'Ring-fill'} colour</div><div class="swc-cols">${presets.map(sw).join('')}</div>${recent.length ? `<div class="swc-cap">Recent</div><div class="swc-cols">${recent.map(sw).join('')}</div>` : ''}<label class="swc-cus">Custom\u2026 <input type="color" id="swsFlyCol" data-flyk="${esc(key)}" value="${esc(cur)}"></label></div>`, true);
    }
    function openFly(b) {
        const key = b.dataset.fly, f = FLY[key];
        if (key === 'hilite' || key === 'rfill') { openColFly(b, key); return; }
        if (key === 'grp') {
            showPop(b, `<div class="swc-fly"><div class="cap">Functional group: pick, then click an atom</div><select id="swsGrpSel" size="12" aria-label="Functional group">${$('#swsGroup', S.dlg).innerHTML}</select></div>`, true);
            const s2 = $('#swsGrpSel', S.dlg); s2.value = $('#swsGroup', S.dlg).value; s2.focus(); return;
        }
        if (!f) return;
        const cur = S.fly[key] || f.items[0][0];
        if (key === 'tpl') {
            const groups = []; f.items.forEach(it => { let g = groups.find(x => x[0] === it[3]); if (!g) groups.push(g = [it[3], []]); g[1].push(it); });
            showPop(b, `<div class="swc-fly tpl">${groups.map(g => `<div class="cap">${esc(g[0])}</div><div class="swc-tgrid">${g[1].map(it => `<button type="button" class="swc-tb2${it[0] === cur ? ' on' : ''}" data-flyv="${esc(it[0])}" data-flyk="tpl">${esc(it[0])}</button>`).join('')}</div>`).join('')}</div>`, true);
            return;
        }
        showPop(b, `<div class="swc-fly"><div class="cap">${esc(b.getAttribute('aria-label'))}: pick one</div><div class="swc-fgrid">${f.items.map(it => `<button type="button" class="swc-pt${it[0] === cur ? ' on' : ''}" data-flyv="${esc(it[0])}" data-flyk="${key}" title="${esc(it[1])}" aria-label="${esc(it[1])}">${it[2]}</button>`).join('')}</div></div>`, true);
    }
    function openDrop(kind, anchor) {
        const it = (a, l) => `<button type="button" data-act="${a}" role="menuitem">${esc(l)}</button>`;
        const html = kind === 'col' ? `<div class="swc-dd"><div class="swc-cols">${['', ...COLOURS, '#0ea5e9', '#64748b', '#404081'].map(S.dlg._sw).join('')}</div>${recentCols().length ? `<div class="swc-cap">Recent</div><div class="swc-cols">${recentCols().map(S.dlg._sw).join('')}</div>` : ''}<label class="swc-cus">Custom… <input type="color" id="swsCustom" value="#0ea5e9"></label></div>`
            : kind === 'align' ? `<div class="swc-dd">${[['al:left', 'Left Edges'], ['al:centre', 'Centres'], ['al:right', 'Right Edges'], ['al:top', 'Tops'], ['al:middle', 'Middles'], ['al:bottom', 'Bottoms'], ['al:hspace', 'Distribute Horizontally'], ['al:vspace', 'Distribute Vertically']].map(([a, l]) => it(a, l)).join('')}</div>`
                : kind === 'flip' ? `<div class="swc-dd">${it('fliph', 'Flip Horizontal')}${it('flipv', 'Flip Vertical')}</div>`
                    : `<div class="swc-dd">${it('group', 'Group')}${it('ungroup', 'Ungroup')}${it('front', 'Bring to Front')}${it('back', 'Send to Back')}</div>`;
        closePop(); showPop(anchor, html);
    }
    // ---- status bar: formula, MW and exact mass of the selection (or of the whole drawing)
    function selInfo() {
        const sk = S.sk, el = $('#swsSelInfo', S.dlg); if (!el) return;
        const ids = sk.sel.size ? sk.sel : null, m = sk.mol;
        if (!m.atoms.length) { el.textContent = ''; } else {
            const { counts } = countsOf(m, ids), K = SIW.chem;
            if (!Object.keys(counts).length) el.textContent = '';
            else { let mw = null, mono = null; try { mw = K.molarMass(counts); mono = K.monoMass(counts); } catch (e) { /* unknown element */ }
                el.innerHTML = `${ids ? 'Selection' : 'All'}: ${esc(K.hill(counts)).replace(/(\d+)/g, '<sub>$1</sub>')}${Number.isFinite(mw) ? ` · MW ${mw.toFixed(2)}` : ''}${Number.isFinite(mono) ? ` · Exact mass ${mono.toFixed(4)}` : ''}`; }
        }
        const st = m.style || {}; $('#swsStyleInfo', S.dlg).textContent = `Bond ${st.bond || 14.4} pt · Line ${st.lw || 0.75} pt · Label ${st.lab || 9} pt`;
    }
    function zoom(v) {
        const sk = S.sk, cx = sk.W / 2, cy = sk.H / 2, mx = sk.mx(cx), my = sk.my(cy);
        if (v === 'fit') { sk.fit(); sk.draw(); return; }
        const z = Number(v); if (!(z > 0)) return;
        sk.scale = (((sk.mol.style && sk.mol.style.bond) || PT_PER_UNIT) * 96 / 72) * z / 100;   // 100% = the bond at its print length on screen
        sk.ox = cx - mx * sk.scale; sk.oy = cy - my * sk.scale; sk.draw();
    }
    /** Wraps the characters selected in the text being typed (or the selected texts) in a style. */
    function textStyle(kind) {
        const sk = S.sk, ed = sk._ed;
        const wrap = { bold: ['**', '**'], italic: ['*', '*'], sub: ['_{', '}'], sup: ['^{', '}'] }[kind];
        if (ed && wrap) {
            const a = ed.selectionStart, b = ed.selectionEnd; if (a === b) { say('Select the characters to style first.'); return; }
            ed.value = ed.value.slice(0, a) + wrap[0] + ed.value.slice(a, b) + wrap[1] + ed.value.slice(b); ed.setSelectionRange(a, b + wrap[0].length + wrap[1].length); ed.focus(); return;
        }
        const T = Array.from(sk.osel).map(k => sk.O()[k]).filter(o => o.t === 'text');
        if (!T.length && kind === 'bold' && sk.sel.size) { const on = !Array.from(sk.sel).every(i => sk._labWeight(sk.mol.atoms[i]) === 700); sk.setLabelBold(on); return; }
        if (!T.length) { say('Select a text (lasso) or start typing one (Text tool).', true); return; }
        T.forEach(o => {
            if (kind === 'bold') o.b = !o.b || undefined;
            else if (kind === 'italic') o.s = /^\*[^*].*\*$/.test(o.s) ? o.s.slice(1, -1) : `*${o.s}*`;
            else if (kind === 'formula') { if (o.raw) delete o.raw; else o.raw = true; }
            else if (kind === 'al-l') o.al = 'l'; else if (kind === 'al-c') o.al = 'c';
            if (o.b === undefined) delete o.b;
        });
        sk.commit('colour');
    }
    function copyText(text, what) {
        if (root.navigator.clipboard && root.navigator.clipboard.writeText) root.navigator.clipboard.writeText(text).then(() => say(`Copied ${what}.`), () => say('The browser did not allow copying: use Ctrl+C on the drawing.', true));
        else say('The browser did not allow copying: use Ctrl+C on the drawing.', true);
    }
    function act(a) {
        const sk = S.sk; closePop();
        const need = () => { if (!sk.hasSel()) { say('Select something first (lasso or marquee).', true); return false; } return true; };
        const sub = () => { const ids = sk.sel.size ? Array.from(sk.sel) : sk.mol.atoms.map((x, i) => i); const comp = ids.length ? Array.from(sk.component(ids[0])).sort((p, q) => p - q) : []; const map = new Map(comp.map((v, k) => [v, k])); return { comp, mol: { atoms: comp.map(i => { const x = sk.mol.atoms[i]; return { el: x.lab ? 'C' : x.el, x: x.x, y: x.y, charge: x.charge || 0, radical: x.radical || 0 }; }), bonds: sk.mol.bonds.filter(b => map.has(b.a) && map.has(b.b)).map(b => ({ a: map.get(b.a), b: map.get(b.b), order: b.order, stereo: b.stereo || 0 })) } }; };
        if (/^al:/.test(a)) { if (need()) sk.align(a.slice(3)); return; }
        if (/^ts:/.test(a)) { sk.setTextSize(Number(a.slice(3))); $('#swsTsize', S.dlg).value = a.slice(3); return; }
        if (/^f:/.test(a)) { sk.setFont(a.slice(2)); $('#swsFont', S.dlg).value = a.slice(2); return; }
        if (/^t:/.test(a)) { pickTool(a.slice(2)); return; }
        switch (a) {
            case 'close': S.dlg.close(); return;
            case 'new': if ((sk.mol.atoms.length || sk.O().length) && !root.confirm('Clear the page? (Undo brings it back.)')) return; sk.clear(); return;
            case 'open': openFile(); return;
            case 'save': if (!sk.mol.atoms.length && !sk.O().length) { say('Draw something first.', true); return; } download((S.opts.fileName || 'scheme') + '.cdxml', toCDXML(sk.part(true)), 'chemical/x-cdxml'); return;
            case 'savesvg': { if (!sk.mol.atoms.length && !sk.O().length) { say('Draw something first.', true); return; } const svg = sk.toSVG(); if (!svg) { say('Nothing to export.', true); return; } download((S.opts.fileName || 'scheme') + '.svg', svg, 'image/svg+xml'); return; }
            case 'copysvg': { if (!sk.mol.atoms.length && !sk.O().length) { say('Draw something first.', true); return; } const svg = sk.toSVG(); if (svg) copyText(svg, 'the scheme as SVG'); return; }
            case 'docset': docSettings(); return;
            case 'copycd': { const part = sk.hasSel() ? sk.part() : sk.part(true); if (!part.atoms.length && !part.objs.length) { say('Draw something first.', true); return; } copyText(toCDXML(part), (sk.hasSel() ? 'the selection' : 'the scheme') + ' as CDXML: paste it into ChemDraw with Ctrl+V'); return; }
            case 'copymol': { const p = sk.hasSel() ? sk.part() : sk.part(true); if (!p.atoms.length) { say('No structure to copy.', true); return; } copyText(C.toMol(p.atoms.map(x => ({ el: x.lab ? 'C' : x.el, x: x.x, y: -x.y, z: 0 })), p.bonds, 'LogiDFT'), 'as MOL text'); return; }
            case 'insert': insert(); return;
            case 'undo': sk.undo(); return;
            case 'redo': sk.redo(); return;
            case 'cut': if (need() && sk.copySel()) { copyText(toCDXML(sk._clip), 'the selection'); sk.deleteSel(); } return;
            case 'copy': if (need() && sk.copySel()) copyText(toCDXML(sk._clip), 'the selection as CDXML'); return;
            case 'paste':
                if (root.navigator.clipboard && root.navigator.clipboard.readText) root.navigator.clipboard.readText().then(t => { let m = null; try { m = readAny(t); } catch (e) { say('Could not paste: ' + e.message, true); return; } if (m && (m.atoms.length || m.objs.length)) { sk.addFragment(m); say('Pasted.'); } else if (sk._clip) sk.paste(); else say('Nothing to paste as text. Click the drawing and press Ctrl+V.', true); }, () => say('Click the drawing and press Ctrl+V to paste.', true));
                else say('Click the drawing and press Ctrl+V to paste.', true);
                return;
            case 'selall': sk.selectAll(); return;
            case 'del': if (need()) sk.deleteSel(); return;
            case 'clear': sk.clear(); return;
            case 'zin': case 'zout': { const cx = sk.W / 2, cy = sk.H / 2, mx = sk.mx(cx), my = sk.my(cy); sk.scale = Math.max(8, Math.min(200, sk.scale * (a === 'zin' ? 1.25 : 0.8))); sk.ox = cx - mx * sk.scale; sk.oy = cy - my * sk.scale; sk.draw(); return; }
            case 'z100': zoom(100); $('#swsZoom', S.dlg).value = '100'; return;
            case 'fit': sk.fit(); sk.draw(); $('#swsZoom', S.dlg).value = 'fit'; return;
            case 'nums': sk.showNums = !sk.showNums; sk.draw(); return;
            case 'rs': sk.showRS = !sk.showRS; sk.draw(); say(sk.showRS ? 'Showing R / S at stereocentres drawn with wedges.' : ''); return;
            case 'group': if (need()) sk.group(true); return;
            case 'ungroup': if (need()) sk.group(false); return;
            case 'front': sk.order(true); return;
            case 'back': sk.order(false); return;
            case 'fliph': if (need()) sk.flipSel('h'); return;
            case 'flipv': if (need()) sk.flipSel('v'); return;
            case 'rotate': if (need()) { const v = Number(root.prompt('Rotate the selection by how many degrees? (positive = clockwise)', '90')); if (Number.isFinite(v) && v) sk.rotateSel(v); } return;
            case 'scale': if (need()) { const v = Number(root.prompt('Scale the selection to what percentage?', '100')); if (v > 0 && v !== 100) sk.scaleSel(v / 100); } return;
            case 'num': sk.numberArrows(true); return;
            case 'unnum': sk.numberArrows(false); return;
            case 'expand': sk.expandLabels(); return;
            case 'contract': sk.contractLabel(); return;
            case 'clean': if (!sk.mol.atoms.length) { say('Draw something first.', true); return; } if (sk.cleanUp()) say(sk.sel.size ? 'Cleaned up the selected structure.' : ''); else say('Nothing to clean up.', true); return;
            case 'check': { const n = sk.analyse().bad.size; say(n ? `${n} atom${n === 1 ? ' has' : 's have'} too many bonds (circled in red).` : 'No valence problems found.', !!n); return; }
            case 'analysis': { const s2 = sk.sel.size ? sk.sel : null, f = formulaInfo(sk.mol, s2); if (!f.formula) { say('Nothing to analyse.', true); return; } const { counts } = countsOf(sk.mol, s2), K = SIW.chem; let ea = ''; try { const e2 = K.analysis(f.formula); ea = Object.keys(e2).map(k => `${k} ${e2[k].toFixed(2)}`).join(', '); } catch (e) { ea = ''; } say(`${f.formula} · MW ${f.mw ? f.mw.toFixed(2) : '—'} · exact mass ${K.monoMass(counts).toFixed(4)}${ea ? ' · EA ' + ea : ''}${f.unknown.length ? ' · not counted: ' + f.unknown.join(', ') : ''}`); return; }
            case 'props': {
                if (!SIW.props) return;
                const ids = sk.sel.size ? Array.from(sk.component(Array.from(sk.sel)[0])) : (sk.mol.atoms.length ? Array.from(sk.component(0)) : []);
                if (!ids.length) { say('Draw or select a structure first.', true); return; }
                const pm = plainMol(sk.mol, ids); if (!pm.mol) { say(pm.reason, true); return; }
                let x; try { x = SIW.props.properties(pm.mol); } catch (e) { say('Could not work out the properties: ' + e.message, true); return; }
                const f = v => Number.isFinite(v) ? v : null, jb = x.joback, K2C = v => f(v) === null ? '—' : `${v.toFixed(1)} K (${(v - 273.15).toFixed(1)} °C)`;
                const rows = [['Formula', esc(x.formula).replace(/(\d+)/g, '<sub>$1</sub>')], ['Molecular weight', f(x.mw) !== null ? x.mw.toFixed(2) : '—'], ['Exact mass', f(x.mono) !== null ? x.mono.toFixed(4) : '—'],
                    ['Elemental analysis', x.ea ? Object.keys(x.ea).map(k => `${k} ${x.ea[k].toFixed(2)}`).join(', ') : '—'],
                    ['logP (Crippen)', x.logP.toFixed(2)], ['Molar refractivity (Crippen)', x.mr.toFixed(2) + ' cm³/mol'], ['tPSA (Ertl)', x.tpsa.toFixed(2) + ' Å²'],
                    ['H-bond donors / acceptors', `${x.hbd} / ${x.hba}`], ['Rotatable bonds', x.rot], ['Heavy atoms · rings (aromatic)', `${x.heavy} · ${x.rings} (${x.arRings})`],
                    ['Rule of five', x.lipinski ? `${x.lipinski} violation${x.lipinski === 1 ? '' : 's'}` : 'passes'],
                    ['Boiling point (Joback)', K2C(jb.Tb)], ['Melting point (Joback)', K2C(jb.Tm)], ['ΔH<sub>f</sub>° gas (Joback)', f(jb.Hf) !== null ? jb.Hf.toFixed(1) + ' kJ/mol' : '—'], ['ΔG<sub>f</sub>° gas (Joback)', f(jb.Gf) !== null ? jb.Gf.toFixed(1) + ' kJ/mol' : '—']];
                const note = `Estimates by published methods (Crippen 1999, Ertl 2000, Joback 1987), not measurements.${jb.complete ? '' : ' Joback: some atoms are in no Joback group, so its values are incomplete.'}${x.untyped.length ? ' Crippen: ' + x.untyped.length + ' atoms have no type.' : ''}`;
                S.lastProps = { x, ids };
                const anchor = S.dlg.querySelector('.swc-m:nth-child(5)');
                showPop(anchor, `<div class="swc-dd swc-props"><div class="swd-sec" style="padding:6px 12px 2px">Chemical Properties${sk.sel.size ? ' (selection)' : ''}</div><table class="sws-tab">${rows.map(r => `<tr><td>${r[0]}</td><td><b>${r[1]}</b></td></tr>`).join('')}</table><p class="swd-empty" style="padding:4px 12px">${esc(note)}</p><div style="display:flex;gap:6px;padding:4px 12px 8px"><button type="button" class="sw-bt" data-act="propsins">Insert as Text</button><button type="button" class="sw-bt" data-act="propscopy">Copy</button></div></div>`);
                return;
            }
            case 'propsins': case 'propscopy': {
                const L = S.lastProps; if (!L) return; const x = L.x;
                const txt = `${x.formula}\nMW ${x.mw ? x.mw.toFixed(2) : '—'}; exact mass ${x.mono ? x.mono.toFixed(4) : '—'}\nlogP ${x.logP.toFixed(2)}; tPSA ${x.tpsa.toFixed(1)} Å²`;
                if (a === 'propscopy') { copyText(txt.replace(/\n/g, '; '), 'the properties'); return; }
                const [x0, y0, x1, y1] = extentOf({ atoms: L.ids.map(i => sk.mol.atoms[i]), objs: [] });
                sk.O().push({ t: 'text', x: (x0 + x1) / 2, y: y1 + 1.4, s: txt, al: 'c', size: 0.8 }); sk.commit('text'); return;
            }
            case 's2n': { const s2 = sub(); if (!s2.comp.length || !SIW.iupac) { say('Draw or select a structure first.', true); return; } let style = 'iupac'; try { if (root.localStorage.getItem('logidft.siw.nameStyle') === 'chemdraw') style = 'chemdraw'; } catch (e) { /* private mode */ } const g = SIW.iupac.name(s2.mol, { style }); say(g.ok ? g.name : 'Cannot name: ' + g.reason, !g.ok); if (g.ok && root.navigator.clipboard) root.navigator.clipboard.writeText(g.name).catch(() => {}); return; }
            case 'n2s': { const q = (root.prompt('Name, CAS No. or SMILES. Common reagents and solvents are resolved offline; anything else is looked up in PubChem (only what you type is sent):', '') || '').trim(); if (!q) return; const off = nameToStructure(q); if (off) { sk.addFragment(Object.assign(off, { objs: [] })); say(`Added ${off._name || q} (offline).`); return; } search(q); return; }
            case 'rgtable': rgroupTable(); return;
            case 'fill': fill(); return;
            case 'labreg': case 'labbold': sk.setLabelBold(a === 'labbold'); say(`${sk.sel.size ? 'Selected atom labels' : 'All atom labels'} ${a === 'labbold' ? 'bold' : 'regular'}.`); return;
            case 'bold': case 'italic': case 'sub': case 'sup': case 'formula': case 'al-l': case 'al-c': textStyle(a); return;
            case 'guide': root.open('https://logidft.github.io/LogiDFT/docs/guide/si-writer.html#drawing-a-scheme', '_blank', 'noopener'); return;
            case 'keys': root.open('https://logidft.github.io/LogiDFT/docs/guide/shortcuts.html', '_blank', 'noopener'); return;
            case 'col': return;
        }
    }
    let kind = 'name';
    async function search(q) {
        q = String(q || '').trim(); if (!q) return;
        kind = SIW.draw.isCAS(q) ? 'cas' : /[=#()\[\]@]/.test(q) && !/\s/.test(q) ? 'smiles' : 'name';
        const kit = SIW.draw.kit;
        if (kind === 'cas' && !SIW.draw.isCAS(q)) { say('That is not a valid CAS number.', true); return; }
        say('Searching PubChem…');
        try {
            const cids = await kit.findCids(kind === 'smiles' ? 'smiles' : 'name', q);
            if (!cids.length) { say(`PubChem has nothing for "${q}".`, true); return; }
            const [mol, props] = await Promise.all([kit.sdf2d(cids[0]), kit.properties([cids[0]])]);
            if (!mol) { say('PubChem sent no structure.', true); return; }
            S.sk.addFragment(Object.assign(mol, { objs: [] }));
            say(`Added ${(props[0] && props[0].title) || 'CID ' + cids[0]} from PubChem.`);
        } catch (e) { say(e.message, true); }
    }
    function renderRead() {
        if (!S.dlg) return;
        const box = $('#swsRead', S.dlg), P = S.opts && S.opts.P;
        const R = readScheme(S.sk.mol, P, S.over); S.R = R;
        const rx = toReaction(R);
        if (!R.items.length) { box.innerHTML = '<p class="swd-empty">Draw the structures, an arrow and the conditions (Text tool), or paste a scheme from ChemDraw.</p>'; refresh(rx); return; }
        const amount = x => x.type === 'structure' ? (x.role === 'product' ? (x.yield ? x.yield + '%' : '') : x.equiv ? (num(x.equiv) < 0.5 ? Math.round(num(x.equiv) * 1000) / 10 + ' mol %' : x.equiv + ' equiv') : '') : x.equiv ? (num(x.equiv) < 0.5 ? Math.round(num(x.equiv) * 1000) / 10 + ' mol %' : x.equiv + ' equiv') : '';
        const sub = f => esc(f).replace(/(\d+)/g, '<sub>$1</sub>');
        box.innerHTML = `<table class="sws-tab"><tr><th>Structure / text</th><th>Role</th><th>Amount</th></tr>${R.items.map(x => `<tr><td>${x.type === 'structure' ? `${x.id ? `<b>${esc(x.id)}</b> ` : ''}${sub(x.formula)}${x.unknown && x.unknown.length ? ` <span class="bad" title="Not counted: ${esc(x.unknown.join(', '))}">*</span>` : ''}` : esc(x.label)}</td>
            <td><select data-role="${esc(x.key)}" aria-label="Role of ${esc(x.label)}">${ROLES.map(([v, l]) => `<option value="${v}"${x.role === v ? ' selected' : ''}>${l}</option>`).join('')}</select></td><td>${esc(amount(x))}</td></tr>`).join('')}</table>`;
        refresh(rx);
    }
    function renderName() {
        const box = $('#swsNameBox', S.dlg), c = S.opts && S.opts.compound; if (!box) return;
        box.hidden = !c; if (!c) { S.nameT = null; return; }
        const t = nameTarget(S.sk.mol, S.opts.P); S.nameT = t;
        $('#swsName', S.dlg).innerHTML = !t ? '<span class="swd-empty">Draw the compound, or a scheme with its product right of the arrow.</span>' : t.ok ? `${esc(t.name)}<br><span class="swd-empty">${t.which === 'product' ? 'Product' : 'Structure'} ${t.id ? '<b>' + esc(t.id) + '</b> · ' : ''}${esc(t.formula).replace(/(\d+)/g, '<sub>$1</sub>')}</span>` : `<span class="swd-empty">${esc(t.reason)}</span>`;
        $('#swsUseNameL', S.dlg).textContent = `Use it for compound ${c.id || ''} when inserting (asks before replacing a name)`;
        $('#swsUseName', S.dlg).disabled = !(t && t.ok);
    }
    function refresh(rx) {
        const f = $('#swsFill', S.dlg), c = S.opts && S.opts.compound;
        f.hidden = !c; f.disabled = !c || !(rx.rows.length || Object.keys(rx.fields).length);
        f.title = c ? `Put the reagents, solvent and conditions into the reaction table of ${c.id || 'this compound'}` : '';
        $('#swsInsert', S.dlg).disabled = !S.sk.mol.atoms.length && !S.sk.O().length;
        renderSize();
    }
    // size in the SI: % of the drawing's own size (one bond = 14.4 pt) or px, aspect ratio locked or not
    function own() { try { const [x0, y0, x1, y1] = S.sk.extent(); return [(x1 - x0 + 1) * PT_PER_UNIT, (y1 - y0 + 1) * PT_PER_UNIT]; } catch (e) { return [100, 100]; } }
    function renderSize() {
        const z = S.size, box = $('#swsSize', S.dlg); if (!box || box.contains(doc.activeElement)) return;
        box.innerHTML = `<label><span class="lt">W</span><input type="number" min="1" step="any" data-sz="w" value="${z.w}" aria-label="Width"></label><button type="button" class="sw-bt sm sw-lock${z.lock ? ' on' : ''}" data-act="lock" aria-pressed="${z.lock}" title="Lock the aspect ratio">${z.lock ? '🔒' : '🔓'}</button><label><span class="lt">H</span><input type="number" min="1" step="any" data-sz="h" value="${z.h}" aria-label="Height"></label><select data-sz="unit" aria-label="Unit"><option value="%"${z.unit === '%' ? ' selected' : ''}>%</option><option value="px"${z.unit === 'px' ? ' selected' : ''}>px</option></select><button type="button" class="sw-bt sm" data-act="size0">Reset</button>`;
    }
    function sizeInput(t, rerender) {
        const z = S.size, k = t.dataset.sz, [w0, h0] = own();
        if (k === 'unit') {
            const pw = z.unit === '%' ? w0 * z.w / 100 : z.w, ph = z.unit === '%' ? h0 * z.h / 100 : z.h;
            z.unit = t.value; z.w = z.unit === '%' ? Math.round(pw / w0 * 1000) / 10 : Math.round(pw); z.h = z.unit === '%' ? Math.round(ph / h0 * 1000) / 10 : Math.round(ph);
            renderSize(); return;
        }
        const v = Number(t.value); if (!(v > 0)) return;
        z[k] = v;
        if (z.lock) {
            const o = k === 'w' ? 'h' : 'w';
            z[o] = z.unit === '%' ? v : Math.round(k === 'w' ? v * h0 / w0 : v * w0 / h0);
            const inp = S.dlg.querySelector(`[data-sz="${o}"]`); if (inp) inp.value = z[o];
        }
        if (rerender) renderSize();
    }
    function download(name, text, type) {
        const a = doc.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; doc.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    function openFile() {
        const inp = doc.createElement('input'); inp.type = 'file'; inp.accept = '.cdxml,.mol,.sdf,.smi,.txt';
        inp.onchange = async () => {
            const f = inp.files[0]; if (!f) return;
            if (f.size > 4e6) { say('The file is too large.', true); return; }
            try { const m = readAny(await f.text()); if (!m || (!m.atoms.length && !m.objs.length)) { say('No structure or scheme in this file. A .cdx (binary) file must be saved as .cdxml in ChemDraw first.', true); return; } S.sk.addFragment(m); say(`Opened ${f.name}${m.ignored ? ` (${m.ignored} other ChemDraw objects left out)` : ''}.`); }
            catch (e) { say(e.message, true); }
        };
        inp.click();
    }
    async function insert() {
        let pic; try { pic = S.sk.picture(); } catch (e) { say(e.message, true); return; }
        if (!pic) { say('Draw something first.', true); return; }
        const blob = await new Promise(r => pic.canvas.toBlob(r, 'image/png'));
        if (!blob) { say('Could not make the picture.', true); return; }
        const z = S.size, data = cleanScheme(clone(S.sk.mol));
        const size = { unit: z.unit, lock: z.lock };
        if (z.unit === '%' ? (z.w !== 100 || z.h !== 100) : true) { size.dw = z.unit === '%' ? pic.w * z.w / 100 : z.w; size.dh = z.unit === '%' ? pic.h * z.h / 100 : z.h; }
        const nt = S.opts.compound && $('#swsUseName', S.dlg).checked ? nameTarget(S.sk.mol, S.opts.P) : null;
        const ok = S.opts.onInsert && await S.opts.onInsert({ blob, w: pic.w, h: pic.h, scheme: data, size, name: nt && nt.ok ? nt : null });
        if (ok !== false) S.dlg.close();
    }
    function fill() {
        const c = S.opts.compound; if (!c || !S.R) return;
        const rx = toReaction(S.R);
        if (S.opts.onFill && S.opts.onFill(rx) !== false) say(`Reaction table of ${c.id || 'the compound'} filled: ${rx.rows.length} row${rx.rows.length === 1 ? '' : 's'}${Object.keys(rx.fields).length ? ', ' + Object.keys(rx.fields).join(', ') : ''}.`);
    }
    function onClick(e) {
        const t = e.target.closest('[data-act],[data-sws],[data-t],[data-ring],[data-menu],[data-pop],[data-flyv],[data-role-x]'); if (!t) return;
        if (t.dataset.menu !== undefined) { const open2 = t.classList.contains('on'); closePop(); if (!open2) openMenu(Number(t.dataset.menu), t); return; }
        if (t.dataset.pop) { openDrop(t.dataset.pop, t); return; }
        if (t.dataset.flyv !== undefined) { const k = t.dataset.flyk; if (k === 'hilite' || k === 'rfill') { const c = t.dataset.flyv; if (k === 'hilite') { S.sk.hiliteCol = c; say('Highlight colour set. Click atoms or bonds.'); } else { S.sk.fillCol = c; say('Ring-fill colour set. Click inside a ring.'); } pushRecent(c); pickTool(k); return; } if (k === 'tpl') { S.fly.tpl = t.dataset.flyv; pickTool('tpl'); } else pickTool(k === 'el' ? 'atom' : k, t.dataset.flyv); return; }
        if (t.dataset.ring !== undefined) {
            closePop();
            if (t.dataset.ring === 'chair') { S.fly.tpl = 'Cyclohexane (chair)'; S.sk.setTool('tpl'); }
            else S.sk.setTool('ring', { ringN: Number(t.dataset.ring), arom: t.dataset.arom === '1' });
            markTool(t.dataset.ring); S.sk.draw(); return;
        }
        if (t.dataset.t) {
            const key = t.dataset.t;
            if (key === 'cleanbtn') { act('clean'); return; }
            if (key === 'mapbtn') { act('nums'); t.classList.toggle('on', !!S.sk.showNums); return; }
            // a second click on the active tool (or a right-click) opens its sub-palette
            if (t.dataset.fly && t.classList.contains('on')) { openFly(t); return; }
            pickTool(key); if (t.dataset.fly && (key === 'tpl' || key === 'group')) openFly(t); return;
        }
        const a = t.dataset.sws;
        if (a === 'rot') { const v = Number($('#swsDeg', S.dlg).value); if (Number.isFinite(v) && v) { if (!S.sk.hasSel()) say('Select something first (lasso or marquee).', true); else S.sk.rotateSel(v * Number(t.dataset.dir)); } return; }
        if (t.dataset.act === 'col') {
            const c = t.dataset.c || null;
            if (S.sk.tool === 'hilite') { S.sk.hiliteCol = c || '#fde047'; say(`Highlight colour set. Click atoms or bonds.`); }
            else if (S.sk.tool === 'rfill') { S.sk.fillCol = c || '#bfdbfe'; say('Ring-fill colour set. Click inside a ring.'); }
            else S.sk.setColour(c);
            if (c) pushRecent(c);
            const dot = $('#swsColDot', S.dlg); if (dot && S.sk.tool !== 'hilite' && S.sk.tool !== 'rfill') dot.style.background = c || ''; closePop(); return;
        }
        if (t.dataset.act === 'lock') { S.size.lock = !S.size.lock; renderSize(); return; }
        if (t.dataset.act === 'size0') { S.size = { unit: S.size.unit, w: 100, h: 100, lock: true }; if (S.size.unit === 'px') { const [w, h] = own(); S.size.w = Math.round(w); S.size.h = Math.round(h); } renderSize(); return; }
        if (t.dataset.act) act(t.dataset.act);
    }
    /**
     * opts: { label (title chip), P (the project, for compound numbers), compound (to fill its reaction table),
     *         scheme (a saved drawing), size ({unit, w, h, lock}), editing (true: "Update in SI"), fileName,
     *         onInsert({blob, w, h, scheme, size}) -> false keeps the dialog open, onFill(reaction) -> false when not filled }
     */
    function open(opts) {
        if (!SIW.draw || !SIW.draw.kit) return false;
        if (!S.dlg) build();
        S.opts = opts || {}; S.over = {};
        S.size = Object.assign({ unit: '%', w: 100, h: 100, lock: true }, S.opts.size || {});
        const d = S.dlg;
        $('#swsFor', d).textContent = S.opts.label || '';
        $('#swsInsert', d).textContent = S.opts.editing ? 'Update in SI' : 'Insert into SI';
        say(''); closePop();
        if (d.showModal) d.showModal(); else d.setAttribute('open', '');
        S.sk.setTheme('light');   // the page is white paper, drawn as it prints
        S.sk.resize();
        const m = cleanScheme(S.opts.scheme);
        S.sk.setMol(m || { atoms: [], bonds: [], objs: [] });
        pickTool('bond');
        renderRead(); selInfo(); renderName();
        S.sk.cv.focus();
        return true;
    }

    SIW.scheme = { nameTarget, templateMol, TEMPLATES, EXPAND, open, cleanScheme, readCDXML, toCDXML, readAny, readScheme, toReaction, classify, runs, labelParts, formulaInfo, SchemeSketcher, _state: S, _ui: { pickTool, act, fly: S.fly } };
})(typeof window !== 'undefined' ? window : globalThis);
