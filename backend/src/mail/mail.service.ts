import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface MailInput {
  to: string;
  name?: string;
  subject: string;
  /** Short heading shown at the top of the email. */
  heading: string;
  /** Plain paragraphs; each string becomes one paragraph. */
  lines: string[];
  /** A large code shown in a box, for verification and reset emails. */
  code?: string;
  /** Path inside the web app (e.g. /studio) or a full URL, shown as a button. */
  link?: string;
  linkLabel?: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Transactional email through Brevo's HTTP API (Render's free plan blocks SMTP ports, so an
 * HTTP API is used instead). Without BREVO_API_KEY and MAIL_FROM the email is only logged, so
 * development and CI run without an email account, the same way the AI tutor falls back.
 */
@Injectable()
export class MailService {
  private readonly log = new Logger('Mail');
  private readonly apiKey: string;
  private readonly from: string;
  private readonly fromName: string;
  readonly webUrl: string;

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>('BREVO_API_KEY') ?? '';
    this.from = config.get<string>('MAIL_FROM') ?? '';
    this.fromName = config.get<string>('MAIL_FROM_NAME') || 'CipherHall';
    const origins = (config.get<string>('CORS_ORIGINS') ?? 'http://localhost:5173').split(',');
    this.webUrl = (config.get<string>('WEB_URL') || origins[0]).trim().replace(/\/$/, '');
    this.log.log(this.enabled ? `Sending email through Brevo as ${this.from}` : 'Email is off (no BREVO_API_KEY or MAIL_FROM); messages are logged only');
  }

  get enabled() {
    return Boolean(this.apiKey && this.from);
  }

  /** Sends one email. Never throws: a failed email must not fail the request that caused it. */
  async send(input: MailInput): Promise<boolean> {
    if (!this.enabled) {
      this.log.log(`(not sent) to ${input.to}: ${input.subject}${input.code ? ` [code ${input.code}]` : ''}`);
      return false;
    }
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': this.apiKey, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { email: this.from, name: this.fromName },
          to: [{ email: input.to, ...(input.name ? { name: input.name } : {}) }],
          subject: input.subject,
          htmlContent: this.html(input),
          textContent: this.text(input),
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        this.log.warn(`Brevo refused the email to ${input.to}: ${res.status} ${(await res.text()).slice(0, 200)}`);
        return false;
      }
      return true;
    } catch (err) {
      this.log.warn(`Email to ${input.to} failed: ${(err as Error).message}`);
      return false;
    }
  }

  private url(link: string) {
    return /^https?:\/\//.test(link) ? link : `${this.webUrl}${link.startsWith('/') ? '' : '/'}${link}`;
  }

  private text(m: MailInput) {
    return [m.heading, '', ...m.lines, m.code ? `\nYour code: ${m.code}` : '', m.link ? `\n${m.linkLabel ?? 'Open CipherHall'}: ${this.url(m.link)}` : '', '\nCipherHall'].join('\n');
  }

  private html(m: MailInput) {
    const p = m.lines.map((l) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#3d3d42">${esc(l)}</p>`).join('');
    const code = m.code
      ? `<div style="margin:22px 0;padding:18px;border-radius:14px;background:#f7f7f5;text-align:center;font:700 32px/1 'Courier New',monospace;letter-spacing:10px;color:#0d0d0f">${esc(m.code)}</div>`
      : '';
    const button = m.link
      ? `<a href="${esc(this.url(m.link))}" style="display:inline-block;margin-top:8px;padding:13px 22px;border-radius:12px;background:#0d0d0f;color:#ffffff;font-weight:600;font-size:15px;text-decoration:none">${esc(m.linkLabel ?? 'Open CipherHall')}</a>`
      : '';
    return `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#efefed;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border-radius:20px;padding:32px" cellpadding="0" cellspacing="0"><tr><td>
<p style="margin:0 0 24px;font-weight:700;font-size:17px;color:#0d0d0f"><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#ffd400;margin-right:8px"></span>CipherHall</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0d0d0f">${esc(m.heading)}</h1>
${p}${code}${button}
<p style="margin:28px 0 0;font-size:12px;color:#8a8a90">You get this email because you have a CipherHall account. If this wasn't you, you can ignore it.</p>
</td></tr></table></td></tr></table></body></html>`;
  }
}

@Global()
@Module({ providers: [MailService], exports: [MailService] })
export class MailModule {}
