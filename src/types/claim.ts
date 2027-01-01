export type QaStatus = 'ready' | 'needs_review' | 'flagged';

export type AppMode = 'demo' | 'live';

export type ThemeMode = 'light' | 'dark';

export interface ClaimLineItem {
  id: string;
  code: string;
  description: string;
  amount: number;
}

export interface ClaimRecord {
  id: string;
  patientName: string;
  policyNumber: string;
  payerName: string;
  serviceCategory: string;
  admissionDate: string; // YYYY-MM-DD
  dischargeDate: string; // YYYY-MM-DD
  billedAmount: number;
  policyLimit: number;
  lineItems: ClaimLineItem[];
  notes: string;
  createdAt: string; // ISO string
  isSynthetic: boolean;
}

export type CheckSeverity = 'pass' | 'warning' | 'issue';

export interface DeterministicCheck {
  id: string;
  label: string;
  category: 'dates' | 'totals' | 'policy_limit' | 'completeness';
  severity: CheckSeverity;
  detail: string;
}

export interface PolicyRule {
  id: string;
  policyPrefix: string;
  payerName: string;
  planTier: string;
  maxClaimLimit: number;
  maxStayDays: number;
  requiresPriorAuthOver: number;
  coveredCategories: string[];
  notes: string;
}
