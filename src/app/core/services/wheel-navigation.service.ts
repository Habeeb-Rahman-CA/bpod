import { Injectable, signal } from '@angular/core';

export type WheelMode = 'player' | 'list';
export type WheelStepResult = 'moved' | 'boundary' | 'none';

export interface WheelRotateTick {
  direction: 'cw' | 'ccw';
  seq: number;
}

@Injectable({
  providedIn: 'root',
})
export class WheelNavigationService {
  private seq = 0;
  private syncRotateHandler: ((dir: 'cw' | 'ccw') => WheelStepResult) | null = null;
  private syncSelectHandler: (() => void) | null = null;
  private syncMenuHandler: (() => void) | null = null;
  private importPickerHandler: (() => void) | null = null;
  private readonly savedIndices = new Map<string, number>();

  private readonly _mode = signal<WheelMode>('player');
  private readonly _rotateTick = signal<WheelRotateTick | null>(null);
  private readonly _selectSeq = signal<number>(0);
  private readonly _menuSeq = signal<number>(0);

  readonly mode = this._mode.asReadonly();
  readonly rotateTick = this._rotateTick.asReadonly();
  readonly selectSeq = this._selectSeq.asReadonly();
  readonly menuSeq = this._menuSeq.asReadonly();

  setMode(mode: WheelMode): void {
    this._mode.set(mode);
  }

  /** Remember focus position per screen/list (classic iPod behavior on MENU back) */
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
    if (this.syncRotateHandler) {
      return this.syncRotateHandler(direction);
    }
    this._rotateTick.set({ direction, seq: ++this.seq });
    return 'moved';
  }

  emitSelect(): void {
    if (this.syncSelectHandler) {
      this.syncSelectHandler();
    } else {
      this._selectSeq.update((v) => v + 1);
    }
  }

  emitMenu(): void {
    if (this.syncMenuHandler) {
      this.syncMenuHandler();
    } else {
      this._menuSeq.update((v) => v + 1);
    }
  }
}
