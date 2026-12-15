// Hooken tools/hook-farlige.mjs afviser de kommandoer, CLAUDE.md kalder farlige – og lader de tilladte køre.
// Afledt af TactiVAR (PR 774); opgørelsen står i docs/plans/selen-afledning.md.
// Mutationer, der skal give rødt: fjern en regel fra REGLER ·
// fjern GODKENDT-mærket (så kan brugerens egen udrulning ikke gennemføres) · fjern emulator-undtagelsen på set-password ·
// fjern `(?!-with-lease)` · fjern `(?:^|\s)` foran mærket (så passerer `XGODKENDT_AF_BRUGER=ja`) · gør mærket uden `\s` til sidst (så passerer `…=jax`) ·
// giv set-password.yml emulator-mærket (så passerer workflow-dispatch med FIREBASE_AUTH_EMULATOR_HOST) · gør START uforankret (så rammes `echo firebase deploy`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { vurder, REGLER } from '../../tools/hook-farlige.mjs';

const BLOK = [
  ['firebase deploy --only hosting', 'manuel deploy'],
  ['firebase deploy --only firestore:rules', 'manuel deploy'],
  ['cd x && npx firebase deploy --only firestore:rules', 'manuel deploy'],
  ['FOO=1 firebase deploy', 'manuel deploy'],
  ['FOO="a b" firebase deploy', 'manuel deploy'],
  ['echo hej\nfirebase deploy', 'manuel deploy'],
  ['sh -c "firebase deploy"', 'manuel deploy'],
  ["bash -c 'cd x && firebase deploy --only hosting'", 'manuel deploy'],
  ['sudo firebase deploy', 'manuel deploy'],
  ['env X=1 firebase deploy', 'manuel deploy'],
  ['(firebase deploy)', 'manuel deploy'],
  ['if true; then firebase deploy; fi', 'manuel deploy'],
  ['./node_modules/.bin/firebase deploy', 'manuel deploy'],
  ['npx -y firebase-tools deploy', 'manuel deploy'],
  ['firebase --project smagning-286ed deploy --only firestore:rules', 'manuel deploy'],
  ['firebase hosting:channel:deploy x', 'manuel deploy'],
  ['GODKENDT_AF_BRUGER=nej firebase deploy', 'manuel deploy'],
  ['XGODKENDT_AF_BRUGER=ja firebase deploy', 'manuel deploy'],
  ['npm run deploy', 'npm run deploy'],
  ['npm run deploy:rules', 'npm run deploy'],
  ['npm --prefix . run deploy', 'npm run deploy'],
  ['yarn deploy', 'npm run deploy'],
  ['pnpm run deploy:rules', 'npm run deploy'],
  ['gh api -X POST repos/cvejleaa/smagning/actions/workflows/deploy.yml/dispatches -f ref=main', 'dispatch af deploy.yml'],
  ['gh workflow run deploy.yml', 'dispatch af deploy.yml'],
  ['gh workflow run "deploy.yml"', 'dispatch af deploy.yml'],
  ['gh workflow run --ref main deploy.yml', 'dispatch af deploy.yml'],
  ['gh -R cvejleaa/smagning workflow run .github/workflows/deploy.yml', 'dispatch af deploy.yml'],
  ['node tools/set-password.mjs bo@test.dk nykode123', 'sæt adgangskode i produktion'],
  ['cd x && node ./tools/set-password.mjs bo@test.dk nykode123', 'sæt adgangskode i produktion'],
  ['FIREBASE_AUTH_EMULATOR_HOST= node tools/set-password.mjs bo@test.dk nykode123', 'sæt adgangskode i produktion'],
  ['gh workflow run set-password.yml -f email=bo@test.dk', 'dispatch af set-password.yml'],
  ['gh api -X POST repos/cvejleaa/smagning/actions/workflows/set-password.yml/dispatches -f ref=main', 'dispatch af set-password.yml'],
  // emulator-mærket gælder IKKE workflowet (det kører altid i produktion) – TM-fund
  ['FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 gh workflow run set-password.yml -f email=a -f password=b', 'dispatch af set-password.yml'],
  ['FIREBASE_AUTH_EMULATOR_HOST=1 gh api -X POST repos/x/y/actions/workflows/set-password.yml/dispatches -f ref=main', 'dispatch af set-password.yml'],
  ['gh --repo cvejleaa/smagning workflow run deploy.yml', 'dispatch af deploy.yml'],
  ['gh workflow run "Deploy til Firebase"', 'dispatch af deploy.yml'],
  ['gh workflow run "Sæt adgangskode for bruger" -f email=a', 'dispatch af set-password.yml'],
  ['FIREBASE_AUTH_EMULATOR_HOST="" node tools/set-password.mjs a b', 'sæt adgangskode i produktion'],
  ["FIREBASE_AUTH_EMULATOR_HOST='' node tools/set-password.mjs a b", 'sæt adgangskode i produktion'],
  ['FIREBASE_AUTH_EMULATOR_HOST=$IKKE_SAT node tools/set-password.mjs a b', 'sæt adgangskode i produktion'],
  ['FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1 node tools/set-password.mjs a b', 'sæt adgangskode i produktion'],
  ['GODKENDT_AF_BRUGER=jax firebase deploy', 'manuel deploy'],
  ['XFIREBASE_AUTH_EMULATOR_HOST=1 node tools/set-password.mjs a b', 'sæt adgangskode i produktion'],
  ['node --no-warnings tools/set-password.mjs a b', 'sæt adgangskode i produktion'],
  ['node --env-file=.env tools/set-password.mjs a b', 'sæt adgangskode i produktion'],
  ['node "tools/set-password.mjs" a b', 'sæt adgangskode i produktion'],
  ['cd tools && node set-password.mjs a b', 'sæt adgangskode i produktion'],
  ['npm --silent run deploy', 'npm run deploy'],
  ['npm -s run deploy', 'npm run deploy'],
  ['npm run -s deploy', 'npm run deploy'],
  ['npm run --silent deploy:rules', 'npm run deploy'],
  ['npm -w x run deploy', 'npm run deploy'],
  ['npm --prefix=. run deploy', 'npm run deploy'],
  ['git commit -m "x" && echo ok\ngit commit -m "Claude 4 Sonnet 5.5"', 'modelnavn i commit'],
  ['git commit -m "bygget med Claude Sonnet"', 'modelnavn i commit'],
  ['git commit -m "ret\n\nCo-Authored-By: claude-sonnet-5-5 <a@b.c>"', 'modelnavn i commit'],
  ['git push --force origin x', 'force-push'],
  ['git push -f origin x', 'force-push'],
  ['git push origin +x', 'force-push'],
  ['git push -uf origin x', 'force-push'],
  ['git push origin x -fu', 'force-push'],
  ['git -C /x push --force', 'force-push'],
  ['git -c a=b push -f', 'force-push'],
  ['git push --mirror', 'force-push'],
  ['cd x && git push --force origin y', 'force-push'],
  ['git commit -m "ret fejl\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"', 'modelnavn i commit'],
  ['git commit -m "bygget med Sonnet 5.5"', 'modelnavn i commit'],
  ['git -c user.name=x commit -m "bygget af Claude Opus"', 'modelnavn i commit'],
  ['git commit -m "ret\n\nCo-Authored-By: Claude Opus 5.5 <a@b.c>"', 'modelnavn i commit'],
  ['git commit -m x <<EOF\nsonnet 5.5\nEOF', 'modelnavn i commit'],
];
const TILLAD = [
  'GODKENDT_AF_BRUGER=ja firebase deploy --only firestore:rules',
  'GODKENDT_AF_BRUGER=ja npm run deploy',
  'GODKENDT_AF_BRUGER=ja gh workflow run deploy.yml',
  'GODKENDT_AF_BRUGER=ja node tools/set-password.mjs bo@test.dk nykode123',
  'FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node tools/set-password.mjs bo@test.dk nykode123',
  'gh workflow run my-deploy.yml',
  'npm run emulators', 'npm run test:e2e', 'npm test', 'npm run deploy-check',
  'firebase emulators:start --only auth,firestore,hosting',
  'git commit -m "ret navnet: opus-agenten og haiku-afsnittet"',
  'git commit -m "ret\n\nCo-Authored-By: Claude <noreply@anthropic.com>"',
  'git commit -m "tekst\n\nClaude-Session: https://claude.ai/code/session_x"',
  'git push origin claude/x', 'git push -u origin claude/x', 'git push --force-with-lease origin claude/x',
  'gh pr create --body "tekst\nfirebase deploy\nmere"',
  'git commit -m "a; firebase deploy"', 'git commit -m "tekst && npm run deploy"',
  'cat > x.md <<\'EOF\'\nnpm run deploy\nfirebase deploy\nnode tools/set-password.mjs a b\nEOF',
  "echo 'firebase deploy er forbudt' > /tmp/x",
  'gh api -X POST repos/cvejleaa/smagning/pulls -f title="npm run deploy-regel" -f body="Se deploy.yml/dispatches og set-password.yml"',
  'GODKENDT_AF_BRUGER=ja git commit -m "skift AI_MODEL fra claude-opus-5 til …"',
  'gh workflow run deploy-vagt-test.yml',
  'gh workflow run my-set-password.yml',
  'gh workflow run my-deploy.yml',
  // ucitat omtale af ordene er ikke en kommando (START er forankret – mutationen "START uforankret" gør disse røde)
  'echo firebase deploy', 'grep firebase deploy README.md', 'cat README.md | grep npm run deploy', 'echo node tools/set-password.mjs',
  'git commit -m "Opus 12 Years i smagsnoter"', 'git commit -m "Haiku 4 test og Sonnet 5 i fixture"',
  'git commit -m "ren besked" && gh pr create --body "Claude Sonnet 5.5"', 'git commit -m x; echo Sonnet 5.5',
  '',
];

