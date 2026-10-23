/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Product, TierProduct, TierType, BillItem, StoreSettings, Bill } from './types/index.ts';
import { offlineDB, DEFAULT_SETTINGS } from './services/db.ts';
import { HomeDashboard } from './components/HomeDashboard.tsx';
import { ProductCatalogSelector } from './components/ProductCatalogSelector.tsx';
import { A4BillView } from './components/A4BillView.tsx';
import { ScannerModeView } from './components/ScannerModeView.tsx';
import { StickerModeView } from './components/StickerModeView.tsx';
import { OwnerView } from './components/OwnerView.tsx';

type ActiveView =
  | 'home'
  | 'customer'
  | 'wholesale'
  | 'mechanic'
  | 'sticker'
  | 'owner'
  | 'scanner'
  | 'billing';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [activeTier, setActiveTier] = useState<TierType>('customer');
  const [products, setProducts] = useState<Product[]>([]);
  const [sanitizedProducts, setSanitizedProducts] = useState<TierProduct[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [billItemsForBilling, setBillItemsForBilling] = useState<BillItem[]>([]);
  const [billCount, setBillCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // Load store database
  const refreshData = useCallback(async () => {
    await offlineDB.init();
    const allProds = await offlineDB.getAllProducts();
    const settings = await offlineDB.getSettings();
    const bills = await offlineDB.getAllBills();
    setProducts(allProds);
    setStoreSettings(settings);
    setBillCount(bills.length);
  }, []);

  useEffect(() => {
    refreshData().finally(() => setIsLoading(false));
  }, [refreshData]);

  // Load sanitized products whenever entering customer, wholesale, or mechanic mode
  const openTierMode = async (tier: TierType) => {
    setActiveTier(tier);
    // Data layer enforcement: only loads sanitized products with hidden prices stripped!
    const sanitized = await offlineDB.getSanitizedProducts(tier);
    setSanitizedProducts(sanitized);
    setActiveView(tier);
  };

  // Keyboard navigation shortcuts: Alt+1 to Alt+6
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey) {
        if (e.key === '1') {
          e.preventDefault();
          openTierMode('customer');
        } else if (e.key === '2') {
          e.preventDefault();
          openTierMode('wholesale');
        } else if (e.key === '3') {
          e.preventDefault();
          openTierMode('mechanic');
        } else if (e.key === '4') {
          e.preventDefault();
          setActiveView('sticker');
        } else if (e.key === '5') {
          e.preventDefault();
          setActiveView('owner');
        } else if (e.key === '6') {
          e.preventDefault();
          setActiveView('scanner');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectOption = (
    option: 'customer' | 'wholesale' | 'mechanic' | 'sticker' | 'owner' | 'scanner'
  ) => {
    if (option === 'customer' || option === 'wholesale' || option === 'mechanic') {
      openTierMode(option);
    } else {
      setActiveView(option);
    }
  };

  const handleProceedToBilling = (items: BillItem[], tier?: TierType) => {
    if (tier) setActiveTier(tier);
    setBillItemsForBilling(items);
    setActiveView('billing');
  };

  const handleBillSaved = async (billNo: string) => {
    const billToSave: Bill = {
      id: `bill-${Date.now()}`,
      billNo,
      date: new Date().toLocaleDateString('en-GB'),
      timestamp: Date.now(),
      customerName: 'Sample Customer',
      tier: activeTier,
      items: billItemsForBilling,
      totalItems: billItemsForBilling.length,
      totalQty: billItemsForBilling.reduce((acc, it) => acc + it.qty, 0),
      grandTotal: billItemsForBilling.reduce((acc, it) => acc + it.amount, 0),
    };
    await offlineDB.saveBill(billToSave);
    await refreshData();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <div className="text-center font-medium text-slate-600 text-sm">
          Loading WinStore Offline Billing...
        </div>
      </div>
    );
  }

  // 1. Home Dashboard
  if (activeView === 'home') {
    return (
      <HomeDashboard
        onSelectOption={handleSelectOption}
        productCount={products.length}
        billCount={billCount}
      />
    );
  }

  // 2. Customer, Wholesale, Mechanic Catalog View
  if (activeView === 'customer' || activeView === 'wholesale' || activeView === 'mechanic') {
    return (
      <ProductCatalogSelector
        tier={activeTier}
        products={sanitizedProducts}
        onBack={() => setActiveView('home')}
        onProceedToBilling={(items) => handleProceedToBilling(items)}
      />
    );
  }

  // 3. A4 Billing View (Matches User Reference Image customer_bill.png)
  if (activeView === 'billing') {
    const billSeq = storeSettings.nextBillSeq || 1;
    const formattedBillNo = billSeq.toString().padStart(4, '0');

    // Default to the 6 sample products if opened empty
    const itemsToRender =
      billItemsForBilling.length > 0
        ? billItemsForBilling
        : [
            { productId: '1', barcode: 'WINS-SP01A94X-3A', name: 'Sample product 1', qty: 2, mrp: 120.0, rate: 115.0, amount: 230.0 },
            { productId: '2', barcode: 'WINS-SP02B82K-4E', name: 'Sample product 2', qty: 1, mrp: 350.0, rate: 340.0, amount: 340.0 },
            { productId: '3', barcode: 'WINS-SP03C71M-9F', name: 'Sample product 3', qty: 3, mrp: 80.0, rate: 75.0, amount: 225.0 },
            { productId: '4', barcode: 'WINS-SP04D65P-B2', name: 'Sample product 4', qty: 1, mrp: 640.0, rate: 620.0, amount: 620.0 },
            { productId: '5', barcode: 'WINS-SP05E43Q-7C', name: 'Sample product 5', qty: 4, mrp: 45.0, rate: 42.0, amount: 168.0 },
            { productId: '6', barcode: 'WINS-SP06F39T-1D', name: 'Sample product 6', qty: 2, mrp: 210.0, rate: 200.0, amount: 400.0 },
          ];

    return (
      <A4BillView
        tier={activeTier}
        initialItems={itemsToRender}
        storeSettings={storeSettings}
        billNumber={formattedBillNo}
        onBack={() => setActiveView(activeTier)}
        onBillSaved={handleBillSaved}
      />
    );
  }

  // 4. Scanner Station
  if (activeView === 'scanner') {
    return (
      <ScannerModeView
        onBack={() => setActiveView('home')}
        onProceedToBilling={(items, tier) => handleProceedToBilling(items, tier)}
      />
    );
  }

  // 5. Sticker Module
  if (activeView === 'sticker') {
    return <StickerModeView products={products} onBack={() => setActiveView('home')} />;
  }

  // 6. Owner Dashboard
  if (activeView === 'owner') {
    return (
      <OwnerView
        products={products}
        storeSettings={storeSettings}
        onBack={() => setActiveView('home')}
        onRefreshData={refreshData}
      />
    );
  }

  return null;
}
