/* ==========================================================
   Aravind Sairam: portfolio scripts
   0. Config (analytics)
   1. UI: theme, nav, active section, reveal, contact form
   2. Hero: interactive auto-park planner simulation (canvas, no deps)
   ========================================================== */
(function () {
    'use strict';

    /* ---------------- 0. Config ----------------
       Analytics: privacy-friendly GoatCounter (no cookies, no personal data).
       Sign up at https://www.goatcounter.com, pick a code (e.g. "aravindsairam"),
       and put it below. Empty string = analytics off.
       Clicks on elements with data-goatcounter-click="name" are counted as events. */
    var GOATCOUNTER_CODE = 'aravindsairam001';

    if (GOATCOUNTER_CODE && !/^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname) && location.protocol !== 'file:') {
        var gc = document.createElement('script');
        gc.async = true;
        gc.src = 'https://gc.zgo.at/count.js';
        gc.setAttribute('data-goatcounter', 'https://' + GOATCOUNTER_CODE + '.goatcounter.com/count');
        document.head.appendChild(gc);
    }

    var root = document.documentElement;
    root.classList.add('js');
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------------- 1. UI ---------------- */
    var yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    // Theme: explicit choice is stored; otherwise follow the OS.
    var lightMq = window.matchMedia('(prefers-color-scheme: light)');
    function currentTheme() { return root.getAttribute('data-theme') || (lightMq.matches ? 'light' : 'dark'); }
    function themeChanged() { document.dispatchEvent(new CustomEvent('themechange')); }
    var themeBtn = document.querySelector('.theme-toggle');
    function syncThemeLabel() {
        if (themeBtn) themeBtn.setAttribute('aria-label', currentTheme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }
    if (themeBtn) {
        syncThemeLabel();
        themeBtn.addEventListener('click', function () {
            var next = currentTheme() === 'dark' ? 'light' : 'dark';
            root.setAttribute('data-theme', next);
            try { localStorage.setItem('theme', next); } catch (e) {}
            syncThemeLabel(); themeChanged();
        });
    }
    if (lightMq.addEventListener) lightMq.addEventListener('change', function () { syncThemeLabel(); themeChanged(); });

    // Mobile nav
    var toggle = document.querySelector('.nav-toggle');
    var nav = document.getElementById('site-nav');
    function closeNav() {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Open menu');
    }
    if (toggle && nav) {
        toggle.addEventListener('click', function (e) {
            var open = nav.classList.toggle('is-open');
            toggle.setAttribute('aria-expanded', String(open));
            toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
            // The menu comes before the toggle in the page, so move keyboard focus into it.
            if (open && e.detail === 0) { var first = nav.querySelector('a'); if (first) first.focus(); }
        });
        nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') closeNav(); });
        // Close the open menu once keyboard focus leaves the header.
        document.querySelector('.site-header').addEventListener('focusout', function (e) {
            if (nav.classList.contains('is-open') && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) closeNav();
        });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('is-open')) { closeNav(); toggle.focus(); } });
    }

    // "More projects": on phones show three tiles and a button for the rest.
    // Without JS every tile stays visible.
    var miniGrid = document.querySelector('.mini-grid');
    var miniMore = document.querySelector('.mini-more');
    if (miniGrid && miniMore) {
        var miniTotal = miniGrid.children.length;
        miniGrid.id = miniGrid.id || 'more-projects';
        miniMore.setAttribute('aria-controls', miniGrid.id);
        miniGrid.classList.add('is-collapsible');
        miniMore.hidden = false;
        miniMore.addEventListener('click', function () {
            var open = miniGrid.classList.toggle('is-expanded');
            miniMore.setAttribute('aria-expanded', String(open));
            miniMore.textContent = open ? 'Show fewer' : 'Show all ' + miniTotal + ' projects';
            if (!open) miniGrid.scrollIntoView({ block: 'start' });
        });
    }

    // Copy-email button: shown only where the Clipboard API works (it needs HTTPS).
    document.querySelectorAll('.copy-btn[data-copy]').forEach(function (btn) {
        if (!navigator.clipboard || !window.isSecureContext) return;
        btn.hidden = false;
        var label = btn.textContent, timer;
        btn.setAttribute('aria-label', 'Copy email address');
        btn.addEventListener('click', function () {
            navigator.clipboard.writeText(btn.getAttribute('data-copy')).then(function () {
                btn.textContent = 'Copied ✓';
                btn.classList.add('is-done');
                btn.setAttribute('aria-label', 'Copied email address');
                clearTimeout(timer);
                timer = setTimeout(function () {
                    btn.textContent = label;
                    btn.classList.remove('is-done');
                    btn.setAttribute('aria-label', 'Copy email address');
                }, 2000);
            });
        });
    });

    if ('IntersectionObserver' in window) {
        // Active section in nav (homepage only)
        var links = {};
        document.querySelectorAll('.site-nav a[href^="#"]').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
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

    // Contact form (Web3Forms). If the service is unreachable (e.g. some networks
    // block it), the error message points to email instead.
    var form = document.getElementById('contact-form');
    var statusEl = document.getElementById('form-status');
    if (form && window.fetch) {
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var btn = form.querySelector('button[type="submit"]');
            btn.disabled = true; btn.textContent = 'Sending…';
            statusEl.className = 'form-status'; statusEl.textContent = '';
            var ctrl = window.AbortController ? new AbortController() : null;
            var timer = ctrl && setTimeout(function () { ctrl.abort(); }, 12000);
            fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form), signal: ctrl ? ctrl.signal : undefined })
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
                    statusEl.innerHTML = 'The form couldn’t be sent from your network. Please email <a href="mailto:aravindsairam98@gmail.com">aravindsairam98@gmail.com</a> directly.';
                })
                .then(function () { if (timer) clearTimeout(timer); btn.disabled = false; btn.textContent = 'Send message'; });
        });
    }

    /* ---------------- 2. Planner simulation ---------------- */
    var canvas = document.getElementById('planner');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');

    var W = 32, H = 19;                 // world size, metres
    var CAR_L = 4.6, CAR_W = 1.9;
    var SLOTS = 11, SLOT_W = 2.7, SLOT_X0 = 1.0;
    var TOP_Y0 = 0.3, TOP_Y1 = 5.5, BOT_Y0 = 13.5;
    var LANE_Y = 10.5, R = 4.5;          // aisle centreline, min turning radius
    var START_X = 2.6;
    var MAX_TARGET = 8;                  // bays further right need more room than this manoeuvre has

    // Colours come from CSS custom properties, so the canvas follows the theme.
    var C = {};
    function readColors() {
        var cs = getComputedStyle(root);
        function v(n) { return cs.getPropertyValue(n).trim(); }
        C = {
            grid: v('--sim-grid'), grid5: v('--sim-grid5'), lines: v('--sim-lines'),
            car: v('--sim-car'), carEdge: v('--sim-car-edge'), occ: v('--sim-occ'), ray: v('--sim-ray'),
            tree: v('--sim-tree'), accent: v('--accent'), fill: v('--accent-fill'), cyan: v('--cyan'),
            ok: v('--ok'), err: v('--err'), muted: v('--muted')
        };
    }
    readColors();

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
        canvas.width = Math.max(1, Math.round(rect.width * dpr));
        canvas.height = Math.max(1, Math.round(rect.height * dpr));
        scale = rect.width / W || 1;
    }

    function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
    function box(cx, cy, w, h) { return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 }; }
    function slotX(i) { return SLOT_X0 + SLOT_W * (i + 0.5); }

    /* ---- scenario ----
       layout: { top: [car|null x11], bottom: [car|null x11] }  (cars are boxes) */
    var S, layout;
    function randomLayout(seed) {
        var rand = rng(seed), top = [], bottom = [];
        for (var i = 0; i < SLOTS; i++) {
            var cx = slotX(i);
            top.push(rand() < 0.78 ? box(cx + (rand() - 0.5) * 0.3, 2.9 + (rand() - 0.5) * 0.3, CAR_W, CAR_L) : null);
            bottom.push(rand() < 0.65 ? box(cx + (rand() - 0.5) * 0.3, 16.2 + (rand() - 0.5) * 0.3, CAR_W, CAR_L) : null);
        }
        var target = 4 + Math.floor(rand() * 5);
        top[target] = null;
        return { top: top, bottom: bottom, target: target };
    }
    function buildScenario(target, skipScan) {
        layout.top[target] = null;
        var cars = layout.top.concat(layout.bottom).filter(Boolean);
        var sx = slotX(target);
        var goal = { x: sx, y: 2.9, th: Math.PI / 2 };
        return {
            cars: cars, target: target, goal: goal,
            path: buildPath(sx), tree: search({ x: START_X, y: LANE_Y, th: 0 }, goal, cars),
            occ: {}, t: 0, phase: skipScan ? 'SEARCH' : 'SCAN', phaseT: 0, s: 0, v: 0, dir: 1, sweep: 0,
            flash: null
        };
    }

    // Forward straight -> reverse arc (90 deg) -> reverse straight into the bay.
    function buildPath(sx) {
        var pts = [], ds = 0.05, x, y, i;
        var xTurn = sx + R;
        for (x = START_X; x <= xTurn; x += ds) pts.push({ x: x, y: LANE_Y, th: 0, dir: 1 });
        var cx = sx + R, cy = LANE_Y - R, n = Math.ceil((Math.PI / 2 * R) / ds);
        for (i = 0; i <= n; i++) {
            var phi = Math.PI / 2 + (Math.PI / 2) * (i / n);
            pts.push({ x: cx + R * Math.cos(phi), y: cy + R * Math.sin(phi), th: phi - Math.PI / 2, dir: -1 });
        }
        for (y = LANE_Y - R; y >= 2.9; y -= ds) pts.push({ x: sx, y: y, th: Math.PI / 2, dir: -1 });
        var s = 0; pts[0].s = 0;
        for (i = 1; i < pts.length; i++) { s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); pts[i].s = s; }
        var segs = [], start = 0;
        for (i = 1; i < pts.length; i++) if (pts[i].dir !== pts[i - 1].dir) { segs.push([pts[start].s, pts[i - 1].s, pts[i - 1].dir]); start = i; }
        segs.push([pts[start].s, pts[pts.length - 1].s, pts[pts.length - 1].dir]);
        return { pts: pts, len: s, segs: segs };
    }

    // Best-first search over motion primitives (Hybrid-A*-flavoured). Records expansion order for display.
    function search(start, goal, cars) {
        var L = 2.0, K = [-1 / R, 0, 1 / R], DIRS = [1, -1];
        var open = [{ x: start.x, y: start.y, th: start.th, g: 0, f: 0 }];
        var closed = {}, edges = [], MAX = 420;
        function key(p) { return Math.round(p.x) + ',' + Math.round(p.y) + ',' + Math.round(norm(p.th) / (Math.PI / 8)); }
        function h(p) { return Math.hypot(p.x - goal.x, p.y - goal.y) + 1.5 * angDiff(p.th, goal.th); }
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
    var hoverSlot = -1;
    function draw() {
        var px = 1 / scale;
        ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
        ctx.clearRect(0, 0, W, H);

        ctx.lineWidth = px;
        for (var gx = 0; gx <= W; gx++) { ctx.strokeStyle = gx % 5 ? C.grid : C.grid5; line(gx, 0, gx, H); }
        for (var gy = 0; gy <= H; gy++) { ctx.strokeStyle = gy % 5 ? C.grid : C.grid5; line(0, gy, W, gy); }

        ctx.strokeStyle = C.lines; ctx.lineWidth = 1.5 * px;
        for (var i = 0; i <= SLOTS; i++) {
            var x = SLOT_X0 + SLOT_W * i;
            line(x, TOP_Y0, x, TOP_Y1); line(x, BOT_Y0, x, H - 0.3);
        }
        line(SLOT_X0, TOP_Y1, SLOT_X0 + SLOT_W * SLOTS, TOP_Y1);
        line(SLOT_X0, BOT_Y0, SLOT_X0 + SLOT_W * SLOTS, BOT_Y0);

        // hover highlight on clickable bays
        if (hoverSlot >= 0) {
            ctx.fillStyle = hoverSlot <= MAX_TARGET ? 'rgba(' + C.tree + ',0.08)' : 'rgba(128,128,128,0.06)';
            ctx.fillRect(SLOT_X0 + SLOT_W * hoverSlot, TOP_Y0, SLOT_W, TOP_Y1 - TOP_Y0);
        }

        ctx.fillStyle = C.occ;
        for (var k in S.occ) { var p = k.split(','); ctx.fillRect(p[0] * 0.5, p[1] * 0.5, 0.5, 0.5); }

        S.cars.forEach(function (c) {
            ctx.fillStyle = C.car; ctx.strokeStyle = C.carEdge; ctx.lineWidth = px;
            roundRect(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0, 0.35); ctx.fill(); ctx.stroke();
        });

        var ph = S.phase;
        if (ph !== 'SCAN' || S.phaseT > 0.7) {
            var bx = SLOT_X0 + SLOT_W * S.target;
            ctx.setLineDash([0.35, 0.25]); ctx.strokeStyle = C.accent; ctx.lineWidth = 1.5 * px;
            ctx.strokeRect(bx + 0.2, TOP_Y0 + 0.2, SLOT_W - 0.4, TOP_Y1 - TOP_Y0 - 0.4);
            ctx.setLineDash([]);
            if (ph !== 'PARKED' && !(ph === 'TRACK' && S.dir < 0)) label('TARGET', bx + SLOT_W / 2, TOP_Y1 - 0.6, C.accent, 'center');
        }

        var nEdges = 0, alphaT = 1;
        if (ph === 'SEARCH') nEdges = Math.floor(S.tree.length * Math.min(1, S.phaseT / 1.8));
        else if (ph === 'PLAN') { nEdges = S.tree.length; alphaT = 1 - 0.6 * Math.min(1, S.phaseT / 0.7); }
        else if (ph === 'TRACK' || ph === 'PARKED') { nEdges = S.tree.length; alphaT = 0.4 * (ph === 'PARKED' ? Math.max(0, 1 - S.phaseT) : 1); }
        if (nEdges) {
            ctx.strokeStyle = 'rgba(' + C.tree + ',' + (0.3 * alphaT) + ')'; ctx.lineWidth = px;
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

        if (ph === 'PLAN' || ph === 'TRACK' || ph === 'PARKED') {
            var upto = ph === 'PLAN' ? S.path.len * Math.min(1, S.phaseT / 0.6) : S.path.len;
            var pts = S.path.pts, m;
            ctx.lineWidth = 2 * px; ctx.strokeStyle = C.cyan; ctx.setLineDash([0.4, 0.25]);
            ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
            for (m = 1; m < pts.length && pts[m].s <= upto; m += 2) ctx.lineTo(pts[m].x, pts[m].y);
            ctx.stroke(); ctx.setLineDash([]);
            if (ph === 'TRACK' || ph === 'PARKED') {
                ctx.strokeStyle = C.accent; ctx.globalAlpha = 0.6; ctx.lineWidth = 2 * px;
                ctx.beginPath();
                for (m = 0; m < pts.length && pts[m].s <= S.s; m += 2) { if (m === 0) ctx.moveTo(pts[m].x, pts[m].y); else ctx.lineTo(pts[m].x, pts[m].y); }
                ctx.stroke(); ctx.globalAlpha = 1;
            }
        }

        var ego = poseAt(S.s);
        if (ph !== 'PARKED') {
            ctx.strokeStyle = C.ray; ctx.lineWidth = px;
            ctx.fillStyle = C.accent;
            ctx.beginPath();
            var hits = [];
            for (var r = 0; r < RAYS; r++) {
                var a = S.sweep + r * (2 * Math.PI / RAYS);
                var hh = castRay(ego.x, ego.y, a, S.cars);
                ctx.moveTo(ego.x, ego.y); ctx.lineTo(hh.x, hh.y);
                if (hh.hit) { hits.push(hh); S.occ[Math.floor(hh.x * 2) + ',' + Math.floor(hh.y * 2)] = 1; }
            }
            ctx.stroke();
            hits.forEach(function (h) { ctx.fillRect(h.x - 0.07, h.y - 0.07, 0.14, 0.14); });
        }
        drawCar(ego.x, ego.y, ego.th);

        if (ph === 'PARKED') label('PARKED ✓', S.goal.x, 6.6, C.ok, 'center');
        if (S.flash && S.flash.t > 0) {
            ctx.globalAlpha = Math.min(1, S.flash.t);
            label(S.flash.text, S.flash.x, 6.6, C.err, 'center');
            ctx.globalAlpha = 1;
        }
    }

    function drawCar(x, y, th) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(th);
        ctx.fillStyle = C.fill;
        roundRect(-CAR_L / 2, -CAR_W / 2, CAR_L, CAR_W, 0.4); ctx.fill();
        ctx.fillStyle = 'rgba(26,18,3,0.75)';
        roundRect(CAR_L / 2 - 1.55, -CAR_W / 2 + 0.25, 0.75, CAR_W - 0.5, 0.15); ctx.fill();
        roundRect(-CAR_L / 2 + 0.45, -CAR_W / 2 + 0.3, 0.5, CAR_W - 0.6, 0.12); ctx.fill();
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
        tm.v.textContent = S.v.toFixed(1);
        tm.gear.textContent = S.phase === 'TRACK' ? (S.dir > 0 ? 'D' : 'R') : 'P';
        tm.nodes.textContent = S.phase === 'SCAN' ? 0 : S.phase === 'SEARCH' ? Math.floor(S.tree.length * Math.min(1, S.phaseT / 1.8)) : S.tree.length;
    }

    /* ---- loop ---- */
    var seed = 7 + Math.floor(Math.random() * 1000), last = 0, running = false, visible = true;
    var DUR = { SCAN: 1.5, SEARCH: 2.0, PLAN: 0.8, PARKED: 2.4 };
    var TIME_SCALE = 1.5;

    function newLayout() { seed++; layout = randomLayout(seed); S = buildScenario(layout.target); }
    function next(p) { S.phase = p; S.phaseT = 0; }

    function step(dt) {
        S.phaseT += dt; S.sweep += dt * 2.2;
        if (S.flash) S.flash.t -= dt;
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
        else if (S.phase === 'PARKED' && S.phaseT > DUR.PARKED) newLayout();
    }

    function frame(t) {
        if (!running) return;
        var dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
        step(dt); draw(); telemetry();
        requestAnimationFrame(frame);
    }
    function start() { if (running || reduceMotion) return; running = true; last = 0; requestAnimationFrame(frame); }
    function stop() { running = false; }
    function staticFrame() { S.s = S.path.len; S.phase = 'PARKED'; S.phaseT = 0; draw(); telemetry(true); }

    /* ---- interaction: click a bay in the top row to re-plan ---- */
    function slotFromEvent(e) {
        var rect = canvas.getBoundingClientRect();
        var x = (e.clientX - rect.left) / rect.width * W, y = (e.clientY - rect.top) / rect.height * H;
        if (y < TOP_Y0 || y > TOP_Y1 + 0.4) return -1;
        var i = Math.floor((x - SLOT_X0) / SLOT_W);
        return i >= 0 && i < SLOTS ? i : -1;
    }
    canvas.addEventListener('click', function (e) {
        var i = slotFromEvent(e);
        if (i < 0) return;
        if (i > MAX_TARGET) {
            S.flash = { text: 'NO FEASIBLE PATH', x: slotX(i) - 2, t: 1.6 };
            if (!running) draw();
            return;
        }
        // A car parked there pulls out; the planner re-plans from the start pose.
        layout.top[i] = null;
        S = buildScenario(i, true);
        if (reduceMotion) staticFrame();
    });
    canvas.addEventListener('mousemove', function (e) {
        var i = slotFromEvent(e);
        if (i !== hoverSlot) { hoverSlot = i; canvas.style.cursor = i >= 0 ? (i <= MAX_TARGET ? 'pointer' : 'not-allowed') : ''; if (!running) draw(); }
    });
    canvas.addEventListener('mouseleave', function () { hoverSlot = -1; canvas.style.cursor = ''; if (!running) draw(); });

    var newBtn = document.getElementById('sim-new');
    if (newBtn) newBtn.addEventListener('click', function () { newLayout(); if (reduceMotion) staticFrame(); });

    document.addEventListener('themechange', function () { readColors(); if (!running) draw(); });

    layout = randomLayout(seed);
    S = buildScenario(layout.target);
    resize();
    if (reduceMotion) staticFrame(); else start();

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

/* ---------- project videos: play muted while on screen, unless the visitor prefers reduced motion ---------- */
(function () {
    'use strict';
    var vids = document.querySelectorAll('video[data-autoplay]');
    if (!vids.length) return;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
        vids.forEach(function (v) { v.controls = true; v.loop = false; });
        return;
    }
    var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
            var v = en.target;
            v._inview = en.isIntersecting;
            if (en.isIntersecting && !v._userPaused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
            else if (!en.isIntersecting && !v.paused) { v._autoPause = true; v.pause(); }
        });
    }, { threshold: 0.35 });
    vids.forEach(function (v) {
        v.muted = true;
        // a pause from the controls while on screen sticks; our own pauses (scrolled away, tab hidden) don't
        v.addEventListener('pause', function () {
            if (v._autoPause || document.hidden || !v._inview) { v._autoPause = false; return; }
            v._userPaused = true;
        });
        v.addEventListener('play', function () { v._userPaused = false; });
        obs.observe(v);
    });
})();

/* ---------- animated schematics (SMIL): pause off screen; freeze on a still frame for reduced motion ---------- */
(function () {
    'use strict';
    var svgs = Array.prototype.filter.call(document.querySelectorAll('svg[data-still]'), function (s) { return typeof s.pauseAnimations === 'function'; });
    if (!svgs.length) return;
    var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    function still(s) { s.pauseAnimations(); s.setCurrentTime(parseFloat(s.getAttribute('data-still')) || 0); }
    if (mq.matches || !('IntersectionObserver' in window)) { svgs.forEach(still); return; }
    var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) en.target.unpauseAnimations(); else en.target.pauseAnimations(); });
    });
    svgs.forEach(function (s) { obs.observe(s); });
    mq.addEventListener && mq.addEventListener('change', function (e) { if (e.matches) { obs.disconnect(); svgs.forEach(still); } });
})();
