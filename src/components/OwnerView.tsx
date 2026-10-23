import React, { useState, useEffect } from 'react';
import { Product, StoreSettings } from '../types/index.ts';
import { offlineDB } from '../services/db.ts';
import { generateUniqueBarcode } from '../utils/barcodeSecurity.ts';
import { hashPasswordWithSalt, verifyOwnerPassword } from '../services/auth.ts';
import { formatAmount } from '../utils/pricing.ts';
import { BarcodeRenderer } from './BarcodeRenderer.tsx';
import {
  ShieldCheck,
  Lock,
  Unlock,
  Plus,
  Edit2,
  Trash2,
  ArrowLeft,
  Save,
  Download,
  Upload,
  Settings,
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
  KeyRound,
} from 'lucide-react';

interface OwnerViewProps {
  products: Product[];
  storeSettings: StoreSettings;
  onBack: () => void;
  onRefreshData: () => Promise<void>;
}

export const OwnerView: React.FC<OwnerViewProps> = ({
  products,
  storeSettings,
  onBack,
  onRefreshData,
}) => {
  // Authentication states
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isEditMode, setIsEditMode] = useState(false); // Opens in view mode by default!

  // Tab: 'products' | 'settings' | 'backup'
  const [activeTab, setActiveTab] = useState<'products' | 'settings' | 'backup'>('products');

  // Product modal
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);

  // Store settings form
  const [settingsForm, setSettingsForm] = useState<StoreSettings>({ ...storeSettings });
  const [settingsSavedMsg, setSettingsSavedMsg] = useState(false);

  // Password change state
  const [newPassword, setNewPassword] = useState('');
  const [pwChangeMsg, setPwChangeMsg] = useState('');

  // Backup / Restore
  const [backupJson, setBackupJson] = useState('');
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);

  // Auto-lock when leaving Owner section
  const handleExit = () => {
    setIsAuthenticated(false);
    setIsEditMode(false);
    onBack();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    const storedAuth = await offlineDB.getOwnerAuth();
    if (!storedAuth) {
      // First-time setup: set default password to entered password
      if (!passwordInput.trim()) {
        setAuthError('Please enter a password');
        return;
      }
      const newAuth = await hashPasswordWithSalt(passwordInput);
      await offlineDB.saveOwnerAuth(newAuth);
      setIsAuthenticated(true);
      setIsEditMode(false); // Opens in view mode!
      return;
    }

    const isValid = await verifyOwnerPassword(passwordInput, storedAuth);
    if (isValid) {
      setIsAuthenticated(true);
      setIsEditMode(false); // Opens in view mode!
    } else {
      setAuthError('Incorrect password. Default for sample is "admin".');
    }
  };

  const handleCreateProduct = async () => {
    const usedBarcodes = await offlineDB.getUsedBarcodes();
    const newBarcode = generateUniqueBarcode(usedBarcodes);

    setIsNewProduct(true);
    setEditingProduct({
      id: `prod-${Date.now().toString(36)}`,
      name: '',
      mrp: 0,
      purchasePrice: 0,
      customerPrice: 0,
      mechanicPrice: 0,
      wholesalePrice: 0,
      bargainPrice: 0,
      barcode: newBarcode, // Generated immediately and immutable!
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleEditProduct = (prod: Product) => {
    setIsNewProduct(false);
    setEditingProduct({ ...prod });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editingProduct.name) return;

    const usedBarcodes = await offlineDB.getUsedBarcodes();

    // Verify barcode immutability:
    // If updating, barcode must match original
    if (!isNewProduct) {
      const existing = products.find((p) => p.id === editingProduct.id);
      if (existing && existing.barcode !== editingProduct.barcode) {
        alert('Security rule violation: Barcodes are permanent and cannot be modified!');
        return;
      }
    }

    const productToSave: Product = {
      id: editingProduct.id || `prod-${Date.now().toString(36)}`,
      name: editingProduct.name,
      image: editingProduct.image,
      mrp: Number(editingProduct.mrp) || 0,
      purchasePrice: Number(editingProduct.purchasePrice) || 0,
      customerPrice: Number(editingProduct.customerPrice) || 0,
      mechanicPrice: Number(editingProduct.mechanicPrice) || 0,
      wholesalePrice: Number(editingProduct.wholesalePrice) || 0,
      bargainPrice: Number(editingProduct.bargainPrice) || 0,
      barcode: editingProduct.barcode || generateUniqueBarcode(usedBarcodes),
      createdAt: editingProduct.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await offlineDB.saveProduct(productToSave);
    await onRefreshData();
    setEditingProduct(null);
  };

  const handleDeleteProduct = async (id: string) => {
    if (confirm('Are you sure you want to delete this product? Its barcode will be retired and never reused.')) {
      await offlineDB.deleteProduct(id);
      await onRefreshData();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await offlineDB.saveSettings(settingsForm);
    await onRefreshData();
    setSettingsSavedMsg(true);
    setTimeout(() => setSettingsSavedMsg(false), 2500);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim()) return;
    const newAuth = await hashPasswordWithSalt(newPassword);
    await offlineDB.saveOwnerAuth(newAuth);
    setPwChangeMsg('Owner password updated and re-salted successfully.');
    setNewPassword('');
    setTimeout(() => setPwChangeMsg(''), 3000);
  };

  const handleExportBackup = async () => {
    const json = await offlineDB.exportBackupJson();
    setBackupJson(json);

    // Trigger download
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `winstore-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      const success = await offlineDB.importBackupJson(content);
      if (success) {
        await onRefreshData();
        setRestoreStatus('Store data restored successfully.');
      } else {
        setRestoreStatus('Restore failed: Invalid backup format.');
      }
      setTimeout(() => setRestoreStatus(null), 3500);
    };
    reader.readAsText(file);
  };

  // If locked, render Password Prompt
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl max-w-sm w-full p-8 shadow-lg border border-slate-200">
          <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-center text-slate-900">Owner Access</h1>
          <p className="text-xs text-center text-slate-500 mt-1 mb-6">
            Enter owner password to view and manage products, purchase prices, and settings.
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Password
              </label>
              <input
                type="password"
                autoFocus
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter password (default: admin)"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-slate-800"
              />
            </div>

            {authError && (
              <div className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-lg border border-rose-200 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={handleExit}
                className="flex-1 py-2 border border-slate-200 hover:bg-slate-50 rounded-lg text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold cursor-pointer transition-colors"
              >
                Unlock
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-20 shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={handleExit}
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Lock & Exit</span>
            </button>
            <div>
              <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-slate-800" />
                <span>Owner Dashboard</span>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-semibold uppercase ${
                    isEditMode ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {isEditMode ? 'Edit Mode (Unlocked)' : 'View Mode'}
                </span>
              </h1>
              <p className="text-xs text-slate-500 font-normal">
                Holds all pricing tiers, purchase rates, barcode generator, and backup.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* View vs Edit Toggle */}
            <button
              onClick={() => setIsEditMode(!isEditMode)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                isEditMode
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
              }`}
            >
              {isEditMode ? <Unlock className="w-4 h-4" /> : <Edit2 className="w-4 h-4" />}
              <span>{isEditMode ? 'Editing Active' : 'Enable Edit'}</span>
            </button>

            {isEditMode && activeTab === 'products' && (
              <button
                onClick={handleCreateProduct}
                className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>New Product</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-white border-b border-slate-200 px-6">
        <div className="max-w-7xl mx-auto flex gap-6">
          <button
            onClick={() => setActiveTab('products')}
            className={`py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'products'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            All Products Catalog ({products.length})
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Store Settings
          </button>
          <button
            onClick={() => setActiveTab('backup')}
            className={`py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'backup'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Backup & Security
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="max-w-7xl mx-auto w-full p-6 flex-1">
        {activeTab === 'products' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-3">Item</th>
                    <th className="py-3 px-3">Barcode (Opaque)</th>
                    <th className="py-3 px-3 text-right">MRP</th>
                    <th className="py-3 px-3 text-right text-rose-700 bg-rose-50/50">Purchase</th>
                    <th className="py-3 px-3 text-right">Customer</th>
                    <th className="py-3 px-3 text-right">Mechanic</th>
                    <th className="py-3 px-3 text-right">Wholesale</th>
                    <th className="py-3 px-3 text-right">Bargain</th>
                    {isEditMode && <th className="py-3 px-3 text-center w-24">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        {p.name}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-500">
                        {p.barcode}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                        {formatAmount(p.mrp)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-bold text-rose-700 bg-rose-50/30">
                        {formatAmount(p.purchasePrice)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-800">
                        {formatAmount(p.customerPrice)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-800">
                        {formatAmount(p.mechanicPrice)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-800">
                        {formatAmount(p.wholesalePrice)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-800">
                        {formatAmount(p.bargainPrice)}
                      </td>
                      {isEditMode && (
                        <td className="py-3 px-3 text-center">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => handleEditProduct(p)}
                              className="text-slate-600 hover:text-blue-600 p-1 cursor-pointer"
                              title="Edit product"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteProduct(p.id)}
                              className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                              title="Delete product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-2xl shadow-xs">
            <h2 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
              <Settings className="w-5 h-5 text-slate-700" />
              <span>Store Information & Bill Header</span>
            </h2>
            <p className="text-xs text-slate-500 mb-6">
              These details appear on the top of Customer, Wholesale, and Mechanic printed A4 bills.
            </p>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Store Name
                </label>
                <input
                  type="text"
                  value={settingsForm.storeName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, storeName: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  placeholder="[Store name]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Address Line
                </label>
                <input
                  type="text"
                  value={settingsForm.address}
                  onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  placeholder="[Address]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={settingsForm.phone}
                  onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  placeholder="[Phone]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Thank You Note (Bottom Footer)
                </label>
                <input
                  type="text"
                  value={settingsForm.thankYouNote}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, thankYouNote: e.target.value })
                  }
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  placeholder="Thank you for your purchase."
                />
              </div>

              {settingsSavedMsg && (
                <div className="text-xs text-emerald-700 bg-emerald-50 p-2.5 rounded-lg flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-4 h-4" /> Settings saved successfully.
                </div>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold cursor-pointer"
                >
                  Save Store Settings
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'backup' && (
          <div className="space-y-6 max-w-2xl">
            {/* Backup Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
              <h2 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
                <Download className="w-5 h-5 text-slate-700" />
                <span>Offline Store Data Backup & Restore</span>
              </h2>
              <p className="text-xs text-slate-500 mb-6">
                Export all products, bills, settings, and retired barcode registries to an offline JSON file for safe Windows offline backups.
              </p>

              <div className="flex flex-col sm:flex-row gap-4">
                <button
                  onClick={handleExportBackup}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Backup JSON</span>
                </button>

                <label className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-sm font-semibold cursor-pointer border border-slate-300">
                  <Upload className="w-4 h-4" />
                  <span>Restore from Backup</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportBackup}
                    className="hidden"
                  />
                </label>
              </div>

              {restoreStatus && (
                <div className="mt-4 text-xs font-semibold p-3 rounded-lg bg-blue-50 text-blue-800">
                  {restoreStatus}
                </div>
              )}
            </div>

            {/* Change Password Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
              <h2 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-slate-700" />
                <span>Change Owner Password</span>
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Password is saved strictly as a cryptographic salted SHA-256 hash in local IndexedDB.
              </p>

              <form onSubmit={handleChangePassword} className="space-y-3">
                <div>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new owner password"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                </div>

                {pwChangeMsg && (
                  <div className="text-xs text-emerald-700 bg-emerald-50 p-2 rounded-lg font-medium">
                    {pwChangeMsg}
                  </div>
                )}

                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Edit / Create Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900 mb-1">
              {isNewProduct ? 'Create New Product' : 'Edit Product'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Barcode is generated automatically and cannot be changed once created.
            </p>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={editingProduct.name || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, name: e.target.value })
                  }
                  placeholder="e.g. Engine Oil Filter"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>

              {/* Barcode display (strictly uneditable) */}
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">
                    Permanent Barcode (Read-Only)
                  </span>
                  <span className="font-mono text-sm font-bold text-slate-900">
                    {editingProduct.barcode}
                  </span>
                </div>
                <BarcodeRenderer value={editingProduct.barcode || ''} width={120} height={32} showText={false} />
              </div>

              {/* Price fields grid */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">MRP</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={editingProduct.mrp || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, mrp: parseFloat(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>

                <div className="bg-rose-50 p-2 rounded-md border border-rose-200">
                  <label className="block font-bold text-rose-800 mb-1">
                    Purchase Price (Owner Only)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={editingProduct.purchasePrice || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        purchasePrice: parseFloat(e.target.value),
                      })
                    }
                    className="w-full px-3 py-1.5 border border-rose-300 rounded-md bg-white text-rose-950 font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Customer Price</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={editingProduct.customerPrice || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        customerPrice: parseFloat(e.target.value),
                      })
                    }
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mechanic Price</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={editingProduct.mechanicPrice || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        mechanicPrice: parseFloat(e.target.value),
                      })
                    }
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Wholesale Price</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={editingProduct.wholesalePrice || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        wholesalePrice: parseFloat(e.target.value),
                      })
                    }
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bargain Price</label>
                  <input
                    type="number"
                    step="any"
                    value={editingProduct.bargainPrice || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        bargainPrice: parseFloat(e.target.value),
                      })
                    }
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="flex-1 py-2 border border-slate-200 hover:bg-slate-50 rounded-lg text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold shadow-xs cursor-pointer"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
