export type Lang = 'en' | 'te';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatNumberIN(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 1,
  }).format(value);
}

export function timeAgoLabel(isoDate: string, lang: Lang = 'en'): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) {
    return lang === 'te' ? `${mins} ని. క్రితం కోత` : `Harvested ${mins}m ago`;
  }
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) {
    return lang === 'te' ? `${hrs} గం. క్రితం కోత` : `Harvested ${hrs}h ago`;
  }
  const days = Math.floor(hrs / 24);
  return lang === 'te' ? `${days} రోజుల క్రితం` : `${days}d ago`;
}

export const FARMER_COPY = {
  en: {
    hubTitle: 'Farmer Harvest & Payout Hub',
    welcome: 'Namaskaram',
    subtitle: 'Direct farm-gate orders from local kitchens. Zero middlemen, instant UPI payouts.',
    addHarvestBtn: '+ Log Today’s Harvest',
    checklistTitle: 'Morning Harvest Checklist',
    checklistSubtitle: 'Confirmed kitchen orders ready to pack before cold-chain van pickup',
    payoutTitle: 'UPI Earnings & Payout Tracker',
    settledLabel: 'Settled to UPI',
    pendingLabel: 'In Escrow (Pickup Ready)',
    myListingsTitle: 'Active Farm Listings',
    markReadyBtn: 'Confirm Harvested & Crated',
    readyDoneLabel: 'Ready for Pickup',
    noChecklist: 'All morning harvest tasks are completed! Check back after 8:00 PM cutoff.',
    cropQty: 'Available Stock',
    pricePerKg: 'Your Farm Price',
    soldOut: 'Sold Out',
    active: 'Live on Hub',
    drawerTitle: 'Log Today’s Fresh Harvest',
    drawerSubtitle: 'Pick a crop icon, enter weight in kg and price/kg',
    selectCrop: 'Select Crop',
    cropNameEn: 'Crop Name (English)',
    cropNameTe: 'Crop Name (Telugu)',
    category: 'Category',
    availableKg: 'Available Weight (kg)',
    priceKg: 'Farm Price (₹ / kg)',
    harvestDate: 'Harvest Date',
    publishBtn: 'Publish to Live Kitchens',
    publishing: 'Publishing Harvest...',
    upiLedger: 'Recent UPI Settlements',
    organicBadge: '100% Natural',
    batchValue: 'Batch Value',
    escrowLocked: 'Escrow Locked',
    settledStatus: 'Settled',
    pendingStatus: 'Pending',
  },
  te: {
    hubTitle: 'రైతు పంట & చెల్లింపు కేంద్రం',
    welcome: 'నమస్కారం',
    subtitle: 'దళారులు లేకుండా నేరుగా హోటళ్లు, హాస్టళ్లకు అమ్మకం. తక్షణ UPI చెల్లింపులు.',
    addHarvestBtn: '+ నేటి పంటను నమోదు చేయండి',
    checklistTitle: 'ఉదయం కోత జాబితా (చెక్‌లిస్ట్)',
    checklistSubtitle: 'వ్యాన్ పికప్‌కు ముందు సిద్ధం చేయాల్సిన నిర్ధారిత కిచెన్ ఆర్డర్లు',
    payoutTitle: 'UPI ఆదాయం & చెల్లింపు వివరాలు',
    settledLabel: 'UPI కి జమ అయిన మొత్తం',
    pendingLabel: 'పెండింగ్ చెల్లింపు (ఎస్క్రో)',
    myListingsTitle: 'మార్కెట్లో నా ప్రస్తుత పంటలు',
    markReadyBtn: 'కోత పూర్తయింది — పికప్‌కు సిద్ధం',
    readyDoneLabel: 'పికప్‌కు సిద్ధంగా ఉంది',
    noChecklist: 'నేటి ఉదయం కోత పనులన్నీ పూర్తయ్యాయి! రాత్రి 8:00 తర్వాత మళ్లీ చూడండి.',
    cropQty: 'అందుబాటులో ఉన్న బరువు',
    pricePerKg: 'రైతు ధర',
    soldOut: 'అమ్ముడైంది',
    active: 'లైవ్‌లో ఉంది',
    drawerTitle: 'నేటి తాజా పంటను నమోదు చేయండి',
    drawerSubtitle: 'పంటను ఎంచుకుని, కిలోల బరువు మరియు ధరను నమోదు చేయండి',
    selectCrop: 'పంటను ఎంచుకోండి',
    cropNameEn: 'పంట పేరు (ఇంగ్లీష్)',
    cropNameTe: 'పంట పేరు (తెలుగు)',
    category: 'వర్గం',
    availableKg: 'అందుబాటులో ఉన్న బరువు (కిలోలు)',
    priceKg: 'ధర (₹ / కిలో)',
    harvestDate: 'కోత తేదీ',
    publishBtn: 'మార్కెట్లో ప్రచురించండి',
    publishing: 'నమోదు అవుతోంది...',
    upiLedger: 'ఇటీవలి UPI చెల్లింపులు',
    organicBadge: 'సహజ సాగు',
    switchAccount: 'రైతు ఖాతా',
    batchValue: 'బ్యాచ్ విలువ',
    escrowLocked: 'ఎస్క్రోలో ఉంది',
    settledStatus: 'చెల్లించబడింది',
    pendingStatus: 'పెండింగ్',
  },
} as const;

export const CROP_PRESETS = [
  { name_en: 'Organic Naatu Tomatoes', name_te: 'నాటు టమాటాలు', category: 'Vegetables', icon: 'tomato', defaultPrice: 28 },
  { name_en: 'Tender Bhindi (Okra)', name_te: 'లేత బెండకాయలు', category: 'Vegetables', icon: 'okra', defaultPrice: 34 },
  { name_en: 'Fresh Palak (Spinach)', name_te: 'పాలకూర', category: 'Leafy Greens', icon: 'leaf', defaultPrice: 24 },
  { name_en: 'Guntur Teja Chillies', name_te: 'గుంటూరు తేజ మిర్చి', category: 'Spices', icon: 'chilli', defaultPrice: 145 },
  { name_en: 'Chakkarakeli Bananas', name_te: 'చక్కెరకేళి అరటిపండ్లు', category: 'Fruits', icon: 'banana', defaultPrice: 42 },
  { name_en: 'Duggirala Fresh Turmeric', name_te: 'దుగ్గిరాల పచ్చి పసుపు', category: 'Root Veg', icon: 'root', defaultPrice: 78 },
  { name_en: 'Fresh Coriander', name_te: 'కొత్తిమీర', category: 'Leafy Greens', icon: 'sprout', defaultPrice: 48 },
  { name_en: 'Namburu Red Onions', name_te: 'ఎర్ర ఉల్లిపాయలు', category: 'Root Veg', icon: 'onion', defaultPrice: 32 },
] as const;

export const STATUS_LABELS_TE: Record<string, string> = {
  Pending: 'పెండింగ్‌లో ఉంది',
  Harvested: 'కోత పూర్తయింది',
  'Quality Checked': 'నాణ్యత తనిఖీ',
  'In Transit': 'రవాణాలో ఉంది',
  Delivered: 'డెలివరీ అయింది',
};
