import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;

  it('does not update the database when no profile fields are supplied', async () => {
    const user = { id: 'user-id', displayName: 'Alex', password: 'hash', isAdmin: false };
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(user),
        update: jest.fn(),
      },
    };
    const users = new UsersService(prisma as unknown as PrismaService);

    await expect(users.updateProfile('user-id', {})).resolves.toEqual({
      id: 'user-id',
      displayName: 'Alex',
      isAdmin: false,
      hasPassword: true,
    });
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('clears a profile name containing only whitespace', async () => {
    const user = { id: 'user-id', displayName: null, password: null, isAdmin: false };
    const prisma = { user: { update: jest.fn().mockResolvedValue(user) } };
    const users = new UsersService(prisma as unknown as PrismaService);

    await expect(users.updateProfile('user-id', { displayName: '   ' })).resolves.toEqual({
      id: 'user-id',
      displayName: null,
      isAdmin: false,
      hasPassword: false,
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-id' },
      data: { displayName: null },
    });
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: { user: {} } },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('creates a public user without exposing the password', () => {
    expect(
      service.toPublicUser({
        id: 'user-id',
        email: 'person@example.com',
        password: 'hashed-password',
        isAdmin: null,
      }),
    ).toEqual({
      id: 'user-id',
      email: 'person@example.com',
      hasPassword: true,
      isAdmin: false,
    });
  });

  it('returns null for a missing user', () => {
    expect(service.toPublicUser(null)).toBeNull();
  });

  it('preserves administrator status without a password', () => {
    expect(
      service.toPublicUser({
        id: 'admin-id',
        password: null,
        isAdmin: true,
      }),
    ).toEqual({
      id: 'admin-id',
      hasPassword: false,
      isAdmin: true,
    });
  });

  it('rejects password validation when password login is unavailable', async () => {
    await expect(
      service.validatePassword({ password: null }, 'password'),
    ).resolves.toBe(false);
  });

  it('does not expose a password field when it was not selected', () => {
    expect(service.toPublicUser({ id: 'user-id', isAdmin: false })).toEqual({
      id: 'user-id',
      isAdmin: false,
      hasPassword: false,
    });
  });
});
