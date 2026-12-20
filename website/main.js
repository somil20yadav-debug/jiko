// JIKO journey — Lenis + GSAP ScrollTrigger master timeline.
// Scroll is the camera; DOM type lives in the world. Idle life is CSS +
// scene clocks, additive under scroll.
(function () {
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var countdownEl = document.getElementById('countdown');
    var sinceEl = document.getElementById('since');
    var ringFill = document.getElementById('hr-fill');
    // ---- Honest 36s counter: 871,000/year (WHO 2025) ≈ 1 per 36s ----
    var arrivedAt = Date.now();
    var counter = { elapsed: 0, last: 0, active: false, value: 36, since: 0, started: false };
    window.__jikoCounter = counter;
    function counterTick(now) {
        if (counter.active && !document.hidden && !reduced) {
            if (counter.last)
                counter.elapsed += (now - counter.last) / 1000;
            var cycle = counter.elapsed % 36;
            var value = 36 - Math.floor(cycle);
            if (value !== counter.value) {
                counter.value = value;
                if (countdownEl)
                    countdownEl.textContent = String(value);
                if (window.__jikoScene)
                    window.__jikoScene.pulseHeart();
            }
            var hereSecs = Math.floor((Date.now() - arrivedAt) / 1000);
            counter.since = Math.floor(hereSecs / 36);
            if (sinceEl)
                sinceEl.textContent = 'Since you arrived: ' +
                    Math.floor(hereSecs / 60) + 'm ' + ('0' + (hereSecs % 60)).slice(-2) + 's';
            if (ringFill)
                ringFill.style.strokeDashoffset = String(578 * (cycle / 36));
        }
        counter.last = now;
        requestAnimationFrame(counterTick);
    }
    requestAnimationFrame(counterTick);
    if (reduced) {
        counter.active = false;
        return;
    }
    if (!window.gsap || !window.ScrollTrigger) {
        document.body.classList.remove('js');
        return;
    }
    gsap.registerPlugin(ScrollTrigger);
    if (window.CustomEase) {
        gsap.registerPlugin(window.CustomEase);
        window.CustomEase.create('jiko', 'M0,0 C0.22,1 0.36,1 1,1');
    }
    var EASE = window.CustomEase ? 'jiko' : 'expo.out';
    // ---- Lenis smooth scroll on the GSAP ticker ----
    var lenis = null;
    if (window.Lenis) {
        lenis = new window.Lenis({ lerp: 0.065, duration: 1.3, smoothWheel: true, syncTouch: true, wheelMultiplier: 0.8, touchMultiplier: 1.0 });
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
        gsap.ticker.lagSmoothing(0);
        window.__jikoLenis = lenis;
    }
    var portal = document.getElementById('portal');
    var progress = 0, counted = false;
    function keyOp(keys, p) {
        var op = keys[keys.length - 1][1];
        for (var i = 1; i < keys.length; i++) {
            if (p <= keys[i][0]) {
                var t = (p - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
                t = t * t * (3 - 2 * t);
                op = keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * t;
                break;
            }
        }
        return op;
    }
    // Chat glimpse typing: starts when the moment arrives, resets if you leave.
    var glimpseStarted = false, glimpseTimers = [], typingPulse = 0;
    function glimpseReset() {
        glimpseTimers.forEach(function (t) { clearTimeout(t); });
        glimpseTimers = [];
        glimpseStarted = false;
        var y = document.getElementById('glimpse-you-text');
        var s = document.getElementById('glimpse-self-text');
        if (y)
            y.textContent = '';
        if (s)
            s.textContent = '';
    }
    function glimpseType() {
        glimpseStarted = true;
        var you = 'I feel so alone today', self = "I'm right here…";
        var yEl = document.getElementById('glimpse-you-text');
        var sEl = document.getElementById('glimpse-self-text');
        if (!yEl || !sEl)
            return;
        yEl.textContent = '';
        sEl.textContent = '';
        you.split('').forEach(function (ch, i) {
            glimpseTimers.push(window.setTimeout(function () { yEl.textContent += ch; typingPulse = 1; }, 350 + i * 58));
        });
        var replyAt = 350 + you.length * 58 + 650;
        self.split('').forEach(function (ch, i) {
            glimpseTimers.push(window.setTimeout(function () { sEl.textContent += ch; typingPulse = 1.4; }, replyAt + i * 82));
        });
    }
    function onProgress(p, velocity) {
        progress = p;
        if (window.__jikoScene) {
            window.__jikoScene.setProgress(p);
            window.__jikoScene.setVelocity(Math.max(-1, Math.min(1, velocity / 2600)));
        }
        const railFill = document.getElementById('rail-fill');
        if (railFill)
            railFill.style.height = (p * 100).toFixed(1) + '%';
        const phoneFill = document.getElementById('phone-progress-fill');
        if (phoneFill)
            phoneFill.style.width = (p * 100).toFixed(1) + '%';
        const chapters = [[0, '01', 'the name'], [0.05, '02', 'first breath'], [0.155, '03', 'four ages'], [0.40, '04', 'the desert'], [0.47, '05', 'the roots'], [0.635, '06', 'whose voice'], [0.80, '07', 'reflection'], [0.86, '08', 'the clearing'], [0.932, '09', 'dawn']];
        let ch = chapters[0];
        for (const c of chapters)
            if (p >= c[0])
                ch = c;
        const rn = document.getElementById('rail-num'), rname = document.getElementById('rail-name');
        if (rn && rn.textContent !== ch[1])
            rn.textContent = ch[1];
        if (rname && rname.textContent !== ch[2])
            rname.textContent = ch[2];
        counter.active = p > 0.578 && p < 0.638;
        if (counter.active && !counter.started) { // count pehli baar dikhe to 36 se
            counter.started = true;
            counter.elapsed = 0;
            counter.value = 36;
            if (countdownEl)
                countdownEl.textContent = '36';
        }
        // Original tree artwork: fades/pans through the journey, king of the hero.
        var treeEl = document.getElementById('tree-hero');
        if (treeEl) {
            var keys = [[0, 0], [0.04, 0.25], [0.075, 0.97], [0.16, 0.97], [0.33, 0.82], [0.385, 0.35], [0.41, 0.05], [0.63, 0.05], [0.68, 0.72], [0.80, 0.92], [0.88, 0.96], [0.94, 0.8], [1, 0.88]];
            var op = keys[keys.length - 1][1];
            for (var ki = 1; ki < keys.length; ki++) {
                if (p <= keys[ki][0]) {
                    var kt = (p - keys[ki - 1][0]) / (keys[ki][0] - keys[ki - 1][0]);
                    kt = kt * kt * (3 - 2 * kt);
                    op = keys[ki - 1][1] + (keys[ki][1] - keys[ki - 1][1]) * kt;
                    break;
                }
            }
            var phone = innerWidth <= 768;
            var scale = phone ? 1.16 + p * 0.05 : 1.02 + p * 0.06;
            treeEl.style.opacity = String(op);
            treeEl.style.transform = 'scale(' + scale + ')';
            if (!phone) { // camera pan: 68% -> 58% -> 72%
                var posX = p < 0.5 ? 68 - 20 * p : 44 + 28 * p;
                treeEl.style.objectPosition = posX.toFixed(1) + '% 50%';
            }
        }
        var ringsEl = document.getElementById('rings-overlay');
        if (ringsEl) {
            var rk = [[0, 0], [0.06, 0.6], [0.1, 0.9], [0.33, 0.55], [0.385, 0.15], [0.41, 0], [0.80, 0], [0.83, 0.5], [0.855, 0], [1, 0]];
            var rop = rk[rk.length - 1][1];
            for (var rki = 1; rki < rk.length; rki++) {
                if (p <= rk[rki][0]) {
                    var rt = (p - rk[rki - 1][0]) / (rk[rki][0] - rk[rki - 1][0]);
                    rt = rt * rt * (3 - 2 * rt);
                    rop = rk[rki - 1][1] + (rk[rki][1] - rk[rki - 1][1]) * rt;
                    break;
                }
            }
            ringsEl.style.opacity = String(rop * 0.18);
            ringsEl.style.transform = 'translate(-50%,-50%) scale(' + (1 + p * 0.05) + ')';
        }
        // Voice wave: apni awaaz ke saath hi aati hai — thande generic pal mein nahi.
        var waveEl = document.getElementById('voice-wave');
        if (waveEl)
            waveEl.style.opacity = String(keyOp([[0, 0], [0.745, 0], [0.765, 0.35], [0.80, 0.35], [0.82, 0], [1, 0]], p));
        // Dawn: morning light rises only for the peak-end.
        var dawnEl = document.getElementById('dawn');
        if (dawnEl)
            dawnEl.style.opacity = String(Math.max(0, Math.min(1, (p - 0.915) / 0.06)) * 0.55);
        if (p > 0.765 && p < 0.805 && !glimpseStarted)
            glimpseType();
        if (p < 0.75 && glimpseStarted)
            glimpseReset();
        var portalLive = p > 0.862 && p < 0.935;
        if (portal)
            portal.tabIndex = portalLive ? 0 : -1;
        document.querySelectorAll('.scene').forEach(function (s) {
            var n = Number(s.dataset.scene);
            var live = (n === 7 && portalLive) || (n === 8 && p >= 0.935);
            s.classList.toggle('live', live);
        });
        if (!counted && p > 0.498) {
            counted = true;
            var el = document.getElementById('stat-deaths');
            var obj = { v: 0 };
            gsap.to(obj, {
                v: 871000, duration: 1.7, ease: EASE,
                onUpdate: function () { if (el)
                    el.textContent = Math.round(obj.v).toLocaleString('en-US'); }
            });
        }
        if (p < 0.46)
            counted = false;
        // scroll-velocity wind on display type (max 2deg, settles fast)
        var skew = Math.max(-1.4, Math.min(1.4, velocity / 1100));
        gsap.to('.display,.question,.cold-1,.stat-num', { skewX: skew, duration: 0.6, ease: EASE, overwrite: 'auto' });
    }
    // ---- Initial states ----
    gsap.set('.scene', { autoAlpha: 0 });
    gsap.set('.s0', { autoAlpha: 1 });
    gsap.set('.line-in', { yPercent: 115 });
    gsap.set('.whisper,.mono-note', { autoAlpha: 0, y: 26 });
    gsap.set('.qline,.question,.thesis,.stat,.heartbeat', { autoAlpha: 0, y: 34, filter: 'blur(8px)' });
    gsap.set('.anchor-word', { autoAlpha: 0, scale: 0.82 });
    gsap.set('.cold-1,.cold-2', { autoAlpha: 0, y: 30 });
    gsap.set('.product-line,.reflection-line', { autoAlpha: 0, y: 36 });
    gsap.set('.portal,.privacy-line', { autoAlpha: 0, scale: 0.9 });
    gsap.set('.chat-glimpse,.trust-steps', { autoAlpha: 0, y: 30, filter: 'blur(6px)' });
    gsap.set('.chorus', { autoAlpha: 0 });
    gsap.set('.chorus-label,.chorus-line', { autoAlpha: 0, y: 18 });
    gsap.set('.s8 > *', { autoAlpha: 0, y: 40 });
    gsap.set('.brand', { autoAlpha: 0 });
    gsap.set('.qpara', { yPercent: -50, y: function () { return innerHeight * 0.16; } });
    var tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
            trigger: '.scroll-space', start: 'top top', end: 'bottom bottom',
            scrub: 0.9,
            onUpdate: function (self) { onProgress(self.progress, self.getVelocity()); }
        }
    });
    function show(sel, at, dur) {
        tl.to(sel, { autoAlpha: 1, y: 0, filter: 'blur(0px)', scale: 1, duration: dur || 1.6, ease: EASE }, at);
    }
    function hide(sel, at, dur) {
        tl.to(sel, { autoAlpha: 0, y: -36, filter: 'blur(8px)', duration: dur || 1.4, ease: EASE }, at);
    }
    function sceneIn(sel, at) { tl.to(sel, { autoAlpha: 1, duration: 0.8 }, at); }
    function sceneOut(sel, at) { tl.to(sel, { autoAlpha: 0, duration: 0.8 }, at); }
    // Scene 0: letters separate, camera through the O (scale 2.2, fade 40% se)
    tl.to('.opening-word span', { x: function (i) { return (i - 1.5) * 13 + 'vw'; }, duration: 3.0, ease: EASE }, 0.8)
        .to('.opening-word', { scale: 2.2, duration: 3.2, ease: EASE }, 1.0)
        .to('.opening-word', { autoAlpha: 0, duration: 1.9, ease: EASE }, 2.3)
        .to('.opening-kanji,.hairline,.scroll-hint', { autoAlpha: 0, y: 20, duration: 1.4 }, 1.0);
    sceneOut('.s0', 4.6);
    // Scene 1: first breath
    sceneIn('.s1', 4.4);
    tl.to('.line-in', { yPercent: 0, duration: 2.0, ease: EASE, stagger: 0.45 }, 5.2)
        .to('.whisper', { autoAlpha: 1, y: 0, duration: 1.6, ease: EASE }, 7.6)
        .to('.mono-note', { autoAlpha: 1, y: 0, duration: 1.4, ease: EASE }, 8.1)
        .to('.tree-hint', { opacity: 0.85, duration: 1.6, ease: EASE }, 9.2)
        .to('.brand', { autoAlpha: 1, duration: 1.4 }, 7);
    tl.to('.s1-copy', { autoAlpha: 0, y: -60, scale: 1.05, filter: 'blur(6px)', duration: 1.8, ease: EASE }, 13.2);
    sceneOut('.s1', 14.8);
    // Scene 2: four ages — para banta hai, purani line dim floor 0.62, kabhi gayab nahi
    sceneIn('.s2', 14.6);
    var ageAt = [15.6, 19.2, 22.8, 26.4];
    gsap.set('.qbead', { scale: 0.65 });
    tl.to('.qthread-fill', { scaleY: 1, duration: 12.5, ease: 'none' }, 15.6);
    ageAt.forEach(function (at, i) {
        show('.qline[data-age="' + i + '"]', at, 1.8);
        tl.to('.qbead[data-bead="' + i + '"]', {
            scale: 1, backgroundColor: '#f2b24a',
            boxShadow: '0 0 16px 4px rgba(242,178,74,.75)', duration: 1.6, ease: EASE
        }, at + 0.4);
        if (i > 0)
            tl.to('.qline[data-age="' + (i - 1) + '"]', { opacity: 0.74, duration: 1.4, ease: EASE }, at);
    });
    tl.to('.qpara', { y: 0, duration: 12.5, ease: 'none' }, 15.6); // pehle center, phir upar slide
    [0.62, 0.72, 0.85, 1].forEach(function (op, i) {
        tl.to('.qline[data-age="' + i + '"]', { opacity: op, duration: 1.6, ease: EASE }, 28.6);
    }); // full para hold 28.6-33
    tl.to('.qpara,.qthread,.qglow,.qflies', { autoAlpha: 0, y: -40, filter: 'blur(7px)', duration: 1.4, ease: EASE }, 33.0);
    show('.question', 33.6, 1.8); // overlap: khaali frame zero (35.5% par question full)
    tl.fromTo('.question', { scale: 0.94 }, { scale: 1.02, duration: 4.5, ease: 'none' }, 33.8);
    hide('.question', 38.6, 1.2);
    sceneOut('.s2', 39.6);
    // Scene 3: connected desert — ped 0.05, rings band, thanda text
    sceneIn('.s3', 39.8);
    show('.cold-1', 40.2, 1.6);
    show('.cold-2', 42.0, 1.6);
    hide('.cold-1,.cold-2', 45.4, 1.2);
    sceneOut('.s3', 46.4);
    // Scene 4: roots — purana stat pura fade-out, phir naya (bhoot nahi)
    sceneIn('.s4', 46.6);
    [47.0, 49.6, 52.2, 54.8].forEach(function (at, i) {
        show('.stat[data-stat="' + i + '"]', at, 0.9);
        hide('.stat[data-stat="' + i + '"]', at + 2.0, 0.6);
    });
    show('.heartbeat', 57.6, 1.4);
    hide('.heartbeat', 63.0, 1.2);
    sceneOut('.s4', 64.0);
    // Scene 5: whose voice — pehle generic awaaz saaf aaye, ruke, padhi jaye,
    // phir dheere ghule; uske baad hi apni garam awaaz. Dono pal alag rukein.
    sceneIn('.s5', 63.8);
    tl.to('.chorus', { autoAlpha: 1, duration: 1.0, ease: EASE }, 64.0)
        .to('.chorus-label', { autoAlpha: 1, y: 0, duration: 0.8, ease: EASE }, 64.2)
        .to('.chorus-line', { autoAlpha: 1, y: 0, duration: 0.8, ease: EASE, stagger: 0.35 }, 64.4);
    // chorus poora tika 65.9–68.4 (padhne ka poora samay), phir ghulta hai
    tl.to('.chorus', { autoAlpha: 0, y: -26, filter: 'blur(6px)', duration: 1.2, ease: EASE }, 68.4);
    show('.t1', 70.0, 0.9);
    hide('.t1', 72.3, 0.7);
    show('.t2', 72.5, 0.9);
    hide('.t2', 74.8, 0.7);
    show('.t3', 75.0, 0.9);
    hide('.t3', 77.3, 0.7);
    show('.chat-glimpse', 77.6, 1.0);
    hide('.chat-glimpse', 80.0, 0.9);
    sceneOut('.s5', 80.7);
    // Scene 6: reflection — sirf shabdon ka pal, insaan nahi (ped hero hai)
    sceneIn('.s6', 80.5);
    show('.product-line', 81.0, 1.5);
    show('.reflection-line', 82.6, 1.6);
    hide('.product-line,.reflection-line', 85.4, 1.2);
    sceneOut('.s6', 86.4);
    // Scene 7: clearing — Try Demo only here
    sceneIn('.s7', 86.2);
    show('.trust-steps', 86.5, 1.4);
    tl.to('.portal', { autoAlpha: 1, scale: 1, duration: 1.8, ease: EASE }, 87.0)
        .to('.privacy-line', { autoAlpha: 1, y: 0, duration: 1.5, ease: EASE }, 88.2);
    tl.to('.portal,.privacy-line,.trust-steps', { autoAlpha: 0, y: -50, scale: 0.94, duration: 1.3, ease: EASE }, 91.8);
    sceneOut('.s7', 92.9);
    tl.to('.brand', { autoAlpha: 0, duration: 1.0 }, 92.4);
    // Scene 8: footer uncovered
    sceneIn('.s8', 92.7);
    tl.to('.s8 > *', { autoAlpha: 1, y: 0, duration: 1.6, ease: EASE, stagger: 0.3 }, 93.0);
    tl.to('.footer-word', { scale: 1.04, duration: 6.0, ease: 'none' }, 93.4);
    tl.to({}, { duration: 0.6 }, 99.4); // dawn settle
    onProgress(0, 0);
    // ---- Cursor light: weighted firefly, gathers, magnetic portal ----
    var cursor = document.getElementById('cursor-light');
    var tx = innerWidth / 2, ty = innerHeight / 2, cx = tx, cy = ty, moved = false;
    var proxEls = [];
    document.querySelectorAll('.opening-word span,.anchor-word').forEach(function (el) {
        proxEls.push(el);
    });
    var lastMoveAt = 0;
    function onMove(x, y) {
        tx = x;
        ty = y;
        moved = true;
        lastMoveAt = performance.now();
        var hint = document.getElementById('tree-hint');
        if (hint)
            hint.classList.add('gone');
        if (cursor)
            cursor.style.opacity = '1';
        if (window.__jikoScene) {
            window.__jikoScene.setPointer((x / innerWidth) * 2 - 1, (y / innerHeight) * 2 - 1, true);
        }
        // type leans toward the light
        proxEls.forEach(function (el) {
            var r = el.getBoundingClientRect();
            if (!r.width)
                return;
            var d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
            var k = Math.max(0, 1 - d / 260);
            el.style.fontWeight = String(Math.round(340 + k * 160));
            el.style.textShadow = k > 0.05
                ? '0 0 ' + (30 + k * 50) + 'px rgba(111,242,182,' + (0.15 + k * 0.45) + ')' : '';
        });
        // magnetic portal
        if (portal && progress > 0.862 && progress < 0.935) {
            var pr = portal.getBoundingClientRect();
            var dx = x - (pr.left + pr.width / 2), dy = y - (pr.top + pr.height / 2);
            var dist = Math.hypot(dx, dy);
            var pull = dist < pr.width * 0.95 ? 0.06 : 0;
            gsap.to(portal, { x: dx * pull, y: dy * pull, duration: 0.7, ease: EASE, overwrite: 'auto' });
            if (cursor)
                cursor.classList.toggle('grown', dist < pr.width / 2);
        }
        else if (cursor)
            cursor.classList.remove('grown');
    }
    window.addEventListener('mousemove', function (e) { onMove(e.clientX, e.clientY); }, { passive: true });
    window.addEventListener('touchmove', function (e) {
        if (e.touches[0])
            onMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    // ---- Ped tumhe mehsoos karta hai: chhupi roshni pointer ke paas jaagti hai.
    // Ruke rehne par phailti hai, tez ghumao to simat jati hai. Bina touch ke
    // roshni khud canopy mein dheere ghoomti hai (phone par bhi pal jeeta hai).
    var glowEl = document.getElementById('tree-glow');
    // Kai bhasha wala pal: cursor/ungli jis line ke paas jaye woh zoom
    // hokar saaf, baaki halki. Bina chhue ek adrishya roshni khud
    // ghoomti hai taaki lines baari-baari jaagein — screen jeeti lage.
    var langEls = [];
    document.querySelectorAll('.lang-line').forEach(function (el) {
        langEls.push(el);
    });
    var langZoom = langEls.map(function () { return 0; });
    window.__jikoLang = { maxZoom: 1, nearest: '' };
    var gx = innerWidth * 0.68, gy = innerHeight * 0.42, gr = 190, gOp = 0;
    window.__jikoGlow = { x: gx, y: gy, r: gr, opacity: 0 };
    (function cursorLoop(now) {
        cx += (tx - cx) * 0.12;
        cy += (ty - cy) * 0.12;
        if (cursor && moved) {
            var speed = Math.hypot(tx - cx, ty - cy);
            var stretch = 1 + Math.min(2.2, speed / 26);
            var ang = Math.atan2(ty - cy, tx - cx);
            cursor.style.transform = 'translate(' + cx + 'px,' + cy + 'px) rotate(' + ang + 'rad) scaleX(' + stretch + ')';
        }
        if (glowEl && !document.hidden) {
            var phone = innerWidth <= 768;
            var stillFor = moved ? now - lastMoveAt : 99999;
            var targetX, targetY, targetR;
            if (!moved || stillFor > 5000) {
                // khud ghoomti roshni — canopy ke andar saans jaisi chaal
                var t = now / 1000;
                targetX = innerWidth * (phone ? 0.5 : 0.66) + Math.sin(t * 0.21) * innerWidth * 0.16;
                targetY = innerHeight * 0.40 + Math.sin(t * 0.16 + 1.4) * innerHeight * 0.15;
                targetR = phone ? 210 : 300;
            }
            else {
                targetX = tx;
                targetY = ty;
                var spd = Math.hypot(tx - gx, ty - gy);
                // ruko to phailo, tez ghumao to simto
                targetR = stillFor > 700 ? (phone ? 250 : 360)
                    : Math.max(phone ? 120 : 150, (phone ? 230 : 320) - spd * 1.1);
            }
            gx += (targetX - gx) * 0.085;
            gy += (targetY - gy) * 0.085;
            gr += (targetR - gr) * 0.055;
            // roshni sirf wahan jahan ped hai — desert/roots mein band
            var wantOp = keyOp([[0, 0], [0.05, 0.85], [0.38, 0.85], [0.42, 0], [0.64, 0],
                [0.68, 0.8], [0.92, 0.8], [0.96, 0.35], [1, 0.35]], progress);
            gOp += (wantOp - gOp) * 0.07;
            glowEl.style.opacity = gOp.toFixed(3);
            glowEl.style.setProperty('--glow-x', gx.toFixed(1) + 'px');
            glowEl.style.setProperty('--glow-y', gy.toFixed(1) + 'px');
            glowEl.style.setProperty('--glow-r', gr.toFixed(1) + 'px');
            var glowState = window.__jikoGlow;
            glowState.x = gx;
            glowState.y = gy;
            glowState.r = gr;
            glowState.opacity = gOp;
        }
        if (langEls.length && !document.hidden && progress > 0.755 && progress < 0.82) {
            var lt = now / 1000;
            var stillL = moved ? now - lastMoveAt : 99999;
            var px = tx, py = ty;
            if (!moved || stillL > 4500) {
                // khud ghoomti roshni: kinare wali lines ke paas se guzarti hai
                px = innerWidth * (0.5 + Math.cos(lt * 0.3) * 0.40);
                py = innerHeight * (0.5 + Math.sin(lt * 0.3) * 0.42);
            }
            var reach = Math.max(210, Math.min(innerWidth, innerHeight) * 0.44);
            var bestZoom = 1, bestLang = '';
            langEls.forEach(function (el, i) {
                var r = el.getBoundingClientRect();
                if (!r.width) {
                    langZoom[i] = 0;
                    return;
                }
                var d = Math.hypot(px - (r.left + r.width / 2), py - (r.top + r.height / 2));
                var k = Math.max(0, 1 - d / reach);
                k = k * k * (3 - 2 * k);
                langZoom[i] += (k - langZoom[i]) * 0.16;
                var z = langZoom[i];
                el.style.setProperty('--zoom', (1 + z * 0.7).toFixed(3));
                el.style.setProperty('--lop', (0.52 + z * 0.48).toFixed(3));
                el.style.setProperty('--lblur', ((1 - z) * 0.75).toFixed(2) + 'px');
                el.style.zIndex = z > 0.45 ? '3' : '1';
                if (1 + z * 0.7 > bestZoom) {
                    bestZoom = 1 + z * 0.7;
                    bestLang = el.getAttribute('lang') || 'hinglish';
                }
            });
            var langState = window.__jikoLang;
            langState.maxZoom = bestZoom;
            langState.nearest = bestLang;
        }
        requestAnimationFrame(cursorLoop);
    })(performance.now());
    // ---- Pool ripple: autonomous + cursor-fed ----
    var turb = document.getElementById('ripple-turb');
    var disp = document.getElementById('ripple-disp');
    (function rippleLoop(now) {
        if (turb && disp && progress > 0.80 && progress < 0.87 && !document.hidden) {
            var t = now / 1000;
            turb.setAttribute('baseFrequency', (0.011 + Math.sin(t * 0.6) * 0.003).toFixed(4) + ' ' + (0.085 + Math.cos(t * 0.45) * 0.02).toFixed(4));
            disp.setAttribute('scale', String(3.6 + Math.sin(t * 0.9) * 1.4));
        }
        requestAnimationFrame(rippleLoop);
    })(0);
    // ---- Voice wave: one precise sine, breathing amplitude, no jitter ----
    var waveMain = document.getElementById('wave-main');
    var waveEcho = document.getElementById('wave-echo');
    (function waveLoop(now) {
        if (waveMain && waveEcho && !document.hidden &&
            (progress > 0.63 && progress < 0.83)) {
            var t = now / 1000;
            typingPulse *= 0.965;
            var breath = 0.62 + 0.38 * Math.sin(t * (Math.PI * 2 / 5.2)) + typingPulse * 0.55;
            var dMain = '', dEcho = '';
            for (var i = 0; i <= 72; i++) {
                var x = (i / 72) * 1200;
                var env = Math.sin((i / 72) * Math.PI); // soft ends
                var y = 150 + Math.sin(i * 0.3 - t * 1.7) * 23 * env * breath
                    + Math.sin(i * 0.13 - t * 0.8) * 11 * env;
                var y2 = 150 + Math.sin(i * 0.3 - t * 1.7 + 1.1) * 29 * env * breath;
                dMain += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
                dEcho += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y2.toFixed(1);
            }
            waveMain.setAttribute('d', dMain);
            waveEcho.setAttribute('d', dEcho);
        }
        requestAnimationFrame(waveLoop);
    })(0);
    // Portal expands into the demo (shared-element feel, same world)
    if (portal)
        portal.addEventListener('click', function () {
            gsap.fromTo('#demo-overlay .demo-inner', { scale: 0.86, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.9, ease: EASE, delay: 0.12 });
            if (lenis)
                lenis.stop();
        });
    document.querySelectorAll('[data-open-demo]').forEach(function (b) {
        b.addEventListener('click', function () { if (lenis)
            lenis.stop(); });
    });
    document.querySelectorAll('.overlay-close').forEach(function (b) {
        b.addEventListener('click', function () { if (lenis)
            lenis.start(); });
    });
    window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && lenis)
            lenis.start();
    });
})();
