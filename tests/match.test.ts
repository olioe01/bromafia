import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpyfallPrivate } from '@shared/types/index';
import { flush, roomWithPlayers, testSettings } from './helpers';

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] }));
afterEach(() => vi.useRealTimers());

/** Egy Spyfall forduló gyors lezárása: az impostor jól tippel. */
function finishSpyfallRound(room: ReturnType<typeof roomWithPlayers>['room']) {
  const match = room.currentMatch!;
  const ids = room.players.ids();
  const views = ids.map((id) => match.gameMessage(id)!.private as SpyfallPrivate);
  const impostor = ids[views.findIndex((v) => v.role === 'impostor')]!;
  const crew = views.find((v) => v.role === 'crew') as Extract<SpyfallPrivate, { role: 'crew' }>;
  expect(room.gameAction(impostor, { type: 'guess', locationId: crew.locationId })).toEqual({ ok: true });
  return impostor;
}

describe('Meccs és bajnokság', () => {
  it('Quick Play: több forduló, új impostor fordulónként, végén díjak', async () => {
    const { room, host } = roomWithPlayers(4);
    room.updateSettings(host.id, testSettings({ rounds: 4, quickGame: 'spyfall' }));
    room.startMatch(host.id);
    const impostors: string[] = [];
    for (let i = 0; i < 4; i++) {
      impostors.push(finishSpyfallRound(room));
      expect(room.currentMatch!.matchStatus).toBe('roundResult');
      room.nextRound(host.id);
    }
    // 4 forduló, 4 játékos → mindenki pontosan egyszer impostor
    expect(new Set(impostors).size).toBe(4);
    const view = room.currentMatch!.matchView();
    expect(view.status).toBe('finished');
    expect(view.awards.find((a) => a.id === 'champion')).toBeTruthy();
    room.endMatch(host.id);
    await flush();
    expect(room.status).toBe('lobby');
  });

  it('Party Championship: a kiválasztott módok váltakoznak, egymás után nem ismétlődnek', () => {
    const { room, host } = roomWithPlayers(5);
    room.updateSettings(host.id, testSettings({ mode: 'championship', rounds: 6 }));
    room.startMatch(host.id);
    const games: string[] = [];
    for (let i = 0; i < 6; i++) {
      const m = room.currentMatch!;
      games.push(m.currentGameId);
      // A fordulót pontozás nélkül lezárjuk: az impostor kilép a játékból → nem, inkább a host továbbléptet
      (m as unknown as { finishRound(o: unknown): void }).finishRound({
        winner: 'crew', impostorIds: [], caughtIds: [], votes: {}, impostorSpecialWin: false, headline: '', details: [], noScore: true,
      });
      room.nextRound(host.id);
    }
    expect(new Set(games)).toEqual(new Set(['spyfall', 'fake-artist', 'fakin-it']));
    for (let i = 1; i < games.length; i++) expect(games[i]).not.toBe(games[i - 1]);
  });

  it('csak a host léptet tovább', () => {
    const { room, host, players } = roomWithPlayers(4);
    room.startMatch(host.id);
    finishSpyfallRound(room);
    expect(() => room.nextRound(players[1]!.id)).toThrow('NOT_HOST');
  });

  it('ivós mód: a vesztesek választhatnak; pontlevonás működik; nem választhat kétszer', () => {
    const { room, host } = roomWithPlayers(4);
    room.updateSettings(host.id, testSettings({ drinkingMode: true }));
    room.startMatch(host.id);
    finishSpyfallRound(room); // impostor nyer → a csapat a vesztes
    const view = room.currentMatch!.matchView();
    const loser = view.lastResult!.penaltyPlayerIds[0]!;
    expect(view.lastResult!.penaltyPlayerIds).toHaveLength(3);
    const before = view.scores[loser] ?? 0;
    room.choosePenalty(loser, 'points');
    expect(room.currentMatch!.matchView().scores[loser]).toBe(before - 1);
    expect(() => room.choosePenalty(loser, 'sip')).toThrow('ALREADY_USED');
    const winner = room.players.ids().find((id) => !view.lastResult!.penaltyPlayerIds.includes(id))!;
    expect(() => room.choosePenalty(winner, 'sip')).toThrow('NOT_ALLOWED');
  });

  it('kikapcsolt játékmód nem indítható', () => {
    const { room, host } = roomWithPlayers(4);
    room.updateSettings(host.id, testSettings({ quickGame: 'fake-artist' }));
    const content = (room as unknown as { deps: { content: { enabledGames(): string[] } } }).deps.content;
    const spy = vi.spyOn(content, 'enabledGames').mockReturnValue(['spyfall']);
    expect(() => room.startMatch(host.id)).toThrow('GAME_DISABLED');
    spy.mockRestore();
  });
});

describe('Indítás előtti tartalom-ellenőrzés', () => {
  it('ha nincs használható kérdés, a meccs nem indul el és a szoba a lobbyban marad', () => {
    const { room, host } = roomWithPlayers(4);
    const base = testSettings();
    room.updateSettings(
      host.id,
      // Csak 18+ csomag, de a 18+ tartalom ki van kapcsolva → üres kérdéskészlet.
      { ...base, quickGame: 'fakin-it', adultContent: false, games: { ...base.games, 'fakin-it': { ...base.games['fakin-it'], packs: ['brutal'] } } },
    );
    expect(() => room.startMatch(host.id)).toThrow('CONTENT_INVALID');
    expect(room.status).toBe('lobby');
    expect(room.currentMatch).toBeNull();
  });
});
