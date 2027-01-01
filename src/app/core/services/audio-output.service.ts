import { Injectable, OnDestroy, computed, signal } from '@angular/core';
import { isIOSDevice } from '../utils/format.util';

export type AudioOutputKind = 'headphones' | 'bluetooth' | 'speaker';

export interface AudioOutputState {
  kind: AudioOutputKind;
  label: string;
  connected: boolean;
}

const HEADPHONE_PATTERN =
  /headphone|headset|earphone|earbud|airpod|beats|buds|sony|bose|sennheiser|jbl|anker|soundcore|wh-|wf-|aux|wired|external/i;

const BLUETOOTH_PATTERN = /bluetooth|airpod|beats|buds|wireless|wh-|wf-|bose|jbl/i;

@Injectable({
  providedIn: 'root',
})
export class AudioOutputService implements OnDestroy {
  private readonly defaultLabel = isIOSDevice() ? 'iPhone' : 'Speaker';

  private readonly _output = signal<AudioOutputState>({
    kind: 'speaker',
    label: this.defaultLabel,
    connected: false,
  });

  readonly output = this._output.asReadonly();
  readonly isHeadphonesConnected = computed(
    () => this._output().kind === 'headphones' || this._output().kind === 'bluetooth'
  );

  private readonly deviceChangeHandler = () => {
    void this.detectOutput(true);
  };

  constructor() {
    void this.detectOutput(false);

    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.addEventListener === 'function'
    ) {
      navigator.mediaDevices.addEventListener('devicechange', this.deviceChangeHandler);
    }
  }

  ngOnDestroy(): void {
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.removeEventListener === 'function'
    ) {
      navigator.mediaDevices.removeEventListener('devicechange', this.deviceChangeHandler);
    }
  }

  async detectOutput(fromDeviceChange = false): Promise<void> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.enumerateDevices !== 'function'
    ) {
      return;
    }

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const outputs = devices.filter((d) => d.kind === 'audiooutput');
      const inputs = devices.filter((d) => d.kind === 'audioinput');

      // Prefer labeled audiooutput devices; fall back to checking headset labels in audioinput
      const labeledOutputs = outputs.filter((d) => d.label && d.label.trim().length > 0);
      const headphoneOutput = labeledOutputs.find((d) => HEADPHONE_PATTERN.test(d.label));

      if (headphoneOutput) {
        const cleanLabel = this.cleanDeviceLabel(headphoneOutput.label);
        const isBt = BLUETOOTH_PATTERN.test(headphoneOutput.label);
        this._output.set({
          kind: isBt ? 'bluetooth' : 'headphones',
          label: cleanLabel || 'Headphones',
          connected: true,
        });
        return;
      }

      // Check if an external headset appears in audioinput (common for Bluetooth headsets)
      const headsetInput = inputs.find((d) => d.label && HEADPHONE_PATTERN.test(d.label));
      if (headsetInput) {
        const cleanLabel = this.cleanDeviceLabel(headsetInput.label);
        const isBt = BLUETOOTH_PATTERN.test(headsetInput.label);
        this._output.set({
          kind: isBt ? 'bluetooth' : 'headphones',
          label: cleanLabel || 'Headphones',
          connected: true,
        });
        return;
      }

      // If multiple unlabeled audiooutput devices exist after a devicechange event
      if (fromDeviceChange && outputs.length > 1) {
        this._output.set({
          kind: 'headphones',
          label: 'Headphones',
          connected: true,
        });
        return;
      }

      this._output.set({
        kind: 'speaker',
        label: this.defaultLabel,
        connected: false,
      });
    } catch {
      // Fail silently if blocked by browser privacy policy
    }
  }

  private cleanDeviceLabel(raw: string): string {
    return raw
      .replace(/^default\s*-\s*/i, '')
      .replace(/^communications\s*-\s*/i, '')
      .replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '')
      .replace(/\s*stereo$/i, '')
      .replace(/\s*hands-free.*$/i, '')
      .trim()
      .slice(0, 24);
  }
}
