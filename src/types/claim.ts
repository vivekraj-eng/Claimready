export type QaStatus = 'ready' | 'needs_review' | 'flagged';

export type AppMode = 'demo' | 'live';

export type ThemeMode = 'light' | 'dark';

export type FlagSeverity = 'high' | 'medium' | 'low';

export type FlagCategory = 'documents' | 'dates' | 'arithmetic' | 'policy_cap' | 'clinical_doc';

export type DocType = 'id_card' | 'discharge_summary' | 'itemized_bill' | 'policy_clauses';

export type FixAction =
  | 'attach_discharge_summary'
  | 'fix_bill_total'
  | 'cap_room_rent'
  | 'fix_dates'
  | 'mark_procedure_supported';

export interface UploadedDoc {
  id: string;
  type: DocType;
  name: string;
  sizeBytes: number;
  mimeType: string;
  uploadedAt: string;
  excerpt?: string;
}

export interface ClaimLineItem {
  id: string;
  code: string;
  description: string;
  category: 'room_rent' | 'procedure' | 'diagnostics' | 'pharmacy' | 'consultation';
  quantity: number;
  unitPrice: number;
  amount: number;
  supportedBySummary: boolean;
}

export interface PolicyClause {
  id: string;
  code: string;
  title: string;
  quote: string;
}

export interface PolicyRecord {
  id: string;
  policyPrefix: string;
  payerName: string;
  planName: string;
  maxClaimLimit: number;
  roomRentCapPerDay: number;
  maxStayDays: number;
  policyWindowStart: string; // YYYY-MM-DD
  policyWindowEnd: string; // YYYY-MM-DD
  coveredCategories: string[];
  clauses: PolicyClause[];
  notes: string;
}

export interface RuleFlag {
  id: string;
  severity: FlagSeverity;
  category: FlagCategory;
  ruleCode: string;
  title: string;
  evidence: string;
  expected: string;
  actual: string;
  amountAtRisk: number;
  suggestedFix: string;
  sourceDoc: DocType;
  clauseRef?: string;
  resolved: boolean;
  fixAction?: FixAction;
}

export interface RuleEvaluation {
  flags: RuleFlag[];
  openFlags: RuleFlag[];
  totalChecks: number;
  passedChecks: number;
  readinessScore: number;
  amountAtRisk: number;
  status: QaStatus;
}

export interface ClaimRecord {
  id: string;
  patientName: string;
  patientId: string;
  policyNumber: string;
  policyId: string;
  payerName: string;
  planName: string;
  hospitalWard: string;
  attendingDoctor: string;
  serviceCategory: string;
  admissionDate: string; // YYYY-MM-DD
  dischargeDate: string; // YYYY-MM-DD
  diagnosisSummary: string;
  statedBillTotal: number;
  roomRentPerDay: number;
  roomDays: number;
  policyLimit: number;
  lineItems: ClaimLineItem[];
  documents: UploadedDoc[];
  hasDischargeSummary: boolean;
  dischargeSummaryText: string;
  notes: string;
  createdAt: string;
  lastCheckedAt?: string;
  isSynthetic: boolean;
  previousAmountAtRisk?: number;
  previousReadinessScore?: number;
}
