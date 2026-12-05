export type UserRole = 'customer' | 'admin' | 'support';
export type OnboardingStage = 'EMAIL_VERIFICATION' | 'ACCOUNT_VERIFICATION' | 'LEGAL_ACCEPTANCE' | 'ACTIVE';

export interface ApiSessionUser {
  userId: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  accountVerified: boolean;
  onboardingStage?: OnboardingStage;
}

export interface AuthMeResponse {
  authenticated: boolean;
  code?: string;
  csrfToken?: string;
  user?: ApiSessionUser;
}

export interface AccountVerificationSummary {
  feePaid: boolean;
  amountPaid: number;
  currency: string;
  paidAt?: string | Date | null;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  verificationMethod?: string | null;
  status?: string;
}
