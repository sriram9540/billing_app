import React, { useState, useMemo } from 'react';
import { TierProduct, TierType, BillItem } from '../types/index.ts';
import { formatAmount } from '../utils/pricing.ts';
import { Search, Plus, Minus, ArrowLeft, Receipt, ShoppingCart, Check } from 'lucide-react';

interface ProductCatalogSelectorProps {
  tier: TierType;
  products: TierProduct[];
  onBack: () => void;
  onProceedToBilling: (items: BillItem[]) => void;
}

export const ProductCatalogSelector: React.FC<ProductCatalogSelectorProps> = ({
  tier,
  products,
  onBack,
  onProceedToBilling,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedQtyMap, setSelectedQtyMap] = useState<Record<string, number>>({});

  const tierTitle = useMemo(() => {
    if (tier === 'customer') return 'Customer Mode';
    if (tier === 'wholesale') return 'Wholesale Mode';
    if (tier === 'mechanic') return 'Mechanic Mode';
    return 'Billing Mode';
  }, [tier]);

  const tierDescription = useMemo(() => {
    if (tier === 'customer') return 'Showing retail MRP and Customer pricing only. (Wholesale & Mechanic prices hidden)';
    if (tier === 'wholesale') return 'Showing wholesale volume rates only. (Customer & Mechanic prices hidden)';
    if (tier === 'mechanic') return 'Showing workshop mechanic rates only. (Customer & Wholesale prices hidden)';
    return '';
  }, [tier]);

  // Fast client-side filter (<2ms)
  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return products;
    const q = searchQuery.toLowerCase().trim();
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q)
    );
  }, [products, searchQuery]);

  const updateQuantity = (product: TierProduct, delta: number) => {
    setSelectedQtyMap((prev) => {
      const current = prev[product.id] || 0;
      const next = Math.max(0, current + delta);
      const copy = { ...prev };
      if (next === 0) {
        delete copy[product.id];
      } else {
        copy[product.id] = next;
      }
      return copy;
    });
  };

  // Convert map to BillItems array
  const selectedBillItems: BillItem[] = useMemo(() => {
    const list: BillItem[] = [];
    for (const [prodId, qty] of Object.entries(selectedQtyMap)) {
      if (qty > 0) {
        const prod = products.find((p) => p.id === prodId);
        if (prod) {
          list.push({
            productId: prod.id,
            barcode: prod.barcode,
            name: prod.name,
            qty,
            mrp: prod.mrp,
            rate: prod.tierPrice,
            amount: qty * prod.tierPrice,
          });
        }
      }
    }
    return list;
  }, [selectedQtyMap, products]);

  const totalItemCount = selectedBillItems.length;
  const totalUnits = selectedBillItems.reduce((acc, it) => acc + it.qty, 0);
  const totalSum = selectedBillItems.reduce((acc, it) => acc + it.amount, 0);

  // Quick preset: Select initial 6 sample products matching reference bill
  const handleSelectSampleBill = () => {
    const sampleIds = ['prod-001', 'prod-002', 'prod-003', 'prod-004', 'prod-005', 'prod-006'];
    const sampleQtys: Record<string, number> = {
      'prod-001': 2,
      'prod-002': 1,
      'prod-003': 3,
      'prod-004': 1,
      'prod-005': 4,
      'prod-006': 2,
    };
    setSelectedQtyMap(sampleQtys);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-20 shadow-xs">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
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
                <span>{tierTitle}</span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 uppercase">
                  {tier}
                </span>
              </h1>
              <p className="text-xs text-slate-500 font-normal">{tierDescription}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleSelectSampleBill}
              className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-md font-medium cursor-pointer transition-colors"
              title="Loads the 6 sample products matching the reference customer bill"
            >
              Load Sample 6 Items
            </button>

            <button
              disabled={totalItemCount === 0}
              onClick={() => onProceedToBilling(selectedBillItems)}
              className={`inline-flex items-center gap-2 px-5 py-2 rounded-md text-sm font-semibold transition-all shadow-xs cursor-pointer ${
                totalItemCount > 0
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>Generate Bill ({totalItemCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="max-w-6xl mx-auto w-full p-6 flex-1 flex flex-col md:flex-row gap-6">
        {/* Product Selection List */}
        <div className="flex-1">
          {/* Search Bar */}
          <div className="relative mb-4">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products by name or barcode (instant offline filter)..."
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-xs"
            />
          </div>

          {/* Product Items Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4">Barcode</th>
                  <th className="py-3 px-4 text-right">MRP</th>
                  <th className="py-3 px-4 text-right">Rate</th>
                  <th className="py-3 px-4 text-center">Add to Bill</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p) => {
                  const qty = selectedQtyMap[p.id] || 0;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {p.name}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">
                        {p.barcode}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-500 tabular-nums">
                        {formatAmount(p.mrp)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums">
                        {formatAmount(p.tierPrice)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {qty === 0 ? (
                          <button
                            onClick={() => updateQuantity(p, 1)}
                            className="inline-flex items-center gap-1 px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded cursor-pointer transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-2 border border-blue-200 rounded px-1.5 py-0.5 bg-blue-50/50">
                            <button
                              onClick={() => updateQuantity(p, -1)}
                              className="text-slate-600 hover:text-slate-900 p-0.5 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-bold text-xs text-blue-800 w-5 text-center">
                              {qty}
                            </span>
                            <button
                              onClick={() => updateQuantity(p, 1)}
                              className="text-slate-600 hover:text-slate-900 p-0.5 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Bill Tray Sidebar */}
        <aside className="w-full md:w-80 bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between h-fit">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                <ShoppingCart className="w-4 h-4 text-blue-600" />
                <span>Selected Items ({totalItemCount})</span>
              </h2>
              {totalItemCount > 0 && (
                <button
                  onClick={() => setSelectedQtyMap({})}
                  className="text-xs text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            {totalItemCount === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 font-normal">
                No items selected yet. Click Add next to any product or click &quot;Load Sample 6 Items&quot;.
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 pr-1">
                {selectedBillItems.map((item) => (
                  <div key={item.productId} className="py-2 text-xs flex justify-between items-center">
                    <div className="truncate pr-2">
                      <div className="font-medium text-slate-800 truncate">{item.name}</div>
                      <div className="text-slate-400">{item.qty} × {formatAmount(item.rate)}</div>
                    </div>
                    <div className="font-bold text-slate-900 tabular-nums">
                      {formatAmount(item.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 mt-4">
            <div className="flex justify-between text-xs text-slate-600 mb-1">
              <span>Total Units:</span>
              <span className="font-bold text-slate-800 tabular-nums">{totalUnits}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-900 font-bold mb-4">
              <span>Estimated Total:</span>
              <span className="tabular-nums">{formatAmount(totalSum)}</span>
            </div>

            <button
              disabled={totalItemCount === 0}
              onClick={() => onProceedToBilling(selectedBillItems)}
              className={`w-full py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                totalItemCount > 0
                  ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>Proceed to Billing</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
