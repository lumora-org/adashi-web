export type GroupType = 'ROTATIONAL' | 'TARGET_BASED';
export type CollectionMethod = 'ORGANISER' | 'BENEFICIARY' | 'ORGANISER_COLLECTION' | 'DIRECT_BENEFICIARY_COLLECTION';
export type Frequency = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'EVERY_TWO_WEEKS' | 'EVERY_THREE_WEEKS' | 'MONTHLY';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
export type GroupStatus = 'DRAFT' | 'PENDING_PAYMENT' | 'ACTIVE' | 'COMPLETED' | 'SUSPENDED' | 'CLOSED';
export type GroupRole = 'ORGANISER' | 'MEMBER';
export type MembershipStatus = 'INVITED' | 'PENDING' | 'ACTIVE' | 'WITHDRAWAL_PENDING' | 'WITHDRAWN' | 'REMOVED';
export type RoundStatus = 'DRAFT' | 'PENDING_PAYMENT' | 'ACTIVE' | 'IN_PROGRESS' | 'AWAITING_DISTRIBUTION' | 'COMPLETED' | 'CANCELLED';
export type ParticipationStatus = 'ACTIVE' | 'WITHDRAWAL_PENDING' | 'WITHDRAWN' | 'EXCLUDED';
export type EntitlementStatus = 'AVAILABLE' | 'RESERVED' | 'USED' | 'REVOKED';
export type PurchaseStatus = 'PENDING' | 'PENDING_PAYMENT' | 'PAYMENT_REPORTED' | 'SUCCESSFUL' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
export type ContributionStatus = 'EXPECTED' | 'REPORTED' | 'VERIFIED' | 'REJECTED' | 'OVERDUE' | 'REVERSED';
export type CycleStatus = 'UPCOMING' | 'OPEN' | 'CLOSED' | 'CANCELLED';
export type PayoutStatus = 'PENDING' | 'APPROVED' | 'SENT' | 'CONFIRMED_BY_MEMBER' | 'CONFIRMED_BY_ORGANISER' | 'DISPUTED' | 'CANCELLED';
export type ReceiptStatus = 'GENERATING' | 'AVAILABLE' | 'FAILED' | 'SUPERSEDED';
export type WithdrawalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SETTLEMENT_PENDING' | 'SETTLED' | 'CANCELLED';
export type RefundStatus = 'PENDING' | 'SENT' | 'CONFIRMED' | 'DISPUTED' | 'CANCELLED';
export type DistributionStatus = 'PENDING' | 'DRAFT' | 'CALCULATED' | 'PENDING_APPROVAL' | 'APPROVED' | 'DISTRIBUTING' | 'COMPLETED' | 'CANCELLED';
export type PlatformRole = 'USER' | 'SUPER_ADMIN' | 'PLATFORM_ADMIN' | 'PLATFORM_SUPPORT' | 'PLATFORM_FINANCE' | 'PLATFORM_AUDITOR';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  accountStatus: AccountStatus;
  platformRole: PlatformRole;
  profileImage?: string;
  emailVerifiedAt?: string | null;
  createdAt: string;
}

export interface Plan {
  id: string;
  name: string;
  code: string;
  memberLimit: number;
  price: string;
  currency: string;
  billingType: 'FREE' | 'ONE_TIME';
  description: string;
  isActive: boolean;
}

export interface Entitlement {
  entitlementType: 'FREE_STARTER';
  status: EntitlementStatus;
  memberLimit: number;
  usedAt: string | null;
  reservedAt?: string | null;
  reservationId?: string | null;
}

export interface Group {
  id: string;
  name: string;
  description: string;
  organiserId: string;
  organiserName: string;
  groupCode: string;
  groupType: GroupType;
  collectionMethod: CollectionMethod;
  status: GroupStatus;
  myRole: GroupRole;
  membershipStatus: MembershipStatus;
  memberCount: number;
  memberLimit: number;
  createdAt: string;
  activeRoundId?: string | null;
  activeRoundNumber?: number | null;
}

export interface RoundMember {
  id: string;
  userId: string;
  membershipId: string;
  name: string;
  payoutPosition: number;
  agreedContributionAmount: string;
  participationStatus: ParticipationStatus;
  eligibleForDistribution: boolean;
}

export interface GroupRound {
  id: string;
  groupId: string;
  groupName: string;
  roundNumber: number;
  groupType: GroupType;
  contributionAmount: string;
  contributionFrequency: Frequency;
  startDate: string;
  expectedEndDate?: string;
  actualEndDate?: string;
  targetAmount?: string;
  allowVariableContributions: boolean;
  targetDeadline?: string;
  status: RoundStatus;
  memberCount: number;
  planName: string;
  createdAt: string;
  members: RoundMember[];
}

export interface ContributionCycle {
  id: string;
  groupRoundId: string;
  cycleNumber: number;
  beneficiaryRoundMemberId?: string;
  beneficiaryName: string;
  dueDate: string;
  cycleStartDate: string;
  cycleEndDate: string;
  status: CycleStatus;
  payoutId?: string;
}

