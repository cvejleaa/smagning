# <klump> – <titel>  (skabelon: kopiér til docs/plans/<klump>-plan.md)

Selens lag 1, 5 og 7 (CLAUDE.md, "Selen"). §3 og §5 er klumpens ARBEJDSSTATUS – opgavernes status står i issues/PR'er, ikke her. Ét dokument pr. klump, committet og pushet efter hvert trin, så en ny
session – eller en workflow efter en container-genstart – kan tage over uden at gætte.

## 1. Mål og aftalt grænse
- Opgave (brugerens ord ordret): …
- Leverance og sti: …
- Tilladte ændringer (filer/mapper): …
- Grænse: højst 3 forsøg pr. trin; derefter delvis status (se 5).

## 2. Planen: trin, hvad hvert trin læser/skriver, og dets tjek
| # | Trin | Læser | Skriver | Tjek (kommando eller observerbart bevis) | Uafhængigt? |
|---|---|---|---|---|---|
| 1 | | | | | ja/nej |

## 3. Færdig-tjekliste (skrives FØR første kodelinje; hver linje peger på observerbart bevis)
- [ ] Alle tjek i 2 findes som kørbare kommandoer eller læsbare filer
- [ ] Hver ændring landede (grep/diff, ikke antagelse)
- [ ] Mutationer: den gamle/forkerte værdi gør testen RØD (begge tal i kommentaren)
- [ ] Rollerne: Test Manager + Quality Control (+ Security) kørt på det COMMITTEDE
- [ ] Lokale kørsler grønne: `npm test` og `npm run test:e2e` (emulatorer kørende) – projektet har endnu ingen CI
- [ ] …

## 4. Bevistabel (udfyldes undervejs; manglende bevis står synligt)
| Trin | Krav | Dom (bestået/rød/uafklaret) | Bevis (kommando + resultat, sti eller sha) |
|---|---|---|---|

## 5. Fremdrift (opdateres efter hvert trin – også ved afbrud)
- Trin: gjort / i gang / blokeret
- Resultater: præcise stier og shas
- Beslutninger: hvad der ændrede sig og hvorfor
- Åbne punkter: fejl, usikkerheder, hvad der blokerer
- Næste handling: det næste klare trin
- Ved delvis status (grænse eller blokering): hvad der er gjort, hvad der er tjekket, hvad der mangler – præcist.
