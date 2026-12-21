# JIKO live deploy — subah ka plan (Somil ke tap par)

Scope lock: **koi login nahi, koi public counter nahi.** Sirf demo
(upload se persona, asal brain se juda) + live site. Bas project hai.

## Kahan chalega (muft raasta)

| Hissa | Jagah | Config |
|---|---|---|
| Website (static, ped/fonts/wasm samet) | Vercel | `vercel.json` |
| Brain (Python/FastAPI) | Render free web service | `render.yaml` |
| Gateway (Go, rate-limit + proxy) | Render free web service | `render.yaml` |

Sach wali kami: Render free tier so jata hai — pehla jawab ~30–50s
lag sakta hai. Demo tab tak local jawab deta hai aur panel mein sach
likhta hai. Cloud par Ollama nahi hai, isliye brain ka jawab
rule-based generator se aata hai (user ki lines/andaaz se bandha hua);
`/health` ye khud bolta hai. Asli LLM chahiye to baad mein Ollama wala
host jodna hoga.

## Subah ke steps (ek batch, baar-baar tap nahi)

1. **Push** — ek batch mein, neeche wale professional commit messages
   ke saath. Binary 9 files (ped webp ×2, fonts ×6, wasm) + `ci.yml`
   zip se laptop push par jayengi:
   `workspace/project/jiko-source.zip`
2. **Render** — repo jodo, `render.yaml` blueprint se dono service
   banengi. `CORS_ORIGINS` mein website ka URL dalo
   (jaise `https://jiko.vercel.app`), `INTERNAL_STATS_TOKEN` apna
   rakho (andar ke 3 number padhne ke liye, public nahi hai).
3. **Vercel** — repo import, `vercel.json` website folder uthayega.
4. **Jodo** — `website/src/config.ts` mein `apiBase` = gateway ka URL
   (jaise `https://jiko-gateway.onrender.com`), `npm run build` website
   mein, phir ek chhota commit + deploy.
5. **Smoke** — phone par live site: demo kholo, sample chats se
   persona banao, ek line bhejo, crisis line check karo, Delete my
   data dabao.

## Env list (saaf)

Gateway: `BRAIN_URL` (Render khud dega), `CORS_ORIGINS`,
`RATE_LIMIT_PER_MINUTE=30`, `COOKIE_SECURE=true`, `TRUST_PROXY=true`,
`SESSION_SECRET` (Render generate karega).
Brain: `INTERNAL_STATS_TOKEN` (apna), `PERSONA_TTL_SECONDS=7200`
(default), `OLLAMA_URL` band rakha hai cloud par.
Website: koi key nahi, sirf `apiBase`.

## Privacy, sach mein

- File browser mein padhi jati hai; dusron ki lines device se bahar
  jati hi nahi (QC pack se parkha: leak test pass).
- Sirf user ki lines brain ko jati hain; persona server memory mein
  rehta hai, database mein nahi. Delete button turant mitata hai,
  2 ghante mein khud expire, restart par gaya.
- Andar ke 3 number (khula/shuru/pura) token ke bina band hain;
  page par koi counter nahi dikhta.

## Commit messages (taiyaar, ek batch)

1. `feat(demo): build the second self from uploaded chats, only the user's own lines`
2. `feat(brain): persona from writing sample with delete and two-hour expiry`
3. `feat(demo): persona card with three true facts before chat, correctable`
4. `fix(gateway): accept bare host:port BRAIN_URL from hosting platforms`
5. `chore(deploy): Render blueprint for brain and gateway, Vercel config for website`
6. `test(qc): ten-file upload pack with leak and injection checks`
7. `docs: no-login scope, honest deploy and privacy notes`

## Subah Somil ko sirf itna karna hai (tap list)

1. GitHub push ka approval tap (ek batch).
2. Laptop par zip khol kar ek push — binary 9 files + `ci.yml` isi se
   jayengi (snapshot push se binary jaati hi nahi, yehi pakka raasta
   hai; Vercel GitHub se uthayega to ped/fonts/wasm repo mein hona
   lazmi hai, warna live site par ped gayab hoga).
3. Render par GitHub se login karke repo jodna (blueprint khud
   padhega), `CORS_ORIGINS` + `INTERNAL_STATS_TOKEN` bharna.
4. Vercel par GitHub se login karke repo import karna.
5. Gateway ka URL milte hi `apiBase` bharna (Gendu karega, chhota
   commit), phir phone par smoke check.

`.vercelignore` taiyaar hai: screenshots (374MB), node_modules aur
andar ki files deploy mein nahi jayengi, public bhi nahi hongi.
Gateway timeout 90s rakha hai taaki soye hue brain ka pehla jawab
kat na jaye.
