export type TierType = 'customer' | 'wholesale' | 'mechanic';

export interface Product {
  id: string;
  name: string;
  image?: string; // compressed base64 data URL
  mrp: number;
  purchasePrice: number; // Strictly owner-only
  customerPrice: number;
  mechanicPrice: number;
  wholesalePrice: number;
  bargainPrice: number;
  barcode: string; // Unique, immutable once created
  createdAt: string;
  updatedAt: string;
}

// Sanitized product view per tier (strictly hides restricted prices)
export interface TierProduct {
  id: string;
  name: string;
  image?: string;
  mrp: number;
  tierPrice: number;
  tier: TierType;
  barcode: string;
}

export interface BillItem {
  productId: string;
  barcode: string;
  name: string;
  qty: number;
  mrp: number;
  rate: number; // Dash-underlined editable rate on the bill
  amount: number; // qty * rate
}

export interface Bill {
  id: string;
  billNo: string;
  date: string; // DD/MM/YYYY
  timestamp: number;
  customerName: string;
  tier: TierType;
  items: BillItem[];
  totalItems: number;
  totalQty: number;
  grandTotal: number;
}

export interface StoreSettings {
  storeName: string;
  address: string;
  phone: string;
  billPrefix: string;
  nextBillSeq: number;
  thankYouNote: string;
}

export interface ScannerStatus {
  isListening: boolean;
  scannerType: 'USB HID Keyboard Wedge' | 'WebHID Direct' | 'Emulated Wedge';
  detected: boolean;
  lastCode: string | null;
  lastScanTime: number | null;
}
