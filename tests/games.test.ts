import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  FakeArtistPrivate,
  FakeArtistPublic,
  FakinItPrivate,
  FakinItPublic,
  SpyfallPrivate,
  SpyfallPublic,
} from '@shared/types/index';
import { FakeArtistRound } from '../server/src/games/fake-artist/FakeArtistRound';
import { FakinItRound } from '../server/src/games/fakin-it/FakinItRound';
import { SpyfallRound } from '../server/src/games/spyfall/SpyfallRound';
import { makeRoundContext, testSettings } from './helpers';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function spyfall(n = 5, impostors = [1]) {
  const env = makeRoundContext({ playerCount: n, impostorIndexes: impostors });
  const round = new SpyfallRound(env.ctx);
  round.start();
  return { ...env, round };
}

const pub = (r: { getPublicView(): unknown }) => r.getPublicView() as SpyfallPublic;

describe('Spyfall – szerepkiosztás és titkosság', () => {
  it('minden normál játékos ugyanazt a helyszínt kapja, az impostor nem', () => {
    const { round, players } = spyfall(6);
    const views = players.map((p) => round.getPrivateView(p.id) as SpyfallPrivate);
    const crew = views.filter((v) => v.role === 'crew');
    expect(crew).toHaveLength(5);
    expect(new Set(crew.map((v) => v.role === 'crew' && v.locationId)).size).toBe(1);
    expect(views[1]).toEqual({ role: 'impostor', canGuess: true });
  });

  it('a publikus nézet és az impostor nézete nem tartalmazza a helyszínt / szerepeket', () => {
    const { round, players } = spyfall(6);
    const crew = round.getPrivateView(players[0]!.id) as Extract<SpyfallPrivate, { role: 'crew' }>;
    const publicJson = JSON.stringify(pub(round));
    // A helyszín neve a referencialistában szerepel – de azonosító szinten sehol nincs megjelölve.
    expect(publicJson).not.toContain(`"locationId"`);
    expect(publicJson).not.toContain(`"roleName"`);
    if (crew.roleName) expect(publicJson).not.toContain(crew.roleName);
    const impostorJson = JSON.stringify(round.getPrivateView(players[1]!.id));
    expect(impostorJson).not.toContain(crew.locationId);
    expect(impostorJson).not.toContain(crew.locationName);
  });

  it('külön szerepek a helyszínen belül (ha engedélyezve)', () => {
    const { round, players } = spyfall(5);
    const roles = players
      .map((p) => round.getPrivateView(p.id) as SpyfallPrivate)
      .filter((v): v is Extract<SpyfallPrivate, { role: 'crew' }> => v.role === 'crew')
      .map((v) => v.roleName);
    expect(roles.every(Boolean)).toBe(true);
  });
});

