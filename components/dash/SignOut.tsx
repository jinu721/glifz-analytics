'use client';

import { useState } from 'react';
import { SignOut as SignOutIcon } from '@phosphor-icons/react';

export default function SignOut() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
        window.location.replace('/login');
      }}
      className="grid size-9 place-items-center rounded-full text-ink-2 ring-1 ring-line transition hover:bg-white hover:text-ink disabled:opacity-50"
      aria-label="Sign out"
      title="Sign out"
    >
      <SignOutIcon size={17} weight="bold" />
    </button>
  );
}
