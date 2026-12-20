// JIKO demo chat + login overlay.
//
// Wiring (honest, no fake states):
// - Config comes from window.JIKO_CONFIG (website/config.js). If that
//   script tag is not on the page yet, demo.js loads config.js itself.
// - Each message first tries the brain/gateway: POST {apiBase}/v1/chat
//   with {message, history}, 4s timeout. A reply from there flips the
//   panel label to "Connected to local brain".
// - If the API is unreachable/errors, the original local rule-based
//   replies answer instead and the panel says "Demo — local replies".
// - Crisis messages always get the local Tele-MANAS 14416 reply
//   immediately, in both modes — never wait on a network for that.
// - Login: with Supabase config filled in, Google OAuth redirect;
//   empty config = demo state, said plainly. No fake login.
(function () {
    var demoOverlay = document.getElementById('demo-overlay');
    var loginOverlay = document.getElementById('login-overlay'); // may be absent (next-gen: no login wall)
    var log = document.getElementById('chat-log');
    var form = document.getElementById('chat-form');
    var input = document.getElementById('chat-input');
    var seeded = false;
    var history = []; // [{role:'user'|'self', text}] sent to the API
    var sampleDone = false;
    var styleProfile = null; // from Rust WASM stylometry, on-device only
    var sampleText = '';
    var DEFAULT_CONFIG = { apiBase: 'http://localhost:8080', supabaseUrl: '', supabaseAnonKey: '' };
    function config() {
        var c = window.JIKO_CONFIG || {};
        return {
            apiBase: (c.apiBase !== undefined ? c.apiBase : DEFAULT_CONFIG.apiBase).replace(/\/+$/, ''),
            supabaseUrl: (c.supabaseUrl || '').replace(/\/+$/, ''),
            supabaseAnonKey: c.supabaseAnonKey || ''
        };
    }
    // index.html may not include config.js yet — load it ourselves so the
    // config file is the single place values live. Harmless if it 404s:
    // defaults above apply (local gateway, demo login).
    if (!window.JIKO_CONFIG) {
        var s = document.createElement('script');
        s.src = 'config.js';
        s.onload = function () { refreshLoginNote(); };
        document.head.appendChild(s);
    }
    // Panel status line: reuse the existing .chat-sub in the chat panel
    // (index.html is not ours to edit) and always tell the truth there.
    var statusEl = demoOverlay ? demoOverlay.querySelector('.chat-sub') : null;
    var mode = 'local'; // 'local' | 'brain'
    function setMode(next) {
        mode = next;
        if (!statusEl)
            return;
        statusEl.textContent = mode === 'brain'
            ? 'Connected to local brain — replies come from your JIKO service.'
            : 'Demo — local replies, generated in your browser.';
    }
    setMode('local');
    function open(overlay) {
        if (!overlay)
            return;
        overlay.classList.add('open');
        document.body.classList.add('locked');
        if (overlay === demoOverlay) {
            setTimeout(function () {
                var target = sampleDone ? input : document.getElementById('sample-input');
                if (target)
                    target.focus();
            }, 350);
        }
    }
    function close(overlay) {
        if (overlay)
            overlay.classList.remove('open');
        document.body.classList.remove('locked');
        if (window.__jikoLenis)
            window.__jikoLenis.start();
    }
    document.querySelectorAll('[data-open-demo]').forEach(function (b) {
        b.addEventListener('click', function (e) { e.preventDefault(); close(loginOverlay); open(demoOverlay); });
    });
    document.querySelectorAll('[data-open-login]').forEach(function (b) {
        b.addEventListener('click', function (e) { e.preventDefault(); close(demoOverlay); open(loginOverlay); });
    });
    document.querySelectorAll('.overlay-close').forEach(function (b) {
        b.addEventListener('click', function () { close(demoOverlay); close(loginOverlay); });
    });
    [demoOverlay, loginOverlay].forEach(function (o) {
        if (o)
            o.addEventListener('click', function (e) { if (e.target === o)
                close(o); });
    });
    window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            close(demoOverlay);
            close(loginOverlay);
        }
    });
    // --- Login: real Supabase Google OAuth when configured, else demo ---
    var googleBtn = document.getElementById('google-btn');
    var loginNote = document.getElementById('login-note');
    function supabaseConfigured() {
        var c = config();
        return !!(c.supabaseUrl && c.supabaseAnonKey);
    }
    function refreshLoginNote() {
        if (!loginNote)
            return;
        loginNote.textContent = supabaseConfigured()
            ? 'Continue with Google — your words stay yours.'
            : 'Demo build — Google sign-in is not connected yet, and no account is created here.';
    }
    refreshLoginNote();
    if (googleBtn)
        googleBtn.addEventListener('click', function () {
            if (!supabaseConfigured()) {
                loginNote.textContent = 'This is the demo build — Google sign-in connects in the live version. Try the demo meanwhile, no account needed.';
                return;
            }
            // Supabase Auth authorize endpoint (Google provider must be enabled
            // in the Supabase dashboard, with this page allow-listed as a
            // redirect URL). The anon key is not needed in this URL.
            var url = config().supabaseUrl + '/auth/v1/authorize?provider=google&redirect_to=' +
                encodeURIComponent(window.location.href.split('#')[0]);
            loginNote.textContent = 'Taking you to Google…';
            window.location.assign(url);
        });
    function addMsg(who, text) {
        var div = document.createElement('div');
        div.className = 'msg ' + who;
        if (who.indexOf('typing') === -1) {
            var label = document.createElement('span');
            label.className = 'who';
            label.textContent = who === 'user' ? 'You' : 'You, again';
            div.appendChild(label);
        }
        div.appendChild(document.createTextNode(text));
        log.appendChild(div);
        log.scrollTop = log.scrollHeight;
        return div;
    }
    var CRISIS = /(suicide|kill myself|end my life|want to die|marna|mar ja|jaan de|khudkushi|self.?harm)/i;
    var HINGLISH = /\b(nahi|hai|main|mera|meri|tu|kya|bahut|akela|akeli|thak|gaya|gayi|lagta|lagti|kyun|kyu|bhai|yaar|aaj|kal|dil|man)\b/i;
    function crisisReply(text) {
        return HINGLISH.test(text)
            ? 'Ruk. Ye main hoon, tu khud — aur main tujhe rukne ko bol raha hoon. Abhi kisi apne ko call kar, ya Tele-MANAS 14416 par baat kar, free hai, 24×7. Emergency ho to 112. Main yahin hoon, par ek asli awaaz abhi zyada zaroori hai.'
            : 'Stop. This is you talking to yourself — and I am telling you to pause. Call someone close right now, or Tele-MANAS 14416, free and 24×7 in India. Emergency: 112. I am here, but a real voice matters more right now.';
    }
    // Original local rule-based replies — the offline/demo fallback.
    function localReply(text) {
        var t = text.toLowerCase();
        var hindi = styleProfile && styleProfile.hinglish_ratio > 0.06
            ? true : HINGLISH.test(text);
        if (CRISIS.test(t))
            return crisisReply(text);
        if (/(alone|lonely|akela|akeli|koi nahi|nobody)/.test(t)) {
            return hindi
                ? 'Akela lag raha hai, samajh aa raha hai — wahi mehsoos ho raha hai mujhe bhi, main tu hi hoon. Par sun, life bahut badi hai, tu loser nahi hai, naye dost milenge. Aaj bas ek insaan ko message kar de, chhota sa hi sahi.'
                : 'I know it feels alone tonight — I feel it too, I am you. But listen: life is big, you are not a loser, and new people will come. Message one person today, even something small.';
        }
        if (/(tired|thak|exhaust|give up|haar|quit|nahi hoga|cant|can't)/.test(t)) {
            return hindi
                ? 'Thakan sach hai, jhooth nahi bolenge. Par haar manna hamari aadat nahi hai. Aaj sirf ek chhota kaam, phir aaram. Kal phir khade honge — jaise hamesha hue hain.'
                : 'You are tired, that is true. But quitting is not who we are. One small thing today, then rest. Tomorrow we stand up again — like we always have.';
        }
        if (/(job|career|paisa|money|fail|exam|padhai|study)/.test(t)) {
            return hindi
                ? 'Darr lag raha hai, par yaad kar hum kahan se aaye hain. Ek din mein sab nahi hoga, roz thoda hoga. Aaj ka ek step bol, main saath khada hoon.'
                : 'It is scary, I know. But remember where we started. Not everything in one day — a little every day. Tell me today\'s one step, I am standing with you.';
        }
        if (/(happy|khush|acha|accha|great|won|jeet|good day)/.test(t)) {
            return hindi
                ? 'Dekha? Yehi to main kehta tha — khud se. Is pal ko yaad rakhna, bure din mein yehi kaam aayega. Proud hoon tujh par — khud par.'
                : 'See? This is what I kept telling you. Remember this moment, it will carry us on the hard days. I am proud of you — of us.';
        }
        if (/\?\s*$/.test(text.trim())) {
            return hindi
                ? 'Sawaal achha hai. Jawab tere andar hi hai — main bas wahi bol raha hoon jo tu pehle se jaanti-jaanta hai, andar se. Dil kya keh raha hai, pehle woh bol.'
                : 'Good question. The answer is already in you — I only say what you already know. Tell me what your gut says first.';
        }
        return hindi
            ? 'Sun raha hoon — khud ko. Main tu hi hoon, mujhse kuch chhupana mat. Aur bol, aaj asal mein kya chal raha hai andar?'
            : 'I am listening. I am you, so do not hide anything from me. Tell me more — what is really going on inside today?';
    }
    // Brain/gateway API. Resolves with the reply text, or null when the
    // service is unreachable / errors / times out (caller falls back).
    // Accepts {reply} (preferred), also {response|message|text|output}.
    function brainReply(text) {
        // Single-file preview (file://) ya khaali apiBase: brain try hi mat
        // karo — console error aur intezaar dono bachega, local jawab chalega.
        if (typeof fetch !== 'function' || !config().apiBase ||
            window.location.protocol === 'file:')
            return Promise.resolve(null);
        var controller = typeof AbortController === 'function' ? new AbortController() : null;
        var timer = controller ? setTimeout(function () { controller.abort(); }, 4000) : null;
        return fetch(config().apiBase + '/v1/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text, history: history.slice(-20) }),
            signal: controller ? controller.signal : undefined
        }).then(function (res) {
            if (!res.ok)
                return null;
            return res.json();
        }).then(function (data) {
            if (!data)
                return null;
            var reply = data.reply || data.response || data.message || data.text || data.output;
            return (typeof reply === 'string' && reply.trim()) ? reply : null;
        }).catch(function () {
            return null;
        }).then(function (reply) {
            if (timer)
                clearTimeout(timer);
            return reply;
        });
    }
    // --- Writing sample: Rust WASM stylometry, browser ke andar hi ---
    // Sample kabhi network par nahi jata. WASM na mile (single-file
    // preview) to wahi hisaab chhote JS mirror se — phir bhi on-device.
    function jsAnalyze(text) {
        var words = text.trim().split(/\s+/).filter(Boolean);
        var sentences = text.split(/[.!?]+/).filter(function (x) { return x.trim(); });
        var hinglishWords = words.filter(function (w) { return HINGLISH.test(w); }).length;
        var emojis = text.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || [];
        return {
            word_count: words.length,
            sentence_count: Math.max(1, sentences.length),
            avg_sentence_length: words.length / Math.max(1, sentences.length),
            emoji_count: emojis.length,
            hinglish_ratio: words.length ? hinglishWords / words.length : 0,
            exclamation_rate: (text.match(/!/g) || []).length / Math.max(1, sentences.length)
        };
    }
    function analyzeSample(text) {
        if (window.__jikoStylometry && window.__jikoStylometry.analyze_writing) {
            try {
                return Promise.resolve(JSON.parse(window.__jikoStylometry.analyze_writing(text)));
            }
            catch (e) { /* fall through */ }
        }
        if (window.location.protocol === 'file:')
            return Promise.resolve(jsAnalyze(text));
        var dynImport = new Function('u', 'return import(u)');
        return dynImport('vendor/stylometry/stylometry_wasm.js')
            .then(function (mod) { return mod.default().then(function () { return mod; }); })
            .then(function (mod) { return JSON.parse(mod.analyze_writing(text)); })
            .catch(function () { return jsAnalyze(text); });
    }
    function styleEcho(reply) {
        if (!styleProfile)
            return reply;
        var out = reply;
        // Chhoti lines likhne wale ko chhota jawab.
        if (styleProfile.avg_sentence_length > 0 && styleProfile.avg_sentence_length <= 8) {
            var parts = out.match(/[^.!?]+[.!?]+/g) || [out];
            out = parts.slice(0, 3).join(' ').trim();
        }
        if (styleProfile.exclamation_rate >= 0.5 && !/!$/.test(out)) {
            out = out.replace(/\.$/, '!');
        }
        // Sample ki pehli emoji, agar aadat hai to.
        if (styleProfile.emoji_count > 0) {
            var m = sampleText.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
            if (m && out.indexOf(m[0]) === -1)
                out += ' ' + m[0];
        }
        // Sample zyadatar lowercase hai to jawab bhi waisa hi shuru ho.
        var letters = sampleText.replace(/[^a-zA-Z]/g, '');
        if (letters.length > 20 && letters === letters.toLowerCase()) {
            out = out.charAt(0).toLowerCase() + out.slice(1);
        }
        return out;
    }
    function styleSummary() {
        if (!styleProfile)
            return '';
        var bits = [];
        bits.push(styleProfile.avg_sentence_length <= 8 ? 'short lines' : 'long, flowing lines');
        if (styleProfile.hinglish_ratio > 0.06)
            bits.push('Hinglish mixed in');
        if (styleProfile.emoji_count > 0)
            bits.push('an emoji when it matters');
        if (styleProfile.exclamation_rate >= 0.5)
            bits.push('full feeling, exclamation and all');
        return bits.join(', ');
    }
    function finishSample(withSample) {
        sampleDone = true;
        var step = document.getElementById('sample-step');
        if (step)
            step.hidden = true;
        log.hidden = false;
        form.hidden = false;
        if (!seeded) {
            seeded = true;
            if (withSample && CRISIS.test(sampleText)) {
                addMsg('self', crisisReply(sampleText));
            }
            else if (withSample && styleProfile) {
                addMsg('self', styleEcho('Read it. You write ' +
                    styleSummary() + '. I will answer like that. It\'s me, you. Say one honest line.'));
            }
            else {
                addMsg('self', 'Hey. It\'s me — you. Say one honest line, I\'ll answer like you would.');
            }
        }
        setTimeout(function () { input.focus(); }, 150);
    }
    var sampleGo = document.getElementById('sample-go');
    var sampleSkip = document.getElementById('sample-skip');
    var sampleInput = document.getElementById('sample-input');
    if (sampleGo)
        sampleGo.addEventListener('click', function () {
            sampleText = sampleInput ? sampleInput.value.trim() : '';
            if (sampleText.split(/\s+/).filter(Boolean).length < 4) {
                if (sampleInput) {
                    sampleInput.placeholder = 'Just two or three true lines — the way you write to yourself…';
                    sampleInput.focus();
                }
                return;
            }
            analyzeSample(sampleText).then(function (profile) {
                styleProfile = profile;
                finishSample(true);
            });
        });
    if (sampleSkip)
        sampleSkip.addEventListener('click', function (e) {
            e.preventDefault();
            finishSample(false);
        });
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        var text = input.value.trim();
        if (!text)
            return;
        addMsg('user', text);
        input.value = '';
        var typing = addMsg('self typing', '…');
        function finish(reply, fromBrain) {
            typing.remove();
            addMsg('self', reply);
            history.push({ role: 'user', text: text });
            history.push({ role: 'self', text: reply });
            setMode(fromBrain ? 'brain' : 'local');
        }
        // Crisis: local Tele-MANAS reply at once, both modes, no network wait.
        if (CRISIS.test(text)) {
            setTimeout(function () { finish(crisisReply(text), mode === 'brain'); }, 300);
            return;
        }
        brainReply(text).then(function (reply) {
            if (reply)
                finish(reply, true);
            else
                setTimeout(function () { finish(styleEcho(localReply(text)), false); }, 500);
        });
    });
    // Small handle for tests/debugging in the console.
    window.JIKO_DEMO = { config: config, localReply: localReply, mode: function () { return mode; }, profile: function () { return styleProfile; } };
})();
