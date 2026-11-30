import type { GameModule } from '../../core/GameModule';
import { SpyfallRound } from './SpyfallRound';

export const spyfallModule: GameModule = {
  id: 'spyfall',
  minPlayers: 3,
  maxPlayers: 12,
  maxImpostors: (n) => (n >= 8 ? 2 : 1),
  createRound: (ctx) => new SpyfallRound(ctx),
};
