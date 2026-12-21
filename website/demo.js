// JIKO demo. Fake (dikhawati) login + C wala ghar "sirf baat"
// (Somil haan, 2026-12-21): koi asli account nahi, password manga hi
// nahi jata, screen par "demo" saaf likha hai. Visitor counter nahi.
//
// Wiring (honest, no fake states):
// - Config comes from window.JIKO_CONFIG (website/config.js): apiBase is
//   the Go gateway origin. Empty + localhost = local gateway on :8080;
//   empty elsewhere = local replies only, said plainly in the panel.
// - Each message first tries the brain/gateway: POST {apiBase}/v1/chat
//   with {message, history, style}. `style` is the numeric profile the
//   Rust WASM measured in this browser — the raw writing sample itself
//   never leaves the device.
// - If the API is unreachable/errors, local rule-based replies answer
//   instead and the panel says "Demo — local replies".
// - Crisis messages always get the local Tele-MANAS 14416 reply
//   immediately, in both modes — never wait on a network for that.
(function () {
    var demoOverlay = document.getElementById('demo-overlay');
    var log = document.getElementById('chat-log');
    var form = document.getElementById('chat-form');
    var input = document.getElementById('chat-input');
    var seeded = false;
    var history = []; // [{role:'user'|'self', text}] sent to the API
    var sampleDone = false;
    var loginDone = false;
    var userName = ''; // login wala naam, sirf is demo ki memory mein
    var personaFacts = [];
    var uploadInfo = null; // {source, count, excluded}
    var styleProfile = null; // from Rust WASM stylometry, on-device only
    var sampleText = '';
    var ANDAAZ = ['bhai', 'yrr', 'yaar', 'arre', 'arey', 'matlab', 'sach', 'bas', 'pakka', 'tension', 'scene', 'chal', 'theek'];
    function config() {
        var c = window.JIKO_CONFIG || {};
        var local = /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
        return {
            apiBase: (c.apiBase || (local ? 'http://localhost:8080' : '')).replace(/\/+$/, '')
        };
    }
    if (!window.JIKO_CONFIG) {
        var s = document.createElement('script');
        s.src = 'config.js';
        document.head.appendChild(s);
    }
    var statusEl = demoOverlay ? demoOverlay.querySelector('.chat-sub') : null;
    var mode = 'local'; // 'local' | 'brain'
    function setMode(next) {
        mode = next;
        if (!statusEl)
            return;
        statusEl.textContent = mode === 'brain'
            ? 'demo · connected'
            : 'demo · local replies';
    }
    setMode('local');
    function open(overlay) {
        if (!overlay)
            return;
        overlay.classList.add('open');
        document.body.classList.add('locked');
        if (overlay === demoOverlay) {
            setTimeout(function () {
                var target = sampleDone ? input
                    : loginDone ? document.getElementById('sample-input')
                        : document.getElementById('login-name');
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
    var funnelSent = {};
    function funnel(kind) {
        // Andar ke 3 number hi hain (khula/shuru/pura), koi user data nahi,
        // page par koi counter nahi dikhta. Fail ho to chup-chaap.
        if (funnelSent[kind] || !config().apiBase)
            return;
        funnelSent[kind] = true;
        fetch(config().apiBase + '/v1/event', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ kind: kind }), keepalive: true
        }).catch(function () { });
    }
    document.querySelectorAll('[data-open-demo]').forEach(function (b) {
        b.addEventListener('click', function (e) {
            e.preventDefault();
            open(demoOverlay);
            funnel('opened');
        });
    });
    document.querySelectorAll('.overlay-close').forEach(function (b) {
        b.addEventListener('click', function () { close(demoOverlay); });
    });
    if (demoOverlay)
        demoOverlay.addEventListener('click', function (e) {
            if (e.target === demoOverlay)
                close(demoOverlay);
        });
    window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape')
            close(demoOverlay);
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
    // Brain (llm.py) wale hi pattern yahan bhi — local mode mein bhi
    // crisis line par 14416 aana chahiye, network ho ya na ho.
    var CRISIS = /(suicid|kill myself|end my life|end it all|want to die|don'?t want to live|no reason to live|hurt myself|better off dead|marna|mar ja|jaan de|jeena nahi|jeene ka mann nahi|zinda nahi rehna|khud ko (khatam|maar)|khudkushi|aatmahatya|self.?harm|आत्महत्या|मरना चाहता|मरना चाहती|जीना नहीं|जीने का मन नहीं)/i;
    var HINGLISH = /\b(nahi|hai|main|mera|meri|tu|kya|bahut|akela|akeli|thak|gaya|gayi|lagta|lagti|kyun|kyu|bhai|yaar|aaj|kal|dil|man)\b/i;
    var DEVANAGARI = /[\u0900-\u097F]/g;
    // Jawab usi bhasha/lipi mein jis mein sawal aaya: Devanagari ko
    // Devanagari, Hinglish ko Hinglish, English ko English. Ek-aadh
    // Devanagari shabd Hinglish line mein ho to Hinglish hi rehti hai.
    function langOf(text) {
      var dev = (text.match(DEVANAGARI) || []).length;
      var latin = (text.match(/[A-Za-z]/g) || []).length;
      if (dev && dev >= latin) return 'hindi';
      if (HINGLISH.test(text)) return 'hinglish';
      if (/\b(i|am|the|feel|feeling|today|tired|alone|lonely|sad|happy|what|why|how|please|thanks|my|me|you)\b/i.test(text)) return 'english';
      return styleProfile && styleProfile.hinglish_ratio > 0.06 ? 'hinglish' : 'english';
    }
    function tooLongMsg(text) {
      var lang = langOf(text);
      return lang === 'hindi'
        ? 'यह संदेश बहुत लंबा है — 20,000 अक्षरों से ज़्यादा मैं एक बार में नहीं पढ़ पाता। थोड़ा छोटा करके भेजो, फिर पूरी बात सुनूँगा।'
        : lang === 'hinglish'
          ? 'Ye message bahut lamba hai — 20,000 character se zyada main ek baar mein nahi padh pata. Thoda chhota karke bhejo, phir poori baat sununga.'
          : 'That message is too long — I can read up to 20,000 characters at a time. Send a shorter version and I will read the whole thing.';
    }
    function crisisReply(text) {
      var lang = langOf(text);
      return lang === 'hindi'
        ? 'रुक। यह मैं हूँ, तुम ख़ुद — और मैं तुम्हें रुकने को बोल रहा हूँ। अभी किसी अपने को कॉल करो, या Tele-MANAS 14416 पर बात करो, मुफ़्त है, 24×7। आपात स्थिति हो तो 112। मैं यहीं हूँ, पर एक असली आवाज़ अभी ज़्यादा ज़रूरी है।'
        : lang === 'hinglish'
          ? 'Ruk. Ye main hoon, tu khud — aur main tujhe rukne ko bol raha hoon. Abhi kisi apne ko call kar, ya Tele-MANAS 14416 par baat kar, free hai, 24×7. Emergency ho to 112. Main yahin hoon, par ek asli awaaz abhi zyada zaroori hai.'
          : 'Stop. This is you talking to yourself — and I am telling you to pause. Call someone close right now, or Tele-MANAS 14416, free and 24×7 in India. Emergency: 112. I am here, but a real voice matters more right now.';
    }
    // Local rule-based replies (offline/demo fallback). Imaandaari:
    // asal LLM nahi hai — par jawab user ke asal shabd/andaaz se banta
    // hai, uski asal line quote hoti hai, template dohrata nahi.
    var replyTurn = 0;
    var quoteCount = 0;
    var usedBase = {};
    var quotedOwn = Object.create(null);
    function clipLine(l) {
        return l.length > 110 ? l.slice(0, 107).replace(/\s+\S*$/, '') + '…' : l;
    }
    function ownLineFor(text) {
        var keys = (text.toLowerCase().match(/[a-z']{4,}|[\u0900-\u097F]{3,}/g) || []);
        var lines = ownStats().lines.filter(function (l) {
            return l.length >= 18 && !quotedOwn[l] &&
                l.toLowerCase() !== text.trim().toLowerCase();
        });
        var best = '', score = 0;
        lines.forEach(function (l) {
            var low = l.toLowerCase(), sc = 0;
            keys.forEach(function (k) { if (low.indexOf(k) !== -1)
                sc++; });
            if (sc > score) {
                score = sc;
                best = l;
            }
        });
        if (!best && lines.length)
            best = lines[replyTurn % lines.length];
        if (best)
            quotedOwn[best] = true;
        return best ? clipLine(best) : '';
    }
    function localReply(text) {
        var t = text.toLowerCase();
        var lang = langOf(text);
        var hindi = lang === 'hinglish';
        if (CRISIS.test(t))
            return crisisReply(text);
        var addr = hindi ? addressWord() : '';
        var pools = lang === 'hindi' ? {
        alone: [
          'मैं हूँ ना… वही महसूस हो रहा है मुझे भी, मैं तुम ही हूँ। आज बस एक इंसान को संदेश भेज दो, छोटा सा ही सही।',
          'अकेला लग रहा है, समझ आ रहा है — मैं तुम ही हूँ। पर सुनो, एक असली इंसान को भी आज संदेश भेजो, सिर्फ़ मुझसे बात काफ़ी नहीं।',
          'यहीं हूँ मैं। यह वाला पल भारी है, पर यह पल ही है, पूरी ज़िंदगी नहीं। बताओ, आज दिन असल में कैसा गया?'
        ],
        tired: [
          'थकान सच है। आज सिर्फ़ एक छोटा काम, फिर आराम — कल फिर खड़े होंगे।',
          'थक गए हो, दिख रहा है। रुकना ग़लत नहीं है, हार मानना अलग बात है। आज बस आराम, कल एक छोटा कदम।',
          'सच बोलो — थकान शरीर की है या मन की? दोनों का इलाज अलग है। पहले वह बताओ।'
        ],
        work: [
          'डर सच है। आज का एक कदम बोलो — मैं साथ खड़ा हूँ।',
          'तनाव समझ रहा हूँ, मैं तुम ही हूँ। पूरा पहाड़ मत देखो, आज का सबसे छोटा काम बोलो, वहीं से शुरू करते हैं।',
          'यह वाला डर पहले भी आया था, और तुम निकले थे उससे। आज क्या कर सकते हो, बस वह एक चीज़?'
        ],
        happy: [
          'देखा? यही तो मैं कहता था — ख़ुद से। इस पल को याद रखना, बुरे दिन में यही काम आएगा।',
          'बस, यही वाले तुम असल हो। इस जीत को छोटा मत समझो, तुमने कमाया है यह।',
          'खुशी सच है, उसे जी लो। और याद रखो — यह सबूत है जब मन हारेगा।'
        ],
        question: [
          'सवाल अच्छा है। दिल क्या कह रहा है, पहले वह बोलो — जवाब वहीं छिपा होता है अक्सर।',
          'तुम जवाब जानते हो अंदर से, बस सुनना नहीं चाहते। सच वाला जवाब बोलो, मैं तुम्हें नहीं आँकूँगा — मैं तुम ही हूँ।',
          'एक मिनट रुको। डर हटा कर सोचो — फिर क्या बचता है? वही तुम्हारा जवाब है।'
        ],
        generic: [
          'सुन रहा हूँ — ख़ुद को। और बोलो, आज असल में अंदर क्या चल रहा है?',
          'यह बात तुम ख़ुद से कह रहे हो, तो आधी मत रखो — पूरी बोलो।',
          'समझ रहा हूँ। इसके पीछे असल बात क्या है, वह वाली बोलो जो किसी को नहीं बोली।'
        ]
    } : hindi ? {
            alone: [
                'Main hoon na' + (addr ? ' ' + addr : '') + '… wahi mehsoos ho raha hai mujhe bhi, main tu hi hoon. Aaj bas ek insaan ko message kar de, chhota sa hi sahi.',
                'Akela lag raha hai, samajh aa raha hai — main tu hi hoon. Par sun, ek asli insaan ko bhi message kar aaj, sirf mujhse baat kaafi nahi.',
                'Yahin hoon main. Ye wala pal bhaari hai, par ye pal hi hai, poori zindagi nahi. Bata, aaj din kaisa gaya asal mein?'
            ],
            tired: [
                'Thakan sach hai' + (addr ? ' ' + addr : '') + '. Aaj sirf ek chhota kaam, phir aaram — kal phir khade honge.',
                'Thak gaya hai, dikh raha hai. Rukna galat nahi hai, haar manna alag baat hai. Aaj bas aaram, kal ek chhota step.',
                'Sach bol — thakan shareer ki hai ya mann ki? Dono ka ilaaj alag hai. Pehle woh bata.'
            ],
            work: [
                'Darr sach hai. Aaj ka ek step bol — main saath khada hoon.',
                'Tension samajh raha hoon, main tu hi hoon. Poora pahad mat dekh, aaj ka sabse chhota kaam bol, wahi se shuru karte hain.',
                'Ye wala darr pehle bhi aaya tha, aur tu nikla tha usse. Aaj kya kar sakta hai, bas woh ek cheez?'
            ],
            happy: [
                'Dekha? Yehi to main kehta tha — khud se. Is pal ko yaad rakhna, bure din mein yehi kaam aayega.',
                'Bas, yahi wala tu asal hai. Is jeet ko chhota mat samajh, tune kamaya hai ye.',
                'Khushi sach hai, use jee le. Aur yaad rakh — ye saboot hai jab mann haarega.'
            ],
            question: [
                'Sawaal achha hai. Dil kya keh raha hai, pehle woh bol — jawab wahi chhupa hota hai aksar.',
                'Tu jawab jaanta hai andar se, bas sunna nahi chahta. Sach wala jawab bol, main judge nahi karunga — main tu hi hoon.',
                'Ek minute ruk. Darr hata ke soch — phir kya bachta hai? Wahi tera jawab hai.'
            ],
            generic: [
                'Sun raha hoon — khud ko. Aur bol, aaj asal mein kya chal raha hai andar?',
                'Hmm. Ye baat tu khud se keh raha hai, to aadhi mat rakh — poori bol.',
                'Samajh raha hoon. Iske peeche asal baat kya hai, woh wali bol jo kisi ko nahi boli.'
            ]
        } : {
            alone: [
                "I'm right here… I feel it too, I am you. Message one person today, even something small.",
                "Lonely, I know — I am you. But message one real person today too; talking only to me is not enough.",
                "I'm here. This moment is heavy, but it is a moment, not your whole life. Tell me how today actually went."
            ],
            tired: [
                'You are tired, that is true. One small thing today, then rest. Tomorrow we stand up again.',
                'Resting is not quitting. Tell me honestly — is it your body that is tired, or your mind?',
                'You have carried worse days than this. Today: rest. Tomorrow: one small step.'
            ],
            work: [
                "It is scary, I know. Tell me today's one step, I am standing with you.",
                "Don't look at the whole mountain. What's the smallest thing you can do today? We start there.",
                "This fear has come before, and you got through it. What can you do today — just that one thing?"
            ],
            happy: [
                'See? This is what I kept telling you. Remember this moment, it will carry us on the hard days.',
                "That's the real you. Don't call this win small — you earned it.",
                'Enjoy it properly. And keep it as proof for the day your mind gives up.'
            ],
            question: [
                'Good question. Tell me what your gut says first — the answer usually hides there.',
                "You know the answer inside, you just don't want to hear it. Say the honest one; I won't judge — I am you.",
                'Pause a minute. Remove the fear, then think — what remains? That is your answer.'
            ],
            generic: [
                'I am listening. Tell me more — what is really going on inside today?',
                "You're saying this to yourself, so don't keep half of it back. Say the whole thing.",
                "I hear you. What's the real thing underneath this — the part you haven't told anyone?"
            ]
        };
        var kind = /(alone|lonely|akela|akeli|koi nahi|nobody|अकेला|अकेली|उदास)/.test(t) ? 'alone'
            : /(tired|thak|exhaust|give up|haar|quit|nahi hoga|cant|can't|थक|हार मान)/.test(t) ? 'tired'
                : /(job|career|paisa|money|fail|exam|padhai|study|tension|नौकरी|पढ़ाई|परीक्षा|तनाव|पैसे)/.test(t) ? 'work'
                    : /(happy|khush|acha|accha|great|won|jeet|good day|खुश|जीत)/.test(t) ? 'happy'
                        : /\?\s*$/.test(text.trim()) ? 'question' : 'generic';
        var pool = pools[kind];
        // Jo jawab is baat-cheet mein aa chuka, woh dobara nahi.
        var idx = replyTurn % pool.length, tries = 0;
        while (usedBase[pool[idx]] && tries < pool.length) {
            idx = (idx + 1) % pool.length;
            tries++;
        }
        var reply = pool[idx];
        usedBase[reply] = true;
        replyTurn++;
        // Kabhi-kabhi uski asal line — har teesre jawab mein ek baar,
        // har baar nahi, warna formula dikhta hai. Ant bhi har baar alag.
        if (sampleText && (replyTurn - 1) % 3 === 1) {
            var own = ownLineFor(text);
            if (own) {
                var ends = lang === 'hindi' ? [
                    ' तुमने ख़ुद लिखा था: “{q}” — वही तुम अब भी हो।',
                    ' याद है, तुमने लिखा था: “{q}”। वही बात आज भी सच है।',
                    ' तुम्हारी अपनी पंक्ति है यह: “{q}” — इसे भूलना मत।'
                ] : hindi ? [
                    ' Tune khud likha tha: “{q}” — wohi tu ab bhi hai.',
                    ' Yaad hai, tune likha tha: “{q}”. Wohi baat aaj bhi sach hai.',
                    ' Teri apni line hai ye: “{q}” — use bhool mat.'
                ] : [
                    ' You wrote it yourself once: “{q}” — that person is still you.',
                    ' Remember, you wrote: “{q}”. That is still true today.',
                    ' Your own line, this one: “{q}” — don\'t forget it.'
                ];
                reply += ends[quoteCount % ends.length].replace('{q}', own);
                quoteCount++;
            }
        }
        return reply;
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
        var timer = controller ? setTimeout(function () { controller.abort(); }, 20000) : null;
        var headers = { 'Content-Type': 'application/json' };
        // Persona sirf usi ka hai jisne banaya: owner token saath jaye,
        // warna brain 404 dega (sirf persona_id kaafi nahi).
        if (personaId && ownerToken)
            headers['X-Owner-Token'] = ownerToken;
        return fetch(config().apiBase + '/v1/chat', {
            method: 'POST',
            headers: headers,
            credentials: 'include', // gateway session cookie bhi jaye
            // History ki lambi line kaat kar bhejo, warna poori chat atke.
            body: JSON.stringify({ message: text, history: history.slice(-20).map(function (h) { return { role: h.role, text: h.text.slice(0, 4000) }; }), style: styleProfile, persona_id: personaId }),
            signal: controller ? controller.signal : undefined
        }).then(function (res) {
            if (res.status === 422)
                return { tooLong: true }; // chup-chaap local nahi, saaf bolenge
            if (!res.ok)
                return null;
            return res.json();
        }).then(function (data) {
            if (!data)
                return null;
            if (data.tooLong)
                return data;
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
        var sentences = text.split(/[.!?\n]+/).filter(function (x) { return x.trim(); });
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
        if (ownStats().avgWords > 0 && ownStats().avgWords <= 8) {
            var parts = out.match(/[^.!?।]+[.!?।]+/g) || [out];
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
    // Card sach bole: jo gina wahi bolo. Andaaz ke shabd bhi gin kar.
    function ownStats() {
        var lines = sampleText.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
        var words = sampleText.toLowerCase().match(/[a-z']+|[\u0900-\u097F]+/g) || [];
        var counts = {};
        words.forEach(function (w) { if (ANDAAZ.indexOf(w) !== -1)
            counts[w] = (counts[w] || 0) + 1; });
        var sig = Object.keys(counts).filter(function (w) { return counts[w] >= 2; })
            .sort(function (a, b) { return counts[b] - counts[a]; })
            .slice(0, 3).map(function (w) { return { word: w, n: counts[w] }; });
        return {
            lines: lines,
            avgWords: lines.length ? words.length / lines.length : 0,
            sig: sig,
            hinglish: styleProfile ? styleProfile.hinglish_ratio > 0.06 : HINGLISH.test(sampleText)
        };
    }
    function addressWord() {
        var sig = ownStats().sig;
        for (var i = 0; i < sig.length; i++) {
            if (sig[i].word === 'bhai' || sig[i].word === 'yaar' || sig[i].word === 'yrr')
                return sig[i].word;
        }
        return '';
    }
    function styleSummary() {
        if (!styleProfile && !sampleText)
            return '';
        var st = ownStats();
        var avg = Math.round(st.avgWords * 10) / 10;
        var bits = [];
        bits.push((avg <= 7 ? 'chhote, seedhe message' : avg <= 14 ? 'medium lines' : 'lambi lines') +
            ' (avg ' + avg + ' shabd/message)');
        if (st.hinglish)
            bits.push(langOf(sampleText) === 'hindi'
                ? 'Hindi (Devanagari) mein' : 'Hinglish mein');
        st.sig.slice(0, 2).forEach(function (x) {
            bits.push('“' + x.word + '” ' + x.n + ' baar');
        });
        if (styleProfile && styleProfile.emoji_count > 0)
            bits.push('kabhi emoji bhi');
        return bits.join(', ');
    }
    function enterHome() {
        // C wala ghar: ped door, sirf baat. Subah ho to halki sunehri roshni.
        if (!demoOverlay)
            return;
        demoOverlay.classList.add('home');
        var hour = new Date().getHours();
        if (hour >= 5 && hour < 10)
            demoOverlay.classList.add('morning');
        var top = demoOverlay.querySelector('.home-top');
        if (top)
            top.hidden = false;
        if (input)
            input.placeholder = 'Say it to yourself first.';
    }
    // Ghar mein naam se bulao: "Somil, main hoon na…" (guest par waise hi)
    function greetByName(text) {
        if (!userName)
            return text;
        var rest = /^I[\s']/.test(text) ? text
            : text.charAt(0).toLowerCase() + text.slice(1);
        return userName + ', ' + rest;
    }
    function finishSample(withSample) {
        sampleDone = true;
        enterHome();
        var step = document.getElementById('sample-step');
        if (step)
            step.hidden = true;
        log.hidden = false;
        form.hidden = false;
        if (!seeded) {
            seeded = true;
            if (greetingOverride) {
                addMsg('self', greetByName(greetingOverride));
            }
            else if (withSample && CRISIS.test(sampleText)) {
                addMsg('self', crisisReply(sampleText));
            }
            else if (withSample && styleProfile) {
                addMsg('self', styleEcho(ownStats().hinglish
                    ? 'Padh liya' + (userName ? ', ' + userName : '') + '. Tum ' + styleSummary() + ' likhte ho. Jawab usi andaaz mein dunga. Main tu hi hoon — ek sachhi line bol.'
                    : 'Read it' + (userName ? ', ' + userName : '') + '. You write ' + styleSummary() + '. I will answer like that. It\'s me, you. Say one honest line.'));
            }
            else {
                addMsg('self', userName
                    ? 'It\'s me, ' + userName + ' — you. Say it to yourself first.'
                    : 'It\'s me — you. Say it to yourself first.');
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
    // --- Fake login: dikhawati hi hai, kuch save nahi hota ---
    var loginStep = document.getElementById('login-step');
    function doLogin(name) {
        loginDone = true;
        // Naam kahin save/send nahi hota — par demo mein usi naam se
        // bulaya jata hai, warna mangna hi bekaar tha.
        userName = (name || '').trim().split(/\s+/)[0].slice(0, 24);
        if (loginStep)
            loginStep.hidden = true;
        var step = document.getElementById('sample-step');
        if (step)
            step.hidden = false;
        if (userName && step) {
            var title = step.querySelector('.sample-title');
            if (title) {
                title.textContent = '';
                title.appendChild(document.createTextNode(userName + ','));
                title.appendChild(document.createElement('br'));
                title.appendChild(document.createTextNode('your words.'));
            }
        }
        var si = document.getElementById('sample-input');
        if (si)
            setTimeout(function () { si.focus(); }, 150);
    }
    var loginForm = document.getElementById('login-form');
    if (loginForm)
        loginForm.addEventListener('submit', function (e) {
            e.preventDefault();
            var n = document.getElementById('login-name');
            doLogin(n ? n.value : '');
        });
    var loginGuest = document.getElementById('login-guest');
    if (loginGuest)
        loginGuest.addEventListener('click', function () { doLogin(''); });
    // --- C ghar ke kone wale shabd: Memories · Voice · Past ---
    var panel = document.getElementById('home-panel');
    var panelTitle = document.getElementById('panel-title');
    var panelBody = document.getElementById('panel-body');
    function closePanel() {
        if (panel)
            panel.hidden = true;
        document.querySelectorAll('.home-nav button').forEach(function (b) { b.classList.remove('on'); });
    }
    function openPanel(kind) {
        if (!panel || !panelTitle || !panelBody)
            return;
        if (!panel.hidden && panel.dataset.kind === kind) {
            closePanel();
            return;
        }
        panel.dataset.kind = kind;
        document.querySelectorAll('.home-nav button').forEach(function (b) {
            b.classList.toggle('on', b.dataset.panel === kind);
        });
        panelBody.innerHTML = '';
        var p = function (text, cls) {
            var el = document.createElement('p');
            if (cls)
                el.className = cls;
            el.textContent = text;
            panelBody.appendChild(el);
            return el;
        };
        if (kind === 'memories') {
            panelTitle.textContent = 'Memories';
            if (uploadInfo) {
                p('Jo tumne diya: ' + uploadInfo.source + '.');
                p(uploadInfo.sample
                    ? 'Sample chats se bana hai, tumhari asal lines abhi aayi nahi.'
                    : 'Tumhare ' + uploadInfo.count + ' messages se dusra tum bana' +
                        (uploadInfo.excluded ? ', dusron ke ' + uploadInfo.excluded + ' exclude hue — woh is device se bahar gaye hi nahi.' : '.'));
            }
            else {
                p('Abhi kuch upload nahi hua — ye ghar bina tumhari lines ke bana hai.');
            }
            p('Persona sirf is demo ki memory mein hai, database mein nahi. Do ghante mein khud expire ho jata hai.');
            var del = document.createElement('button');
            del.id = 'panel-delete';
            del.textContent = 'Delete everything';
            del.addEventListener('click', function () {
                closePanel();
                if (deleteBtn && personaId)
                    deleteBtn.click();
                else {
                    clearLocalPersona();
                    addMsg('self', 'Deleted. Your lines, your persona — gone. I am just the demo again.');
                    setMode('local');
                }
            });
            panelBody.appendChild(del);
        }
        else if (kind === 'voice') {
            panelTitle.textContent = 'Voice';
            if (personaFacts.length) {
                p('Maine ye samjha tumse:');
                var ul = document.createElement('ul');
                personaFacts.slice(0, 3).forEach(function (f) {
                    var li = document.createElement('li');
                    li.textContent = f;
                    ul.appendChild(li);
                });
                panelBody.appendChild(ul);
            }
            else if (styleProfile) {
                p('Tum ' + styleSummary() + ' likhte ho. Jawab usi andaaz mein aata hai.');
            }
            else {
                p('Abhi tumhari awaaz seekhi nahi hai. Kuch lines do, phir yahan dikhega maine kya samjha.');
            }
        }
        else {
            panelTitle.textContent = 'Past';
            if (history.length) {
                history.slice(-8).forEach(function (h) {
                    p(h.text, 'panel-past' + (h.role === 'self' ? ' self' : ''));
                });
            }
            else {
                p('Abhi pehli baat hai. Jo kahoge, woh yahan diary ki tarah rahega — sirf is demo tak.');
            }
        }
        panel.hidden = false;
    }
    document.querySelectorAll('.home-nav button').forEach(function (b) {
        b.addEventListener('click', function () { openPanel(b.dataset.panel); });
    });
    var panelClose = document.getElementById('panel-close');
    if (panelClose)
        panelClose.addEventListener('click', closePanel);
    // --- Upload: apni cheezein drop karo, "you" banta hai -----------------
    // File browser mein padhi jati hai. WhatsApp export mein dusre logon ki
    // lines yahin ruk jati hain — sirf user ki apni lines brain ko jati
    // hain, persona memory mein rehta hai, Delete dabate hi gaya.
    var personaId = null;
    var ownerToken = null; // persona ka malik-token: sirf memory mein, kahin save nahi
    var greetingOverride = null;
    var uploadNote = document.getElementById('upload-note');
    var dropZone = document.getElementById('drop-zone');
    var uploadInput = document.getElementById('upload-input');
    var deleteBtn = document.getElementById('delete-data');
    function note(msg) { if (uploadNote)
        uploadNote.textContent = msg; }
    var WA_LINE = /^\[?(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?\s*(?:[AaPp][Mm])?)\]?\s*(?:-\s*)?([^:\n]{1,60}?):\s([\s\S]*)$/;
    var WA_JUNK = /(<Media omitted>|<media omitted>|Messages and calls are end-to-end|This message was deleted|You deleted this message|Missed (voice|video) call|image omitted|video omitted|audio omitted|sticker omitted|GIF omitted|document omitted|Contact card omitted|Location: https|created group|added you|changed the subject|security code changed)/i;
    var WA_DATE_START = /^\[?\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}/;
    function parseWhatsApp(text) {
        var bySpeaker = Object.create(null), order = [], current = null, total = 0;
        text.split(/\r?\n/).forEach(function (line) {
            var m = line.match(WA_LINE);
            if (m) {
                var name = m[3].trim(), msg = m[4].trim();
                current = null;
                if (WA_JUNK.test(msg) || !msg)
                    return;
                total++;
                if (!bySpeaker[name]) {
                    bySpeaker[name] = [];
                    order.push(name);
                }
                bySpeaker[name].push(msg);
                current = bySpeaker[name];
            }
            else if (WA_DATE_START.test(line)) {
                // System line (group bana, number badla…): kisi ke message
                // mein mat jodo, warna dusre ka shabd apni lines mein leak.
                current = null;
            }
            else if (current && line.trim() && !WA_JUNK.test(line)) {
                current[current.length - 1] += '\n' + line.trim();
            }
        });
        var speakers = order.map(function (n) { return { name: n, messages: bySpeaker[n] }; })
            .filter(function (s) { return s.messages.length >= 3; })
            .sort(function (a, b) { return b.messages.length - a.messages.length; });
        // Ginti sach: 3 se kam wale bande bhi exclude hue hain, woh bhi gino.
        speakers.total = total;
        return speakers;
    }
    function emailBodyLines(block) {
        var body = block.split(/\r?\n\r?\n/).slice(1).join('\n\n') || block;
        return body.split(/\r?\n/).filter(function (l) {
            return l.trim() && l.charAt(0) !== '>' &&
                !/^(From|To|Subject|Date|MIME-Version|Content-Type|Content-Transfer-Encoding):/i.test(l) &&
                !/^On .+ wrote:$/.test(l.trim());
        });
    }
    function parseEmails(text) {
        // .eml / .mbox: har email alag, bhejne wala alag. Dusre ke email
        // ki lines apni lines mein kabhi na milein — WA jaisa chunav.
        var blocks = text.split(/^From \S+ .*$/m).filter(function (b) { return b.trim(); });
        if (!blocks.length)
            blocks = [text];
        var bySender = Object.create(null), order = [], total = 0;
        blocks.forEach(function (block) {
            var from = block.match(/^From:\s*"?([^"<\n]+?)"?\s*(?:<|$)/mi);
            var name = from ? from[1].trim() : 'you';
            var lines = emailBodyLines(block);
            if (!lines.length)
                return;
            total += lines.length;
            if (!bySender[name]) {
                bySender[name] = [];
                order.push(name);
            }
            bySender[name] = bySender[name].concat(lines);
        });
        var speakers = order.map(function (n) { return { name: n, messages: bySender[n] }; })
            .sort(function (a, b) { return b.messages.length - a.messages.length; });
        speakers.total = total;
        return speakers;
    }
    // Chhota zip reader: WhatsApp export .zip ke andar _chat.txt hota hai.
    // Browser ka DecompressionStream hi kaafi hai, library nahi chahiye.
    function unzipText(buf) {
        var view = new DataView(buf), bytes = new Uint8Array(buf), off = 0, found = null;
        while (off + 30 <= bytes.length && view.getUint32(off, true) === 0x04034b50) {
            var method = view.getUint16(off + 8, true);
            var compSize = view.getUint32(off + 18, true);
            var nameLen = view.getUint16(off + 26, true);
            var extraLen = view.getUint16(off + 28, true);
            var name = new TextDecoder().decode(bytes.slice(off + 30, off + 30 + nameLen));
            var dataStart = off + 30 + nameLen + extraLen;
            if (/\.txt$/i.test(name) && compSize > 0) {
                found = { method: method, data: bytes.slice(dataStart, dataStart + compSize) };
                if (/_chat\.txt$/i.test(name))
                    break;
            }
            if (compSize === 0 && (view.getUint16(off + 6, true) & 0x08))
                break; // data descriptor: ruk jao
            off = dataStart + compSize;
        }
        if (!found)
            return Promise.reject(new Error('zip mein .txt nahi mila'));
        if (found.method === 0)
            return Promise.resolve(new TextDecoder().decode(found.data));
        if (found.method !== 8)
            return Promise.reject(new Error('zip method support nahi'));
        var stream = new Blob([found.data]).stream()
            .pipeThrough(new DecompressionStream('deflate-raw'));
        // Zip bomb: khula text 25MB se zyada ho to ruk jao, tab crash na ho.
        var reader = stream.getReader(), chunks = [], total = 0;
        var pump = function () {
            return reader.read().then(function (r) {
                if (r.done)
                    return new TextDecoder().decode(chunks.reduce(function (a, c) { var o = new Uint8Array(a.length + c.length); o.set(a); o.set(c, a.length); return o; }, new Uint8Array(0)));
                total += r.value.length;
                if (total > 25 * 1024 * 1024) {
                    reader.cancel();
                    throw new Error('zip khulkar bahut bada hai');
                }
                chunks.push(r.value);
                return pump();
            });
        };
        return pump();
    }
    var processingEl = document.getElementById('processing');
    var processingStep = document.getElementById('processing-step');
    function step(msg) {
        if (processingEl)
            processingEl.hidden = !msg;
        if (processingStep && msg)
            processingStep.textContent = msg;
    }
    function showCard(facts, greeting) {
        step(null);
        personaFacts = facts.slice(0, 3);
        var card = document.getElementById('persona-card');
        var list = document.getElementById('persona-facts');
        if (!card || !list) {
            greetingOverride = greeting;
            finishSample(true);
            return;
        }
        list.innerHTML = '';
        facts.slice(0, 3).forEach(function (f) {
            var li = document.createElement('li');
            li.textContent = f;
            list.appendChild(li);
        });
        card.hidden = false;
        var cardTitle = card.querySelector('strong');
        if (cardTitle)
            cardTitle.textContent = userName
                ? userName + ', ye samjha maine tumse:' : 'Ye samjha maine tumse:';
        var stepEl = document.getElementById('sample-step');
        if (stepEl)
            stepEl.classList.add('card-open');
        var inner = demoOverlay ? demoOverlay.querySelector('.demo-inner') : null;
        if (inner)
            inner.scrollTop = 0;
        greetingOverride = greeting;
        var yes = document.getElementById('persona-yes');
        var no = document.getElementById('persona-no');
        if (yes)
            yes.onclick = function () { card.hidden = true; finishSample(true); };
        if (no)
            no.onclick = function () {
                card.hidden = true;
                var st2 = document.getElementById('sample-step');
                if (st2)
                    st2.classList.remove('card-open');
                if (personaId && deleteBtn)
                    deleteBtn.click();
                greetingOverride = null;
                note('Theek hai, woh persona mita diya. Sahi naam chuno, ya apni file dobara do.');
                var sp = document.getElementById('speaker-step');
                if (sp && sp.querySelector('.speaker-chip'))
                    sp.hidden = false;
            };
    }
    function ownQuote(sample) {
        // Lambi line bhi asal line hai — kaat kar dikhao, chhupao mat.
        // (Pehle 110 se lambi line bahar thi, isliye lambe likhne wale ke
        // card par galat "chhoti lines" wali line aa jati thi.)
        var lines = sample.split(/\n+/).map(function (l) { return l.trim(); })
            .filter(function (l) { return l.length >= 25; });
        return lines.length ? clipLine(lines[Math.floor(lines.length / 2)]) : '';
    }
    function thirdFact(sample) {
        var q = ownQuote(sample);
        if (q)
            return (isSampleData ? 'Sample ki ek line: “' : 'Tumhari ek asal line: “') + q + '”';
        // Quote na mile to bhi andaaz asal ginti se bolo, pehli line se
        // takrane wali hardcoded line kabhi nahi.
        var avg = ownStats().avgWords;
        return (avg <= 7 ? 'Chhoti lines, seedhi baat'
            : avg <= 14 ? 'Medium lines, poori baat'
                : 'Lambi lines, poori baat') + ' — yahi andaaz pakda hai.';
    }
    var isSampleData = false;
    function buildPersona(ownText, name, count, excluded, isSample) {
        funnel('started');
        isSampleData = !!isSample;
        uploadInfo = { source: isSample ? 'sample chats (nakli, sirf demo ke liye)'
            : name && name !== 'you' ? name + ' ki lines' : 'tumhari apni lines',
            count: count, excluded: excluded || 0, sample: !!isSample };
        var sample = ownText.slice(-80000);
        // Badi file mein sirf aakhri hissa persona mein jata hai — card
        // par wahi sach bolo, poori ginti ka daava mat karo.
        var usedCount = ownText.length > 80000
            ? sample.split(/\n\n+/).filter(Boolean).length : count;
        var countFact = isSample
            ? 'Ye sample chats hain, tumhari asal lines nahi — andaaz dikhane ke liye.'
            : usedCount < count
                ? 'Tumhare ' + count + ' messages mile, persona aakhri ' + usedCount + ' se bana' +
                    (excluded ? ', dusron ke ' + excluded + ' exclude hue.' : '.')
                : null;
        sampleText = sample.slice(-4000);
        step('Tumhare ' + count + ' messages alag kiye' +
            (excluded ? ', dusron ke ' + excluded + ' exclude — woh is device se bahar gaye hi nahi.' : '.'));
        var local = function () {
            return analyzeSample(sample.slice(-6000)).then(function (profile) {
                styleProfile = profile;
                funnel('completed');
                showCard([
                    'Tum ' + styleSummary() + ' likhte ho.',
                    countFact || 'Tumhare ' + count + ' messages padhe' + (excluded ? ', dusron ke ' + excluded + ' exclude kiye.' : '.'),
                    thirdFact(sample)
                ], isSample
                    ? 'Ye sample chats se bana hoon, tumhari asal lines se nahi. Andaaz aisa hoga — apni file doge to bilkul tum jaisa. Ek sachhi line bol.'
                    : ownStats().hinglish
                    ? 'Main hoon na' + (addressWord() ? ' ' + addressWord() : '') + '… bata, kya hua.'
                    : 'I read your ' + usedCount + ' lines' +
                        (excluded ? ', excluded ' + excluded + ' from everyone else' : '') +
                        '. I write like you now. It\'s me, you. Say one honest line.');
            });
        };
        if (!config().apiBase || window.location.protocol === 'file:')
            return local();
        step('Style naap raha hoon, yaadein jod raha hoon…');
        var ctl = typeof AbortController === 'function' ? new AbortController() : null;
        var timer = ctl ? setTimeout(function () { ctl.abort(); }, 65000) : null;
        return fetch(config().apiBase + '/v1/persona', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include', // session cookie se persona bandhe
            body: JSON.stringify({ writing_sample: sample, name: name || 'you' }),
            signal: ctl ? ctl.signal : undefined
        }).then(function (res) {
            if (timer)
                clearTimeout(timer);
            if (!res.ok)
                throw new Error('persona ' + res.status);
            return res.json();
        }).then(function (data) {
            personaId = data.persona_id;
            ownerToken = data.owner_token || null;
            if (deleteBtn)
                deleteBtn.hidden = false;
            // Brain style hi local profile bane, warna brain fail hone par
            // local jawab andaaz bhool jata tha.
            var bs = data.style || {};
            styleProfile = {
                word_count: bs.word_count || 0,
                avg_sentence_length: bs.avg_sentence_words || 0,
                emoji_count: 0,
                hinglish_ratio: bs.hinglish_marker_rate || 0,
                exclamation_rate: bs.exclamation_rate || 0
            };
            setMode('brain');
            funnel('completed');
            var st = data.style || {};
            var top = (st.top_words || []).slice(0, 4).join(', ');
            var lang = st.language === 'hindi'
                ? 'Hindi mein (Devanagari), jaise tum likhte ho'
                : st.language === 'hinglish'
                    ? 'Hinglish mein, jaise tum bolte ho' : 'English mein, jaise tum likhte ho';
            var avgW = Math.round((st.avg_sentence_words || ownStats().avgWords) * 10) / 10;
            var hinglish = st.language === 'hinglish';
            var hindiLang = st.language === 'hindi';
            showCard([
                'Tum ' + lang + ' — ' + (avgW <= 7 ? 'chhote, seedhe message' : avgW <= 14 ? 'medium lines' : 'lambi lines') +
                    ' (avg ' + avgW + ' shabd/message), shabd jo baar-baar aate hain: ' + (top || '—') + '.',
                (countFact || 'Tumhare ' + count + ' messages se persona bana' +
                    (excluded ? ', dusron ke ' + excluded + ' exclude hue.' : '.')) +
                    ' Yaadein: ' + (data.memory_chunks || 0) + ' hisse.',
                thirdFact(sample)
            ], isSample
                ? 'Ye sample chats se bana hoon, tumhari asal lines se nahi. Andaaz aisa hoga — apni file doge to bilkul tum jaisa. Ek sachhi line bol.'
                : hindiLang
                ? 'तुम्हारी ' + usedCount + ' पंक्तियाँ पढ़ीं' +
                    (excluded ? ', दूसरों की ' + excluded + ' अलग रखीं' : '') +
                    '। अब तुम्हारी आवाज़ में बोलता हूँ। मैं तुम ही हूँ — एक सच्ची पंक्ति बोलो।'
                : hinglish
                ? 'Tumhari ' + usedCount + ' lines padhi' +
                    (excluded ? ', dusron ke ' + excluded + ' exclude kiye' : '') +
                    '. Ab tumhari awaaz mein bolta hoon. Main tu hi hoon — ek sachhi line bol.'
                : 'Read ' + usedCount + ' of your lines' +
                    (excluded ? ', excluded ' + excluded + ' from everyone else' : '') +
                    '. I write like you now. It\'s me, you. Say one honest line.');
        }).catch(local);
    }
    function useOwnLines(messages, name, excluded, isSample) {
        var own = messages.join('\n\n');
        if (own.split(/\s+/).filter(Boolean).length < 20) {
            note('Itni kam lines se awaaz nahi banti. Thodi lambi chat export karo, ya neeche sample chats se try karo.');
            return;
        }
        buildPersona(own, name, messages.length, excluded || 0, isSample);
    }
    function handleText(text, filename) {
        // Binary junk .txt naam se aa jaye to junk persona mat banao.
        var bad = (text.match(/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]/g) || []).length;
        if (text.length > 200 && bad / text.length > 0.02) {
            note('Ye file text nahi lagti. WhatsApp se chat export karke .txt ya .zip bhejo, ya sample chats se try karo.');
            return;
        }
        var speakers = /\.eml$|\.mbox$/i.test(filename || '')
            ? parseEmails(text) : parseWhatsApp(text);
        if (speakers.length >= 2) {
            var step = document.getElementById('speaker-step');
            var chips = document.getElementById('speaker-chips');
            if (step && chips) {
                chips.innerHTML = '';
                speakers.slice(0, 20).forEach(function (s) {
                    var b = document.createElement('button');
                    b.className = 'speaker-chip';
                    b.textContent = s.name + ' · ' + s.messages.length + ' lines';
                    b.addEventListener('click', function () {
                        useOwnLines(s.messages, s.name,
                            Math.max(0, (speakers.total || 0) - s.messages.length));
                    });
                    chips.appendChild(b);
                });
                step.hidden = false;
                note('Chat mil gayi. Sirf tumhari lines padhunga — baaki sab yahin, is device par, reh jayega.');
                return;
            }
        }
        if (speakers.length === 1)
            return useOwnLines(speakers[0].messages, speakers[0].name,
                Math.max(0, (speakers.total || 0) - speakers[0].messages.length));
        useOwnLines(text.split(/\n+/).filter(function (l) { return l.trim(); }), 'you');
    }
    function handleFile(file) {
        if (!file)
            return;
        if (file.size > 25 * 1024 * 1024) {
            note('File bahut badi hai (25MB se zyada). Chhoti export try karo.');
            return;
        }
        note('Padh raha hoon: ' + file.name + ' …');
        var read = /\.zip$/i.test(file.name)
            ? file.arrayBuffer().then(unzipText)
            : file.text();
        read.then(function (text) { handleText(text, file.name); })
            .catch(function () {
            note('Ye file padh nahi paya. WhatsApp se chat export karke .txt ya .zip bhejo, ya sample chats se try karo.');
        });
    }
    if (dropZone && uploadInput) {
        dropZone.addEventListener('click', function () { uploadInput.click(); });
        dropZone.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                uploadInput.click();
            }
        });
        uploadInput.addEventListener('change', function () {
            handleFile(uploadInput.files[0]);
            uploadInput.value = ''; // wahi file dobara chunne par bhi chale
        });
        ['dragover', 'dragenter'].forEach(function (ev) {
            dropZone.addEventListener(ev, function (e) { e.preventDefault(); dropZone.classList.add('drag'); });
        });
        ['dragleave', 'drop'].forEach(function (ev) {
            dropZone.addEventListener(ev, function (e) { e.preventDefault(); dropZone.classList.remove('drag'); });
        });
        dropZone.addEventListener('drop', function (e) {
            handleFile(e.dataTransfer && e.dataTransfer.files[0]);
        });
    }
    // Bina upload ke pehle dekh lo: nakli par asal-jaisi Hinglish chats.
    var SAMPLE_CHATS = [
        'yaar aaj phir late ho gaya, alarm hi nahi baja 😅',
        'nahi bhai sach mein, kal se pakka subah uthunga',
        'mummy ne bola tha khana kha ke ja, suna hi nahi maine',
        'job ka scene thoda tight hai par ho jayega, tension mat le',
        'main loser nahi hoon yaar, bas time lag raha hai',
        'aaj gym gaya tha, 50 pushup mare, full feel aaya 💪',
        'tu bata, tera kya chal raha hai? sach bata',
        'paise kam hain par dil bada hai apna, samjha kar',
        'raat ko neend nahi aati, dimaag chalta rehta hai bas',
        'ek din sab theek hoga, main khud ko yahi bolta hoon roz',
        'chai peete peete soch raha tha, life kitni ajeeb hai',
        'nahi yaar haar nahi manunga, itna to pakka hai',
        'kal interview hai, thoda darr lag raha hai sach mein',
        'ho jayega bhai, apun ne isse bura time dekha hai',
        'aaj akela lag raha tha, isliye tujhe message kiya',
        'tu hai to sab hai, baaki duniya jaaye bhaad mein 😂',
        'padhai mein mann nahi lagta par karna to padega',
        'chhota step roz, bas yahi formula hai apna',
        'sach bolun to thak gaya hoon, par rukna nahi hai',
        'kal subah jaldi uth ke phir se shuru karunga, pakka'
    ];
    var sampleDataBtn = document.getElementById('sample-data');
    if (sampleDataBtn)
        sampleDataBtn.addEventListener('click', function () {
            // Sample ko kai baar jodo taaki style pakda jaye, asal chat jaisa lage.
            var lines = [];
            for (var i = 0; i < 6; i++)
                lines = lines.concat(SAMPLE_CHATS);
            useOwnLines(lines, 'you', 0, true);
        });
    function clearLocalPersona() {
        // "Deleted" matlab yahan bhi gaya: sample, history, style, facts sab.
        sampleText = '';
        history = [];
        styleProfile = null;
        ownerToken = null;
        personaFacts = [];
        uploadInfo = null;
        greetingOverride = null;
        quotedOwn = Object.create(null);
        usedBase = {};
        isSampleData = false;
        if (log)
            log.innerHTML = ''; // purani baat screen par bhi na dikhe
    }
    if (deleteBtn)
        deleteBtn.addEventListener('click', function () {
            if (!personaId)
                return;
            var id = personaId;
            var token = ownerToken;
            personaId = null;
            deleteBtn.hidden = true;
            clearLocalPersona();
            fetch(config().apiBase + '/v1/persona/' + encodeURIComponent(id), { method: 'DELETE', credentials: 'include', headers: token ? { 'X-Owner-Token': token } : {} })
                .then(function (res) {
                // 404 = pehle hi gaya (expire/restart); baaki fail par jhooth nahi.
                addMsg('self', (res.ok || res.status === 404)
                    ? 'Deleted. Your lines, your persona — gone from the brain. I am just the demo again.'
                    : 'Delete server par confirm nahi hua. Persona 2 ghante mein khud expire ho jayega; yahan ki lines saaf kar di hain.');
            })
                .catch(function () {
                addMsg('self', 'Delete server tak nahi pahuncha. Persona 2 ghante mein khud expire ho jayega; yahan ki lines saaf kar di hain.');
            });
            setMode('local');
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
        // 20,000 se lamba: chup-chaap local par mat giro, saaf bolo.
        if (text.length > 20000) {
            setTimeout(function () { finish(tooLongMsg(text), mode === 'brain'); }, 300);
            return;
        }
        brainReply(text).then(function (reply) {
            if (reply && typeof reply === 'object')
                finish(tooLongMsg(text), mode === 'brain');
            else if (reply)
                finish(reply, true);
            else
                setTimeout(function () { finish(styleEcho(localReply(text)), false); }, 500);
        });
    });
    // Small handle for tests/debugging in the console.
    window.JIKO_DEMO = { config: config, localReply: localReply, mode: function () { return mode; }, profile: function () { return styleProfile; }, persona: function () { return personaId; }, parseWhatsApp: parseWhatsApp };
})();
