# BRO ♠ MAFIA

Böngészőben futó, többjátékos partijáték egy helyiségben tartózkodó baráti társaságnak.
Mindenki a saját telefonjáról játszik – nincs telepítés, nincs regisztráció.

**Játékmódok:** 🕵️ Spyfall · 🎨 Fake Artist · 🎭 Fakin' It — Quick Play vagy Party Championship módban.

- 3–12 játékos (ajánlott 4–12), a host is ugyanúgy játszik
- QR-kódos és szobakódos csatlakozás, automatikus újracsatlakozás
- Opcionális TV / kivetítő nézet (`/tv/KÓD`) – szerepeket soha nem mutat
- Helyi hálózaton internet nélkül is működik; Cloudflare Tunnellel interneten át is
- Magyar felület, könnyen bővíthető más nyelvekkel
- Opcionális 18+ tartalom és ivós mód (mindig helyettesíthető alkoholmentesen / pontlevonással / kihívással)

> Szabályok: [GAME_RULES.md](GAME_RULES.md) · Architektúra: [ARCHITECTURE.md](ARCHITECTURE.md) ·
> Tervek: [ROADMAP.md](ROADMAP.md) · Távoli elérés: [docs/CLOUDFLARE_TUNNEL.md](docs/CLOUDFLARE_TUNNEL.md)

## Gyors indítás

Követelmény: **Node.js 20+** (ajánlott 22).

```bash
npm install
npm run build
npm run start          # http://localhost:3000  (LAN: http://<gép-IP>:3000)
```

A szerver indításkor kiírja a helyi hálózati címeket. A telefonok ugyanarra a WiFi-re
csatlakozva a lobbyban megjelenő **QR-kóddal** lépnek be.

| Parancs | Leírás |
|---|---|
| `npm run dev` | Fejlesztői mód: Vite (5173, hot reload) + szerver (3000), **fejlesztői tesztmód bekapcsolva** |
| `npm run build` | Production build (`dist/client` + `dist/server`) |
| `npm run start` | Production szerver – frontend, API és WebSocket **egyetlen porton** |
| `npm run tunnel` | Production szerver + **Cloudflare Quick Tunnel** (ideiglenes publikus URL) |
| `npm run tunnel:named` | Production szerver + **Named Tunnel** (saját domain) |
| `npm test` | Vitest tesztek (egység + Socket.IO integráció) |
| `npm run typecheck` | TypeScript ellenőrzés (szerver + kliens) |
| `npm run content:check` | Kérdésbankok ellenőrzése (séma, darabszám, duplikátumok) |

### Működési módok

1. **LOCAL MODE** – `npm run start`. Internet nem kell; a QR a gép LAN IP-jét mutatja.
2. **QUICK TUNNEL MODE** – `npm run tunnel`. A `cloudflared` ad egy `https://….trycloudflare.com`
   címet, a QR-kód automatikusan erre vált. Fiók nem kell.
3. **NAMED TUNNEL MODE** – `npm run tunnel:named`. Állandó saját (al)domain, `.env`-ben
   `PUBLIC_URL` + `CLOUDFLARE_TUNNEL_TOKEN` (vagy `CLOUDFLARE_TUNNEL_NAME`).

Részletes útmutató: [docs/CLOUDFLARE_TUNNEL.md](docs/CLOUDFLARE_TUNNEL.md).
Konfiguráció: másold a `.env.example`-t `.env` néven (a `.env` nem kerül a repóba).

## Hogyan játsszunk?

1. Valaki (a host) megnyitja a játékot és **Új szoba nyitása**.
2. A többiek beolvassák a QR-kódot (vagy beírják az 5 betűs szobakódot), nevet és avatart választanak.
3. A host kiválasztja a módot (Quick Play / Party Championship), beállítja a fordulókat,
   impostorszámot, tartalmi szintet stb., majd **Játék indítása**.
