import { Injectable, signal } from '@angular/core';

export type WheelMode = 'player' | 'list';

export interface WheelRotateTick {
  direction: 'cw' | 'ccw';
  seq: number;
}

@Injectable({
  providedIn: 'root',
})
export class WheelNavigationService {
  private seq = 0;
  private syncSelectHandler: (() => void) | null = null;
  private importPickerHandler: (() => void) | null = null;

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

  /**
   * Register a synchronous handler for Center press so iOS Safari
   * preserves user activation (required for opening native file picker).
   */
  registerSelectHandler(handler: (() => void) | null): void {
    this.syncSelectHandler = handler;
  }

  registerImportPicker(handler: () => void): void {
    this.importPickerHandler = handler;
  }

  openImportPicker(): void {
    this.importPickerHandler?.();
  }

  emitRotate(direction: 'cw' | 'ccw'): void {
    this._rotateTick.set({ direction, seq: ++this.seq });
  }

  emitSelect(): void {
    if (this.syncSelectHandler) {
      this.syncSelectHandler();
    } else {
      this._selectSeq.update((v) => v + 1);
    }
  }

  emitMenu(): void {
    this._menuSeq.update((v) => v + 1);
  }
}
