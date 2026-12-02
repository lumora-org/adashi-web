import type { ContributionStatus, Frequency, GroupStatus, GroupType, PayoutStatus, RoundStatus, CollectionMethod } from '@/types';

export const PLANS = [
  { id: 'plan-starter', code: 'STARTER', name: 'Starter', memberLimit: 10, price: '1000.00', currency: 'NGN', billingType: 'ONE_TIME' as const, description: 'For small groups of up to 10 members', isActive: true },
  { id: 'plan-standard', code: 'STANDARD', name: 'Standard', memberLimit: 20, price: '2000.00', currency: 'NGN', billingType: 'ONE_TIME' as const, description: 'For growing groups of up to 20 members', isActive: true },
  { id: 'plan-premium', code: 'PREMIUM', name: 'Premium', memberLimit: 50, price: '3500.00', currency: 'NGN', billingType: 'ONE_TIME' as const, description: 'For larger groups of up to 50 members', isActive: true },
  { id: 'plan-enterprise', code: 'ENTERPRISE', name: 'Enterprise', memberLimit: 500, price: '0.00', currency: 'NGN', billingType: 'ONE_TIME' as const, description: 'Custom groups — contact our team', isActive: true },
];

export const FREQUENCIES: { value: Frequency; label: string; days: number }[] = [
  { value: 'DAILY', label: 'Daily', days: 1 },
  { value: 'WEEKLY', label: 'Weekly', days: 7 },
  { value: 'BIWEEKLY', label: 'Every two weeks', days: 14 },
  { value: 'EVERY_THREE_WEEKS', label: 'Every three weeks', days: 21 },
  { value: 'MONTHLY', label: 'Monthly', days: 30 },
];

export const GROUP_TYPES: { value: GroupType; label: string; description: string }[] = [
  { value: 'ROTATIONAL', label: 'Rotational Adashi', description: 'Each cycle, one member receives the collected contributions in an agreed order.' },
  { value: 'TARGET_BASED', label: 'Target-Based Adashi', description: 'Everyone saves towards a shared target, then shares are distributed equally.' },
];

export const COLLECTION_METHODS: { value: CollectionMethod; label: string; description: string }[] = [
  { value: 'ORGANISER', label: 'Organiser collection', description: 'Members transfer to the organiser, who records and verifies each payment.' },
  { value: 'BENEFICIARY', label: 'Direct beneficiary collection', description: 'Members transfer directly to the beneficiary for the current cycle.' },
];

export const CONTRIBUTION_STATUS_LABEL: Record<ContributionStatus, string> = {
  EXPECTED: 'Awaiting payment',
  REPORTED: 'Awaiting verification',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
  OVERDUE: 'Overdue',
  REVERSED: 'Reversed',
};

export const PAYOUT_STATUS_LABEL: Record<PayoutStatus, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  SENT: 'Sent — awaiting confirmation',
  CONFIRMED_BY_MEMBER: 'Confirmed by member',
  CONFIRMED_BY_ORGANISER: 'Confirmed by organiser',
  DISPUTED: 'Disputed',
  CANCELLED: 'Cancelled',
};

export const GROUP_STATUS_LABEL: Record<GroupStatus, string> = {
  DRAFT: 'Draft',
  PENDING_PAYMENT: 'Pending payment',
  ACTIVE: 'Active',
  COMPLETED: 'Completed',
  SUSPENDED: 'Suspended',
  CLOSED: 'Closed',
};

export const ROUND_STATUS_LABEL: Record<RoundStatus, string> = {
  DRAFT: 'Draft',
  PENDING_PAYMENT: 'Pending payment',
  ACTIVE: 'Active',
  IN_PROGRESS: 'In progress',
  AWAITING_DISTRIBUTION: 'Awaiting distribution',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const PLATFORM_PERMISSIONS = [
  'users.read', 'users.manage', 'groups.read', 'groups.manage', 'rounds.read', 'rounds.manage',
  'billing.read', 'billing.verify', 'plans.manage', 'entitlements.read', 'financial.read',
  'disputes.read', 'disputes.manage', 'reports.read', 'administrators.manage', 'settings.manage', 'audit.read',
] as const;

export const ROLE_PERMISSIONS: Record<string, readonly string[]> = {
  SUPER_ADMIN: PLATFORM_PERMISSIONS,
  PLATFORM_ADMIN: ['users.read', 'users.manage', 'groups.read', 'groups.manage', 'rounds.read', 'billing.read', 'financial.read', 'disputes.read', 'reports.read'],
  PLATFORM_SUPPORT: ['users.read', 'groups.read', 'disputes.read', 'disputes.manage'],
  PLATFORM_FINANCE: ['billing.read', 'billing.verify', 'plans.manage', 'financial.read', 'reports.read'],
  PLATFORM_AUDITOR: ['users.read', 'groups.read', 'rounds.read', 'billing.read', 'financial.read', 'disputes.read', 'entitlements.read', 'reports.read', 'audit.read'],
};

export const FAQ_ITEMS = [
  { q: 'What is Adashi?', a: 'Adashi is a mobile-first platform that helps Nigerian groups organise contributions, track payments, manage payout turns and keep transparent financial records. The platform records activity — it does not hold your group’s money.' },
  { q: 'What is Rotational Adashi?', a: 'Members contribute on an agreed schedule (daily, weekly, every two weeks, every three weeks or monthly). Each cycle’s collected contributions go to one designated beneficiary, following an agreed order.' },
  { q: 'What is Target-Based Adashi?', a: 'Members contribute towards a shared savings target. When the target is reached and the organiser approves the calculation, the distributable amount is shared equally among eligible members.' },
  { q: 'Can I create multiple groups?', a: 'Yes. You can create and organise multiple groups, and you can also join groups created by other people. Your role is specific to each group.' },
  { q: 'Can I join multiple groups?', a: 'Yes. Accept an invitation from an organiser, and you can participate in as many groups as you like.' },
  { q: 'Is there a free plan?', a: 'Every registered user receives one free Starter activation for up to 10 members. Additional rounds and larger groups use a one-time purchase.' },
  { q: 'Can I use Adashi without online payments?', a: 'Yes. Contributions are paid outside the platform by bank transfer or cash and reported in Adashi for the organiser to verify. Platform round purchases can be reported and verified manually in the MVP.' },
  { q: 'How are contributions verified?', a: 'A reported payment is only marked “Awaiting verification” until the organiser checks it and records evidence. Reported payments are never treated as verified money.' },
  { q: 'How does payout confirmation work?', a: 'When the organiser marks a payout as sent, you have 48 hours to confirm receipt. After that window, an organiser may record confirmation on your behalf with a documented reason — and you can still dispute it.' },
  { q: 'What happens if a member wants to leave?', a: 'A member submits a withdrawal request with a reason. The organiser reviews a settlement calculated from verified contributions, any payouts already received and outstanding obligations.' },
  { q: 'Can I start a new round?', a: 'Yes, after the current round is complete. The group keeps its identity and history; a new round requires a valid purchase (your free Starter activation is one-time only).' },
  { q: 'How do I download receipts?', a: 'Open Receipts from your dashboard and download the PDF for any available payout receipt. Receipts are private to the organiser and the beneficiary.' },
];
