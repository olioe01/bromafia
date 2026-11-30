import type { GameId } from '@shared/constants/index';
import type { GameModule } from './GameModule';

/** Játékmódok nyilvántartása – új játékmód = egy `register()` hívás. */
export class GameRegistry {
  private readonly modules = new Map<GameId, GameModule>();

  register(module: GameModule): this {
    if (this.modules.has(module.id)) throw new Error(`Már regisztrált játékmód: ${module.id}`);
    this.modules.set(module.id, module);
    return this;
  }

  get(id: GameId): GameModule {
    const mod = this.modules.get(id);
    if (!mod) throw new Error(`Ismeretlen játékmód: ${id}`);
    return mod;
  }

  has(id: GameId): boolean {
    return this.modules.has(id);
  }

  list(): GameModule[] {
    return [...this.modules.values()];
  }
}
