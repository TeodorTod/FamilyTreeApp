import { BadRequestException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RecaptchaService } from './recaptcha.service';

describe('RecaptchaService', () => {
  afterEach(() => jest.restoreAllMocks());

  it('rejects a token when the provider reports validation failure', async () => {
    const config = {
      get: jest.fn((key: string) =>
        key === 'RECAPTCHA_SECRET_KEY' ? 'secret' : 0.5,
      ),
    };
    const service = new RecaptchaService(config as unknown as ConfigService);
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ success: false, 'error-codes': ['timeout-or-duplicate'] }),
    } as Response);

    await expect(service.verify('token', 'login')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('accepts a matching action at the configured score threshold', async () => {
    const config = {
      get: jest.fn((key: string) =>
        key === 'RECAPTCHA_SECRET_KEY' ? 'secret' : 0.5,
      ),
    };
    const service = new RecaptchaService(config as unknown as ConfigService);
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, action: 'login', score: 0.5 }),
    } as Response);

    await expect(service.verify('token', 'login')).resolves.toBeUndefined();
  });

  it('fails closed when the verification provider is unavailable', async () => {
    const config = {
      get: jest.fn((key: string) =>
        key === 'RECAPTCHA_SECRET_KEY' ? 'secret' : 0.5,
      ),
    };
    const service = new RecaptchaService(config as unknown as ConfigService);
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('Network error'));

    await expect(service.verify('token', 'login')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('rejects a score below the configured threshold', async () => {
    const config = {
      get: jest.fn((key: string) =>
        key === 'RECAPTCHA_SECRET_KEY' ? 'secret' : 0.5,
      ),
    };
    const service = new RecaptchaService(config as unknown as ConfigService);
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, action: 'login', score: 0.4 }),
    } as Response);

    await expect(service.verify('token', 'login')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a missing token when verification is configured', async () => {
    const config = {
      get: jest.fn((key: string) =>
        key === 'RECAPTCHA_SECRET_KEY' ? 'secret' : 0.5,
      ),
    };
    const service = new RecaptchaService(config as unknown as ConfigService);

    await expect(service.verify(undefined, 'login')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('bypasses verification when no secret is configured', async () => {
    const config = { get: jest.fn(() => undefined) };
    const service = new RecaptchaService(config as unknown as ConfigService);

    await expect(service.verify(undefined, 'login')).resolves.toBeUndefined();
  });

  it('rejects a token issued for a different action', async () => {
    const config = {
      get: jest.fn((key: string) =>
        key === 'RECAPTCHA_SECRET_KEY' ? 'secret' : 0.5,
      ),
    };
    const service = new RecaptchaService(config as unknown as ConfigService);
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, action: 'register' }),
    } as Response);

    await expect(service.verify('token', 'login')).rejects.toThrow(
      UnauthorizedException,
    );

    fetchMock.mockRestore();
  });
});