export interface Contribution {
  id: string;
  groupId: string;
  groupRoundId: string;
  contributionCycleId?: string;
  memberId: string;
  memberName: string;
  amount: string;
  currency: string;
  paymentMethod: 'BANK_TRANSFER' | 'CASH' | 'OTHER';
  collectionMethod: CollectionMethod;
  transactionReference?: string;
  paymentDate: string;
  status: ContributionStatus;
  reportedAt: string;
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
  note?: string;
  evidenceName?: string;
}

export interface PayoutReceipt {
  id: string;
  receiptNumber: string;
  status: ReceiptStatus;
  generatedAt?: string;
  currentStatus?: string;
}

export interface Payout {
  id: string;
  groupId: string;
  groupRoundId: string;
  contributionCycleId?: string;
  beneficiaryId: string;
  beneficiaryName: string;
  amount: string;
  currency: string;
  paymentMethod: 'BANK_TRANSFER' | 'CASH' | 'OTHER';
  paymentReference?: string;
  status: PayoutStatus;
  sentAt?: string;
  sentBy?: string;
  confirmationDeadline?: string;
  confirmedAt?: string;
  confirmedBy?: string;
  confirmationMethod?: 'MEMBER' | 'ORGANISER';
  organiserConfirmationReason?: string;
  disputeReason?: string;
  note?: string;
  receipt?: PayoutReceipt;
  createdAt: string;
}

export interface DistributionItem {
  id: string;
  memberId: string;
  memberName: string;
  allocatedAmount: string;
  payoutId?: string;
  status: 'PENDING' | 'PAID' | 'DISPUTED' | 'CANCELLED';
}

export interface TargetDistribution {
  id: string;
  groupRoundId: string;
  totalVerifiedContributions: string;
  totalDistributableAmount: string;
  eligibleMemberCount: number;
  equalShareAmount: string;
  remainingMinorUnits: string;
  status: DistributionStatus;
  calculatedAt: string;
  approvedAt?: string;
  items: DistributionItem[];
}

export interface WithdrawalRequest {
  id: string;
  groupId: string;
  groupRoundId: string;
  memberId: string;
  memberName: string;
  reason: string;
  status: WithdrawalStatus;
  calculatedContributionTotal: string;
  amountAlreadyReceived: string;
  proposedRefundAmount: string;
  approvedRefundAmount?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface Refund {
  id: string;
  withdrawalRequestId: string;
  groupRoundId: string;
  memberId: string;
  amount: string;
  paymentMethod: 'BANK_TRANSFER' | 'CASH' | 'OTHER';
  transactionReference?: string;
  status: RefundStatus;
  sentAt?: string;
  confirmedAt?: string;
}

export interface Purchase {
  id: string;
  groupId: string;
  groupRoundId: string;
  purchaserId: string;
  planId: string;
  planName: string;
  purchaseType: 'NEW_ROUND' | 'UPGRADE';
  amount: string;
  currency: string;
  paymentStatus: PurchaseStatus;
  paymentReference: string;
  provider: string;
  evidenceName?: string;
  paymentDate?: string;
  verificationReference?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  groupId?: string;
  title: string;
  message: string;
  category: 'GROUP' | 'CONTRIBUTION' | 'PAYOUT' | 'WITHDRAWAL' | 'REFUND' | 'SYSTEM' | 'BILLING';
  referenceType?: string;
  referenceId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorUserId: string;
  actorName: string;
  action: string;
  resourceType: string;
  resourceId: string;
  reason?: string;
  beforeState?: string;
  afterState?: string;
  createdAt: string;
}

export interface AdminUserView extends User {
  groupsCount: number;
  lastLogin?: string;
  verificationStatus: 'VERIFIED' | 'PENDING';
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: { page?: number; limit?: number; total?: number; totalPages?: number; timestamp?: string; path?: string } | null;
  error?: { code?: string; details?: unknown; message?: string };
  errorCode?: string;
}

export interface DashboardSummary {
  organiserGroupsCount: number;
  memberGroupsCount: number;
  activeRounds: number;
  totalVerifiedContributions: string;
  outstandingContributions: string;
  pendingConfirmations: number;
  pendingWithdrawals: number;
  pendingContributions: number;
  unreadNotifications: number;
  expectedPayout: string;
  verifiedContributions: string;
  upcomingDeadline?: string;
}

export interface GroupFinancialSummary {
  currency: string;
  totalExpected: string;
  totalVerified: string;
  totalReported: string;
  totalOutstanding: string;
  totalPayouts: string;
  confirmedPayouts: string;
  awaitingConfirmation: string;
  disputedPayouts: string;
  pendingWithdrawals: number;
  refundObligations: string;
  roundStatus?: RoundStatus;
}

export interface MemberFinancialSummary {
  currency: string;
  verifiedContributions: string;
  verifiedContributionCount: number;
  pendingContributions: string;
  rejectedContributions: string;
  outstandingContributions: string;
  amountReceived: string;
  expectedPayout: string;
}

export interface AdminDashboard {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  totalGroups: number;
  activeGroups: number;
  activeRounds: number;
  completedRounds: number;
  pendingPurchases: number;
  verifiedRevenue: string;
  pendingDisputes: number;
  registrations: { month: string; count: number }[];
  groupsCreated: { month: string; count: number }[];
  revenueByMonth: { month: string; amount: number }[];
  roundStatuses: { status: string; count: number }[];
  recentActivity: AuditLog[];
}
