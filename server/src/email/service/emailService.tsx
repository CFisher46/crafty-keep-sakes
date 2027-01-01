import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const EMAIL_SENDERS = {
  verify: process.env.RESEND_VERIFICATION_FROM_EMAIL || process.env.RESEND_FROM_EMAIL || 'Email Verification <verify@craftykeepsakes.uk>',
  orders: 'Crafty Keepsakes <orders@craftykeepsakes.uk>',
  notifications: 'Crafty Keepsakes <notifications@craftykeepsakes.uk>',
  support: 'Crafty Keepsakes <support@craftykeepsakes.uk>',
  contact: process.env.RESEND_CONTACT_FROM_EMAIL || 'Crafty Keepsakes <enquires@craftykeepsakes.uk>',
} as const;

type EmailSender = keyof typeof EMAIL_SENDERS;

interface EmailOptions {
  from: EmailSender;
  email: string;
  subject: string;
  template: ReactElement;
  text: string;
  replyTo?: string;
}

export const sendEmail = async ({
  from,
  email,
  subject,
  template,
  text,
  replyTo,
}: EmailOptions) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('Email provider is not configured');
    throw new Error('Email provider is not configured');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: EMAIL_SENDERS[from],
      to: [email],
      subject,
      html: renderToStaticMarkup(template),
      text,
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
  });

  if (!response.ok) {
    const errorBody: unknown = await response.json();
    const errorName = typeof errorBody === 'object' && errorBody !== null &&
      'name' in errorBody && typeof errorBody.name === 'string'
      ? errorBody.name
      : `HTTP ${response.status}`;
    console.error('Email sending failed:', errorName);
    throw new Error('Unable to send email');
  }

  return response.json();
};