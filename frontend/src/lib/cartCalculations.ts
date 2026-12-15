export interface CalculableCartItem {
  id: number;
  price_per_kg: number;
  quantity_kg: number;
  unit?: string;
}

export interface CartCalculationOptions {
  taxRate?: number; // e.g., 0.05 for 5%; defaults to 0 if not configured
  deliveryCharge?: number; // defaults to 0 if not configured
}

export interface CartTotals {
  itemCount: number;
  quantitiesByUnit: Record<string, number>;
  subtotal: number;
  taxAmount: number;
  deliveryCharge: number;
  total: number;
}

function toPaise(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.round(amount * 100);
}

function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export function calculateItemSubtotal(unitPrice: number, quantity: number): number {
  if (!Number.isFinite(unitPrice) || !Number.isFinite(quantity) || unitPrice < 0 || quantity <= 0) {
    return 0;
  }
  return fromPaise(Math.round(toPaise(unitPrice) * quantity));
}

export function calculateCartTotals(
  items: CalculableCartItem[],
  options: CartCalculationOptions = {}
): CartTotals {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      itemCount: 0,
      quantitiesByUnit: {},
      subtotal: 0,
      taxAmount: 0,
      deliveryCharge: 0,
      total: 0,
    };
  }

  let subtotalPaise = 0;
  const quantitiesByUnit: Record<string, number> = {};

  for (const item of items) {
    const qty = Number(item.quantity_kg);
    const price = Number(item.price_per_kg);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) {
      continue;
    }
    subtotalPaise += Math.round(toPaise(price) * qty);
    const unit = item.unit || 'kg';
    quantitiesByUnit[unit] = Number(((quantitiesByUnit[unit] || 0) + qty).toFixed(2));
  }

  const taxRate =
    Number.isFinite(options.taxRate) && (options.taxRate as number) > 0
      ? (options.taxRate as number)
      : 0;
  const taxPaise = Math.round(subtotalPaise * taxRate);

  const deliveryPaise =
    Number.isFinite(options.deliveryCharge) && (options.deliveryCharge as number) > 0
      ? toPaise(options.deliveryCharge as number)
      : 0;

  const totalPaise = subtotalPaise + taxPaise + deliveryPaise;

  return {
    itemCount: items.length,
    quantitiesByUnit,
    subtotal: fromPaise(subtotalPaise),
    taxAmount: fromPaise(taxPaise),
    deliveryCharge: fromPaise(deliveryPaise),
    total: fromPaise(totalPaise),
  };
}
