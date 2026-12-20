import 'server-only';
import { OTP_MINUTES } from '@/lib/admin/config';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function html(code: string, meta: { ip: string; place: string }) {
  const digits = code
    .split('')
    .map(
      (d) =>
        `<td style="width:44px;height:54px;border-radius:12px;background:#F4F4F1;font:700 28px/54px -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111;text-align:center">${d}</td><td style="width:8px"></td>`,
    )
    .join('');
  return `<!doctype html><html><body style="margin:0;background:#F6F6F3;padding:32px 12px">
<table role="presentation" align="center" width="100%" style="max-width:460px;background:#fff;border-radius:20px;padding:32px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111">
<tr><td style="font-size:15px;font-weight:700;padding-bottom:20px">Glifz Analytics</td></tr>
<tr><td style="font-size:24px;font-weight:700;letter-spacing:-0.5px;padding-bottom:8px">Your sign-in code</td></tr>
<tr><td style="font-size:14px;color:#6B6B66;line-height:1.6;padding-bottom:22px">Enter this code to sign in to the Glifz analytics panel. It expires in ${OTP_MINUTES} minutes and works once.</td></tr>
<tr><td><table role="presentation"><tr>${digits}</tr></table></td></tr>
<tr><td style="font-size:12.5px;color:#8A8A84;line-height:1.6;padding-top:24px">Requested from ${esc(meta.place)} (IP ${esc(meta.ip)}). If this wasn't you, ignore this email. Nobody can sign in without the code.</td></tr>
</table></body></html>`;
}

export async function sendOtpEmail(to: string, code: string, meta: { ip: string; place: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[admin] sign-in code for ${to}: ${code}`);
      return;
    }
    throw new Error('RESEND_API_KEY is not set');
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.ADMIN_MAIL_FROM ?? 'Glifz Analytics <admin@glifz.com>',
      to: [to],
      subject: 'Your Glifz Analytics sign-in code',
      html: html(code, meta),
      text: `Your Glifz Analytics sign-in code is ${code}. It expires in ${OTP_MINUTES} minutes. Requested from ${meta.place} (IP ${meta.ip}).`,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    if (process.env.NODE_ENV !== 'production') {
      console.warn(`[admin] Resend ${res.status}: ${detail}`);
      console.info(`[admin] sign-in code for ${to}: ${code}`);
      return;
    }
    throw new Error(`Resend responded ${res.status}: ${detail}`);
  }
}
