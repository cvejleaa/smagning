# Selen i smagning – opgørelse over afledningen fra TactiVAR (15/12)

Kilde: cvejleaa/TactiVAR, PR 774 (main d770056): `tools/hook-farlige.mjs`, `tests/unit/hook-farlige.test.mjs`, `.claude/settings.json`,
`docs/plans/_skabelon-klump.md` og afsnittet "Selen" + to bullets i `CLAUDE.md`. Brugerens ønske: "Ja, overfør Selen til smagning".
Reglen "En afledning er først færdig med en opgørelse" (CLAUDE.md, Faste regler): hvert element er med, generaliseret eller udeladt.

| Element i kilden | Dom | Begrundelse |
|---|---|---|
| Hookens struktur (START/GRÆNSE/ENV, citat- og heredoc-håndtering, `sh -c`-rekursion, main-vagt via realpath, fail-open ved ulæseligt input) | med, uændret | Selve maskineriet er projektuafhængigt og var gennemgået i TactiVAR (49+ mutanter); de NYE dele her (GODKENDT-mærket, adgangskode-reglerne, model-undtagelsen) er mutationstestet af Test Manager i smagning (58 mutanter + egne kontrolmutanter). |
| Regel: manuel deploy (`firebase … deploy`, `hosting:channel:deploy`, `hosting:clone`) | generaliseret | I TactiVAR er deploy kun via workflowet. Her står manuel deploy i README og som `npm run deploy` – så reglen får en undtagelse: mærket `GODKENDT_AF_BRUGER=ja`, når brugeren selv har bedt om udrulningen. |
| Regel: `npm|yarn|pnpm run deploy[:rules]` | generaliseret | Samme som ovenfor (samme mærke). |
| Regel: dispatch af `deploy.yml` med mærket `DEPLOY_VAGT_SHA` | generaliseret | Her findes ingen Deploy-vagt; `workflow_dispatch` på deploy.yml er README'ens egen "Run workflow"-vej. Reglen står, men åbnes af `GODKENDT_AF_BRUGER=ja` i stedet for `DEPLOY_VAGT_SHA`. |
| Regel: force-push (`--force`, `-f` samlet, `+refspec`, `--mirror`, `git -C/-c … push`) | med, uændret | Samme historik-regel. |
| Regel: modelnavn i commit-beskeder | med, tilpasset | Samme regel som smagnings CLAUDE.md ("Skriv aldrig modelnavn"). Men produktet har selv `AI_MODEL = "claude-opus-5"` (public/app.js) – en commit om den funktion åbnes med `GODKENDT_AF_BRUGER=ja`. Om reglen skal indsnævres til tilskrivning og trailers er brugerens valg. |
| Regel: tunge kørsler mod live (`test:e2e`, `measure-*`, `saesongennemgang`, `playwright test` mod tactivar.web.app) | udeladt | Intet af det findes her: `tests/e2e.mjs` kører kun mod emulatorer (PROJECT smagning-286ed, 127.0.0.1), der er ingen røgtest mod live og ingen Spark-båndbreddekvote (#551) at beskytte. Findes der senere en kørsel mod live, tilføjes en regel + test. |
| (Ny, ikke i kilden) Regel: `tools/set-password.mjs` og workflowet "Sæt adgangskode" | tilføjet | Det er smagnings eneste skrivning i produktions-Auth. Fri mod emulatoren (`FIREBASE_AUTH_EMULATOR_HOST=…` foran); ellers mærket `GODKENDT_AF_BRUGER=ja`. |
| Testfilens opbygning (BLOK/TILLAD-lister, "hver regel har et afvist eksempel", hook-som-proces, settings-ledning, symlink/mellemrum) | med, tilpasset | Eksemplerne er omskrevet til smagnings regler og navne; mærke-bånd er nye (`XGODKENDT_AF_BRUGER=ja`, `GODKENDT_AF_BRUGER=nej`, tom emulatorværdi). |
| `.claude/settings.json` (PreToolUse på Bash) | med, uændret | Filen fandtes ikke her. |
| `docs/plans/_skabelon-klump.md` | med, tilpasset | "Grøn CI: check-run `test`" → lokale kørsler (`npm test`, `npm run test:e2e`), fordi projektet ikke har CI. |
| CLAUDE.md "Selen"-afsnittet (7 lag, eksekveringsløkke, overlevering) | med, tilpasset | "Typetjek" (lag 5) er udeladt – projektet har ingen. `engines.node >=22` er taget med (glob i `node --test`); kildens præcise `>=22.23.4` hører til TactiVARs sikkerhedstjek og er udeladt. Udeladt: Spilførerne, `Opgaverne`-labels, CI-minutter og kladde/klar-reglen (findes ikke her). Tilføjet: at et merge til `main` deployer automatisk uden CI-port. |
| CLAUDE.md-bullet "Ingen force-push" | med, tilpasset | "allerede flettet" er udeladt, så undtagelsen (`--force-with-lease` på egen gren) er blevet bredere; hooken skelner ikke mellem egen gren og `main` (kendt hul). |
| CLAUDE.md "Farlige kommandoer" | udfyldt | Var en åben `[TILPAS]`. Kildens sætning om gemmeformat/migrering er ikke taget med ordret: nærmeste parallel her er en ændring af `firestore.rules` eller datamodellen, der ikke passer til eksisterende dokumenter og rammer brugerne ved næste merge (dækkes af trin 4: tør-kørsel først, spørg ved skrivning i produktionsdata). |
| `npm test` | tilføjet | Her fandtes ingen unit-test-kommando; `node --test "tests/unit/**/*.test.mjs"`. |
| Deploy-vagt, CI-scope/Bevis, kladde-regler, `tools/ci-*.mjs` | udeladt | Findes ikke i smagning. |

Åbent (ikke en del af Selen): "Spejlede/delte filer" og de øvrige `[TILPAS]` i CLAUDE.md og `.claude/agents/` er stadig ikke udfyldt (README, "Kendt gæld").

Test Manager 15/12 (58 mutanter): emulator-mærket åbnede også workflow-dispatch (rettet: egen regel `dispatch af set-password.yml`), mærke-mutanterne `…=jax` og `X…EMULATOR_HOST` er dræbt med tests, `START` uforankret er nu rød, npm-/node-flag og `--repo` er dækket, og model-reglen rammer kun selve commit-kommandoen og kun versionsform (`Sonnet 5.5`). Resten af bypasses er kendte huller (CLAUDE.md, "Selen" lag 3).

Quality Control 15/12 (opus): trin 4's `[TILPAS]` udfyldt ("grøn kørsel" = lokale kørsler, merge = deploy), Test-kommandoer rettet, workflow-visningsnavne og emulator-mærkets form (vært:port) dækket, begrundelsen for deploy-reglen (arbejdstræet, ikke main) og `--ref main` skrevet ind. Åbent: `main` deployer uden CI-port (README, "Kendt gæld" – bør løftes til brugeren som beslutning: bloker `git push origin main`? opsæt CI?), `.claude/agents/release-manager.md` landskabstabel er stadig `[TILPAS]`.
