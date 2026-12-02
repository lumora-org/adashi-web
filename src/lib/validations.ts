import { z } from 'zod';

export const registerSchema = z.object({
  firstName: z.string().trim().min(2, 'Enter your first name').max(100),
  lastName: z.string().trim().min(2, 'Enter your last name').max(100),
  email: z.string().trim().email('Enter a valid email address'),
  phoneNumber: z.string().trim().min(10, 'Enter a valid phone number').max(20),
  password: z.string().min(8, 'Use at least 8 characters').regex(/[A-Z]/, 'Include an uppercase letter').regex(/[0-9]/, 'Include a number'),
  confirmPassword: z.string(),
  terms: z.literal(true, { message: 'You must accept the terms and privacy policy' }),
}).refine((value) => value.password === value.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

export const forgotPasswordSchema = z.object({ email: z.string().trim().email('Enter a valid email address') });

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(8, 'Use at least 8 characters'),
  confirmPassword: z.string(),
}).refine((value) => value.newPassword === value.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });

export const groupSchema = z.object({
  name: z.string().trim().min(3, 'Enter a group name').max(150),
  description: z.string().max(500).optional().or(z.literal('')),
  groupType: z.enum(['ROTATIONAL', 'TARGET_BASED']),
  collectionMethod: z.enum(['ORGANISER', 'BENEFICIARY']),
  contributionAmount: z.string().optional(),
  contributionFrequency: z.enum(['DAILY', 'WEEKLY', 'BIWEEKLY', 'EVERY_THREE_WEEKS', 'MONTHLY']).optional(),
  startDate: z.string().optional(),
  targetAmount: z.string().optional(),
  targetDeadline: z.string().optional(),
  allowVariableContributions: z.boolean().optional(),
  memberLimit: z.number().int().min(2).max(500),
  beneficiaryOrder: z.array(z.string()).optional(),
  activation: z.enum(['FREE', 'PURCHASE']),
  planId: z.string().optional(),
});

export const roundSchema = z.object({
  groupType: z.enum(['ROTATIONAL', 'TARGET_BASED']),
  contributionAmount: z.string().optional(),
  contributionFrequency: z.enum(['DAILY', 'WEEKLY', 'BIWEEKLY', 'EVERY_THREE_WEEKS', 'MONTHLY']).optional(),
  startDate: z.string().min(1, 'Choose a start date'),
  expectedEndDate: z.string().optional(),
  targetAmount: z.string().optional(),
  targetDeadline: z.string().optional(),
  allowVariableContributions: z.boolean().optional(),
  payoutOrder: z.array(z.string()).optional(),
});

export const contributionSchema = z.object({
  amount: z.string().min(1, 'Enter the amount paid'),
  paymentDate: z.string().min(1, 'Enter the payment date'),
  paymentMethod: z.enum(['BANK_TRANSFER', 'CASH', 'OTHER']),
  transactionReference: z.string().max(150).optional().or(z.literal('')),
  evidenceName: z.string().max(255).optional().or(z.literal('')),
  note: z.string().max(500).optional().or(z.literal('')),
});

export const decisionSchema = z.object({
  decision: z.enum(['VERIFY', 'REJECT']),
  reason: z.string().optional(),
  note: z.string().optional(),
});

export const markSentSchema = z.object({
  amount: z.string().min(1),
  paymentMethod: z.enum(['BANK_TRANSFER', 'CASH', 'OTHER']),
  paymentReference: z.string().min(3, 'Enter a transfer reference').max(150),
  paymentDate: z.string().min(1),
  note: z.string().max(500).optional().or(z.literal('')),
});

export const confirmPayoutSchema = z.object({ confirmationNote: z.string().min(3, 'Add a short confirmation note').max(500) });

export const confirmOnBehalfSchema = z.object({
  reason: z.string().min(5, 'Explain why you are confirming on behalf of the member').max(500),
  evidenceReference: z.string().max(150).optional().or(z.literal('')),
});

export const disputeSchema = z.object({
  reason: z.string().min(5, 'Explain the dispute').max(500),
  evidenceReference: z.string().max(150).optional().or(z.literal('')),
});

export const withdrawalSchema = z.object({
  reason: z.string().min(5, 'Tell us why you are withdrawing').max(500),
  note: z.string().max(500).optional().or(z.literal('')),
});

export const purchaseSchema = z.object({
  planId: z.string().min(1),
  paymentMethod: z.enum(['BANK_TRANSFER', 'CASH', 'OTHER']),
  paymentReference: z.string().min(3).max(150),
  paymentDate: z.string().min(1),
  note: z.string().max(500).optional().or(z.literal('')),
});

export const inviteSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').optional().or(z.literal('')),
  phoneNumber: z.string().trim().min(10).optional().or(z.literal('')),
  firstName: z.string().trim().min(2).optional().or(z.literal('')),
  lastName: z.string().trim().min(2).optional().or(z.literal('')),
}).refine((value) => Boolean(value.email || value.phoneNumber), { message: 'Provide an email address or phone number' });

export const profileSchema = z.object({
  firstName: z.string().trim().min(2).max(100),
  lastName: z.string().trim().min(2).max(100),
  phoneNumber: z.string().trim().min(10).max(20),
});
