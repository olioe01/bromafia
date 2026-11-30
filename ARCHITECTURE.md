# BRO MAFIA – Architektúra

Ez a dokumentum a fontos tervezési döntéseket rögzíti. A játékszabályok a
[GAME_RULES.md](GAME_RULES.md)-ben, a további tervek a [ROADMAP.md](ROADMAP.md)-ben vannak.

## 1. Áttekintés

```
 Telefonok (React SPA)  ─┐
 TV / monitor (/tv/KÓD) ─┼── Socket.IO (WebSocket) ──┐
 Host böngészője        ─┘                           │
                                          ┌──────────▼──────────┐
 Cloudflare Tunnel (opcionális) ────────► │ Node.js + Express   │ ← egyetlen port (alap: 3000)
                                          │  ├ statikus kliens   │
                                          │  ├ /api/info         │
                                          │  └ Socket.IO szerver │
                                          └──────────┬──────────┘
                                                     │
                                          content/*.json (kérdésbankok, konfiguráció)
```

* **Egyetlen folyamat, egyetlen port.** Productionben az Express szolgálja ki a
  lefordított klienst (`dist/client`) és a Socket.IO-t is → a Cloudflare Tunnelnek
  csak egy `http://localhost:3000` szolgáltatást kell továbbítania.
* **A szerver az egyetlen hiteles állapotforrás.** A kliens csak *nézeteket* kap,
  és csak *szándékokat* (actionöket) küld; minden szabályt a szerver ellenőriz.
* **Adattárolás:** a játékállapot memóriában él (egy partihoz bőven elég, és
  újraindításkor a szobák úgyis elévülnek). A tartalom JSON-fájlokban van
  (`content/`), amit a tartalomszerkesztő atomikus írással (tmp + rename) módosít.
  SQLite-ra jelenleg nincs szükség – lásd ROADMAP.

## 2. Monorepo felépítés

Egyetlen `package.json` (egy `node_modules`), három forrásmappa, `@shared/*` aliassal:

| Mappa     | Tartalom |
|-----------|----------|
| `shared/` | Közös típusok (`types/`), Socket.IO esemény-szerződés (`events/`), zod sémák (`schemas/`), konstansok (`constants/`). Futásidejű kódként csak sémák és konstansok. |
| `server/` | `core/` – játékmotor (játékmód-független); `games/` – játékmódok; `sockets/` – Socket.IO adapter; `services/` – tartalom, tunnel, hálózat; `config/` – env konfiguráció. |
| `client/` | React + Vite + Tailwind. `games/<mód>/` – játékmódonkénti képernyők, `components/` – közös UI, `stores/` – zustand store, `services/` – socket, hang, rezgés, session. |
| `content/`| JSON kérdésbankok és játékmód-konfiguráció. |
| `tests/`  | Vitest tesztek (unit + Socket.IO integráció). |
| `scripts/`| Tunnel indító, tartalomellenőrző. |

Build: a kliens `vite build`, a szerver `esbuild` bundle (a `@shared` kód beépül, az npm
csomagok külsők maradnak).

## 3. A játékmotor rétegei

```
sockets/  (transport: validáció, rate limit, ack-ek, csatornák)
   │  hívja
   ▼
RoomManager ──► Room ──► PlayerManager   (játékosok, tokenek, host, színek)
                  │
                  └────► GameManager      (meccs: quick play / bajnokság, fordulók)
                           ├─ GameRegistry   (GameModule-ok)
                           ├─ ScoreManager   (pontok, statisztika, díjak)
                           └─ GameRound      (a játékmód aktuális fordulója)
                                 ├─ PhaseManager  (explicit állapotgép + időzítő)
                                 ├─ SuspectVote   (VotingManager + döntetlen/újraszavazás)
                                 └─ TimerManager
```

* A `core/` semmit nem tud a Socket.IO-ról: a kimenet egy `RoomBroadcaster` interfészen
  megy ki (sockets réteg implementálja, a tesztek egy memóriás változatot használnak).
* A `core/` semmit nem tud a konkrét játékmódokról: csak a `GameModule` interfészt ismeri.

### 3.1 GameModule interfész

```ts
interface GameModule {
  id: GameId;
  minPlayers: number; maxPlayers: number;
  maxImpostors(playerCount: number): number;
  createRound(ctx: RoundContext): GameRound;
}

interface GameRound {
  start(): void;
  handleAction(playerId: string, action: unknown): ActionResult; // zod-dal validál
  getPhase(): { phase: string; endsAt: number | null };
  getPublicView(): unknown;                 // mindenki + TV látja
  getPrivateView(playerId: string): unknown; // csak az adott játékos
  onPlayerRemoved?(playerId: string): void;
  dispose(): void;
}
```

A `RoundContext` adja a játékosokat, a **GameManager által kisorsolt impostorokat**
(így a rotáció – "ne mindig ugyanaz legyen az áruló" – központi és egységes), a
beállításokat, a tartalomszolgáltatást, időzítőket, véletlengenerátort, valamint
`update()` / `broadcast()` / `finish(outcome)` visszahívásokat.

A forduló végén a modul egy **`RoundOutcome`**-ot ad vissza (ki nyert, kik az
impostorok, ki lett lebuktatva, ki kire szavazott, volt-e speciális impostorgyőzelem).
A pontozást **nem a modul** végzi, hanem a `ScoreManager` a konfigurálható
pontozási szabályok szerint → minden játékmód egységesen pontoz.

**Új játékmód hozzáadása:** `server/src/games/<id>/` (modul + állapot),
`shared/types/games/<id>.ts` (nézettípusok), `client/src/games/<id>/` (képernyők),
majd egy-egy sor a `server/src/games/index.ts` és `client/src/games/registry.ts`
regiszterben, és az `id` felvétele a `GAME_IDS` konstansba. A core-hoz nem kell nyúlni.

