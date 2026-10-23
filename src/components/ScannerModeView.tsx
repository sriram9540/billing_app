import React, { useState, useEffect, useRef } from 'react';
import { Product, TierType, BillItem } from '../types/index.ts';
import { offlineDB } from '../services/db.ts';
import { scannerManager } from '../services/scannerListener.ts';
import { formatAmount } from '../utils/pricing.ts';
import {
  ScanLine,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  Plus,
  Minus,
  Trash2,
  Info,
  Laptop,
} from 'lucide-react';

interface ScannedEntry {
  product: Product;
  qty: number;
}

interface ScannerModeViewProps {
  onBack: () => void;
  onProceedToBilling: (items: BillItem[], tier: TierType) => void;
}

export const ScannerModeView: React.FC<ScannerModeViewProps> = ({
  onBack,
  onProceedToBilling,
}) => {
  const [scannedItems, setScannedItems] = useState<ScannedEntry[]>([]);
  const [manualCode, setManualCode] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastScannedProduct, setLastScannedProduct] = useState<Product | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<TierType>('customer');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus barcode input
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleBarcodeScanned = async (barcode: string) => {
    setErrorMessage(null);
    const cleanCode = barcode.trim().toUpperCase();
    if (!cleanCode) return;

    const product = await offlineDB.getProductByBarcode(cleanCode);

    if (!product) {
      setErrorMessage(
        `Barcode "${cleanCode}" not found in local store database. Verify that this barcode was created in this application.`
      );
      setLastScannedProduct(null);
      return;
    }

    setLastScannedProduct(product);

    // Repeated scan increases quantity!
    setScannedItems((prev) => {
      const idx = prev.findIndex((item) => item.product.id === product.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      } else {
        return [{ product, qty: 1 }, ...prev];
      }
    });

    setManualCode('');
  };

  // Connect global keyboard listener
  useEffect(() => {
    scannerManager.startListening();
    const unsubscribe = scannerManager.onScan((code) => {
      handleBarcodeScanned(code);
    });

    return () => {
      scannerManager.stopListening();
      unsubscribe();
    };
  }, []);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim()) {
      handleBarcodeScanned(manualCode.trim());
    }
  };

  const updateItemQty = (productId: string, delta: number) => {
    setScannedItems((prev) =>
      prev
        .map((it) => {
          if (it.product.id === productId) {
            const newQty = it.qty + delta;
            return newQty > 0 ? { ...it, qty: newQty } : null;
          }
          return it;
        })
        .filter(Boolean) as ScannedEntry[]
    );
  };

  const removeItem = (productId: string) => {
    setScannedItems((prev) => prev.filter((it) => it.product.id !== productId));
  };

  // Convert scanned items with selected tier prices into BillItems
  const handleProceedWithTier = (tier: TierType) => {
    const billItems: BillItem[] = scannedItems.map(({ product, qty }) => {
      let rate: number;
      if (tier === 'customer') rate = product.customerPrice;
      else if (tier === 'wholesale') rate = product.wholesalePrice;
      else if (tier === 'mechanic') rate = product.mechanicPrice;
      else rate = product.customerPrice;

      return {
        productId: product.id,
        barcode: product.barcode,
        name: product.name,
        qty,
        mrp: product.mrp,
        rate,
        amount: qty * rate,
      };
    });

    onProceedToBilling(billItems, tier);
  };

  const totalCount = scannedItems.reduce((acc, it) => acc + it.qty, 0);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-20 shadow-xs">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <div>
              <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <ScanLine className="w-5 h-5 text-cyan-600" />
                <span>Scanner Station</span>
              </h1>
              <p className="text-xs text-slate-500 font-normal">
                Windows USB HID Scanner · Auto-Detect · Instant Lookup
              </p>
            </div>
          </div>

          <button
            disabled={scannedItems.length === 0}
            onClick={() => setShowCategoryModal(true)}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-sm font-semibold transition-all shadow-xs cursor-pointer ${
              scannedItems.length > 0
                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>Select Category & Bill ({scannedItems.length} items)</span>
          </button>
        </div>
      </header>

      <div className="max-w-5xl mx-auto w-full p-6 flex-1 flex flex-col gap-6">
        {/* Hardware Status & Explanation Card */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-cyan-50 text-cyan-700">
              <Laptop className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">Windows Scanner Detection: Active</h2>
                <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  USB HID Wedge Ready
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Supports all standard 1D/2D USB and wireless barcode scanners on Windows (Honeywell, Zebra, Datalogic, Eyoyo, Netum). Scanners send rapid keystroke bursts ending in [Enter]. Point and scan anywhere on this screen!
              </p>
            </div>
          </div>

          {/* Quick test scan button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleBarcodeScanned('WINS-SP01A94X-3A')}
              className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium px-3 py-2 rounded-md transition-colors cursor-pointer"
              title="Simulates scanning sample product 1"
            >
              Test Scan (Sample 1)
            </button>
            <button
              onClick={() => handleBarcodeScanned('WINS-SP02B82K-4E')}
              className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium px-3 py-2 rounded-md transition-colors cursor-pointer"
              title="Simulates scanning sample product 2"
            >
              Test Scan (Sample 2)
            </button>
          </div>
        </div>

        {/* Scan Input Bar */}
        <form onSubmit={handleManualSubmit} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Scan Barcode or Enter Code Manually
          </label>
          <div className="flex gap-3">
            <div className="relative flex-1">
              <ScanLine className="w-5 h-5 text-slate-400 absolute left-3 top-3" />
              <input
                ref={inputRef}
                type="text"
                data-scanner-input="true"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Scan with handheld scanner or enter barcode (e.g. WINS-SP01A94X-3A)..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 font-mono tracking-wider focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 bg-cyan-700 hover:bg-cyan-800 text-white text-sm font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              Scan
            </button>
          </div>

          {errorMessage && (
            <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-rose-700 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {lastScannedProduct && !errorMessage && (
            <div className="mt-3 p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-emerald-800 text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>
                  Detected: <strong>{lastScannedProduct.name}</strong> ({lastScannedProduct.barcode})
                </span>
              </div>
              <span className="font-semibold text-emerald-900">
                MRP: {formatAmount(lastScannedProduct.mrp)}
              </span>
            </div>
          )}
        </form>

        {/* Visible Scanned Items List */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Scanned Products Tray</h2>
              <p className="text-xs text-slate-500 font-normal">
                Scanning the same barcode multiple times automatically increases quantity
              </p>
            </div>
            <div className="text-right text-xs">
              <span className="text-slate-500">Total Items: </span>
              <strong className="text-slate-900 font-bold">{scannedItems.length}</strong>
              <span className="text-slate-400 mx-2">|</span>
              <span className="text-slate-500">Total Units: </span>
              <strong className="text-slate-900 font-bold">{totalCount}</strong>
            </div>
          </div>

          {scannedItems.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">
              <ScanLine className="w-10 h-10 mx-auto text-slate-300 mb-2 stroke-1" />
              <p>No products scanned yet.</p>
              <p className="text-xs text-slate-400 mt-1">
                Scan any barcode with your USB scanner or use the Test Scan buttons above.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Item</th>
                    <th className="py-2.5 px-3">Barcode</th>
                    <th className="py-2.5 px-3 text-right">MRP</th>
                    <th className="py-2.5 px-3 text-center w-36">Quantity</th>
                    <th className="py-2.5 px-3 text-center w-16">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scannedItems.map(({ product, qty }) => (
                    <tr key={product.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3 font-medium text-slate-900">
                        {product.name}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-500">
                        {product.barcode}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-500 tabular-nums">
                        {formatAmount(product.mrp)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="inline-flex items-center gap-2 border border-slate-200 rounded px-2 py-0.5 bg-slate-50">
                          <button
                            onClick={() => updateItemQty(product.id, -1)}
                            className="text-slate-600 hover:text-slate-900 p-0.5 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-bold text-xs text-slate-800 w-6 text-center tabular-nums">
                            {qty}
                          </span>
                          <button
                            onClick={() => updateItemQty(product.id, 1)}
                            className="text-slate-600 hover:text-slate-900 p-0.5 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => removeItem(product.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Category Selection Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-1">
              Select Category for Billing
            </h3>
            <p className="text-xs text-slate-500 mb-5">
              Choose which pricing tier to apply to the {scannedItems.length} scanned products before generating the bill.
            </p>

            <div className="space-y-3 mb-6">
              {[
                {
                  id: 'customer' as const,
                  title: 'Customer',
                  desc: 'Standard retail pricing tier',
                  badge: 'Retail',
                  color: 'border-blue-500 bg-blue-50/50',
                },
                {
                  id: 'wholesale' as const,
                  title: 'Wholesale',
                  desc: 'Volume pricing tier',
                  badge: 'Wholesale',
                  color: 'border-emerald-500 bg-emerald-50/50',
                },
                {
                  id: 'mechanic' as const,
                  title: 'Mechanic',
                  desc: 'Automotive / workshop discount tier',
                  badge: 'Mechanic',
                  color: 'border-amber-500 bg-amber-50/50',
                },
              ].map((cat) => (
                <label
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex items-center justify-between p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                    selectedCategory === cat.id
                      ? `${cat.color} font-semibold text-slate-900`
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="tier_category"
                      checked={selectedCategory === cat.id}
                      onChange={() => setSelectedCategory(cat.id)}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                      <div className="font-bold text-sm">{cat.title}</div>
                      <div className="text-xs text-slate-500 font-normal">{cat.desc}</div>
                    </div>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded font-medium bg-white border border-slate-200">
                    {cat.badge}
                  </span>
                </label>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowCategoryModal(false)}
                className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowCategoryModal(false);
                  handleProceedWithTier(selectedCategory);
                }}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold shadow-xs cursor-pointer"
              >
                Apply & Move to Bill
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
