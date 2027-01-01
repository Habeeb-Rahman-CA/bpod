import { Injectable, signal } from '@angular/core';

export type WheelMode = 'player' | 'list';
export type WheelStepResult = 'moved' | 'boundary' | 'none';

@Injectable({
  providedIn: 'root',
})
export class WheelNavigationService {
  private syncRotateHandler: ((dir: 'cw' | 'ccw') => WheelStepResult) | null = null;
  private syncSelectHandler: (() => void) | null = null;
  private syncMenuHandler: (() => void) | null = null;
  private importPickerHandler: (() => void) | null = null;
  private readonly savedIndices = new Map<string, number>();

  private readonly _mode = signal<WheelMode>('player');
  readonly mode = this._mode.asReadonly();

  setMode(mode: WheelMode): void {
    this._mode.set(mode);
  }

  getSavedIndex(key: string, fallback = 0): number {
    return this.savedIndices.get(key) ?? fallback;
  }

  saveIndex(key: string, index: number): void {
    this.savedIndices.set(key, Math.max(0, index));
  }

  registerHandlers(handlers: {
    onRotate?: (dir: 'cw' | 'ccw') => WheelStepResult;
    onSelect?: () => void;
    onMenu?: () => void;
  } | null): void {
    this.syncRotateHandler = handlers?.onRotate ?? null;
    this.syncSelectHandler = handlers?.onSelect ?? null;
    this.syncMenuHandler = handlers?.onMenu ?? null;
  }

  registerImportPicker(handler: () => void): void {
    this.importPickerHandler = handler;
  }

  openImportPicker(): void {
    this.importPickerHandler?.();
  }

  emitRotate(direction: 'cw' | 'ccw'): WheelStepResult {
    return this.syncRotateHandler ? this.syncRotateHandler(direction) : 'none';
  }

  emitSelect(): void {
    this.syncSelectHandler?.();
  }

  emitMenu(): void {
    this.syncMenuHandler?.();
  }
}
