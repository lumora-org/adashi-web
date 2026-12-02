import { audit, getDb, notify, saveDb, type Db, type Membership } from '@/lib/mock/db';
import { ApiError, groupFor, match, membershipFor, ok, paginate, recomputeGroupState, requireOrganiser, requireRole, requireRoundOrganiser, requireUser, roundFor } from '@/lib/mock/helpers';
import { handleAdmin } from '@/lib/mock/admin';
import { addMoney, groupCode, makeId, subtractMoney } from '@/lib/utils';
import { frequencyToDays, isConfirmed } from '@/lib/utils';
import type { Contribution, Group, GroupRound, Payout, RoundMember } from '@/types';

type Ctx = { db: Db; userId: string | null; body: Record<string, unknown>; params: Record<string, string>; query: URLSearchParams };
type Route = { method: string; pattern: string; public?: boolean; handle: (ctx: Ctx) => ReturnType<typeof ok> };

const str = (value: unknown, fallback = '') => typeof value === 'string' ? value : fallback;
const num = (value: unknown, fallback = 0) => Number(value ?? fallback) || fallback;

function roundMembersFor(db: Db, round: GroupRound): RoundMember[] {
  return db.memberships
    .filter((item) => item.groupId === round.groupId && (item.status === 'ACTIVE' || item.status === 'WITHDRAWAL_PENDING'))
    .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
    .map((item, index) => {
      const existing = round.members?.find((member) => member.membershipId === item.id);
      const user = db.users.find((candidate) => candidate.id === item.userId);
      return existing ?? {
        id: makeId('rm'), userId: item.userId, membershipId: item.id, name: user?.fullName ?? 'Member',
        payoutPosition: index + 1, agreedContributionAmount: round.contributionAmount ?? '0.00',
        participationStatus: 'ACTIVE', eligibleForDistribution: true,
      };
    });
}

function generateCycles(db: Db, round: GroupRound) {
  const members = round.members.length ? round.members : roundMembersFor(db, round);
  db.cycles = db.cycles.filter((item) => item.groupRoundId !== round.id);
  const start = new Date(round.startDate);
  members.forEach((member, index) => {
    const cycleStart = new Date(start.getTime() + index * frequencyToDays(round.contributionFrequency) * 86_400_000);
    const cycleEnd = new Date(cycleStart.getTime() + frequencyToDays(round.contributionFrequency) * 86_400_000);
    const payout = db.payouts.find((item) => item.groupRoundId === round.id && item.contributionCycleId);
    void payout;
    db.cycles.push({
      id: makeId('c'), groupRoundId: round.id, cycleNumber: index + 1,
      beneficiaryRoundMemberId: member.id, beneficiaryName: member.name,
      dueDate: cycleStart.toISOString().slice(0, 10), cycleStartDate: cycleStart.toISOString().slice(0, 10),
      cycleEndDate: cycleEnd.toISOString().slice(0, 10), status: index === 0 ? 'OPEN' : 'UPCOMING',
    });
  });
}

function verifiedTotal(db: Db, roundId: string) {
  return db.contributions.filter((item) => item.groupRoundId === roundId && item.status === 'VERIFIED').reduce((sum, item) => addMoney(sum, item.amount), '0.00');
}

function createReceipt(db: Db, payout: Payout) {
  const next = db.payouts.filter((item) => item.receipt).length + db.purchases.length;
  const number = `ADS-PAY-2026-${String(next + 1).padStart(6, '0')}`;
  payout.receipt = { id: makeId('rec'), receiptNumber: number, status: 'AVAILABLE', generatedAt: new Date().toISOString(), currentStatus: payout.status };
}

function summaryForGroup(db: Db, groupId: string, roundId?: string) {
  const round = roundId ? db.rounds.find((item) => item.id === roundId) : db.rounds.find((item) => item.groupId === groupId && ['ACTIVE', 'IN_PROGRESS', 'AWAITING_DISTRIBUTION'].includes(item.status)) ?? db.rounds.find((item) => item.groupId === groupId);
  const roundIdValue = round?.id;
  const contributions = db.contributions.filter((item) => item.groupId === groupId && (!roundIdValue || item.groupRoundId === roundIdValue));
  const payouts = db.payouts.filter((item) => item.groupId === groupId && (!roundIdValue || item.groupRoundId === roundIdValue));
  const withdrawals = db.withdrawals.filter((item) => item.groupId === groupId && (!roundIdValue || item.groupRoundId === roundIdValue));
  const totalExpected = round?.groupType === 'ROTATIONAL'
    ? (round.members.length * Number(round.contributionAmount)).toFixed(2)
    : contributions.filter((item) => item.status === 'EXPECTED').reduce((sum, item) => addMoney(sum, item.amount), '0.00');
  const totalVerified = contributions.filter((item) => item.status === 'VERIFIED').reduce((sum, item) => addMoney(sum, item.amount), '0.00');
  const totalReported = contributions.filter((item) => item.status === 'REPORTED').reduce((sum, item) => addMoney(sum, item.amount), '0.00');
  const expectedCount = Math.max(0, (round?.members.length ?? 0) * Math.max(1, db.cycles.filter((item) => item.groupRoundId === roundIdValue).length) - contributions.filter((item) => item.status === 'VERIFIED').length);
  return {
    currency: 'NGN', totalExpected, totalVerified, totalReported,
    totalOutstanding: round?.groupType === 'ROTATIONAL' ? (Number(totalExpected) * expectedCount / Math.max(1, (round?.members.length ?? 1) * Math.max(1, db.cycles.filter((item) => item.groupRoundId === roundIdValue).length))).toFixed(2) : '0.00',
    totalPayouts: payouts.reduce((sum, item) => addMoney(sum, item.amount), '0.00'),
    confirmedPayouts: payouts.filter((item) => isConfirmed(item.status)).reduce((sum, item) => addMoney(sum, item.amount), '0.00'),
    awaitingConfirmation: payouts.filter((item) => item.status === 'SENT').length,
    disputedPayouts: payouts.filter((item) => item.status === 'DISPUTED').length,
    pendingWithdrawals: withdrawals.filter((item) => item.status === 'PENDING').length,
    refundObligations: withdrawals.filter((item) => item.status === 'APPROVED' || item.status === 'SETTLEMENT_PENDING').reduce((sum, item) => addMoney(sum, item.approvedRefundAmount ?? item.proposedRefundAmount), '0.00'),
    roundStatus: round?.status,
  };
}

function mySummaryFor(db: Db, userId: string, roundId?: string) {
  const contributions = db.contributions.filter((item) => item.memberId === userId && (!roundId || item.groupRoundId === roundId));
  const payouts = db.payouts.filter((item) => item.beneficiaryId === userId && (!roundId || item.groupRoundId === roundId));
  const round = db.rounds.find((item) => item.id === roundId);
  const paid = payouts.filter((item) => isConfirmed(item.status)).reduce((sum, item) => addMoney(sum, item.amount), '0.00');
  return {
    currency: 'NGN',
    verifiedContributions: contributions.filter((item) => item.status === 'VERIFIED').reduce((sum, item) => addMoney(sum, item.amount), '0.00'),
    verifiedContributionCount: contributions.filter((item) => item.status === 'VERIFIED').length,
    pendingContributions: contributions.filter((item) => item.status === 'REPORTED').reduce((sum, item) => addMoney(sum, item.amount), '0.00'),
    rejectedContributions: contributions.filter((item) => item.status === 'REJECTED').reduce((sum, item) => addMoney(sum, item.amount), '0.00'),
    outstandingContributions: contributions.filter((item) => item.status === 'EXPECTED' || item.status === 'OVERDUE').reduce((sum, item) => addMoney(sum, item.amount), '0.00'),
    amountReceived: paid,
    expectedPayout: round?.groupType === 'TARGET_BASED' ? '0.00' : round?.contributionAmount ?? '0.00',
  };
}

