'use client';

import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowLeft, ArrowRight, CircleNotch, EnvelopeSimple, ShieldCheck, WarningCircle } from '@phosphor-icons/react';

type Step = 'email' | 'code';

async function post(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, error: (data.error as string | undefined) ?? 'Something went wrong.' };
}

export default function LoginForm() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (step === 'code') boxes.current[0]?.focus();
  }, [step]);

  async function sendCode(e?: FormEvent) {
    e?.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const r = await post('/api/auth/otp', { email });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setDigits(Array(6).fill(''));
    setStep('code');
    setCooldown(30);
  }

  async function verify(code: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    const r = await post('/api/auth/verify', { email, code });
    if (r.ok) {
      window.location.replace('/');
      return;
    }
    setBusy(false);
    setError(r.error);
    setDigits(Array(6).fill(''));
    boxes.current[0]?.focus();
  }

  function setAt(i: number, v: string) {
    const next = [...digits];
    next[i] = v;
    setDigits(next);
    if (next.every(Boolean)) verify(next.join(''));
  }

  function onInput(i: number, raw: string) {
    const d = raw.replace(/\D/g, '');
    if (!d) return setAt(i, '');
    if (d.length > 1) return fill(d, i);
    setAt(i, d);
    boxes.current[i + 1]?.focus();
  }

  function fill(d: string, from = 0) {
    const next = [...digits];
    for (let k = 0; k < d.length && from + k < 6; k++) next[from + k] = d[k];
    setDigits(next);
    boxes.current[Math.min(from + d.length, 5)]?.focus();
    if (next.every(Boolean)) verify(next.join(''));
  }

  function onKey(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      e.preventDefault();
      const next = [...digits];
      next[i - 1] = '';
      setDigits(next);
      boxes.current[i - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && i > 0) boxes.current[i - 1]?.focus();
    else if (e.key === 'ArrowRight' && i < 5) boxes.current[i + 1]?.focus();
  }

  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const d = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!d) return;
    e.preventDefault();
    fill(d);
  }

  return (
    <div className="rounded-[26px] bg-card p-7 shadow-[0_1px_0_rgba(0,0,0,0.04),0_24px_60px_-28px_rgba(17,17,16,0.25)] ring-1 ring-black/[0.04] sm:p-8">
      {step === 'email' ? (
        <form onSubmit={sendCode} noValidate>
          <div className="mb-5 grid size-11 place-items-center rounded-2xl bg-[#EEF5FD] text-blue">
            <EnvelopeSimple size={22} weight="fill" />
          </div>
          <h1 className="text-[25px] font-extrabold tracking-[-0.02em]">Sign in</h1>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-2">
            Enter your work email. We&apos;ll send a one-time code. No passwords.
          </p>
          <label htmlFor="email" className="mt-6 block text-[12.5px] font-bold text-ink-2">
            Work email
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@glifz.com"
            className="mt-2 h-12 w-full rounded-xl border border-line bg-[#FAFAF8] px-4 text-[15px] outline-none transition placeholder:text-ink-3 focus:border-blue focus:bg-white focus:ring-4 focus:ring-blue/10"
          />
          {error && <ErrorLine text={error} />}
          <button
            type="submit"
            disabled={busy || !email}
            className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[15px] font-bold text-white transition hover:bg-black disabled:opacity-40"
          >
            {busy ? <CircleNotch size={18} className="animate-spin" /> : <>Email me a code <ArrowRight size={16} weight="bold" /></>}
          </button>
        </form>
      ) : (
        <div>
          <div className="mb-5 grid size-11 place-items-center rounded-2xl bg-[#EAF8EC] text-good">
            <ShieldCheck size={22} weight="fill" />
          </div>
          <h1 className="text-[25px] font-extrabold tracking-[-0.02em]">Check your inbox</h1>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-2">
            If <span className="font-bold text-ink">{email}</span> has access, a 6-digit code is on its way. It expires in
            10 minutes.
          </p>
          <div className="mt-6 flex justify-between gap-2" role="group" aria-label="Sign-in code">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => {
                  boxes.current[i] = el;
                }}
                value={d}
                onChange={(e) => onInput(i, e.target.value)}
                onKeyDown={(e) => onKey(i, e)}
                onPaste={onPaste}
                inputMode="numeric"
                autoComplete={i === 0 ? 'one-time-code' : 'off'}
                maxLength={6}
                aria-label={`Digit ${i + 1}`}
                disabled={busy}
                className={`tnum h-14 w-full min-w-0 rounded-xl border bg-[#FAFAF8] text-center text-[24px] font-extrabold outline-none transition focus:border-blue focus:bg-white focus:ring-4 focus:ring-blue/10 disabled:opacity-60 ${
                  d ? 'border-ink/25 bg-white' : 'border-line'
                }`}
              />
            ))}
          </div>
          {error && <ErrorLine text={error} />}
          <div className="mt-5 flex h-5 items-center justify-center text-[13px] text-ink-3">
            {busy ? (
              <span className="flex items-center gap-2 font-semibold text-ink-2">
                <CircleNotch size={15} className="animate-spin" /> Verifying
              </span>
            ) : cooldown > 0 ? (
              <span className="tnum">Resend code in {cooldown}s</span>
            ) : (
              <button type="button" onClick={() => sendCode()} className="font-bold text-blue hover:underline">
                Resend code
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setStep('email');
              setError(null);
            }}
            className="mx-auto mt-4 flex items-center gap-1.5 text-[13px] font-semibold text-ink-2 hover:text-ink"
          >
            <ArrowLeft size={14} weight="bold" /> Use a different email
          </button>
        </div>
      )}
    </div>
  );
}

function ErrorLine({ text }: { text: string }) {
  return (
    <p role="alert" className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-bad">
      <WarningCircle size={16} weight="fill" /> {text}
    </p>
  );
}
