'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, ClipboardCheck, LoaderCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import type { Lang } from '@/lib/i18n';

interface ProofRecord {
  proof_id: number;
  recipient_name: string;
  confirmation_details: string;
  delivered_quantity_kg: number | string;
  notes: string | null;
  submitted_at: string;
  driver_name: string | null;
}

const COPY = {
  en: {
    title: 'Proof of delivery', recipient: 'Recipient name', details: 'Delivery confirmation',
    quantity: 'Received quantity (kg)', notes: 'Optional notes', submit: 'Confirm delivery',
    loading: 'Loading proof…', submitted: 'Delivery proof saved', by: 'Submitted by',
    error: 'Could not load proof.', success: 'Proof saved. The delivery is now complete.',
    validation: 'Complete the recipient, confirmation, and a valid received quantity.', notSubmitted: 'Proof has not been submitted.',
  },
  te: {
    title: 'డెలివరీ రుజువు', recipient: 'స్వీకరించినవారి పేరు', details: 'డెలివరీ నిర్ధారణ',
    quantity: 'స్వీకరించిన పరిమాణం (కిలోలు)', notes: 'ఐచ్ఛిక గమనికలు', submit: 'డెలివరీ నిర్ధారించండి',
    loading: 'రుజువు లోడ్ అవుతోంది…', submitted: 'డెలివరీ రుజువు సేవ్ అయింది', by: 'సమర్పించినవారు',
    error: 'రుజువును లోడ్ చేయలేకపోయాము.', success: 'రుజువు సేవ్ అయింది. డెలివరీ పూర్తయింది.',
    validation: 'స్వీకరించినవారి పేరు, నిర్ధారణ మరియు సరైన పరిమాణం నమోదు చేయండి.', notSubmitted: 'రుజువు ఇంకా సమర్పించలేదు.',
  },
} as const;

export function DeliveryProofSection({
  deliveryId,
  lang,
  canSubmit = false,
  quantityLimit,
  onSubmitted,
}: {
  deliveryId: number;
  lang: Lang;
  canSubmit?: boolean;
  quantityLimit: number;
  onSubmitted?: () => void;
}) {
  const copy = COPY[lang];
  const [proof, setProof] = useState<ProofRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [details, setDetails] = useState('');
  const [quantity, setQuantity] = useState(String(quantityLimit || ''));
  const [notes, setNotes] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch<{ data: { proof: ProofRecord | null } }>(`/deliveries/${deliveryId}/proof-of-delivery`)
      .then((response) => { if (active) setProof(response.data.proof); })
      .catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : copy.error); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [deliveryId, copy.error]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const deliveredQuantity = Number(quantity);
    if (recipient.trim().length < 2 || details.trim().length < 3 || !Number.isFinite(deliveredQuantity) || deliveredQuantity <= 0 || deliveredQuantity > quantityLimit) {
      setError(copy.validation);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const response = await apiFetch<{ data: { proof: ProofRecord } }>(`/deliveries/${deliveryId}/proof-of-delivery`, {
        method: 'POST',
        body: JSON.stringify({
          recipient_name: recipient.trim(),
          confirmation_details: details.trim(),
          delivered_quantity_kg: deliveredQuantity,
          notes: notes.trim() || undefined,
        }),
      });
      setProof(response.data.proof);
      setSuccess(true);
      onSubmitted?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-emerald-900/10 bg-white/90 p-4 shadow-sm" aria-label={copy.title}>
      <h3 className="flex items-center gap-2 text-sm font-extrabold text-forest-900">
        <ClipboardCheck className="h-4 w-4 text-harvest-600" />{copy.title}
      </h3>
      {loading ? <p className="mt-3 text-xs text-emerald-900/60">{copy.loading}</p> : proof ? (
        <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-950">
          <p className="flex items-center gap-1.5 font-extrabold"><CheckCircle2 className="h-4 w-4" />{copy.submitted}</p>
          <dl className="mt-2 grid gap-1.5 sm:grid-cols-2">
            <div><dt className="font-bold">{copy.recipient}</dt><dd>{proof.recipient_name}</dd></div>
            <div><dt className="font-bold">{copy.quantity}</dt><dd>{Number(proof.delivered_quantity_kg).toFixed(2)}</dd></div>
            <div className="sm:col-span-2"><dt className="font-bold">{copy.details}</dt><dd className="break-words">{proof.confirmation_details}</dd></div>
            {proof.notes && <div className="sm:col-span-2"><dt className="font-bold">{copy.notes}</dt><dd className="break-words">{proof.notes}</dd></div>}
          </dl>
          <p className="mt-2 text-[10px] text-emerald-900/60">{copy.by}: {proof.driver_name || 'Driver'} · {new Date(proof.submitted_at).toLocaleString(lang === 'te' ? 'te-IN' : 'en-IN')}</p>
        </div>
      ) : canSubmit ? (
        <form onSubmit={submit} className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-bold text-emerald-950">{copy.recipient}
            <input required minLength={2} maxLength={120} value={recipient} onChange={(event) => setRecipient(event.target.value)} className="rounded-lg border border-emerald-900/15 bg-white px-3 py-2 font-normal" />
          </label>
          <label className="grid gap-1 text-xs font-bold text-emerald-950">{copy.quantity}
            <input required type="number" min="0.01" max={quantityLimit} step="0.01" value={quantity} onChange={(event) => setQuantity(event.target.value)} className="rounded-lg border border-emerald-900/15 bg-white px-3 py-2 font-normal" />
          </label>
          <label className="grid gap-1 text-xs font-bold text-emerald-950 sm:col-span-2">{copy.details}
            <textarea required minLength={3} maxLength={1000} rows={2} value={details} onChange={(event) => setDetails(event.target.value)} className="rounded-lg border border-emerald-900/15 bg-white px-3 py-2 font-normal" />
          </label>
          <label className="grid gap-1 text-xs font-bold text-emerald-950 sm:col-span-2">{copy.notes}
            <textarea maxLength={500} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} className="rounded-lg border border-emerald-900/15 bg-white px-3 py-2 font-normal" />
          </label>
          <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-harvest-600 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-60 sm:col-span-2">
            {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}{saving ? copy.loading : copy.submit}
          </button>
        </form>
      ) : <p className="mt-2 text-xs text-emerald-900/60">{error || copy.notSubmitted}</p>}
      {error && (proof || canSubmit) && <p className="mt-2 text-xs text-red-700" role="alert">{error}</p>}
      {success && <p className="mt-2 text-xs font-bold text-emerald-800" role="status">{copy.success}</p>}
    </section>
  );
}