### 3.2 Explicit állapotgép

Minden játékmód a saját fázisait és **engedélyezett átmeneteit** egy táblában deklarálja:

```ts
const TRANSITIONS = {
  reveal: ['questioning'],
  questioning: ['voting', 'result'],
  voting: ['revote', 'result'],
  revote: ['result'],
  result: [],
};
```

A `PhaseManager` minden váltásnál ellenőrzi az átmenetet (érvénytelen → kivétel),
beállítja az opcionális fázis-időzítőt (`endsAt` időbélyeg megy a kliensnek), és
értesíti a szobát. A kliens a szerver órájához szinkronizált visszaszámlálást mutat
(`time:sync` RTT-alapú óraeltolás-becslés), így minden telefon egyszerre számol.

### 3.3 Titkos információk kezelése

* A szerver **játékosonként külön** `game:state` üzenetet küld: `{ public, private }`.
  A `private` rész csak a saját szerepet tartalmazza (pl. helyszín + szerep, vagy
  „Te vagy az impostor”).
* A TV / központi kijelző és a host **csak a `public` részt** kapja; a lobbyban és a
  host-felületen sincs szerepinformáció.
* Titkos szó / helyszín / valódi kérdés csak a forduló végén (a `result` fázis publikus
  nézetében) kerül ki mindenkinek.
* Fakin' It: az impostor és a normál játékos **azonos szerkezetű** kártyát kap,
  ugyanabban az üzenetben, ugyanakkor → sem a layout, sem az időzítés nem árulkodik.
* Szerepfelfedés „nyomva tartással” történik, hogy a mellette ülők ne lássák.

### 3.4 Szavazás

`VotingManager`: egy szavazó egy szavazat/fázis, csak jogosult szavazó, csak érvényes
jelölt, önmagára nem szavazhat; a szavazó személye a szerveren a socket-sessionből jön
(nem a payloadból) → más nevében nem lehet szavazni. `SuspectVote` erre építve kezeli a
döntetlent: egyszeri újraszavazás a holtversenyben lévők között; ha újra döntetlen,
nincs vádlott (ez az impostornak kedvez).

## 4. Socket.IO szerződés

A teljes, típusos szerződés: `shared/events/index.ts`. Minden kliens → szerver esemény:

1. **rate limit** (token bucket socketenként; a rajzolás külön, nagyobb kerettel),
2. **zod séma-validáció** (`shared/schemas/events.ts`),
3. **jogosultság-ellenőrzés** (van-e session, host-e, a soron lévő játékos-e),
4. válasz `ack({ ok, error? })` formában.

Szerver → kliens: `room:state`, `match:state`, `game:state` (játékosonként),
`game:event` (rajz-stream deltái), `room:kicked`, `toast`.

## 5. Szobák, csatlakozás, újracsatlakozás

* Szobakód: 5 karakter, félreérthetetlen ábécé (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`),
  `crypto.randomInt` – kb. 33 millió kombináció.
* Csatlakozáskor a játékos kap egy `playerId`-t és egy 32 bájtos véletlen
  **reconnect tokent** (localStorage). Újracsatlakozás: `room:resume {code, playerId, token}`,
  időzített-állandó összehasonlítással. A régi socket ilyenkor lecsatlakozik.
* Futó meccs közben új játékos nem léphet be (csak újracsatlakozás); a host le is
  zárhatja a szobát. Max. 12 játékos.
* Host kiesése: 10 mp türelmi idő után a host automatikusan a következő aktív
  játékosra száll. A lobbyban 3 percig lecsatlakozott játékos kikerül.

## 6. Hálózat / Cloudflare Tunnel

`TUNNEL_MODE=off|quick|named`. Quick módban a szerver maga indítja a `cloudflared`
folyamatot, kiolvassa a `*.trycloudflare.com` URL-t, és ettől kezdve azt adja a
QR-kódhoz (`/api/info`). Named módban a `PUBLIC_URL` a saját domain. Részletek:
[docs/CLOUDFLARE_TUNNEL.md](docs/CLOUDFLARE_TUNNEL.md).

## 7. Kliens

* `stores/gameStore.ts` (zustand) – a szerverről jövő `room/match/game` állapot.
* `games/registry.ts` – játékmód-id → képernyő komponensek (játékos és TV nézet).
* `i18n/` – `t('kulcs')`; a magyar szótár `hu.ts`, új nyelv = új szótár fájl.
* Hang: WebAudio-val szintetizált effektek (nincs hangfájl, offline is megy),
  rezgés: `navigator.vibrate` ahol támogatott (iOS Safari nem támogatja → csendben kimarad).

## 8. Fejlesztői tesztmód

`DEV_MODE=true` (a `npm run dev` bekapcsolja, productionben alapból ki): `/dev` oldal,
ahol egy böngészőben több, egymástól független játékos (külön `slot` → külön session)
fut iframe-ekben. Productionben az oldal és a `dev` API nem érhető el.

## 9. Döntések és alternatívák

| Követelmény | Döntés |
|---|---|
| SQLite | Nem kellett: memória + JSON. A `ContentService` interfész mögött cserélhető. |
| Kamerás felismerés | Szándékosan nincs (spec szerint). A fizikai feladatokat élőben, egyszerre hajtják végre. |
| Rajz felbontásfüggetlenség | Normalizált (0..1) koordináták, rögzített 4:3 képarány. |
| Rezgés iOS-en | A Vibration API iOS-en nem elérhető → hang + vizuális visszajelzés. |
| Hangfájlok | WebAudio szintézis, nincs letöltendő asset. |
| Betűtípusok | `@fontsource` csomagokból bundlézva → internet nélkül is működik. |
