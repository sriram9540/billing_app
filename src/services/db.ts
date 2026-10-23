import { Product, TierProduct, TierType, Bill, StoreSettings } from '../types/index.ts';
import { sanitizeProductForTier } from '../utils/pricing.ts';
import { StoredAuth, hashPasswordWithSalt } from './auth.ts';

const DB_NAME = 'WinStoreOfflineDB_v1';
const DB_VERSION = 1;

// Default store settings
export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: '[Store name]',
  address: '[Address]',
  phone: '[Phone]',
  billPrefix: '',
  nextBillSeq: 2, // 0001 is used by first bill
  thankYouNote: 'Thank you for your purchase.',
};

// Seed sample products matching user reference image exactly
export const INITIAL_SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'prod-001',
    name: 'Sample product 1',
    mrp: 120.0,
    purchasePrice: 60.0,
    customerPrice: 115.0,
    mechanicPrice: 105.0,
    wholesalePrice: 95.0,
    bargainPrice: 110.0,
    barcode: 'WINS-SP01A94X-3A',
    createdAt: '2026-10-23T00:00:00.000Z',
    updatedAt: '2026-10-23T00:00:00.000Z',
  },
  {
    id: 'prod-002',
    name: 'Sample product 2',
    mrp: 350.0,
    purchasePrice: 180.0,
    customerPrice: 340.0,
    mechanicPrice: 310.0,
    wholesalePrice: 290.0,
    bargainPrice: 330.0,
    barcode: 'WINS-SP02B82K-4E',
    createdAt: '2026-10-23T00:00:00.000Z',
    updatedAt: '2026-10-23T00:00:00.000Z',
  },
  {
    id: 'prod-003',
    name: 'Sample product 3',
    mrp: 80.0,
    purchasePrice: 40.0,
    customerPrice: 75.0,
    mechanicPrice: 70.0,
    wholesalePrice: 65.0,
    bargainPrice: 72.0,
    barcode: 'WINS-SP03C71M-9F',
    createdAt: '2026-10-23T00:00:00.000Z',
    updatedAt: '2026-10-23T00:00:00.000Z',
  },
  {
    id: 'prod-004',
    name: 'Sample product 4',
    mrp: 640.0,
    purchasePrice: 350.0,
    customerPrice: 620.0,
    mechanicPrice: 580.0,
    wholesalePrice: 540.0,
    bargainPrice: 600.0,
    barcode: 'WINS-SP04D65P-B2',
    createdAt: '2026-10-23T00:00:00.000Z',
    updatedAt: '2026-10-23T00:00:00.000Z',
  },
  {
    id: 'prod-005',
    name: 'Sample product 5',
    mrp: 45.0,
    purchasePrice: 20.0,
    customerPrice: 42.0,
    mechanicPrice: 38.0,
    wholesalePrice: 35.0,
    bargainPrice: 40.0,
    barcode: 'WINS-SP05E43Q-7C',
    createdAt: '2026-10-23T00:00:00.000Z',
    updatedAt: '2026-10-23T00:00:00.000Z',
  },
  {
    id: 'prod-006',
    name: 'Sample product 6',
    mrp: 210.0,
    purchasePrice: 110.0,
    customerPrice: 200.0,
    mechanicPrice: 185.0,
    wholesalePrice: 170.0,
    bargainPrice: 195.0,
    barcode: 'WINS-SP06F39T-1D',
    createdAt: '2026-10-23T00:00:00.000Z',
    updatedAt: '2026-10-23T00:00:00.000Z',
  },
  // Sample products 7 through 20 for testing 7 to 15 and beyond (16+)
  ...Array.from({ length: 14 }, (_, i) => {
    const num = i + 7;
    const baseMrp = 100 + i * 25;
    return {
      id: `prod-${num.toString().padStart(3, '0')}`,
      name: `Sample product ${num}`,
      mrp: baseMrp,
      purchasePrice: Math.round(baseMrp * 0.5),
      customerPrice: Math.round(baseMrp * 0.92),
      mechanicPrice: Math.round(baseMrp * 0.85),
      wholesalePrice: Math.round(baseMrp * 0.78),
      bargainPrice: Math.round(baseMrp * 0.88),
      barcode: `WINS-SP${num.toString().padStart(2, '0')}Z7M${i % 9}-8E`,
      createdAt: '2026-10-23T00:00:00.000Z',
      updatedAt: '2026-10-23T00:00:00.000Z',
    };
  }),
];

