import { PrismaClient } from '@prisma/client';
import crypto from 'node:crypto';

type UserRecord = {
  id: string;
  email: string;
  username: string;
  name: string;
  password: string;
  role: string;
  resetPasswordTokenHash: string | null;
  resetPasswordExpiresAt: Date | null;
  createdAt: Date;
};

type MediaRecord = {
  id: string;
  url: string;
  publicId: string | null;
  title: string | null;
  type: string;
  userId: string;
  createdAt: Date;
};

type MessageRecord = {
  id: string;
  content: string;
  userId: string;
  createdAt: Date;
};

type MemberProfileRecord = {
  id: string;
  regNo: string;
  phoneNo: string;
  course: string;
  role: string;
  userId: string;
  updatedAt: Date;
};

type NotificationRecord = {
  id: string;
  title: string;
  message: string;
  createdAt: Date;
};

type AssociationProfileRecord = {
  id: string;
  realName: string | null;
  nickname: string | null;
  firstBorn: string | null;
  lastBorn: string | null;
  mostHandsome: string | null;
  mostBeautiful: string | null;
  sharpGirl: string | null;
  sharpBoy: string | null;
  lifeOfTheParty: string | null;
  theSponsor: string | null;
  bestChineseSpeakers: string | null;
  bestMoment: string | null;
  worstMoment: string | null;
  mostChaotic: string | null;
  treasurersNightmare: string | null;
  updatedAt: Date;
};

function pickFields<T extends Record<string, unknown>>(
  obj: T,
  select?: Record<string, boolean>,
): Record<string, unknown> {
  if (!select) return { ...obj };
  const result: Record<string, unknown> = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled && key in obj) {
      result[key] = obj[key];
    }
  }
  return result;
}

