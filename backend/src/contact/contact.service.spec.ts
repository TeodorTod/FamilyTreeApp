import { ConfigService } from '@nestjs/config';
import { MailerService } from '../mailer/mailer.service';
import { ContactService } from './contact.service';
import { ContactTopic } from './contact-topic.enum';

describe('ContactService', () => {
  it('escapes message HTML and excludes the reCAPTCHA token from email', async () => {
    const mailer = { send: jest.fn().mockResolvedValue(undefined) };
    const config = { get: jest.fn().mockReturnValue('support@example.com') };
    const service = new ContactService(
      mailer as unknown as MailerService,
      config as unknown as ConfigService,
    );

    await service.submit({
      fullName: 'Example User',
      email: 'user@example.com',
      topic: ContactTopic.SUPPORT,
      message: '<script>alert(1)</script>',
      consent: true,
      recaptchaToken: 'private-token-value',
    });

    expect(mailer.send).toHaveBeenCalledTimes(1);
    const email = mailer.send.mock.calls[0][0] as { html: string };
    expect(email.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(JSON.stringify(email)).not.toContain('private-token-value');
  });
});
