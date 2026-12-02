import { audit, getDb, saveDb, type Db } from '@/lib/mock/db';
import { ApiError, ok, paginate, requirePermission, requireRole, requireUser } from '@/lib/mock/helpers';
import { match } from '@/lib/mock/helpers';
import { addMoney, makeId } from '@/lib/utils';
import type { User } from '@/types';

type Ctx = { db: Db; body: Record<string, unknown>; params: Record<string, string>; query: URLSearchParams; userId: string };

const str = (value: unknown, fallback = '') => typeof value === 'string' ? value : fallback;

function userView(db: Db, user: User) {
  return { ...user, groupsCount: db.memberships.filter((item) => item.userId === user.id).length, lastLogin: user.id === 'u-amina' ? new Date().toISOString() : undefined, verificationStatus: user.emailVerifiedAt ? 'VERIFIED' : 'PENDING' };
}

function adminDashboard(db: Db) {
  const registrations = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setMonth(date.getMonth() - (5 - index));
    return { month: date.toLocaleString('en-NG', { month: 'short' }), count: 4 + ((index * 7) % 13) };
  });
  const revenueByMonth = registrations.map((item, index) => ({ month: item.month, amount: 1000 * (3 + index * 2) }));
  return {
    totalUsers: db.users.length,
    activeUsers: db.users.filter((item) => item.accountStatus === 'ACTIVE').length,
    suspendedUsers: db.users.filter((item) => item.accountStatus === 'SUSPENDED').length,
    totalGroups: db.groups.length,
    activeGroups: db.groups.filter((item) => item.status === 'ACTIVE').length,
    activeRounds: db.rounds.filter((item) => ['ACTIVE', 'IN_PROGRESS', 'AWAITING_DISTRIBUTION'].includes(item.status)).length,
    completedRounds: db.rounds.filter((item) => item.status === 'COMPLETED').length,
    pendingPurchases: db.purchases.filter((item) => item.paymentStatus === 'PENDING').length,
    verifiedRevenue: db.purchases.filter((item) => item.paymentStatus === 'SUCCESSFUL' || item.paymentStatus === 'PAID').reduce((sum, item) => addMoney(sum, item.amount), '0.00'),
    pendingDisputes: db.disputes.filter((item) => item.status === 'OPEN' || item.status === 'UNDER_REVIEW').length,
    registrations,
    groupsCreated: registrations.map((item, index) => ({ month: item.month, count: 2 + ((index * 3) % 7) })),
    revenueByMonth,
    roundStatuses: ['ACTIVE', 'IN_PROGRESS', 'AWAITING_DISTRIBUTION', 'COMPLETED', 'PENDING_PAYMENT'].map((status) => ({ status, count: db.rounds.filter((item) => item.status === status).length })),
    recentActivity: db.auditLogs.slice(0, 8),
  };
}