const routes: Route[] = [
  // ---------------------------------------------------------------- AUTH
  { method: 'POST', pattern: '/auth/register', public: true, handle: ({ db, body }) => {
    const email = str(body.email).toLowerCase().trim();
    if (db.users.some((item) => item.email.toLowerCase() === email)) throw new ApiError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    const id = makeId('u');
    const user = {
      id, firstName: str(body.firstName), lastName: str(body.lastName), fullName: `${str(body.firstName)} ${str(body.lastName)}`,
      email, phoneNumber: str(body.phoneNumber), accountStatus: 'ACTIVE' as const, platformRole: 'USER' as const,
      emailVerifiedAt: null, createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    db.passwords[id] = str(body.password);
    db.entitlements.push({ userId: id, entitlementType: 'FREE_STARTER', status: 'AVAILABLE', memberLimit: 10, usedAt: null });
    audit(db, id, 'USER_REGISTERED', 'user', id);
    return ok({ user, freeStarterEntitlement: { status: 'AVAILABLE', memberLimit: 10 } }, 'Account created successfully');
  } },
  { method: 'POST', pattern: '/auth/login', public: true, handle: ({ db, body }) => {
    const email = str(body.email).toLowerCase().trim();
    const user = db.users.find((item) => item.email.toLowerCase() === email);
    if (!user || db.passwords[user.id] !== str(body.password)) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
    if (user.accountStatus !== 'ACTIVE') throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended.');
    const token = `mock.${makeId('token')}`;
    db.sessions[token] = { userId: user.id, expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString() };
    audit(db, user.id, 'LOGIN_SUCCESS', 'session', token);
    return ok({ user, accessToken: token, expiresIn: 900 }, 'Login successful');
  } },
  { method: 'POST', pattern: '/auth/refresh', public: true, handle: ({ db, userId }) => {
    const user = requireUser(db, userId);
    return ok({ accessToken: `mock.${makeId('token')}`, expiresIn: 900, user }, 'Session refreshed successfully');
  } },
  { method: 'POST', pattern: '/auth/logout', handle: ({ db, userId }) => {
    requireUser(db, userId);
    return ok({ loggedOut: true }, 'Logged out successfully');
  } },
  { method: 'POST', pattern: '/auth/forgot-password', public: true, handle: () => ok({ accepted: true }, 'If an account exists, a reset link has been sent.') },
  { method: 'POST', pattern: '/auth/reset-password', public: true, handle: ({ body }) => {
    if (!str(body.newPassword) || str(body.newPassword).length < 8) throw new ApiError(400, 'INVALID_PASSWORD', 'Use at least 8 characters.');
    return ok({ reset: true }, 'Password reset successfully. Please sign in.');
  } },
  { method: 'GET', pattern: '/auth/me', handle: ({ db, userId }) => ok(requireUser(db, userId)) },
  { method: 'GET', pattern: '/users/me', handle: ({ db, userId }) => ok(requireUser(db, userId)) },
  { method: 'PATCH', pattern: '/users/me', handle: ({ db, userId, body }) => {
    const user = requireUser(db, userId);
    if (str(body.firstName)) user.firstName = str(body.firstName);
    if (str(body.lastName)) user.lastName = str(body.lastName);
    user.fullName = `${user.firstName} ${user.lastName}`;
    if (str(body.phoneNumber)) user.phoneNumber = str(body.phoneNumber);
    return ok(user, 'Profile updated successfully');
  } },
  { method: 'PATCH', pattern: '/users/me/password', handle: ({ db, userId, body }) => {
    requireUser(db, userId);
    if (str(body.newPassword).length < 8) throw new ApiError(400, 'INVALID_PASSWORD', 'Use at least 8 characters.');
    db.passwords[userId!] = str(body.newPassword);
    audit(db, userId!, 'PASSWORD_CHANGED', 'user', userId!);
    return ok({ changed: true }, 'Password changed successfully');
  } },

  // ---------------------------------------------------------------- PLANS & ENTITLEMENTS
  { method: 'GET', pattern: '/plans', public: true, handle: ({ db }) => ok(db.plans.filter((item) => item.isActive)) },
  { method: 'GET', pattern: '/entitlements/me', handle: ({ db, userId }) => {
    requireUser(db, userId);
    const entitlement = db.entitlements.find((item) => item.userId === userId);
    return ok(entitlement ?? { userId, entitlementType: 'FREE_STARTER', status: 'USED', memberLimit: 10, usedAt: new Date().toISOString() });
  } },
  { method: 'POST', pattern: '/entitlements/reserve', handle: ({ db, userId, body }) => {
    requireUser(db, userId);
    const entitlement = db.entitlements.find((item) => item.userId === userId);
    if (!entitlement || entitlement.status === 'USED') throw new ApiError(409, 'FREE_ENTITLEMENT_ALREADY_USED', 'You have already used your free Starter access.');
    const round = db.rounds.find((item) => item.id === str(body.groupRoundId));
    if (round) requireOrganiser(db, round.groupId, userId!);
    const reservationId = makeId('res');
    entitlement.status = 'RESERVED';
    entitlement.reservationId = reservationId;
    entitlement.reservedAt = new Date().toISOString();
    return ok({ entitlementId: entitlement.userId, reservationId, groupRoundId: str(body.groupRoundId), status: 'RESERVED', memberLimit: 10 }, 'Free Starter access reserved successfully');
  } },
  { method: 'POST', pattern: '/entitlements/activate', handle: ({ db, userId, body }) => {
    requireUser(db, userId);
    const entitlement = db.entitlements.find((item) => item.userId === userId);
    if (!entitlement || entitlement.status === 'USED') throw new ApiError(409, 'FREE_ENTITLEMENT_ALREADY_USED', 'You have already used your free Starter access.');
    const roundId = str(body.groupRoundId) || str(body.reservationId);
    const round = db.rounds.find((item) => item.id === roundId) ?? db.rounds.find((item) => item.id === entitlement.reservationId);
    if (!round) throw new ApiError(404, 'NOT_FOUND', 'The round to activate was not found.');
    requireOrganiser(db, round.groupId, userId!);
    if (round.members.length > 10) throw new ApiError(422, 'GROUP_MEMBER_LIMIT_EXCEEDED', 'Free Starter supports up to 10 members.');
    entitlement.status = 'USED';
    entitlement.usedAt = new Date().toISOString();
    round.status = 'ACTIVE';
    const group = db.groups.find((item) => item.id === round.groupId);
    if (group) { group.status = 'ACTIVE'; recomputeGroupState(db, group.id); }
    audit(db, userId!, 'FREE_ENTITLEMENT_CONSUMED', 'round', round.id, 'Free Starter activation');
    return ok({ groupRoundId: round.id, entitlementStatus: 'USED', roundStatus: 'ACTIVE', memberLimit: 10 }, 'Your free Starter group round has been activated');
  } },

  // ---------------------------------------------------------------- GROUPS
  { method: 'POST', pattern: '/groups', handle: ({ db, userId, body }) => {
    requireUser(db, userId);
    const groupType = str(body.groupType, 'ROTATIONAL') as Group['groupType'];
    const groupId = makeId('g');
    const roundId = makeId('r');
    const group: Group = {
      id: groupId, name: str(body.name), description: str(body.description), organiserId: userId!, organiserName: requireUser(db, userId).fullName,
      groupCode: groupCode(), groupType, collectionMethod: (str(body.collectionMethod) || 'ORGANISER') as Group['collectionMethod'],
      status: 'DRAFT', myRole: 'ORGANISER', membershipStatus: 'ACTIVE', memberCount: 1,
      memberLimit: num(body.memberLimit, 10), createdAt: new Date().toISOString(), activeRoundId: null, activeRoundNumber: null,
    };
    db.groups.push(group);
    db.memberships.push({ id: makeId('m'), groupId, userId: userId!, role: 'ORGANISER', status: 'ACTIVE', joinedAt: new Date().toISOString() });
    const round: GroupRound = {
      id: roundId, groupId, groupName: group.name, roundNumber: 1, groupType,
      contributionAmount: str(body.contributionAmount, '0.00'), contributionFrequency: (str(body.contributionFrequency, 'MONTHLY') || 'MONTHLY') as GroupRound['contributionFrequency'],
      startDate: str(body.startDate, new Date().toISOString().slice(0, 10)), expectedEndDate: str(body.expectedEndDate) || undefined,
      targetAmount: str(body.targetAmount, '0.00'), targetDeadline: str(body.targetDeadline) || undefined,
      allowVariableContributions: Boolean(body.allowVariableContributions), status: 'DRAFT', memberCount: 1,
      planName: 'Starter', createdAt: new Date().toISOString(), members: [],
    };
    db.rounds.push(round);
    round.members = roundMembersFor(db, round);
    if (groupType === 'ROTATIONAL') generateCycles(db, round);
    const activation = str(body.activation, 'FREE');
    let purchase: unknown = null;
    if (activation === 'FREE') {
      const entitlement = db.entitlements.find((item) => item.userId === userId);
      if (!entitlement || entitlement.status === 'USED') throw new ApiError(409, 'FREE_ENTITLEMENT_ALREADY_USED', 'You have already used your free Starter access.');
      entitlement.status = 'USED';
      entitlement.usedAt = new Date().toISOString();
      round.status = 'ACTIVE';
      group.status = 'ACTIVE';
      audit(db, userId!, 'FREE_ENTITLEMENT_CONSUMED', 'round', round.id, 'Free Starter activation during group setup');
    } else {
      const plan = db.plans.find((item) => item.id === str(body.planId)) ?? db.plans[0];
      const purchaseId = makeId('pur');
      purchase = { id: purchaseId, groupId, groupRoundId: roundId, purchaserId: userId!, planId: plan.id, planName: plan.name, purchaseType: 'NEW_ROUND', amount: plan.price, currency: 'NGN', paymentStatus: 'PENDING' as const, paymentReference: `ADASHI-${Date.now()}`, provider: 'MANUAL', createdAt: new Date().toISOString() };
      db.purchases.push(purchase as never);
      round.status = 'PENDING_PAYMENT';
      group.status = 'PENDING_PAYMENT';
    }
    recomputeGroupState(db, groupId);
    audit(db, userId!, 'GROUP_CREATED', 'group', groupId);
    return ok({ ...group, purchase, roundId }, 'Group created successfully');
  } },
  { method: 'GET', pattern: '/groups', handle: ({ db, userId, query }) => {
    requireUser(db, userId);
    const groups = db.groups.filter((item) => db.memberships.some((membership) => membership.groupId === item.id && membership.userId === userId))
      .map((item) => groupFor(db, item.id, userId!));
    const filter = query.get('filter');
    const filtered = filter === 'ORGANISER' ? groups.filter((item) => item.myRole === 'ORGANISER')
      : filter === 'MEMBER' ? groups.filter((item) => item.myRole === 'MEMBER')
      : filter === 'ACTIVE' ? groups.filter((item) => item.status === 'ACTIVE')
      : filter === 'COMPLETED' ? groups.filter((item) => item.status === 'COMPLETED') : groups;
    const result = paginate(filtered, query);
    return ok(result.items, 'Groups retrieved successfully', result.meta);
  } },
  { method: 'POST', pattern: '/groups/join', handle: ({ db, userId, body }) => {
    const user = requireUser(db, userId);
    const group = db.groups.find((item) => item.groupCode.toUpperCase() === str(body.groupCode).toUpperCase().trim());
    if (!group) throw new ApiError(404, 'NOT_FOUND', 'No group found with that code.');
    if (membershipFor(db, group.id, user.id)) throw new ApiError(409, 'ALREADY_MEMBER', 'You are already a member of this group.');
    if (group.status === 'CLOSED' || group.status === 'COMPLETED') throw new ApiError(422, 'GROUP_NOT_JOINABLE', 'This group is not accepting new members.');
    if (db.memberships.filter((item) => item.groupId === group.id && item.status === 'ACTIVE').length >= group.memberLimit) throw new ApiError(422, 'GROUP_MEMBER_LIMIT_EXCEEDED', 'This group has reached its member limit.');
    db.memberships.push({ id: makeId('m'), groupId: group.id, userId: user.id, role: 'MEMBER', status: 'ACTIVE', joinedAt: new Date().toISOString() });
    const round = db.rounds.find((item) => item.id === group.activeRoundId);
    if (round) round.members = roundMembersFor(db, round);
    recomputeGroupState(db, group.id);
    notify(db, group.organiserId, 'New member joined', `${user.fullName} joined ${group.name}.`, 'GROUP', 'group', group.id);
    return ok(groupFor(db, group.id, user.id), 'You have joined the group successfully');
  } },
  { method: 'GET', pattern: '/groups/:groupId', handle: ({ db, userId, params }) => ok(groupFor(db, params.groupId, userId!)) },
  { method: 'PATCH', pattern: '/groups/:groupId', handle: ({ db, userId, params, body }) => {
    requireOrganiser(db, params.groupId, userId!);
    const group = groupFor(db, params.groupId, userId!);
    if (str(body.name)) group.name = str(body.name);
    if (body.description !== undefined) group.description = str(body.description);
    if (body.collectionMethod) group.collectionMethod = str(body.collectionMethod) as Group['collectionMethod'];
    const stored = db.groups.find((item) => item.id === group.id)!;
    Object.assign(stored, group);
    audit(db, userId!, 'GROUP_UPDATED', 'group', group.id);
    return ok(group, 'Group details updated successfully');
  } },
  { method: 'POST', pattern: '/groups/:groupId/close', handle: ({ db, userId, params }) => {
    requireOrganiser(db, params.groupId, userId!);
    const group = db.groups.find((item) => item.id === params.groupId)!;
    if (db.payouts.some((item) => item.groupId === group.id && (item.status === 'SENT' || item.status === 'DISPUTED'))) throw new ApiError(422, 'OUTSTANDING_OBLIGATIONS', 'Resolve outstanding payouts before closing this group.');
    group.status = 'CLOSED';
    audit(db, userId!, 'GROUP_CLOSED', 'group', group.id);
    return ok(group, 'Group closed successfully');
  } },
  { method: 'GET', pattern: '/groups/:groupId/members', handle: ({ db, userId, params, query }) => {
    groupFor(db, params.groupId, userId!);
    const members = db.memberships.filter((item) => item.groupId === params.groupId).map((item) => {
      const memberUser = db.users.find((candidate) => candidate.id === item.userId);
      const round = db.rounds.find((candidate) => candidate.id === db.groups.find((candidateGroup) => candidateGroup.id === params.groupId)?.activeRoundId);
      const roundMember = round?.members.find((candidate) => candidate.membershipId === item.id);
      return {
        ...item, name: memberUser?.fullName ?? 'Member', email: memberUser?.email, phoneNumber: memberUser?.phoneNumber,
        participationStatus: roundMember?.participationStatus ?? item.status,
        totalVerifiedContributions: db.contributions.filter((contribution) => contribution.groupId === params.groupId && contribution.memberId === item.userId && contribution.status === 'VERIFIED').reduce((sum, contribution) => addMoney(sum, contribution.amount), '0.00'),
        payoutPosition: roundMember?.payoutPosition,
      };
    });
    const result = paginate(members, query);
    return ok(result.items, 'Members retrieved successfully', result.meta);
  } },
  { method: 'POST', pattern: '/groups/:groupId/members/invite', handle: ({ db, userId, params, body }) => {
    requireOrganiser(db, params.groupId, userId!);
    const group = db.groups.find((item) => item.id === params.groupId)!;
    const email = str(body.email).toLowerCase().trim();
    const phone = str(body.phoneNumber).trim();
    const invitee = db.users.find((item) => (email && item.email.toLowerCase() === email) || (phone && item.phoneNumber === phone));
    if (invitee && membershipFor(db, group.id, invitee.id)) throw new ApiError(409, 'ALREADY_MEMBER', 'This person is already a member of the group.');
    if (db.memberships.filter((item) => item.groupId === group.id && item.status === 'ACTIVE').length >= group.memberLimit) throw new ApiError(422, 'GROUP_MEMBER_LIMIT_EXCEEDED', 'Upgrade your plan before inviting more members.');
    if (invitee) {
      db.memberships.push({ id: makeId('m'), groupId: group.id, userId: invitee.id, role: 'MEMBER', status: 'ACTIVE', joinedAt: new Date().toISOString(), invitedBy: userId! });
      notify(db, invitee.id, 'Group invitation accepted', `You have been added to ${group.name}.`, 'GROUP', 'group', group.id);
    }
    const round = db.rounds.find((item) => item.id === group.activeRoundId);
    if (round && invitee) round.members = roundMembersFor(db, round);
    recomputeGroupState(db, group.id);
    audit(db, userId!, 'MEMBER_INVITED', 'group', group.id, email || phone);
    return ok({ invitationId: makeId('inv'), status: 'INVITED', added: Boolean(invitee) }, 'Invitation sent successfully');
  } },
  { method: 'POST', pattern: '/groups/:groupId/members/:membershipId/remove', handle: ({ db, userId, params }) => {
    requireOrganiser(db, params.groupId, userId!);
    const membership = db.memberships.find((item) => item.id === params.membershipId && item.groupId === params.groupId);
    if (!membership) throw new ApiError(404, 'NOT_FOUND', 'Membership not found.');
    if (db.contributions.some((item) => item.groupId === params.groupId && item.memberId === membership.userId && item.status === 'VERIFIED')) throw new ApiError(422, 'OUTSTANDING_OBLIGATIONS', 'Use the withdrawal settlement process for a member with verified contributions.');
    membership.status = 'REMOVED';
    audit(db, userId!, 'MEMBER_REMOVED', 'membership', membership.id);
    return ok(membership, 'Member removed successfully');
  } },
  { method: 'POST', pattern: '/groups/invitations/:invitationId/accept', handle: ({ db, userId, params }) => ok({ invitationId: params.invitationId, status: 'ACCEPTED' }, 'Invitation accepted successfully') },
  { method: 'POST', pattern: '/groups/invitations/:invitationId/reject', handle: ({ db, userId, params }) => ok({ invitationId: params.invitationId, status: 'DECLINED' }, 'Invitation declined') },

  // ---------------------------------------------------------------- ROUNDS
  { method: 'POST', pattern: '/groups/:groupId/rounds', handle: ({ db, userId, params, body }) => {
    requireOrganiser(db, params.groupId, userId!);
    const group = db.groups.find((item) => item.id === params.groupId)!;
    if (db.rounds.some((item) => item.groupId === group.id && ['ACTIVE', 'IN_PROGRESS', 'AWAITING_DISTRIBUTION', 'PENDING_PAYMENT'].includes(item.status))) throw new ApiError(409, 'ROUND_ALREADY_ACTIVE', 'Finish the current round before starting a new one.');
    const round: GroupRound = {
      id: makeId('r'), groupId: group.id, groupName: group.name, roundNumber: db.rounds.filter((item) => item.groupId === group.id).length + 1,
      groupType: str(body.groupType, group.groupType) as GroupRound['groupType'],
      contributionAmount: str(body.contributionAmount, '0.00'), contributionFrequency: str(body.contributionFrequency, 'MONTHLY') as GroupRound['contributionFrequency'],
      startDate: str(body.startDate, new Date().toISOString().slice(0, 10)), expectedEndDate: str(body.expectedEndDate) || undefined,
      targetAmount: str(body.targetAmount, '0.00'), targetDeadline: str(body.targetDeadline) || undefined,
      allowVariableContributions: Boolean(body.allowVariableContributions), status: 'DRAFT', memberCount: group.memberCount,
      planName: 'Starter', createdAt: new Date().toISOString(), members: [],
    };
    db.rounds.push(round);
    round.members = roundMembersFor(db, round);
    if (round.groupType === 'ROTATIONAL') generateCycles(db, round);
    audit(db, userId!, 'ROUND_CREATED', 'round', round.id);
    return ok(round, 'Round created successfully');
  } },
  { method: 'GET', pattern: '/groups/:groupId/rounds', handle: ({ db, userId, params }) => {
    groupFor(db, params.groupId, userId!);
    return ok(db.rounds.filter((item) => item.groupId === params.groupId).sort((a, b) => b.roundNumber - a.roundNumber), 'Rounds retrieved successfully');
  } },
  { method: 'GET', pattern: '/rounds/:roundId', handle: ({ db, userId, params }) => ok(roundFor(db, params.roundId, userId!)) },
  { method: 'PATCH', pattern: '/rounds/:roundId', handle: ({ db, userId, params, body }) => {
    const round = roundFor(db, params.roundId, userId!);
    requireRoundOrganiser(db, round, userId!);
    if (round.status !== 'DRAFT') throw new ApiError(422, 'ROUND_NOT_EDITABLE', 'Only draft rounds can be edited freely.');
    if (body.contributionAmount) round.contributionAmount = str(body.contributionAmount);
    if (body.targetAmount) round.targetAmount = str(body.targetAmount);
    if (body.startDate) round.startDate = str(body.startDate);
    if (body.contributionFrequency) round.contributionFrequency = str(body.contributionFrequency) as GroupRound['contributionFrequency'];
    if (Array.isArray(body.payoutOrder)) {
      const order = body.payoutOrder as string[];
      round.members = round.members.map((member) => ({ ...member, payoutPosition: order.indexOf(member.id) + 1 || member.payoutPosition }));
      generateCycles(db, round);
      audit(db, userId!, 'BENEFICIARY_ORDER_CHANGED', 'round', round.id, 'Beneficiary order updated before activation');
    }
    return ok(round, 'Round updated successfully');
  } },
  { method: 'POST', pattern: '/rounds/:roundId/activate', handle: ({ db, userId, params }) => {
    const round = roundFor(db, params.roundId, userId!);
    requireRoundOrganiser(db, round, userId!);
    const purchase = db.purchases.find((item) => item.groupRoundId === round.id && (item.paymentStatus === 'SUCCESSFUL' || item.paymentStatus === 'PAID'));
    if (!purchase) throw new ApiError(422, 'PURCHASE_NOT_VERIFIED', 'A verified purchase is required before activation.');
    round.status = 'ACTIVE';
    const group = db.groups.find((item) => item.id === round.groupId);
    if (group) { group.status = 'ACTIVE'; recomputeGroupState(db, group.id); }
    audit(db, userId!, 'ROUND_ACTIVATED', 'round', round.id);
    return ok(round, 'Round activated successfully');
  } },
  { method: 'POST', pattern: '/rounds/:roundId/complete', handle: ({ db, userId, params }) => {
    const round = roundFor(db, params.roundId, userId!);
    requireRoundOrganiser(db, round, userId!);
    const payouts = db.payouts.filter((item) => item.groupRoundId === round.id);
    if (payouts.some((item) => !isConfirmed(item.status))) throw new ApiError(422, 'OUTSTANDING_PAYOUTS', 'All payouts must be confirmed before completing this round.');
    if (payouts.some((item) => item.status === 'DISPUTED')) throw new ApiError(422, 'DISPUTED_PAYOUTS', 'Resolve all disputes before completing this round.');
    if (db.withdrawals.some((item) => item.groupRoundId === round.id && ['APPROVED', 'SETTLEMENT_PENDING'].includes(item.status))) throw new ApiError(422, 'SETTLEMENT_PENDING', 'Settle all approved withdrawals before completing this round.');
    round.status = 'COMPLETED';
    round.actualEndDate = new Date().toISOString().slice(0, 10);
    const group = db.groups.find((item) => item.id === round.groupId);
    if (group && !db.rounds.some((item) => item.groupId === group.id && item.id !== round.id && item.status !== 'COMPLETED')) { group.status = 'COMPLETED'; recomputeGroupState(db, group.id); }
    audit(db, userId!, 'ROUND_COMPLETED', 'round', round.id);
    return ok(round, 'Round completed successfully');
  } },
  { method: 'POST', pattern: '/rounds/:roundId/cancel', handle: ({ db, userId, params, body }) => {
    const round = roundFor(db, params.roundId, userId!);
    requireRoundOrganiser(db, round, userId!);
    if (!str(body.reason, '').trim()) throw new ApiError(400, 'REASON_REQUIRED', 'Provide a reason for cancellation.');
    round.status = 'CANCELLED';
    audit(db, userId!, 'ROUND_CANCELLED', 'round', round.id, str(body.reason));
    return ok(round, 'Round cancelled successfully');
  } },

  // ---------------------------------------------------------------- BILLING
  { method: 'POST', pattern: '/billing/purchases', handle: ({ db, userId, body }) => {
    requireUser(db, userId);
    const round = db.rounds.find((item) => item.id === str(body.groupRoundId));
    if (!round) throw new ApiError(404, 'NOT_FOUND', 'Round not found.');
    requireOrganiser(db, round.groupId, userId!);
    const plan = db.plans.find((item) => item.id === str(body.planId)) ?? db.plans.find((item) => item.code === str(body.planCode)) ?? db.plans[0];
    const purchaseType = str(body.purchaseType, 'NEW_ROUND') as 'NEW_ROUND' | 'UPGRADE';
    const amount = purchaseType === 'UPGRADE'
      ? subtractMoney(plan.price, db.plans.find((item) => item.id === round.planName)?.price ?? '1000.00')
      : plan.price;
    const purchase = { id: makeId('pur'), groupId: round.groupId, groupRoundId: round.id, purchaserId: userId!, planId: plan.id, planName: plan.name, purchaseType, amount, currency: 'NGN', paymentStatus: 'PENDING' as const, paymentReference: `ADASHI-${Date.now()}`, provider: 'MANUAL', createdAt: new Date().toISOString() };
    db.purchases.push(purchase);
    round.status = 'PENDING_PAYMENT';
    audit(db, userId!, 'PURCHASE_CREATED', 'purchase', purchase.id);
    return ok(purchase, 'Purchase initiated. Report your payment to continue.');
  } },
  { method: 'GET', pattern: '/billing/purchases', handle: ({ db, userId, query }) => {
    requireUser(db, userId);
    const purchases = db.purchases.filter((item) => item.purchaserId === userId);
    const result = paginate(purchases, query);
    return ok(result.items, 'Purchases retrieved successfully', result.meta);
  } },
  { method: 'GET', pattern: '/billing/purchases/:purchaseId', handle: ({ db, userId, params }) => {
    requireUser(db, userId);
    const purchase = db.purchases.find((item) => item.id === params.purchaseId);
    if (!purchase || purchase.purchaserId !== userId) throw new ApiError(404, 'NOT_FOUND', 'Purchase not found.');
    return ok(purchase);
  } },
  { method: 'POST', pattern: '/billing/purchases/:purchaseId/verify', handle: ({ db, userId, params, body }) => {
    requireUser(db, userId);
    const purchase = db.purchases.find((item) => item.id === params.purchaseId);
    if (!purchase) throw new ApiError(404, 'NOT_FOUND', 'Purchase not found.');
    if (purchase.paymentStatus === 'SUCCESSFUL' || purchase.paymentStatus === 'PAID') return ok(purchase, 'Purchase already verified.');
    purchase.paymentStatus = 'SUCCESSFUL';
    purchase.evidenceName = str(body.evidenceName) || purchase.evidenceName;
    purchase.paymentDate = str(body.paymentDate) || new Date().toISOString();
    purchase.paymentReference = str(body.paymentReference) || purchase.paymentReference;
    if (purchase.groupRoundId) {
      const round = db.rounds.find((item) => item.id === purchase.groupRoundId);
      if (round) {
        round.status = 'ACTIVE';
        const group = db.groups.find((item) => item.id === round.groupId);
        if (group) { group.status = 'ACTIVE'; recomputeGroupState(db, group.id); }
        if (purchase.purchaseType === 'UPGRADE') {
          const newPlan = db.plans.find((item) => item.id === purchase.planId);
          const group = db.groups.find((item) => item.id === round.groupId);
          if (newPlan && group) group.memberLimit = newPlan.memberLimit;
          round.planName = newPlan?.name ?? round.planName;
        }
      }
    }
    audit(db, userId!, 'PURCHASE_VERIFIED', 'purchase', purchase.id, 'Manual payment evidence reviewed');
    return ok(purchase, 'Payment verified and round activated');
  } },
  { method: 'POST', pattern: '/billing/groups/:groupId/upgrade', handle: ({ db, userId, params, body }) => {
    requireOrganiser(db, params.groupId, userId!);
    const group = db.groups.find((item) => item.id === params.groupId)!;
    const plan = db.plans.find((item) => item.id === str(body.newPlanId)) ?? db.plans.find((item) => item.code === str(body.planCode)) ?? db.plans[0];
    const round = db.rounds.find((item) => item.id === db.groups.find((candidate) => candidate.id === params.groupId)?.activeRoundId);
    const currentPlan = db.plans.find((item) => item.name === round?.planName) ?? db.plans[0];
    const currentPrice = currentPlan.price;
    const upgradeAmount = subtractMoney(plan.price, currentPrice);
    const purchase = { id: makeId('pur'), groupId: group.id, groupRoundId: round?.id ?? '', purchaserId: userId!, planId: plan.id, planName: plan.name, purchaseType: 'UPGRADE' as const, amount: upgradeAmount, currency: 'NGN', paymentStatus: 'PENDING' as const, paymentReference: `ADASHI-UP-${Date.now()}`, provider: 'MANUAL', createdAt: new Date().toISOString() };
    db.purchases.push(purchase);
    return ok({ currentPlan: currentPlan.name, newPlan: plan.name, previousPrice: currentPrice, newPrice: plan.price, upgradeAmount, currency: 'NGN', paymentStatus: 'PENDING', purchaseId: purchase.id }, 'Upgrade payment initiated');
  } },

  // ---------------------------------------------------------------- CONTRIBUTIONS
  { method: 'POST', pattern: '/contributions', handle: ({ db, userId, body }) => {
    requireUser(db, userId);
    const round = db.rounds.find((item) => item.id === str(body.groupRoundId));
    if (!round) throw new ApiError(404, 'NOT_FOUND', 'Round not found.');
    groupFor(db, round.groupId, userId!);
    if (round.status === 'COMPLETED' || round.status === 'CANCELLED') throw new ApiError(422, 'ROUND_ALREADY_COMPLETED', 'This round is closed to new contributions.');
    const amount = str(body.amount);
    if (!amount || Number(amount) <= 0) throw new ApiError(400, 'INVALID_AMOUNT', 'Enter an amount greater than zero.');
    if (!round.allowVariableContributions && round.groupType === 'ROTATIONAL' && Number(amount) !== Number(round.contributionAmount)) throw new ApiError(422, 'INVALID_AMOUNT', `The agreed contribution for this round is ₦${Number(round.contributionAmount).toLocaleString('en-NG')}.`);
    const member = round.members.find((item) => item.userId === userId) ?? round.members.find((item) => item.id === str(body.memberId));
    if (!member) throw new ApiError(403, 'FORBIDDEN', 'You are not a participating member of this round.');
    const duplicate = db.contributions.find((item) => item.groupRoundId === round.id && item.memberId === member.userId && item.contributionCycleId === str(body.contributionCycleId) && item.paymentDate === str(body.paymentDate) && item.amount === amount && item.status !== 'REVERSED');
    if (duplicate) throw new ApiError(409, 'DUPLICATE_CONTRIBUTION', 'This payment has already been reported.');
    const contribution: Contribution = {
      id: makeId('con'), groupId: round.groupId, groupRoundId: round.id, contributionCycleId: str(body.contributionCycleId) || undefined,
      memberId: member.userId, memberName: member.name, amount, currency: 'NGN',
      paymentMethod: (str(body.paymentMethod, 'BANK_TRANSFER') || 'BANK_TRANSFER') as Contribution['paymentMethod'],
      collectionMethod: db.groups.find((item) => item.id === round.groupId)?.collectionMethod ?? 'ORGANISER',
      transactionReference: str(body.transactionReference) || undefined, paymentDate: str(body.paymentDate, new Date().toISOString()),
      status: 'REPORTED', reportedAt: new Date().toISOString(), note: str(body.note) || undefined,
      evidenceName: str(body.evidenceName) || undefined,
    };
    db.contributions.push(contribution);
    notify(db, db.groups.find((item) => item.id === round.groupId)?.organiserId ?? '', 'Contribution reported', `${contribution.memberName} reported ₦${Number(amount).toLocaleString('en-NG')}.`, 'CONTRIBUTION', 'contribution', contribution.id);
    audit(db, userId!, 'CONTRIBUTION_REPORTED', 'contribution', contribution.id);
    return ok(contribution, 'Payment reported successfully. It is awaiting organiser verification.');
  } },
  { method: 'GET', pattern: '/contributions', handle: ({ db, userId, query }) => {
    requireUser(db, userId);
    const roundId = query.get('groupRoundId');
    const groupId = query.get('groupId');
    let contributions = db.contributions.filter((item) => (!roundId || item.groupRoundId === roundId) && (!groupId || item.groupId === groupId));
    const membership = db.memberships.find((item) => item.groupId === groupId && item.userId === userId);
    if (membership?.role !== 'ORGANISER' && userId !== db.users.find((item) => item.platformRole === 'SUPER_ADMIN')?.id) {
      const organiserGroupIds = db.groups.filter((item) => item.organiserId === userId).map((item) => item.id);
      contributions = contributions.filter((item) => item.memberId === userId || organiserGroupIds.includes(item.groupId));
    }
    const result = paginate(contributions, query);
    return ok(result.items, 'Contributions retrieved successfully', result.meta);
  } },
  { method: 'GET', pattern: '/contributions/my-summary', handle: ({ db, userId, query }) => ok(mySummaryFor(db, userId!, query.get('groupRoundId') ?? undefined)) },
  { method: 'POST', pattern: '/contributions/:contributionId/verify', handle: ({ db, userId, params, body }) => {
    const contribution = db.contributions.find((item) => item.id === params.contributionId);
    if (!contribution) throw new ApiError(404, 'NOT_FOUND', 'Contribution not found.');
    requireOrganiser(db, contribution.groupId, userId!);
    const decision = str(body.decision, 'VERIFY');
    if (contribution.status !== 'REPORTED') throw new ApiError(409, 'CONTRIBUTION_INVALID_STATE', 'This contribution is not awaiting verification.');
    if (decision === 'REJECT') {
      if (!str(body.reason).trim()) throw new ApiError(400, 'REASON_REQUIRED', 'Provide a rejection reason.');
      contribution.status = 'REJECTED';
      contribution.rejectionReason = str(body.reason);
      notify(db, contribution.memberId, 'Contribution rejected', `Your reported payment was rejected: ${str(body.reason)}`, 'CONTRIBUTION', 'contribution', contribution.id);
      audit(db, userId!, 'CONTRIBUTION_REJECTED', 'contribution', contribution.id, str(body.reason));
      return ok(contribution, 'Contribution rejected');
    }
    contribution.status = 'VERIFIED';
    contribution.verifiedBy = userId!;
    contribution.verifiedAt = new Date().toISOString();
    notify(db, contribution.memberId, 'Contribution verified', `Your payment of ₦${Number(contribution.amount).toLocaleString('en-NG')} was verified.`, 'CONTRIBUTION', 'contribution', contribution.id);
    audit(db, userId!, 'CONTRIBUTION_VERIFIED', 'contribution', contribution.id, str(body.note));
    return ok(contribution, 'Contribution verified successfully');
  } },
  { method: 'POST', pattern: '/contributions/:contributionId/reject', handle: ({ db, userId, params, body }) => {
    const contribution = db.contributions.find((item) => item.id === params.contributionId);
    if (!contribution) throw new ApiError(404, 'NOT_FOUND', 'Contribution not found.');
    requireOrganiser(db, contribution.groupId, userId!);
    if (!str(body.reason).trim()) throw new ApiError(400, 'REASON_REQUIRED', 'Provide a rejection reason.');
    contribution.status = 'REJECTED';
    contribution.rejectionReason = str(body.reason);
    return ok(contribution, 'Contribution rejected');
  } },
  { method: 'POST', pattern: '/contributions/:contributionId/reverse', handle: ({ db, userId, params, body }) => {
    const contribution = db.contributions.find((item) => item.id === params.contributionId);
    if (!contribution) throw new ApiError(404, 'NOT_FOUND', 'Contribution not found.');
    requireOrganiser(db, contribution.groupId, userId!);
    if (!str(body.reason).trim()) throw new ApiError(400, 'REASON_REQUIRED', 'Provide a reversal reason.');
    contribution.status = 'REVERSED';
    contribution.rejectionReason = str(body.reason);
    audit(db, userId!, 'CONTRIBUTION_REVERSED', 'contribution', contribution.id, str(body.reason));
    return ok(contribution, 'Contribution reversed. The original record is preserved.');
  } },
  { method: 'POST', pattern: '/contributions/:contributionId/evidence', handle: ({ db, userId, params, body }) => {
    const contribution = db.contributions.find((item) => item.id === params.contributionId);
    if (!contribution) throw new ApiError(404, 'NOT_FOUND', 'Contribution not found.');
    if (contribution.memberId !== userId) throw new ApiError(403, 'FORBIDDEN', 'You can only attach evidence to your own contribution.');
    contribution.evidenceName = str(body.evidenceName) || str(body.fileName) || 'evidence';
    return ok(contribution, 'Evidence attached successfully');
  } },
  { method: 'GET', pattern: '/rounds/:roundId/contributions', handle: ({ db, userId, params, query }) => {
    roundFor(db, params.roundId, userId!);
    const result = paginate(db.contributions.filter((item) => item.groupRoundId === params.roundId), query);
    return ok(result.items, 'Contributions retrieved successfully', result.meta);
  } },

  // ---------------------------------------------------------------- CYCLES
  { method: 'GET', pattern: '/rounds/:roundId/cycles', handle: ({ db, userId, params }) => {
    roundFor(db, params.roundId, userId!);
    return ok(db.cycles.filter((item) => item.groupRoundId === params.roundId).sort((a, b) => a.cycleNumber - b.cycleNumber), 'Cycles retrieved successfully');
  } },
  { method: 'GET', pattern: '/cycles/:cycleId', handle: ({ db, userId, params }) => {
    const cycle = db.cycles.find((item) => item.id === params.cycleId);
    if (!cycle) throw new ApiError(404, 'NOT_FOUND', 'Cycle not found.');
    roundFor(db, cycle.groupRoundId, userId!);
    return ok(cycle);
  } },
  { method: 'POST', pattern: '/rounds/:roundId/cycles/generate', handle: ({ db, userId, params, body }) => {
    const round = roundFor(db, params.roundId, userId!);
    requireRoundOrganiser(db, round, userId!);
    if (round.groupType !== 'ROTATIONAL') throw new ApiError(422, 'INVALID_GROUP_TYPE', 'Cycles are only used for rotational groups.');
    if (Array.isArray(body.beneficiaryOrder) && body.beneficiaryOrder.length) {
      const order = body.beneficiaryOrder as string[];
      round.members = round.members.map((member) => ({ ...member, payoutPosition: order.indexOf(member.id) + 1 || member.payoutPosition })).sort((a, b) => a.payoutPosition - b.payoutPosition);
    }
    generateCycles(db, round);
    audit(db, userId!, 'CYCLES_GENERATED', 'round', round.id, 'Beneficiary order applied');
    return ok(db.cycles.filter((item) => item.groupRoundId === round.id), 'Cycles generated successfully');
  } },
  { method: 'POST', pattern: '/cycles/:cycleId/close', handle: ({ db, userId, params }) => {
    const cycle = db.cycles.find((item) => item.id === params.cycleId);
    if (!cycle) throw new ApiError(404, 'NOT_FOUND', 'Cycle not found.');
    const round = roundFor(db, cycle.groupRoundId, userId!);
    requireRoundOrganiser(db, round, userId!);
    cycle.status = 'CLOSED';
    return ok(cycle, 'Cycle closed successfully');
  } },

  // ---------------------------------------------------------------- PAYOUTS
  { method: 'POST', pattern: '/payouts', handle: ({ db, userId, body }) => {
    const round = db.rounds.find((item) => item.id === str(body.groupRoundId));
    if (!round) throw new ApiError(404, 'NOT_FOUND', 'Round not found.');
    requireRoundOrganiser(db, round, userId!);
    const beneficiary = round.members.find((item) => item.id === str(body.beneficiaryRoundMemberId));
    if (!beneficiary) throw new ApiError(422, 'PAYOUT_NOT_ELIGIBLE', 'Select a valid beneficiary from this round.');
    const existing = db.payouts.find((item) => item.groupRoundId === round.id && item.beneficiaryId === beneficiary.userId && item.status !== 'CANCELLED');
    if (existing) throw new ApiError(409, 'PAYOUT_ALREADY_EXISTS', 'A payout already exists for this beneficiary.');
    const payout: Payout = {
      id: makeId('p'), groupId: round.groupId, groupRoundId: round.id, contributionCycleId: str(body.contributionCycleId) || undefined,
      beneficiaryId: beneficiary.userId, beneficiaryName: beneficiary.name, amount: str(body.amount, round.contributionAmount),
      currency: 'NGN', paymentMethod: 'BANK_TRANSFER', status: 'PENDING', createdAt: new Date().toISOString(),
    };
    db.payouts.push(payout);
    return ok(payout, 'Payout created successfully');
  } },
  { method: 'GET', pattern: '/payouts', handle: ({ db, userId, query }) => {
    requireUser(db, userId);
    const roundId = query.get('groupRoundId');
    const groupId = query.get('groupId');
    let payouts = db.payouts.filter((item) => (!roundId || item.groupRoundId === roundId) && (!groupId || item.groupId === groupId));
    const organiserGroupIds = db.groups.filter((item) => item.organiserId === userId).map((item) => item.id);
    if (!organiserGroupIds.includes(groupId ?? '')) payouts = payouts.filter((item) => item.beneficiaryId === userId);
    const result = paginate(payouts, query);
    return ok(result.items, 'Payouts retrieved successfully', result.meta);
  } },
  { method: 'GET', pattern: '/payouts/unread-count', handle: () => ok({ count: 0 }) },
  { method: 'GET', pattern: '/payouts/:payoutId/confirmation-status', handle: ({ db, userId, params }) => {
    const payout = db.payouts.find((item) => item.id === params.payoutId);
    if (!payout) throw new ApiError(404, 'NOT_FOUND', 'Payout not found.');
    groupFor(db, payout.groupId, userId!);
    const deadline = payout.confirmationDeadline ? new Date(payout.confirmationDeadline).getTime() : 0;
    return ok({
      status: payout.status, sentAt: payout.sentAt ?? null, confirmationDeadline: payout.confirmationDeadline ?? null,
      hoursRemaining: Math.max(0, Math.ceil((deadline - Date.now()) / 3_600_000)),
      canMemberConfirm: payout.status === 'SENT' && payout.beneficiaryId === userId,
      canOrganiserOverride: payout.status === 'SENT' && deadline > 0 && Date.now() >= deadline && db.groups.find((item) => item.id === payout.groupId)?.organiserId === userId,
    });
  } },
  { method: 'GET', pattern: '/payouts/:payoutId', handle: ({ db, userId, params }) => {
    const payout = db.payouts.find((item) => item.id === params.payoutId);
    if (!payout) throw new ApiError(404, 'NOT_FOUND', 'Payout not found.');
    groupFor(db, payout.groupId, userId!);
    return ok(payout);
  } },
  { method: 'POST', pattern: '/payouts/:payoutId/approve', handle: ({ db, userId, params }) => {
    const payout = db.payouts.find((item) => item.id === params.payoutId);
    if (!payout) throw new ApiError(404, 'NOT_FOUND', 'Payout not found.');
    requireOrganiser(db, payout.groupId, userId!);
    payout.status = 'APPROVED';
    audit(db, userId!, 'PAYOUT_APPROVED', 'payout', payout.id);
    return ok(payout, 'Payout approved successfully');
  } },
  { method: 'POST', pattern: '/payouts/:payoutId/mark-sent', handle: ({ db, userId, params, body }) => {
    const payout = db.payouts.find((item) => item.id === params.payoutId);
    if (!payout) throw new ApiError(404, 'NOT_FOUND', 'Payout not found.');
    requireOrganiser(db, payout.groupId, userId!);
    if (payout.status !== 'APPROVED' && payout.status !== 'PENDING') throw new ApiError(409, 'INVALID_PAYOUT_STATE', 'This payout cannot be marked as sent.');
    if (!str(body.paymentReference).trim()) throw new ApiError(400, 'REFERENCE_REQUIRED', 'Enter the transfer reference.');
    const sentAt = new Date().toISOString();
    payout.status = 'SENT';
    payout.amount = str(body.amount) || payout.amount;
    payout.paymentMethod = (str(body.paymentMethod) || 'BANK_TRANSFER') as Payout['paymentMethod'];
    payout.paymentReference = str(body.paymentReference);
    payout.sentAt = sentAt;
    payout.sentBy = userId!;
    payout.confirmationDeadline = new Date(Date.now() + 48 * 3_600_000).toISOString();
    payout.note = str(body.note) || undefined;
    createReceipt(db, payout);
    notify(db, payout.beneficiaryId, 'Payout marked as sent to you', `₦${Number(payout.amount).toLocaleString('en-NG')} was recorded as sent. Confirm receipt within 48 hours.`, 'PAYOUT', 'payout', payout.id);
    audit(db, userId!, 'PAYOUT_MARKED_SENT', 'payout', payout.id, str(body.note));
    return ok({ payout, receipt: payout.receipt, sentAt, confirmationDeadline: payout.confirmationDeadline }, 'Payout marked as sent successfully');
  } },
  { method: 'POST', pattern: '/payouts/:payoutId/confirm-received', handle: ({ db, userId, params, body }) => {
    const payout = db.payouts.find((item) => item.id === params.payoutId);
    if (!payout) throw new ApiError(404, 'NOT_FOUND', 'Payout not found.');
    if (payout.beneficiaryId !== userId) throw new ApiError(403, 'FORBIDDEN', 'Only the beneficiary can confirm this payout.');
    if (payout.status !== 'SENT') throw new ApiError(409, 'INVALID_PAYOUT_STATE', 'This payout is not awaiting confirmation.');
    payout.status = 'CONFIRMED_BY_MEMBER';
    payout.confirmedAt = new Date().toISOString();
    payout.confirmedBy = userId!;
    payout.confirmationMethod = 'MEMBER';
    if (payout.receipt) payout.receipt.currentStatus = payout.status;
    notify(db, db.groups.find((item) => item.id === payout.groupId)?.organiserId ?? '', 'Payout confirmed by member', `${payout.beneficiaryName} confirmed receipt.`, 'PAYOUT', 'payout', payout.id);
    audit(db, userId!, 'PAYOUT_CONFIRMED_BY_MEMBER', 'payout', payout.id, str(body.confirmationNote));
    return ok(payout, 'Payout receipt confirmed successfully');
  } },
  { method: 'POST', pattern: '/payouts/:payoutId/confirm-on-behalf', handle: ({ db, userId, params, body }) => {
    const payout = db.payouts.find((item) => item.id === params.payoutId);
    if (!payout) throw new ApiError(404, 'NOT_FOUND', 'Payout not found.');
    requireOrganiser(db, payout.groupId, userId!);
    if (payout.status !== 'SENT') throw new ApiError(409, 'INVALID_PAYOUT_STATE', 'This payout is not awaiting confirmation.');
    const deadline = payout.confirmationDeadline ? new Date(payout.confirmationDeadline).getTime() : 0;
    if (!deadline || Date.now() < deadline) throw new ApiError(422, 'PAYOUT_CONFIRMATION_WINDOW_OPEN', 'The beneficiary confirmation period has not expired.');
    if (!str(body.reason).trim()) throw new ApiError(400, 'REASON_REQUIRED', 'A reason is required to confirm on behalf of the member.');
    payout.status = 'CONFIRMED_BY_ORGANISER';
    payout.confirmedAt = new Date().toISOString();
    payout.confirmedBy = userId!;
    payout.confirmationMethod = 'ORGANISER';
    payout.organiserConfirmationReason = str(body.reason);
    if (payout.receipt) payout.receipt.currentStatus = payout.status;
    notify(db, payout.beneficiaryId, 'Payout recorded as received by organiser', `Your organiser recorded confirmation with a reason. You may still dispute it.`, 'PAYOUT', 'payout', payout.id);
    audit(db, userId!, 'PAYOUT_CONFIRMED_BY_ORGANISER', 'payout', payout.id, str(body.reason));
    return ok(payout, 'Payout recorded as received by organiser');
  } },
  { method: 'POST', pattern: '/payouts/:payoutId/dispute', handle: ({ db, userId, params, body }) => {
    const payout = db.payouts.find((item) => item.id === params.payoutId);
    if (!payout) throw new ApiError(404, 'NOT_FOUND', 'Payout not found.');
    if (payout.beneficiaryId !== userId) throw new ApiError(403, 'FORBIDDEN', 'Only the beneficiary can dispute this payout.');
    if (payout.status === 'DISPUTED') throw new ApiError(409, 'PAYOUT_ALREADY_DISPUTED', 'A dispute is already open for this payout.');
    if (!str(body.reason).trim()) throw new ApiError(400, 'REASON_REQUIRED', 'Explain the dispute.');
    payout.status = 'DISPUTED';
    payout.disputeReason = str(body.reason);
    db.disputes.push({ id: makeId('d'), payoutId: payout.id, raisedBy: userId!, reason: str(body.reason), status: 'OPEN', createdAt: new Date().toISOString() });
    const cycle = db.cycles.find((item) => item.payoutId === payout.id);
    if (cycle) cycle.status = 'OPEN';
    notify(db, db.groups.find((item) => item.id === payout.groupId)?.organiserId ?? '', 'Payout disputed', `${payout.beneficiaryName} disputed a payout.`, 'PAYOUT', 'payout', payout.id);
    audit(db, userId!, 'PAYOUT_DISPUTED', 'payout', payout.id, str(body.reason));
    return ok(payout, 'Payout dispute submitted successfully');
  } },
  { method: 'POST', pattern: '/payouts/:payoutId/resolve-dispute', handle: ({ db, userId, params, body }) => {
    const payout = db.payouts.find((item) => item.id === params.payoutId);
    if (!payout) throw new ApiError(404, 'NOT_FOUND', 'Payout not found.');
    requireOrganiser(db, payout.groupId, userId!);
    const dispute = db.disputes.find((item) => item.payoutId === payout.id && item.status !== 'RESOLVED' && item.status !== 'REJECTED');
    if (!dispute) throw new ApiError(404, 'NOT_FOUND', 'No open dispute found.');
    dispute.status = str(body.resolution, 'RESOLVED') === 'REJECTED' ? 'REJECTED' : 'RESOLVED';
    dispute.resolutionNotes = str(body.resolutionNotes);
    payout.status = dispute.status === 'RESOLVED' && str(body.status) ? str(body.status) as Payout['status'] : 'CONFIRMED_BY_ORGANISER';
    audit(db, userId!, 'PAYOUT_DISPUTE_RESOLVED', 'payout', payout.id, str(body.resolutionNotes));
    return ok(payout, 'Dispute resolved successfully');
  } },

  // ---------------------------------------------------------------- RECEIPTS
  { method: 'GET', pattern: '/receipts/my', handle: ({ db, userId, query }) => {
    requireUser(db, userId);
    const payouts = db.payouts.filter((item) => item.receipt && (item.beneficiaryId === userId || db.groups.find((group) => group.id === item.groupId)?.organiserId === userId));
    const result = paginate(payouts.map((item) => ({ ...item.receipt, payoutId: item.id, beneficiaryName: item.beneficiaryName, groupName: db.groups.find((group) => group.id === item.groupId)?.name, roundNumber: db.rounds.find((round) => round.id === item.groupRoundId)?.roundNumber, amount: item.amount, paymentReference: item.paymentReference, paymentMethod: item.paymentMethod, sentAt: item.sentAt, confirmedAt: item.confirmedAt })), query);
    return ok(result.items, 'Receipts retrieved successfully', result.meta);
  } },
  { method: 'GET', pattern: '/receipts/by-payout/:payoutId', handle: ({ db, userId, params }) => {
    const payout = db.payouts.find((item) => item.id === params.payoutId);
    if (!payout) throw new ApiError(404, 'NOT_FOUND', 'Payout not found.');
    groupFor(db, payout.groupId, userId!);
    return ok(payout.receipt ?? null);
  } },
  { method: 'GET', pattern: '/receipts/:receiptId/download', handle: ({ db, userId, params }) => {
    requireUser(db, userId);
    const payout = db.payouts.find((item) => item.receipt?.id === params.receiptId);
    if (!payout) throw new ApiError(404, 'NOT_FOUND', 'Receipt not found.');
    return ok({ receiptNumber: payout.receipt!.receiptNumber, status: 'AVAILABLE', filename: `${payout.receipt!.receiptNumber}.pdf` });
  } },

  // ---------------------------------------------------------------- TARGET DISTRIBUTION
  { method: 'GET', pattern: '/target-distributions/progress/:roundId', handle: ({ db, userId, params }) => {
    const round = roundFor(db, params.roundId, userId!);
    const verified = verifiedTotal(db, round.id);
    const target = round.targetAmount ?? '0.00';
    return ok({ targetAmount: target, totalVerifiedContributions: verified, remainingAmount: subtractMoney(target, verified), progressPercentage: Math.min(100, Math.round(Number(verified) / Math.max(1, Number(target)) * 100)), eligibleMemberCount: round.members.filter((item) => item.eligibleForDistribution && item.participationStatus === 'ACTIVE').length, status: round.status });
  } },
  { method: 'POST', pattern: '/target-distributions/:roundId/calculate', handle: ({ db, userId, params, body }) => {
    const round = roundFor(db, params.roundId, userId!);
    requireRoundOrganiser(db, round, userId!);
    const verified = verifiedTotal(db, round.id);
    const target = Number(round.targetAmount ?? 0);
    if (target > 0 && Number(verified) < target) throw new ApiError(422, 'TARGET_NOT_REACHED', 'The savings target has not been reached yet.');
    const eligible = round.members.filter((item) => item.eligibleForDistribution && item.participationStatus === 'ACTIVE');
    if (!eligible.length) throw new ApiError(422, 'NO_ELIGIBLE_MEMBERS', 'There are no eligible members for distribution.');
    const kobo = BigInt(Math.round(Number(verified) * 100));
    const shareKobo = kobo / BigInt(eligible.length);
    const remainderKobo = kobo - shareKobo * BigInt(eligible.length);
    const share = (Number(shareKobo) / 100).toFixed(2);
    const existing = db.distributions.find((item) => item.groupRoundId === round.id && item.status !== 'CANCELLED');
    if (existing) return ok(existing, 'Distribution already calculated.');
    const distribution = {
      id: makeId('dist'), groupRoundId: round.id, totalVerifiedContributions: verified, totalDistributableAmount: verified,
      eligibleMemberCount: eligible.length, equalShareAmount: share, remainingMinorUnits: (Number(remainderKobo) / 100).toFixed(2),
      status: 'CALCULATED' as const, calculatedAt: new Date().toISOString(),
      items: eligible.map((member) => ({ id: makeId('di'), memberId: member.userId, memberName: member.name, allocatedAmount: share, status: 'PENDING' as const })),
    };
    db.distributions.push(distribution);
    audit(db, userId!, 'DISTRIBUTION_CALCULATED', 'distribution', distribution.id, str(body.calculationNote));
    return ok(distribution, 'Equal distribution calculated for review');
  } },
  { method: 'GET', pattern: '/target-distributions/:distributionId/items', handle: ({ db, userId, params }) => {
    const distribution = db.distributions.find((item) => item.id === params.distributionId);
    if (!distribution) throw new ApiError(404, 'NOT_FOUND', 'Distribution not found.');
    roundFor(db, distribution.groupRoundId, userId!);
    return ok(distribution.items);
  } },
  { method: 'GET', pattern: '/target-distributions/:distributionId/my-share', handle: ({ db, userId, params }) => {
    const distribution = db.distributions.find((item) => item.id === params.distributionId);
    if (!distribution) throw new ApiError(404, 'NOT_FOUND', 'Distribution not found.');
    roundFor(db, distribution.groupRoundId, userId!);
    return ok(distribution.items.find((item) => item.memberId === userId) ?? null);
  } },
  { method: 'POST', pattern: '/target-distributions/:distributionId/approve', handle: ({ db, userId, params, body }) => {
    const distribution = db.distributions.find((item) => item.id === params.distributionId);
    if (!distribution) throw new ApiError(404, 'NOT_FOUND', 'Distribution not found.');
    const round = roundFor(db, distribution.groupRoundId, userId!);
    requireRoundOrganiser(db, round, userId!);
    if (distribution.status === 'APPROVED' || distribution.status === 'COMPLETED') return ok(distribution, 'Distribution already approved.');
    distribution.status = 'APPROVED';
    distribution.approvedAt = new Date().toISOString();
    distribution.items.forEach((item) => {
      const payout: Payout = { id: makeId('p'), groupId: round.groupId, groupRoundId: round.id, beneficiaryId: item.memberId, beneficiaryName: item.memberName, amount: item.allocatedAmount, currency: 'NGN', paymentMethod: 'BANK_TRANSFER', status: 'PENDING', createdAt: new Date().toISOString() };
      db.payouts.push(payout);
      item.payoutId = payout.id;
      notify(db, item.memberId, 'Distribution approved', `Your equal share of ₦${Number(item.allocatedAmount).toLocaleString('en-NG')} is ready.`, 'PAYOUT', 'payout', payout.id);
    });
    audit(db, userId!, 'DISTRIBUTION_APPROVED', 'distribution', distribution.id, str(body.approvalNote));
    return ok(distribution, 'Distribution approved and payouts created');
  } },

  // ---------------------------------------------------------------- WITHDRAWALS & REFUNDS
  { method: 'POST', pattern: '/withdrawals', handle: ({ db, userId, body }) => {
    requireUser(db, userId);
    const round = db.rounds.find((item) => item.id === str(body.groupRoundId));
    if (!round) throw new ApiError(404, 'NOT_FOUND', 'Round not found.');
    const member = round.members.find((item) => item.userId === userId);
    if (!member) throw new ApiError(403, 'FORBIDDEN', 'You are not a member of this round.');
    if (!str(body.reason).trim()) throw new ApiError(400, 'REASON_REQUIRED', 'Provide a withdrawal reason.');
    if (db.withdrawals.some((item) => item.groupRoundId === round.id && item.memberId === userId && ['PENDING', 'APPROVED', 'SETTLEMENT_PENDING'].includes(item.status))) throw new ApiError(409, 'WITHDRAWAL_SETTLEMENT_PENDING', 'You already have an open withdrawal request.');
    const contributed = db.contributions.filter((item) => item.groupRoundId === round.id && item.memberId === userId && item.status === 'VERIFIED').reduce((sum, item) => addMoney(sum, item.amount), '0.00');
    const received = db.payouts.filter((item) => item.groupRoundId === round.id && item.beneficiaryId === userId && isConfirmed(item.status)).reduce((sum, item) => addMoney(sum, item.amount), '0.00');
    const proposal = Math.max(0, Number(contributed) - Number(received)).toFixed(2);
    const withdrawal = { id: makeId('w'), groupId: round.groupId, groupRoundId: round.id, memberId: userId!, memberName: member.name, reason: str(body.reason), status: 'PENDING' as const, calculatedContributionTotal: contributed, amountAlreadyReceived: received, proposedRefundAmount: proposal, createdAt: new Date().toISOString() };
    db.withdrawals.push(withdrawal);
    notify(db, db.groups.find((item) => item.id === round.groupId)?.organiserId ?? '', 'Withdrawal request received', `${member.name} requested to withdraw.`, 'WITHDRAWAL', 'withdrawal', withdrawal.id);
    audit(db, userId!, 'WITHDRAWAL_REQUESTED', 'withdrawal', withdrawal.id, str(body.reason));
    return ok(withdrawal, 'Withdrawal request submitted successfully');
  } },
  { method: 'GET', pattern: '/withdrawals', handle: ({ db, userId, query }) => {
    requireUser(db, userId);
    const groupId = query.get('groupRoundId');
    const organiserGroupIds = db.groups.filter((item) => item.organiserId === userId).map((item) => item.id);
    const withdrawals = db.withdrawals.filter((item) => (!groupId || item.groupRoundId === groupId) && (organiserGroupIds.includes(item.groupId) || item.memberId === userId));
    const result = paginate(withdrawals, query);
    return ok(result.items, 'Withdrawal requests retrieved successfully', result.meta);
  } },
  { method: 'GET', pattern: '/withdrawals/:withdrawalId', handle: ({ db, userId, params }) => {
    const withdrawal = db.withdrawals.find((item) => item.id === params.withdrawalId);
    if (!withdrawal) throw new ApiError(404, 'NOT_FOUND', 'Withdrawal request not found.');
    groupFor(db, withdrawal.groupId, userId!);
    return ok(withdrawal);
  } },
  { method: 'POST', pattern: '/withdrawals/:withdrawalId/approve', handle: ({ db, userId, params, body }) => {
    const withdrawal = db.withdrawals.find((item) => item.id === params.withdrawalId);
    if (!withdrawal) throw new ApiError(404, 'NOT_FOUND', 'Withdrawal request not found.');
    requireOrganiser(db, withdrawal.groupId, userId!);
    withdrawal.status = 'APPROVED';
    withdrawal.approvedRefundAmount = str(body.approvedRefundAmount) || withdrawal.proposedRefundAmount;
    withdrawal.reviewedBy = userId!;
    withdrawal.reviewedAt = new Date().toISOString();
    notify(db, withdrawal.memberId, 'Withdrawal approved', `Your settlement of ₦${Number(withdrawal.approvedRefundAmount).toLocaleString('en-NG')} was approved.`, 'WITHDRAWAL', 'withdrawal', withdrawal.id);
    audit(db, userId!, 'WITHDRAWAL_APPROVED', 'withdrawal', withdrawal.id, str(body.reason));
    return ok(withdrawal, 'Withdrawal approved successfully');
  } },
  { method: 'POST', pattern: '/withdrawals/:withdrawalId/reject', handle: ({ db, userId, params, body }) => {
    const withdrawal = db.withdrawals.find((item) => item.id === params.withdrawalId);
    if (!withdrawal) throw new ApiError(404, 'NOT_FOUND', 'Withdrawal request not found.');
    requireOrganiser(db, withdrawal.groupId, userId!);
    if (!str(body.reason).trim()) throw new ApiError(400, 'REASON_REQUIRED', 'Provide a rejection reason.');
    withdrawal.status = 'REJECTED';
    withdrawal.reviewedBy = userId!;
    audit(db, userId!, 'WITHDRAWAL_REJECTED', 'withdrawal', withdrawal.id, str(body.reason));
    return ok(withdrawal, 'Withdrawal rejected');
  } },
  { method: 'POST', pattern: '/refunds/:withdrawalId/record-sent', handle: ({ db, userId, params, body }) => {
    const withdrawal = db.withdrawals.find((item) => item.id === params.withdrawalId);
    if (!withdrawal) throw new ApiError(404, 'NOT_FOUND', 'Withdrawal request not found.');
    requireOrganiser(db, withdrawal.groupId, userId!);
    if (withdrawal.status !== 'APPROVED') throw new ApiError(422, 'SETTLEMENT_NOT_APPROVED', 'Approve the withdrawal before recording a refund.');
    if (db.refunds.some((item) => item.withdrawalRequestId === withdrawal.id)) throw new ApiError(409, 'DUPLICATE_REFUND', 'A refund already exists for this request.');
    const refund = { id: makeId('ref'), withdrawalRequestId: withdrawal.id, groupRoundId: withdrawal.groupRoundId, memberId: withdrawal.memberId, amount: withdrawal.approvedRefundAmount ?? withdrawal.proposedRefundAmount, paymentMethod: (str(body.paymentMethod, 'BANK_TRANSFER') || 'BANK_TRANSFER') as 'BANK_TRANSFER', transactionReference: str(body.paymentReference), status: 'SENT' as const, sentAt: new Date().toISOString() };
    db.refunds.push(refund);
    withdrawal.status = 'SETTLEMENT_PENDING';
    notify(db, withdrawal.memberId, 'Refund recorded as sent', `Your settlement of ₦${Number(refund.amount).toLocaleString('en-NG')} was recorded as sent.`, 'REFUND', 'refund', refund.id);
    audit(db, userId!, 'REFUND_RECORDED', 'refund', refund.id);
    return ok(refund, 'Refund recorded as sent');
  } },
  { method: 'POST', pattern: '/refunds/:refundId/confirm-received', handle: ({ db, userId, params }) => {
    const refund = db.refunds.find((item) => item.id === params.refundId);
    if (!refund) throw new ApiError(404, 'NOT_FOUND', 'Refund not found.');
    if (refund.memberId !== userId) throw new ApiError(403, 'FORBIDDEN', 'Only the member can confirm this refund.');
    refund.status = 'CONFIRMED';
    refund.confirmedAt = new Date().toISOString();
    const withdrawal = db.withdrawals.find((item) => item.id === refund.withdrawalRequestId);
    if (withdrawal) withdrawal.status = 'SETTLED';
    return ok(refund, 'Refund confirmation recorded');
  } },
  { method: 'GET', pattern: '/refunds', handle: ({ db, userId }) => {
    requireUser(db, userId);
    return ok(db.refunds.filter((item) => item.memberId === userId || db.groups.find((group) => group.id === db.withdrawals.find((withdrawal) => withdrawal.id === item.withdrawalRequestId)?.groupId)?.organiserId === userId));
  } },

  // ---------------------------------------------------------------- NOTIFICATIONS
  { method: 'GET', pattern: '/notifications/unread-count', handle: ({ db, userId }) => ok({ unreadCount: db.notifications.filter((item) => item.userId === userId && !item.isRead).length }) },
  { method: 'GET', pattern: '/notifications', handle: ({ db, userId, query }) => {
    requireUser(db, userId);
    const items = db.notifications.filter((item) => item.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const result = paginate(items, query);
    return ok(result.items, 'Notifications retrieved successfully', result.meta);
  } },
  { method: 'PATCH', pattern: '/notifications/read-all', handle: ({ db, userId }) => {
    db.notifications.filter((item) => item.userId === userId).forEach((item) => { item.isRead = true; });
    return ok({ updated: true }, 'All notifications marked as read');
  } },
  { method: 'PATCH', pattern: '/notifications/:notificationId/read', handle: ({ db, userId, params }) => {
    const notification = db.notifications.find((item) => item.id === params.notificationId && item.userId === userId);
    if (!notification) throw new ApiError(404, 'NOT_FOUND', 'Notification not found.');
    notification.isRead = true;
    return ok(notification, 'Notification marked as read');
  } },

  // ---------------------------------------------------------------- REPORTS
  { method: 'GET', pattern: '/reports/dashboard', handle: ({ db, userId }) => {
    const user = requireUser(db, userId);
    const myMemberships = db.memberships.filter((item) => item.userId === user.id);
    const organiserGroupIds = myMemberships.filter((item) => item.role === 'ORGANISER').map((item) => item.groupId);
    const memberGroupIds = myMemberships.filter((item) => item.role === 'MEMBER').map((item) => item.groupId);
    const activeRounds = db.rounds.filter((item) => organiserGroupIds.includes(item.groupId) && ['ACTIVE', 'IN_PROGRESS', 'AWAITING_DISTRIBUTION'].includes(item.status)).length;
    const contributions = db.contributions.filter((item) => organiserGroupIds.includes(item.groupId) && item.status === 'VERIFIED');
    const upcoming = db.cycles.find((item) => item.status === 'OPEN');
    return ok({
      organiserGroupsCount: organiserGroupIds.length, memberGroupsCount: memberGroupIds.length, activeRounds,
      totalVerifiedContributions: contributions.reduce((sum, item) => addMoney(sum, item.amount), '0.00'),
      outstandingContributions: db.contributions.filter((item) => (item.status === 'REPORTED' || item.status === 'EXPECTED') && organiserGroupIds.includes(item.groupId)).reduce((sum, item) => addMoney(sum, item.amount), '0.00'),
      pendingConfirmations: db.payouts.filter((item) => organiserGroupIds.includes(item.groupId) && item.status === 'SENT').length,
      pendingWithdrawals: db.withdrawals.filter((item) => organiserGroupIds.includes(item.groupId) && item.status === 'PENDING').length,
      pendingContributions: db.contributions.filter((item) => memberGroupIds.includes(db.rounds.find((round) => round.id === item.groupRoundId)?.groupId ?? '') && item.memberId === user.id && item.status === 'REPORTED').length,
      unreadNotifications: db.notifications.filter((item) => item.userId === user.id && !item.isRead).length,
      expectedPayout: db.payouts.filter((item) => item.beneficiaryId === user.id && item.status === 'SENT').reduce((sum, item) => addMoney(sum, item.amount), '0.00'),
      verifiedContributions: db.contributions.filter((item) => item.memberId === user.id && item.status === 'VERIFIED').reduce((sum, item) => addMoney(sum, item.amount), '0.00'),
      upcomingDeadline: upcoming?.dueDate ?? null,
    });
  } },
  { method: 'GET', pattern: '/reports/groups/:groupId/summary', handle: ({ db, userId, params, query }) => {
    groupFor(db, params.groupId, userId!);
    requireOrganiser(db, params.groupId, userId!);
    return ok(summaryForGroup(db, params.groupId, query.get('roundId') ?? undefined));
  } },
  { method: 'GET', pattern: '/reports/groups/:groupId/my-summary', handle: ({ db, userId, params, query }) => {
    groupFor(db, params.groupId, userId!);
    return ok(mySummaryFor(db, userId!, query.get('roundId') ?? undefined));
  } },
  { method: 'GET', pattern: '/reports/groups/:groupId/contributions', handle: ({ db, userId, params, query }) => {
    groupFor(db, params.groupId, userId!);
    const result = paginate(db.contributions.filter((item) => item.groupId === params.groupId && (!query.get('roundId') || item.groupRoundId === query.get('roundId'))), query);
    return ok(result.items, 'Contribution report retrieved', result.meta);
  } },
  { method: 'GET', pattern: '/reports/groups/:groupId/payouts', handle: ({ db, userId, params, query }) => {
    groupFor(db, params.groupId, userId!);
    const result = paginate(db.payouts.filter((item) => item.groupId === params.groupId && (!query.get('roundId') || item.groupRoundId === query.get('roundId'))), query);
    return ok(result.items, 'Payout report retrieved', result.meta);
  } },
];

export { ApiError };

export function request(method: string, path: string, body: Record<string, unknown> = {}, userId: string | null = null) {
  const [pathname, search = ''] = path.split('?');
  const query = new URLSearchParams(search);
  const db = getDb();
  for (const route of routes) {
    if (route.method !== method) continue;
    const params = match(route.pattern, pathname);
    if (!params) continue;
    if (!route.public && !userId) throw new ApiError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
    if (userId && !db.sessions[userId] && !db.users.some((item) => item.id === userId)) throw new ApiError(401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.');
    const result = route.handle({ db, userId, body, params, query });
    saveDb(db);
    return result;
  }
  if (pathname.startsWith('/admin')) return handleAdmin(method, pathname, body, userId, query);
  throw new ApiError(404, 'NOT_FOUND', `No endpoint matches ${method} ${pathname}.`);
}
