import { ScannerStatus } from '../types/index.ts';

type ScanCallback = (scannedCode: string) => void;

class WindowsScannerManager {
  private scanCallbacks: Set<ScanCallback> = new Set();
  private buffer = '';
  private lastKeyTime = 0;
  private keyTimingThresholdMs = 50; // Barcode scanners send keys <30ms apart
  private isListening = false;
  private detectedScanner: boolean = false;
  private scannerName: string = 'USB HID Keyboard Wedge (Ready)';

  constructor() {
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.checkHardwareSupport();
  }

  private async checkHardwareSupport() {
    // Check WebHID presence if available in Windows browser environment
    if (typeof navigator !== 'undefined' && 'hid' in navigator) {
      try {
        const devices = await (navigator as any).hid.getDevices();
        if (devices && devices.length > 0) {
          this.detectedScanner = true;
          this.scannerName = devices[0].productName || 'USB Barcode Scanner';
        }
      } catch {
        // Normal in ungranted permission environments
      }
    }
  }

  public startListening(): void {
    if (this.isListening || typeof window === 'undefined') return;
    this.isListening = true;
    window.addEventListener('keydown', this.handleKeyDown, true);
  }

  public stopListening(): void {
    if (!this.isListening || typeof window === 'undefined') return;
    this.isListening = false;
    window.removeEventListener('keydown', this.handleKeyDown, true);
  }

  public onScan(callback: ScanCallback): () => void {
    this.scanCallbacks.add(callback);
    return () => this.scanCallbacks.delete(callback);
  }

  public triggerManualScan(code: string): void {
    const trimmed = code.trim();
    if (!trimmed) return;
    this.detectedScanner = true;
    this.scanCallbacks.forEach((cb) => cb(trimmed));
  }

  private handleKeyDown(e: KeyboardEvent): void {
    // If user is focused on a text input or textarea (unless it has data-scanner-target), ignore global intercept
    const activeEl = document.activeElement;
    const isInsideInput =
      activeEl &&
      (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA') &&
      !(activeEl as HTMLElement).hasAttribute('data-scanner-input');

    if (isInsideInput) {
      return;
    }

    const now = Date.now();
    const timeDiff = now - this.lastKeyTime;
    this.lastKeyTime = now;

    if (e.key === 'Enter') {
      if (this.buffer.length >= 4) {
        const scannedCode = this.buffer.trim();
        this.buffer = '';
        this.detectedScanner = true;
        this.scanCallbacks.forEach((cb) => cb(scannedCode));
        e.preventDefault();
      } else {
        this.buffer = '';
      }
      return;
    }

    // Reset buffer if delay is too long for a scanner burst
    if (timeDiff > this.keyTimingThresholdMs && this.buffer.length > 0) {
      this.buffer = '';
    }

    // Only collect printable characters
    if (e.key.length === 1) {
      this.buffer += e.key;
    }
  }

  public getStatus(): ScannerStatus {
    return {
      isListening: this.isListening,
      scannerType: 'USB HID Keyboard Wedge',
      detected: this.detectedScanner,
      lastCode: null,
      lastScanTime: null,
    };
  }
}

export const scannerManager = new WindowsScannerManager();