class OfflineStoreDatabase {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private memoryFallbackProducts: Map<string, Product> = new Map();
  private memoryTombstonedBarcodes: Set<string> = new Set();
  private memorySettings: StoreSettings = { ...DEFAULT_SETTINGS };
  private memoryAuth: StoredAuth | null = null;
  private memoryBills: Bill[] = [];

  private isIDBAvailable(): boolean {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
  }

  private async getDB(): Promise<IDBDatabase> {
    if (!this.isIDBAvailable()) {
      throw new Error('IndexedDB unavailable');
    }

    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = request.result;

        if (!db.objectStoreNames.contains('products')) {
          const productStore = db.createObjectStore('products', { keyPath: 'id' });
          productStore.createIndex('barcode', 'barcode', { unique: true });
          productStore.createIndex('name', 'name', { unique: false });
        }

        if (!db.objectStoreNames.contains('tombstonedBarcodes')) {
          db.createObjectStore('tombstonedBarcodes', { keyPath: 'barcode' });
        }

        if (!db.objectStoreNames.contains('bills')) {
          const billStore = db.createObjectStore('bills', { keyPath: 'id' });
          billStore.createIndex('billNo', 'billNo', { unique: false });
          billStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }

        if (!db.objectStoreNames.contains('auth')) {
          db.createObjectStore('auth', { keyPath: 'key' });
        }
      };

      request.onsuccess = async () => {
        const db = request.result;
        resolve(db);
      };

