import type { ClientGameModule } from '../types';
import { FakinItDisplay } from './FakinItDisplay';
import { FakinItPlayer } from './FakinItPlayer';

export const fakinItClient: ClientGameModule = {
  id: 'fakin-it',
  Player: FakinItPlayer,
  Display: FakinItDisplay,
};
