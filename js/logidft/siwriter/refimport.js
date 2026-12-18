/*
 * LogiDFT SI Writer - reference import.
 * Reads the files reference managers export and writes each entry in ACS style:
 *   RIS (.ris: EndNote, Zotero, Mendeley, journals), EndNote tagged (.enw), EndNote XML (.xml),
 *   BibTeX (.bib) and PubMed / MEDLINE (.nbib, .txt).
 * Everything happens in the browser. The text goes into the reference list with the SI Writer's own
 * markup (*italic*, **bold**, ^{sup}, _{sub}), so characters that mean markup are escaped first.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});
    const SIW = (NS.SIW = NS.SIW || {});

    // ------------------------------------------------------------------ small helpers
    const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    // literal * ^ _ are written \* \^ \_ ; {{ }} would start a SI Writer token
    const escMark = s => clean(s).replace(/([*^_])/g, '\\$1').replace(/\{\{|\}\}/g, m => m[0]);
    /** Titles from reference managers may carry <i>, <sub>, <sup> (EndNote, journals): keep those as SI markup, drop other tags. */
    const titleMark = s => {
        let t = escMark(s);
        t = t.replace(/<\s*(i|em)\s*>(.*?)<\s*\/\s*\1\s*>/gi, (m, a, x) => `*${x}*`)
            .replace(/<\s*(b|strong)\s*>(.*?)<\s*\/\s*\1\s*>/gi, (m, a, x) => `**${x}**`)
            .replace(/<\s*sub\s*>(.*?)<\s*\/\s*sub\s*>/gi, (m, x) => `_{${x}}`)
            .replace(/<\s*sup\s*>(.*?)<\s*\/\s*sup\s*>/gi, (m, x) => `^{${x}}`)
            .replace(/<\/?[a-zA-Z][^<>]*>/g, '');
        return t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
    };
    const endDot = s => (/[.?!]$/.test(s) ? s : s + '.');
    const pagesOf = (sp, ep) => {
        sp = clean(sp); ep = clean(ep);
        if (sp && /[-–—]/.test(sp) && !ep) { const m = sp.split(/\s*[-–—]+\s*/); sp = m[0]; ep = m[1] || ''; }
        if (ep && ep !== sp) {
            // MEDLINE writes 1234-40 for 1234–1240
            if (/^\d+$/.test(sp) && /^\d+$/.test(ep) && ep.length < sp.length && Number(sp.slice(0, sp.length - ep.length) + ep) > Number(sp)) ep = sp.slice(0, sp.length - ep.length) + ep;
            return `${sp}–${ep}`;
        }
        return sp;
    };
    const doiOf = s => {
        const m = /(10\.\d{4,9}\/[^\s"<>]+)/.exec(String(s || ''));
        return m ? m[1].replace(/[.,;]+$/, '').replace(/\[doi\]$/i, '') : '';
    };
    const yearOf = s => { const m = /(1[5-9]\d\d|2\d\d\d)/.exec(String(s || '')); return m ? m[1] : ''; };

    const CORP = '\u0001';
    const PARTICLES = /^(van|von|der|den|de|del|della|di|da|du|le|la|dos|das|ter|ten|zu|af|al|bin|ibn)$/i;
    /** One person as ACS writes it: "Last, F. M." (hyphenated first names: J.-P.). */
    function person(raw) {
        if (String(raw).startsWith(CORP)) return clean(String(raw).slice(1));   // a group author, written as given
        let s = clean(raw).replace(/\.(?=[^\s-])/g, '. ');
        if (!s) return '';
        let last, first;
        if (s.includes(',')) {
            const parts = s.split(',').map(clean);
            last = parts[0];
            // "Last, Jr., First" (BibTeX) or "Last, First, Jr."
            const rest = parts.slice(1).filter(p => !/^(jr|sr|ii|iii|iv)\.?$/i.test(p));
            const suffix = parts.slice(1).find(p => /^(jr|sr|ii|iii|iv)\.?$/i.test(p));
            first = rest.join(' ');
            if (suffix) first = first + ', ' + suffix.replace(/^(jr|sr)$/i, '$1.');
        } else {
            const w = s.split(' ');
            if (w.length === 1) return s;
            // PubMed "FAU" style is handled by the caller; here "First Middle van Last"
            let i = w.length - 1;
            while (i > 1 && PARTICLES.test(w[i - 1])) i--;
            last = w.slice(i).join(' ');
            first = w.slice(0, i).join(' ');
        }
        const suf = /,\s*(Jr\.|Sr\.|II|III|IV)$/.exec(first);
        if (suf) first = first.slice(0, suf.index);
        const init = first.split(/\s+/).filter(Boolean).map(n => {
            if (/^[A-Z]\.$/.test(n)) return n;
            if (/^[A-Z]{2,3}$/.test(n) && n === n.toUpperCase()) return n.split('').map(c => c + '.').join(' '); // MEDLINE "JP"
            return n.split('-').map(p => (p.match(/\p{L}/u) || [''])[0].toUpperCase() + '.').join('-');
        }).join(' ');
        return init ? `${last}, ${init}${suf ? ', ' + suf[1] : ''}` : last;
    }
    const people = list => list.map(person).filter(Boolean).map(escMark).join('; ');

    // ------------------------------------------------------------------ ACS formatting
    /** ACS style text for one entry, with SI Writer markup. */
    function acs(e) {
        const au = people(e.authors || []);
        const ed = people(e.editors || []);
        const title = titleMark(e.title || '');
        const year = escMark(e.year || '');
        const pages = escMark(e.pages || '');
        const type = e.type || 'journal';
        const out = [];
        if (au) out.push(endDot(au));
        if (type === 'book') {
            if (title) out.push(`*${title}*` + (e.edition ? `, ${escMark(e.edition)} ed.` : '') + ';');
            const pub = [escMark(e.publisher || ''), escMark(e.city || '')].filter(Boolean);
            const tail = [pub.length === 2 ? `${pub[0]}: ${pub[1]}` : pub[0], year].filter(Boolean).join(', ');
            if (ed && !au) out.unshift(endDot(ed + (e.editors.length > 1 ? ', Eds' : ', Ed')));
            if (tail) out.push(endDot(tail));
            return finish(out);
        }
        if (type === 'chapter') {
            if (title) out.push(endDot(title));
            let inn = e.container ? `In *${titleMark(e.container)}*` : '';
            if (ed) inn += `${inn ? '; ' : ''}${ed}, ${e.editors.length > 1 ? 'Eds' : 'Ed'}.`;
            const pub = [escMark(e.publisher || ''), escMark(e.city || '')].filter(Boolean);
            const tail = [[pub.length === 2 ? `${pub[0]}: ${pub[1]}` : pub[0], year].filter(Boolean).join(', '), pages ? `pp ${pages}` : ''].filter(Boolean).join('; ');
            out.push(endDot([inn, tail].filter(Boolean).join('; ')));
            return finish(out);
        }
        if (type === 'thesis') {
            if (title) out.push(endDot(title));
            out.push(endDot(['Ph.D. Thesis', escMark(e.publisher || ''), year].filter(Boolean).join(', ')));
            return finish(out);
        }
        if (type === 'patent') {
            if (title) out.push(endDot(title));
            out.push(endDot([escMark(e.number || e.container || ''), year].filter(Boolean).join(', ')));
            return finish(out);
        }
        if (type === 'other' && !e.container) {
            if (title) out.push(endDot(title));
            if (year) out.push(endDot(year));
            return finish(out);
        }
        // journal article (and anything with a journal / container)
        if (title) out.push(endDot(title));
        const jr = titleMark(e.journal || e.container || '');
        let cite = '';
        if (jr) cite += `*${jr}*`;
        if (year) cite += `${cite ? ' ' : ''}**${year}**`;
        if (e.volume) cite += `, *${escMark(e.volume)}*`;
        if (pages) cite += `, ${pages}`;
        if (cite) out.push(endDot(cite));
        return finish(out);
    }
    const finish = parts => parts.join(' ').replace(/\s+/g, ' ').trim();

    // ------------------------------------------------------------------ format readers
    const TYPE = t => {
        t = String(t || '').toLowerCase();
        if (/^(jour|journal|jfull|ejour|mgzn|news|article|abst|inpr|magazine|newspaper|aggr)/.test(t) || t === 'journal article' || t === 'electronic article') return 'journal';
        if (/^(chap|incollection|inbook|book section|chapter)/.test(t)) return 'chapter';
        if (/^(book|ebook|edbook|edited book|electronic book)$/.test(t)) return 'book';
        if (/^(thes|thesis|phdthesis|mastersthesis)/.test(t)) return 'thesis';
        if (/^(pat|patent)/.test(t)) return 'patent';
        if (/^(conf|cpaper|inproceedings|proceedings|conference)/.test(t)) return 'journal';
        return t ? 'other' : 'journal';
    };

    /** RIS: "TY  - JOUR" … "ER  -". */
    function readRIS(text) {
        const out = []; let e = null, lastTag = '';
        text.split(/\r?\n/).forEach(line => {
            const m = /^([A-Z][A-Z0-9])\s{1,2}-(?:\s(.*))?$/.exec(line);
            if (!m) { if (e && lastTag && clean(line)) e._raw[lastTag][e._raw[lastTag].length - 1] += ' ' + clean(line); return; }
            const tag = m[1], v = clean(m[2] || '');
            if (tag === 'TY') { e = { _raw: {} }; e._raw.TY = [v]; lastTag = 'TY'; return; }
            if (!e) return;
            if (tag === 'ER') { out.push(fromRIS(e._raw)); e = null; lastTag = ''; return; }
            (e._raw[tag] = e._raw[tag] || []).push(v); lastTag = tag;
        });
        if (e) out.push(fromRIS(e._raw));
        return out;
    }
    function fromRIS(r) {
        const g = (...tags) => { for (const t of tags) if (r[t] && r[t][0]) return r[t][0]; return ''; };
        const type = TYPE(g('TY'));
        const e = {
            type,
            authors: [].concat(r.AU || [], r.A1 || []),
            editors: [].concat(type === 'chapter' || type === 'book' ? (r.A2 || []).concat(r.ED || []) : (r.ED || [])),
            title: g('TI', 'T1', 'CT'),
            journal: g('J2', 'JA', 'J1', 'JO', 'T2', 'JF'),
            container: g('T2', 'BT', 'JF', 'T3'),
            year: yearOf(g('PY', 'Y1', 'DA', 'Y2')),
            volume: g('VL'),
            pages: pagesOf(g('SP'), g('EP')),
            publisher: g('PB'), city: g('CY'),
            number: g('M1', 'IS'), edition: g('ET'),
            doi: doiOf(g('DO', 'DI', 'M3', 'UR', 'L3', 'N1'))
        };
        if (type === 'book' && !e.title) e.title = g('BT', 'T2');
        if (type === 'thesis' && !e.publisher) e.publisher = g('PB', 'CY');
        return e;
    }

    /** EndNote tagged: "%0 Journal Article", "%A …", blank line between records. */
    function readENW(text) {
        const out = []; let r = null, last = '';
        const flush = () => { if (r) out.push(fromENW(r)); r = null; };
        text.split(/\r?\n/).forEach(line => {
            const m = /^%(\S)\s?(.*)$/.exec(line);
            if (!m) { if (!clean(line)) { if (r && Object.keys(r).length > 1) flush(); } else if (r && last) r[last][r[last].length - 1] += ' ' + clean(line); return; }
            const tag = m[1], v = clean(m[2]);
            if (tag === '0') { flush(); r = { '0': [v] }; last = '0'; return; }
            if (!r) r = {};
            (r[tag] = r[tag] || []).push(v); last = tag;
        });
        flush();
        return out;
    }
    function fromENW(r) {
        const g = (...t) => { for (const k of t) if (r[k] && r[k][0]) return r[k][0]; return ''; };
        const type = TYPE(g('0') || 'journal article');
        return {
            type, authors: r.A || [], editors: r.E || [],
            title: g('T'), journal: g('J', 'B'), container: g('B', 'J'),
            year: yearOf(g('D')), volume: g('V'), pages: pagesOf(g('P')),
            publisher: g('I'), city: g('C'), number: g('N'), edition: g('7'),
            doi: doiOf(g('R', 'U', 'Z'))
        };
    }

    /** EndNote XML (File > Export > XML). Read as data only: the DOMParser runs no script and loads nothing. */
    function readEndNoteXML(text) {
        const dp = new root.DOMParser();
        const d = dp.parseFromString(text, 'text/xml');
        if (d.getElementsByTagName('parsererror').length) return [];
        const out = [];
        const tx = (el, sel) => { const n = el.querySelector(sel); return n ? clean(n.textContent) : ''; };
        const all = (el, sel) => [...el.querySelectorAll(sel)].map(n => clean(n.textContent)).filter(Boolean);
        [...d.getElementsByTagName('record')].forEach(rec => {
            const rt = rec.querySelector('ref-type');
            const type = TYPE(rt ? (rt.getAttribute('name') || '') : '');
            out.push({
                type,
                authors: all(rec, 'contributors > authors > author'),
                editors: all(rec, 'contributors > secondary-authors > author'),
                title: tx(rec, 'titles > title'),
                journal: tx(rec, 'periodical > abbr-1') || tx(rec, 'titles > alt-title') || tx(rec, 'titles > secondary-title') || tx(rec, 'periodical > full-title'),
                container: tx(rec, 'titles > secondary-title'),
                year: yearOf(tx(rec, 'dates > year')),
                volume: tx(rec, 'volume'), pages: pagesOf(tx(rec, 'pages')),
                publisher: tx(rec, 'publisher'), city: tx(rec, 'pub-location'),
                number: tx(rec, 'number'), edition: tx(rec, 'edition'),
                doi: doiOf(tx(rec, 'electronic-resource-num') || all(rec, 'urls url').join(' '))
            });
        });
        return out;
    }

    /** BibTeX: @article{key, author = {…} and {…}, …}. */
    const TEX_ACC = { '"': { a: 'ä', o: 'ö', u: 'ü', e: 'ë', i: 'ï', A: 'Ä', O: 'Ö', U: 'Ü' }, "'": { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', c: 'ć', n: 'ń', s: 'ś', y: 'ý', z: 'ź', E: 'É', A: 'Á', O: 'Ó' }, '`': { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù', E: 'È' }, '^': { a: 'â', e: 'ê', i: 'î', o: 'ô', u: 'û' }, '~': { n: 'ñ', a: 'ã', o: 'õ', N: 'Ñ' }, c: { c: 'ç', C: 'Ç', s: 'ş' }, v: { c: 'č', s: 'š', z: 'ž', r: 'ř', e: 'ě', C: 'Č', S: 'Š', Z: 'Ž' }, '=': { a: 'ā', o: 'ō', u: 'ū' }, H: { o: 'ő', u: 'ű' } };
    function tex(s) {
        let t = String(s || '');
        t = t.replace(/\{\\(["'`^~=Hcv])\s*\{?\\?([A-Za-z])\}?\}/g, (m, a, c) => (TEX_ACC[a] && TEX_ACC[a][c]) || c)
             .replace(/\\(["'`^~=])\{?\\?([A-Za-z])\}?/g, (m, a, c) => (TEX_ACC[a] && TEX_ACC[a][c]) || c)
             .replace(/\\([cvH])\{([A-Za-z])\}/g, (m, a, c) => (TEX_ACC[a] && TEX_ACC[a][c]) || c)
             .replace(/\\ss\b\{?\}?/g, 'ß').replace(/\\o\b\{?\}?/g, 'ø').replace(/\\O\b\{?\}?/g, 'Ø').replace(/\\aa\b\{?\}?/g, 'å').replace(/\\l\b\{?\}?/g, 'ł')
             .replace(/\\textit\{([^{}]*)\}|\\emph\{([^{}]*)\}|\{\\(?:it|em)\s+([^{}]*)\}/g, (m, a, b, c) => `<i>${a || b || c}</i>`)
             .replace(/\\textbf\{([^{}]*)\}/g, '<b>$1</b>')
             .replace(/\$_\{?([^${}]*)\}?\$/g, '<sub>$1</sub>').replace(/\$\^\{?([^${}]*)\}?\$/g, '<sup>$1</sup>')
             .replace(/\\textsubscript\{([^{}]*)\}/g, '<sub>$1</sub>').replace(/\\textsuperscript\{([^{}]*)\}/g, '<sup>$1</sup>')
             .replace(/\\&/g, '&').replace(/\\%/g, '%').replace(/\\\$/g, '$').replace(/\\_/g, '_').replace(/\\#/g, '#')
             .replace(/---/g, '—').replace(/--/g, '–').replace(/~/g, ' ')
             .replace(/\\[A-Za-z]+\s*/g, '').replace(/[{}]/g, '');
        return clean(t);
    }
    function readBibTeX(text) {
        const out = [];
        const re = /@\s*([A-Za-z]+)\s*([{(])/g; let m;
        while ((m = re.exec(text))) {
            const kind = m[1].toLowerCase();
            const open = m[2], close = open === '{' ? '}' : ')';
            let i = re.lastIndex, depth = 1;
            const start = i;
            while (i < text.length && depth) { const c = text[i]; if (c === '{' || c === open) depth++; else if (c === '}' || c === close) depth--; i++; }
            const body = text.slice(start, i - 1);
            re.lastIndex = i;
            if (kind === 'comment' || kind === 'string' || kind === 'preamble') continue;
            const f = {}; let j = body.indexOf(',') + 1; if (j <= 0) continue;
            while (j < body.length) {
                const km = /\s*([A-Za-z][\w-]*)\s*=\s*/y; km.lastIndex = j; const k = km.exec(body);
                if (!k) break;
                j = km.lastIndex; let v = '';
                if (body[j] === '{') { let d = 1, s = j + 1; j++; while (j < body.length && d) { if (body[j] === '{') d++; else if (body[j] === '}') d--; j++; } v = body.slice(s, j - 1); }
                else if (body[j] === '"') { let s = j + 1; j++; let d = 0; while (j < body.length && !(body[j] === '"' && d === 0)) { if (body[j] === '{') d++; else if (body[j] === '}') d--; j++; } v = body.slice(s, j); j++; }
                else { const vm = /[^,]*/y; vm.lastIndex = j; v = vm.exec(body)[0]; j = vm.lastIndex; }
                f[k[1].toLowerCase()] = v;
                const cm = /\s*,?/y; cm.lastIndex = j; cm.exec(body); j = cm.lastIndex;
            }
            const names = s => String(s || '').split(/\s+and\s+/i).map(n => /^\s*\{[^{}]*\}\s*$/.test(n) ? '{' + tex(n) + '}' : tex(n)).filter(Boolean);
            const type = TYPE(kind);
            out.push({
                type,
                authors: names(f.author).map(n => n.startsWith('{') ? CORP + n.slice(1, -1) : n),
                editors: names(f.editor),
                title: tex(f.title), journal: tex(f.journal || f.journaltitle || f.booktitle), container: tex(f.booktitle || f.journal || f.series),
                year: yearOf(f.year || f.date), volume: tex(f.volume), pages: pagesOf(tex(f.pages)),
                publisher: tex(f.publisher || f.school || f.institution), city: tex(f.address || f.location),
                number: tex(f.number), edition: tex(f.edition),
                doi: doiOf(f.doi || f.url || f.note)
            });
        }
        return out;
    }

    /** PubMed / MEDLINE (.nbib): "PMID- …", "AU  - Smith JP", "TA  - J Org Chem". */
    function readMedline(text) {
        const out = []; let r = null, last = '';
        const flush = () => { if (r) out.push(fromMedline(r)); r = null; };
        text.split(/\r?\n/).forEach(line => {
            const m = /^([A-Z]{2,4})\s*- (.*)$/.exec(line);
            if (!m) { if (r && last && /^\s{4,}\S/.test(line)) r[last][r[last].length - 1] += ' ' + clean(line); return; }
            if (m[1] === 'PMID') { flush(); r = {}; }
            if (!r) r = {};
            (r[m[1]] = r[m[1]] || []).push(clean(m[2])); last = m[1];
        });
        flush();
        return out;
    }
    function fromMedline(r) {
        const g = t => (r[t] && r[t][0]) || '';
        const doi = [].concat(r.LID || [], r.AID || []).find(x => /\[doi\]/i.test(x)) || '';
        // "TA - J Org Chem": MEDLINE drops the dots of the abbreviation; a word that is also a whole word of the full title (JT) is not abbreviated
        const ta = g('TA'), full = new Set(g('JT').toLowerCase().split(/[^a-z]+/).filter(Boolean));
        const journal = ta ? ta.split(' ').map(w => (/^[A-Za-z]+$/.test(w) && !full.has(w.toLowerCase())) ? w + '.' : w).join(' ') : g('JT');
        return {
            type: 'journal',
            authors: (r.AU || []).map(a => { const m = /^(.*\S)\s+([A-Z]{1,3})$/.exec(a); return m ? `${m[1]}, ${m[2]}` : a; }),
            title: g('TI'),
            journal, year: yearOf(g('DP')), volume: g('VI'), pages: pagesOf(g('PG')),
            doi: doiOf(doi)
        };
    }

    /** Which reader a file needs, from its name and its first lines. */
    function detect(text, name) {
        const n = String(name || '').toLowerCase();
        const head = text.slice(0, 4000);
        if (/\.bib$/.test(n) || /^\s*@\s*[A-Za-z]+\s*[{(]/m.test(head)) return 'bibtex';
        if (/\.xml$/.test(n) || /<xml>|<records>|<record>/.test(head)) return 'endnote-xml';
        if (/\.(nbib|medline)$/.test(n) || /^PMID- /m.test(head)) return 'medline';
        if (/^TY\s{1,2}-/m.test(head)) return 'ris';
        if (/\.enw$/.test(n) || /^%0 /m.test(head) || /^%[ATJD] /m.test(head)) return 'endnote';
        if (/\.ris$/.test(n)) return 'ris';
        return '';
    }
    const READ = { ris: readRIS, endnote: readENW, 'endnote-xml': readEndNoteXML, bibtex: readBibTeX, medline: readMedline };
    const LABEL = { ris: 'RIS', endnote: 'EndNote', 'endnote-xml': 'EndNote XML', bibtex: 'BibTeX', medline: 'PubMed' };

    /**
     * Parse an exported reference file.
     * @returns {{format:string, label:string, refs:{text:string, doi:string}[], entries:object[]}}
     */
    function parse(text, name) {
        text = String(text || '').replace(/^\uFEFF/, '');
        const format = detect(text, name);
        if (!format) return { format: '', label: '', refs: [], entries: [] };
        const entries = READ[format](text).filter(e => e && (e.title || (e.authors && e.authors.length) || e.doi));
        const refs = entries.map(e => ({ text: acs(e), doi: e.doi || '' })).filter(r => r.text || r.doi);
        return { format, label: LABEL[format], refs, entries };
    }

    /** Key used to skip a reference already in the list: the DOI, else the text without markup and spacing. */
    const sameKey = r => (r.doi ? 'doi:' + String(r.doi).toLowerCase() : 'txt:' + String(r.text || '').replace(/[\\*^_{}\s.,;:]/g, '').toLowerCase());

    SIW.refimport = { parse, acs, person, detect, sameKey, ACCEPT: '.ris,.enw,.bib,.xml,.nbib,.txt' };
})(typeof window !== 'undefined' ? window : globalThis);
