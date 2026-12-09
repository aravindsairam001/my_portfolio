/* ==========================================================
   Aravind Sairam: portfolio scripts
   1. UI: nav, active section, reveal, contact form
   2. Hero: auto-park planner simulation (canvas, no deps)
   ========================================================== */
(function () {
    'use strict';
    document.documentElement.classList.add('js');
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------------- 1. UI ---------------- */
    var yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    // Mobile nav
    var toggle = document.querySelector('.nav-toggle');
    var nav = document.getElementById('site-nav');
    if (toggle && nav) {
        toggle.addEventListener('click', function () {
            var open = nav.classList.toggle('is-open');
            toggle.setAttribute('aria-expanded', String(open));
            toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        });
        nav.addEventListener('click', function (e) {
            if (e.target.tagName === 'A') {
                nav.classList.remove('is-open');
                toggle.setAttribute('aria-expanded', 'false');
                toggle.setAttribute('aria-label', 'Open menu');
            }
        });
    }

    // Active section in nav
    var links = {};
    document.querySelectorAll('.site-nav a[href^="#"]').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    if ('IntersectionObserver' in window) {
        var secObs = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
                if (en.isIntersecting && links[en.target.id]) {
                    Object.keys(links).forEach(function (k) { links[k].classList.remove('is-active'); });
                    links[en.target.id].classList.add('is-active');
                }
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        document.querySelectorAll('main section[id]').forEach(function (s) { secObs.observe(s); });

        // Reveal on scroll
        var revObs = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
                if (en.isIntersecting) { en.target.classList.add('is-visible'); revObs.unobserve(en.target); }
            });
        }, { rootMargin: '0px 0px -8% 0px' });
        document.querySelectorAll('.reveal').forEach(function (el) { revObs.observe(el); });
    } else {
        document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('is-visible'); });
    }

    // Contact form (Web3Forms)
    var form = document.getElementById('contact-form');
    var statusEl = document.getElementById('form-status');
    if (form && window.fetch) {
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var btn = form.querySelector('button[type="submit"]');
            btn.disabled = true; btn.textContent = 'Sending…';
            statusEl.className = 'form-status'; statusEl.textContent = '';
            fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) })
                .then(function (r) { return r.json(); })
                .then(function (data) {
                    if (data && data.success) {
                        form.reset();
                        statusEl.className = 'form-status ok';
                        statusEl.textContent = 'Thanks, your message was sent. I’ll reply soon.';
                    } else { throw new Error(); }
                })
                .catch(function () {
                    statusEl.className = 'form-status err';
                    statusEl.textContent = 'Something went wrong. Please email aravindsairam98@gmail.com directly.';
                })
                .then(function () { btn.disabled = false; btn.textContent = 'Send message'; });
        });
    }

    /* ---------------- 2. Planner simulation ---------------- */
    var canvas = document.getElementById('planner');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');

    var W = 32, H = 19;                 // world size, metres
    var CAR_L = 4.6, CAR_W = 1.9;
    var SLOT_W = 2.7, SLOT_X0 = 1.0;
    var TOP_Y0 = 0.3, TOP_Y1 = 5.5, BOT_Y0 = 13.5;
    var LANE_Y = 10.5, R = 4.5;          // aisle centreline, min turning radius
    var START_X = 2.6;
    var C = {
        grid: '#151920', grid5: '#1c2129', lines: '#2a3039',
        car: '#161a20', carEdge: '#323944', accent: '#f5a524', cyan: '#4cc9f0',
        text: '#949ba5'
    };

    var tm = {
        mode: document.getElementById('tm-mode'), x: document.getElementById('tm-x'),
        y: document.getElementById('tm-y'), th: document.getElementById('tm-th'),
        v: document.getElementById('tm-v'), gear: document.getElementById('tm-gear'),
        nodes: document.getElementById('tm-nodes')
    };

    var scale = 1, dpr = 1;
    function resize() {
        var rect = canvas.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        scale = rect.width / W;
    }

    // seeded RNG so each cycle differs but is deterministic within a cycle
    function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

    /* ---- scenario ---- */
    var S; // current scenario
    function buildScenario(seed) {
        var rand = rng(seed);
        var target = 4 + Math.floor(rand() * 5);   // slot index 4..8
        var cars = [];
        for (var i = 0; i < 11; i++) {
            var cx = SLOT_X0 + SLOT_W * (i + 0.5);
            if (i !== target && rand() < 0.78) cars.push(box(cx + (rand() - 0.5) * 0.3, 2.9 + (rand() - 0.5) * 0.3, CAR_W, CAR_L));
            if (rand() < 0.65) cars.push(box(cx + (rand() - 0.5) * 0.3, 16.2 + (rand() - 0.5) * 0.3, CAR_W, CAR_L));
        }
        var sx = SLOT_X0 + SLOT_W * (target + 0.5);
        var goal = { x: sx, y: 2.9, th: Math.PI / 2 };
        var path = buildPath(sx);
        var tree = search({ x: START_X, y: LANE_Y, th: 0 }, goal, cars);
        return {
            cars: cars, target: target, sx: sx, goal: goal, path: path, tree: tree,
            occ: {}, trail: [], t: 0, phase: 'SCAN', phaseT: 0, s: 0, v: 0, sweep: 0
        };
    }
    function box(cx, cy, w, h) { return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 }; }

    // Forward straight → reverse arc (90°) → reverse straight into bay.
    function buildPath(sx) {
        var pts = [], ds = 0.05, x, y, th;
        var xTurn = sx + R;
        for (x = START_X; x <= xTurn; x += ds) pts.push({ x: x, y: LANE_Y, th: 0, dir: 1 });
        var cx = sx + R, cy = LANE_Y - R, n = Math.ceil((Math.PI / 2 * R) / ds);
        for (var i = 0; i <= n; i++) {
            var phi = Math.PI / 2 + (Math.PI / 2) * (i / n);
            pts.push({ x: cx + R * Math.cos(phi), y: cy + R * Math.sin(phi), th: phi - Math.PI / 2, dir: -1 });
        }
        for (y = LANE_Y - R; y >= 2.9; y -= ds) pts.push({ x: sx, y: y, th: Math.PI / 2, dir: -1 });
        // cumulative arc length + segment boundaries (direction changes)
        var s = 0; pts[0].s = 0;
        for (i = 1; i < pts.length; i++) { s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); pts[i].s = s; }
        var segs = [], start = 0;
        for (i = 1; i < pts.length; i++) if (pts[i].dir !== pts[i - 1].dir) { segs.push([pts[start].s, pts[i - 1].s, pts[i - 1].dir]); start = i; }
        segs.push([pts[start].s, pts[pts.length - 1].s, pts[pts.length - 1].dir]);
        return { pts: pts, len: s, segs: segs };
    }

    // Best-first search over motion primitives (Hybrid-A*-flavoured). Records expansion order.
    function search(start, goal, cars) {
        var L = 2.0, K = [-1 / R, 0, 1 / R], DIRS = [1, -1];
        var open = [{ x: start.x, y: start.y, th: start.th, g: 0 }];
        var closed = {}, edges = [], MAX = 420;
        function key(p) { return Math.round(p.x) + ',' + Math.round(p.y) + ',' + Math.round(norm(p.th) / (Math.PI / 8)); }
        function h(p) { return Math.hypot(p.x - goal.x, p.y - goal.y) + 1.5 * Math.abs(angDiff(p.th, goal.th)); }
        function blocked(p) {
            if (p.x < 1 || p.x > W - 1 || p.y < 1 || p.y > H - 1) return true;
            for (var i = 0; i < cars.length; i++) {
                var c = cars[i];
                if (p.x > c.x0 - 1.1 && p.x < c.x1 + 1.1 && p.y > c.y0 - 1.1 && p.y < c.y1 + 1.1) return true;
            }
            return false;
        }
        while (open.length && edges.length < MAX) {
            var bi = 0;
            for (var i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
            var cur = open.splice(bi, 1)[0], k = key(cur);
            if (closed[k]) continue;
            closed[k] = true;
            for (var d = 0; d < DIRS.length; d++) for (var j = 0; j < K.length; j++) {
                var p = { x: cur.x, y: cur.y, th: cur.th }, poly = [[p.x, p.y]], ok = true;
                for (var st = 1; st <= 5; st++) {
                    var ds = L / 5 * DIRS[d];
                    p.x += ds * Math.cos(p.th); p.y += ds * Math.sin(p.th); p.th += ds * K[j];
                    if (blocked(p)) { ok = false; break; }
                    poly.push([p.x, p.y]);
                }
                if (!ok) continue;
                var g = cur.g + L * (DIRS[d] < 0 ? 1.6 : 1) + (K[j] ? 0.3 : 0);
                edges.push(poly);
                open.push({ x: p.x, y: p.y, th: p.th, g: g, f: g + 1.4 * h(p) });
            }
        }
        return edges;
    }
    function norm(a) { a = a % (2 * Math.PI); return a < 0 ? a + 2 * Math.PI : a; }
    function angDiff(a, b) { var d = norm(a - b); return d > Math.PI ? 2 * Math.PI - d : d; }

    /* ---- lidar ---- */
    var RAYS = 96, RANGE = 11;
    function castRay(ox, oy, a, cars) {
        var dx = Math.cos(a), dy = Math.sin(a), best = RANGE, car = false;
        for (var i = 0; i < cars.length; i++) {
            var c = cars[i];
            var t1 = (c.x0 - ox) / dx, t2 = (c.x1 - ox) / dx, t3 = (c.y0 - oy) / dy, t4 = (c.y1 - oy) / dy;
            var tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4)), tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));
            if (tmax >= 0 && tmin <= tmax && tmin > 0 && tmin < best) { best = tmin; car = true; }
        }
        // walls
        var tw = dx > 0 ? (W - ox) / dx : dx < 0 ? -ox / dx : Infinity;
        var th = dy > 0 ? (H - oy) / dy : dy < 0 ? -oy / dy : Infinity;
        if (Math.min(tw, th) < best) { best = Math.min(tw, th); car = false; }
        return { x: ox + dx * best, y: oy + dy * best, hit: car };
    }

    /* ---- pose along path ---- */
    function poseAt(s) {
        var pts = S.path.pts, lo = 0, hi = pts.length - 1;
        while (lo < hi) { var mid = (lo + hi) >> 1; if (pts[mid].s < s) lo = mid + 1; else hi = mid; }
        return pts[lo];
    }
    function speedAt(s) {
        var segs = S.path.segs;
        for (var i = 0; i < segs.length; i++) {
            if (s <= segs[i][1] + 1e-6) {
                var vmax = segs[i][2] > 0 ? 5.5 : 2.4, a = 2.2;
                var v = Math.min(vmax, Math.sqrt(2 * a * (s - segs[i][0]) + 0.25), Math.sqrt(2 * a * Math.max(segs[i][1] - s, 0) + 0.09));
                return { v: v, dir: segs[i][2] };
            }
        }
        return { v: 0, dir: 1 };
    }

    /* ---- draw ---- */
    function draw() {
        var px = 1 / scale;
        ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
        ctx.clearRect(0, 0, W, H);

        // grid
        ctx.lineWidth = px;
        for (var gx = 0; gx <= W; gx++) { ctx.strokeStyle = gx % 5 ? C.grid : C.grid5; line(gx, 0, gx, H); }
        for (var gy = 0; gy <= H; gy++) { ctx.strokeStyle = gy % 5 ? C.grid : C.grid5; line(0, gy, W, gy); }

        // bay markings
        ctx.strokeStyle = C.lines; ctx.lineWidth = 1.5 * px;
        for (var i = 0; i <= 11; i++) {
            var x = SLOT_X0 + SLOT_W * i;
            line(x, TOP_Y0, x, TOP_Y1); line(x, BOT_Y0, x, H - 0.3);
        }
        line(SLOT_X0, TOP_Y1, SLOT_X0 + SLOT_W * 11, TOP_Y1);
        line(SLOT_X0, BOT_Y0, SLOT_X0 + SLOT_W * 11, BOT_Y0);

        // occupancy from lidar
        ctx.fillStyle = 'rgba(245,165,36,0.22)';
        for (var k in S.occ) { var p = k.split(','); ctx.fillRect(p[0] * 0.5, p[1] * 0.5, 0.5, 0.5); }

        // parked cars
        S.cars.forEach(function (c) {
            ctx.fillStyle = C.car; ctx.strokeStyle = C.carEdge; ctx.lineWidth = px;
            roundRect(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0, 0.35); ctx.fill(); ctx.stroke();
        });

        var ph = S.phase;
        // target bay
        if (ph !== 'SCAN' || S.phaseT > 0.7) {
            var bx = SLOT_X0 + SLOT_W * S.target;
            ctx.setLineDash([0.35, 0.25]); ctx.strokeStyle = C.accent; ctx.lineWidth = 1.5 * px;
            ctx.strokeRect(bx + 0.2, TOP_Y0 + 0.2, SLOT_W - 0.4, TOP_Y1 - TOP_Y0 - 0.4);
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(245,165,36,0.06)'; ctx.fillRect(bx + 0.2, TOP_Y0 + 0.2, SLOT_W - 0.4, TOP_Y1 - TOP_Y0 - 0.4);
            if (ph !== 'PARKED' && !(ph === 'TRACK' && S.dir < 0)) label('FREE BAY', bx + SLOT_W / 2, TOP_Y1 - 0.6, C.accent, 'center');
        }

        // search tree
        var nEdges = 0, alphaT = 1;
        if (ph === 'SEARCH') nEdges = Math.floor(S.tree.length * Math.min(1, S.phaseT / 1.8));
        else if (ph === 'PLAN') { nEdges = S.tree.length; alphaT = 1 - 0.6 * Math.min(1, S.phaseT / 0.7); }
        else if (ph === 'TRACK' || ph === 'PARKED') { nEdges = S.tree.length; alphaT = 0.4 * (ph === 'PARKED' ? Math.max(0, 1 - S.phaseT) : 1); }
        if (nEdges) {
            ctx.strokeStyle = 'rgba(76,201,240,' + (0.28 * alphaT) + ')'; ctx.lineWidth = px;
            ctx.beginPath();
            for (var e = 0; e < nEdges; e++) {
                var poly = S.tree[e]; ctx.moveTo(poly[0][0], poly[0][1]);
                for (var q = 1; q < poly.length; q++) ctx.lineTo(poly[q][0], poly[q][1]);
            }
            ctx.stroke();
            if (ph === 'SEARCH') {
                ctx.fillStyle = C.cyan;
                for (e = Math.max(0, nEdges - 12); e < nEdges; e++) { var tip = S.tree[e][S.tree[e].length - 1]; ctx.fillRect(tip[0] - 0.08, tip[1] - 0.08, 0.16, 0.16); }
            }
        }

        // planned path
        if (ph === 'PLAN' || ph === 'TRACK' || ph === 'PARKED') {
            var upto = ph === 'PLAN' ? S.path.len * Math.min(1, S.phaseT / 0.6) : S.path.len;
            var pts = S.path.pts;
            ctx.lineWidth = 2 * px; ctx.strokeStyle = C.cyan; ctx.setLineDash([0.4, 0.25]);
            ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
            for (var m = 1; m < pts.length && pts[m].s <= upto; m += 2) ctx.lineTo(pts[m].x, pts[m].y);
            ctx.stroke(); ctx.setLineDash([]);
            if (ph === 'TRACK' || ph === 'PARKED') {
                ctx.strokeStyle = 'rgba(245,165,36,0.55)'; ctx.lineWidth = 2 * px;
                ctx.beginPath();
                for (m = 0; m < pts.length && pts[m].s <= S.s; m += 2) { if (m === 0) ctx.moveTo(pts[m].x, pts[m].y); else ctx.lineTo(pts[m].x, pts[m].y); }
                ctx.stroke();
            }
        }

        // ego + lidar
        var ego = poseAt(S.s);
        if (ph !== 'PARKED') {
            ctx.strokeStyle = 'rgba(245,165,36,0.07)'; ctx.lineWidth = px;
            ctx.fillStyle = C.accent;
            var base = S.sweep;
            ctx.beginPath();
            var hits = [];
            for (var r = 0; r < RAYS; r++) {
                var a = base + r * (2 * Math.PI / RAYS);
                var h = castRay(ego.x, ego.y, a, S.cars);
                ctx.moveTo(ego.x, ego.y); ctx.lineTo(h.x, h.y);
                if (h.hit) { hits.push(h); S.occ[Math.floor(h.x * 2) + ',' + Math.floor(h.y * 2)] = 1; }
            }
            ctx.stroke();
            hits.forEach(function (h) { ctx.fillRect(h.x - 0.07, h.y - 0.07, 0.14, 0.14); });
        }
        drawCar(ego.x, ego.y, ego.th, px);

        // labels
        if (ph === 'PARKED') label('PARKED ✓', S.goal.x, 6.6, '#3ddc84', 'center');
    }

    function drawCar(x, y, th, px) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(th);
        ctx.fillStyle = C.accent;
        roundRect(-CAR_L / 2, -CAR_W / 2, CAR_L, CAR_W, 0.4); ctx.fill();
        ctx.fillStyle = 'rgba(26,18,3,0.75)';
        roundRect(CAR_L / 2 - 1.55, -CAR_W / 2 + 0.25, 0.75, CAR_W - 0.5, 0.15); ctx.fill();    // windscreen
        roundRect(-CAR_L / 2 + 0.45, -CAR_W / 2 + 0.3, 0.5, CAR_W - 0.6, 0.12); ctx.fill();     // rear glass
        // camera markers (surround view)
        ctx.fillStyle = C.cyan;
        [[CAR_L / 2, 0], [-CAR_L / 2, 0], [0.6, -CAR_W / 2], [0.6, CAR_W / 2]].forEach(function (c) { ctx.fillRect(c[0] - 0.09, c[1] - 0.09, 0.18, 0.18); });
        ctx.restore();
    }

    function line(x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
    function roundRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function label(text, x, y, color, align) {
        ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.font = '500 ' + Math.max(10, Math.round(scale * 0.42)) + 'px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = color; ctx.textAlign = align || 'left';
        ctx.fillText(text, x * scale, y * scale);
        ctx.restore();
    }

    /* ---- telemetry ---- */
    var lastTm = 0;
    function telemetry(force) {
        var now = performance.now();
        if (!force && now - lastTm < 90) return;
        lastTm = now;
        var p = poseAt(S.s), deg = -p.th * 180 / Math.PI;
        tm.mode.textContent = S.phase;
        tm.x.textContent = p.x.toFixed(2);
        tm.y.textContent = (H - p.y).toFixed(2);
        tm.th.textContent = deg.toFixed(1) + '°';
        tm.v.textContent = (S.v).toFixed(1);
        tm.gear.textContent = S.phase === 'TRACK' ? (S.dir > 0 ? 'D' : 'R') : 'P';
        var n = S.phase === 'SCAN' ? 0 : S.phase === 'SEARCH' ? Math.floor(S.tree.length * Math.min(1, S.phaseT / 1.8)) : S.tree.length;
        tm.nodes.textContent = n;
    }

    /* ---- loop ---- */
    var seed = 7 + Math.floor(Math.random() * 1000), last = 0, running = false, visible = true;
    var DUR = { SCAN: 1.5, SEARCH: 2.0, PLAN: 0.8, PARKED: 2.2 };
    var TIME_SCALE = 1.5;

    function step(dt) {
        S.phaseT += dt; S.sweep += dt * 2.2;
        if (S.phase === 'TRACK') {
            var sp = speedAt(S.s);
            S.v = sp.v * sp.dir; S.dir = sp.dir;
            S.s = Math.min(S.path.len, S.s + sp.v * dt * TIME_SCALE);
            if (S.s >= S.path.len - 1e-3) next('PARKED');
            return;
        }
        S.v = 0;
        if (S.phase === 'SCAN' && S.phaseT > DUR.SCAN) next('SEARCH');
        else if (S.phase === 'SEARCH' && S.phaseT > DUR.SEARCH) next('PLAN');
        else if (S.phase === 'PLAN' && S.phaseT > DUR.PLAN) next('TRACK');
        else if (S.phase === 'PARKED' && S.phaseT > DUR.PARKED) { seed++; S = buildScenario(seed); }
    }
    function next(p) { S.phase = p; S.phaseT = 0; }

    function frame(t) {
        if (!running) return;
        var dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
        step(dt); draw(); telemetry();
        requestAnimationFrame(frame);
    }
    function start() { if (running || reduceMotion) return; running = true; last = 0; requestAnimationFrame(frame); }
    function stop() { running = false; }

    S = buildScenario(seed);
    resize();

    if (reduceMotion) {
        // Static final frame: show search, path and parked car.
        S.s = S.path.len;
        S.phase = 'PARKED'; S.phaseT = 0; draw(); telemetry(true);
    } else {
        start();
    }

    if ('ResizeObserver' in window) {
        new ResizeObserver(function () { resize(); if (!running) draw(); }).observe(canvas);
    } else {
        window.addEventListener('resize', function () { resize(); if (!running) draw(); });
    }
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) {
            visible = en[0].isIntersecting;
            if (visible && !document.hidden) start(); else stop();
        }).observe(canvas);
    }
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) stop(); else if (visible) start();
    });
})();
