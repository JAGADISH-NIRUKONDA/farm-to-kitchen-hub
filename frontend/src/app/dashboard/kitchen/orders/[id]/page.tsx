'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Sprout,
  AlertCircle,
  Loader2,
  ClipboardCheck,
  Download,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError, getStoredToken } from '@/lib/api';
import { formatINR } from '@/lib/i18n';

interface OrderDetail {
  id: number;
  order_code: string;
  status: string;
  subtotal_inr: number;
  gst_inr: number;
  delivery_fee_inr: number;
  total_inr: number;
  total_weight_kg: number;
  delivery_slot: string;
  delivery_date: string;
  notes?: string | null;
  created_at: string;
  business_name?: string | null;
  full_name: string;
  phone: string;
  address?: string | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
}

interface OrderItemDetail {
  id: number;
  produce_id: number;
  crop_name_en: string;
  quantity_kg: number;
  unit_price_inr: number;
  line_total_inr: number;
  farmer_name: string;
}

const TIMELINE_STEPS = ['Pending', 'Harvested', 'Quality Checked', 'In Transit', 'Delivered'];

export default function KitchenOrderDetailsPage() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id;

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [items, setItems] = useState<OrderItemDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invoiceMsg, setInvoiceMsg] = useState<string | null>(null);

  const handleDownloadInvoice = async () => {
    if (!order) return;
    setDownloading(true);
    setInvoiceMsg(null);
    try {
      const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
      const token = getStoredToken();
      const res = await fetch(`${base}/orders/${order.id}/invoice`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to download invoice.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `INV-${order.order_code}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setInvoiceMsg('Invoice downloaded.');
    } catch {
      setInvoiceMsg('Unable to download invoice.');
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    if (!orderId) return;
    let active = true;
    async function loadDetails() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<{ order: OrderDetail; items: OrderItemDetail[] }>(
          `/orders/${orderId}`
        );
        if (active) {
          setOrder(res.order);
          setItems(res.items || []);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load order details.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDetails();
    return () => {
      active = false;
    };
  }, [orderId]);

  const currentStepIdx = order ? TIMELINE_STEPS.indexOf(order.status) : 0;

  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <div className="min-h-screen bg-[#FAF9F6] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <Link
            href="/dashboard/kitchen/orders"
            className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Order History
          </Link>

          {loading ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 flex justify-center">
              <Loader2 className="h-7 w-7 text-emerald-700 animate-spin" />
            </div>
          ) : error ? (
            <div role="alert" className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-center gap-3 text-sm text-red-800">
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
              {error}
            </div>
          ) : !order ? null : (
            <>
              {/* Order Header */}
              <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
                    <ClipboardCheck className="h-6 w-6 text-emerald-700" />
                    {order.order_code}
                  </h1>
                  <p className="text-xs text-gray-500 mt-1">
                    Placed on {new Date(order.created_at).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
                  <span className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900 border border-emerald-200">
                    {order.status}
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadInvoice}
                    disabled={downloading}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloading ? 'Downloading...' : 'Download Invoice'}
                  </button>
                </div>
              </div>

              {invoiceMsg && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-900">
                  {invoiceMsg}
                </div>
              )}

              {/* Order Tracking Timeline */}
              <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm">
                <h2 className="text-sm font-bold text-gray-900 mb-4">Order Tracking</h2>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {TIMELINE_STEPS.map((step, idx) => {
                    const done = idx <= currentStepIdx;
                    return (
                      <div
                        key={step}
                        className={`rounded-xl p-3 border text-xs font-semibold flex items-center gap-2 ${
                          done
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}
                      >
                        <CheckCircle2 className={`h-4 w-4 shrink-0 ${done ? 'text-emerald-600' : 'text-gray-300'}`} />
                        <span>{step}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Products */}
              <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-4">
                <h2 className="text-base font-bold text-gray-900">Ordered Produce ({items.length})</h2>
                <div className="divide-y divide-gray-100">
                  {items.map((item) => (
                    <div key={item.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                          <Sprout className="h-5 w-5 text-emerald-700" />
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">{item.crop_name_en}</p>
                          <p className="text-xs text-gray-500">
                            Farmer: {item.farmer_name} • {item.quantity_kg} kg × {formatINR(item.unit_price_inr)}
                          </p>
                        </div>
                      </div>
                      <span className="font-bold text-gray-900">{formatINR(item.line_total_inr)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delivery & Payment Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-2 text-sm">
                  <h2 className="text-base font-bold text-gray-900 flex items-center gap-2 pb-2 border-b border-gray-100">
                    <MapPin className="h-4 w-4 text-emerald-700" />
                    Delivery Information
                  </h2>
                  <p className="font-semibold text-gray-900">{order.business_name || order.full_name}</p>
                  <p className="text-gray-600">Contact: {order.full_name} ({order.phone})</p>
                  <p className="text-gray-600">
                    {[order.address, order.city, order.district, order.state].filter(Boolean).join(', ')}
                  </p>
                  <p className="text-xs text-gray-500 pt-1">
                    Slot: {order.delivery_slot} • Date: {new Date(order.delivery_date).toLocaleDateString('en-IN')}
                  </p>
                  {order.notes && <p className="text-xs text-gray-600 italic">Note: {order.notes}</p>}
                </div>

                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-2.5 text-sm">
                  <h2 className="text-base font-bold text-gray-900 pb-2 border-b border-gray-100">
                    Payment Summary
                  </h2>
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-gray-900">{formatINR(order.subtotal_inr)}</span>
                  </div>
                  {Number(order.gst_inr) > 0 && (
                    <div className="flex justify-between text-gray-600">
                      <span>GST</span>
                      <span className="font-semibold text-gray-900">{formatINR(order.gst_inr)}</span>
                    </div>
                  )}
                  {Number(order.delivery_fee_inr) > 0 && (
                    <div className="flex justify-between text-gray-600">
                      <span>Delivery Fee</span>
                      <span className="font-semibold text-gray-900">{formatINR(order.delivery_fee_inr)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-gray-100 flex justify-between text-base font-bold text-emerald-900">
                    <span>Order Total</span>
                    <span>{formatINR(order.total_inr)}</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}
