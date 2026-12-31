import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { MailerService } from '../mailer/mailer.service';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

const usersService = {
  findByEmail: jest.fn(),
  findById: jest.fn(),
  updatePassword: jest.fn(),
  validatePassword: jest.fn(),
  toPublicUser: jest.fn(),
};
const jwtService = { sign: jest.fn() };

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    usersService.findByEmail.mockReset();
    usersService.findById.mockReset();
    usersService.updatePassword.mockReset();
    usersService.validatePassword.mockReset();
    usersService.toPublicUser.mockReset();
    jwtService.sign.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwtService },
        { provide: PrismaService, useValue: { passwordResetToken: {} } },
        { provide: MailerService, useValue: {} },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('marks reset tokens used after a successful password reset', async () => {
    const prisma = { passwordResetToken: {
      findMany: jest.fn().mockResolvedValue([{
        id: 'token-id', userId: 'user-id',
        tokenHash: bcrypt.hashSync('valid-token', 4),
        expiresAt: new Date(Date.now() + 60_000),
      }]),
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    } };
    const auth = new AuthService(
      usersService as unknown as UsersService,
      jwtService as unknown as JwtService,
      prisma as unknown as PrismaService,
      {} as MailerService,
    );

    await auth.resetPasswordWithToken('valid-token', 'new-password');
    expect(usersService.updatePassword).toHaveBeenCalledWith('user-id', 'new-password');
    expect(prisma.passwordResetToken.update).toHaveBeenCalledWith({
      where: { id: 'token-id' }, data: { usedAt: expect.any(Date) },
    });
    expect(prisma.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-id', usedAt: null, expiresAt: { gt: expect.any(Date) } },
      data: { usedAt: expect.any(Date) },
    });
  });

  it('rejects a reset token that does not match an active token', async () => {
    const prisma = { passwordResetToken: {
      findMany: jest.fn().mockResolvedValue([{
        id: 'token-id', userId: 'user-id',
        tokenHash: bcrypt.hashSync('valid-token', 4),
        expiresAt: new Date(Date.now() + 60_000),
      }]),
      update: jest.fn(),
      updateMany: jest.fn(),
    } };
    const auth = new AuthService(
      usersService as unknown as UsersService,
      jwtService as unknown as JwtService,
      prisma as unknown as PrismaService,
      {} as MailerService,
    );

    await expect(auth.resetPasswordWithToken('wrong-token', 'new-password'))
      .rejects.toThrow('Invalid or expired reset link');
    expect(usersService.updatePassword).not.toHaveBeenCalled();
    expect(prisma.passwordResetToken.update).not.toHaveBeenCalled();
  });

  it('rejects a reset token when no valid tokens exist', async () => {
    const prisma = {
      passwordResetToken: {
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    const auth = new AuthService(
      usersService as unknown as UsersService,
      jwtService as unknown as JwtService,
      prisma as unknown as PrismaService,
      {} as MailerService,
    );

    await expect(auth.resetPasswordWithToken('invalid-token', 'new-password'))
      .rejects.toThrow('Invalid or expired reset link');
    expect(prisma.passwordResetToken.findMany).toHaveBeenCalledWith({
      where: { usedAt: null, expiresAt: { gt: expect.any(Date) } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    expect(usersService.updatePassword).not.toHaveBeenCalled();
    expect(prisma.passwordResetToken.update).not.toHaveBeenCalled();
    expect(prisma.passwordResetToken.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a matching reset token that expired after it was loaded', async () => {
    const prisma = {
      passwordResetToken: {
        findMany: jest.fn().mockResolvedValue([{
          id: 'token-id', userId: 'user-id',
          tokenHash: bcrypt.hashSync('reset-token', 4),
          expiresAt: new Date(0),
        }]),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    const auth = new AuthService(
      usersService as unknown as UsersService,
      jwtService as unknown as JwtService,
      prisma as unknown as PrismaService,
      {} as MailerService,
    );

    await expect(auth.resetPasswordWithToken('reset-token', 'new-password'))
      .rejects.toThrow('Invalid or expired reset link');
    expect(usersService.updatePassword).not.toHaveBeenCalled();
    expect(prisma.passwordResetToken.update).not.toHaveBeenCalled();
  });

  it('does not change a password when the current password is incorrect', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-id', password: 'stored-hash', language: 'en',
    });
    usersService.validatePassword.mockResolvedValue(false);

    await expect(
      service.changePassword('user-id', 'wrong-password', 'new-password'),
    ).rejects.toThrow('Current password is incorrect');
    expect(usersService.updatePassword).not.toHaveBeenCalled();
  });

  it('rejects a new password matching the current password', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-id', password: 'stored-hash', language: 'en',
    });
    usersService.validatePassword.mockResolvedValue(true);

    await expect(
      service.changePassword('user-id', 'same-password', 'same-password'),
    ).rejects.toThrow('New password must be different from the current password.');
    expect(usersService.updatePassword).not.toHaveBeenCalled();
  });

  it('updates the password after validating a different new password', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-id', password: 'stored-hash', language: 'en',
    });
    usersService.validatePassword
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    await expect(
      service.changePassword('user-id', 'old-password', 'new-password'),
    ).resolves.toBeUndefined();
    expect(usersService.updatePassword).toHaveBeenCalledWith('user-id', 'new-password');
  });

  it('does not validate a password when the account does not exist', async () => {
    usersService.findByEmail.mockResolvedValue(null);

    await expect(
      service.validateUser('missing@example.com', 'password'),
    ).resolves.toBeNull();

    expect(usersService.validatePassword).not.toHaveBeenCalled();
    expect(usersService.toPublicUser).not.toHaveBeenCalled();
  });

  it('does not create a reset token or send email for an unknown account', async () => {
    usersService.findByEmail.mockResolvedValue(null);
    await expect(service.issuePasswordReset('missing@example.com')).resolves.toBeUndefined();
    expect(usersService.findByEmail).toHaveBeenCalledWith('missing@example.com');
  });

  it('returns the sanitized user after valid credentials', async () => {
    const user = { id: 'user-id', email: 'person@example.com' };
    const safeUser = { ...user, hasPassword: true, isAdmin: false };
    usersService.findByEmail.mockResolvedValue(user);
    usersService.validatePassword.mockResolvedValue(true);
    usersService.toPublicUser.mockReturnValue(safeUser);

    await expect(
      service.validateUser(user.email, 'correct-password'),
    ).resolves.toEqual(safeUser);

    expect(usersService.validatePassword).toHaveBeenCalledWith(
      user,
      'correct-password',
    );
    expect(usersService.toPublicUser).toHaveBeenCalledWith(user);
  });

  it('does not expose a user after an invalid password', async () => {
    const user = { id: 'user-id', email: 'person@example.com' };
    usersService.findByEmail.mockResolvedValue(user);
    usersService.validatePassword.mockResolvedValue(false);

    await expect(
      service.validateUser(user.email, 'wrong-password'),
    ).resolves.toBeNull();

    expect(usersService.toPublicUser).not.toHaveBeenCalled();
  });

  it('uses the authenticated user when a fresh lookup no longer finds it', async () => {
    const user = { id: 'user-id', email: 'person@example.com' };
    const safeUser = { ...user, hasPassword: true, isAdmin: false };
    usersService.findById.mockResolvedValue(null);
    usersService.toPublicUser.mockReturnValue(safeUser);
    jwtService.sign.mockReturnValue('access-token');

    await expect(service.login(user)).resolves.toEqual({
      access_token: 'access-token',
      user: safeUser,
    });

    expect(jwtService.sign).toHaveBeenCalledWith({
      email: user.email,
      sub: user.id,
    });
    expect(usersService.toPublicUser).toHaveBeenCalledWith(user);
  });

  it('rejects password changes for accounts without password login', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-id',
      password: null,
      language: 'bg',
    });

    await expect(
      service.changePassword('user-id', 'current-password', 'new-password'),
    ).rejects.toThrow('Вход с парола не е активиран за този акаунт.');

    expect(usersService.validatePassword).not.toHaveBeenCalled();
  });
});
