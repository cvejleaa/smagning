#!/usr/bin/env node
// Afledt af TactiVAR (tools/hook-farlige.mjs, PR 774) – opgørelsen står i docs/plans/selen-afledning.md.
// Faste regler, der ikke må afhænge af at nogen husker dem (CLAUDE.md, "Selen" lag 3):
// en PreToolUse-hook på Bash (.claude/settings.json) kalder `vurder(kommando)`; exit 2 afviser kaldet,
// og teksten på stderr er det, den der kørte kommandoen får at se.
//
// Et sikkerhedsnet mod UHELD, ikke mod fjendtlig kode: en regel genkendes POSITIVT på en kommando, der STARTER med det forbudte
// (efter ; & | linjeskift ( { ! `, `$(`, then/do/else, sudo/env/time/nohup, ENV=værdi foran, og kun UDEN FOR citerede tekster; indholdet af `sh -c "…"` vurderes for sig –
// så en PR-tekst, en commit-besked eller et `echo`, der blot NÆVNER ordene, ikke afvises. Heredoc-indhold ses ikke som kommandoer.
// Kendte huller (kan ikke fanges med regex): `git commit -F fil` (beskeden ses ikke), variabler sat på en tidligere linje, kommandoer bygget af strenge (`eval`, `F=firebase; $F deploy`, `echo … | sh`, `node -e`),
// `bash -lc`/`sh -ec` (kun `-c` ses), `npx -p firebase-tools firebase deploy`/`yarn firebase deploy`, `gh workflow run "<navn>"` og `gh run rerun`, `curl` mod GitHub-API'et.
// Mærkerne (GODKENDT_AF_BRUGER=ja, FIREBASE_AUTH_EMULATOR_HOST=…) søges i HELE kommandoen, ikke kun foran den afviste del: `GODKENDT_AF_BRUGER=ja echo; firebase deploy` slipper igennem.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const ENV = String.raw`(?:[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|\S*)\s+)*`;
const GRÆNSE = String.raw`(?:^|[;&|\n(){!\x60]|\$\(|\b(?:then|do|else)\s|\b(?:sudo|env|time|nohup|exec|command)\s+(?:-\S+\s+)*)\s*`;
const START = GRÆNSE + ENV + String.raw`(?<cmd>`;               // fortsættes af regelens kommando og lukkes med `)`
const GIT = String.raw`git(?:\s+(?:-C\s+\S+|-c\s+\S+|--[\w-]+(?:=\S+)?))*\s+`;
// Mærket, brugeren selv giver ved at bede om handlingen (i dette projekt deployer main automatisk; manuel udrulning og skrivning i produktions-Auth er undtagelser).
const GODKENDT = /(?:^|\s)GODKENDT_AF_BRUGER=ja\s/;
const MODEL = /\b(?:Claude[ -]?(?:Opus|Sonnet|Haiku|Fable)|claude-(?:opus|sonnet|haiku|fable)|(?:Opus|Sonnet|Haiku|Fable)[ -]?\d+\.\d)/i;

