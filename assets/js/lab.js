/* Lab demos: wind tunnel, lidar scan, surround-view boot, SLAM-built page.
   Plain canvas code. Each demo runs only while on screen; with reduced motion each shows its final frame. */
(function () {
    'use strict';
    var root = document.documentElement;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var SANS = 'Inter, system-ui, sans-serif', MONO = '"JetBrains Mono", ui-monospace, monospace';
    var C = {};
    function v(n) { return getComputedStyle(root).getPropertyValue(n).trim(); }
    function readColors() {
        C = { bg: v('--sim-bg'), grid: v('--sim-grid'), grid5: v('--sim-grid5'), lines: v('--sim-lines'), car: v('--sim-car'),
              carEdge: v('--sim-car-edge'), text: v('--text'), muted: v('--muted'), faint: v('--faint'), accent: v('--accent'),
              fill: v('--accent-fill'), ink: v('--accent-ink'), cyan: v('--cyan'), line: v('--line'), panel: v('--panel'), panel2: v('--panel-2') };
    }
    readColors();
    var mounted = [];
    document.addEventListener('themechange', function () { readColors(); mounted.forEach(function (m) { if (m.d.theme) m.d.theme(); m.d.draw(); }); });

    /* Shared driver: sizing, visibility, loop, replay */
    function mount(id, make) {
        var wrap = document.getElementById(id);
        if (!wrap) return;
        var cv = wrap.querySelector('canvas'), ctx = cv.getContext('2d');
        var st = { cv: cv, ctx: ctx, w: 0, h: 0, dpr: 1 };
        var d = make(st), raf = 0, last = 0, vis = false, started = false;
        st.go = go;
        function size() {
            var r = cv.getBoundingClientRect();
            if (!r.width || !r.height) return;
            st.dpr = Math.min(2, window.devicePixelRatio || 1); st.w = r.width; st.h = r.height;
            cv.width = Math.round(r.width * st.dpr); cv.height = Math.round(r.height * st.dpr);
            ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
            if (d.resize) d.resize();
            if (reduce && d.final) d.final();
            d.draw();
        }
        function loop(t) {
            raf = 0;
            var dt = Math.min(0.05, last ? (t - last) / 1000 : 1 / 60); last = t;
            var more = d.tick(dt);
            d.draw();
            if (vis && !document.hidden && more !== false) raf = requestAnimationFrame(loop);
        }
        function go() { if (reduce || raf || !vis || document.hidden || !st.w) return; last = 0; raf = requestAnimationFrame(loop); }
        new ResizeObserver(size).observe(cv);
        new IntersectionObserver(function (en) {
            vis = en[0].isIntersecting;
            if (vis && !started) { started = true; if (d.start) d.start(); }
            go();
        }, { threshold: 0.2 }).observe(cv);
        document.addEventListener('visibilitychange', go);
        var rb = document.querySelector('[data-replay="' + id + '"]');
        if (rb) rb.addEventListener('click', function () { d.reset(); if (reduce && d.final) d.final(); d.draw(); go(); });
        mounted.push({ st: st, d: d });
    }

    function ease(p) { p = Math.max(0, Math.min(1, p)); return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
    function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
    function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }

    /* ======================================================= 1. wind tunnel */
    mount('lab-wind', function (st) {
        var S = 4, gw = 0, gh = 0, B = null, fontPx = 80, seeds = [], emit = 0, mx = -1e4, my = -1e4, U = 170, GAP = 9, EMIT = 0.045;
        var NAME = 'Aravind Sairam';

        function blur(f, w, h, r) {
            var o = new Float32Array(f.length), x, y, k, s;
            for (y = 0; y < h; y++) for (x = 0; x < w; x++) { s = 0; for (k = -r; k <= r; k++) s += f[y * w + Math.min(w - 1, Math.max(0, x + k))]; o[y * w + x] = s / (2 * r + 1); }
            var o2 = new Float32Array(f.length);
            for (y = 0; y < h; y++) for (x = 0; x < w; x++) { s = 0; for (k = -r; k <= r; k++) s += o[Math.min(h - 1, Math.max(0, y + k)) * w + x]; o2[y * w + x] = s / (2 * r + 1); }
            return o2;
        }
        function field() {
            gw = Math.ceil(st.w / S) + 2; gh = Math.ceil(st.h / S) + 2;
            var oc = document.createElement('canvas'); oc.width = gw; oc.height = gh;
            var o = oc.getContext('2d');
            fontPx = Math.min(st.w * 0.115, st.h * 0.3, 128);
            o.font = '700 ' + (fontPx / S) + 'px ' + SANS; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillStyle = '#fff';
            o.fillText(NAME, st.w / 2 / S, st.h / 2 / S);
            var a = o.getImageData(0, 0, gw, gh).data, f = new Float32Array(gw * gh), i, m = 0;
            for (i = 0; i < f.length; i++) f[i] = a[i * 4 + 3] / 255;
            f = blur(blur(f, gw, gh, 3), gw, gh, 3);
            for (i = 0; i < f.length; i++) m = Math.max(m, f[i]);
            for (i = 0; i < f.length; i++) f[i] = Math.min(1, f[i] / (m || 1) * 1.5);
            B = f;
        }
        function b(x, y) { var i = Math.round(x / S), j = Math.round(y / S); if (i < 1 || j < 1 || i >= gw - 1 || j >= gh - 1) return 0; return B[j * gw + i]; }
        var vx, vy;
        function vel(x, y, y0) {
            var tx = 1, ty = 0, bb = b(x, y);
            if (bb > 0.01) {
                var gx = b(x + S, y) - b(x - S, y), gy = b(x, y + S) - b(x, y - S), gl = Math.sqrt(gx * gx + gy * gy);
                if (gl > 1e-4) {
                    gx /= gl; gy /= gl;
                    // follow the letter's outline: tangent to the field's contours, heading downstream,
                    // splitting up above the word's centre line and down below it
                    var px = -gy, py = gx, side = y < st.h / 2 ? -1 : 1;
                    if (px < -0.15 || (px < 0.15 && py * side < 0)) { px = -px; py = -py; }
                    var w = Math.min(1, bb * 2.5);
                    tx = (1 - w) + w * px; ty = w * py;
                    var push = Math.max(0, bb - 0.45) * 2.2;
                    tx -= gx * push; ty -= gy * push;
                }
            }
            // downstream of the word the flow relaxes back to its original height
            if (bb < 0.08) ty += Math.max(-0.3, Math.min(0.3, (y0 - y) / 160)) * (1 - bb / 0.08);
            var dx = x - mx, dy = y - my, d = Math.sqrt(dx * dx + dy * dy), R = st.w < 600 ? 46 : 74;
            if (d < R * 1.8 && d > 0.5) {
                var nx = dx / d, ny = dy / d, ww = 1 - d / (R * 1.8), vn2 = tx * nx + ty * ny;
                if (vn2 < 0) { var k = Math.min(1, ww * 2.2); tx -= nx * vn2 * k; ty -= ny * vn2 * k; }
                tx += nx * ww * 1.1; ty += ny * ww * 1.1;
            }
            var l = Math.sqrt(tx * tx + ty * ty) || 1;
            vx = U * tx / l; vy = U * ty / l;
            if (vx < U * 0.2) vx = U * 0.2;
        }
        function advance(dt) {
            emit += dt;
            var spawn = emit >= EMIT; if (spawn) emit -= EMIT;
            for (var s = 0; s < seeds.length; s++) {
                var L = seeds[s];
                for (var i = 0; i < L.length; i++) { var p = L[i]; vel(p.x, p.y, L.y0); p.x += vx * dt; p.y += vy * dt; }
                while (L.length && L[0].x > st.w + 10) L.shift();
                if (spawn) L.push({ x: -4, y: L.y0 });
            }
        }
        function seed() {
            seeds = [];
            for (var y = GAP / 2; y < st.h; y += GAP) { var L = []; L.y0 = y; seeds.push(L); }
            emit = 0;
            for (var t = 0; t < (st.w + 40) / U; t += 1 / 30) advance(1 / 30);
        }
        function setMouse(e) { var r = st.cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; }
        st.cv.addEventListener('pointermove', setMouse);
        st.cv.addEventListener('pointerdown', setMouse);
        st.cv.addEventListener('pointerleave', function () { mx = my = -1e4; });
        return {
            resize: function () { U = Math.max(170, st.w / 4.5); field(); seed(); },
            reset: function () { seed(); },
            final: function () { mx = my = -1e4; seed(); },
            tick: function (dt) { advance(Math.min(dt, 1 / 30)); },
            draw: function () {
                var ctx = st.ctx;
                ctx.fillStyle = C.bg; ctx.fillRect(0, 0, st.w, st.h);
                ctx.strokeStyle = C.cyan; ctx.lineWidth = 1; ctx.globalAlpha = 0.42;
                ctx.beginPath();
                for (var s = 0; s < seeds.length; s++) {
                    var L = seeds[s];
                    for (var i = 0; i < L.length; i++) {
                        var p = L[i];
                        if (i === 0 || Math.abs(p.x - L[i - 1].x) > 40 || Math.abs(p.y - L[i - 1].y) > 40) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
                    }
                }
                ctx.stroke(); ctx.globalAlpha = 1;
                ctx.fillStyle = C.text; ctx.font = '700 ' + fontPx + 'px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.fillText(NAME, st.w / 2, st.h / 2);
                ctx.font = '400 12px ' + MONO; ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
                ctx.fillText('U∞ → ' + (reduce ? 'steady' : 'live') + ' · ' + seeds.length + ' streaklines', 14, st.h - 14);
            }
        };
    });

    /* ======================================================= 2. lidar scan */
    mount('lab-lidar', function (st) {
        var pts = [], ang = 0, cx = 0, cy = 0, maxR = 1, nHit = 0;
        var ITEMS = ['Automated parking', 'Ingredient recognition', 'Multi-robot SLAM', 'Bridge inspection'];
        function build() {
            var w = st.w, h = st.h, oc = document.createElement('canvas'); oc.width = Math.ceil(w); oc.height = Math.ceil(h);
            var o = oc.getContext('2d');
            cx = w / 2; cy = h * 0.52; maxR = Math.hypot(w / 2, h / 2);
            o.fillStyle = '#f00'; o.textAlign = 'center'; o.textBaseline = 'middle';
            o.font = '800 ' + Math.min(w * 0.11, h * 0.24, 110) + 'px ' + SANS; o.fillText('Aravind Sairam', w / 2, h * 0.27);
            o.fillStyle = '#0f0';
            var f2 = Math.max(13, Math.min(w * 0.032, 24)); o.font = '700 ' + f2 + 'px ' + SANS;
            if (w > 820) o.fillText(ITEMS.join('   ·   '), w / 2, h * 0.78);
            else { o.fillText(ITEMS[0] + '  ·  ' + ITEMS[1], w / 2, h * 0.74); o.fillText(ITEMS[2] + '  ·  ' + ITEMS[3], w / 2, h * 0.74 + f2 * 1.6); }
            var data = o.getImageData(0, 0, oc.width, oc.height).data, step = w > 900 ? 3 : 2;
            pts = [];
            for (var y = 0; y < oc.height; y += step) for (var x = 0; x < oc.width; x += step) {
                var i = (y * oc.width + x) * 4;
                if (data[i + 3] > 120) pts.push(point(x + (Math.random() - 0.5), y + (Math.random() - 0.5), data[i] > 128 ? 0 : 1));
            }
            // a few walls around the scene, so it reads as a room being scanned
            for (var k = 0; k < 700; k++) {
                var side = k % 4, t = Math.random(), j = (Math.random() - 0.5) * 3;
                var px = side < 2 ? t * w : (side === 2 ? 10 + j : w - 10 + j), py = side < 2 ? (side === 0 ? 10 + j : h - 10 + j) : t * h;
                pts.push(point(px, py, 2));
            }
        }
        function point(x, y, kind) {
            var a = Math.atan2(y - cy, x - cx); if (a < 0) a += Math.PI * 2;
            return { x: x, y: y, a: a, k: kind, e: 0, seen: false };
        }
        function sweep(a0, a1) {
            for (var i = 0; i < pts.length; i++) {
                var p = pts[i], inside = a1 - a0 >= Math.PI * 2 || (a0 <= a1 ? p.a > a0 && p.a <= a1 : p.a > a0 || p.a <= a1);
                if (inside) { if (!p.seen) nHit++; p.e = 1; p.seen = true; }
            }
        }
        return {
            resize: function () { build(); ang = 0; nHit = 0; },
            reset: function () { pts.forEach(function (p) { p.e = 0; p.seen = false; }); ang = 0; nHit = 0; },
            final: function () { pts.forEach(function (p) { p.e = 0.7; p.seen = true; }); nHit = pts.length; ang = 5.2; },
            tick: function (dt) {
                var a0 = ang; ang = (ang + dt * Math.PI * 2 / 2.4) % (Math.PI * 2);
                sweep(a0, ang);
                for (var i = 0; i < pts.length; i++) { var p = pts[i]; if (p.e > 0.3) p.e = Math.max(0.3, p.e - dt * 0.45); }
            },
            draw: function () {
                var ctx = st.ctx, w = st.w, h = st.h;
                ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
                ctx.strokeStyle = C.grid5; ctx.lineWidth = 1;
                for (var r = 80; r < maxR; r += 80) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); }
                ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();
                if (!reduce) {
                    ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = C.cyan;
                    for (var s = 0; s < 6; s++) { ctx.globalAlpha = 0.03 * (6 - s); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, maxR, ang - 0.09 * (s + 1), ang); ctx.closePath(); ctx.fill(); }
                    ctx.globalAlpha = 0.8; ctx.strokeStyle = C.cyan; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR); ctx.stroke();
                    ctx.restore();
                }
                var cols = [C.accent, C.cyan, C.faint];
                for (var i = 0; i < pts.length; i++) {
                    var p = pts[i]; if (!p.e) continue;
                    ctx.globalAlpha = p.k === 2 ? p.e * 0.6 : p.e; ctx.fillStyle = cols[p.k];
                    ctx.fillRect(p.x - 0.9, p.y - 0.9, 1.8, 1.8);
                }
                ctx.globalAlpha = 1;
                ctx.fillStyle = C.cyan; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = C.cyan; ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.stroke();
                ctx.font = '400 12px ' + MONO; ctx.fillStyle = C.faint; ctx.textAlign = 'left';
                ctx.fillText('scan 0.4 Hz · ' + nHit.toLocaleString('en') + ' / ' + pts.length.toLocaleString('en') + ' pts', 14, h - 14);
            }
        };
    });

    /* ======================================================= 3. surround-view boot */
    mount('lab-svm', function (st) {
        var SW = 640, SH = 400, T = 0, hover = -1, fit = { x: 0, y: 0, s: 1 };
        var CAR = { x: 250, y: 158, w: 140, h: 84 };
        var BAYS = [
            { l: 'Work', h: '../#work', x: 40, y: 22 }, { l: 'Experience', h: '../#experience', x: 250, y: 22 }, { l: 'Skills', h: '../#skills', x: 460, y: 22 },
            { l: 'About', h: '../#about', x: 40, y: 278 }, { l: 'Contact', h: '../#contact', x: 250, y: 278 }, { l: 'CV', h: '../resume/Aravind_Sairam_Resume.pdf', x: 460, y: 278 }
        ];
        BAYS.forEach(function (b) { b.w = 140; b.h = 100; });
        // camera regions in the top-down image (the car faces right)
        var CAMS = [
            { n: 'front', r: [400, 0, 240, 400], rot: -Math.PI / 2, cell: 0 },
            { n: 'rear', r: [0, 0, 240, 400], rot: Math.PI / 2, cell: 1 },
            { n: 'left', r: [240, 0, 160, 158], rot: 0, cell: 2 },
            { n: 'right', r: [240, 242, 160, 158], rot: Math.PI, cell: 3 }
        ];
        var hi = document.createElement('canvas'), lo = null, loData = null;
        CAMS.forEach(function (c) {
            c.bw = c.r[2]; c.bh = c.r[3];
            c.buf = document.createElement('canvas'); c.buf.width = c.bw; c.buf.height = c.bh;
            c.img = c.buf.getContext('2d').createImageData(c.bw, c.bh);
        });
        var LOG = ['[svm] boot 2.4.1', '[cam] front  ok  1280×800 @30', '[cam] rear   ok  1280×800 @30', '[cam] left   ok  1280×800 @30', '[cam] right  ok  1280×800 @30', '[calib] undistort · homography', '[stitch] bird’s-eye ready'];

        function paintScene(g, k) {
            g.setTransform(k, 0, 0, k, 0, 0);
            g.fillStyle = C.bg; g.fillRect(0, 0, SW, SH);
            g.strokeStyle = C.grid; g.lineWidth = 1; g.beginPath();
            for (var x = 0; x <= SW; x += 20) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, SH); }
            for (var y = 0; y <= SH; y += 20) { g.moveTo(0, y + 0.5); g.lineTo(SW, y + 0.5); }
            g.stroke();
            g.strokeStyle = C.lines; g.lineWidth = 3; g.setLineDash([22, 18]);
            g.beginPath(); g.moveTo(0, 200); g.lineTo(SW, 200); g.stroke(); g.setLineDash([]);
            BAYS.forEach(function (b, i) {
                var top = b.y < 200;
                g.strokeStyle = C.lines; g.lineWidth = 4; g.beginPath();
                if (top) { g.moveTo(b.x, b.y + b.h); g.lineTo(b.x, b.y); g.lineTo(b.x + b.w, b.y); g.lineTo(b.x + b.w, b.y + b.h); }
                else { g.moveTo(b.x, b.y); g.lineTo(b.x, b.y + b.h); g.lineTo(b.x + b.w, b.y + b.h); g.lineTo(b.x + b.w, b.y); }
                g.stroke();
                g.fillStyle = C.text; g.font = '600 19px ' + SANS; g.textAlign = 'center'; g.textBaseline = 'middle';
                g.fillText(b.l, b.x + b.w / 2, b.y + b.h / 2 + 2);
                g.fillStyle = C.faint; g.font = '400 11px ' + MONO; g.fillText('P' + (i + 1), b.x + b.w / 2, b.y + (top ? 16 : b.h - 14));
            });
            // lane arrows
            g.fillStyle = C.lines;
            [110, 530].forEach(function (ax) { g.beginPath(); g.moveTo(ax + 18, 226); g.lineTo(ax - 6, 216); g.lineTo(ax - 6, 236); g.closePath(); g.fill(); g.fillRect(ax - 26, 223, 22, 6); });
        }
        function theme() {
            hi.width = SW * 2; hi.height = SH * 2; paintScene(hi.getContext('2d'), 2);
            lo = document.createElement('canvas'); lo.width = SW; lo.height = SH;
            var g = lo.getContext('2d'); paintScene(g, 1);
            loData = g.getImageData(0, 0, SW, SH).data;
        }
        theme();

        // render one camera feed with barrel (fisheye) distortion strength k
        function feed(c, k, noise) {
            var d = c.img.data, bw = c.bw, bh = c.bh, cxr = c.r[0] + c.r[2] / 2, cyr = c.r[1] + c.r[3] / 2, hw = c.r[2] / 2, hh = c.r[3] / 2;
            var widen = 1 + k * 0.7, aspect = c.r[2] / c.r[3];
            for (var j = 0; j < bh; j++) for (var i = 0; i < bw; i++) {
                var u = (i + 0.5) / bw * 2 - 1, w = (j + 0.5) / bh * 2 - 1;
                var ua = u * Math.min(1, aspect), wa = w * Math.min(1, 1 / aspect), r2 = ua * ua + wa * wa;
                var m = (1 + k * r2 * 1.1) * widen / (1 + k * 0.4);
                var sx = Math.round(cxr + u * hw * m), sy = Math.round(cyr + w * hh * m), o = (j * bw + i) * 4;
                var vig = k > 0 ? 1 - clamp01((Math.sqrt(r2) - 0.92) / 0.18) * Math.min(1, k * 1.6) : 1;
                if (sx < 0 || sy < 0 || sx >= SW || sy >= SH) { var q0 = (10 * SW + 10) * 4; d[o] = loData[q0]; d[o + 1] = loData[q0 + 1]; d[o + 2] = loData[q0 + 2]; d[o + 3] = 255 * vig; continue; }
                var q = (sy * SW + sx) * 4, n = noise ? (Math.random() - 0.5) * noise : 0;
                d[o] = loData[q] + n; d[o + 1] = loData[q + 1] + n; d[o + 2] = loData[q + 2] + n; d[o + 3] = 255 * vig;
            }
            c.buf.getContext('2d').putImageData(c.img, 0, 0);
        }
        function layoutFit() {
            var pad = 16, top = 30, availW = st.w - pad * 2, availH = st.h - top - 34;
            var s = Math.min(availW / SW, availH / SH);
            fit = { s: s, x: (st.w - SW * s) / 2, y: top + (availH - SH * s) / 2 };
        }
        function cellRect(i) { var g = 10, cw = (SW - g * 3) / 2, ch = (SH - g * 3) / 2; return { x: g + (i % 2) * (cw + g), y: g + Math.floor(i / 2) * (ch + g), w: cw, h: ch }; }
        function drawCar(ctx) {
            ctx.fillStyle = 'rgba(0,0,0,.35)'; rrect(ctx, CAR.x + 4, CAR.y + 6, CAR.w, CAR.h, 18); ctx.fill();
            ctx.fillStyle = C.fill; rrect(ctx, CAR.x, CAR.y, CAR.w, CAR.h, 18); ctx.fill();
            ctx.fillStyle = C.ink; ctx.globalAlpha = 0.55;
            rrect(ctx, CAR.x + CAR.w - 50, CAR.y + 12, 22, CAR.h - 24, 6); ctx.fill();
            rrect(ctx, CAR.x + 16, CAR.y + 14, 16, CAR.h - 28, 5); ctx.fill();
            ctx.globalAlpha = 1;
        }
        var READY = 3.6;
        st.cv.addEventListener('pointermove', function (e) {
            if (T < READY) return;
            var r = st.cv.getBoundingClientRect(), x = (e.clientX - r.left - fit.x) / fit.s, y = (e.clientY - r.top - fit.y) / fit.s, hv = -1;
            BAYS.forEach(function (b, i) { if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) hv = i; });
            if (hv !== hover) { hover = hv; st.cv.style.cursor = hv >= 0 ? 'pointer' : ''; api.draw(); }
        });
        st.cv.addEventListener('pointerleave', function () { if (hover >= 0) { hover = -1; api.draw(); } });
        st.cv.addEventListener('click', function () { if (hover >= 0) window.location.href = BAYS[hover].h; });

        var api = {
            resize: layoutFit,
            theme: theme,
            start: function () { T = 0; },
            reset: function () { T = 0; hover = -1; },
            final: function () { T = READY + 1; },
            tick: function (dt) { T += dt; return T < READY + 0.2; },
            draw: function () {
                var ctx = st.ctx, s = fit.s;
                ctx.fillStyle = C.bg; ctx.fillRect(0, 0, st.w, st.h);
                ctx.save(); ctx.translate(fit.x, fit.y); ctx.scale(s, s);
                var morph = ease((T - 1.7) / 1.4), done = T >= 3.1;
                if (T > 1.0 && !done) {
                    var k = 0.85 * (1 - morph), flick = T < 1.55;
                    CAMS.forEach(function (c, i) {
                        var on = clamp01((T - 1.0 - i * 0.1) / 0.3);
                        if (!on) return;
                        feed(c, k, flick ? 40 : 0);
                        var cell = cellRect(c.cell), rotW = Math.abs(Math.sin(c.rot)) > 0.5 ? c.r[3] : c.r[2], rotH = Math.abs(Math.sin(c.rot)) > 0.5 ? c.r[2] : c.r[3];
                        var sc0 = Math.min(cell.w / rotW, cell.h / rotH);
                        var x0 = cell.x + cell.w / 2, y0 = cell.y + cell.h / 2, x1 = c.r[0] + c.r[2] / 2, y1 = c.r[1] + c.r[3] / 2;
                        ctx.save();
                        ctx.globalAlpha = flick ? on * (0.75 + Math.random() * 0.25) : 1;
                        ctx.translate(x0 + (x1 - x0) * morph, y0 + (y1 - y0) * morph);
                        ctx.rotate(c.rot * (1 - morph));
                        var sc = sc0 + (1 - sc0) * morph;
                        ctx.scale(sc, sc);
                        ctx.imageSmoothingEnabled = true;
                        ctx.drawImage(c.buf, -c.r[2] / 2, -c.r[3] / 2, c.r[2], c.r[3]);
                        ctx.restore();
                        if (morph < 0.05) {
                            ctx.strokeStyle = C.line; ctx.lineWidth = 1 / s * 1.5; ctx.strokeRect(cell.x, cell.y, cell.w, cell.h);
                            ctx.fillStyle = C.cyan; ctx.font = '500 ' + (12 / s) + 'px ' + MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
                            ctx.fillText('CAM ' + c.n.toUpperCase(), cell.x + 8, cell.y + 8);
                        }
                    });
                }
                if (done) {
                    var fade = clamp01((T - 3.1) / 0.4);
                    ctx.drawImage(hi, 0, 0, SW, SH);
                    ctx.globalAlpha = fade;
                    // stitch seams
                    ctx.strokeStyle = C.cyan; ctx.globalAlpha = 0.25 * fade; ctx.lineWidth = 1 / s;
                    ctx.beginPath(); ctx.moveTo(CAR.x, CAR.y); ctx.lineTo(240, 0); ctx.moveTo(CAR.x + CAR.w, CAR.y); ctx.lineTo(400, 0);
                    ctx.moveTo(CAR.x, CAR.y + CAR.h); ctx.lineTo(240, SH); ctx.moveTo(CAR.x + CAR.w, CAR.y + CAR.h); ctx.lineTo(400, SH); ctx.stroke();
                    ctx.globalAlpha = fade;
                    drawCar(ctx);
                    // guide lines ahead of the car
                    ctx.strokeStyle = C.cyan; ctx.lineWidth = 2.5 / s * 1.4; ctx.globalAlpha = 0.8 * fade;
                    ctx.beginPath(); ctx.moveTo(CAR.x + CAR.w + 8, CAR.y + 8); ctx.quadraticCurveTo(470, CAR.y + 4, 540, CAR.y - 18);
                    ctx.moveTo(CAR.x + CAR.w + 8, CAR.y + CAR.h - 8); ctx.quadraticCurveTo(470, CAR.y + CAR.h - 4, 540, CAR.y + CAR.h - 26); ctx.stroke();
                    ctx.globalAlpha = 1;
                    if (hover >= 0) { var b = BAYS[hover]; ctx.fillStyle = C.accent; ctx.globalAlpha = 0.16; ctx.fillRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6); ctx.globalAlpha = 1; ctx.strokeStyle = C.accent; ctx.lineWidth = 2 / s * 1.4; ctx.strokeRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6); }
                }
                ctx.restore();
                // boot log and status
                ctx.font = '400 12px ' + MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
                if (T < 1.0) {
                    var n = Math.min(LOG.length, Math.floor(T / 0.13) + 1), lf = clamp01((1.0 - T) / 0.25);
                    ctx.globalAlpha = lf;
                    for (var i = 0; i < n; i++) { ctx.fillStyle = i === n - 1 ? C.text : C.muted; ctx.fillText(LOG[i], fit.x + 14, fit.y + 24 + i * 17); }
                    ctx.globalAlpha = 1;
                }
                var status = T < 1.0 ? 'SVM · BOOT' : T < 1.7 ? 'SVM · 4 FEEDS' : T < 3.1 ? 'SVM · STITCHING' : 'SVM · READY · pick a bay';
                ctx.fillStyle = T >= 3.1 ? C.accent : C.cyan; ctx.fillText(status, fit.x, 20);
                if (st.w > 480) { ctx.fillStyle = C.faint; ctx.textAlign = 'right'; ctx.fillText(T >= 3.1 ? 'bird’s-eye 1 : 40' : 'fisheye 190°', fit.x + SW * s, 20); }
                ctx.textAlign = 'left';
            }
        };
        return api;
    });

    /* ======================================================= 4. SLAM-built page */
    mount('lab-slam', function (st) {
        var LW = 720, LH = 440, CELL = 10, GX = LW / CELL, GY = LH / CELL;
        var known = new Uint8Array(GX * GY), fit = { x: 0, y: 0, s: 1 };
        var ROUTE = [[12, 54], [708, 54], [708, 210], [12, 210], [12, 330], [708, 330], [708, 430], [12, 430], [12, 54]];
        var segs = [], TOTAL = 0;
        for (var i = 1; i < ROUTE.length; i++) { var a = ROUTE[i - 1], b = ROUTE[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a: a, b: b, l: l, s0: TOTAL }); TOTAL += l; }
        var SPEED = 430, RANGE = 85, s = 0, closeT = -1, hits = [], traj = [], hitClock = 0;
        var BLOCKS = [
            { x: 0, y: 0, w: 720, h: 44, k: 'head' }, { x: 24, y: 64, w: 376, h: 136, k: 'hero' }, { x: 420, y: 64, w: 276, h: 136, k: 'sim' },
            { x: 24, y: 220, w: 156, h: 100, k: 'card', t: 'Automated parking', m: 'Longhorn Auto' },
            { x: 196, y: 220, w: 156, h: 100, k: 'card', t: 'Ingredient recognition', m: 'KitCounter AI' },
            { x: 368, y: 220, w: 156, h: 100, k: 'card', t: 'Multi-robot SLAM', m: 'Univ. of Bristol' },
            { x: 540, y: 220, w: 156, h: 100, k: 'card', t: 'Bridge inspection', m: 'Personal project' },
            { x: 24, y: 340, w: 330, h: 80, k: 'exp' }, { x: 366, y: 340, w: 330, h: 80, k: 'skills' }
        ];
        BLOCKS.forEach(function (bk) { bk.seen = -1; });

        function pose(sv) {
            sv = Math.min(TOTAL, sv);
            for (var i = 0; i < segs.length; i++) {
                var g = segs[i];
                if (sv <= g.s0 + g.l || i === segs.length - 1) { var t = (sv - g.s0) / g.l; return { x: g.a[0] + (g.b[0] - g.a[0]) * t, y: g.a[1] + (g.b[1] - g.a[1]) * t, th: Math.atan2(g.b[1] - g.a[1], g.b[0] - g.a[0]) }; }
            }
        }
        function drift(sv) { var f = Math.pow(sv / TOTAL, 1.3); return { x: 20 * f, y: -15 * f, r: 0.035 * f }; }
        function snapK() { return closeT < 0 ? 0 : ease((closeT - 0.5) / 0.8); }
        function ray(ox, oy, dx, dy) {
            var best = RANGE;
            BLOCKS.forEach(function (bk) {
                var t1 = (bk.x - ox) / dx, t2 = (bk.x + bk.w - ox) / dx, t3 = (bk.y - oy) / dy, t4 = (bk.y + bk.h - oy) / dy;
                var tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4)), tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));
                if (tmax >= 0 && tmin <= tmax && tmin > 0 && tmin < best) best = tmin;
            });
            var tx = dx > 0 ? (LW - ox) / dx : dx < 0 ? -ox / dx : 1e9, ty = dy > 0 ? (LH - oy) / dy : dy < 0 ? -oy / dy : 1e9;
            return Math.min(best, tx, ty);
        }
        function observe(p, sv, addHits) {
            var r = RANGE / CELL, ci = p.x / CELL, cj = p.y / CELL;
            for (var j = Math.max(0, Math.floor(cj - r)); j < Math.min(GY, Math.ceil(cj + r)); j++)
                for (var i = Math.max(0, Math.floor(ci - r)); i < Math.min(GX, Math.ceil(ci + r)); i++)
                    if ((i + 0.5 - ci) * (i + 0.5 - ci) + (j + 0.5 - cj) * (j + 0.5 - cj) < r * r) known[j * GX + i] = 1;
            BLOCKS.forEach(function (bk) {
                if (bk.seen < 0 && p.x > bk.x - RANGE * 0.7 && p.x < bk.x + bk.w + RANGE * 0.7 && p.y > bk.y - RANGE * 0.7 && p.y < bk.y + bk.h + RANGE * 0.7) bk.seen = sv;
            });
            if (addHits) {
                var dr = drift(sv);
                for (var k = 0; k < 40; k++) {
                    var a = k / 40 * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), t = ray(p.x, p.y, dx, dy);
                    if (t < RANGE) hits.push({ x: p.x + dx * t, y: p.y + dy * t, dx: dr.x, dy: dr.y });
                }
                if (hits.length > 6000) hits.splice(0, hits.length - 6000);
                traj.push({ x: p.x, y: p.y, dx: dr.x, dy: dr.y });
            }
        }
        function restart() { known.fill(0); hits = []; traj = []; s = 0; closeT = -1; hitClock = 0; BLOCKS.forEach(function (bk) { bk.seen = -1; }); observe(pose(0), 0, true); }
        restart();

        function blockDraw(ctx, bk) {
            ctx.fillStyle = C.panel; ctx.strokeStyle = C.line; ctx.lineWidth = 1;
            if (bk.k !== 'head') { rrect(ctx, bk.x, bk.y, bk.w, bk.h, 8); ctx.fill(); ctx.stroke(); }
            else { ctx.fillRect(bk.x, bk.y, bk.w, bk.h); ctx.fillStyle = C.line; ctx.fillRect(0, 43, LW, 1); }
            ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
            if (bk.k === 'head') {
                ctx.strokeStyle = C.accent; ctx.strokeRect(24.5, 12.5, 20, 20); ctx.fillStyle = C.accent; ctx.font = '500 9px ' + MONO; ctx.fillText('AS', 29, 26);
                ctx.fillStyle = C.text; ctx.font = '600 13px ' + SANS; ctx.fillText('Aravind Sairam', 54, 27);
                ctx.fillStyle = C.muted; ctx.font = '400 11px ' + MONO; ctx.textAlign = 'right'; ctx.fillText('Work   Experience   Skills   About   Contact', 696, 27);
            } else if (bk.k === 'hero') {
                ctx.fillStyle = C.muted; ctx.font = '500 11px ' + SANS; ctx.fillText('Robotics Software Engineer', 44, 94);
                ctx.fillStyle = C.text; ctx.font = '700 34px ' + SANS; ctx.fillText('Aravind Sairam', 42, 134);
                ctx.fillStyle = C.muted; ctx.font = '400 13px ' + SANS; ctx.fillText('Perception and planning software for', 44, 160); ctx.fillText('robots and vehicles.', 44, 178);
            } else if (bk.k === 'sim') {
                ctx.strokeStyle = C.lines; ctx.lineWidth = 1.5;
                for (var i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(436 + i * 42, 76); ctx.lineTo(436 + i * 42, 116); ctx.stroke(); }
                ctx.setLineDash([3, 4]); ctx.strokeStyle = C.cyan; ctx.beginPath(); ctx.moveTo(436, 160); ctx.lineTo(560, 160); ctx.quadraticCurveTo(584, 160, 584, 120); ctx.stroke(); ctx.setLineDash([]);
                ctx.fillStyle = C.fill; rrect(ctx, 576, 128, 16, 26, 4); ctx.fill();
                ctx.strokeStyle = C.accent; ctx.setLineDash([4, 3]); ctx.strokeRect(565, 78, 38, 36); ctx.setLineDash([]);
                ctx.fillStyle = C.faint; ctx.font = '400 10px ' + MONO; ctx.fillText('planner · parked', 436, 190);
            } else if (bk.k === 'card') {
                ctx.fillStyle = C.faint; ctx.font = '400 10px ' + MONO; ctx.fillText(bk.m, bk.x + 12, bk.y + 24);
                ctx.fillStyle = C.text; ctx.font = '600 13px ' + SANS;
                var words = bk.t.split(' '), line = '', y = bk.y + 48;
                words.forEach(function (w) { var tt = line ? line + ' ' + w : w; if (ctx.measureText(tt).width > bk.w - 24) { ctx.fillText(line, bk.x + 12, y); line = w; y += 17; } else line = tt; });
                ctx.fillText(line, bk.x + 12, y);
                ctx.fillStyle = C.accent; ctx.font = '500 11px ' + SANS; ctx.fillText('Read →', bk.x + 12, bk.y + bk.h - 14);
            } else if (bk.k === 'exp') {
                ctx.fillStyle = C.accent; ctx.font = '500 10px ' + MONO; ctx.fillText('experience', 38, 360);
                ctx.fillStyle = C.text; ctx.font = '600 13px ' + SANS; ctx.fillText('R&D Engineer, Longhorn Auto Co., Ltd.', 38, 384);
                ctx.fillStyle = C.muted; ctx.font = '400 12px ' + SANS; ctx.fillText('Mahindra & Mahindra · Brakes India', 38, 404);
            } else if (bk.k === 'skills') {
                ctx.fillStyle = C.accent; ctx.font = '500 10px ' + MONO; ctx.fillText('skills', 380, 360);
                var x = 380; ctx.font = '400 11px ' + MONO;
                ['ROS', 'SLAM', 'OpenCV', 'Python', 'CAN'].forEach(function (t) {
                    var w = ctx.measureText(t).width + 16; ctx.strokeStyle = C.line; rrect(ctx, x, 374, w, 24, 4); ctx.stroke();
                    ctx.fillStyle = C.text; ctx.fillText(t, x + 8, 390); x += w + 8;
                });
            }
        }

        var api = {
            resize: function () {
                var top = 28, availH = st.h - top - 10, sc = Math.min((st.w - 24) / LW, availH / LH);
                fit = { s: sc, x: (st.w - LW * sc) / 2, y: top + (availH - LH * sc) / 2 };
            },
            reset: restart,
            final: function () { restart(); for (var sv = 0; sv <= TOTAL; sv += 12) observe(pose(sv), sv, sv % 48 === 0); s = TOTAL; closeT = 5; },
            tick: function (dt) {
                if (s < TOTAL) {
                    s = Math.min(TOTAL, s + SPEED * dt);
                    hitClock += dt;
                    var add = hitClock > 0.06; if (add) hitClock = 0;
                    observe(pose(s), s, add);
                    if (s >= TOTAL) closeT = 0;
                    return true;
                }
                closeT += dt;
                return closeT < 2.6;
            },
            draw: function () {
                var ctx = st.ctx, sk = snapK(), dNow = drift(s);
                ctx.fillStyle = C.bg; ctx.fillRect(0, 0, st.w, st.h);
                ctx.save(); ctx.translate(fit.x, fit.y); ctx.scale(fit.s, fit.s);
                // unexplored space
                ctx.fillStyle = C.grid; ctx.fillRect(0, 0, LW, LH);
                ctx.fillStyle = C.grid5;
                for (var y = 5; y < LH; y += 20) for (var x = 5; x < LW; x += 20) ctx.fillRect(x, y, 1.5, 1.5);
                // explored space: the page, with blocks drawn where SLAM currently believes they are
                ctx.save();
                ctx.beginPath();
                for (var j = 0; j < GY; j++) { var run = -1; for (var i = 0; i <= GX; i++) { var on = i < GX && known[j * GX + i]; if (on && run < 0) run = i; if (!on && run >= 0) { ctx.rect(run * CELL, j * CELL, (i - run) * CELL, CELL); run = -1; } } }
                ctx.clip();
                ctx.fillStyle = C.bg; ctx.fillRect(0, 0, LW, LH);
                BLOCKS.forEach(function (bk) {
                    if (bk.seen < 0) return;
                    var dr = drift(bk.seen), k = 1 - sk;
                    ctx.save();
                    ctx.translate(bk.x + bk.w / 2 + dr.x * k, bk.y + bk.h / 2 + dr.y * k); ctx.rotate(dr.r * k); ctx.translate(-bk.x - bk.w / 2, -bk.y - bk.h / 2);
                    blockDraw(ctx, bk);
                    ctx.restore();
                });
                ctx.restore();
                // lidar returns and trajectory (in the estimated frame until the loop closes)
                ctx.fillStyle = C.cyan; ctx.globalAlpha = 0.55;
                for (var h = 0; h < hits.length; h++) { var p = hits[h]; ctx.fillRect(p.x + p.dx * (1 - sk) - 0.8, p.y + p.dy * (1 - sk) - 0.8, 1.6, 1.6); }
                ctx.globalAlpha = 1;
                ctx.strokeStyle = C.accent; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.beginPath();
                traj.forEach(function (q, n) { var X = q.x + q.dx * (1 - sk), Y = q.y + q.dy * (1 - sk); if (n) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
                ctx.stroke(); ctx.setLineDash([]);
                // robot
                var rp = pose(s), ex = rp.x + dNow.x * (1 - sk), ey = rp.y + dNow.y * (1 - sk);
                if (s < TOTAL) {
                    ctx.strokeStyle = C.cyan; ctx.globalAlpha = 0.18; ctx.beginPath();
                    for (var k2 = 0; k2 < 24; k2++) { var a = k2 / 24 * Math.PI * 2, t = ray(rp.x, rp.y, Math.cos(a), Math.sin(a)); ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(a) * t, ey + Math.sin(a) * t); }
                    ctx.stroke(); ctx.globalAlpha = 1;
                }
                if (closeT >= 0 && closeT < 1.6) {
                    var st0 = ROUTE[0], fl = 1 - clamp01((closeT - 1) / 0.6);
                    ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.globalAlpha = fl; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(st0[0], st0[1]); ctx.stroke();
                    ctx.beginPath(); ctx.arc(st0[0], st0[1], 10 + closeT * 18, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
                }
                ctx.fillStyle = C.cyan; ctx.beginPath(); ctx.arc(ex, ey, 7, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = C.bg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(rp.th) * 7, ey + Math.sin(rp.th) * 7); ctx.stroke();
                ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, LW - 1, LH - 1);
                ctx.restore();
                // status line
                var cov = 0; for (var c = 0; c < known.length; c++) cov += known[c];
                var err = Math.hypot(dNow.x, dNow.y) * (1 - sk);
                ctx.font = '400 12px ' + MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
                ctx.fillStyle = closeT >= 0.5 ? C.accent : C.cyan;
                ctx.fillText(closeT < 0 ? 'SLAM · MAPPING' : closeT < 1.3 ? 'LOOP CLOSURE · optimising pose graph' : 'MAP CONSISTENT', fit.x, 18);
                ctx.fillStyle = C.faint; ctx.textAlign = 'right';
                ctx.fillText((st.w > 480 ? 'mapped ' + Math.round(cov / known.length * 100) + '% · ' : '') + 'drift ' + err.toFixed(1) + ' px', fit.x + LW * fit.s, 18);
            }
        };
        return api;
    });

    /* ======================================================= scan-in sections */
    if (!reduce && 'IntersectionObserver' in window) {
        root.classList.add('scan-ready');
        var so = new IntersectionObserver(function (en) {
            en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('scanned'); so.unobserve(e.target); } });
        }, { rootMargin: '0px 0px -12% 0px' });
        document.querySelectorAll('.scan-in').forEach(function (el) { so.observe(el); });
    }
})();
