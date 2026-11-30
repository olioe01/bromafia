import type { GameModule } from '../../core/GameModule';
import { FakinItRound } from './FakinItRound';

export const fakinItModule: GameModule = {
  id: 'fakin-it',
  minPlayers: 3,
  maxPlayers: 12,
  maxImpostors: (n) => (n >= 7 ? 2 : 1),
  validate: (s, content) => {
    const o = s.games['fakin-it'];
    const pool = content.fakinItQuestions({
      packIds: o.packs,
      adultContent: s.adultContent,
      maxLevel: s.maxContentLevel,
      types: o.taskTypes,
    });
    return pool.length > 0 ? null : 'CONTENT_INVALID';
  },
  createRound: (ctx) => new FakinItRound(ctx),
};
