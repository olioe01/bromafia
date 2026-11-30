import type { GameModule } from '../../core/GameModule';
import { FakinItRound } from './FakinItRound';

export const fakinItModule: GameModule = {
  id: 'fakin-it',
  minPlayers: 3,
  maxPlayers: 12,
  maxImpostors: (n) => (n >= 7 ? 2 : 1),
  createRound: (ctx) => new FakinItRound(ctx),
};