const adminRoutes: { method: string; pattern: string; permission?: string; handle: (ctx: Ctx) => ReturnType<typeof ok> }[] = [
  { method: 'POST', pattern: '/admin/bootstrap/initial-owner', handle: ({ db }) => {
    if (db.users.some((item) => item.platformRole === 'SUPER_ADMIN')) throw new ApiError(409, 'BOOTSTRAP_DISABLED', 'An initial Super Admin already exists.');
    return ok({ enabled: false }, 'Bootstrap is disabled after initial owner creation.');
  } },
  { method: 'GET', pattern: '/admin/dashboard/overview', permission: 'users.read', handle: ({ db }) => ok(adminDashboard(db)) },
  { method: 'GET', pattern: '/admin/dashboard', permission: 'users.read', handle: ({ db }) => ok(adminDashboard(db)) },
  { method: 'GET', pattern: '/admin/users', permission: 'users.read', handle: ({ db, query }) => {
    const search = (query.get('search') ?? '').toLowerCase();
    let users = db.users.map((item) => userView(db, item));
    if (search) users = users.filter((item) => `${item.fullName} ${item.email} ${item.phoneNumber ?? ''}`.toLowerCase().includes(search));
    const status = query.get('status');
    if (status) users = users.filter((item) => item.accountStatus === status);
    const result = paginate(users, query);
    return ok(result.items, 'Users retrieved successfully', result.meta);
  } },
  { method: 'GET', pattern: '/admin/users/:userId', permission: 'users.read', handle: ({ db, params }) => {
    const user = db.users.find((item) => item.id === params.userId);
    if (!user) throw new ApiError(404, 'NOT_FOUND', 'User not found.');
    return ok(userView(db, user));
  } },
  { method: 'POST', pattern: '/admin/users/:userId/suspend', permission: 'users.manage', handle: ({ db, params, userId, body }) => {
    const user = db.users.find((item) => item.id === params.userId);
    if (!user) throw new ApiError(404, 'NOT_FOUND', 'User not found.');
    if (!str(body.reason).trim()) throw new ApiError(400, 'REASON_REQUIRED', 'A suspension reason is required.');
    user.accountStatus = 'SUSPENDED';
    audit(db, userId, 'USER_SUSPENDED', 'user', user.id, str(body.reason));
    return ok(user, 'Account suspended successfully');
  } },
  { method: 'POST', pattern: '/admin/users/:userId/reactivate', permission: 'users.manage', handle: ({ db, params, userId }) => {
    const user = db.users.find((item) => item.id === params.userId);
    if (!user) throw new ApiError(404, 'NOT_FOUND', 'User not found.');
    user.accountStatus = 'ACTIVE';
    audit(db, userId, 'USER_REACTIVATED', 'user', user.id);
    return ok(user, 'Account reactivated successfully');
  } },
  { method: 'POST', pattern: '/admin/users/:userId/revoke-sessions', permission: 'users.manage', handle: ({ db, params, userId }) => {
    db.sessions = Object.fromEntries(Object.entries(db.sessions).filter(([, session]) => session.userId !== params.userId));
    audit(db, userId, 'SESSIONS_REVOKED', 'user', params.userId);
    return ok({ revoked: true }, 'Active sessions revoked');
  } },
  { method: 'GET', pattern: '/admin/groups', permission: 'groups.read', handle: ({ db, query }) => {
    let groups = db.groups.map((item) => ({ ...item, myRole: item.organiserId === db.users.find((user) => user.id === item.organiserId)?.id ? 'ORGANISER' : 'MEMBER' }));
    const status = query.get('status');
    if (status) groups = groups.filter((item) => item.status === status);
    const result = paginate(groups, query);
    return ok(result.items, 'Groups retrieved successfully', result.meta);
  } },
  { method: 'GET', pattern: '/admin/groups/:groupId', permission: 'groups.read', handle: ({ db, params }) => {
    const group = db.groups.find((item) => item.id === params.groupId);
    if (!group) throw new ApiError(404, 'NOT_FOUND', 'Group not found.');
    return ok({ group, members: db.memberships.filter((item) => item.groupId === group.id), rounds: db.rounds.filter((item) => item.groupId === group.id) });
  } },
  { method: 'POST', pattern: '/admin/groups/:groupId/suspend', permission: 'groups.manage', handle: ({ db, params, userId, body }) => {
    const group = db.groups.find((item) => item.id === params.groupId);
    if (!group) throw new ApiError(404, 'NOT_FOUND', 'Group not found.');
    group.status = 'SUSPENDED';
    audit(db, userId, 'GROUP_SUSPENDED', 'group', group.id, str(body.reason));
    return ok(group, 'Group suspended successfully');
  } },
  { method: 'POST', pattern: '/admin/groups/:groupId/reactivate', permission: 'groups.manage', handle: ({ db, params, userId }) => {
    const group = db.groups.find((item) => item.id === params.groupId);
    if (!group) throw new ApiError(404, 'NOT_FOUND', 'Group not found.');
    group.status = 'ACTIVE';
    audit(db, userId, 'GROUP_REACTIVATED', 'group', group.id);
    return ok(group, 'Group restored successfully');
  } },
  { method: 'GET', pattern: '/admin/rounds', permission: 'rounds.read', handle: ({ db, query }) => {
    const rounds = db.rounds.map((round) => ({ ...round, unresolvedObligations: db.payouts.filter((item) => item.groupRoundId === round.id && ['SENT', 'DISPUTED'].includes(item.status)).length }));
    const result = paginate(rounds, query);
    return ok(result.items, 'Rounds retrieved successfully', result.meta);
  } },
  { method: 'GET', pattern: '/admin/rounds/:roundId', permission: 'rounds.read', handle: ({ db, params }) => {
    const round = db.rounds.find((item) => item.id === params.roundId);
    if (!round) throw new ApiError(404, 'NOT_FOUND', 'Round not found.');
    return ok(round);
  } },
  { method: 'GET', pattern: '/admin/billing/group-purchases', permission: 'billing.read', handle: ({ db, query }) => {
    const purchases = db.purchases.map((item) => ({ ...item, organiserName: db.users.find((user) => user.id === item.purchaserId)?.fullName, groupName: db.groups.find((group) => group.id === item.groupId)?.name }));
    const result = paginate(purchases, query);
    return ok(result.items, 'Purchases retrieved successfully', result.meta);
  } },
  { method: 'GET', pattern: '/admin/billing/group-purchases/:purchaseId', permission: 'billing.read', handle: ({ db, params }) => {
    const purchase = db.purchases.find((item) => item.id === params.purchaseId);
    if (!purchase) throw new ApiError(404, 'NOT_FOUND', 'Purchase not found.');
    return ok(purchase);
  } },
  { method: 'POST', pattern: '/admin/billing/group-purchases/:purchaseId/verify', permission: 'billing.verify', handle: ({ db, params, userId, body }) => {
    const purchase = db.purchases.find((item) => item.id === params.purchaseId);
    if (!purchase) throw new ApiError(404, 'NOT_FOUND', 'Purchase not found.');
    if (!str(body.verificationReference).trim()) throw new ApiError(400, 'REFERENCE_REQUIRED', 'A verification reference is required.');
    purchase.paymentStatus = 'SUCCESSFUL';
    purchase.verificationReference = str(body.verificationReference);
    const round = db.rounds.find((item) => item.id === purchase.groupRoundId);
    if (round) {
      round.status = 'ACTIVE';
      const group = db.groups.find((item) => item.id === round.groupId);
      if (group) group.status = 'ACTIVE';
    }
    audit(db, userId, 'PURCHASE_VERIFIED', 'purchase', purchase.id, str(body.notes));
    return ok(purchase, 'Purchase payment verified');
  } },
  { method: 'POST', pattern: '/admin/billing/group-purchases/:purchaseId/reject', permission: 'billing.verify', handle: ({ db, params, userId, body }) => {
    const purchase = db.purchases.find((item) => item.id === params.purchaseId);
    if (!purchase) throw new ApiError(404, 'NOT_FOUND', 'Purchase not found.');
    purchase.paymentStatus = 'FAILED';
    audit(db, userId, 'PURCHASE_REJECTED', 'purchase', purchase.id, str(body.reason));
    return ok(purchase, 'Purchase payment rejected');
  } },
  { method: 'GET', pattern: '/admin/plans', permission: 'billing.read', handle: ({ db }) => ok(db.plans) },
  { method: 'POST', pattern: '/admin/plans', permission: 'plans.manage', handle: ({ db, userId, body }) => {
    const plan = { id: makeId('plan'), name: str(body.name), code: str(body.code).toUpperCase(), memberLimit: Number(body.memberLimit), price: str(body.price, '0.00'), currency: 'NGN', billingType: 'ONE_TIME' as const, description: str(body.description), isActive: true };
    db.plans.push(plan);
    audit(db, userId, 'PLAN_CREATED', 'plan', plan.id);
    return ok(plan, 'Plan created successfully');
  } },
  { method: 'PATCH', pattern: '/admin/plans/:planId', permission: 'plans.manage', handle: ({ db, params, userId, body }) => {
    const plan = db.plans.find((item) => item.id === params.planId);
    if (!plan) throw new ApiError(404, 'NOT_FOUND', 'Plan not found.');
    if (body.price !== undefined) plan.price = str(body.price);
    if (body.memberLimit !== undefined) plan.memberLimit = Number(body.memberLimit);
    if (body.isActive !== undefined) plan.isActive = Boolean(body.isActive);
    audit(db, userId, 'PLAN_UPDATED', 'plan', plan.id, str(body.reason));
    return ok(plan, 'Plan updated successfully');
  } },
  { method: 'GET', pattern: '/admin/entitlements', permission: 'entitlements.read', handle: ({ db }) => ok(db.entitlements.map((item) => ({ ...item, userName: db.users.find((user) => user.id === item.userId)?.fullName }))) },
  { method: 'GET', pattern: '/admin/financial-oversight', permission: 'financial.read', handle: ({ db }) => ok({
    contributions: db.contributions.filter((item) => item.status !== 'EXPECTED').slice(0, 50),
    payouts: db.payouts.slice(0, 50),
    withdrawals: db.withdrawals.slice(0, 50),
    refunds: db.refunds.slice(0, 50),
    revenue: db.purchases.filter((item) => item.paymentStatus === 'SUCCESSFUL' || item.paymentStatus === 'PAID').reduce((sum, item) => addMoney(sum, item.amount), '0.00'),
  }) },
  { method: 'GET', pattern: '/admin/disputes', permission: 'disputes.read', handle: ({ db, query }) => {
    const result = paginate(db.disputes.map((item) => ({ ...item, payout: db.payouts.find((payout) => payout.id === item.payoutId) })), query);
    return ok(result.items, 'Disputes retrieved successfully', result.meta);
  } },
  { method: 'GET', pattern: '/admin/disputes/:disputeId', permission: 'disputes.read', handle: ({ db, params }) => {
    const dispute = db.disputes.find((item) => item.id === params.disputeId);
    if (!dispute) throw new ApiError(404, 'NOT_FOUND', 'Dispute not found.');
    return ok(dispute);
  } },
  { method: 'POST', pattern: '/admin/disputes/:disputeId/resolve', permission: 'disputes.manage', handle: ({ db, params, userId, body }) => {
    const dispute = db.disputes.find((item) => item.id === params.disputeId);
    if (!dispute) throw new ApiError(404, 'NOT_FOUND', 'Dispute not found.');
    dispute.status = str(body.decision, 'RESOLVED') === 'REJECTED' ? 'REJECTED' : 'RESOLVED';
    dispute.resolutionNotes = str(body.resolutionNotes);
    audit(db, userId, 'DISPUTE_RESOLVED', 'dispute', dispute.id, str(body.resolutionNotes));
    return ok(dispute, 'Dispute resolved successfully');
  } },
  { method: 'POST', pattern: '/admin/disputes/:disputeId/escalate', permission: 'disputes.manage', handle: ({ db, params, userId, body }) => {
    const dispute = db.disputes.find((item) => item.id === params.disputeId);
    if (!dispute) throw new ApiError(404, 'NOT_FOUND', 'Dispute not found.');
    dispute.status = 'UNDER_REVIEW';
    audit(db, userId, 'DISPUTE_ESCALATED', 'dispute', dispute.id, str(body.reason));
    return ok(dispute, 'Dispute escalated for review');
  } },
  { method: 'GET', pattern: '/admin/administrators', permission: 'users.read', handle: ({ db }) => ok(db.users.filter((item) => item.platformRole !== 'USER').map((item) => userView(db, item))) },
  { method: 'POST', pattern: '/admin/administrators/invitations', permission: 'administrators.manage', handle: ({ db, userId, body }) => {
    const role = str(body.platformRole, 'PLATFORM_SUPPORT');
    requireRole(requireUser(db, userId), 'SUPER_ADMIN');
    const id = makeId('admin');
    const admin = { id, firstName: str(body.fullName, 'New').split(' ')[0], lastName: str(body.fullName, 'Administrator').split(' ').slice(1).join(' ') || 'Administrator', fullName: str(body.fullName, 'New Administrator'), email: str(body.email), phoneNumber: '+2348000000000', accountStatus: 'ACTIVE' as const, platformRole: role as User['platformRole'], emailVerifiedAt: null, createdAt: new Date().toISOString() };
    db.users.push(admin);
    db.passwords[id] = 'Admin123!';
    audit(db, userId, 'ADMINISTRATOR_INVITED', 'user', id, role);
    return ok({ ...admin, permissions: body.permissions ?? [] }, 'Administrator invitation sent');
  } },
  { method: 'PATCH', pattern: '/admin/administrators/:adminId/permissions', permission: 'administrators.manage', handle: ({ db, params, userId, body }) => {
    requireRole(requireUser(db, userId), 'SUPER_ADMIN');
    audit(db, userId, 'ADMIN_PERMISSIONS_CHANGED', 'user', params.adminId, JSON.stringify(body.permissions ?? []));
    return ok({ adminId: params.adminId, permissions: body.permissions ?? [] }, 'Permissions updated successfully');
  } },
  { method: 'POST', pattern: '/admin/administrators/:adminId/suspend', permission: 'administrators.manage', handle: ({ db, params, userId }) => {
    const admin = db.users.find((item) => item.id === params.adminId);
    if (!admin) throw new ApiError(404, 'NOT_FOUND', 'Administrator not found.');
    admin.accountStatus = 'SUSPENDED';
    audit(db, userId, 'ADMINISTRATOR_SUSPENDED', 'user', admin.id);
    return ok(admin, 'Administrator suspended');
  } },
  { method: 'POST', pattern: '/admin/administrators/:adminId/revoke-sessions', permission: 'administrators.manage', handle: ({ db, params, userId }) => {
    db.sessions = Object.fromEntries(Object.entries(db.sessions).filter(([, session]) => session.userId !== params.adminId));
    audit(db, userId, 'ADMIN_SESSIONS_REVOKED', 'user', params.adminId);
    return ok({ revoked: true }, 'Sessions revoked');
  } },
  { method: 'GET', pattern: '/admin/reports', permission: 'reports.read', handle: ({ db }) => ok({
    revenue: adminDashboard(db).verifiedRevenue,
    plans: db.plans.map((plan) => ({ name: plan.name, purchases: db.purchases.filter((item) => item.planId === plan.id).length })),
    contributionsByMonth: adminDashboard(db).registrations.map((item, index) => ({ month: item.month, amount: 450000 + index * 180000 })),
    payoutsByMonth: adminDashboard(db).registrations.map((item, index) => ({ month: item.month, amount: 300000 + index * 95000 })),
    disputes: db.disputes.length,
    withdrawals: db.withdrawals.length,
  }) },
  { method: 'GET', pattern: '/admin/audit-logs', permission: 'audit.read', handle: ({ db, query }) => {
    const result = paginate(db.auditLogs, query);
    return ok(result.items, 'Audit logs retrieved successfully', result.meta);
  } },
  { method: 'GET', pattern: '/admin/settings', permission: 'settings.manage', handle: ({ db }) => ok(db.settings) },
  { method: 'PATCH', pattern: '/admin/settings', permission: 'settings.manage', handle: ({ db, userId, body }) => {
    Object.assign(db.settings, body);
    audit(db, userId, 'SETTINGS_UPDATED', 'settings', 'platform');
    return ok(db.settings, 'Platform settings updated');
  } },
];

export function handleAdmin(method: string, path: string, body: Record<string, unknown>, userId: string | null, query: URLSearchParams) {
  const user = requireUser(getDb(), userId);
  for (const route of adminRoutes) {
    if (route.method !== method) continue;
    const params = match(route.pattern, path);
    if (!params) continue;
    if (route.permission) requirePermission(user, route.permission);
    const db = getDb();
    const result = route.handle({ db, body, params, query, userId: user.id });
    saveDb(db);
    return result;
  }
  throw new ApiError(404, 'NOT_FOUND', `No admin endpoint matches ${method} ${path}.`);
}
