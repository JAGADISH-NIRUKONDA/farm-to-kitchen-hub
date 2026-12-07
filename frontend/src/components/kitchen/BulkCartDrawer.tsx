'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  ShoppingBasket,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CartItem } from '@/types';
import { formatINR } from '@/lib/i18n';
import { CropBadge } from '@/components/ui/CropBadge';
import { CutoffTimer } from '@/components/ui/CutoffTimer';

const DELIVERY_SLOTS = [
  '6:00 AM - 9:00 AM',
  '9:00 AM - 12:00 PM',
  '4:00 PM - 6:00 PM',
];

interface BulkCartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (produceId: number, deltaKg: number) => void;
  onRemove: (produceId: number) => void;
  onCheckout: (payload: { deliverySlot: string; notes: string }) => Promise<void>;
  submitting: boolean;
  errorMsg: string | null;
}

export function BulkCartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  onCheckout,
  submitting,
  errorMsg,
}: BulkCartDrawerProps) {
  const [deliverySlot, setDeliverySlot] = useState(DELIVERY_SLOTS[0]);
  const [notes, setNotes] = useState('');

  const subtotal = items.reduce((sum, i) => sum + i.produce.price_per_kg * i.quantityKg, 0);
  const mandiTotal = items.reduce((sum, i) => sum + i.produce.mandi_price_per_kg * i.quantityKg, 0);
  const mandiSavings = Math.max(0, mandiTotal - subtotal);
  const totalWeight = items.reduce((sum, i) => sum + i.quantityKg, 0);
  const deliveryFee = subtotal >= 2500 || subtotal === 0 ? 0 : 49;
  const gstOnLogistics = Number((deliveryFee * 0.05).toFixed(2));
  const grandTotal = subtotal + deliveryFee + gstOnLogistics;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-forest-950/40 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 w-full max-w-md bg-[#FAF9F6] h-full shadow-2xl border-l border-emerald-900/15 flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-4 bg-white/90 border-b border-emerald-900/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-forest-900 text-white flex items-center justify-center">
                  <ShoppingBasket className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h2 className="font-bold text-forest-900 text-base">Bulk Harvest Cart</h2>
                  <p className="text-xs text-emerald-900/60 tabular-nums">
                    {items.length} crop lot{items.length === 1 ? '' : 's'} • {totalWeight} kg total
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full hover:bg-emerald-900/10 text-emerald-900/70 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex items-center justify-between">
                <CutoffTimer />
              </div>
              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {items.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-900/10 flex items-center justify-center text-forest-900/50">
                    <ShoppingBasket className="w-7 h-7" />
                  </div>
                  <p className="font-semibold text-forest-900">Your bulk crate is empty</p>
                  <p className="text-xs text-emerald-900/60 max-w-xs mx-auto">
                    Add fresh morning harvests from Namburu, Mangalagiri & Tenali farmers to lock tomorrow’s 6 AM delivery.
                  </p>
                </div>
              ) : (
                <>
                  {/* Savings Highlight */}
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-amber-50 border border-emerald-900/15 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Sparkles className="w-4 h-4 text-harvest-600 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-forest-900">Direct Farm Savings vs Mandi</p>
                        <p className="text-[11px] text-emerald-900/65">
                          Mandi estimate: <span className="line-through tabular-nums">{formatINR(mandiTotal)}</span>
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold tabular-nums shadow-sm">
                      Save {formatINR(mandiSavings)}
                    </span>
                  </div>

                  {/* Items List */}
                  <div className="space-y-3">
                    {items.map(({ produce, quantityKg }) => (
                      <motion.div
                        layout
                        key={produce.id}
                        className="p-3.5 rounded-2xl bg-white border border-emerald-900/10 shadow-sm space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-3">
                            <CropBadge iconKey={produce.crop_icon} size="sm" />
                            <div>
                              <p className="font-bold text-sm text-forest-900">{produce.name_en}</p>
                              <p className="text-[11px] text-emerald-900/60">
                                {produce.village} • {formatINR(produce.price_per_kg)}/kg
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => onRemove(produce.id)}
                            className="p-1.5 rounded-lg text-emerald-900/40 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-emerald-900/5">
                          <div className="flex items-center gap-1.5">
                            <motion.button
                              whileTap={{ scale: 0.92 }}
                              onClick={() => onUpdateQty(produce.id, -5)}
                              className="px-2 py-1 rounded-lg border border-emerald-900/15 bg-cream hover:bg-emerald-50 text-xs font-bold text-forest-900 flex items-center gap-0.5"
                            >
                              <Minus className="w-3 h-3" /> 5kg
                            </motion.button>
                            <span className="px-2.5 py-1 rounded-lg bg-forest-900/5 text-xs font-extrabold text-forest-900 tabular-nums min-w-[60px] text-center">
                              {quantityKg} kg
                            </span>
                            <motion.button
                              whileTap={{ scale: 0.92 }}
                              disabled={quantityKg + 5 > produce.available_kg}
                              onClick={() => onUpdateQty(produce.id, 5)}
                              className="px-2 py-1 rounded-lg border border-emerald-900/15 bg-cream hover:bg-emerald-50 disabled:opacity-40 text-xs font-bold text-forest-900 flex items-center gap-0.5"
                            >
                              <Plus className="w-3 h-3" /> 5kg
                            </motion.button>
                            <motion.button
                              whileTap={{ scale: 0.92 }}
                              disabled={quantityKg + 10 > produce.available_kg}
                              onClick={() => onUpdateQty(produce.id, 10)}
                              className="px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-40 text-xs font-bold text-emerald-800"
                            >
                              +10kg
                            </motion.button>
                          </div>

                          <span className="font-extrabold text-sm text-forest-900 tabular-nums">
                            {formatINR(produce.price_per_kg * quantityKg)}
                          </span>
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  {/* Delivery Slot Picker */}
                  <div className="p-4 rounded-2xl bg-white border border-emerald-900/10 space-y-2.5">
                    <label className="text-xs font-bold text-forest-900 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-harvest-600" />
                      Morning Chilled Delivery Slot
                    </label>
                    <div className="grid grid-cols-1 gap-2">
                      {DELIVERY_SLOTS.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setDeliverySlot(slot)}
                          className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold text-left flex items-center justify-between transition-all ${
                            deliverySlot === slot
                              ? 'bg-forest-900 text-white border-forest-900 shadow-sm'
                              : 'bg-cream text-forest-900 border-emerald-900/15 hover:bg-emerald-50'
                          }`}
                        >
                          <span className="tabular-nums">{slot}</span>
                          {slot === '6:00 AM - 9:00 AM' && (
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                deliverySlot === slot ? 'bg-amber-400 text-forest-950' : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              Recommended
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Kitchen Notes */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-forest-900">Receiving Bay / Crate Notes</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g., Call chef at gate, separate leafy crates"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-emerald-900/15 text-xs focus:outline-none focus:ring-2 focus:ring-forest-900/20"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Footer Checkout */}
            {items.length > 0 && (
              <div className="p-5 bg-white border-t border-emerald-900/10 space-y-3">
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-emerald-900/70">
                    <span>Produce Subtotal (0% Agri GST)</span>
                    <span className="font-semibold tabular-nums">{formatINR(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-900/70">
                    <span>Cold-Chain Logistics {subtotal >= 2500 ? '(Free ≥ ₹2,500)' : ''}</span>
                    <span className="font-semibold tabular-nums">
                      {deliveryFee === 0 ? 'FREE' : formatINR(deliveryFee)}
                    </span>
                  </div>
                  {gstOnLogistics > 0 && (
                    <div className="flex justify-between text-emerald-900/70">
                      <span>GST (5% on Logistics)</span>
                      <span className="font-semibold tabular-nums">{formatINR(gstOnLogistics)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-extrabold text-forest-900 pt-2 border-t border-emerald-900/10">
                    <span>Total Payable</span>
                    <span className="tabular-nums text-base">{formatINR(grandTotal)}</span>
                  </div>
                </div>

                <motion.button
                  whileTap={{ scale: 0.97 }}
                  disabled={submitting}
                  onClick={() => onCheckout({ deliverySlot, notes })}
                  className="w-full py-3.5 px-5 rounded-xl bg-forest-900 hover:bg-forest-800 disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-emerald-950/15 flex items-center justify-center gap-2 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  {submitting ? 'Locking Harvest Inventory...' : `1-Click Checkout • ${formatINR(grandTotal)}`}
                </motion.button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
