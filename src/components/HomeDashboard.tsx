import React from 'react';
import { Users, Truck, Wrench, Tag, ShieldCheck, ScanLine, Monitor } from 'lucide-react';

interface HomeDashboardProps {
  onSelectOption: (option: 'customer' | 'wholesale' | 'mechanic' | 'sticker' | 'owner' | 'scanner') => void;
  productCount: number;
  billCount: number;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  onSelectOption,
  productCount,
  billCount,
}) => {
  const options = [
    {
      id: 'customer' as const,
      title: 'Customer',
      subtitle: 'Standard retail billing & customer rates',
      icon: Users,
      badge: 'Tier 1',
      color: 'bg-blue-600 text-white',
      hoverBorder: 'hover:border-blue-500',
      keyHint: 'Alt+1',
    },
    {
      id: 'wholesale' as const,
      title: 'Wholesale',
      subtitle: 'Bulk volume pricing for wholesale buyers',
      icon: Truck,
      badge: 'Tier 2',
      color: 'bg-emerald-600 text-white',
      hoverBorder: 'hover:border-emerald-500',
      keyHint: 'Alt+2',
    },
    {
      id: 'mechanic' as const,
      title: 'Mechanic',
      subtitle: 'Workshop & mechanic discount tier',
      icon: Wrench,
      badge: 'Tier 3',
      color: 'bg-amber-600 text-white',
      hoverBorder: 'hover:border-amber-500',
      keyHint: 'Alt+3',
    },
    {
      id: 'sticker' as const,
      title: 'Sticker',
      subtitle: 'Print barcode & encrypted price labels',
      icon: Tag,
      badge: 'Print Tool',
      color: 'bg-purple-600 text-white',
      hoverBorder: 'hover:border-purple-500',
      keyHint: 'Alt+4',
    },
    {
      id: 'owner' as const,
      title: 'Owner',
      subtitle: 'Catalog, purchase prices & store settings',
      icon: ShieldCheck,
      badge: 'Password Protected',
      color: 'bg-slate-800 text-white',
      hoverBorder: 'hover:border-slate-700',
      keyHint: 'Alt+5',
    },
    {
      id: 'scanner' as const,
      title: 'Scanner',
      subtitle: 'Windows USB barcode wedge scanning',
      icon: ScanLine,
      badge: 'Hardware Ready',
      color: 'bg-cyan-700 text-white',
      hoverBorder: 'hover:border-cyan-500',
      keyHint: 'Alt+6',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-100 p-6 md:p-12 flex flex-col justify-between">
      <div className="max-w-5xl mx-auto w-full">
        {/* Top Windows Store Banner */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 mb-8 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs">
              <Monitor className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
                WinStore Offline Billing
              </h1>
              <p className="text-sm text-slate-500 font-normal">
                Standalone Windows Store POS · 100% Offline · Low-Latency i3 Optimized
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 px-4 py-2 rounded-lg">
            <div>Products: <strong className="text-slate-900">{productCount}</strong></div>
            <div className="h-4 w-px bg-slate-300" />
            <div>Bills Created: <strong className="text-slate-900">{billCount}</strong></div>
            <div className="h-4 w-px bg-slate-300" />
            <div className="flex items-center gap-1.5 text-emerald-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Offline DB Ready
            </div>
          </div>
        </div>

        {/* 6 Primary Options Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {options.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                onClick={() => onSelectOption(opt.id)}
                className={`bg-white text-left p-6 rounded-xl border border-slate-200 shadow-xs hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer ${opt.hoverBorder}`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-12 h-12 rounded-lg ${opt.color} flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
                      {opt.badge}
                    </span>
                  </div>

                  <h2 className="text-xl font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                    {opt.title}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1 font-normal leading-relaxed">
                    {opt.subtitle}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                  <span>Press to open</span>
                  <span className="font-mono text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-600">
                    {opt.keyHint}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Windows App Status Bar */}
      <footer className="max-w-5xl mx-auto w-full mt-10 pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500">
        <div>Windows Native Architecture · No cloud server required · All records stored locally in IndexedDB</div>
        <div className="mt-2 sm:mt-0 font-mono text-slate-400">v1.0.0 (Release Build)</div>
      </footer>
    </div>
  );
};
