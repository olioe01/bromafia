import type { ClientGameModule } from '../types';
import { SpyfallDisplay } from './SpyfallDisplay';
import { SpyfallPlayer } from './SpyfallPlayer';

export const spyfallClient: ClientGameModule = {
  id: 'spyfall',
  Player: SpyfallPlayer,
  Display: SpyfallDisplay,
};
