import clsx from 'clsx';
import { useState } from 'react';
import { AVATARS, type AvatarId, NAME_MAX_LENGTH } from '@shared/constants/index';
import { useT } from '../i18n';
import { type Profile, sessionStore } from '../services/session';
import { unlockAudio } from '../services/sound';

/** Név + avatar választó (a profil megmarad a következő alkalomra). */
export function useProfile() {
  const saved = sessionStore.getProfile();
  const [name, setName] = useState(saved?.name ?? '');
  const [avatar, setAvatar] = useState<AvatarId>(
    saved && AVATARS.includes(saved.avatar) ? saved.avatar : AVATARS[Math.floor(Math.random() * AVATARS.length)]!,
  );
  const profile: Profile = { name: name.trim(), avatar };
  const valid = profile.name.length > 0;
  const persist = () => sessionStore.setProfile(profile);
  return { name, setName, avatar, setAvatar, profile, valid, persist };
}

export function ProfileForm({ state }: { state: ReturnType<typeof useProfile> }) {
  const t = useT();
  return (
    <div className="space-y-4" onPointerDown={unlockAudio}>
      <label className="block">
        <span className="label">{t.home.yourName}</span>
        <input
          value={state.name}
          onChange={(e) => state.setName(e.target.value.slice(0, NAME_MAX_LENGTH))}
          placeholder={t.home.namePlaceholder}
          maxLength={NAME_MAX_LENGTH}
          autoComplete="nickname"
          className="mt-1 w-full rounded-2xl border border-gold-400/25 bg-noir-900/80 px-4 py-3.5 text-lg text-gold-100 placeholder:text-gold-200/25 focus:border-gold-400 focus:outline-none"
        />
      </label>
      <div>
        <span className="label">{t.home.pickAvatar}</span>
        <div className="mt-2 grid grid-cols-8 gap-1.5">
          {AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => state.setAvatar(a)}
              className={clsx(
                'grid aspect-square place-items-center rounded-xl text-2xl transition-all',
                state.avatar === a ? 'scale-110 bg-gold-400/25 ring-2 ring-gold-400' : 'bg-noir-800/60 opacity-70',
              )}
            >
              {a}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