const regel = (navn, kommando, grund, ekstra = {}) => ({ navn, re: new RegExp(START + kommando + ')', 'gd'), grund, ...ekstra });
export const REGLER = [
  regel('manuel deploy', String.raw`(?:npx\s+(?:-y\s+|--yes\s+)?)?(?:\S*\/)?firebase(?:-tools)?\b[^\n;&|]*?\s(?:deploy|hosting:channel:deploy|hosting:clone)\b`,
    'Deploy sker ved push til main via deploy.yml (README, "Deploy"). `firebase deploy` lægger ARBEJDSTRÆET ud (ugennemgået, måske ukommitteret kode og regler), og næste merge overskriver det uden spor. Manuel udrulning kun når brugeren i denne samtale har bedt om netop den: sæt GODKENDT_AF_BRUGER=ja foran – og foretræk `gh workflow run deploy.yml --ref main` (deployer præcis main).',
    { mærke: GODKENDT }),
  regel('npm run deploy', String.raw`(?:npm(?:\s+-\S+(?:\s+[^\s-]\S*)?)*\s+run(?:-script)?|yarn(?:\s+run)?|pnpm(?:\s+run)?)(?:\s+-\S+)*\s+deploy(?::rules)?(?![\w:-])`,
    'Deploy sker ved push til main via deploy.yml (README, "Deploy"). `firebase deploy` lægger ARBEJDSTRÆET ud (ugennemgået, måske ukommitteret kode og regler), og næste merge overskriver det uden spor. Manuel udrulning kun når brugeren i denne samtale har bedt om netop den: sæt GODKENDT_AF_BRUGER=ja foran – og foretræk `gh workflow run deploy.yml --ref main` (deployer præcis main).',
    { mærke: GODKENDT }),
  regel('dispatch af deploy.yml', String.raw`gh(?:\s+(?:-R|--repo)(?:\s+|=)\S+)?\s+api\b[^\n;&|]*\/workflows\/deploy\.yml\/dispatches\b|gh(?:\s+(?:-R|--repo)(?:\s+|=)\S+)?\s+workflow\s+run\b[^\n;&|]*?(?:(?<![\w-])["']?(?:\S*\/)?deploy\.yml\b|Deploy til Firebase)`,
    'deploy.yml startes af et push til main. Manuel dispatch kun når brugeren i denne samtale har bedt om netop den udrulning: sæt GODKENDT_AF_BRUGER=ja foran, og brug `--ref main` (en anden gren deployer ugennemgået kode).',
    { mærke: GODKENDT }),
  // Skriver i produktions-Auth (en brugers adgangskode): scriptet er frit mod emulatoren; workflowet kører ALTID i produktion (en lokal miljøvariabel påvirker ikke en GitHub-kørsel).
  regel('sæt adgangskode i produktion', String.raw`node\b[^\n;&|]*?set-password\.mjs\b`,
    'Det skriver en brugers adgangskode i produktions-Auth: spørg brugeren først og sæt GODKENDT_AF_BRUGER=ja foran. Lokalt mod emulatoren: sæt FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 foran.',
    { mærke: /(?:^|\s)(?:GODKENDT_AF_BRUGER=ja|FIREBASE_AUTH_EMULATOR_HOST=[\w.-]+:\d+)\s/ }),
  regel('dispatch af set-password.yml', String.raw`gh(?:\s+(?:-R|--repo)(?:\s+|=)\S+)?\s+api\b[^\n;&|]*\/workflows\/set-password\.yml\/dispatches\b|gh(?:\s+(?:-R|--repo)(?:\s+|=)\S+)?\s+workflow\s+run\b[^\n;&|]*?(?:(?<![\w-])["']?(?:\S*\/)?set-password\.yml\b|Sæt adgangskode)`,
    'Workflowet "Sæt adgangskode" skriver altid i produktions-Auth (emulator-mærket gælder ikke): spørg brugeren først og sæt GODKENDT_AF_BRUGER=ja foran.',
    { mærke: GODKENDT }),
  regel('force-push', GIT + String.raw`push\b[^\n;&|]*(?:\s--force(?!-with-lease)\b|\s-[A-Za-z]*f[A-Za-z]*(?=\s|$)|\s\+\S|\s--mirror\b)`,
    'Ingen force-push og ingen omskrivning af historik (CLAUDE.md, "Faste regler"); --force-with-lease er tilladt.'),
];
// Modelnavn i en commit-besked (CLAUDE.md, "Faste regler"). Kun navne i modelform (Claude Sonnet, claude-opus, Sonnet 5.5) – ikke ordet "opus" som sådan.
const COMMIT = new RegExp(START + GIT + String.raw`commit\b)`, 'gd');
const MODEL_GRUND = 'Skriv aldrig modelnavn i commits (CLAUDE.md, "Faste regler"); trailer er kun Claude-Session – udelad en Co-Authored-By-linje med modelnavn (en commit, der legitimt handler om appens AI_MODEL, kan gennemføres med GODKENDT_AF_BRUGER=ja foran). Gælder commit-beskeder; PR-tekster dækkes ikke af hooken.';
function iCitat(k, pos) {            // er tegn nr. pos inde i en '…' eller "…"?
  let q = null;
  for (let i = 0; i < pos; i++) { const c = k[i]; if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; }
  return q !== null;
}
const udenHeredoc = (k) => k.replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n[ \t]*\2(?=\n|$)/g, (m) => m.slice(0, m.indexOf('\n')));
function træf(re, k) {               // første forekomst uden for citat 
  for (const m of k.matchAll(re)) {
    const pos = m.indices.groups.cmd[0];
    if (!iCitat(k, pos)) return m;
  }
  return null;
}

// Kun selve commit-kommandoen: skær ved første ; | && || uden for citat (en senere `gh pr create --body "…Sonnet 5.5…"` i kæden er ikke en commit-besked). Linjeskift skæres ikke (heredoc-beskeder).
function commitDel(k, fra) {
  let q = null;
  for (let i = fra; i < k.length; i++) { const c = k[i]; if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === ';' || c === '|' || (c === '&' && k[i + 1] === '&')) return k.slice(fra, i); }
  return k.slice(fra);
}

export function vurder(kommando, dybde = 0) {
  const rå = String(kommando || '');
  const k = udenHeredoc(rå);
  for (const r of REGLER) { const m = træf(r.re, k); if (m && !(r.mærke && r.mærke.test(k))) return { blok: true, regel: r.navn, grund: r.grund }; }
  if (dybde < 2) for (const m of k.matchAll(/\b(?:sh|bash|zsh)\s+-c\s+(["'])([\s\S]*?)\1/g)) { const v = vurder(m[2], dybde + 1); if (v.blok) return v; }   // sh -c "…": indholdet vurderes som en kommando
  const c = [...k.matchAll(COMMIT)].find((m) => !iCitat(k, m.indices.groups.cmd[0]) && MODEL.test(commitDel(rå, m.index)));   // ALLE commits i kæden, ikke kun den første
  if (c && !GODKENDT.test(k)) return { blok: true, regel: 'modelnavn i commit', grund: MODEL_GRUND };
  return { blok: false };
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  let rå = '';
  try { rå = fs.readFileSync(0, 'utf8'); } catch { /* ingen stdin */ }
  let kommando = '';
  try { kommando = JSON.parse(rå)?.tool_input?.command ?? ''; } catch { process.exit(0); }
  const v = vurder(kommando);
  if (v.blok) { process.stderr.write(`Afvist af tools/hook-farlige.mjs (${v.regel}): ${v.grund}\n`); process.exit(2); }
}
