import type { PolicyRecord } from '@/types/claim';

export const SAMPLE_POLICIES: PolicyRecord[] = [
  {
    id: 'pol-arogya-gold',
    policyPrefix: 'ASH-',
    payerName: 'Arogya Shield Health (Synthetic)',
    planName: 'Gold Hospital Plan',
    maxClaimLimit: 250000,
    roomRentCapPerDay: 5000,
    maxStayDays: 15,
    policyWindowStart: '2026-04-01',
    policyWindowEnd: '2027-03-31',
    coveredCategories: ['General Surgery', 'Inpatient Cardiology', 'Orthopedics', 'Diagnostics'],
    clauses: [
      {
        id: 'ash-c21',
        code: 'Clause 2.1',
        title: 'Mandatory Discharge Summary',
        quote: 'Clause 2.1: Every inpatient pre-submission claim packet must include a signed hospital discharge summary.',
      },
      {
        id: 'ash-c34',
        code: 'Clause 3.4',
        title: 'Active Policy Coverage Window',
        quote: 'Clause 3.4: Admission and discharge dates must occur in chronological order within the active policy year.',
      },
      {
        id: 'ash-c42',
        code: 'Clause 4.2',
        title: 'Room Rent Daily Cap',
        quote: 'Clause 4.2: Room Rent Capped at ₹5,000/day for semi-private or private accommodation under Gold Hospital Plan.',
      },
      {
        id: 'ash-c51',
        code: 'Clause 5.1',
        title: 'Itemized Bill Reconciliation',
        quote: 'Clause 5.1: Stated claim total must match the exact arithmetic sum of all attached itemized bill lines.',
      },
      {
        id: 'ash-c63',
        code: 'Clause 6.3',
        title: 'Procedure Clinical Support',
        quote: 'Clause 6.3: All billed surgical or therapeutic procedures must be explicitly cited in the clinical summary.',
      },
    ],
    notes: 'Synthetic payer rule set demonstrating room-rent capping and exact bill reconciliation.',
  },
  {
    id: 'pol-bharat-core',
    policyPrefix: 'BCI-',
    payerName: 'BharatCare Insurance (Synthetic)',
    planName: 'Family Floater Core',
    maxClaimLimit: 150000,
    roomRentCapPerDay: 4000,
    maxStayDays: 12,
    policyWindowStart: '2026-06-01',
    policyWindowEnd: '2027-05-31',
    coveredCategories: ['Outpatient Care', 'Emergency', 'Diagnostics', 'Pediatrics'],
    clauses: [
      {
        id: 'bci-c21',
        code: 'Clause 2.1',
        title: 'Mandatory Discharge Summary',
        quote: 'Clause 2.1: Inpatient or day-care observation packets require a dated discharge summary signed by the treating physician.',
      },
      {
        id: 'bci-c42',
        code: 'Clause 4.2',
        title: 'Room Rent Daily Cap',
        quote: 'Clause 4.2: Room Rent Capped at ₹4,000/day across network hospitals under Family Floater Core.',
      },
      {
        id: 'bci-c51',
        code: 'Clause 5.1',
        title: 'Itemized Bill Reconciliation',
        quote: 'Clause 5.1: Total claimed amount must reconcile to within ₹1 of the itemized schedule.',
      },
    ],
    notes: 'Synthetic entry-level plan used for family floater pre-submission checks.',
  },
  {
    id: 'pol-deccan-senior',
    policyPrefix: 'DMI-',
    payerName: 'Deccan Mutual (Synthetic)',
    planName: 'Senior Care Plus',
    maxClaimLimit: 300000,
    roomRentCapPerDay: 6000,
    maxStayDays: 21,
    policyWindowStart: '2026-01-01',
    policyWindowEnd: '2026-12-31',
    coveredCategories: ['Oncology Infusion', 'Internal Medicine', 'Cardiology', 'Rehabilitation'],
    clauses: [
      {
        id: 'dmi-c21',
        code: 'Clause 2.1',
        title: 'Mandatory Discharge Summary',
        quote: 'Clause 2.1: Discharge summary with ICD note and procedure list is required prior to claim filing.',
      },
      {
        id: 'dmi-c34',
        code: 'Clause 3.4',
        title: 'Policy Coverage Period',
        quote: 'Clause 3.4: Dates of service must fall strictly between Jan 1, 2026 and Dec 31, 2026 for this policy term.',
      },
      {
        id: 'dmi-c42',
        code: 'Clause 4.2',
        title: 'Room Rent Daily Cap',
        quote: 'Clause 4.2: Room Rent Capped at ₹6,000/day for Senior Care Plus enrollees.',
      },
      {
        id: 'dmi-c63',
        code: 'Clause 6.3',
        title: 'Unsupported Procedure Exclusion',
        quote: 'Clause 6.3: High-cost infusions or procedures without explicit discharge-note documentation will be queried.',
      },
    ],
    notes: 'Synthetic policy illustrating coverage-window boundary checks and procedure documentation review.',
  },
];

export function getPolicyById(policyId: string): PolicyRecord {
  return SAMPLE_POLICIES.find((p) => p.id === policyId) ?? SAMPLE_POLICIES[0];
}