describe('Spyfall – játékmenet', () => {
  function toQuestioning(env: ReturnType<typeof spyfall>) {
    for (const p of env.players) env.round.handleAction(p.id, { type: 'ready' });
    expect(env.round.getPhase().phase).toBe('questioning');
  }

  it('reveal → questioning az időkorlát lejártával is', () => {
    const env = spyfall();
    vi.advanceTimersByTime(15_001);
    expect(env.round.getPhase().phase).toBe('questioning');
  });

  it('csak a kérdező kérdezhet, és a válaszadó lesz a következő kérdező', () => {
    const env = spyfall(5);
    toQuestioning(env);
    const asker = pub(env.round).askerId!;
    const other = env.players.find((p) => p.id !== asker)!.id;
    const third = env.players.find((p) => p.id !== asker && p.id !== other)!.id;
    expect(env.round.handleAction(third, { type: 'ask', targetId: other })).toEqual({ ok: false, error: 'NOT_YOUR_TURN' });
    expect(env.round.handleAction(asker, { type: 'ask', targetId: asker })).toEqual({ ok: false, error: 'INVALID_TARGET' });
    expect(env.round.handleAction(asker, { type: 'ask', targetId: other })).toEqual({ ok: true });
    expect(env.round.handleAction(third, { type: 'answered' })).toEqual({ ok: false, error: 'NOT_YOUR_TURN' });
    expect(env.round.handleAction(other, { type: 'answered' })).toEqual({ ok: true });
    expect(pub(env.round)).toMatchObject({ askerId: other, previousAskerId: asker, questionCount: 1 });
    // Vissza-kérdezés tilos
    expect(env.round.handleAction(other, { type: 'ask', targetId: asker })).toEqual({ ok: false, error: 'INVALID_TARGET' });
  });

  it('helyes impostor tipp → impostor nyer (speciális győzelem)', () => {
    const env = spyfall();
    const crew = env.round.getPrivateView('p0') as Extract<SpyfallPrivate, { role: 'crew' }>;
    expect(env.round.handleAction('p0', { type: 'guess', locationId: crew.locationId })).toEqual({ ok: false, error: 'NOT_ALLOWED' });
    expect(env.round.handleAction('p1', { type: 'guess', locationId: crew.locationId })).toEqual({ ok: true });
    expect(env.result.outcome).toMatchObject({ winner: 'impostor', impostorSpecialWin: true });
    expect(env.round.getPhase().phase).toBe('result');
  });

  it('rossz impostor tipp → a csapat nyer', () => {
    const env = spyfall();
    const crew = env.round.getPrivateView('p0') as Extract<SpyfallPrivate, { role: 'crew' }>;
    const wrong = pub(env.round).locations.find((l) => l.id !== crew.locationId)!;
    env.round.handleAction('p1', { type: 'guess', locationId: wrong.id });
    expect(env.result.outcome).toMatchObject({ winner: 'crew', caughtIds: ['p1'] });
  });

  it('szavazáskérés többséggel szavazást indít, az impostor lebuktatása csapatgyőzelem', () => {
    const env = spyfall(5);
    toQuestioning(env);
    env.round.handleAction('p0', { type: 'requestVote' });
    env.round.handleAction('p2', { type: 'requestVote' });
    expect(env.round.getPhase().phase).toBe('questioning');
    env.round.handleAction('p3', { type: 'requestVote' });
    expect(env.round.getPhase().phase).toBe('voting');
    for (const p of ['p0', 'p2', 'p3', 'p4']) env.round.handleAction(p, { type: 'vote', targetId: 'p1' });
    expect(env.result.outcome).toBeNull();
    env.round.handleAction('p1', { type: 'vote', targetId: 'p0' });
    expect(env.result.outcome).toMatchObject({ winner: 'crew', caughtIds: ['p1'] });
  });

  it('ártatlan megvádolása → impostor nyer; titkos szavazás alatt nincs szavazat-tartalom a nézetben', () => {
    const env = spyfall(4);
    toQuestioning(env);
    vi.advanceTimersByTime(env.ctx.settings.games.spyfall.questioningSec * 1000 + 1);
    expect(env.round.getPhase().phase).toBe('voting');
    env.round.handleAction('p0', { type: 'vote', targetId: 'p2' });
    // A nézet csak azt mutatja, KI szavazott – azt nem, hogy kire.
    expect(pub(env.round).voting).toEqual({
      candidates: ['p0', 'p1', 'p2', 'p3'],
      votedPlayerIds: ['p0'],
      eligibleCount: 4,
      isRevote: false,
    });
    expect(env.round.handleAction('p0', { type: 'vote', targetId: 'p3' })).toEqual({ ok: false, error: 'ALREADY_VOTED' });
    env.round.handleAction('p1', { type: 'vote', targetId: 'p2' });
    env.round.handleAction('p3', { type: 'vote', targetId: 'p2' });
    env.round.handleAction('p2', { type: 'vote', targetId: 'p0' });
    expect(env.result.outcome).toMatchObject({ winner: 'impostor', caughtIds: [] });
  });

  it('döntetlen → újraszavazás → ismét döntetlen → impostor nyer', () => {
    const env = spyfall(4);
    toQuestioning(env);
    vi.advanceTimersByTime(env.ctx.settings.games.spyfall.questioningSec * 1000 + 1);
    env.round.handleAction('p0', { type: 'vote', targetId: 'p1' });
    env.round.handleAction('p1', { type: 'vote', targetId: 'p0' });
    env.round.handleAction('p2', { type: 'vote', targetId: 'p0' });
    env.round.handleAction('p3', { type: 'vote', targetId: 'p1' });
    expect(env.round.getPhase().phase).toBe('revote');
    vi.advanceTimersByTime(40_001);
    expect(env.result.outcome).toMatchObject({ winner: 'impostor' });
  });

  it('érvénytelen akciót elutasít', () => {
    const env = spyfall();
    expect(env.round.handleAction('p0', { type: 'hack' })).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
    expect(env.round.handleAction('p0', { type: 'vote', targetId: 'p1' })).toEqual({ ok: false, error: 'WRONG_PHASE' });
    expect(env.round.handleAction('p2', { type: 'hostSkipAsker' })).toEqual({ ok: false, error: 'NOT_HOST' });
  });

  it('az impostor kilépése pontozás nélkül lezárja a fordulót', () => {
    const env = spyfall();
    env.round.onPlayerRemoved('p1');
    expect(env.result.outcome).toMatchObject({ noScore: true });
  });
});

function fakeArtist(n = 4, impostors = [1], settings = testSettings()) {
  const env = makeRoundContext({ playerCount: n, impostorIndexes: impostors, settings });
  const round = new FakeArtistRound(env.ctx);
  round.start();
  for (const p of env.players) round.handleAction(p.id, { type: 'ready' });
  return { ...env, round, pub: () => round.getPublicView() as FakeArtistPublic };
}

