import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Plus, Trash2, Calculator } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { SYNTHETIC_POLICIES } from '@/data/sampleClaims';
import type { ClaimLineItem, ClaimRecord } from '@/types/claim';

function createLineItem(): ClaimLineItem {
  return {
    id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    code: '',
    description: '',
    amount: 0,
  };
}

export function NewClaimPage() {
  const { addClaim } = useApp();
  const navigate = useNavigate();

  const defaultPolicy = SYNTHETIC_POLICIES[0];
  const today = new Date().toISOString().slice(0, 10);

  const [patientName, setPatientName] = useState('');
  const [policyNumber, setPolicyNumber] = useState(`${defaultPolicy.policyPrefix}1001`);
  const [selectedPolicyId, setSelectedPolicyId] = useState(defaultPolicy.id);
  const [serviceCategory, setServiceCategory] = useState(defaultPolicy.coveredCategories[0]);
  const [admissionDate, setAdmissionDate] = useState(today);
  const [dischargeDate, setDischargeDate] = useState(today);
  const [billedAmount, setBilledAmount] = useState('0');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<ClaimLineItem[]>([createLineItem()]);
  const [error, setError] = useState<string | null>(null);

  const selectedPolicy =
    SYNTHETIC_POLICIES.find((p) => p.id === selectedPolicyId) ?? defaultPolicy;

  const lineItemSum = lineItems.reduce((sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0), 0);

  const handlePolicyChange = (policyId: string) => {
    setSelectedPolicyId(policyId);
    const nextPolicy = SYNTHETIC_POLICIES.find((p) => p.id === policyId);
    if (nextPolicy) {
      setPolicyNumber(`${nextPolicy.policyPrefix}${Math.floor(1000 + Math.random() * 8999)}`);
      setServiceCategory(nextPolicy.coveredCategories[0]);
    }
  };

  const updateLineItem = (id: string, patch: Partial<ClaimLineItem>) => {
    setLineItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeLineItem = (id: string) => {
    setLineItems((prev) => (prev.length === 1 ? prev : prev.filter((item) => item.id !== id)));
  };

  const syncBilledToItems = () => {
    setBilledAmount(String(Math.round(lineItemSum * 100) / 100));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanedName = patientName.trim();
    if (!cleanedName) {
      setError('Enter a synthetic patient name before saving the draft claim.');
      return;
    }
    const parsedBilled = Number(billedAmount);
    if (Number.isNaN(parsedBilled) || parsedBilled < 0) {
      setError('Billed amount must be a valid non-negative number.');
      return;
    }

    setError(null);
    const cleanItems = lineItems.filter(
      (item) => item.code.trim() || item.description.trim() || item.amount > 0,
    );

    const newClaim: ClaimRecord = {
      id: `CLM-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 8999))}`,
      patientName: cleanedName.includes('Synthetic') ? cleanedName : `${cleanedName} (Synthetic)`,
      policyNumber: policyNumber.trim() || `${selectedPolicy.policyPrefix}0000`,
      payerName: selectedPolicy.payerName,
      serviceCategory,
      admissionDate,
      dischargeDate,
      billedAmount: parsedBilled,
      policyLimit: selectedPolicy.maxClaimLimit,
      lineItems: cleanItems,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
      isSynthetic: true,
    };

    addClaim(newClaim);
    navigate('/review');
  };

  return (
    <div className="space-y-6">
      <section className="rounded-card border border-border bg-surface-elevated p-6">
        <h2 className="text-lg font-semibold tracking-tight text-text-primary">
          New Synthetic Claim Draft
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Enter synthetic patient and billing details only. Saving runs instant local TypeScript checks in the Review workspace.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {error && (
            <div className="rounded-control border border-status-red-border bg-status-red-bg px-3.5 py-2.5 text-sm text-status-red-text">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Patient name (synthetic)</span>
              <input
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="e.g., Alex Morgan"
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Payer &amp; policy tier</span>
              <select
                value={selectedPolicyId}
                onChange={(e) => handlePolicyChange(e.target.value)}
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                {SYNTHETIC_POLICIES.map((pol) => (
                  <option key={pol.id} value={pol.id}>
                    {pol.payerName} — Cap ${pol.maxClaimLimit.toLocaleString()}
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
          </div>

          {/* Itemized lines */}
          <div className="space-y-3 rounded-card border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-text-primary">Itemized Line Items</h3>
                <p className="text-xs text-text-muted">
                  Current sum: <span className="font-semibold text-text-primary">${lineItemSum.toFixed(2)}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={syncBilledToItems}
                  className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
                >
                  <Calculator className="h-3.5 w-3.5 text-accent" />
                  Match billed total
                </button>
                <button
                  type="button"
                  onClick={() => setLineItems((prev) => [...prev, createLineItem()])}
                  className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-muted"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add line
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {lineItems.map((item) => (
                <div key={item.id} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={item.code}
                    onChange={(e) => updateLineItem(item.id, { code: e.target.value })}
                    placeholder="Code (e.g., LAB-041)"
                    className="h-9 rounded-control border border-border bg-surface-elevated px-3 font-mono text-xs text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:col-span-3"
                  />
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => updateLineItem(item.id, { description: e.target.value })}
                    placeholder="Service description"
                    className="h-9 rounded-control border border-border bg-surface-elevated px-3 text-xs text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:col-span-6"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.amount === 0 ? '' : item.amount}
                    onChange={(e) => updateLineItem(item.id, { amount: Number(e.target.value) || 0 })}
                    placeholder="0.00"
                    className="h-9 rounded-control border border-border bg-surface-elevated px-3 text-xs text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:col-span-2"
                  />
                  <button
                    type="button"
                    onClick={() => removeLineItem(item.id)}
                    disabled={lineItems.length === 1}
                    aria-label="Remove line item"
                    className="inline-flex h-9 items-center justify-center rounded-control border border-border bg-surface-elevated text-text-muted transition-colors hover:bg-status-red-bg hover:text-status-red-text disabled:cursor-not-allowed disabled:opacity-40 sm:col-span-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Total billed amount (USD)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={billedAmount}
                onChange={(e) => setBilledAmount(e.target.value)}
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-text-primary">Desk notes (optional)</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Context for pre-submission QA"
                className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              Save &amp; Run QA Checks
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
