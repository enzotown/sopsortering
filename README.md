# Sopsortering med Kotten

Kotten har varit i staden och handlat. En sak i taget står på bänken — mjölkkartong,
tidning, plastflaska, bananskal — och barnet drar den till rätt tunna: **papper**,
**plast** eller **mat**. Sex saker, sedan fest där alla nio sakerna sorteras fritt.

- Live: https://sopsortering.shipholm.dev
- Ålder: 4–7 år. Ingen läsning krävs — rösten säger sakens namn, tunnorna har färg och bild.
- Ingen förlust, inga minuspoäng. Fel tunna ger ett vänligt nej och skakar till; efter två
  försök lyser rätt tunna. Tunnlocket öppnar sig när saken är på väg ner.
- Tryck på en tunna fungerar också när saken står på bänken, om barnet hellre pekar än drar.

## Vad det tränar

Sortering efter **material** — en annan egenskap än färg och storlek som Två sätt att
sortera (post 24) använder. Barnet måste känna igen vad saken är gjord av (papper, plast,
matrester) och hålla två saker i huvudet samtidigt: vad saken är och vad tunnan tar.
Nio ritade saker ger också ordförråd: mjölkkartong, tidning, äggkartong, flaska,
plastpåse, yoghurtburk, bananskal, äppelskrutt, brödskiva. Det är samma vardagskunskap
som förskolans återvinning bygger på, men utan regler och utan att något kan gå förlorat.

## AI i appen

Innehållet (sakerna, meningarna Kotten säger och upplägget) är skrivet av en AI när
spelet byggdes och ligger färdigt som data i appen. **Inget skickas till AI när barnet
spelar**, inget barns data lämnar enheten och barnet kan inte få ett oväntat svar.
Rösterna är förinspelade filer som ligger i appen.

## Teknik

En sida, ingen server, inga beroenden. `index.html` + `app.js` (canvas), `kotten.js`
(figuren), `ljud/` (förinspelad svensk röst), `sw.js` (offline) och
`manifest.webmanifest` (hemskärm). Allt ritas i canvas — inga emoji, inga externa bilder.

Testkrok: `window.__ss` med `state()`, `start()`, `svar(i)`, `dra(i)`, `svaraFest(i, tunna)`,
`festItem(i)`, `layout()` och `errs()`.