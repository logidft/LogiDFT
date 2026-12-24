/*
 * LogiDFT - 3D structure viewer (wrapper around 3Dmol.js).
 *
 * Features: display styles (ball & stick / stick / spacefill / wireframe / publication), atom labels
 * (symbol, number or both), hide hydrogens, background themes, auto-spin, click-to-measure
 * (distance / angle / dihedral), animation of the imaginary vibrational mode of a transition
 * state, PNG export and fullscreen.
 */
(function (root) {
    'use strict';
    const NS = (root.LogiDFT = root.LogiDFT || {});

    const BACKGROUNDS = {
        dark:  { color: '0x020617', fg: '#e2e8f0', labelBg: '#0f172a' },
        light: { color: '0xe2e8f0', fg: '#0f172a', labelBg: '#f8fafc' },
        white: { color: '0xffffff', fg: '#0f172a', labelBg: '#f1f5f9' },
        blenderlight: { color: '0xd0d0d0', alpha: 0, fg: '#1a1a1a', labelBg: '#f5f5f5' },
        blender: { color: '0x333333', alpha: 0, fg: '#f2f2f2', labelBg: '#1d1d1d' }
    };

    // Backgrounds offered when saving the animation.  "transparent" ones are GIF only: the picture is drawn over `color`
    // (so the edges are smoothed against it) and every pixel that is exactly that colour becomes see-through.
    const CAPTURE_BACKGROUNDS = {
        black: { color: '0x000000', rgb: [0, 0, 0] },
        dark:  { color: '0x333333', rgb: [51, 51, 51] },
        white: { color: '0xffffff', rgb: [255, 255, 255] },
        light: { color: '0xd0d0d0', rgb: [208, 208, 208] },
        tlight: { color: '0xffffff', rgb: [255, 255, 255], transparent: true },
        tdark:  { color: '0x000000', rgb: [0, 0, 0], transparent: true }
    };

    // Publication-style element colours (match the reference ball-and-stick figures).
    const ELEMENT_COLORS = {
        H: '#ffffff', C: '#8f8f8f', N: '#2f54eb', O: '#e5261f', B: '#f4a3b8', Ni: '#3cb043',
        F: '#7ed957', Cl: '#2fbf2f', Br: '#a62929', I: '#7a1fa2', S: '#f2d02c', P: '#ff8c1a',
        Si: '#e0b48c', Fe: '#e06633', Co: '#f090a0', Cu: '#c88033', Zn: '#7d80b0', Pd: '#006985', Pt: '#d0d0e0', Li: '#b27cf5'
    };
    // Ball radii (Å) – small H, mid C/N/O/B, large metals.
    const BALL_RADIUS = { H: 0.22, C: 0.32, N: 0.34, O: 0.34, B: 0.34, Ni: 0.48, default: 0.4 };
    const BOND_COLOR = '#2b2b2b';
    const BOND_RADIUS = 0.13;

    const STYLE_NAMES = ['ballstick', 'stick', 'sphere', 'wire', 'pub'];

    function elementStyle(style, el) {
        const color = ELEMENT_COLORS[el];
        const col = color ? { color: color } : { colorscheme: 'Jmol' };
        const r = BALL_RADIUS[el] || BALL_RADIUS.default;
        if (style === 'stick') return { stick: Object.assign({ radius: 0.2 }, col) };
        if (style === 'sphere') return { sphere: Object.assign({ scale: 0.8 }, col) };
        if (style === 'wire') return { stick: Object.assign({ radius: 0.06 }, col) };   // thin sticks: WebGL draws lines 1 px wide whatever linewidth says, too faint to read
        // 'pub' is drawn by LogiDFT itself over the canvas (see syncPub); the canvas keeps ball & stick for picking
        return { stick: { radius: BOND_RADIUS, color: BOND_COLOR }, sphere: Object.assign({ radius: r }, col) };
    }

    const MAX_LABELS = 400;
    const VIBRATION_FRAMES = 96;   // many small steps: the loop is smooth rather than steppy
    const VIBRATION_INTERVAL = 16; // ms per frame (about 60 fps where the machine can keep up)
    const VIBRATION_MAX_SHIFT = 0.6; // Å, largest atomic displacement at the peak of the vibration

    const HIGHLIGHT = '#facc15';

    let pubSeq = 0;
    /** Rotates v by the unit quaternion q = [x, y, z, w] (as three.js applyQuaternion). */
    function rotQ(v, q) {
        const [x, y, z] = v, [qx, qy, qz, qw] = q;
        const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
        return [ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx];
    }

    function xyzFor(atoms, title, positions) {
        let s = `${atoms.length}\n${title}\n`;
        atoms.forEach((a, i) => {
            const p = positions ? positions[i] : a;
            s += `${a.symbol} ${p.x} ${p.y} ${p.z}\n`;
        });
        return s;
    }

    class MolViewer {
        /**
         * @param {object} file parsed log (needs atoms, title, imaginaryModes)
         * @param {HTMLElement} container element the canvas is created in
         * @param {object} state shared, mutable view state {style, labels, hideH, bg, spin, measure}
         * @param {{onReadout?:Function, onVibrationChange?:Function}} hooks
         */
        constructor(file, container, state, hooks) {
            this.file = file;
            this.container = container;
            this.state = state;
            this.hooks = hooks || {};
            this.picks = [];
            this.shapes = [];
            this.labelObjs = [];
            this.vibrating = false;

            this.viewer = root.$3Dmol.createViewer(container, {
                backgroundColor: BACKGROUNDS[state.bg].color,
                backgroundAlpha: BACKGROUNDS[state.bg].alpha === undefined ? 1 : BACKGROUNDS[state.bg].alpha,
                antialias: true
            });
            this.rebuild(true);
        }

        // ---- model & appearance -------------------------------------------------

        /** (Re)creates the static model and re-applies the current view state. */
        rebuild(fresh) {
            const v = this.viewer;
            this.stopAnimation();
            v.removeAllModels();
            this.clearLabels();
            this.clearMeasureShapes();
            v.addModel(xyzFor(this.file.atoms, this.file.title), 'xyz');
            this.overlayModel = this.overlay ? v.addModel(xyzFor(this.overlay, 'overlay'), 'xyz') : null;
            this.applyBackground();
            this.applyStyle();
            this.applyLabels();
            this.applyMeasureMode();
            if (fresh) v.zoomTo();
            v.spin(this.state.spin ? 'y' : false, 1);
            v.render();
        }

        applyBackground() {
            const b = BACKGROUNDS[this.state.bg];
            this.viewer.setBackgroundColor(b.color, b.alpha === undefined ? 1 : b.alpha);
        }

        applyStyle() {
            const v = this.viewer;
            const style = STYLE_NAMES.includes(this.state.style) ? this.state.style : 'ballstick';
            const elements = Array.from(new Set(this.file.atoms.map(a => a.symbol)));
            elements.forEach(el => v.setStyle({ elem: el }, elementStyle(style, el)));
            if (this.state.hideH) v.setStyle({ elem: 'H' }, {});
            // overlaid (superposed) structure: thin magenta sticks
            if (this.overlayModel) v.setStyle({ model: this.overlayModel }, { stick: { radius: 0.09, color: '#e879f9', opacity: 0.85 } });
            if (this.overlayModel && this.state.hideH) v.setStyle({ model: this.overlayModel, elem: 'H' }, {});
            // depth cue: atoms and bonds in the back fade towards the background, to roughly 70% opacity at the very back
            try { v.enableFog({ fogStart: 0.3, fogEnd: 2.5 }); } catch (e) { /* older 3Dmol builds */ }
            this.syncPub();
        }

        // ---- publication style ---------------------------------------------------
        // Flat bonds, nearly flat balls with a thin outline and a strong fade towards white at the back, as in
        // published renders. 3Dmol cannot draw flat bonds, so the picture is an SVG layer over the canvas that follows
        // its view (turning, zoom, spin) every frame. While measuring the canvas shows through; the TS mode is animated in the
        // layer itself (vibPose), with the bonds of the resting geometry so they do not flicker on and off.

        pubOn() { return this.state.style === 'pub' && !this.state.measure && !this.capturing; }

        /** Atoms of the first imaginary mode displaced by t (−1…1) times `amp` Å at the largest shift. */
        vibPose(t, amp) {
            const atoms = this.file.atoms, mode = this.file.imaginaryModes && this.file.imaginaryModes[0];
            if (!mode) return atoms;
            let maxNorm = 0;
            mode.disp.forEach(d => { maxNorm = Math.max(maxNorm, Math.hypot(d[0], d[1], d[2])); });
            const k = maxNorm > 0 ? t * (amp || VIBRATION_MAX_SHIFT) / maxNorm : 0;
            return atoms.map((a, i) => Object.assign({}, a, { x: a.x + k * mode.disp[i][0], y: a.y + k * mode.disp[i][1], z: a.z + k * mode.disp[i][2] }));
        }

        /** Phase of the live animation, matching the canvas (one cycle = VIBRATION_FRAMES x VIBRATION_INTERVAL ms). */
        vibPhase() {
            const period = VIBRATION_FRAMES * VIBRATION_INTERVAL;
            return Math.sin(2 * Math.PI * (((root.performance ? root.performance.now() : Date.now()) - (this.vibStart || 0)) % period) / period);
        }

        syncPub() {
            if (this.state.style !== 'pub') { this.stopPub(); return; }
            if (!this.pubLayer) {
                const d = root.document.createElement('div');
                d.className = 'pub-layer';
                d.style.cssText = 'position:absolute;inset:0;background:#fff;pointer-events:none;z-index:2;overflow:hidden';
                if (root.getComputedStyle(this.container).position === 'static') this.container.style.position = 'relative';
                this.container.appendChild(d);
                this.pubLayer = d;
            }
            this.pubSig = '';
            if (!this.pubRaf) {
                const tick = () => { this.pubRaf = root.requestAnimationFrame(tick); this.drawPub(); };
                this.pubRaf = root.requestAnimationFrame(tick);
            }
            this.drawPub();
        }

        stopPub() {
            if (this.pubRaf) { root.cancelAnimationFrame(this.pubRaf); this.pubRaf = 0; }
            if (this.pubLayer) { this.pubLayer.remove(); this.pubLayer = null; }
        }

        /** SVG of the current view in the publication style (W x H CSS pixels), or '' when 3Dmol cannot project. */
        pubSVG(W, H, scale, opts) {
            opts = opts || {};
            const v = this.viewer, NS2 = NS.SIDoc, q = this.getRotation();
            if (!NS2 || !NS2.pubDraw || !q || !v.modelToScreen) return '';
            const rest = this.file.atoms, atoms = opts.atoms || rest;   // opts.atoms: a displaced pose of the same atoms
            if (!this.pubBonds || this.pubBonds.atoms !== rest) {
                const list = NS.chem && NS.chem.perceiveBonds3D ? NS.chem.perceiveBonds3D(rest.map(a => ({ el: a.symbol, x: a.x, y: a.y, z: a.z }))) : [];
                this.pubBonds = { atoms: rest, list };
            }
            const keep = atoms.map(a => !(this.state.hideH && a.symbol === 'H'));
            const box = this.container.getBoundingClientRect();
            const qc = [-q[0], -q[1], -q[2], q[3]], ex = rotQ([0.5, 0, 0], qc);
            const proj = p => {
                const s = v.modelToScreen([{ x: p[0], y: p[1], z: p[2] }, { x: p[0] + ex[0], y: p[1] + ex[1], z: p[2] + ex[2] }]);
                return [s[0].x - box.left, s[0].y - box.top, rotQ(p, q)[2], Math.hypot(s[1].x - s[0].x, s[1].y - s[0].y) / 0.5];
            };
            // 3Dmol cannot project while its canvas has no size (hidden workspace): skip this frame
            const t0 = atoms.length ? proj([atoms[0].x, atoms[0].y, atoms[0].z]) : [0, 0, 0, 1];
            if (!t0.every(Number.isFinite)) return '';
            const out = NS2.pubDraw(atoms, keep, this.pubBonds.list, NS2.pubRadius, proj, 'pv' + (++pubSeq) + '_', opts.fogTo);
            let labels = '';
            const mode = this.state.labels;
            if (mode && mode !== 'none') {
                atoms.forEach((a, i) => {
                    if (!keep[i] || i >= MAX_LABELS) return;
                    let text = mode === 'symbol' ? a.symbol : mode === 'number' ? String(i + 1) : `${a.symbol}${i + 1}`;
                    if (mode === 'charge') {
                        const c = this.file.viewCharges ? this.file.viewCharges[i] : null;
                        if (c === null || c === undefined) return;
                        text = (c >= 0 ? '+' : '−') + Math.abs(c).toFixed(2);
                    }
                    const p = proj([a.x, a.y, a.z]);
                    labels += `<text x="${p[0].toFixed(1)}" y="${(p[1] + 4).toFixed(1)}" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="600" fill="#0f172a" stroke="#fff" stroke-width="3" paint-order="stroke">${NS.escapeHtml(text)}</text>`;
                });
            }
            const k = scale || 1;
            return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(W * k)}" height="${Math.round(H * k)}" viewBox="0 0 ${W} ${H}">${opts.noBg ? '' : `<rect width="${W}" height="${H}" fill="#fff"/>`}<defs>${out.defs}</defs>${out.body}${labels}</svg>`;
        }

        drawPub() {
            const d = this.pubLayer;
            if (!d) return;
            const on = this.pubOn();
            d.style.display = on ? '' : 'none';
            if (!on) { this.pubSig = ''; return; }
            let view;
            try { view = this.viewer.getView(); } catch (e) { return; }
            const W = this.container.clientWidth, H = this.container.clientHeight;
            if (!W || !H) return;   // hidden (another workspace): draw when it is shown again
            const t = this.vibrating ? Math.round(this.vibPhase() * 500) / 500 : null;
            const sig = JSON.stringify([view, W, H, this.state.hideH, this.state.labels, this.file.atoms.length, t]);
            if (sig === this.pubSig) return;
            const svg = this.pubSVG(W, H, 1, t === null ? null : { atoms: this.vibPose(t) });
            if (!svg) return;   // try again next frame
            this.pubSig = sig;
            d.innerHTML = svg;
        }

        clearLabels() {
            this.labelObjs.forEach(l => { try { this.viewer.removeLabel(l); } catch (e) { /* ignore */ } });
            this.labelObjs = [];
        }

        applyLabels() {
            this.clearLabels();
            const mode = this.state.labels;
            if (mode === 'none' || this.vibrating) return;
            const bg = BACKGROUNDS[this.state.bg];
            let count = 0;
            this.file.atoms.forEach((a, i) => {
                if (this.state.hideH && a.symbol === 'H') return;
                if (count++ >= MAX_LABELS) return;
                let text = mode === 'symbol' ? a.symbol : mode === 'number' ? String(i + 1) : `${a.symbol}${i + 1}`;
                if (mode === 'charge') {
                    const q = this.file.viewCharges ? this.file.viewCharges[i] : null;
                    if (q === null || q === undefined) return;
                    text = (q >= 0 ? '+' : '−') + Math.abs(q).toFixed(2);
                }
                this.labelObjs.push(this.viewer.addLabel(text, {
                    position: { x: a.x, y: a.y, z: a.z },
                    fontSize: 12,
                    fontColor: bg.fg,
                    backgroundColor: bg.labelBg,
                    backgroundOpacity: 0.6,
                    borderThickness: 0,
                    showBackground: true,
                    inFront: true,
                    alignment: 'center'
                }));
            });
        }

        set(prop, value) {
            this.state[prop] = value;
            switch (prop) {
                case 'style':
                case 'hideH':
                    this.applyStyle();
                    this.applyLabels();
                    break;
                case 'labels':
                    this.applyLabels();
                    this.pubSig = '';
                    break;
                case 'bg':
                    this.applyBackground();
                    this.applyLabels();
                    break;
                case 'spin':
                    this.viewer.spin(value ? 'y' : false, 1);
                    break;
                case 'measure':
                    this.picks = [];
                    this.clearMeasureShapes();
                    this.applyMeasureMode();
                    break;
                default:
                    break;
            }
            this.viewer.render();
        }

        /** Shows a second structure (already superposed onto this one) as thin sticks; null removes it. */
        setOverlay(atoms) {
            this.overlay = atoms && atoms.length ? atoms : null;
            if (!this.vibrating) this.rebuild(false);
        }

        /** Rotation of the current view as a quaternion [x, y, z, w] (null if unavailable). */
        getRotation() {
            try { const v = this.viewer.getView(); return v && v.length >= 8 ? [v[4], v[5], v[6], v[7]].map(Number) : null; } catch (e) { return null; }
        }

        /** Turns the view to the rotation q = [x, y, z, w], keeping position and zoom. */
        setRotation(q) {
            try { const v = this.viewer.getView(); if (!v || !q) return; this.viewer.setView(v.slice(0, 4).concat(q)); this.viewer.render(); } catch (e) { /* ignore */ }
        }

        resetView() {
            this.viewer.zoomTo();
            this.viewer.render();
        }

        /** Fits the canvas to its box; several calls in one frame (window, panel and tab changes) draw once. */
        resize() {
            if (this._resizeFrame) return;
            this._resizeFrame = root.requestAnimationFrame(() => {
                this._resizeFrame = 0;
                try { this.viewer.resize(); this.viewer.render(); } catch (e) { /* ignore */ }
            });
        }

        /** PNG (or, in the publication style, an SVG at 3x) of the current view as a data URL. */
        pngDataURL() {
            if (this.pubOn()) {
                const svg = this.pubSVG(this.container.clientWidth, this.container.clientHeight, 3);
                if (svg) return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
            }
            this.viewer.render();
            return this.viewer.pngURI();
        }

        // ---- measuring ---------------------------------------------------------

        applyMeasureMode() {
            const v = this.viewer;
            if (this.state.measure && !this.vibrating) {
                v.setClickable({}, true, atom => this.onPick(atom));
                this.report('Click atoms to measure: 2 → distance, 3 → angle, 4 → dihedral');
            } else {
                v.setClickable({}, false, () => {});
                this.report('');
            }
        }

        report(text) {
            if (this.hooks.onReadout) this.hooks.onReadout(text);
        }

        /** Maps a 3Dmol atom back to an index in file.atoms (matching on coordinates). */
        matchAtom(atom) {
            const atoms = this.file.atoms;
            const close = (a, b) => Math.abs(a - b) < 1e-3;
            const idx = atom.index;
            if (Number.isInteger(idx) && atoms[idx] && close(atoms[idx].x, atom.x) && close(atoms[idx].y, atom.y) && close(atoms[idx].z, atom.z)) {
                return idx;
            }
            return atoms.findIndex(a => close(a.x, atom.x) && close(a.y, atom.y) && close(a.z, atom.z));
        }

        onPick(atom) {
            const idx = this.matchAtom(atom);
            if (idx < 0) return;
            if (this.picks.length >= 4) this.picks = [];
            const existing = this.picks.indexOf(idx);
            if (existing >= 0) this.picks.splice(existing, 1);
            else this.picks.push(idx);
            this.drawMeasurement();
        }

        clearMeasureShapes() {
            this.shapes.forEach(s => { try { this.viewer.removeShape(s); } catch (e) { /* ignore */ } });
            this.shapes = [];
            if (this.measureLabel) {
                try { this.viewer.removeLabel(this.measureLabel); } catch (e) { /* ignore */ }
                this.measureLabel = null;
            }
        }

        drawMeasurement() {
            const v = this.viewer;
            const atoms = this.file.atoms;
            const pts = this.picks.map(i => atoms[i]);
            const names = this.picks.map(i => `${atoms[i].symbol}${i + 1}`);
            this.clearMeasureShapes();

            pts.forEach(p => {
                this.shapes.push(v.addSphere({ center: { x: p.x, y: p.y, z: p.z }, radius: 0.42, color: HIGHLIGHT, alpha: 0.5 }));
            });
            for (let i = 0; i < pts.length - 1; i++) {
                this.shapes.push(v.addCylinder({
                    start: { x: pts[i].x, y: pts[i].y, z: pts[i].z },
                    end: { x: pts[i + 1].x, y: pts[i + 1].y, z: pts[i + 1].z },
                    radius: 0.04, color: HIGHLIGHT, fromCap: 1, toCap: 1
                }));
            }

            let text = '';
            const G = NS.geom;
            if (pts.length === 2) text = `d(${names[0]}–${names[1]}) = ${G.distance(pts[0], pts[1]).toFixed(3)} Å`;
            else if (pts.length === 3) text = `∠(${names.join('–')}) = ${G.angle(pts[0], pts[1], pts[2]).toFixed(1)}°`;
            else if (pts.length === 4) text = `τ(${names.join('–')}) = ${G.dihedral(pts[0], pts[1], pts[2], pts[3]).toFixed(1)}°`;
            else if (pts.length === 1) text = `Selected ${names[0]} — pick more atoms`;

            if (pts.length >= 2) {
                const mid = pts.length === 2
                    ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2, z: (pts[0].z + pts[1].z) / 2 }
                    : { x: pts[1].x, y: pts[1].y, z: pts[1].z };
                this.measureLabel = v.addLabel(text.split(' = ')[1], {
                    position: mid, fontSize: 13, fontColor: '#111827', backgroundColor: HIGHLIGHT,
                    backgroundOpacity: 0.95, borderThickness: 0, showBackground: true, inFront: true, alignment: 'center'
                });
            }
            this.report(text);
            v.render();
        }

        // ---- vibration animation ------------------------------------------------

        hasVibration() {
            return !!(this.file.imaginaryModes && this.file.imaginaryModes.length);
        }

        stopAnimation() {
            if (!this.vibrating) return;
            try { this.viewer.stopAnimate(); } catch (e) { /* ignore */ }
            this.vibrating = false;
        }

        /** Starts/stops animating the first imaginary mode. Returns true while animating. */
        toggleVibration() {
            if (this.vibrating) {
                this.vibrating = false;
                try { this.viewer.stopAnimate(); } catch (e) { /* ignore */ }
                this.rebuild(false);
                if (this.hooks.onVibrationChange) this.hooks.onVibrationChange(false);
                return false;
            }
            if (!this.hasVibration()) return false;

            const mode = this.file.imaginaryModes[0];
            const atoms = this.file.atoms;
            let maxNorm = 0;
            mode.disp.forEach(d => { maxNorm = Math.max(maxNorm, Math.hypot(d[0], d[1], d[2])); });
            const scale = maxNorm > 0 ? VIBRATION_MAX_SHIFT / maxNorm : 0;

            const frames = [];
            for (let f = 0; f < VIBRATION_FRAMES; f++) {
                const t = Math.sin(2 * Math.PI * f / VIBRATION_FRAMES);
                const pos = atoms.map((a, i) => ({
                    x: a.x + t * scale * mode.disp[i][0],
                    y: a.y + t * scale * mode.disp[i][1],
                    z: a.z + t * scale * mode.disp[i][2]
                }));
                frames.push(xyzFor(atoms, `${this.file.title} frame ${f + 1}`, pos));
            }

            const v = this.viewer;
            this.clearLabels();
            this.clearMeasureShapes();
            this.picks = [];
            v.setClickable({}, false, () => {});
            v.removeAllModels();
            this.vibrating = true;
            this.vibStart = root.performance ? root.performance.now() : Date.now();
            v.addModelsAsFrames(frames.join(''), 'xyz');
            this.applyStyle();
            v.animate({ loop: 'forward', reps: 0, interval: VIBRATION_INTERVAL });
            v.render();
            this.report(`Imaginary mode ${mode.freq.toFixed(1)} cm⁻¹ (animation)`);
            if (this.hooks.onVibrationChange) this.hooks.onVibrationChange(true);
            return true;
        }

        /**
         * Renders one cycle of the imaginary mode and returns it as frames [{width, height, data}] for the GIF / video
         * savers.  The live animation and camera are restored afterwards.
         * opts: { frames, amp (Å), width (px of the saved image), bg (key of CAPTURE_BACKGROUNDS), fit (zoom to the molecule),
         *         onProgress }
         * Quality: frames are drawn at twice the saved size and scaled down (smooth edges), over a solid background colour,
         * then cropped to the molecule so it fills the picture instead of sitting small in the middle of the viewport.
         */
        async captureVibration(opts) {
            opts = opts || {};
            if (!this.hasVibration()) throw new Error('This structure has no imaginary mode.');
            const wasOn = this.vibrating;
            if (wasOn) { try { this.viewer.stopAnimate(); } catch (e) { /* ignore */ } this.vibrating = false; }
            const n = opts.frames || 60, amp = opts.amp || VIBRATION_MAX_SHIFT;
            const bg = CAPTURE_BACKGROUNDS[opts.bg] || CAPTURE_BACKGROUNDS.black;
            const mode = this.file.imaginaryModes[0], atoms = this.file.atoms;
            let maxNorm = 0;
            mode.disp.forEach(d => { maxNorm = Math.max(maxNorm, Math.hypot(d[0], d[1], d[2])); });
            const scale = maxNorm > 0 ? amp / maxNorm : 0;
            const xyz = [];
            for (let f = 0; f < n; f++) {
                const t = Math.sin(2 * Math.PI * f / n);
                xyz.push(xyzFor(atoms, `${this.file.title} ${f + 1}`, atoms.map((a, i) => ({ x: a.x + t * scale * mode.disp[i][0], y: a.y + t * scale * mode.disp[i][1], z: a.z + t * scale * mode.disp[i][2] }))));
            }
            const v = this.viewer, c = this.container, out = [];
            const pub = this.state.style === 'pub' && !this.state.measure;   // save the frames in the publication look
            const prevStyle = c.getAttribute('style');
            this.capturing = true;
            let view = null; try { view = v.getView(); } catch (e) { view = null; }
            try {
                this.clearLabels(); this.clearMeasureShapes(); this.picks = [];
                // work on a large off-screen canvas with the chosen background
                const rect = c.getBoundingClientRect(), aspect = Math.min(2, Math.max(0.5, (rect.height || 3) / (rect.width || 4)));
                const W = Math.max(64, Math.round((opts.width || 720) / 2) * 2);
                const ss = W * 2 <= 2600 ? 2 : 1;
                const RW = W * ss, RH = Math.round(W * aspect) * ss, dpr = root.devicePixelRatio || 1;
                c.style.cssText = (prevStyle ? prevStyle + ';' : '') + `position:fixed;left:-30000px;top:0;width:${RW / dpr}px;height:${RH / dpr}px;`;
                v.resize();
                v.setBackgroundColor(bg.color, 1);
                v.removeAllModels();
                v.addModelsAsFrames(xyz.join(''), 'xyz');
                this.applyStyle();
                if (opts.fit !== false || !view) v.zoomTo(); else { try { v.setView(view); } catch (e) { v.zoomTo(); } }
                const src = v.getCanvas ? v.getCanvas() : null;
                if (!src) throw new Error('The 3D canvas is not available.');
                const big = document.createElement('canvas'); big.width = src.width; big.height = src.height;
                const bctx = big.getContext('2d', { willReadFrequently: true });
                const draw = pub ? async f => {
                    // the same SVG drawing as the live publication layer, over the chosen background colour
                    const pose = this.vibPose(Math.sin(2 * Math.PI * f / n), amp);
                    const svg = this.pubSVG(RW / dpr, RH / dpr, dpr, { atoms: pose, noBg: true, fogTo: bg.rgb });
                    bctx.fillStyle = `rgb(${bg.rgb.join(',')})`; bctx.fillRect(0, 0, big.width, big.height);
                    if (!svg) return;
                    const img = new Image();
                    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('Could not draw the publication frame.')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
                    bctx.drawImage(img, 0, 0, big.width, big.height);
                } : async f => { await v.setFrame(f); v.render(); bctx.drawImage(src, 0, 0); };
                // 1) where is the molecule?  The motion is linear in sin(t), so the two extremes and the rest position bound every frame
                let x0 = big.width, y0 = big.height, x1 = 0, y1 = 0;
                const tol = 14, [br, bgc, bb] = bg.rgb;
                for (const f of [0, Math.round(n / 4), Math.round(3 * n / 4)]) {
                    await draw(f);
                    const d = bctx.getImageData(0, 0, big.width, big.height).data, w = big.width;
                    for (let y = 0; y < big.height; y++) for (let x = 0, p = y * w * 4; x < w; x++, p += 4) {
                        if (Math.abs(d[p] - br) > tol || Math.abs(d[p + 1] - bgc) > tol || Math.abs(d[p + 2] - bb) > tol) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
                    }
                }
                let sx = 0, sy = 0, sw = big.width, sh = big.height;
                if (x1 > x0 && y1 > y0) {
                    const m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.06) + 4;
                    sx = Math.max(0, x0 - m); sy = Math.max(0, y0 - m); sw = Math.min(big.width, x1 + m) - sx; sh = Math.min(big.height, y1 + m) - sy;
                }
                // 2) the real frames, scaled down from the large render with smoothing
                const OW = W, OH = Math.max(2, Math.round(W * sh / sw / 2) * 2);
                const off = document.createElement('canvas'); off.width = OW; off.height = OH;
                const ctx = off.getContext('2d', { willReadFrequently: true });
                ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
                for (let f = 0; f < n; f++) {
                    await draw(f);
                    ctx.drawImage(big, sx, sy, sw, sh, 0, 0, OW, OH);
                    const im = ctx.getImageData(0, 0, OW, OH), d = im.data;
                    if (bg.transparent) for (let p = 0; p < d.length; p += 4) if (d[p] === br && d[p + 1] === bgc && d[p + 2] === bb) d[p + 3] = 0;
                    out.push({ width: OW, height: OH, data: d });
                    if (opts.onProgress) opts.onProgress((f + 1) / n);
                    if (f % 4 === 3) await new Promise(r => setTimeout(r, 0));   // keep the page responsive
                }
            } finally {
                this.capturing = false;
                if (prevStyle === null) c.removeAttribute('style'); else c.setAttribute('style', prevStyle);
                try { v.resize(); } catch (e) { /* ignore */ }
                this.rebuild(false);
                if (view) { try { v.setView(view); v.render(); } catch (e) { /* ignore */ } }
                if (wasOn) this.toggleVibration();
            }
            return out;
        }

        // ---- lifecycle ---------------------------------------------------------

        destroy() {
            if (this._resizeFrame) { root.cancelAnimationFrame(this._resizeFrame); this._resizeFrame = 0; }
            this.stopPub();
            try { this.viewer.spin(false); } catch (e) { /* ignore */ }
            this.stopAnimation();
            try { this.viewer.clear(); } catch (e) { /* ignore */ }
            // Release the WebGL context promptly (browsers allow only ~16 live contexts)
            try {
                const canvas = this.container.querySelector('canvas');
                const gl = canvas && (canvas.getContext('webgl2') || canvas.getContext('webgl'));
                const ext = gl && gl.getExtension('WEBGL_lose_context');
                if (ext) ext.loseContext();
            } catch (e) { /* ignore */ }
            this.container.innerHTML = '';
        }
    }

    NS.MolViewer = MolViewer;
    // shared with the SI structure pictures, so they look like this viewer
    NS.VIEW_STYLE = { ELEMENT_COLORS, BALL_RADIUS, BOND_COLOR, BOND_RADIUS };
    NS.VIEWER_BACKGROUNDS = BACKGROUNDS;
})(typeof window !== 'undefined' ? window : globalThis);
