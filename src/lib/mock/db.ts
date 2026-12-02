import { PLANS } from '@/lib/constants';
import type {
  AuditLog, Contribution, ContributionCycle, DistributionItem, Entitlement, Group, GroupRound,
  GroupRole, MembershipStatus, NotificationItem, ParticipationStatus, Plan, Payout, Purchase,
  Refund, RoundMember, TargetDistribution, User, WithdrawalRequest, PlatformRole, AccountStatus,
  CollectionMethod, Frequency, GroupType, RoundStatus, PayoutStatus, ContributionStatus,
} from '@/types';

export interface Membership {
  id: string;
  groupId: string;
  userId: string;
  role: GroupRole;
  status: MembershipStatus;
  joinedAt: string;
  invitedBy?: string;
}

export interface Db {
  users: User[];
  passwords: Record<string, string>;
  sessions: Record<string, { userId: string; expiresAt: string }>;
  entitlements: (Entitlement & { userId: string })[];
  plans: Plan[];
  groups: Group[];
  memberships: Membership[];
  rounds: GroupRound[];
  cycles: ContributionCycle[];
  contributions: Contribution[];
  payouts: Payout[];
  distributions: TargetDistribution[];
  withdrawals: WithdrawalRequest[];
  refunds: Refund[];
  purchases: Purchase[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  disputes: { id: string; payoutId?: string; refundId?: string; raisedBy: string; reason: string; status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'REJECTED'; resolutionNotes?: string; createdAt: string }[];
  settings: { platformName: string; supportEmail: string; defaultCurrency: string; maintenanceMode: boolean };
}

const STORAGE_KEY = 'adashi_db_v3';

const iso = (daysFromNow: number, hours = 0) => new Date(Date.now() + daysFromNow * 86_400_000 + hours * 3_600_000).toISOString();
const dateOnly = (daysFromNow: number) => iso(daysFromNow).slice(0, 10);

function user(id: string, firstName: string, lastName: string, email: string, phone: string, platformRole: PlatformRole = 'USER'): User {
  return { id, firstName, lastName, fullName: `${firstName} ${lastName}`, email, phoneNumber: phone, accountStatus: 'ACTIVE' as AccountStatus, platformRole, emailVerifiedAt: iso(-30), createdAt: iso(-60) };
}

export function seedDb(): Db {
  const users: User[] = [
    user('u-amina', 'Amina', 'Yusuf', 'amina@example.com', '+2348012345678'),
    user('u-musa', 'Musa', 'Lawal', 'musa@example.com', '+2348098765432'),
    user('u-zainab', 'Zainab', 'Bello', 'zainab@example.com', '+2348033344556'),
    user('u-chidi', 'Chidi', 'Okafor', 'chidi@example.com', '+2348055566778'),
    user('u-fatima', 'Fatima', 'Adewale', 'fatima@example.com', '+2348077788990'),
    user('u-admin', 'Adashi', 'Administrator', 'admin@adashi.com', '+2348000000000', 'SUPER_ADMIN'),
    user('u-support', 'Grace', 'Support', 'support@adashi.com', '+2348000000001', 'PLATFORM_SUPPORT'),
    user('u-finance', 'Tunde', 'Finance', 'finance@adashi.com', '+2348000000002', 'PLATFORM_FINANCE'),
  ];
  const passwords: Record<string, string> = {};
  users.forEach((item) => { passwords[item.id] = item.platformRole === 'SUPER_ADMIN' ? 'Admin123!' : 'Password123!'; });

  const entitlements: Db['entitlements'] = users.filter((item) => item.platformRole === 'USER').map((item) => ({
    userId: item.id, entitlementType: 'FREE_STARTER' as const,
    status: item.id === 'u-musa' || item.id === 'u-zainab' ? 'AVAILABLE' : 'USED',
    memberLimit: 10,
    usedAt: item.id === 'u-amina' ? iso(-40) : null,
  }));

  const groups: Group[] = [
    {
      id: 'g-unity', name: 'Unity Community Adashi', description: 'Monthly rotational savings for the Unity community.',
      organiserId: 'u-amina', organiserName: 'Amina Yusuf', groupCode: 'ADS-UNITY1', groupType: 'ROTATIONAL',
      collectionMethod: 'ORGANISER' as CollectionMethod, status: 'ACTIVE', myRole: 'ORGANISER',
      membershipStatus: 'ACTIVE', memberCount: 5, memberLimit: 10, createdAt: iso(-45), activeRoundId: 'r-unity-1', activeRoundNumber: 1,
    },
    {
      id: 'g-family', name: 'Family Future Fund', description: 'Shared target savings for the extended family.',
      organiserId: 'u-musa', organiserName: 'Musa Lawal', groupCode: 'ADS-FAM001', groupType: 'TARGET_BASED',
      collectionMethod: 'BENEFICIARY' as CollectionMethod, status: 'ACTIVE', myRole: 'MEMBER',
      membershipStatus: 'ACTIVE', memberCount: 6, memberLimit: 10, createdAt: iso(-25), activeRoundId: 'r-family-1', activeRoundNumber: 1,
    },
    {
      id: 'g-weekly', name: 'Neighbourhood Weekly', description: 'A completed weekly rotational round.',
      organiserId: 'u-amina', organiserName: 'Amina Yusuf', groupCode: 'ADS-WEEK01', groupType: 'ROTATIONAL',
      collectionMethod: 'ORGANISER' as CollectionMethod, status: 'COMPLETED', myRole: 'ORGANISER',
      membershipStatus: 'ACTIVE', memberCount: 4, memberLimit: 10, createdAt: iso(-120), activeRoundId: null, activeRoundNumber: 1,
    },
    {
      id: 'g-circle', name: 'Savings Circle', description: 'Draft group waiting for configuration and activation.',
      organiserId: 'u-amina', organiserName: 'Amina Yusuf', groupCode: 'ADS-CIRC01', groupType: 'TARGET_BASED',
      collectionMethod: 'ORGANISER' as CollectionMethod, status: 'DRAFT', myRole: 'ORGANISER',
      membershipStatus: 'ACTIVE', memberCount: 1, memberLimit: 10, createdAt: iso(-2), activeRoundId: null, activeRoundNumber: null,
    },
  ];

  const memberships: Membership[] = [
    { id: 'm-1', groupId: 'g-unity', userId: 'u-amina', role: 'ORGANISER', status: 'ACTIVE', joinedAt: iso(-45) },
    { id: 'm-2', groupId: 'g-unity', userId: 'u-zainab', role: 'MEMBER', status: 'ACTIVE', joinedAt: iso(-44) },
    { id: 'm-3', groupId: 'g-unity', userId: 'u-chidi', role: 'MEMBER', status: 'ACTIVE', joinedAt: iso(-43) },
    { id: 'm-4', groupId: 'g-unity', userId: 'u-fatima', role: 'MEMBER', status: 'ACTIVE', joinedAt: iso(-42) },
    { id: 'm-5', groupId: 'g-unity', userId: 'u-musa', role: 'MEMBER', status: 'ACTIVE', joinedAt: iso(-41) },
    { id: 'm-6', groupId: 'g-family', userId: 'u-musa', role: 'ORGANISER', status: 'ACTIVE', joinedAt: iso(-25) },
    { id: 'm-7', groupId: 'g-family', userId: 'u-amina', role: 'MEMBER', status: 'ACTIVE', joinedAt: iso(-24) },
    { id: 'm-8', groupId: 'g-family', userId: 'u-zainab', role: 'MEMBER', status: 'ACTIVE', joinedAt: iso(-23) },
    { id: 'm-9', groupId: 'g-family', userId: 'u-chidi', role: 'MEMBER', status: 'ACTIVE', joinedAt: iso(-22) },
    { id: 'm-10', groupId: 'g-family', userId: 'u-fatima', role: 'MEMBER', status: 'ACTIVE', joinedAt: iso(-21) },
    { id: 'm-11', groupId: 'g-weekly', userId: 'u-amina', role: 'ORGANISER', status: 'ACTIVE', joinedAt: iso(-120) },
    { id: 'm-12', groupId: 'g-circle', userId: 'u-amina', role: 'ORGANISER', status: 'ACTIVE', joinedAt: iso(-2) },
  ];

  const unityMembers: RoundMember[] = [
    { id: 'rm-1', userId: 'u-amina', membershipId: 'm-1', name: 'Amina Yusuf', payoutPosition: 1, agreedContributionAmount: '20000.00', participationStatus: 'ACTIVE', eligibleForDistribution: true },
    { id: 'rm-2', userId: 'u-zainab', membershipId: 'm-2', name: 'Zainab Bello', payoutPosition: 2, agreedContributionAmount: '20000.00', participationStatus: 'ACTIVE', eligibleForDistribution: true },
    { id: 'rm-3', userId: 'u-chidi', membershipId: 'm-3', name: 'Chidi Okafor', payoutPosition: 3, agreedContributionAmount: '20000.00', participationStatus: 'ACTIVE', eligibleForDistribution: true },
    { id: 'rm-4', userId: 'u-fatima', membershipId: 'm-4', name: 'Fatima Adewale', payoutPosition: 4, agreedContributionAmount: '20000.00', participationStatus: 'ACTIVE', eligibleForDistribution: true },
    { id: 'rm-5', userId: 'u-musa', membershipId: 'm-5', name: 'Musa Lawal', payoutPosition: 5, agreedContributionAmount: '20000.00', participationStatus: 'ACTIVE', eligibleForDistribution: true },
  ];

  const familyMembers: RoundMember[] = [
    { id: 'rm-6', userId: 'u-musa', membershipId: 'm-6', name: 'Musa Lawal', payoutPosition: 1, agreedContributionAmount: '0.00', participationStatus: 'ACTIVE', eligibleForDistribution: true },
    { id: 'rm-7', userId: 'u-amina', membershipId: 'm-7', name: 'Amina Yusuf', payoutPosition: 2, agreedContributionAmount: '0.00', participationStatus: 'ACTIVE', eligibleForDistribution: true },
    { id: 'rm-8', userId: 'u-zainab', membershipId: 'm-8', name: 'Zainab Bello', payoutPosition: 3, agreedContributionAmount: '0.00', participationStatus: 'ACTIVE', eligibleForDistribution: true },
    { id: 'rm-9', userId: 'u-chidi', membershipId: 'm-9', name: 'Chidi Okafor', payoutPosition: 4, agreedContributionAmount: '0.00', participationStatus: 'ACTIVE', eligibleForDistribution: true },
    { id: 'rm-10', userId: 'u-fatima', membershipId: 'm-10', name: 'Fatima Adewale', payoutPosition: 5, agreedContributionAmount: '0.00', participationStatus: 'ACTIVE', eligibleForDistribution: true },
    { id: 'rm-11', userId: 'u-zainab', membershipId: 'm-8', name: 'Zainab Bello', payoutPosition: 6, agreedContributionAmount: '0.00', participationStatus: 'ACTIVE', eligibleForDistribution: true },
  ];

  const rounds: GroupRound[] = [
    {
      id: 'r-unity-1', groupId: 'g-unity', groupName: 'Unity Community Adashi', roundNumber: 1, groupType: 'ROTATIONAL',
      contributionAmount: '20000.00', contributionFrequency: 'MONTHLY' as Frequency, startDate: dateOnly(-60), expectedEndDate: dateOnly(-60 + 150),
      allowVariableContributions: false, status: 'IN_PROGRESS' as RoundStatus, memberCount: 5, planName: 'Starter', createdAt: iso(-45), members: unityMembers,
    },
    {
      id: 'r-family-1', groupId: 'g-family', groupName: 'Family Future Fund', roundNumber: 1, groupType: 'TARGET_BASED',
      contributionAmount: '0.00', contributionFrequency: 'MONTHLY' as Frequency, startDate: dateOnly(-25), targetAmount: '1000000.00', targetDeadline: dateOnly(120),
      allowVariableContributions: true, status: 'IN_PROGRESS' as RoundStatus, memberCount: 6, planName: 'Starter', createdAt: iso(-25), members: familyMembers,
    },
    {
      id: 'r-weekly-1', groupId: 'g-weekly', groupName: 'Neighbourhood Weekly', roundNumber: 1, groupType: 'ROTATIONAL',
      contributionAmount: '5000.00', contributionFrequency: 'WEEKLY' as Frequency, startDate: dateOnly(-120), expectedEndDate: dateOnly(-92),
      allowVariableContributions: false, status: 'COMPLETED' as RoundStatus, memberCount: 4, planName: 'Starter', createdAt: iso(-120),
      members: unityMembers.slice(0, 4).map((member, index) => ({ ...member, id: `rm-w-${index + 1}`, payoutPosition: index + 1 })),
    },
  ];

  const cycles: ContributionCycle[] = unityMembers.map((member, index) => ({
    id: `c-unity-${index + 1}`, groupRoundId: 'r-unity-1', cycleNumber: index + 1, beneficiaryRoundMemberId: member.id,
    beneficiaryName: member.name, dueDate: dateOnly(-60 + index * 30), cycleStartDate: dateOnly(-60 + index * 30),
    cycleEndDate: dateOnly(-31 + index * 30), status: index === 0 ? 'CLOSED' : index === 1 ? 'OPEN' : 'UPCOMING',
    payoutId: index === 0 ? 'p-1' : index === 1 ? 'p-2' : undefined,
  }));

  const contributions: Contribution[] = [];
  cycles.slice(0, 2).forEach((cycle, cycleIndex) => {
    unityMembers.forEach((member, memberIndex) => {
      const status: ContributionStatus = cycleIndex === 0 ? 'VERIFIED' : memberIndex < 3 ? 'VERIFIED' : memberIndex === 3 ? 'REPORTED' : 'EXPECTED';
      if (status === 'EXPECTED') return;
      contributions.push({
        id: `con-${cycleIndex}-${memberIndex}`, groupId: 'g-unity', groupRoundId: 'r-unity-1', contributionCycleId: cycle.id,
        memberId: member.userId, memberName: member.name, amount: '20000.00', currency: 'NGN', paymentMethod: 'BANK_TRANSFER',
        collectionMethod: 'ORGANISER', transactionReference: `TRF-${cycleIndex}${memberIndex}2026`, paymentDate: iso(-58 + cycleIndex * 30 + memberIndex),
        status, reportedAt: iso(-57 + cycleIndex * 30 + memberIndex), verifiedBy: status === 'VERIFIED' ? 'u-amina' : undefined,
        verifiedAt: status === 'VERIFIED' ? iso(-56 + cycleIndex * 30 + memberIndex) : undefined,
      });
    });
  });

  const familyAmounts = ['150000.00', '120000.00', '100000.00', '95000.00', '90000.00', '85000.00'];
  familyMembers.forEach((member, index) => {
    contributions.push({
      id: `con-family-${index}`, groupId: 'g-family', groupRoundId: 'r-family-1', memberId: member.userId, memberName: member.name,
      amount: familyAmounts[index], currency: 'NGN', paymentMethod: 'BANK_TRANSFER', collectionMethod: 'BENEFICIARY',
      transactionReference: `FAM-${index}2026`, paymentDate: iso(-20 + index), status: 'VERIFIED', reportedAt: iso(-20 + index),
      verifiedBy: 'u-musa', verifiedAt: iso(-19 + index),
    });
  });

  const payouts: Payout[] = [
    {
      id: 'p-1', groupId: 'g-unity', groupRoundId: 'r-unity-1', contributionCycleId: 'c-unity-1', beneficiaryId: 'u-amina', beneficiaryName: 'Amina Yusuf',
      amount: '100000.00', currency: 'NGN', paymentMethod: 'BANK_TRANSFER', paymentReference: 'PAY-UNITY-001', status: 'CONFIRMED_BY_MEMBER',
      sentAt: iso(-30), sentBy: 'u-amina', confirmationDeadline: iso(-28), confirmedAt: iso(-29), confirmedBy: 'u-amina', confirmationMethod: 'MEMBER',
      receipt: { id: 'rec-1', receiptNumber: 'ADS-PAY-2026-000001', status: 'AVAILABLE', generatedAt: iso(-30), currentStatus: 'CONFIRMED_BY_MEMBER' }, createdAt: iso(-31),
    },
    {
      id: 'p-2', groupId: 'g-unity', groupRoundId: 'r-unity-1', contributionCycleId: 'c-unity-2', beneficiaryId: 'u-zainab', beneficiaryName: 'Zainab Bello',
      amount: '100000.00', currency: 'NGN', paymentMethod: 'BANK_TRANSFER', paymentReference: 'PAY-UNITY-002', status: 'SENT',
      sentAt: iso(0, -6), sentBy: 'u-amina', confirmationDeadline: iso(0, 42), note: 'Transfer completed via bank app.',
      receipt: { id: 'rec-2', receiptNumber: 'ADS-PAY-2026-000002', status: 'AVAILABLE', generatedAt: iso(0, -6), currentStatus: 'SENT' }, createdAt: iso(0, -7),
    },
    {
      id: 'p-3', groupId: 'g-weekly', groupRoundId: 'r-weekly-1', beneficiaryId: 'u-chidi', beneficiaryName: 'Chidi Okafor',
      amount: '20000.00', currency: 'NGN', paymentMethod: 'CASH', paymentReference: 'CASH-REF-03', status: 'CONFIRMED_BY_ORGANISER',
      sentAt: iso(-100), sentBy: 'u-amina', confirmationDeadline: iso(-98), confirmedAt: iso(-97), confirmedBy: 'u-amina', confirmationMethod: 'ORGANISER',
      organiserConfirmationReason: 'Beneficiary did not respond within 48 hours; cash handover witnessed.',
      receipt: { id: 'rec-3', receiptNumber: 'ADS-PAY-2026-000003', status: 'AVAILABLE', generatedAt: iso(-100), currentStatus: 'CONFIRMED_BY_ORGANISER' }, createdAt: iso(-101),
    },
    {
      id: 'p-4', groupId: 'g-weekly', groupRoundId: 'r-weekly-1', beneficiaryId: 'u-fatima', beneficiaryName: 'Fatima Adewale',
      amount: '20000.00', currency: 'NGN', paymentMethod: 'BANK_TRANSFER', paymentReference: 'CASH-REF-04', status: 'SENT',
      sentAt: iso(0, -60), sentBy: 'u-amina', confirmationDeadline: iso(0, -12),
      receipt: { id: 'rec-4', receiptNumber: 'ADS-PAY-2026-000004', status: 'AVAILABLE', generatedAt: iso(0, -60), currentStatus: 'SENT' }, createdAt: iso(0, -61),
    },
  ];

  const distributions: TargetDistribution[] = [];

  const withdrawals: WithdrawalRequest[] = [
    {
      id: 'w-1', groupId: 'g-unity', groupRoundId: 'r-unity-1', memberId: 'u-musa', memberName: 'Musa Lawal',
      reason: 'Relocating for work and unable to continue the monthly schedule.', status: 'PENDING',
      calculatedContributionTotal: '0.00', amountAlreadyReceived: '0.00', proposedRefundAmount: '0.00', createdAt: iso(-1),
    },
  ];

  const refunds: Refund[] = [];

  const purchases: Purchase[] = [
    { id: 'pur-1', groupId: 'g-unity', groupRoundId: 'r-unity-1', purchaserId: 'u-amina', planId: 'plan-starter', planName: 'Starter', purchaseType: 'NEW_ROUND', amount: '1000.00', currency: 'NGN', paymentStatus: 'SUCCESSFUL', paymentReference: 'ADASHI-2026-000001', provider: 'MANUAL', paymentDate: iso(-45), createdAt: iso(-45) },
    { id: 'pur-2', groupId: 'g-family', groupRoundId: 'r-family-1', purchaserId: 'u-musa', planId: 'plan-starter', planName: 'Starter', purchaseType: 'NEW_ROUND', amount: '1000.00', currency: 'NGN', paymentStatus: 'SUCCESSFUL', paymentReference: 'ADASHI-2026-000002', provider: 'MANUAL', paymentDate: iso(-25), createdAt: iso(-25) },
    { id: 'pur-3', groupId: 'g-circle', groupRoundId: '', purchaserId: 'u-amina', planId: 'plan-standard', planName: 'Standard', purchaseType: 'NEW_ROUND', amount: '2000.00', currency: 'NGN', paymentStatus: 'PENDING', paymentReference: 'ADASHI-2026-000003', provider: 'MANUAL', createdAt: iso(-2) },
  ];

  const notifications: NotificationItem[] = [
    { id: 'n-1', userId: 'u-amina', groupId: 'g-unity', title: 'Payment awaiting verification', message: 'Fatima Adewale reported a contribution of ₦20,000.00.', category: 'CONTRIBUTION', referenceType: 'contribution', referenceId: 'con-1-3', isRead: false, createdAt: iso(0, -2) },
    { id: 'n-2', userId: 'u-amina', groupId: 'g-unity', title: 'Withdrawal request received', message: 'Musa Lawal requested to withdraw from Unity Community Adashi.', category: 'WITHDRAWAL', referenceType: 'withdrawal', referenceId: 'w-1', isRead: false, createdAt: iso(-1) },
    { id: 'n-3', userId: 'u-amina', groupId: 'g-unity', title: 'Payout confirmation deadline passed', message: 'A payout in Neighbourhood Weekly can now be confirmed on behalf of the member.', category: 'PAYOUT', referenceType: 'payout', referenceId: 'p-4', isRead: false, createdAt: iso(0, -10) },
    { id: 'n-4', userId: 'u-amina', groupId: 'g-unity', title: 'Contribution verified', message: 'Your ₦20,000.00 contribution was verified.', category: 'CONTRIBUTION', referenceId: 'con-0-0', isRead: true, createdAt: iso(-3) },
    { id: 'n-5', userId: 'u-musa', groupId: 'g-unity', title: 'Payout marked as sent to you', message: 'Zainab Bello’s cycle payout has been recorded as sent.', category: 'PAYOUT', referenceId: 'p-2', isRead: false, createdAt: iso(0, -6) },
    { id: 'n-6', userId: 'u-musa', groupId: 'g-family', title: 'Your contribution was verified', message: '₦150,000.00 towards Family Future Fund was verified.', category: 'CONTRIBUTION', isRead: true, createdAt: iso(-19) },
  ];

  const auditLogs: AuditLog[] = [
    { id: 'a-1', actorUserId: 'u-amina', actorName: 'Amina Yusuf', action: 'CONTRIBUTION_VERIFIED', resourceType: 'contribution', resourceId: 'con-0-0', reason: 'Bank transfer confirmed', createdAt: iso(-3) },
    { id: 'a-2', actorUserId: 'u-amina', actorName: 'Amina Yusuf', action: 'PAYOUT_MARKED_SENT', resourceType: 'payout', resourceId: 'p-2', reason: 'Transfer completed via bank app', createdAt: iso(0, -6) },
    { id: 'a-3', actorUserId: 'u-musa', actorName: 'Musa Lawal', action: 'WITHDRAWAL_REQUESTED', resourceType: 'withdrawal', resourceId: 'w-1', createdAt: iso(-1) },
    { id: 'a-4', actorUserId: 'u-admin', actorName: 'Adashi Administrator', action: 'PURCHASE_VERIFIED', resourceType: 'purchase', resourceId: 'pur-1', createdAt: iso(-45) },
  ];

  return {
    users, passwords, sessions: {}, entitlements, plans: [...PLANS], groups, memberships, rounds, cycles,
    contributions, payouts, distributions, withdrawals, refunds, purchases, notifications, auditLogs,
    disputes: [{ id: 'd-1', payoutId: 'p-3', raisedBy: 'u-chidi', reason: 'I did not receive the cash payment as recorded.', status: 'OPEN', createdAt: iso(-95) }],
    settings: { platformName: 'Adashi', supportEmail: 'support@adashi.com', defaultCurrency: 'NGN', maintenanceMode: false },
  };
}

let memoryDb: Db | null = null;

export function getDb(): Db {
  if (typeof window === 'undefined') {
    if (!memoryDb) memoryDb = seedDb();
    return memoryDb;
  }
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as Db;
      if (parsed?.users?.length && Array.isArray(parsed.groups)) return parsed;
    }
  } catch { /* fall through to a fresh seed */ }
  const fresh = seedDb();
  saveDb(fresh);
  return fresh;
}

export function saveDb(db: Db) {
  if (typeof window === 'undefined') { memoryDb = db; return; }
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); } catch { memoryDb = db; }
}

export function resetDb() {
  memoryDb = null;
  if (typeof window !== 'undefined') window.localStorage.removeItem(STORAGE_KEY);
  return getDb();
}

export function notify(db: Db, userId: string, title: string, message: string, category: NotificationItem['category'], referenceType?: string, referenceId?: string) {
  db.notifications.unshift({ id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, userId, title, message, category, referenceType, referenceId, isRead: false, createdAt: new Date().toISOString() });
}

export function audit(db: Db, userId: string, action: string, resourceType: string, resourceId: string, reason?: string, beforeState?: string, afterState?: string) {
  const actor = db.users.find((item) => item.id === userId);
  db.auditLogs.unshift({ id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, actorUserId: userId, actorName: actor?.fullName ?? 'System', action, resourceType, resourceId, reason, beforeState, afterState, createdAt: new Date().toISOString() });
}
