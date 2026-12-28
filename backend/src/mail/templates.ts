// Branded emails matching the admin panel: cream paper, ink type, terracotta accents.
// Email clients ignore <style> and web fonts, so everything is inline and table-based,
// with Georgia standing in for Fraunces.

export interface Email {
  subject: string;
  text: string;
  html: string;
}

const c = {
  cream: '#F5F1EA',
  paper: '#ECE5D8',
  ink: '#141210',
  muted: '#6B645B',
  terracotta: '#C2502E',
};
const serif = "Georgia, 'Times New Roman', serif";
const sans = "'Helvetica Neue', Helvetica, Arial, sans-serif";

function esc(s: string) {
  return s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

const label = (text: string, color = c.muted) =>
  `<p style="margin:0;font-family:${sans};font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:${color};">${text}</p>`;

function layout(opts: {
  preheader: string;
  kicker: string;
  title: string;
  body: string;
  /** Staff emails carry the "Admin" tag and internal footer; customer emails don't. */
  audience?: 'admin' | 'public';
}) {
  const isPublic = opts.audience === 'public';
  const tag = isPublic ? '' : 'Admin';
  const footer = isPublic
    ? 'FOREAI · Foreclosure, auction &amp; open-market homes across India.'
    : 'Internal tools for the FOREAI listings team. Access is restricted and logged.';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(opts.title)}</title>
</head>
<body style="margin:0;padding:0;background:${c.paper};">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${c.paper};">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:${c.cream};border:1px solid ${c.ink};">
      <tr><td style="background:${c.ink};padding:22px 32px;">
        <span style="font-family:${serif};font-size:26px;font-weight:bold;letter-spacing:-1px;color:${c.cream};">FORE<i style="color:${c.terracotta};">AI</i></span>
        <span style="font-family:${sans};font-size:10px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#8f877c;padding-left:10px;">${tag}</span>
      </td></tr>
      <tr><td style="padding:40px 32px 8px;">
        ${label(opts.kicker, c.terracotta)}
        <h1 style="margin:10px 0 0;font-family:${serif};font-size:34px;line-height:1.1;font-weight:normal;letter-spacing:-0.5px;color:${c.ink};">${opts.title}</h1>
      </td></tr>
      <tr><td style="padding:16px 32px 36px;font-family:${sans};font-size:15px;line-height:1.6;color:${c.ink};">
        ${opts.body}
      </td></tr>
      <tr><td style="border-top:1px solid ${c.ink};padding:18px 32px;font-family:${sans};font-size:12px;line-height:1.5;color:${c.muted};">
        ${footer}
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

export function welcomeEmail(p: { name: string; email: string; password: string; loginUrl: string }): Email {
  const row = (k: string, v: string, mono = false) => `
    <tr>
      <td style="padding:12px 0;border-bottom:1px solid #d8d0c3;width:96px;vertical-align:top;">${label(k)}</td>
      <td style="padding:12px 0;border-bottom:1px solid #d8d0c3;font-family:${mono ? "'Courier New', monospace" : sans};font-size:15px;color:${c.ink};word-break:break-all;">${esc(v)}</td>
    </tr>`;

  const html = layout({
    preheader: 'Your FOREAI admin account is ready.',
    kicker: 'Welcome aboard',
    title: `Hi ${esc(p.name)}, your desk is ready.`,
    body: `
      <p style="margin:0 0 24px;">An account has been created for you on the FOREAI admin panel. Here are your sign-in details:</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${c.ink};">
        ${row('Email', p.email)}
        ${row('Password', p.password, true)}
      </table>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 24px;">
        <tr><td style="background:${c.ink};border-radius:2px;">
          <a href="${esc(p.loginUrl)}" style="display:inline-block;padding:14px 26px;font-family:${sans};font-size:14px;font-weight:600;color:${c.cream};text-decoration:none;">Sign in &rarr;</a>
        </td></tr>
      </table>
      <p style="margin:0;padding-left:12px;border-left:2px solid ${c.terracotta};font-size:14px;color:${c.muted};">
        On your first sign-in we'll email you a one-time code to verify this address. You only need to do it once.
      </p>`,
  });

  const text = [
    `Hi ${p.name},`,
    '',
    'An account has been created for you on the FOREAI admin panel.',
    '',
    `Sign in: ${p.loginUrl}`,
    `Email: ${p.email}`,
    `Password: ${p.password}`,
    '',
    'On your first sign-in we will email you a one-time code to verify this address.',
  ].join('\n');

  return { subject: 'Your FOREAI admin access', text, html };
}

export function accessRemovedEmail(p: { name: string; email: string }): Email {
  const html = layout({
    preheader: 'Your FOREAI admin access has been removed.',
    kicker: 'Account closed',
    title: 'Your access has been removed.',
    body: `
      <p style="margin:0 0 16px;">Hi ${esc(p.name)}, your FOREAI admin account (<span style="white-space:nowrap;">${esc(p.email)}</span>) has been removed by an administrator.</p>
      <p style="margin:0 0 24px;">You've been signed out everywhere and can no longer sign in to the admin panel.</p>
      <p style="margin:0;padding-left:12px;border-left:2px solid ${c.terracotta};font-size:14px;color:${c.muted};">
        Thank you for your work with the team. If you think this was a mistake, please contact your administrator.
      </p>`,
  });

  const text = [
    `Hi ${p.name},`,
    '',
    `Your FOREAI admin account (${p.email}) has been removed by an administrator.`,
    "You've been signed out everywhere and can no longer sign in to the admin panel.",
    '',
    'If you think this was a mistake, please contact your administrator.',
  ].join('\n');

  return { subject: 'Your FOREAI admin access has been removed', text, html };
}

/** The code as a row of boxed digits. */
function codeBoxes(otp: string) {
  const digits = otp
    .split('')
    .map(
      (d) =>
        `<td style="width:44px;height:56px;border:1px solid ${c.ink};background:#ffffff;text-align:center;font-family:${serif};font-size:30px;color:${c.ink};">${d}</td>`,
    )
    .join('<td style="width:6px;"></td>');
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr>${digits}</tr></table>`;
}

export function otpEmail(p: { name: string; otp: string; minutes: number }): Email {

  const html = layout({
    preheader: `${p.otp} is your verification code. It expires in ${p.minutes} minutes.`,
    kicker: 'Verify your email',
    title: 'Your sign-in code',
    body: `
      <p style="margin:0 0 24px;">Hi ${esc(p.name)}, enter this code to finish signing in to FOREAI admin:</p>
      ${codeBoxes(p.otp)}
      ${label(`Expires in ${p.minutes} minutes · one-time only`, c.terracotta)}
      <p style="margin:24px 0 0;font-size:14px;color:${c.muted};">
        You only need to do this once. If you didn't try to sign in, you can ignore this email.
      </p>`,
  });

  const text = [
    `Hi ${p.name},`,
    '',
    `Your verification code is ${p.otp}`,
    '',
    `It expires in ${p.minutes} minutes. You only need to do this once.`,
    "If you didn't try to sign in, you can ignore this email.",
  ].join('\n');

  return { subject: `${p.otp} is your FOREAI verification code`, text, html };
}

/** Codes for public-site customers: confirming a new account, or resetting a forgotten password. */
export function customerCodeEmail(p: { name: string; otp: string; minutes: number; purpose: 'verify' | 'reset' }): Email {
  const reset = p.purpose === 'reset';
  const intro = reset
    ? 'Use this code to choose a new password for your FOREAI account:'
    : 'Welcome to FOREAI. Enter this code to confirm your email and finish creating your account:';
  const ignore = reset
    ? "If you didn't ask to reset your password, you can ignore this email. Your password won't change."
    : "If you didn't sign up for FOREAI, you can ignore this email.";

  const html = layout({
    audience: 'public',
    preheader: `${p.otp} is your FOREAI code. It expires in ${p.minutes} minutes.`,
    kicker: reset ? 'Password reset' : 'Confirm your email',
    title: reset ? 'Reset your password' : 'One last step.',
    body: `
      <p style="margin:0 0 24px;">Hi ${esc(p.name)}, ${intro}</p>
      ${codeBoxes(p.otp)}
      ${label(`Expires in ${p.minutes} minutes`, c.terracotta)}
      <p style="margin:24px 0 0;font-size:14px;color:${c.muted};">${ignore}</p>`,
  });

  const text = [`Hi ${p.name},`, '', intro, '', p.otp, '', `It expires in ${p.minutes} minutes.`, ignore].join('\n');
  const subject = reset ? `${p.otp} is your FOREAI password reset code` : `${p.otp} is your FOREAI confirmation code`;
  return { subject, text, html };
}

const button = (href: string, text: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr><td style="background:${c.ink};"><a href="${esc(href)}" style="display:inline-block;padding:14px 26px;font-family:${sans};font-size:14px;font-weight:600;color:${c.cream};text-decoration:none;">${esc(text)}</a></td></tr></table>`;

export function accountSuspendedEmail(p: { name: string; reason: string }): Email {
  const html = layout({
    audience: 'public',
    preheader: 'Your FOREAI account has been suspended.',
    kicker: 'Account suspended',
    title: 'Your account is on hold.',
    body: `
      <p style="margin:0 0 16px;">Hi ${esc(p.name)}, your FOREAI account has been suspended and you've been signed out.</p>
      <p style="margin:0 0 24px;padding-left:12px;border-left:2px solid ${c.terracotta};color:${c.muted};">${esc(p.reason)}</p>
      <p style="margin:0;font-size:14px;color:${c.muted};">If you think this is a mistake, reply to this email and we'll look into it.</p>`,
  });
  const text = [
    `Hi ${p.name},`,
    '',
    "Your FOREAI account has been suspended and you've been signed out.",
    '',
    `Reason: ${p.reason}`,
    '',
    "If you think this is a mistake, reply to this email and we'll look into it.",
  ].join('\n');
  return { subject: 'Your FOREAI account has been suspended', text, html };
}

export function accountReactivatedEmail(p: { name: string; loginUrl: string }): Email {
  const html = layout({
    audience: 'public',
    preheader: 'Your FOREAI account is active again.',
    kicker: 'Account restored',
    title: "You're back in.",
    body: `
      <p style="margin:0 0 24px;">Hi ${esc(p.name)}, your FOREAI account is active again. You can sign in as usual.</p>
      ${button(p.loginUrl, 'Sign in')}`,
  });
  const text = [`Hi ${p.name},`, '', 'Your FOREAI account is active again. You can sign in as usual:', p.loginUrl].join('\n');
  return { subject: 'Your FOREAI account is active again', text, html };
}

/** Sent by an admin: the customer picks their own new password, so nobody else ever sees it. */
export function passwordResetPromptEmail(p: { name: string; resetUrl: string }): Email {
  const html = layout({
    audience: 'public',
    preheader: 'Choose a new password for your FOREAI account.',
    kicker: 'Password reset',
    title: 'Choose a new password.',
    body: `
      <p style="margin:0 0 24px;">Hi ${esc(p.name)}, our team started a password reset for your account. Use the button below, and we'll email you a 6-digit code to finish.</p>
      ${button(p.resetUrl, 'Reset my password')}
      <p style="margin:0;font-size:14px;color:${c.muted};">If you weren't expecting this, you can ignore this email. Your password won't change.</p>`,
  });
  const text = [
    `Hi ${p.name},`,
    '',
    "Our team started a password reset for your account. Open this link and we'll email you a 6-digit code to finish:",
    p.resetUrl,
    '',
    "If you weren't expecting this, ignore this email. Your password won't change.",
  ].join('\n');
  return { subject: 'Reset your FOREAI password', text, html };
}

/** A listing a customer saved has been sold. Sent once per listing (see SavedAlertsService). */
export function savedListingSoldEmail(p: { name: string; address: string; place: string; listingUrl: string; savedUrl: string }): Email {
  const html = layout({
    audience: 'public',
    preheader: `${p.address} has been sold.`,
    kicker: 'Saved listing update',
    title: 'A property you saved has sold.',
    body: `
      <p style="margin:0 0 16px;">Hi ${esc(p.name)}, one of the properties on your saved list is no longer available.</p>
      <p style="margin:0 0 24px;padding-left:12px;border-left:2px solid ${c.terracotta};"><strong>${esc(p.address)}</strong><br><span style="color:${c.muted};">${esc(p.place)}</span><br><span style="color:${c.terracotta};font-weight:600;">Sold</span></p>
      ${button(p.listingUrl, 'View the listing')}
      <p style="margin:0 0 8px;font-size:14px;color:${c.muted};">Your <a href="${esc(p.savedUrl)}" style="color:${c.ink};">saved list</a> has other properties still on the market.</p>
      <p style="margin:0;font-size:13px;color:${c.muted};">You're getting this because you saved this property on FOREAI. We send one email per property.</p>`,
  });
  const text = [
    `Hi ${p.name},`,
    '',
    'A property you saved on FOREAI has been sold:',
    '',
    `${p.address}${p.place ? `, ${p.place}` : ''}`,
    '',
    `View the listing: ${p.listingUrl}`,
    `Your saved list: ${p.savedUrl}`,
    '',
    'You are getting this because you saved this property. We send one email per property.',
  ].join('\n');
  return { subject: `Sold: ${p.address}`, text, html };
}