      request.onerror = () => reject(request.error);
    });

    return this.dbPromise;
  }

  public async init(): Promise<void> {
    try {
      if (this.isIDBAvailable()) {
        const db = await this.getDB();
        const tx = db.transaction(['products', 'settings', 'auth'], 'readonly');
        const prodStore = tx.objectStore('products');
        const countReq = prodStore.count();

        await new Promise<void>((resolve, reject) => {
          countReq.onsuccess = async () => {
            if (countReq.result === 0) {
              // Seed sample products
              const writeTx = db.transaction(['products', 'settings', 'auth'], 'readwrite');
              const writeStore = writeTx.objectStore('products');
              for (const p of INITIAL_SAMPLE_PRODUCTS) {
                writeStore.put(p);
              }
              // Seed default settings
              const settingsStore = writeTx.objectStore('settings');
              settingsStore.put({ key: 'config', ...DEFAULT_SETTINGS });

              // Seed initial default owner password: 'admin' (can be changed in Owner section)
              const defaultAuth = await hashPasswordWithSalt('admin');
              const authStore = writeTx.objectStore('auth');
              authStore.put({ key: 'ownerAuth', ...defaultAuth });

              writeTx.oncomplete = () => resolve();
              writeTx.onerror = () => reject(writeTx.error);
            } else {
              resolve();
            }
          };
          countReq.onerror = () => reject(countReq.error);
        });
      } else {
        this.initMemoryFallback();
      }
    } catch {
      this.initMemoryFallback();
    }
  }

  private initMemoryFallback(): void {
    if (this.memoryFallbackProducts.size === 0) {
      INITIAL_SAMPLE_PRODUCTS.forEach((p) => this.memoryFallbackProducts.set(p.id, p));
    }
  }

  public async getAllProducts(): Promise<Product[]> {
    try {
      if (this.isIDBAvailable()) {
        const db = await this.getDB();
        return new Promise((resolve, reject) => {
          const tx = db.transaction('products', 'readonly');
          const store = tx.objectStore('products');
          const req = store.getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => reject(req.error);
        });
      }
    } catch {
      // fallback
    }
    return Array.from(this.memoryFallbackProducts.values());
  }

  public async getSanitizedProducts(tier: TierType): Promise<TierProduct[]> {
    const products = await this.getAllProducts();
    return products.map((p) => sanitizeProductForTier(p, tier));
  }

  public async getProductByBarcode(barcode: string): Promise<Product | null> {
    const clean = barcode.trim().toUpperCase();
    try {
      if (this.isIDBAvailable()) {
        const db = await this.getDB();
        return new Promise((resolve, reject) => {
          const tx = db.transaction('products', 'readonly');
          const store = tx.objectStore('products');
          const index = store.index('barcode');
          const req = index.get(clean);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });
      }
    } catch {
      // fallback
    }

    for (const p of this.memoryFallbackProducts.values()) {
      if (p.barcode.toUpperCase() === clean) return p;
    }
    return null;
  }

  public async getUsedBarcodes(): Promise<Set<string>> {
    const set = new Set<string>();
    const prods = await this.getAllProducts();
    prods.forEach((p) => set.add(p.barcode));

    try {
      if (this.isIDBAvailable()) {
        const db = await this.getDB();
        await new Promise<void>((resolve) => {
          const tx = db.transaction('tombstonedBarcodes', 'readonly');
          const store = tx.objectStore('tombstonedBarcodes');
          const req = store.getAll();
          req.onsuccess = () => {
            (req.result || []).forEach((t: { barcode: string }) => set.add(t.barcode));
            resolve();
          };
          req.onerror = () => resolve();
        });
      }
    } catch {
      // fallback
    }

    this.memoryTombstonedBarcodes.forEach((b) => set.add(b));
    return set;
  }

  public async saveProduct(product: Product): Promise<void> {
    try {
      if (this.isIDBAvailable()) {
        const db = await this.getDB();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction('products', 'readwrite');
          const store = tx.objectStore('products');
          const req = store.put(product);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
        return;
      }
    } catch {
      // fallback
    }
    this.memoryFallbackProducts.set(product.id, product);
  }

  public async deleteProduct(id: string): Promise<void> {
    const prods = await this.getAllProducts();
    const target = prods.find((p) => p.id === id);

    if (target) {
      try {
        if (this.isIDBAvailable()) {
          const db = await this.getDB();
          await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(['products', 'tombstonedBarcodes'], 'readwrite');
            const prodStore = tx.objectStore('products');
            const tombStore = tx.objectStore('tombstonedBarcodes');

            prodStore.delete(id);
            // Never reuse this barcode
            tombStore.put({ barcode: target.barcode, deletedAt: new Date().toISOString() });

            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          });
          return;
        }
      } catch {
        // fallback
      }

      this.memoryFallbackProducts.delete(id);
      this.memoryTombstonedBarcodes.add(target.barcode);
    }
  }

  public async getSettings(): Promise<StoreSettings> {
    try {
      if (this.isIDBAvailable()) {
        const db = await this.getDB();
        return new Promise((resolve) => {
          const tx = db.transaction('settings', 'readonly');
          const store = tx.objectStore('settings');
          const req = store.get('config');
          req.onsuccess = () => {
            if (req.result) {
              const { key, ...rest } = req.result;
              resolve(rest as StoreSettings);
            } else {
              resolve({ ...DEFAULT_SETTINGS });
            }
          };
          req.onerror = () => resolve({ ...DEFAULT_SETTINGS });
        });
      }
    } catch {
      // fallback
    }
    return { ...this.memorySettings };
  }

  public async saveSettings(settings: StoreSettings): Promise<void> {
    try {
      if (this.isIDBAvailable()) {
        const db = await this.getDB();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction('settings', 'readwrite');
          const store = tx.objectStore('settings');
          const req = store.put({ key: 'config', ...settings });
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
        return;
      }
    } catch {
      // fallback
    }
    this.memorySettings = { ...settings };
  }

  public async saveBill(bill: Bill): Promise<void> {
    try {
      if (this.isIDBAvailable()) {
        const db = await this.getDB();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction('bills', 'readwrite');
          const store = tx.objectStore('bills');
          const req = store.put(bill);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
      }
    } catch {
      // fallback
    }
    this.memoryBills.unshift(bill);

    // Auto-increment next bill sequence in settings
    const settings = await this.getSettings();
    settings.nextBillSeq += 1;
    await this.saveSettings(settings);
  }

  public async getAllBills(): Promise<Bill[]> {
    try {
      if (this.isIDBAvailable()) {
        const db = await this.getDB();
        return new Promise((resolve) => {
          const tx = db.transaction('bills', 'readonly');
          const store = tx.objectStore('bills');
          const req = store.getAll();
          req.onsuccess = () => {
            const list = req.result || [];
            list.sort((a: Bill, b: Bill) => b.timestamp - a.timestamp);
            resolve(list);
          };
          req.onerror = () => resolve([...this.memoryBills]);
        });
      }
    } catch {
      // fallback
    }
    return [...this.memoryBills];
  }

  public async getOwnerAuth(): Promise<StoredAuth | null> {
    try {
      if (this.isIDBAvailable()) {
        const db = await this.getDB();
        return new Promise((resolve) => {
          const tx = db.transaction('auth', 'readonly');
          const store = tx.objectStore('auth');
          const req = store.get('ownerAuth');
          req.onsuccess = () => {
            if (req.result) {
              resolve({
                saltHex: req.result.saltHex,
                hashHex: req.result.hashHex,
              });
            } else {
              resolve(null);
            }
          };
          req.onerror = () => resolve(this.memoryAuth);
        });
      }
    } catch {
      // fallback
    }
    return this.memoryAuth;
  }

  public async saveOwnerAuth(auth: StoredAuth): Promise<void> {
    try {
      if (this.isIDBAvailable()) {
        const db = await this.getDB();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction('auth', 'readwrite');
          const store = tx.objectStore('auth');
          const req = store.put({ key: 'ownerAuth', ...auth });
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
        return;
      }
    } catch {
      // fallback
    }
    this.memoryAuth = auth;
  }

  public async exportBackupJson(): Promise<string> {
    const products = await this.getAllProducts();
    const settings = await this.getSettings();
    const bills = await this.getAllBills();
    const auth = await this.getOwnerAuth();
    const usedBarcodes = Array.from(await this.getUsedBarcodes());

    const backupData = {
      appVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      products,
      settings,
      bills,
      auth,
      usedBarcodes,
    };

    return JSON.stringify(backupData, null, 2);
  }

  public async importBackupJson(jsonString: string): Promise<boolean> {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed || !Array.isArray(parsed.products) || !parsed.settings) {
        throw new Error('Invalid backup schema');
      }

      if (this.isIDBAvailable()) {
        const db = await this.getDB();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(['products', 'settings', 'bills', 'tombstonedBarcodes'], 'readwrite');
          const prodStore = tx.objectStore('products');
          const settingsStore = tx.objectStore('settings');
          const billStore = tx.objectStore('bills');
          const tombStore = tx.objectStore('tombstonedBarcodes');

          prodStore.clear();
          billStore.clear();
          tombStore.clear();

          for (const p of parsed.products) {
            prodStore.put(p);
          }

          settingsStore.put({ key: 'config', ...parsed.settings });

          if (Array.isArray(parsed.bills)) {
            for (const b of parsed.bills) {
              billStore.put(b);
            }
          }

          if (Array.isArray(parsed.usedBarcodes)) {
            for (const code of parsed.usedBarcodes) {
              tombStore.put({ barcode: code });
            }
          }

          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      }

      this.memoryFallbackProducts.clear();
      parsed.products.forEach((p: Product) => this.memoryFallbackProducts.set(p.id, p));
      this.memorySettings = parsed.settings;
      return true;
    } catch (e) {
      console.error('Import failed', e);
      return false;
    }
  }
}

export const offlineDB = new OfflineStoreDatabase();
