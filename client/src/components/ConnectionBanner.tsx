import { AnimatePresence, motion } from 'motion/react';
import { useT } from '../i18n';
import { useGameStore } from '../stores/gameStore';

export function ConnectionBanner() {
  const t = useT();
  const status = useGameStore((s) => s.status);
  const show = status === 'disconnected' || status === 'connecting';
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: -40 }}
          animate={{ y: 0 }}
          exit={{ y: -40 }}
          className="fixed inset-x-0 top-0 z-[70] bg-blood-700/95 py-1.5 text-center text-sm text-white"
        >
          <span className="mr-2 inline-block h-2 w-2 animate-ping rounded-full bg-white" />
          {status === 'connecting' ? t.common.reconnecting : t.errors.disconnected}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
