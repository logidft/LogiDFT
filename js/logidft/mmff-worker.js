/* LogiDFT Builder - runs the MMFF94s minimisation (mmff.js + OpenChemLib) off the page, so the page stays responsive. */
'use strict';
self.importScripts('chem.js?v=6', 'embed.js?v=4', 'mmff.js?v=1');
self.onmessage = async e => {
    const { id, op, g, x, opts } = e.data || {};
    const MF = self.LogiDFT.mmff;
    try {
        await MF.load();
        const X = Float64Array.from(x);
        const r = op === 'min' ? MF.minimize(g, X, opts)
            : await MF.optimizeConformer(g, X, Object.assign({}, opts, { onProgress: (done, total) => self.postMessage({ id, progress: true, done, total }) }));
        self.postMessage({ id, ok: true, r: { x: Array.from(r.x), E0: r.E0, E: r.E, Efirst: r.Efirst, tried: r.tried } });
    } catch (err) {
        self.postMessage({ id, ok: false, msg: String((err && err.message) || err) });
    }
};
