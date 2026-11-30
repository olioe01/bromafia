import { useEffect, useRef } from 'react';
import { haptic } from '../services/haptics';
import { sfx } from '../services/sound';

/** Fázisváltáskor hang + rezgés (pl. szerepfelfedés, szavazás). */
export function usePhaseEffects(phase: string | undefined, map: Record<string, () => void>): void {
  const prev = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (phase && phase !== prev.current) {
      map[phase]?.();
      prev.current = phase;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
}

/** Ha én következem (kérdező / rajzoló), jelezzük. */
export function useMyTurnAlert(isMyTurn: boolean): void {
  const was = useRef(false);
  useEffect(() => {
    if (isMyTurn && !was.current) {
      sfx.yourTurn();
      haptic.turn();
    }
    was.current = isMyTurn;
  }, [isMyTurn]);
}