function createMockPrisma(): PrismaClient {
  console.warn('[AI Studio] DATABASE_URL not configured — using in-memory mock database');

  const users: UserRecord[] = [];
  const mediaItems: MediaRecord[] = [];
  const messages: MessageRecord[] = [];
  const memberProfiles: MemberProfileRecord[] = [];
  const notifications: NotificationRecord[] = [];
  const associationProfiles = new Map<string, AssociationProfileRecord>();

  const findUserById = (id: string) => users.find((u) => u.id === id) ?? null;

  const mock = {
    user: {
      findFirst: async (args?: {
        where?: {
          OR?: Array<{ email?: string; username?: string }>;
          resetPasswordTokenHash?: string;
          resetPasswordExpiresAt?: { gt?: Date };
        };
      }) => {
        const where = args?.where;
        if (!where) return users[0] ?? null;
        return (
          users.find((u) => {
            if (where.OR) {
              return where.OR.some(
                (cond) =>
                  (cond.email !== undefined && u.email === cond.email) ||
                  (cond.username !== undefined && u.username === cond.username),
              );
            }
            if (
              where.resetPasswordTokenHash !== undefined &&
              u.resetPasswordTokenHash !== where.resetPasswordTokenHash
            ) {
              return false;
            }
            if (where.resetPasswordExpiresAt?.gt) {
              if (!u.resetPasswordExpiresAt || u.resetPasswordExpiresAt <= where.resetPasswordExpiresAt.gt) {
                return false;
              }
            }
            return true;
          }) ?? null
        );
      },
      findUnique: async (args: {
        where: { id?: string; email?: string; username?: string };
        select?: Record<string, boolean>;
      }) => {
        const found =
          users.find(
            (u) =>
              (args.where.id !== undefined && u.id === args.where.id) ||
              (args.where.email !== undefined && u.email === args.where.email) ||
              (args.where.username !== undefined && u.username === args.where.username),
          ) ?? null;
        if (!found) return null;
        return pickFields(found, args.select);
      },
      findMany: async (args?: { select?: Record<string, boolean> }) => {
        return users.map((u) => pickFields(u, args?.select));
      },
      create: async (args: {
        data: { email: string; username: string; name: string; password: string; role?: string };
      }) => {
        const created: UserRecord = {
          id: crypto.randomUUID(),
          email: args.data.email,
          username: args.data.username,
          name: args.data.name,
          password: args.data.password,
          role: args.data.role ?? 'STUDENT',
          resetPasswordTokenHash: null,
          resetPasswordExpiresAt: null,
          createdAt: new Date(),
        };
        users.push(created);
        return created;
      },
      update: async (args: {
        where: { id: string };
        data: Partial<UserRecord>;
      }) => {
        const idx = users.findIndex((u) => u.id === args.where.id);
        if (idx === -1) throw new Error('User not found');
        const current = users[idx]!;
        const updated: UserRecord = { ...current, ...args.data };
        users[idx] = updated;
        return updated;
      },
    },
    media: {
      findMany: async (args?: {
        include?: { user?: { select?: Record<string, boolean> } };
        orderBy?: { createdAt?: 'asc' | 'desc' };
      }) => {
        const sorted = [...mediaItems].sort((a, b) =>
          args?.orderBy?.createdAt === 'asc'
            ? a.createdAt.getTime() - b.createdAt.getTime()
            : b.createdAt.getTime() - a.createdAt.getTime(),
        );
        return sorted.map((m) => {
          const owner = findUserById(m.userId);
          return {
            ...m,
            ...(args?.include?.user
              ? {
                  user: owner
                    ? pickFields(owner, args.include.user.select)
                    : { username: 'unknown', name: 'Unknown' },
                }
              : {}),
          };
        });
      },
      findUnique: async (args: { where: { id: string } }) => {
        return mediaItems.find((m) => m.id === args.where.id) ?? null;
      },
      create: async (args: {
        data: { url: string; publicId?: string | null; title?: string | null; type?: string; userId: string };
      }) => {
        const created: MediaRecord = {
          id: crypto.randomUUID(),
          url: args.data.url,
          publicId: args.data.publicId ?? null,
          title: args.data.title ?? null,
          type: args.data.type ?? 'IMAGE',
          userId: args.data.userId,
          createdAt: new Date(),
        };
        mediaItems.push(created);
        return created;
      },
      delete: async (args: { where: { id: string } }) => {
        const idx = mediaItems.findIndex((m) => m.id === args.where.id);
        if (idx === -1) throw new Error('Media not found');
        const [removed] = mediaItems.splice(idx, 1);
        return removed!;
      },
    },
    message: {
      findMany: async (args?: {
        take?: number;
        orderBy?: { createdAt?: 'asc' | 'desc' };
        include?: { user?: { select?: Record<string, boolean> } };
      }) => {
        const sorted = [...messages].sort((a, b) =>
          args?.orderBy?.createdAt === 'desc'
            ? b.createdAt.getTime() - a.createdAt.getTime()
            : a.createdAt.getTime() - b.createdAt.getTime(),
        );
        const sliced = args?.take ? sorted.slice(-args.take) : sorted;
        return sliced.map((msg) => {
          const owner = findUserById(msg.userId);
          return {
            ...msg,
            ...(args?.include?.user
              ? {
                  user: owner
                    ? pickFields(owner, args.include.user.select)
                    : { username: 'unknown', name: 'Unknown' },
                }
              : {}),
          };
        });
      },
      create: async (args: {
        data: { content: string; userId: string };
        include?: { user?: { select?: Record<string, boolean> } };
      }) => {
        const created: MessageRecord = {
          id: crypto.randomUUID(),
          content: args.data.content,
          userId: args.data.userId,
          createdAt: new Date(),
        };
        messages.push(created);
        const owner = findUserById(created.userId);
        return {
          ...created,
          ...(args.include?.user
            ? {
                user: owner
                  ? pickFields(owner, args.include.user.select)
                  : { username: 'unknown', name: 'Unknown' },
              }
            : {}),
        };
      },
    },
    memberProfile: {
      findMany: async (args?: {
        include?: { user?: { select?: Record<string, boolean> } };
        orderBy?: { role?: 'asc' | 'desc' };
      }) => {
        const sorted = [...memberProfiles].sort((a, b) =>
          args?.orderBy?.role === 'desc'
            ? b.role.localeCompare(a.role)
            : a.role.localeCompare(b.role),
        );
        return sorted.map((p) => {
          const owner = findUserById(p.userId);
          return {
            ...p,
            ...(args?.include?.user
              ? {
                  user: owner
                    ? pickFields(owner, args.include.user.select)
                    : { name: 'Unknown', email: '' },
                }
              : {}),
          };
        });
      },
      findUnique: async (args: { where: { id?: string; userId?: string; regNo?: string } }) => {
        return (
          memberProfiles.find(
            (p) =>
              (args.where.id !== undefined && p.id === args.where.id) ||
              (args.where.userId !== undefined && p.userId === args.where.userId) ||
              (args.where.regNo !== undefined && p.regNo === args.where.regNo),
          ) ?? null
        );
      },
      create: async (args: {
        data: { regNo: string; phoneNo: string; course: string; role?: string; userId: string };
      }) => {
        if (memberProfiles.some((p) => p.regNo === args.data.regNo)) {
          throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
        }
        const created: MemberProfileRecord = {
          id: crypto.randomUUID(),
          regNo: args.data.regNo,
          phoneNo: args.data.phoneNo,
          course: args.data.course,
          role: args.data.role ?? 'Member',
          userId: args.data.userId,
          updatedAt: new Date(),
        };
        memberProfiles.push(created);
        return created;
      },
      update: async (args: {
        where: { id: string };
        data: Partial<MemberProfileRecord>;
        include?: { user?: { select?: Record<string, boolean> } };
      }) => {
        const idx = memberProfiles.findIndex((p) => p.id === args.where.id);
        if (idx === -1) throw new Error('Profile not found');
        if (
          args.data.regNo &&
          memberProfiles.some((p) => p.regNo === args.data.regNo && p.id !== args.where.id)
        ) {
          throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
        }
        const current = memberProfiles[idx]!;
        const updated: MemberProfileRecord = {
          ...current,
          ...args.data,
          updatedAt: new Date(),
        };
        memberProfiles[idx] = updated;
        const owner = findUserById(updated.userId);
        return {
          ...updated,
          ...(args.include?.user
            ? {
                user: owner ? pickFields(owner, args.include.user.select) : { name: 'Unknown' },
              }
            : {}),
        };
      },
    },
    notification: {
      findMany: async (args?: { orderBy?: { createdAt?: 'asc' | 'desc' } }) => {
        return [...notifications].sort((a, b) =>
          args?.orderBy?.createdAt === 'asc'
            ? a.createdAt.getTime() - b.createdAt.getTime()
            : b.createdAt.getTime() - a.createdAt.getTime(),
        );
      },
      create: async (args: { data: { title: string; message: string } }) => {
        const created: NotificationRecord = {
          id: crypto.randomUUID(),
          title: args.data.title,
          message: args.data.message,
          createdAt: new Date(),
        };
        notifications.push(created);
        return created;
      },
    },
    associationProfile: {
      findUnique: async (args: { where: { id: string } }) => {
        return associationProfiles.get(args.where.id) ?? null;
      },
      create: async (args: { data: Partial<AssociationProfileRecord> & { id?: string } }) => {
        const id = args.data.id ?? 'main-profile';
        const created: AssociationProfileRecord = {
          id,
          realName: args.data.realName ?? null,
          nickname: args.data.nickname ?? null,
          firstBorn: args.data.firstBorn ?? null,
          lastBorn: args.data.lastBorn ?? null,
          mostHandsome: args.data.mostHandsome ?? null,
          mostBeautiful: args.data.mostBeautiful ?? null,
          sharpGirl: args.data.sharpGirl ?? null,
          sharpBoy: args.data.sharpBoy ?? null,
          lifeOfTheParty: args.data.lifeOfTheParty ?? null,
          theSponsor: args.data.theSponsor ?? null,
          bestChineseSpeakers: args.data.bestChineseSpeakers ?? null,
          bestMoment: args.data.bestMoment ?? null,
          worstMoment: args.data.worstMoment ?? null,
          mostChaotic: args.data.mostChaotic ?? null,
          treasurersNightmare: args.data.treasurersNightmare ?? null,
          updatedAt: new Date(),
        };
        associationProfiles.set(id, created);
        return created;
      },
      upsert: async (args: {
        where: { id: string };
        update: Partial<AssociationProfileRecord>;
        create: Partial<AssociationProfileRecord> & { id: string };
      }) => {
        const existing = associationProfiles.get(args.where.id);
        if (existing) {
          const updated: AssociationProfileRecord = {
            ...existing,
            ...args.update,
            updatedAt: new Date(),
          };
          associationProfiles.set(args.where.id, updated);
          return updated;
        }
        return mock.associationProfile.create({ data: args.create });
      },
    },
    $disconnect: async () => {},
  };

  return mock as unknown as PrismaClient;
}

let prisma: PrismaClient;
if (process.env.DATABASE_URL) {
  try {
    prisma = new PrismaClient();
  } catch {
    prisma = createMockPrisma();
  }
} else {
  prisma = createMockPrisma();
}

export { prisma };