describe('Fake Artist', () => {
  it('az impostor csak a kategóriát kapja, a szó nincs a publikus nézetben', () => {
    const env = fakeArtist();
    const crew = env.round.getPrivateView('p0') as Extract<FakeArtistPrivate, { role: 'crew' }>;
    const imp = env.round.getPrivateView('p1') as FakeArtistPrivate;
    expect(imp).toEqual({ role: 'impostor', category: crew.category });
    expect(JSON.stringify(env.pub())).not.toContain(crew.word);
  });

  it('impostor nem kezdhet, mindenki kétszer rajzol', () => {
    const env = fakeArtist(5);
    expect(env.pub().turnOrder[0]).not.toBe('p1');
    expect(env.pub().totalTurns).toBe(10);
  });

  it('csak a soron lévő rajzolhat, egy körben egy vonal', () => {
    const env = fakeArtist();
    const drawer = env.pub().currentDrawerId!;
    const other = env.players.find((p) => p.id !== drawer)!.id;
    expect(env.round.handleAction(other, { type: 'stroke', strokeId: 'abcd1', points: [[0.1, 0.1]], done: false })).toEqual({
      ok: false,
      error: 'NOT_YOUR_TURN',
    });
    expect(env.round.handleAction(drawer, { type: 'stroke', strokeId: 'abcd1', points: [[0.1, 0.1], [0.2, 0.2]], done: false })).toEqual({ ok: true });
    // Másik vonal ugyanabban a körben tilos
    expect(env.round.handleAction(drawer, { type: 'stroke', strokeId: 'zzzz9', points: [[0.5, 0.5]], done: false })).toEqual({
      ok: false,
      error: 'NOT_ALLOWED',
    });
    env.round.handleAction(drawer, { type: 'stroke', strokeId: 'abcd1', points: [[0.3, 0.3]], done: true });
    expect(env.pub().turnIndex).toBe(1);
    expect(env.pub().currentDrawerId).not.toBe(drawer);
    expect(env.pub().strokes[0]?.points).toHaveLength(3);
    // A rajz többi játékosnak élőben megy, a rajzolót kihagyva
    expect(env.result.events.every((e) => e.except === drawer)).toBe(true);
  });

  it('koordinátákat 0..1 közé szorítja, hibás formátumot elutasít', () => {
    const env = fakeArtist();
    const drawer = env.pub().currentDrawerId!;
    env.round.handleAction(drawer, { type: 'stroke', strokeId: 'abcd1', points: [[5, -3]], done: false });
    expect(env.pub().strokes[0]?.points[0]).toEqual([1, 0]);
    expect(env.round.handleAction(drawer, { type: 'stroke', strokeId: 'abcd1', points: [['x', 1]], done: false })).toMatchObject({ ok: false });
  });

  it('időkorlát után a következő rajzoló jön', () => {
    const env = fakeArtist();
    const first = env.pub().currentDrawerId;
    vi.advanceTimersByTime(env.ctx.settings.games['fake-artist'].turnTimeSec * 1000 + 1);
    expect(env.pub().currentDrawerId).not.toBe(first);
  });

  it('lebukott impostor helyes tippel mégis nyer', () => {
    const env = fakeArtist(4, [1]);
    const crew = env.round.getPrivateView('p0') as Extract<FakeArtistPrivate, { role: 'crew' }>;
    for (let i = 0; i < env.pub().totalTurns; i++) vi.advanceTimersByTime(env.ctx.settings.games['fake-artist'].turnTimeSec * 1000 + 1);
    expect(env.round.getPhase().phase).toBe('discussion');
    for (const p of env.players) env.round.handleAction(p.id, { type: 'ready' });
    expect(env.round.getPhase().phase).toBe('voting');
    for (const p of ['p0', 'p2', 'p3']) env.round.handleAction(p, { type: 'vote', targetId: 'p1' });
    env.round.handleAction('p1', { type: 'vote', targetId: 'p0' });
    expect(env.round.getPhase().phase).toBe('impostorGuess');
    expect(env.round.handleAction('p0', { type: 'guessWord', word: crew.word })).toEqual({ ok: false, error: 'NOT_ALLOWED' });
    env.round.handleAction('p1', { type: 'guessWord', word: crew.word.toLowerCase() });
    expect(env.result.outcome).toMatchObject({ winner: 'impostor', impostorSpecialWin: true, caughtIds: ['p1'] });
  });

  it('lebukott impostor rossz tippel veszít', () => {
    const env = fakeArtist(4, [1]);
    for (let i = 0; i < env.pub().totalTurns; i++) vi.advanceTimersByTime(env.ctx.settings.games['fake-artist'].turnTimeSec * 1000 + 1);
    vi.advanceTimersByTime(env.ctx.settings.games['fake-artist'].discussionSec * 1000 + 1);
    for (const p of ['p0', 'p2', 'p3']) env.round.handleAction(p, { type: 'vote', targetId: 'p1' });
    env.round.handleAction('p1', { type: 'vote', targetId: 'p0' });
    env.round.handleAction('p1', { type: 'guessWord', word: 'qwertzuiop' });
    expect(env.result.outcome).toMatchObject({ winner: 'crew' });
  });
});

