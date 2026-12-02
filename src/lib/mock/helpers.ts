import { ROLE_PERMISSIONS } from '@/lib/constants';
import { getDb, type Db, type Membership } from '@/lib/mock/db';
import type { Group, GroupRole, GroupRound, PlatformRole, User } from '@/types';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function ok(data: unknown, message?: string, meta?: Record<string, unknown>) {
  return { data, message, meta };
}

export function match(pattern: string, path: string): Record<string, string> | null {
  const keys: string[] = [];
  const regex = new RegExp(`^${pattern.replace(/:[A-Za-z0-9_]+/g, (part) => { keys.push(part.slice(1)); return '([^/]+)'; })}$`);
  const result = regex.exec(path);
  if (!result) return null;
  return Object.fromEntries(keys.map((key, index) => [key, decodeURIComponent(result[index + 1])]));
}

export function requireUser(db: Db, userId?: string | null): User {
  const user = db.users.find((item) => item.id === userId);
  if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
  if (user.accountStatus !== 'ACTIVE') throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account is not active.');
  return user;
}

export function requireRole(user: User, ...roles: PlatformRole[]) {
  if (!roles.includes(user.platformRole)) throw new ApiError(403, 'FORBIDDEN', 'You are not authorised to perform this action.');
}

export function requirePermission(user: User, permission: string) {
  const permissions = ROLE_PERMISSIONS[user.platformRole] ?? [];
  if (!permissions.includes(permission)) throw new ApiError(403, 'FORBIDDEN', 'You do not have the required platform permission.');
}

export function membershipFor(db: Db, groupId: string, userId: string): Membership | undefined {
  return db.memberships.find((item) => item.groupId === groupId && item.userId === userId);
}

export function groupFor(db: Db, groupId: string, userId: string): Group {
  const group = db.groups.find((item) => item.id === groupId);
  if (!group) throw new ApiError(404, 'NOT_FOUND', 'Group not found.');
  const membership = membershipFor(db, groupId, userId);
  const user = db.users.find((item) => item.id === userId);
  if (!membership && user?.platformRole !== 'SUPER_ADMIN') throw new ApiError(403, 'FORBIDDEN', 'You are not a member of this group.');
  return { ...group, myRole: membership?.role ?? 'MEMBER', membershipStatus: membership?.status ?? 'ACTIVE' };
}

export function requireOrganiser(db: Db, groupId: string, userId: string) {
  const membership = membershipFor(db, groupId, userId);
  if (membership?.role !== 'ORGANISER') throw new ApiError(403, 'FORBIDDEN', 'Only the group organiser can perform this action.');
  return membership;
}

export function roundFor(db: Db, roundId: string, userId: string): GroupRound {
  const round = db.rounds.find((item) => item.id === roundId);
  if (!round) throw new ApiError(404, 'NOT_FOUND', 'Round not found.');
  groupFor(db, round.groupId, userId);
  return round;
}

export function requireRoundOrganiser(db: Db, round: GroupRound, userId: string) {
  requireOrganiser(db, round.groupId, userId);
}

export function paginate<T>(items: T[], searchParams: URLSearchParams) {
  const page = Math.max(1, Number(searchParams.get('page') ?? 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') ?? 20)));
  const total = items.length;
  return {
    items: items.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export function recomputeGroupState(db: Db, groupId: string) {
  const group = db.groups.find((item) => item.id === groupId);
  if (!group) return;
  const activeRound = db.rounds.find((item) => item.groupId === groupId && (item.status === 'ACTIVE' || item.status === 'IN_PROGRESS' || item.status === 'AWAITING_DISTRIBUTION'));
  group.activeRoundId = activeRound?.id ?? null;
  group.activeRoundNumber = activeRound?.roundNumber ?? null;
  group.memberCount = db.memberships.filter((item) => item.groupId === groupId && item.status === 'ACTIVE').length;
  if (group.status === 'DRAFT' && activeRound) group.status = 'ACTIVE';
}

export function currentDb(Userdb?: Db) {
  return Userdb ?? getDb();
}