4. A titkos szerepet mindenki **nyomva tartva** nézi meg a saját telefonján.
5. Forduló végén drámai leleplezés, szavazateredmény, pontok – a végén ranglista és díjak.

A host a lobbyból megnyithatja a **📺 TV kijelzőt** (külön böngészőablak a tévén / projektoron)
és a **✏️ Tartalomszerkesztőt**.

## Fejlesztői tesztmód (több játékos egy gépről)

```bash
npm run dev
# majd: http://localhost:5173/dev
```

A `/dev` oldal egy böngészőben több, egymástól független játékost nyit meg iframe-ekben
(mindegyik saját sessionnel és socket-kapcsolattal), opcionálisan TV kerettel.
A tesztmódot a `DEV_MODE` változó kapcsolja; **productionben alapértelmezetten ki van kapcsolva**,
ilyenkor a `/dev` oldal nem érhető el.

## Tartalom bővítése

A kérdésbankok JSON-fájlok a `content/` mappában (nem a forráskódban):

```
content/spyfall/locations.hu.json    66 helyszín szerepekkel
content/spyfall/questions.hu.json    kérdésötletek
content/fake-artist/words.hu.json    170 rajzolható szó kategóriákban
content/fakin-it/normal.hu.json      60 kérdés
content/fakin-it/spicy.hu.json       80 kérdés (18+)
content/fakin-it/brutal.hu.json      80 kérdés (18+)
content/fakin-it/custom.hu.json      saját csomag
content/drinking/challenges.hu.json  ivós mód kihívásai
content/games.config.json            játékmódok be/ki
```

Szerkeszthetők kézzel vagy a beépített, host-jogosultsággal védett **Tartalomszerkesztőben**
(`/admin`): új helyszín / szó / kérdés, szerkesztés, törlés, ki-/bekapcsolás, új saját csomag,
JSON import/export, játékmódok engedélyezése. Mentéskor a szerver zod sémával validál és atomikusan ír.

Fakin' It kérdés formátuma:

```json
{
  "id": "s-001",
  "type": "HAND_UP",
  "prompt": "Emeld fel a kezed, ha valaha rákerestél az exed új párjára!",
  "impostorPrompt": "Kézfeltartás – téma: exek. Figyeld a többieket, és olvadj be!",
  "category": "exek",
  "difficulty": 1,
  "level": "spicy",
  "enabled": true
}
```

`type`: `HAND_UP` | `POINT` | `NUMBER` | `FACE` | `TEXT` · `level`: `normal` | `spicy` | `brutal`.
`TEXT` típusnál az `impostorPrompt` egy hasonló, de eltérő kérdés.

## Projektstruktúra

```
client/   React + TypeScript + Vite + Tailwind + Motion (játékmódonként: client/src/games/<mód>)
server/   Node.js + Express + Socket.IO (core/ játékmotor, games/<mód>, sockets/, services/)
shared/   közös típusok, Socket.IO eseményszerződés, zod sémák, konstansok
content/  JSON kérdésbankok
tests/    Vitest tesztek
scripts/  tunnel indító, tartalomellenőrző
docs/     útmutatók
```

Új játékmód hozzáadása: lásd [ARCHITECTURE.md – GameModule interfész](ARCHITECTURE.md#31-gamemodule-interfész).

## Biztonság röviden

- A szerver az egyetlen hiteles állapotforrás; a kliens csak szándékot küld.
- Titkos szerep csak az érintett játékosnak megy; a TV és a lobby csak publikus adatot kap.
- Minden Socket.IO esemény zod-dal validált, rate limitelt, jogosultság-ellenőrzött.
- Szobakód és reconnect token `crypto` alapú; a token-összehasonlítás időzítés-biztos.
- Felhasználói szövegek szanitizálva (vezérlő-, zero-width és bidi-karakterek eltávolítva), React escape-el.
- Cloudflare hitelesítő adatok csak `.env`-ben / `~/.cloudflared`-ben – a `.gitignore` kizárja őket.
