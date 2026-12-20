import type { Metadata } from 'next';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { currentAdmin } from '@/lib/admin/auth';
import LoginForm from '@/components/LoginForm';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage() {
  if (await currentAdmin().catch(() => null)) redirect('/');
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-5 py-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.55]"
        style={{
          backgroundImage: 'radial-gradient(#d9d9d2 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          maskImage: 'radial-gradient(ellipse 60% 55% at 50% 45%, #000 30%, transparent 75%)',
        }}
      />
      <svg
        aria-hidden
        viewBox="0 0 1200 300"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[38vh] w-full"
      >
        <defs>
          <linearGradient id="lg-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#257de0" stopOpacity="0.14" />
            <stop offset="1" stopColor="#257de0" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 230 C120 210 180 240 280 200 S460 150 560 170 S760 90 860 120 S1060 60 1200 40 L1200 300 L0 300 Z"
          fill="url(#lg-fill)"
        />
        <path
          d="M0 230 C120 210 180 240 280 200 S460 150 560 170 S760 90 860 120 S1060 60 1200 40"
          fill="none"
          stroke="#257de0"
          strokeOpacity="0.35"
          strokeWidth="2"
        />
      </svg>
      <div className="relative w-full max-w-[420px]" style={{ animation: 'rise .5s cubic-bezier(.2,.7,.2,1) both' }}>
        <div className="mb-7 flex items-center justify-center gap-2.5">
          <Image src="/glifz-mark-dark.png" alt="Glifz" width={512} height={263} className="h-7 w-auto" priority />
          <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold tracking-wide text-white uppercase">
            Analytics
          </span>
        </div>
        <LoginForm />
        <p className="mt-6 text-center text-[12.5px] text-ink-3">
          Restricted to the Glifz team. Every sign-in is logged.
        </p>
      </div>
    </main>
  );
}
