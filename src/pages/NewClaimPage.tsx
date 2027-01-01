import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  FileText,
  FileUp,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { useClaims } from '@/context/ClaimContext';
import { SAMPLE_CLAIMS } from '@/data/sampleClaims';
import { SAMPLE_POLICIES } from '@/data/samplePolicies';
import { evaluateClaim, formatINR } from '@/lib/ruleEngine';
import { cn, formatBytes } from '@/lib/utils';
import type { ClaimLineItem, ClaimRecord, DocType, UploadedDoc } from '@/types/claim';

const ACCEPTED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'text/plain',
]);
const ACCEPTED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.txt'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const DOC_TYPE_OPTIONS: { value: DocType; label: string }[] = [
  { value: 'discharge_summary', label: 'Discharge Summary' },
  { value: 'itemized_bill', label: 'Itemized Bill' },
  { value: 'id_card', label: 'Policy ID Card' },
  { value: 'policy_clauses', label: 'Policy Clauses' },
];

function createLineItem(): ClaimLineItem {
  return {
    id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    code: '',
    description: '',
    category: 'procedure',
    quantity: 1,
    unitPrice: 0,
    amount: 0,
    supportedBySummary: true,
  };
}

function validateFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const hasValidExt = ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  const hasValidMime = ACCEPTED_MIME_TYPES.has(file.type);
  if (!hasValidExt && !hasValidMime) {
    return `"${file.name}" is unsupported. Upload PDF, JPG, PNG, or TXT files only.`;
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `"${file.name}" exceeds the 5 MB limit (${formatBytes(file.size)}).`;
  }
  return null;
}

