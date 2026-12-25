import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FamilyMembersService } from './family-members.service';

describe('FamilyMembersService', () => {
  it('does not allow a child to have two fathers', async () => {
    const prisma = {
      familyMember: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ id: 'father-id', role: 'father' })
          .mockResolvedValueOnce({
            id: 'child-id',
            role: 'child',
            firstName: 'Alex',
            lastName: 'Doe',
          }),
      },
      relationship: {
        findMany: jest.fn().mockResolvedValue([
          { fromMember: { role: 'father' } },
        ]),
        create: jest.fn(),
      },
    };
    const service = new FamilyMembersService(
      prisma as unknown as PrismaService,
    );

    await expect(
      service.createRelationship('user-id', {
        fromMemberId: 'father-id',
        toMemberId: 'child-id',
        type: 'parent',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.relationship.create).not.toHaveBeenCalled();
  });

  it('does not allow a child to have two mother role variants', async () => {
    const prisma = {
      familyMember: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ id: 'mother-id', role: 'step_mother' })
          .mockResolvedValueOnce({
            id: 'child-id',
            role: 'child',
            firstName: 'Alex',
            lastName: 'Doe',
          }),
      },
      relationship: {
        findMany: jest.fn().mockResolvedValue([
          { fromMember: { role: 'mother' } },
        ]),
        create: jest.fn(),
      },
    };
    const service = new FamilyMembersService(
      prisma as unknown as PrismaService,
    );

    await expect(
      service.createRelationship('user-id', {
        fromMemberId: 'mother-id',
        toMemberId: 'child-id',
        type: 'parent',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.relationship.create).not.toHaveBeenCalled();
  });

  it('creates a parent relationship when that parent role is available', async () => {
    const relationship = { id: 'relationship-id' };
    const prisma = {
      familyMember: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ id: 'father-id', role: 'father' })
          .mockResolvedValueOnce({
            id: 'child-id',
            role: 'child',
            firstName: 'Alex',
            lastName: 'Doe',
          }),
      },
      relationship: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue(relationship),
      },
    };
    const service = new FamilyMembersService(
      prisma as unknown as PrismaService,
    );

    await expect(
      service.createRelationship('user-id', {
        fromMemberId: 'father-id',
        toMemberId: 'child-id',
        type: 'parent',
      }),
    ).resolves.toEqual(relationship);

    expect(prisma.relationship.create).toHaveBeenCalledWith({
      data: {
        fromMemberId: 'father-id',
        toMemberId: 'child-id',
        type: 'parent',
      },
    });
  });

  it('does not create a relationship with a member outside the user tree', async () => {
    const prisma = {
      familyMember: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ id: 'child-id', role: 'child' }),
      },
      relationship: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
    };
    const service = new FamilyMembersService(
      prisma as unknown as PrismaService,
    );

    await expect(
      service.createRelationship('user-id', {
        fromMemberId: 'foreign-member-id',
        toMemberId: 'child-id',
        type: 'parent',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.relationship.create).not.toHaveBeenCalled();
  });

  it('does not create a non-parent relationship with a foreign member', async () => {
    const prisma = {
      familyMember: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ id: 'member-id', role: 'owner' })
          .mockResolvedValueOnce(null),
      },
      relationship: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
    };
    const service = new FamilyMembersService(
      prisma as unknown as PrismaService,
    );

    await expect(
      service.createRelationship('user-id', {
        fromMemberId: 'member-id',
        toMemberId: 'foreign-member-id',
        type: 'partner',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.familyMember.findFirst).toHaveBeenCalledWith({
      where: { id: 'foreign-member-id', userId: 'user-id' },
      select: { id: true, role: true, firstName: true, lastName: true },
    });
    expect(prisma.relationship.create).not.toHaveBeenCalled();
  });

  it('creates a non-parent relationship when both members belong to the user', async () => {
    const relationship = { id: 'relationship-id' };
    const prisma = {
      familyMember: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ id: 'member-id', role: 'owner' })
          .mockResolvedValueOnce({ id: 'partner-id', role: 'partner' }),
      },
      relationship: {
        create: jest.fn().mockResolvedValue(relationship),
      },
    };
    const service = new FamilyMembersService(
      prisma as unknown as PrismaService,
    );

    await expect(
      service.createRelationship('user-id', {
        fromMemberId: 'member-id',
        toMemberId: 'partner-id',
        type: 'partner',
      }),
    ).resolves.toEqual(relationship);

    expect(prisma.relationship.create).toHaveBeenCalledWith({
      data: {
        fromMemberId: 'member-id',
        toMemberId: 'partner-id',
        type: 'partner',
      },
    });
  });

  it('does not change the role of a member outside the user tree', async () => {
    const prisma = {
      familyMember: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
      },
    };
    const service = new FamilyMembersService(
      prisma as unknown as PrismaService,
    );

    await expect(
      service.assignMemberRole('user-id', 'foreign-member-id', 'father'),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.familyMember.update).not.toHaveBeenCalled();
  });

  it('does not assign the owner role to another member', async () => {
    const prisma = {
      familyMember: {
        findFirst: jest.fn().mockResolvedValue({ id: 'member-id' }),
        update: jest.fn(),
      },
    };
    const service = new FamilyMembersService(prisma as unknown as PrismaService);

    await expect(
      service.assignMemberRole('user-id', 'member-id', 'OWNER'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.familyMember.update).not.toHaveBeenCalled();
  });

  it('rejects a role already assigned to another member', async () => {
    const prisma = {
      familyMember: {
        findFirst: jest.fn()
          .mockResolvedValueOnce({ id: 'member-id' })
          .mockResolvedValueOnce({ id: 'other-id' }),
        update: jest.fn(),
      },
    };
    const service = new FamilyMembersService(prisma as unknown as PrismaService);

    await expect(
      service.assignMemberRole('user-id', 'member-id', 'BROTHER'),
    ).rejects.toThrow('Role already exists');
    expect(prisma.familyMember.update).not.toHaveBeenCalled();
  });

  it('normalizes an available role before assigning it', async () => {
    const updated = { id: 'member-id', role: 'brother' };
    const prisma = {
      familyMember: {
        findFirst: jest.fn()
          .mockResolvedValueOnce({ id: 'member-id' })
          .mockResolvedValueOnce(null),
        update: jest.fn().mockResolvedValue(updated),
      },
    };
    const service = new FamilyMembersService(prisma as unknown as PrismaService);

    await expect(
      service.assignMemberRole('user-id', 'member-id', 'BROTHER'),
    ).resolves.toEqual(updated);
    expect(prisma.familyMember.update).toHaveBeenCalledWith({
      where: { id: 'member-id' },
      data: { role: 'brother' },
    });
  });

  it('allows a member to retain their existing non-owner role', async () => {
    const member = { id: 'member-id', role: 'brother' };
    const prisma = {
      familyMember: {
        findFirst: jest.fn().mockResolvedValue(member),
        update: jest.fn().mockResolvedValue(member),
      },
    };
    const service = new FamilyMembersService(prisma as unknown as PrismaService);

    await expect(
      service.assignMemberRole('user-id', 'member-id', 'brother'),
    ).resolves.toEqual(member);
    expect(prisma.familyMember.update).toHaveBeenCalledTimes(1);
  });
});
