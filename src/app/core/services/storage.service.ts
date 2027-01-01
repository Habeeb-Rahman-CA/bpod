import { Injectable, signal } from '@angular/core';
import { StorageEstimateInfo } from '../../models/settings.model';

@Injectable({
  providedIn: 'root',
})
export class StorageService {
  private readonly _estimate = signal<StorageEstimateInfo>({
    supported: typeof navigator !== 'undefined' && 'storage' in navigator,
    usageBytes: 0,
    quotaBytes: 0,
    percentUsed: 0,
    persisted: null,
  });

  readonly estimate = this._estimate.asReadonly();

  async refreshEstimate(): Promise<StorageEstimateInfo> {
    if (typeof navigator === 'undefined' || !navigator.storage) {
      return this._estimate();
    }

    let usageBytes = 0;
    let quotaBytes = 0;
    let persisted: boolean | null = null;

    try {
      if (typeof navigator.storage.estimate === 'function') {
        const est = await navigator.storage.estimate();
        usageBytes = est.usage ?? 0;
        quotaBytes = est.quota ?? 0;
      }
    } catch {
      // Ignore estimate failures in private browsing modes
    }

    try {
      if (typeof navigator.storage.persisted === 'function') {
        persisted = await navigator.storage.persisted();
      }
    } catch {
      persisted = null;
    }

    const percentUsed =
      quotaBytes > 0 ? Math.min(100, Math.round((usageBytes / quotaBytes) * 1000) / 10) : 0;

    const info: StorageEstimateInfo = {
      supported: true,
      usageBytes,
      quotaBytes,
      percentUsed,
      persisted,
    };

    this._estimate.set(info);
    return info;
  }

  async requestPersistence(): Promise<boolean> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.storage ||
      typeof navigator.storage.persist !== 'function'
    ) {
      return false;
    }

    try {
      const granted = await navigator.storage.persist();
      await this.refreshEstimate();
      return granted;
    } catch {
      return false;
    }
  }
}