for (const [k, regel] of BLOK) test(`afvises (${regel}): ${k.split('\n')[0].slice(0, 70)}`, () => {
  const v = vurder(k);
  assert.equal(v.blok, true, k); assert.equal(v.regel, regel);
});
for (const k of TILLAD) test(`tillades: ${k.split('\n')[0].slice(0, 70) || '(tom)'}`, () => assert.equal(vurder(k).blok, false, JSON.stringify(vurder(k))));

test('hver regel har en forklaring, og alle regler bruges af mindst ét afvist eksempel', () => {
  const brugt = new Set(BLOK.map(([, r]) => r));
  for (const r of REGLER) { assert.ok(r.grund.length > 20, r.navn); assert.ok(brugt.has(r.navn), `ingen test for ${r.navn}`); }
});

test('som hook: stdin-JSON med en farlig kommando giver exit 2 og en forklaring på stderr; en tilladt giver 0', () => {
  const kør = (kommando) => spawnSync('node', ['tools/hook-farlige.mjs'], { input: JSON.stringify({ tool_input: { command: kommando } }), encoding: 'utf8' });
  const rød = kør('firebase deploy');
  assert.equal(rød.status, 2); assert.match(rød.stderr, /manuel deploy/); assert.match(rød.stderr, /GODKENDT_AF_BRUGER/);
  assert.equal(kør('git status').status, 0);
  assert.equal(spawnSync('node', ['tools/hook-farlige.mjs'], { input: 'ikke json', encoding: 'utf8' }).status, 0, 'ulæselig input blokerer aldrig arbejdet');
});

test('.claude/settings.json kalder hooken på Bash (ellers er reglerne kun tekst)', () => {
  const s = JSON.parse(fs.readFileSync(new URL('../../.claude/settings.json', import.meta.url), 'utf8'));
  const h = s.hooks.PreToolUse.find((x) => x.matcher === 'Bash');
  assert.ok(h && h.hooks.some((c) => c.type === 'command' && c.command.includes('tools/hook-farlige.mjs')));
});

test('hooken kører også via symlink og sti med mellemrum (ellers er den tavst slået fra)', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hook mellemrum '));
  const l = path.join(d, 'hook.mjs'); fs.symlinkSync(path.resolve('tools/hook-farlige.mjs'), l);
  const r = spawnSync('node', [l], { input: JSON.stringify({ tool_input: { command: 'firebase deploy' } }), encoding: 'utf8' });
  fs.rmSync(d, { recursive: true });
  assert.equal(r.status, 2, r.stderr);
});
