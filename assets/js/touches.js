/* Small motion touches for the portfolio.
   - Path-planner page map: on wide screens a parking "lane" on the right edge shows each section as a bay.
     Clicking a bay or a nav link plans a path, the car drives it and the page scrolls with it.
   - Section labels type themselves out the first time they come into view.
   - Figures in project facts and results count up once.
   - Project cards tilt slightly toward the cursor.
   Everything here is skipped when the visitor prefers reduced motion. */
(function () {
    'use strict';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;

    var root = document.documentElement;
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

    // Animations still running when the visitor prints are finished at once, so paper never shows a half-typed label or a half-counted figure.
    var finishers = [];
    window.addEventListener('beforeprint', function () { finishers.splice(0).forEach(function (f) { f(); }); });

    /* ---------- section labels type out ---------- */
    var typeObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
            if (!en.isIntersecting) return;
            typeObs.unobserve(en.target);
            typeOut(en.target);
        });
    }, { rootMargin: '0px 0px -10% 0px' });

    function typeOut(el) {
        var full = el.textContent, i = 0;
        el.setAttribute('aria-label', full);
        el.classList.add('is-typing');
        var shown = document.createElement('span'), caret = document.createElement('span'), ghost = document.createElement('span');
        caret.className = 'type-caret'; ghost.className = 'type-ghost';
        shown.setAttribute('aria-hidden', 'true'); ghost.setAttribute('aria-hidden', 'true'); caret.setAttribute('aria-hidden', 'true');
        ghost.textContent = full;
        el.textContent = '';
        el.append(shown, caret, ghost);
        var step = Math.max(18, Math.min(38, 700 / full.length)), stopped = false;
        function done() { stopped = true; el.textContent = full; el.removeAttribute('aria-label'); el.classList.remove('is-typing'); }
        finishers.push(done);
        (function tick() {
            if (stopped) return;
            i++;
            shown.textContent = full.slice(0, i);
            ghost.textContent = full.slice(i);
            if (i < full.length) setTimeout(tick, step);
            else setTimeout(function () { if (!stopped) done(); }, 900);
        })();
    }
    document.querySelectorAll('.section-index').forEach(function (el) { typeObs.observe(el); });

    /* ---------- figures count up ---------- */
    var NUM = /(\d+(?:\.\d+)?)/;
    var countObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
            if (!en.isIntersecting) return;
            countObs.unobserve(en.target);
            countUp(en.target);
        });
    }, { rootMargin: '0px 0px -10% 0px' });

    function countUp(el) {
        var text = el.textContent, m = text.match(NUM);
        if (!m) return;
        var target = parseFloat(m[1]), dec = (m[1].split('.')[1] || '').length;
        var pre = text.slice(0, m.index), post = text.slice(m.index + m[1].length);
        el.setAttribute('aria-label', text);
        var t0 = performance.now(), dur = 1100, stopped = false;
        function done() { stopped = true; el.textContent = text; el.removeAttribute('aria-label'); }
        finishers.push(done);
        (function frame(now) {
            if (stopped) return;
            var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
            el.textContent = pre + (target * e).toFixed(dec) + post;
            if (p < 1) requestAnimationFrame(frame);
            else done();
        })(t0);
    }
    document.querySelectorAll('.facts dd, .result strong').forEach(function (el) {
        var m = el.textContent.match(NUM);
        // skip years, and numbers inside names (e.g. "SIM900A"): only count a figure that leads the text
        if (m && m.index <= 2 && !/^(19|20)\d\d$/.test(m[1])) countObs.observe(el);
    });

    /* ---------- cards tilt toward the cursor ---------- */
    function tilt(card, max) {
        card.addEventListener('pointermove', function (e) {
            if (!finePointer.matches) return;
            var r = card.getBoundingClientRect();
            var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
            card.style.transition = 'transform .12s ease-out, border-color .2s';
            card.style.transform = 'perspective(1000px) rotateX(' + (-y * max).toFixed(2) + 'deg) rotateY(' + (x * max).toFixed(2) + 'deg)';
        });
        card.addEventListener('pointerleave', function () {
            card.style.transition = 'transform .45s ease, border-color .2s';
            card.style.transform = '';
        });
    }
    document.querySelectorAll('.case').forEach(function (c) { tilt(c, 2); });
    document.querySelectorAll('.mini').forEach(function (c) { tilt(c, 6); });

    /* ---------- path-planner page map (home page, wide screens) ---------- */
    var sections = Array.prototype.slice.call(document.querySelectorAll('main > section[id]'));
    if (sections.length < 3 || !document.querySelector('.hero')) return;

    var NS = 'http://www.w3.org/2000/svg';
    var rail = document.createElement('div');
    rail.className = 'pagemap';
    rail.setAttribute('aria-hidden', 'true');
    var svg = document.createElementNS(NS, 'svg');
    rail.appendChild(svg);
    document.body.appendChild(rail);

    var LANE_X = 34, BAY_W = 22, BAY_H = 26, W = 52;
    var mk = function (tag, attrs, parent) {
        var el = document.createElementNS(NS, tag);
        for (var k in attrs) el.setAttribute(k, attrs[k]);
        (parent || svg).appendChild(el);
        return el;
    };
    var lane = mk('line', { class: 'pm-lane' });
    var path = mk('path', { class: 'pm-path' });
    var bays = sections.map(function (s) {
        var g = mk('g', { class: 'pm-bay' });
        var r = mk('rect', { width: BAY_W, height: BAY_H, rx: 2 }, g);
        var label = s.id === 'top' ? 'Top' : (document.querySelector('.site-nav a[href="#' + s.id + '"]') || {}).textContent || s.id;
        var t = mk('text', { class: 'pm-label' }, g);
        t.textContent = label;
        g.addEventListener('click', function () { go(s); });
        return { s: s, g: g, r: r, t: t, y: 0 };
    });
    var car = mk('g', { class: 'pm-car' });
    mk('rect', { x: -5, y: -9, width: 10, height: 18, rx: 3 }, car);
    mk('rect', { class: 'pm-glass', x: -3.5, y: -6, width: 7, height: 4, rx: 1 }, car);

    var H = 0, top0 = 0, driving = null, parked = null;

    function docRange() { return Math.max(1, root.scrollHeight - window.innerHeight); }
    function yFor(scrollY) { return top0 + (H - 2 * top0) * Math.min(1, Math.max(0, scrollY / docRange())); }
    function scrollFor(s) {
        var pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 80;
        return Math.min(docRange(), Math.max(0, s.getBoundingClientRect().top + window.scrollY - (s.id === 'top' ? 0 : pad)));
    }

    function layout() {
        H = rail.clientHeight; top0 = 18;
        svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
        lane.setAttribute('x1', LANE_X); lane.setAttribute('x2', LANE_X);
        lane.setAttribute('y1', 4); lane.setAttribute('y2', H - 4);
        bays.forEach(function (b) {
            b.y = yFor(scrollFor(b.s));
            b.r.setAttribute('x', 2); b.r.setAttribute('y', b.y - BAY_H / 2);
            b.t.setAttribute('x', -6); b.t.setAttribute('y', b.y + 4);
        });
        placeCar();
    }

    function setCar(x, y, deg) { car.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + deg.toFixed(1) + ')'); }
    function placeCar() {
        if (driving) return;
        if (parked) { setCar(13, parked.y, 0); return; }
        setCar(LANE_X, yFor(window.scrollY), 0);
    }

    // A planned path: along the lane to just past the bay, then a reverse arc into it.
    function plan(y0, bay) {
        var dir = bay.y >= y0 ? 1 : -1, R = 16;
        var yTurn = bay.y + dir * R;
        var pts = parked ? [{ x: 13, y: y0, a: 90 }] : [], n = 0;
        var straight = Math.abs(yTurn - y0);
        for (n = 0; n <= 24; n++) pts.push({ x: LANE_X, y: y0 + dir * straight * n / 24, a: dir > 0 ? 180 : 0 });
        // quarter arc from the lane (heading along it) into the bay (heading sideways), driving in reverse
        var cx = LANE_X - R, cy = yTurn;
        for (n = 1; n <= 16; n++) {
            var t = n / 16, ang = t * Math.PI / 2;
            pts.push({ x: cx + R * Math.cos(ang), y: cy - dir * R * Math.sin(ang), a: (dir > 0 ? 180 : 0) - dir * 90 * t });
        }
        pts.push({ x: 13, y: bay.y, a: 90 });
        return pts;
    }

    function go(section, hash) {
        var bay = bays.filter(function (b) { return b.s === section; })[0];
        if (!bay) return;
        var startY = window.scrollY, endY = scrollFor(section);
        var from = parked ? parked.y : yFor(startY);
        var pts = plan(from, bay);
        path.setAttribute('d', 'M' + pts.map(function (p) { return p.x.toFixed(1) + ' ' + p.y.toFixed(1); }).join(' L'));
        rail.classList.add('is-planning');
        bays.forEach(function (b) { b.g.classList.toggle('is-target', b === bay); });
        parked = null;
        var dur = Math.min(1400, Math.max(650, Math.abs(endY - startY) * 0.35));
        var t0 = performance.now() + 220; // short "planning" pause so the path is seen first
        driving = true;
        root.style.scrollBehavior = 'auto';
        (function frame(now) {
            var p = Math.min(1, Math.max(0, (now - t0) / dur));
            var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            window.scrollTo(0, startY + (endY - startY) * e);
            var f = e * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i;
            var a = pts[i], b = pts[i + 1];
            setCar(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.a + (b.a - a.a) * k);
            if (p < 1) { requestAnimationFrame(frame); return; }
            driving = null; parked = bay;
            root.style.scrollBehavior = '';
            rail.classList.remove('is-planning');
            if (hash && history.replaceState) history.replaceState(null, '', hash);
            var focusTarget = section.querySelector('h1, h2');
            if (focusTarget) { focusTarget.setAttribute('tabindex', '-1'); focusTarget.focus({ preventScroll: true }); }
        })(performance.now());
    }

    function active() { return rail.offsetParent !== null; } // the map is hidden by CSS on small screens

    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href^="#"]');
        if (!a || !active() || e.metaKey || e.ctrlKey || e.shiftKey) return;
        var id = a.getAttribute('href').slice(1), s = id && document.getElementById(id);
        if (!s || sections.indexOf(s) < 0) return;
        e.preventDefault();
        go(s, '#' + id);
    });

    var userScroll = function () {
        if (driving) return;
        if (parked && Math.abs(window.scrollY - scrollFor(parked.s)) > 40) { parked = null; bays.forEach(function (b) { b.g.classList.remove('is-target'); }); }
        placeCar();
    };
    window.addEventListener('scroll', userScroll, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(layout).observe(document.body);
    window.addEventListener('resize', layout);
    window.addEventListener('load', layout);
    layout();
})();