export function NewClaimPage() {
  const { addClaim, loadSingleSampleClaim } = useClaims();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hoverMotion = prefersReducedMotion ? undefined : { y: -1 };
  const tapMotion = prefersReducedMotion ? undefined : { scale: 0.97 };

  const defaultPolicy = SAMPLE_POLICIES[0];
  const today = new Date().toISOString().slice(0, 10);

  const [patientName, setPatientName] = useState('');
  const [policyId, setPolicyId] = useState(defaultPolicy.id);
  const [policyNumber, setPolicyNumber] = useState(`${defaultPolicy.policyPrefix}5104`);
  const [hospitalWard, setHospitalWard] = useState('Semi-Private Ward');
  const [attendingDoctor, setAttendingDoctor] = useState('Dr. Anita Sharma (Synthetic)');
  const [serviceCategory, setServiceCategory] = useState(defaultPolicy.coveredCategories[0]);
  const [admissionDate, setAdmissionDate] = useState('2026-12-10');
  const [dischargeDate, setDischargeDate] = useState('2026-12-12');
  const [roomDays, setRoomDays] = useState('2');
  const [roomRentPerDay, setRoomRentPerDay] = useState('4500');
  const [statedBillTotal, setStatedBillTotal] = useState('9000');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<ClaimLineItem[]>([
    {
      id: 'init-room',
      code: 'ROOM-101',
      description: 'Semi-Private Room Rent (2 nights)',
      category: 'room_rent',
      quantity: 2,
      unitPrice: 4500,
      amount: 9000,
      supportedBySummary: true,
    },
  ]);

  const [docType, setDocType] = useState<DocType>('discharge_summary');
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDoc[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const selectedPolicy = SAMPLE_POLICIES.find((p) => p.id === policyId) ?? defaultPolicy;
  const lineItemSum = lineItems.reduce(
    (sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0),
    0,
  );

  const handleLoadSampleAndReview = (sampleId: string) => {
    const loaded = loadSingleSampleClaim(sampleId);
    if (loaded) navigate('/review');
  };

  const handlePolicyChange = (nextId: string) => {
    setPolicyId(nextId);
    const next = SAMPLE_POLICIES.find((p) => p.id === nextId);
    if (next) {
      setPolicyNumber(`${next.policyPrefix}${Math.floor(1000 + Math.random() * 8999)}`);
      setServiceCategory(next.coveredCategories[0]);
    }
  };

  const processFiles = (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setUploadError(null);

    const accepted: UploadedDoc[] = [];
    for (const file of list) {
      const err = validateFile(file);
      if (err) {
        setUploadError(err);
        return;
      }
      accepted.push({
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: docType,
        name: file.name,
        sizeBytes: file.size,
        mimeType: file.type || 'application/octet-stream',
        uploadedAt: new Date().toISOString(),
        excerpt: `Attached ${DOC_TYPE_OPTIONS.find((o) => o.value === docType)?.label ?? docType} (${formatBytes(file.size)}) — validated locally.`,
      });
    }

    setUploadedDocs((prev) => [...prev, ...accepted]);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    processFiles(event.dataTransfer.files);
  };

  const updateLineItem = (id: string, patch: Partial<ClaimLineItem>) => {
    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const merged = { ...item, ...patch };
        if (patch.quantity !== undefined || patch.unitPrice !== undefined) {
          merged.amount = Math.max(0, (Number(merged.quantity) || 0) * (Number(merged.unitPrice) || 0));
        }
        return merged;
      }),
    );
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanedName = patientName.trim();
    if (!cleanedName) {
      setFormError('Enter a synthetic patient name before running the pre-submission check.');
      return;
    }

    const parsedTotal = Number(statedBillTotal);
    const parsedDays = Math.max(1, Number(roomDays) || 1);
    const parsedRent = Math.max(0, Number(roomRentPerDay) || 0);
    if (Number.isNaN(parsedTotal) || parsedTotal < 0) {
      setFormError('Stated bill total must be a valid non-negative rupee amount.');
      return;
    }

    setFormError(null);
    const hasDS = uploadedDocs.some((d) => d.type === 'discharge_summary');
    const cleanItems = lineItems.filter((item) => item.code.trim() || item.description.trim() || item.amount > 0);

    const newClaim: ClaimRecord = {
      id: `CLM-${Math.floor(1100 + Math.random() * 8800)}`,
      patientName: cleanedName.includes('Synthetic') ? cleanedName : `${cleanedName} (Synthetic)`,
      patientId: `PT-SYN-${Math.floor(1000 + Math.random() * 8999)}`,
      policyNumber: policyNumber.trim() || `${selectedPolicy.policyPrefix}0000`,
      policyId: selectedPolicy.id,
      payerName: selectedPolicy.payerName,
      planName: selectedPolicy.planName,
      hospitalWard: hospitalWard.trim() || 'General Ward',
      attendingDoctor: attendingDoctor.trim() || 'Attending Physician (Synthetic)',
      serviceCategory,
      admissionDate: admissionDate || today,
      dischargeDate: dischargeDate || today,
      diagnosisSummary: notes.trim() || `${serviceCategory} encounter submitted for desk QA.`,
      statedBillTotal: parsedTotal,
      roomRentPerDay: parsedRent,
      roomDays: parsedDays,
      policyLimit: selectedPolicy.maxClaimLimit,
      lineItems: cleanItems,
      documents: uploadedDocs,
      hasDischargeSummary: hasDS,
      dischargeSummaryText: hasDS
        ? `Attached discharge summary for ${cleanedName}. Encounter dates: ${admissionDate} to ${dischargeDate}.`
        : '',
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
      isSynthetic: true,
    };

    addClaim(newClaim);
    navigate('/review');
  };

  return (
    <div className="space-y-6">
      {/* One-click Demo Mode sample cards */}
      <section className="rounded-card border border-border bg-surface-elevated p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" />
              <h2 className="text-sm font-semibold text-text-primary">
                One-Click Demo Mode Packets
              </h2>
            </div>
            <p className="text-xs text-text-secondary">
              Launch pre-built synthetic claims straight into split-screen QA — <strong>zero patient data leaves your browser</strong>.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {SAMPLE_CLAIMS.map((sample) => {
            const evalResult = evaluateClaim(sample);
            return (
              <motion.button
                key={sample.id}
                type="button"
                whileHover={hoverMotion}
                whileTap={tapMotion}
                onClick={() => handleLoadSampleAndReview(sample.id)}
                className="flex flex-col justify-between gap-3 rounded-card border border-border bg-surface p-4 text-left transition-colors hover:border-accent/50 hover:bg-accent-soft/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-text-primary">{sample.id}</span>
                    <StatusBadge status={evalResult.status} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-text-primary">{sample.patientName}</p>
                    <p className="text-xs text-text-muted">
                      {sample.policyNumber} · {sample.serviceCategory}
                    </p>
                  </div>
                  <p className="text-xs leading-relaxed text-text-secondary">
                    {evalResult.openFlags.length === 0
                      ? 'Clean benchmark packet — 0 open flags, 100% ready.'
                      : evalResult.openFlags.map((f) => f.title).join(' · ')}
                  </p>
                </div>

                <div className="flex w-full items-center justify-between border-t border-border pt-2.5 text-xs">
                  <span className="font-semibold text-text-primary">
                    {evalResult.amountAtRisk > 0
                      ? `Risk: ${formatINR(evalResult.amountAtRisk)}`
                      : `Bill: ${formatINR(sample.statedBillTotal)}`}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-accent">
                    Open QA
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Manual intake + file upload */}
      <section className="rounded-card border border-border bg-surface-elevated p-6">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight text-text-primary">
            Create Custom Synthetic Claim
          </h2>
          <p className="text-sm text-text-secondary">
            Attach supporting documents and run <strong>deterministic math checks</strong> and policy cap rules instantly offline.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {formError && (
            <div className="flex items-center gap-2 rounded-control border border-status-red-border bg-status-red-bg px-3.5 py-2.5 text-sm text-status-red-text">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {formError}
            </div>
          )}

          {/* Drag-and-drop Upload Zone */}
          <div className="space-y-3 rounded-card border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-text-primary">Supporting Documents</h3>
                <p className="text-xs text-text-muted">
                  Accepted: <strong>PDF, JPG, PNG, TXT</strong> · Max <strong>5 MB</strong> per file
                </p>
              </div>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocType)}
                aria-label="Document type"
                className="h-9 rounded-control border border-border bg-surface-elevated px-3 text-xs font-medium text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                {DOC_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Type: {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={cn(
                'flex cursor-pointer flex-col items-center justify-center rounded-card border border-dashed px-4 py-7 text-center transition-colors',
                dragActive
                  ? 'border-accent bg-accent-soft'
                  : 'border-border bg-surface-elevated hover:border-accent/60 hover:bg-surface-muted/60',
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.txt,application/pdf,image/jpeg,image/png,text/plain"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) processFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-accent">
                <Upload className="h-4 w-4" />
              </div>
              <p className="mt-2.5 text-sm font-medium text-text-primary">
                Drag and drop claim documents here, or click to browse
              </p>
              <p className="mt-0.5 text-xs text-text-muted">
                Files are validated strictly in your browser and never uploaded externally.
              </p>
            </div>

            {uploadError && (
              <div className="flex items-center gap-2 rounded-control border border-status-red-border bg-status-red-bg px-3 py-2 text-xs font-medium text-status-red-text">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {uploadError}
              </div>
            )}

            {uploadedDocs.length > 0 && (
              <ul className="space-y-2">
                {uploadedDocs.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between gap-3 rounded-control border border-border bg-surface-elevated px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-accent" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-text-primary">{doc.name}</p>
                        <p className="text-[11px] text-text-muted">
                          {DOC_TYPE_OPTIONS.find((o) => o.value === doc.type)?.label} · {formatBytes(doc.sizeBytes)}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-status-green-text" />
                      <button
                        type="button"
                        onClick={() => setUploadedDocs((prev) => prev.filter((d) => d.id !== doc.id))}
                        aria-label={`Remove ${doc.name}`}
                        className="rounded p-1 text-text-muted hover:bg-status-red-bg hover:text-status-red-text"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Core claim fields */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Patient name (synthetic)</span>
              <input
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="e.g., Rohan Verma"
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Payer &amp; policy tier</span>
              <select
                value={policyId}
                onChange={(e) => handlePolicyChange(e.target.value)}
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                {SAMPLE_POLICIES.map((pol) => (
                  <option key={pol.id} value={pol.id}>
                    {pol.payerName} — Cap {formatINR(pol.roomRentCapPerDay)}/day
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Policy number</span>
              <input
                type="text"
                value={policyNumber}
                onChange={(e) => setPolicyNumber(e.target.value)}
                className="h-10 w-full rounded-control border border-border bg-surface px-3 font-mono text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Admission date</span>
              <input
                type="date"
                value={admissionDate}
                onChange={(e) => setAdmissionDate(e.target.value)}
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Discharge date</span>
              <input
                type="date"
                value={dischargeDate}
                onChange={(e) => setDischargeDate(e.target.value)}
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Service category</span>
              <select
                value={serviceCategory}
                onChange={(e) => setServiceCategory(e.target.value)}
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                {selectedPolicy.coveredCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Room rent / day (₹)</span>
              <input
                type="number"
                min="0"
                value={roomRentPerDay}
                onChange={(e) => setRoomRentPerDay(e.target.value)}
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Stay duration (nights)</span>
              <input
                type="number"
                min="1"
                value={roomDays}
                onChange={(e) => setRoomDays(e.target.value)}
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Attending doctor</span>
              <input
                type="text"
                value={attendingDoctor}
                onChange={(e) => setAttendingDoctor(e.target.value)}
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <label className="space-y-1.5 text-sm sm:col-span-2 lg:col-span-1">
              <span className="font-medium text-text-primary">Hospital ward</span>
              <input
                type="text"
                value={hospitalWard}
                onChange={(e) => setHospitalWard(e.target.value)}
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <label className="space-y-1.5 text-sm sm:col-span-2">
              <span className="font-medium text-text-primary">Clinical notes / summary (optional)</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Brief context for the pre-submission QA packet"
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>
          </div>

          {/* Itemized lines */}
          <div className="space-y-3 rounded-card border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-text-primary">Itemized Bill Lines</h3>
                <p className="text-xs text-text-muted">
                  Current sum: <strong className="text-text-primary">{formatINR(lineItemSum)}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  whileHover={hoverMotion}
                  whileTap={tapMotion}
                  onClick={() => setStatedBillTotal(String(Math.round(lineItemSum)))}
                  className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
                >
                  <Calculator className="h-3.5 w-3.5 text-accent" />
                  Sync bill total
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={hoverMotion}
                  whileTap={tapMotion}
                  onClick={() => setLineItems((prev) => [...prev, createLineItem()])}
                  className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add line
                </motion.button>
              </div>
            </div>

            <div className="space-y-2.5">
              {lineItems.map((item) => (
                <div key={item.id} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={item.code}
                    onChange={(e) => updateLineItem(item.id, { code: e.target.value })}
                    placeholder="Code"
                    className="h-9 rounded-control border border-border bg-surface-elevated px-2.5 font-mono text-xs text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => updateLineItem(item.id, { description: e.target.value })}
                    placeholder="Charge description"
                    className="h-9 rounded-control border border-border bg-surface-elevated px-2.5 text-xs text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:col-span-4"
                  />
                  <select
                    value={item.category}
                    onChange={(e) =>
                      updateLineItem(item.id, { category: e.target.value as ClaimLineItem['category'] })
                    }
                    className="h-9 rounded-control border border-border bg-surface-elevated px-2 text-xs text-text-primary focus:border-accent focus:outline-none sm:col-span-2"
                  >
                    <option value="room_rent">Room Rent</option>
                    <option value="procedure">Procedure</option>
                    <option value="diagnostics">Diagnostics</option>
                    <option value="pharmacy">Pharmacy</option>
                    <option value="consultation">Consultation</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={item.amount === 0 ? '' : item.amount}
                    onChange={(e) => updateLineItem(item.id, { amount: Number(e.target.value) || 0 })}
                    placeholder="Amount (₹)"
                    className="h-9 rounded-control border border-border bg-surface-elevated px-2.5 text-xs text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:col-span-3"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setLineItems((prev) => (prev.length === 1 ? prev : prev.filter((li) => li.id !== item.id)))
                    }
                    disabled={lineItems.length === 1}
                    aria-label="Remove line item"
                    className="inline-flex h-9 items-center justify-center rounded-control border border-border bg-surface-elevated text-text-muted transition-colors hover:bg-status-red-bg hover:text-status-red-text disabled:opacity-40 sm:col-span-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 border-t border-border pt-4">
            <label className="w-full space-y-1.5 text-sm sm:w-64">
              <span className="font-medium text-text-primary">Stated header bill total (₹)</span>
              <input
                type="number"
                min="0"
                value={statedBillTotal}
                onChange={(e) => setStatedBillTotal(e.target.value)}
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm font-semibold text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <motion.button
              type="submit"
              whileHover={hoverMotion}
              whileTap={tapMotion}
              className="inline-flex h-10 items-center gap-2 rounded-control bg-accent px-5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              <FileUp className="h-4 w-4" />
              Run Pre-Submission Check
              <ArrowRight className="h-4 w-4" />
            </motion.button>
          </div>
        </form>
      </section>
    </div>
  );
}
