export type UserRole = 'kitchen' | 'farmer' | 'driver' | 'admin';

export type OrderStatus = 'Pending' | 'Harvested' | 'Quality Checked' | 'In Transit' | 'Delivered';

export type ProduceCategory = 'All' | 'Leafy Greens' | 'Vegetables' | 'Root Veg' | 'Fruits' | 'Spices';

export interface User {
  user_id: number;
  id: number;
  full_name: string;
  name: string;
  name_te: string | null;
  username: string;
  email: string | null;
  role: UserRole;
  phone: string;
  village_or_area: string;
  village_te: string | null;
  business_name: string | null;
  upi_id: string | null;
  gstin: string | null;
  address: string | null;
  distance_km: number;
  rating: number;
  verified: boolean;
}

export interface RegisterPayload {
  full_name: string;
  username: string;
  password: string;
  role: Exclude<UserRole, 'admin'>;
  village_or_area: string;
  upi_id?: string;
  business_name?: string;
  phone?: string;
}

export interface ProduceListing {
  id: number;
  farmer_id: number;
  farmer_name: string;
  farmer_name_te: string | null;
  farmer_business: string | null;
  farmer_phone: string;
  village: string;
  village_te: string | null;
  distance_km: number;
  farmer_rating: number;
  farmer_verified: boolean;
  name_en: string;
  name_te: string;
  category: Exclude<ProduceCategory, 'All'>;
  unit: string;
  available_kg: number;
  initial_kg: number;
  price_per_kg: number;
  mandi_price_per_kg: number;
  freshness_score: number;
  harvest_date: string;
  harvested_at: string;
  is_organic: boolean;
  grade: string;
  min_order_kg: number;
  crop_icon: string;
  status: 'active' | 'sold_out' | 'archived';
  created_at: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  produce_id: number;
  farmer_id: number;
  farmer_name: string;
  farmer_name_te: string | null;
  farmer_village: string;
  farmer_village_te: string | null;
  farmer_phone: string;
  crop_name_en: string;
  crop_name_te: string;
  quantity_kg: number;
  weighed_kg: number | null;
  unit_price_inr: number;
  mandi_price_inr: number;
  line_total_inr: number;
  farmer_ready: boolean;
}

export interface DeliveryInfo {
  delivery_id: number;
  pickup_status: 'ASSIGNED' | 'ARRIVED_AT_FARM' | 'PICKUP_IN_PROGRESS' | 'PICKED_UP' | null;
  pickup_status_updated_at: string | null;
  delivery_status: 'PICKED_UP' | 'IN_TRANSIT' | 'ARRIVED_AT_DESTINATION' | 'DELIVERED' | null;
  delivery_status_updated_at: string | null;
  route_name: string;
  crate_code: string;
  cold_chain_temp_c: number;
  expected_weight_kg: number;
  actual_pickup_weight_kg: number | null;
  pickup_verified: boolean;
  pickup_verified_at: string | null;
  dropoff_verified: boolean;
  dropoff_photo_ref: string | null;
  dropoff_verified_at: string | null;
}

export interface Payout {
  id: number;
  order_id: number;
  order_code?: string;
  delivery_date?: string;
  order_status?: OrderStatus;
  kitchen_business?: string;
  farmer_id: number;
  farmer_name?: string;
  farmer_name_te?: string | null;
  farmer_village?: string;
  amount_inr: number;
  platform_fee_inr: number;
  net_payout_inr: number;
  upi_id: string;
  upi_ref: string | null;
  status: 'Pending' | 'Processing' | 'Settled';
  settled_at: string | null;
  created_at?: string;
}

export interface Order {
  id: number;
  order_code: string;
  kitchen_id: number;
  kitchen_name: string;
  kitchen_business: string | null;
  kitchen_area: string;
  kitchen_address: string | null;
  kitchen_phone: string;
  kitchen_gstin: string | null;
  driver_id: number | null;
  driver_name: string | null;
  driver_phone: string | null;
  delivery_slot: string;
  delivery_date: string;
  status: OrderStatus;
  subtotal_inr: number;
  gst_inr: number;
  delivery_fee_inr: number;
  total_inr: number;
  mandi_savings_inr: number;
  total_weight_kg: number;
  farmer_ready: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
  delivery: DeliveryInfo | null;
  items: OrderItem[];
  payouts: Payout[];
}

export interface CartItem {
  produce: ProduceListing;
  quantityKg: number;
}

export interface AdminAnalytics {
  kpis: {
    dailyVolumeKg: number;
    gmvInr: number;
    platformCommissionInr: number;
    zeroWastePct: number;
    activeRoutes: number;
    totalOrders: number;
    activeFarmers: number;
    settledPayoutsInr: number;
    pendingPayoutsInr: number;
  };
  dailySeries: Array<{
    date: string;
    volume_kg: number;
    gmv_inr: number;
    zero_waste_pct: number;
    active_routes: number;
  }>;
  topCrops: Array<{
    name: string;
    name_te: string;
    volume_kg: number;
    revenue_inr: number;
  }>;
}
