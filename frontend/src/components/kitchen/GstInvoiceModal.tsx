'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Download, FileText, Printer, ShieldCheck, X } from 'lucide-react';
import { Order } from '@/types';
import { formatINR } from '@/lib/i18n';

interface GstInvoiceModalProps {
  order: Order | null;
  onClose: () => void;
}

export function GstInvoiceModal({ order, onClose }: GstInvoiceModalProps) {
  const handleDownloadText = () => {
    if (!order) return;
    const lines = [
      '======================================================',
      '        RYTHUKITCHEN AGRITECH SUPPLY PVT LTD          ',
      '       TAX / DIGITAL GST INVOICE (B2B DIRECT)         ',
      '======================================================',
      `Invoice No   : INV-${order.order_code}`,
      `Order Code   : ${order.order_code}`,
      `Delivery Slot: ${order.delivery_slot}`,
      `Buyer        : ${order.kitchen_business || order.kitchen_name}`,
      `Buyer GSTIN  : ${order.kitchen_gstin || 'URD / Composition'}`,
      `Address      : ${order.kitchen_address || order.kitchen_area}`,
      `Supplier GST : 37AAFCF9021D1Z9 (Guntur-Vijayawada Hub)`,
      '------------------------------------------------------',
      'ITEMIZED FARM-ORIGIN PRODUCE:',
      ...order.items.map(
        (it) =>
          `- ${it.crop_name_en} (${it.farmer_village}) | ${it.quantity_kg} kg x Rs.${it.unit_price_inr} = Rs.${it.line_total_inr}`
      ),
      '------------------------------------------------------',
      `Produce Subtotal (HSN 07/08 - 0% GST) : Rs.${order.subtotal_inr.toFixed(2)}`,
      `Cold-Chain Logistics Fee              : Rs.${order.delivery_fee_inr.toFixed(2)}`,
      `CGST (2.5%) + SGST (2.5%) on Logistics: Rs.${order.gst_inr.toFixed(2)}`,
      `TOTAL PAYABLE                         : Rs.${order.total_inr.toFixed(2)}`,
      `DIRECT MANDI SAVINGS                  : Rs.${order.mandi_savings_inr.toFixed(2)}`,
      '======================================================',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GST-Invoice-${order.order_code}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      {order && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-forest-950/50 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            className="relative z-10 w-full max-w-2xl bg-white rounded-3xl border border-emerald-900/15 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-4 bg-forest-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="font-bold text-base">Digital GST Tax Invoice</h3>
                  <p className="text-xs text-emerald-200 tabular-nums">
                    INV-{order.order_code} • Farm-to-Kitchen Verified
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="no-print p-1.5 rounded-full hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-cream border border-emerald-900/10">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-900/50">
                    Billed To (Kitchen Buyer)
                  </p>
                  <p className="font-bold text-sm text-forest-900 mt-1">
                    {order.kitchen_business || order.kitchen_name}
                  </p>
                  <p className="text-emerald-900/70 mt-0.5">{order.kitchen_address || order.kitchen_area}</p>
                  <p className="font-semibold text-forest-900 mt-1 tabular-nums">
                    GSTIN: {order.kitchen_gstin || '37AABCS1429B1Z5'}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-900/50">
                    Platform Facilitator
                  </p>
                  <p className="font-bold text-sm text-forest-900 mt-1">RythuKitchen Agri-Supply Hub</p>
                  <p className="text-emerald-900/70 mt-0.5">Tadepalli Chilled Hub, Guntur, AP</p>
                  <p className="font-semibold text-forest-900 mt-1 tabular-nums">GSTIN: 37AAFCF9021D1Z9</p>
                </div>
              </div>

              {/* Line Items */}
              <div className="border border-emerald-900/10 rounded-2xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-emerald-50/70 text-[11px] font-bold text-forest-900 border-b border-emerald-900/10">
                    <tr>
                      <th className="py-2.5 px-3">Crop & Origin Village</th>
                      <th className="py-2.5 px-3 text-right">Qty (kg)</th>
                      <th className="py-2.5 px-3 text-right">Rate/kg</th>
                      <th className="py-2.5 px-3 text-right">GST</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-900/10">
                    {order.items.map((item) => (
                      <tr key={item.id} className="hover:bg-cream/60">
                        <td className="py-2.5 px-3">
                          <p className="font-bold text-forest-900">{item.crop_name_en}</p>
                          <p className="text-[11px] text-emerald-900/60">
                            {item.farmer_name} • {item.farmer_village}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                          {item.quantity_kg} kg
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums">
                          {formatINR(item.unit_price_inr)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-emerald-700 font-semibold">0%</td>
                        <td className="py-2.5 px-3 text-right font-bold text-forest-900 tabular-nums">
                          {formatINR(item.line_total_inr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-emerald-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Saved <strong className="tabular-nums">{formatINR(order.mandi_savings_inr)}</strong> vs local APMC Mandi rates
                  </span>
                </div>

                <div className="w-full sm:w-64 space-y-1.5 bg-cream p-3.5 rounded-2xl border border-emerald-900/10">
                  <div className="flex justify-between text-emerald-900/75">
                    <span>Produce Taxable (0%)</span>
                    <span className="tabular-nums font-semibold">{formatINR(order.subtotal_inr)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-900/75">
                    <span>Chilled Logistics</span>
                    <span className="tabular-nums font-semibold">{formatINR(order.delivery_fee_inr)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-900/75">
                    <span>CGST + SGST (5% Logistics)</span>
                    <span className="tabular-nums font-semibold">{formatINR(order.gst_inr)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-extrabold text-forest-900 pt-1.5 border-t border-emerald-900/10">
                    <span>Invoice Total</span>
                    <span className="tabular-nums">{formatINR(order.total_inr)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="no-print px-6 py-4 bg-cream border-t border-emerald-900/10 flex flex-wrap items-center justify-end gap-2.5">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl border border-emerald-900/15 bg-white hover:bg-emerald-50 text-xs font-bold text-forest-900 flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>
              <button
                onClick={handleDownloadText}
                className="px-4 py-2 rounded-xl bg-forest-900 hover:bg-forest-800 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download Receipt
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
