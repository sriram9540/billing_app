import React, { useState, useMemo } from 'react';
import { BillItem, TierType, StoreSettings } from '../types/index.ts';
import { calculateBillTotals, formatAmount } from '../utils/pricing.ts';
import { paginateBillItems, getDensitySettings, BillPage } from '../utils/pagination.ts';
import { Printer, ArrowLeft, Check, Layers, AlertCircle } from 'lucide-react';

interface A4BillViewProps {
  tier: TierType;
  initialItems: BillItem[];
  storeSettings: StoreSettings;
  billNumber?: string;
  initialDate?: string;
  onBack: () => void;
  onBillSaved?: (billNo: string) => void;
}

export const A4BillView: React.FC<A4BillViewProps> = ({
  tier,
  initialItems,
  storeSettings,
  billNumber = '0001',
  initialDate,
  onBack,
  onBillSaved,
}) => {
  // Current date formatted as DD/MM/YYYY
  const defaultDateStr = useMemo(() => {
    if (initialDate) return initialDate;
    const now = new Date();
    const d = now.getDate().toString().padStart(2, '0');
    const m = (now.getMonth() + 1).toString().padStart(2, '0');
    const y = now.getFullYear();
    return `${d}/${m}/${y}`;
  }, [initialDate]);

  const [customerName, setCustomerName] = useState('Sample Customer');
  const [billDate, setBillDate] = useState(defaultDateStr);
  const [currentBillNo] = useState(billNumber);
  const [billSavedToast, setBillSavedToast] = useState(false);

  // Local bill items snapshot - editing rates here NEVER alters saved owner catalog!
  const [items, setItems] = useState<BillItem[]>(() =>
    initialItems.map((item) => ({ ...item }))
  );

  // String buffer for rate inputs to preserve formatted decimals like 115.00
  const [rateInputs, setRateInputs] = useState<Record<number, string>>(() => {
    const initialMap: Record<number, string> = {};
    initialItems.forEach((it, idx) => {
      initialMap[idx] = it.rate.toFixed(2);
    });
    return initialMap;
  });

  // Handle print-time rate edit with immediate recalculation and no layout shift
  const handleRateChange = (index: number, newRateStr: string) => {
    setRateInputs((prev) => ({ ...prev, [index]: newRateStr }));
    const newRate = parseFloat(newRateStr);
    setItems((prev) => {
      const next = [...prev];
      const target = { ...next[index] };
      target.rate = isNaN(newRate) ? 0 : Math.max(0, newRate);
      target.amount = Math.round(target.qty * target.rate * 100) / 100;
      next[index] = target;
      return next;
    });
  };

  const handleRateBlur = (index: number) => {
    setRateInputs((prev) => {
      const current = parseFloat(prev[index]);
      return {
        ...prev,
        [index]: isNaN(current) ? '0.00' : current.toFixed(2),
      };
    });
  };

  // Calculate live totals
  const totals = useMemo(() => calculateBillTotals(items), [items]);

  // Compute adaptive density and pages
  const density = useMemo(() => getDensitySettings(items.length), [items.length]);
  const pages: BillPage[] = useMemo(() => paginateBillItems(items), [items]);

  // Tier Badge Title
  const tierBadgeLabel = useMemo(() => {
    if (tier === 'customer') return 'CUSTOMER BILL';
    if (tier === 'wholesale') return 'WHOLESALE BILL';
    if (tier === 'mechanic') return 'MECHANIC BILL';
    return 'BILL';
  }, [tier]);

  const handlePrint = () => {
    if (onBillSaved) {
      onBillSaved(currentBillNo);
    }
    setBillSavedToast(true);
    setTimeout(() => setBillSavedToast(false), 3000);
    window.print();
  };

  // Quick Preset Test Scenarios to inspect 1, 5, 6, 10, 15, 16, 30 items + long names
  const loadPresetTest = (count: number, hasLongName = false) => {
    const mockList: BillItem[] = Array.from({ length: count }, (_, i) => {
      const itemNum = i + 1;
      let name = `Sample product ${itemNum}`;
      if (hasLongName && i === 0) {
        name = 'High-Precision Heavy-Duty Hydraulic Transmission Filter Assembly [Long Name Test Model X-200]';
      }
      const mrp = 100 + (itemNum * 15) % 800;
      const rate = Math.round(mrp * 0.94);
      const qty = (itemNum % 4) + 1;
      return {
        productId: `test-prod-${itemNum}`,
        barcode: `WINS-T${itemNum.toString().padStart(2, '0')}-99`,
        name,
        qty,
        mrp,
        rate,
        amount: qty * rate,
      };
    });
    setItems(mockList);
    const newRateInputs: Record<number, string> = {};
    mockList.forEach((it, idx) => {
      newRateInputs[idx] = it.rate.toFixed(2);
    });
    setRateInputs(newRateInputs);
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-16">
      {/* Top action bar (hidden during print) */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between shadow-xs print:hidden">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to products</span>
          </button>

          <div className="h-5 w-px bg-slate-200 hidden sm:block" />

          {/* Density status indicator */}
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>
              Mode: <strong className="capitalize">{density.mode}</strong> ({items.length} {items.length === 1 ? 'item' : 'items'}, {pages.length} {pages.length === 1 ? 'page' : 'pages'})
            </span>
          </div>
        </div>

        {/* Preset test bar for instant acceptance verification */}
        <div className="hidden lg:flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg p-1 text-xs">
          <span className="text-slate-500 font-medium px-2">Test rows:</span>
          {[1, 5, 6, 10, 15, 16, 30].map((count) => (
            <button
              key={count}
              onClick={() => loadPresetTest(count)}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                items.length === count
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-slate-700 hover:bg-slate-200'
              }`}
            >
              {count}
            </button>
          ))}
          <button
            onClick={() => loadPresetTest(items.length, true)}
            title="Inject long wrapping product name"
            className="px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800 hover:bg-amber-200 transition-colors ml-1 cursor-pointer"
          >
            Long Name
          </button>
        </div>

        <div className="flex items-center gap-3">
          {billSavedToast && (
            <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
              <Check className="w-4 h-4" /> Bill saved
            </span>
          )}
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-md shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print bill</span>
          </button>
        </div>
      </header>

      {/* Main A4 sheet container */}
      <main className="max-w-4xl mx-auto mt-6 px-4 print:p-0 print:m-0 print:max-w-none">
        {pages.map((page) => (
          <div
            key={page.pageNumber}
            className="a4-page bg-white mx-auto shadow-md print:shadow-none mb-8 print:mb-0 border border-slate-200 print:border-none relative flex flex-col justify-between"
            style={{
              width: '210mm',
              minHeight: '297mm',
              padding: '14mm 14mm 12mm 14mm',
              pageBreakAfter: page.isLastPage ? 'auto' : 'always',
              breakAfter: page.isLastPage ? 'auto' : 'page',
            }}
          >
            <div>
              {/* Header Section */}
              <div className="flex items-start justify-between pb-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 leading-tight">
                    {storeSettings.storeName || '[Store name]'}
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5 font-normal">
                    {storeSettings.address || '[Address]'} · {storeSettings.phone || '[Phone]'}
                  </p>
                </div>

                <div className="flex flex-col items-end">
                  <span className="bg-[#1d4ed8] text-white text-xs font-bold tracking-wider px-3.5 py-1 rounded uppercase">
                    {tierBadgeLabel}
                  </span>
                </div>
              </div>

              {/* Customer and Bill Details row */}
              <div className="flex items-end justify-between mt-3 mb-5">
                <div className="w-80">
                  <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase mb-1">
                    CUSTOMER NAME
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-md text-sm text-slate-800 font-medium focus:ring-1 focus:ring-blue-600 focus:outline-hidden print:border-slate-300"
                    placeholder="Enter customer name"
                  />
                </div>

                <div className="text-right text-sm">
                  <div className="text-slate-600">
                    Bill No. <strong className="text-slate-900 font-bold">{currentBillNo}</strong>
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    Date <strong className="text-slate-900 font-bold">{billDate}</strong>
                  </div>
                </div>
              </div>

              {/* Product Table */}
              <div className="w-full">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="bg-[#1d4ed8] text-white font-bold text-[11px] tracking-wider uppercase">
                      <th className="py-2.5 px-3 w-12 text-left">NO.</th>
                      <th className="py-2.5 px-3 text-left">ITEM</th>
                      <th className="py-2.5 px-3 w-16 text-center">QTY</th>
                      <th className="py-2.5 px-3 w-24 text-right">MRP</th>
                      <th className="py-2.5 px-3 w-28 text-right">RATE</th>
                      <th className="py-2.5 px-3 w-28 text-right">AMOUNT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {page.items.map((item, rowIdx) => {
                      const absoluteIndex = page.startIndex + rowIdx;
                      return (
                        <tr
                          key={item.productId || rowIdx}
                          className="border-b border-slate-200 text-slate-800"
                          style={{
                            fontSize: `${density.fontSizePt}pt`,
                            pageBreakInside: 'avoid',
                            breakInside: 'avoid',
                          }}
                        >
                          <td className={`${density.rowPaddingPy} px-3 text-left font-normal text-slate-700`}>
                            {absoluteIndex + 1}
                          </td>
                          <td className={`${density.rowPaddingPy} px-3 text-left font-normal`}>
                            {/* Max 2 lines wrapping without disturbing alignment */}
                            <div className="line-clamp-2 max-w-[280px] break-words leading-snug">
                              {item.name}
                            </div>
                          </td>
                          <td className={`${density.rowPaddingPy} px-3 text-center font-normal`}>
                            {item.qty}
                          </td>
                          <td className={`${density.rowPaddingPy} px-3 text-right font-normal tabular-nums`}>
                            {formatAmount(item.mrp)}
                          </td>
                          <td className={`${density.rowPaddingPy} px-3 text-right tabular-nums`}>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={rateInputs[absoluteIndex] ?? item.rate.toFixed(2)}
                              onChange={(e) => handleRateChange(absoluteIndex, e.target.value)}
                              onBlur={() => handleRateBlur(absoluteIndex)}
                              className="w-20 text-right font-medium text-slate-900 border-b-2 border-dashed border-blue-600 focus:outline-hidden focus:border-blue-800 bg-transparent tabular-nums p-0 m-0"
                              title="Print-time rate edit (changes apply to this bill only)"
                            />
                          </td>
                          <td className={`${density.rowPaddingPy} px-3 text-right font-normal tabular-nums`}>
                            {formatAmount(item.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {/* Dashed rate indicator note - printed directly below table on page with items */}
                <div className="mt-3 text-[11px] text-slate-500 font-normal">
                  Dashed rates can be changed before printing. Changes apply to this bill only and never alter saved product data.
                </div>
              </div>

              {/* Summary and Grand Total block (printed only on last page, never alone) */}
              {page.showTotals && (
                <div className="mt-6 flex justify-end">
                  <div className="w-64">
                    <div className="flex justify-between py-1 text-sm text-slate-700">
                      <span>Items</span>
                      <strong className="font-bold text-slate-900 tabular-nums">{totals.totalItems}</strong>
                    </div>
                    <div className="flex justify-between py-1 text-sm text-slate-700">
                      <span>Total quantity</span>
                      <strong className="font-bold text-slate-900 tabular-nums">{totals.totalQty}</strong>
                    </div>

                    <div className="border-b-2 border-[#1d4ed8] my-2" />

                    <div className="flex justify-between items-baseline py-1">
                      <span className="text-xl font-bold text-slate-900">Grand total</span>
                      <span className="text-2xl font-bold text-slate-900 tabular-nums">
                        {formatAmount(totals.grandTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Footer Section: Always present on every page */}
            <div className="pt-8">
              {page.showTotals ? (
                <div className="flex items-end justify-between">
                  <p className="text-xs text-slate-600 font-normal">
                    {storeSettings.thankYouNote || 'Thank you for your purchase.'}
                  </p>
                  <div className="text-center w-52">
                    <div className="border-b border-slate-700 mb-1" />
                    <span className="text-xs text-slate-700 font-normal">Authorised signature</span>
                  </div>
                </div>
              ) : null}

              {/* Page Number indicator */}
              <div className="text-center text-[10px] text-slate-400 mt-4 print:text-slate-500">
                Page {page.pageNumber} of {page.totalPages}
              </div>
            </div>
          </div>
        ))}
      </main>
    </div>
  );
};