function fakinIt(n = 4, impostors = [1], patch = {}) {
  const base = testSettings();
  const settings = { ...base, games: { ...base.games, 'fakin-it': { ...base.games['fakin-it'], ...patch } } };
  const env = makeRoundContext({ playerCount: n, impostorIndexes: impostors, settings });
  const round = new FakinItRound(env.ctx);
  round.start();
  return { ...env, round, pub: () => round.getPublicView() as FakinItPublic };
}

describe("Fakin' It", () => {
  it('impostor és normál játékos azonos szerkezetű kártyát kap; a valódi utasítás nem szivárog', () => {
    const env = fakinIt();
    const crew = env.round.getPrivateView('p0') as FakinItPrivate;
    const imp = env.round.getPrivateView('p1') as FakinItPrivate;
    expect(Object.keys(crew).sort()).toEqual(Object.keys(imp).sort());
    expect(imp.isImpostor).toBe(true);
    expect(imp.cardText).not.toBe(crew.cardText);
    expect(JSON.stringify(env.pub())).not.toContain(crew.cardText);
  });

  it('TEXT: a válaszok csak a magyarázkodási fázisban válnak láthatóvá, egyszerre', () => {
    const env = fakinIt(4, [1], { taskTypes: ['TEXT'] });
    for (const p of env.players) env.round.handleAction(p.id, { type: 'ready' });
    expect(env.round.getPhase().phase).toBe('countdown');
    vi.advanceTimersByTime(3_501);
    expect(env.round.getPhase().phase).toBe('action');
    env.round.handleAction('p0', { type: 'answer', text: 'Titkos válasz' });
    expect(JSON.stringify(env.pub())).not.toContain('Titkos válasz');
    expect(env.pub().submittedIds).toEqual(['p0']);
    expect(env.round.handleAction('p0', { type: 'answer', text: 'Másik' })).toEqual({ ok: false, error: 'ALREADY_USED' });
    for (const p of ['p1', 'p2', 'p3']) env.round.handleAction(p, { type: 'answer', text: `v-${p}` });
    expect(env.round.getPhase().phase).toBe('explain');
    expect(env.pub().answers).toHaveLength(4);
    expect(env.pub().revealedPrompt).toBeTruthy();
  });

  it('kellemetlen kérdés átugrása korlátozott számban', () => {
    const env = fakinIt();
    const before = (env.round.getPrivateView('p0') as FakinItPrivate).cardText;
    expect(env.round.handleAction('p2', { type: 'skip' })).toEqual({ ok: true });
    expect((env.round.getPrivateView('p0') as FakinItPrivate).cardText).not.toBe(before);
    env.round.handleAction('p2', { type: 'skip' });
    env.round.handleAction('p2', { type: 'skip' });
    expect(env.round.handleAction('p2', { type: 'skip' })).toEqual({ ok: false, error: 'ALREADY_USED' });
  });

  it('több feladat után szavazás; impostor lebuktatása csapatgyőzelem', () => {
    const env = fakinIt(4, [1], { tasksPerRound: 2, taskTypes: ['HAND_UP', 'POINT'] });
    for (let task = 0; task < 2; task++) {
      expect(env.round.getPhase().phase).toBe('prompt');
      vi.advanceTimersByTime(12_001); // prompt
      vi.advanceTimersByTime(3_501); // countdown
      vi.advanceTimersByTime(6_001); // action
      expect(env.round.getPhase().phase).toBe('explain');
      for (const p of env.players) env.round.handleAction(p.id, { type: 'ready' });
    }
    expect(env.round.getPhase().phase).toBe('voting');
    for (const p of ['p0', 'p2', 'p3']) env.round.handleAction(p, { type: 'vote', targetId: 'p1' });
    env.round.handleAction('p1', { type: 'vote', targetId: 'p2' });
    expect(env.result.outcome).toMatchObject({ winner: 'crew', caughtIds: ['p1'] });
  });

  it('felnőtt tartalom kikapcsolva → csak NORMAL kérdések', () => {
    const env = fakinIt(4, [1], { tasksPerRound: 8 });
    const all = env.ctx.content.fakinItQuestions({ packIds: ['normal', 'spicy', 'brutal'], adultContent: false, maxLevel: 'brutal', types: ['HAND_UP', 'POINT', 'NUMBER', 'FACE', 'TEXT'] });
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((q) => q.level === 'normal')).toBe(true);
  });
});
