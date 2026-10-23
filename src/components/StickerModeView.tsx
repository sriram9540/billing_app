import React, { useState } from 'react';
import { Product } from '../types/index.ts';
import { activePriceCipher } from '../utils/stickerCrypto.ts';
import { BarcodeRenderer } from './BarcodeRenderer.tsx';
import { ArrowLeft, Printer, Tag, AlertCircle, CheckSquare, Square } from 'lucide-react';

interface StickerModeViewProps {
  products: Product[];
  onBack: () => void;
}

export const StickerModeView: React.FC<StickerModeViewProps> = ({ products, onBack }) => {
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(
    () => new Set(products.slice(0, 6).map((p) => p.id))
  );

  const toggleSelect = (id: string) => {
    setSelectedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    setSelectedProductIds(new Set(products.map((p) => p.id)));
  };

  const deselectAll = () => {
    setSelectedProductIds(new Set());
  };

  const selectedProducts = products.filter((p) => selectedProductIds.has(p.id));

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-20 shadow-xs print:hidden">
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
                <Tag className="w-5 h-5 text-purple-600" />
                <span>Sticker Printing Module</span>
              </h1>
              <p className="text-xs text-slate-500 font-normal">
                Barcode + Encrypted Price Tags · Separate Replaceable Scheme
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={selectAll}
              className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-md font-medium cursor-pointer"
            >
              Select All
            </button>
            <button
              onClick={deselectAll}
              className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-md font-medium cursor-pointer"
            >
              Clear
            </button>
            <button
              disabled={selectedProducts.length === 0}
              onClick={() => window.print()}
              className={`inline-flex items-center gap-2 px-5 py-2 rounded-md text-sm font-semibold shadow-xs cursor-pointer ${
                selectedProducts.length > 0
                  ? 'bg-purple-600 hover:bg-purple-700 text-white'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Printer className="w-4 h-4" />
              <span>Print Stickers ({selectedProducts.length})</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto w-full p-6 flex-1 flex flex-col gap-6">
        {/* Encryption Scheme Notice */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 print:hidden">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-800">
            <strong className="font-bold">Active Encryption Scheme:</strong> {activePriceCipher.getSchemeLabel()}
            <p className="mt-1 text-amber-700 leading-relaxed font-normal">
              Notice: Per requirements, until the owner supplies the custom encryption algorithm and keys, this sticker module uses an isolated temporary plug-in cipher. It does not provide cryptographic security. The layout and encryption logic are decoupled for easy swap.
            </p>
          </div>
        </div>

        {/* Product selector grid (screen only) */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs print:hidden">
          <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
            Select Products to Print Stickers
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
            {products.map((p) => {
              const isSelected = selectedProductIds.has(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => toggleSelect(p.id)}
                  className={`p-2.5 rounded-lg border text-left text-xs transition-all flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? 'border-purple-500 bg-purple-50/50 text-purple-950 font-medium'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-[10px] text-slate-400">{p.barcode.slice(-7)}</span>
                    {isSelected ? (
                      <CheckSquare className="w-3.5 h-3.5 text-purple-600" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                  <div className="truncate font-medium">{p.name}</div>
                  <div className="text-[10px] text-slate-400 mt-1">MRP: {p.mrp.toFixed(2)}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Printable Stickers Sheet */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs print:border-none print:p-0 print:shadow-none">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-200 print:hidden">
            <h2 className="text-sm font-bold text-slate-900">
              Print Sheet Preview ({selectedProducts.length} stickers)
            </h2>
            <span className="text-xs text-slate-500">A4 Label Grid (3 columns)</span>
          </div>

          {selectedProducts.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">
              No products selected. Check items above to preview stickers.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 print:grid-cols-3 print:gap-3">
              {selectedProducts.map((p) => {
                const encryptedPrice = activePriceCipher.encryptPrice(p.customerPrice);
                return (
                  <div
                    key={p.id}
                    className="border-2 border-dashed border-slate-300 print:border-solid print:border-black rounded-lg p-3 flex flex-col items-center justify-between bg-white text-center shadow-2xs"
                    style={{ minHeight: '130px', pageBreakInside: 'avoid', breakInside: 'avoid' }}
                  >
                    <div className="w-full">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {p.name}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                        MRP {p.mrp.toFixed(2)}
                      </div>
                    </div>

                    {/* Barcode graphic */}
                    <div className="my-2">
                      <BarcodeRenderer value={p.barcode} width={180} height={40} showText={true} />
                    </div>

                    {/* Encrypted price tag */}
                    <div className="w-full pt-1 border-t border-slate-100 flex items-center justify-between px-2 text-[10px]">
                      <span className="text-slate-400 font-semibold">SEC-TAG:</span>
                      <span className="font-mono font-bold text-slate-800 tracking-wider">
                        {encryptedPrice}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
