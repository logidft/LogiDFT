/*
 * LogiDFT SI Writer - chemical properties of a drawn structure, by published methods (offline):
 *   logP and molar refractivity: Wildman & Crippen, J. Chem. Inf. Comput. Sci. 1999, 39, 868 (atom types and values from
 *     the RDKit's Data/Crippen.txt, BSD 3-Clause licence, Copyright (c) 2006-2015 Rational Discovery LLC, Greg Landrum,
 *     Julie Penzotti and others);
 *   topological polar surface area: Ertl, Rohde & Selzer, J. Med. Chem. 2000, 43, 3714 (N and O contributions);
 *   boiling point, melting point, heats of formation: Joback & Reid, Chem. Eng. Commun. 1987, 57, 233 (group values and
 *     SMARTS from the thermo library, MIT licence, Copyright (C) 2016-2020 Caleb Bell);
 *   H-bond donors / acceptors and the rule of five: Lipinski et al., Adv. Drug Deliv. Rev. 1997, 23, 3.
 * Estimates, not measurements: they are labelled as such wherever they are shown.
 */
(function (root) {
    'use strict';
    const NS = root.LogiDFT, SIW = NS && NS.SIW; if (!SIW) return;
    const C = NS.chem;
    const CRIPPEN = [["C1","[CH4]",0.1441,2.503],["C1","[CH3]C",0.1441,2.503],["C1","[CH2](C)C",0.1441,2.503],["C2","[CH](C)(C)C",0.0,2.433],["C2","[C](C)(C)(C)C",0.0,2.433],["C3","[CH3][N,O,P,S,F,Cl,Br,I]",-0.2035,2.753],["C3","[CH2X4]([N,O,P,S,F,Cl,Br,I])[A;!#1]",-0.2035,2.753],["C4","[CH1X4]([N,O,P,S,F,Cl,Br,I])([A;!#1])[A;!#1]",-0.2051,2.731],["C4","[CH0X4]([N,O,P,S,F,Cl,Br,I])([A;!#1])([A;!#1])[A;!#1]",-0.2051,2.731],["C5","[C]=[!C;A;!#1]",-0.2783,5.007],["C6","[CH2]=C",0.1551,3.513],["C6","[CH1](=C)[A;!#1]",0.1551,3.513],["C6","[CH0](=C)([A;!#1])[A;!#1]",0.1551,3.513],["C6","[C](=C)=C",0.1551,3.513],["C7","[CX2]#[A;!#1]",0.0017,3.888],["C8","[CH3]c",0.08452,2.464],["C9","[CH3]a",-0.1444,2.412],["C10","[CH2X4]a",-0.0516,2.488],["C11","[CHX4]a",0.1193,2.582],["C12","[CH0X4]a",-0.0967,2.576],["C13","[cH0]-[A;!C;!N;!O;!S;!F;!Cl;!Br;!I;!#1]",-0.5443,4.041],["C14","[c][#9]",0.0,3.257],["C15","[c][#17]",0.245,3.564],["C16","[c][#35]",0.198,3.18],["C17","[c][#53]",0.0,3.104],["C18","[cH]",0.1581,3.35],["C19","[c](:a)(:a):a",0.2955,4.346],["C20","[c](:a)(:a)-a",0.2713,3.904],["C21","[c](:a)(:a)-C",0.136,3.509],["C22","[c](:a)(:a)-N",0.4619,4.067],["C23","[c](:a)(:a)-O",0.5437,3.853],["C24","[c](:a)(:a)-S",0.1893,2.673],["C25","[c](:a)(:a)=[C,N,O]",-0.8186,3.135],["C26","[C](=C)(a)[A;!#1]",0.264,4.305],["C26","[C](=C)(c)a",0.264,4.305],["C26","[CH1](=C)a",0.264,4.305],["C26","[C]=c",0.264,4.305],["C27","[CX4][A;!C;!N;!O;!P;!S;!F;!Cl;!Br;!I;!#1]",0.2148,2.693],["CS","[#6]",0.08129,3.243],["H1","[#1][#6,#1]",0.123,1.057],["H2","[#1]O[CX4,c]",-0.2677,1.395],["H2","[#1]O[!C;!N;!O;!S]",-0.2677,1.395],["H2","[#1][!C;!N;!O]",-0.2677,1.395],["H3","[#1][#7]",0.2142,0.9627],["H3","[#1]O[#7]",0.2142,0.9627],["H4","[#1]OC=[#6,#7,O,S]",0.298,1.805],["H4","[#1]O[O,S]",0.298,1.805],["HS","[#1]",0.1125,1.112],["N1","[NH2+0][A;!#1]",-1.019,2.262],["N2","[NH+0]([A;!#1])[A;!#1]",-0.7096,2.173],["N3","[NH2+0]a",-1.027,2.827],["N4","[NH1+0]([!#1;A,a])a",-0.5188,3.0],["N5","[NH+0]=[!#1;A,a]",0.08387,1.757],["N6","[N+0](=[!#1;A,a])[!#1;A,a]",0.1836,2.428],["N7","[N+0]([A;!#1])([A;!#1])[A;!#1]",-0.3187,1.839],["N8","[N+0](a)([!#1;A,a])[A;!#1]",-0.4458,2.819],["N8","[N+0](a)(a)a",-0.4458,2.819],["N9","[N+0]#[A;!#1]",0.01508,1.725],["N10","[NH3,NH2,NH;+,+2,+3]",-1.95,0.0],["N11","[n+0]",-0.3239,2.202],["N12","[n;+,+2,+3]",-1.119,0.0],["N13","[NH0;+,+2,+3]([A;!#1])([A;!#1])([A;!#1])[A;!#1]",-0.3396,0.2604],["N13","[NH0;+,+2,+3](=[A;!#1])([A;!#1])[!#1;A,a]",-0.3396,0.2604],["N13","[NH0;+,+2,+3](=[#6])=[#7]",-0.3396,0.2604],["N14","[N;+,+2,+3]#[A;!#1]",0.2887,3.359],["N14","[N;-,-2,-3]",0.2887,3.359],["N14","[N;+,+2,+3](=[N;-,-2,-3])=N",0.2887,3.359],["NS","[#7]",-0.4806,2.134],["O1","[o]",0.1552,1.08],["O2","[OH,OH2]",-0.2893,0.8238],["O3","[O]([A;!#1])[A;!#1]",-0.0684,1.085],["O4","[O](a)[!#1;A,a]",-0.4195,1.182],["O5","[O]=[#7,#8]",0.0335,3.367],["O5","[OX1;-,-2,-3][#7]",0.0335,3.367],["O6","[OX1;-,-2,-2][#16]",-0.3339,0.7774],["O6","[O;-0]=[#16;-0]",-0.3339,0.7774],["O12","[O-]C(=O)",-1.326,0.0],["O7","[OX1;-,-2,-3][!#1;!N;!S]",-1.189,0.0],["O8","[O]=c",0.1788,3.135],["O9","[O]=[CH]C",-0.1526,0.0],["O9","[O]=C(C)([A;!#1])",-0.1526,0.0],["O9","[O]=[CH][N,O]",-0.1526,0.0],["O9","[O]=[CH2]",-0.1526,0.0],["O9","[O]=[CX2]=O",-0.1526,0.0],["O10","[O]=[CH]c",0.1129,0.2215],["O10","[O]=C([C,c])[a;!#1]",0.1129,0.2215],["O10","[O]=C(c)[A;!#1]",0.1129,0.2215],["O11","[O]=C([!#1;!#6])[!#1;!#6]",0.4833,0.389],["OS","[#8]",-0.1188,0.6865],["F","[#9-0]",0.4202,1.108],["Cl","[#17-0]",0.6895,5.853],["Br","[#35-0]",0.8456,8.927],["I","[#53-0]",0.8857,14.02],["Hal","[#9,#17,#35,#53;-]",-2.996,0.0],["Hal","[#53;+,+2,+3]",-2.996,0.0],["Hal","[+;#3,#11,#19,#37,#55]",-2.996,0.0],["P","[#15]",0.8612,6.92],["S2","[S;-,-2,-3,-4,+1,+2,+3,+5,+6]",-0.0024,7.365],["S2","[S-0]=[N,O,P,S]",-0.0024,7.365],["S1","[S;A]",0.6482,7.591],["S3","[s;a]",0.6237,6.691],["Me1","[#3,#11,#19,#37,#55]",-0.3808,5.754],["Me1","[#4,#12,#20,#38,#56]",-0.3808,5.754],["Me1","[#5,#13,#31,#49,#81]",-0.3808,5.754],["Me1","[#14,#32,#50,#82]",-0.3808,5.754],["Me1","[#33,#51,#83]",-0.3808,5.754],["Me1","[#34,#52,#84]",-0.3808,5.754],["Me2","[#21,#22,#23,#24,#25,#26,#27,#28,#29,#30]",-0.0025,0.0],["Me2","[#39,#40,#41,#42,#43,#44,#45,#46,#47,#48]",-0.0025,0.0],["Me2","[#72,#73,#74,#75,#76,#77,#78,#79,#80]",-0.0025,0.0]];
    const JOBACK = [["-CH3","[CX4H3]",23.58,-5.1,-76.45,-43.96],["-CH2-","[!R;CX4H2]",22.88,11.27,-20.64,8.42],[">CH-","[!R;CX4H]",21.74,12.64,29.89,58.36],[">C<","[!R;CX4H0]",18.25,46.43,82.23,116.02],["=CH2","[CX3H2]",18.18,-4.32,-9.63,3.77],["=CH-","[!R;CX3H1;!$([CX3H1](=O))]",24.96,8.73,37.97,48.53],["=C<","[$([!R;#6X3H0]);!$([!R;#6X3H0]=[#8])]",24.14,11.14,83.99,92.36],["=C=","[$([CX2H0](=*)=*)]",26.15,17.78,142.14,136.7],["≡CH","[$([CX2H1]#[!#7])]",9.2,-11.18,79.3,77.71],["≡C-","[$([CX2H0]#[!#7])]",27.38,64.32,115.51,109.82],["-CH2- (ring)","[R;CX4H2]",27.15,7.75,-26.8,-3.68],[">CH- (ring)","[R;CX4H]",21.78,19.88,8.67,40.99],[">C< (ring)","[R;CX4H0]",21.32,60.15,79.72,87.88],["=CH- (ring)","[R;CX3H1,cX3H1]",26.73,8.13,2.09,11.3],["=C< (ring)","[$([R;#6X3H0]);!$([R;#6X3H0]=[#8])]",31.01,37.02,46.43,54.05],["-F","[F]",-0.03,-15.78,-251.92,-247.19],["-Cl","[Cl]",38.13,13.55,-71.55,-64.31],["-Br","[Br]",66.86,43.43,-29.48,-38.06],["-I","[I]",93.84,41.69,21.06,5.74],["-OH (alcohol)","[OX2H;!$([OX2H]-[#6]=[O]);!$([OX2H]-a)]",92.88,44.45,-208.04,-189.2],["-OH (phenol)","[$([OX2H]-a)]",76.34,82.83,-221.65,-197.37],["-O- (nonring)","[OX2H0;!R;!$([OX2H0]-[#6]=[#8])]",22.42,22.23,-132.22,-105.0],["-O- (ring)","[#8X2H0;R;!$([#8X2H0]~[#6]=[#8])]",31.22,23.05,-138.16,-98.22],[">C=O (nonring)","[$([CX3H0](=[OX1]));!$([CX3](=[OX1])-[OX2]);!R]=O",76.75,61.2,-133.22,-120.5],[">C=O (ring)","[$([#6X3H0](=[OX1]));!$([#6X3](=[#8X1])~[#8X2]);R]=O",94.97,75.97,-164.5,-126.27],["O=CH- (aldehyde)","[CH;D2;$(C-!@C)](=O)",72.24,36.9,-162.03,-143.48],["-COOH (acid)","[OX2H]-[C]=O",169.09,155.5,-426.72,-387.87],["-COO- (ester)","[#6X3H0;!$([#6X3H0](~O)(~O)(~O))](=[#8X1])[#8X2H0]",81.1,53.6,-337.92,-301.95],["=O (other than above)","[OX1H0;!$([OX1H0]~[#6X3]);!$([OX1H0]~[#7X3]~[#8])]",-10.5,2.08,-247.61,-250.83],["-NH2","[NX3H2]",73.23,66.89,-22.02,14.07],[">NH (nonring)","[NX3H1;!R]",50.17,52.66,53.47,89.39],[">NH (ring)","[#7X3H1;R]",52.82,101.51,31.65,75.61],[">N- (nonring)","[#7X3H0;!$([#7](~O)~O)]",11.74,48.84,123.34,163.16],["-N= (nonring)","[#7X2H0;!R]",74.6,null,23.61,null],["-N= (ring)","[#7X2H0;R]",57.55,68.4,55.52,79.93],["=NH","[#7X2H1]",83.08,68.91,93.7,119.66],["-CN","[#6X2]#[#7X1H0]",125.66,59.89,88.43,89.22],["-NO2","[$([#7X3,#7X3+][!#8])](=[O])~[O-]",152.54,127.24,-66.57,-16.83],["-SH","[SX2H]",63.56,20.09,-17.33,-22.99],["-S- (nonring)","[#16X2H0;!R]",68.78,34.4,41.87,33.12],["-S- (ring)","[#16X2H0;R]",52.1,79.93,39.1,27.76]];

    // ------------------------------------------------------------------ a small SMARTS engine (what these tables use)
    const TWO = ['He', 'Li', 'Be', 'Ne', 'Na', 'Mg', 'Al', 'Si', 'Cl', 'Ar', 'Ca', 'Sc', 'Ti', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Zr', 'Nb', 'Mo', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn', 'Sb', 'Te', 'Xe', 'Cs', 'Ba', 'Hf', 'Ta', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg', 'Tl', 'Pb', 'Bi'];
    const AROM = ['c', 'n', 'o', 's', 'p', 'se', 'as', 'b'];
    function parseAtomExpr(src) {   // -> predicate (g, i) => bool
        let i = 0;
        const num = () => { let s = ''; while (i < src.length && /\d/.test(src[i])) s += src[i++]; return s === '' ? null : Number(s); };
        function prim() {
            const ch = src[i];
            if (ch === '$' && src[i + 1] === '(') {
                let d = 0, j = i + 1; for (; j < src.length; j++) { if (src[j] === '(') d++; else if (src[j] === ')') { d--; if (!d) break; } }
                const sub = compile(src.slice(i + 2, j)); i = j + 1; return (g, k) => matchAt(sub, g, k, true);
            }
            if (ch === '#') { i++; const z = num(); return (g, k) => g.Z[k] === z; }
            if (ch === '*') { i++; return () => true; }
            if (ch === 'a') { i++; return (g, k) => g.ar[k]; }
            if (ch === 'A') { i++; return (g, k) => !g.ar[k]; }
            if (ch === 'R') { i++; const n = num(); return n === null ? (g, k) => g.rc[k] > 0 : n === 0 ? (g, k) => g.rc[k] === 0 : (g, k) => g.rc[k] === n; }
            if (ch === 'r') { i++; const n = num(); return (g, k) => n === null ? g.rc[k] > 0 : g.rs[k].includes(n); }
            if (ch === 'X') { i++; const n = num(); return (g, k) => g.X[k] === (n === null ? 1 : n); }
            if (ch === 'D') { i++; const n = num(); return (g, k) => g.D[k] === (n === null ? 1 : n); }
            if (ch === 'v') { i++; const n = num(); return (g, k) => g.v[k] === (n === null ? 1 : n); }
            if (ch === 'x') { i++; const n = num(); return (g, k) => (g.rb[k] || 0) === (n === null ? 1 : n); }
            if (ch === '+' || ch === '-') {
                const sg = ch === '+' ? 1 : -1; i++; let n = num();
                if (n === null) { n = 1; while (src[i] === ch) { n++; i++; } }
                return (g, k) => g.q[k] === sg * n;
            }
            if (ch === 'H') {   // an H count, or the H element when it stands alone ([H])
                i++; const n = num();
                if (n === null && i === src.length && src.length === 1) return (g, k) => g.Z[k] === 1;
                return (g, k) => g.H[k] === (n === null ? 1 : n);
            }
            if (/[a-z]/.test(ch)) {
                const two = src.slice(i, i + 2); const sym = AROM.includes(two) ? two : ch; i += sym.length;
                const el = sym[0].toUpperCase() + sym.slice(1); return (g, k) => g.el[k] === el && g.ar[k];
            }
            if (/[A-Z]/.test(ch)) {
                const two = src.slice(i, i + 2); const sym = TWO.includes(two) ? two : ch; i += sym.length;
                return (g, k) => g.el[k] === sym && !g.ar[k];
            }
            throw new Error('SMARTS: cannot read "' + src + '" at ' + i);
        }
        function notE() { if (src[i] === '!') { i++; const f = notE(); return (g, k) => !f(g, k); } return prim(); }
        function andHi() { let f = notE(); while (i < src.length && src[i] !== ',' && src[i] !== ';') { if (src[i] === '&') i++; const a = f, b = notE(); f = (g, k) => a(g, k) && b(g, k); } return f; }
        function orE() { let f = andHi(); while (src[i] === ',') { i++; const a = f, b = andHi(); f = (g, k) => a(g, k) || b(g, k); } return f; }
        function andLo() { let f = orE(); while (src[i] === ';') { i++; const a = f, b = orE(); f = (g, k) => a(g, k) && b(g, k); } return f; }
        return andLo();
    }
    function parseBondExpr(s) {   // '' = single or aromatic
        if (!s) return b => (b.order === 1 && !b.arom) || b.arom;
        const prim = c => c === '-' ? (b => b.order === 1 && !b.arom) : c === '=' ? (b => b.order === 2 && !b.arom) : c === '#' ? (b => b.order === 3) : c === ':' ? (b => b.arom) : c === '~' ? (() => true) : c === '@' ? (b => b.inRing) : null;
        let i = 0;
        function notE() { if (s[i] === '!') { i++; const f = notE(); return b => !f(b); } const f = prim(s[i++]); if (!f) throw new Error('SMARTS bond: ' + s); return f; }
        function andHi() { let f = notE(); while (i < s.length && s[i] !== ',' && s[i] !== ';') { if (s[i] === '&') i++; const a = f, c = notE(); f = b => a(b) && c(b); } return f; }
        function orE() { let f = andHi(); while (s[i] === ',') { i++; const a = f, c = andHi(); f = b => a(b) || c(b); } return f; }
        function andLo() { let f = orE(); while (s[i] === ';') { i++; const a = f, c = orE(); f = b => a(b) && c(b); } return f; }
        return andLo();
    }
    const CACHE = new Map();
    /** SMARTS (atoms, bonds, branches; no ring closures) -> { atoms: [pred], edges: [{ from, to, bond }] }, the first atom the root. */
    function compile(sm) {
        if (CACHE.has(sm)) return CACHE.get(sm);
        const atoms = [], edges = [], stack = []; let prev = -1, bond = '', i = 0;
        while (i < sm.length) {
            const ch = sm[i];
            if (ch === '(') { stack.push(prev); i++; continue; }
            if (ch === ')') { prev = stack.pop(); i++; continue; }
            if ('-=#:~@!;,&'.includes(ch) && !(ch === '!' && sm[i + 1] === '[')) { bond += ch; i++; continue; }
            let pred;
            if (ch === '[') { let d = 0, j = i; for (; j < sm.length; j++) { if (sm[j] === '[') d++; else if (sm[j] === ']') { d--; if (!d) break; } } pred = parseAtomExpr(sm.slice(i + 1, j)); i = j + 1; }
            else { const two = sm.slice(i, i + 2); const sym = two === 'Cl' || two === 'Br' ? two : ch; pred = parseAtomExpr(sym); i += sym.length; }
            atoms.push(pred);
            if (prev >= 0) edges.push({ from: prev, to: atoms.length - 1, bond: parseBondExpr(bond) });
            bond = ''; prev = atoms.length - 1;
        }
        const pat = { atoms, edges, src: sm }; CACHE.set(sm, pat); return pat;
    }
    /** Every way the pattern fits with its first atom on atom k (or just whether it fits, when one is enough). */
    function matchAt(pat, g, k, any) {
        if (!pat.atoms[0](g, k)) return any ? false : [];
        const map = [k], used = new Set([k]), out = [];
        const step = e => {
            if (e === pat.edges.length) { out.push(map.slice()); return any; }
            const ed = pat.edges[e], from = map[ed.from];
            for (const nb of g.adj[from]) {
                if (used.has(nb.to) || !ed.bond(nb.b) || !pat.atoms[ed.to](g, nb.to)) continue;
                map[ed.to] = nb.to; used.add(nb.to);
                const stop = step(e + 1);
                used.delete(nb.to);
                if (stop) return true;
            }
            return false;
        };
        const hit = step(0);
        return any ? hit : out;
    }
    /** The molecular graph the patterns read: explicit hydrogens, aromaticity, rings. */
    function graphOf(mol) {
        const G = C.buildGraph(mol), n = G.atoms.length;
        const g = { n, el: [], Z: [], ar: [], H: [], X: [], D: [], q: [], v: [], rc: [], rs: [], rb: [], adj: [], heavy: [], G };
        for (let k = 0; k < n; k++) { g.adj.push([]); g.el.push(G.atoms[k].el); g.Z.push(C.Z(G.atoms[k].el)); g.q.push(G.atoms[k].charge || 0); g.heavy.push(!!G.atoms[k].heavy); g.ar.push(false); g.H.push(0); g.X.push(0); g.D.push(0); g.v.push(0); g.rb.push(0); }
        G.bonds.forEach(b => {
            g.adj[b.a].push({ to: b.b, b }); g.adj[b.b].push({ to: b.a, b });
            if (b.arom) { g.ar[b.a] = true; g.ar[b.b] = true; }
            if (b.inRing) { g.rb[b.a]++; g.rb[b.b]++; }
        });
        for (let k = 0; k < n; k++) {
            g.X[k] = g.adj[k].length; g.H[k] = g.adj[k].filter(e => g.Z[e.to] === 1).length; g.D[k] = g.adj[k].length - g.H[k];
            g.v[k] = g.adj[k].reduce((s, e) => s + (e.b.arom ? 1.5 : e.b.order), 0);
            const rr = (G.ringsOf && G.ringsOf[k]) || []; g.rc[k] = rr.length; g.rs[k] = rr.map(r => G.rings[r].length);
        }
        return g;
    }

    // ------------------------------------------------------------------ the methods
    function crippen(g) {
        let logP = 0, mr = 0; const untyped = [];
        for (let k = 0; k < g.n; k++) {
            const row = CRIPPEN.find(r => { try { return matchAt(compile(r[1]), g, k, true); } catch (e) { return false; } });
            if (row) { logP += row[2]; mr += row[3]; } else untyped.push(g.el[k]);
        }
        return { logP, mr, untyped };
    }
    function tpsa(g) {
        let sum = 0;
        for (let i = 0; i < g.n; i++) {
            const z = g.Z[i]; if (z !== 7 && z !== 8) continue;
            let nS = 0, nD = 0, nT = 0, nA = 0, nH = 0;
            g.adj[i].forEach(e => { if (g.Z[e.to] === 1) { nH++; return; } if (e.b.arom) nA++; else if (e.b.order === 1) nS++; else if (e.b.order === 2) nD++; else if (e.b.order === 3) nT++; });
            const nb = g.D[i], q = g.q[i], in3 = g.rs[i].includes(3);
            let t = -1;
            if (z === 7) {
                if (nb === 1) { if (!nH && !q && nT === 1) t = 23.79; else if (nH === 1 && !q && nD === 1) t = 23.85; else if (nH === 2 && !q && nS === 1) t = 26.02; else if (nH === 2 && q === 1 && nD === 1) t = 25.59; else if (nH === 3 && q === 1 && nS === 1) t = 27.64; }
                else if (nb === 2) { if (!nH && !q && nS === 1 && nD === 1) t = 12.36; else if (!nH && !q && nT === 1 && nD === 1) t = 13.60; else if (nH === 1 && !q && nS === 2 && in3) t = 21.94; else if (nH === 1 && !q && nS === 2) t = 12.03; else if (!nH && q === 1 && nT === 1 && nS === 1) t = 4.36; else if (nH === 1 && q === 1 && nD === 1 && nS === 1) t = 13.97; else if (nH === 2 && q === 1 && nS === 2) t = 16.61; else if (!nH && !q && nA === 2) t = 12.89; else if (nH === 1 && !q && nA === 2) t = 15.79; else if (nH === 1 && q === 1 && nA === 2) t = 14.14; }
                else if (nb === 3) { if (!nH && !q && nS === 3 && in3) t = 3.01; else if (!nH && !q && nS === 3) t = 3.24; else if (!nH && !q && nS === 1 && nD === 2) t = 11.68; else if (!nH && q === 1 && nS === 2 && nD === 1) t = 3.01; else if (nH === 1 && q === 1 && nS === 3) t = 4.44; else if (!nH && !q && nA === 3) t = 4.41; else if (!nH && !q && nS === 1 && nA === 2) t = 4.93; else if (!nH && !q && nD === 1 && nA === 2) t = 8.39; else if (!nH && q === 1 && nA === 3) t = 4.10; else if (!nH && q === 1 && nS === 1 && nA === 2) t = 3.88; }
                else if (nb === 4) { if (!nH && nS === 4 && q === 1) t = 0; }
                if (t < 0) t = Math.max(0, 30.5 - nb * 8.2 + nH * 1.5);
            } else {
                if (nb === 1) { if (!nH && !q && nD === 1) t = 17.07; else if (nH === 1 && !q && nS === 1) t = 20.23; else if (!nH && q === -1 && nS === 1) t = 23.06; }
                else if (nb === 2) { if (!nH && !q && nS === 2 && in3) t = 12.53; else if (!nH && !q && nS === 2) t = 9.23; else if (!nH && !q && nA === 2) t = 13.14; }
                if (t < 0) t = Math.max(0, 28.5 - nb * 8.6 + nH * 1.5);
            }
            sum += t;
        }
        return sum;
    }
    const ROT = '[!$([NH]!@C(=O))&!D1&!$(*#*)]-&!@[!$([NH]!@C(=O))&!D1&!$(*#*)]';
    function rotatable(g) {
        const pat = compile(ROT), seen = new Set();
        for (let k = 0; k < g.n; k++) { if (!g.heavy[k]) continue; matchAt(pat, g, k).forEach(m => seen.add(Math.min(m[0], m[1]) + '-' + Math.max(m[0], m[1]))); }
        return seen.size;
    }
    function joback(g) {
        const sums = { Tb: 0, Tm: 0, Hf: 0, Gf: 0 }, covered = new Set(), groups = []; let missing = false;
        JOBACK.forEach(([name, sm, Tb, Tm, Hf, Gf]) => {
            let pat; try { pat = compile(sm); } catch (e) { return; }
            const sets = new Set();
            for (let k = 0; k < g.n; k++) { if (!g.heavy[k]) continue; matchAt(pat, g, k).forEach(m => { const heavy = m.filter(x => g.heavy[x]).sort((a, b) => a - b); sets.add(heavy.join(',')); }); }
            if (!sets.size) return;
            groups.push([name, sets.size]);
            sets.forEach(key => key.split(',').forEach(x => covered.add(Number(x))));
            [['Tb', Tb], ['Tm', Tm], ['Hf', Hf], ['Gf', Gf]].forEach(([k, v]) => { if (v === null) sums[k] = NaN; else sums[k] += v * sets.size; });
        });
        for (let k = 0; k < g.n; k++) if (g.heavy[k] && !covered.has(k)) missing = true;
        return { Tb: 198 + sums.Tb, Tm: 122.5 + sums.Tm, Hf: 68.29 + sums.Hf, Gf: 53.88 + sums.Gf, groups, complete: !missing };
    }
    /** All the properties of a molecule ({ atoms, bonds }, implicit H; no labels). */
    function properties(mol) {
        const g = graphOf(mol), K = SIW.chem, G = g.G;
        const counts = {}; G.atoms.forEach(a => { counts[a.el] = (counts[a.el] || 0) + 1; });
        const formula = K.hill(counts); let mw = null, mono = null; try { mw = K.molarMass(counts); mono = K.monoMass(counts); } catch (e) { /* unknown element */ }
        const cr = crippen(g), t = tpsa(g), rot = rotatable(g), jb = joback(g);
        let hbd = 0, hba = 0; for (let k = 0; k < g.n; k++) { if (g.Z[k] === 7 || g.Z[k] === 8) { hba++; hbd += g.H[k]; } }
        const heavy = g.heavy.filter(Boolean).length, rings = (G.rings || []).length, arRings = (G.rings || []).filter(r => r.every(k => g.ar[k])).length;
        const lip = [mw !== null && mw <= 500, cr.logP <= 5, hbd <= 5, hba <= 10];
        let ea = null; try { ea = K.analysis(formula); } catch (e) { ea = null; }
        return { formula, mw, mono, ea, logP: cr.logP, mr: cr.mr, untyped: cr.untyped, tpsa: t, hbd, hba, rot, heavy, rings, arRings, lipinski: lip.filter(x => !x).length, joback: jb };
    }

    SIW.props = { properties, compile, matchAt, graphOf };
})(typeof window !== 'undefined' ? window : globalThis);
