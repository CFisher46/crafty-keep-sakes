const mockFetch = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();

describe('email senders', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv, RESEND_API_KEY: 'test-key' };
    delete process.env.RESEND_CONTACT_FROM_EMAIL;
    delete process.env.RESEND_VERIFICATION_FROM_EMAIL;
    delete process.env.RESEND_FROM_EMAIL;
    mockFetch.mockReset().mockResolvedValue(new Response(JSON.stringify({ id: 'test' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }));
    global.fetch = mockFetch;
  });

  afterAll(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  it('uses the enquiry sender and preserves the visitor reply-to', async () => {
    process.env.RESEND_FROM_EMAIL = 'Verification <verify@example.com>';
    const { sendEmail } = await import('./emailService');
    const React = await import('react');
    await sendEmail({
      from: 'contact',
      email: 'craftykeepsakesprints@gmail.com',
      subject: 'Enquiry',
      template: React.createElement('div'),
      text: 'Enquiry',
      replyTo: 'visitor@example.com',
    });
    expect(mockFetch).toHaveBeenCalledWith('https://api.resend.com/emails', expect.objectContaining({
      method: 'POST',
      headers: {
        Authorization: 'Bearer test-key',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Crafty Keepsakes <enquires@craftykeepsakes.uk>',
        to: ['craftykeepsakesprints@gmail.com'],
        subject: 'Enquiry',
        html: '<div></div>',
        text: 'Enquiry',
        reply_to: 'visitor@example.com',
      }),
    }));
    const body = JSON.parse(String(mockFetch.mock.calls[0][1]?.body)) as Record<string, unknown>;
    expect(body).not.toHaveProperty('react');
  });

  it('respects a contact-specific sender override', async () => {
    process.env.RESEND_CONTACT_FROM_EMAIL = 'Contact <contact@example.com>';
    const { sendEmail } = await import('./emailService');
    const React = await import('react');
    await sendEmail({
      from: 'contact',
      email: 'craftykeepsakesprints@gmail.com',
      subject: 'Enquiry',
      template: React.createElement('div'),
      text: 'Enquiry',
    });
    const body = JSON.parse(String(mockFetch.mock.calls[0][1]?.body)) as Record<string, unknown>;
    expect(body.from).toBe('Contact <contact@example.com>');
    expect(body).not.toHaveProperty('reply_to');
  });

  it('uses the verification-specific sender ahead of the legacy setting', async () => {
    process.env.RESEND_VERIFICATION_FROM_EMAIL = 'Verification <new@example.com>';
    process.env.RESEND_FROM_EMAIL = 'Legacy <old@example.com>';
    process.env.RESEND_CONTACT_FROM_EMAIL = 'Contact <contact@example.com>';
    const { sendEmail } = await import('./emailService');
    const React = await import('react');
    await sendEmail({
      from: 'verify',
      email: 'visitor@example.com',
      subject: 'Verification',
      template: React.createElement('div'),
      text: 'Verify',
    });
    const body = JSON.parse(String(mockFetch.mock.calls[0][1]?.body)) as Record<string, unknown>;
    expect(body.from).toBe('Verification <new@example.com>');
  });

  it('preserves the legacy verification sender when the new setting is absent', async () => {
    process.env.RESEND_FROM_EMAIL = 'Legacy <old@example.com>';
    const { sendEmail } = await import('./emailService');
    const React = await import('react');
    await sendEmail({
      from: 'verify',
      email: 'visitor@example.com',
      subject: 'Verification',
      template: React.createElement('div'),
      text: 'Verify',
    });
    const body = JSON.parse(String(mockFetch.mock.calls[0][1]?.body)) as Record<string, unknown>;
    expect(body.from).toBe('Legacy <old@example.com>');
  });

  it('uses the verification default without either setting', async () => {
    const { sendEmail } = await import('./emailService');
    const React = await import('react');
    await sendEmail({
      from: 'verify',
      email: 'visitor@example.com',
      subject: 'Verification',
      template: React.createElement('div'),
      text: 'Verify',
    });
    const body = JSON.parse(String(mockFetch.mock.calls[0][1]?.body)) as Record<string, unknown>;
    expect(body.from).toBe('Email Verification <verify@craftykeepsakes.uk>');
  });

  it('rejects unsuccessful provider responses', async () => {
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ name: 'validation_error' }), {
      status: 422,
      headers: { 'Content-Type': 'application/json' },
    }));
    const { sendEmail } = await import('./emailService');
    const React = await import('react');

    await expect(sendEmail({
      from: 'verify',
      email: 'visitor@example.com',
      subject: 'Verification',
      template: React.createElement('div'),
      text: 'Verify',
    })).rejects.toThrow('Unable to send email');
  });
});
