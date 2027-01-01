import { Injectable } from '@angular/core';

interface EmbeddedTags {
  title?: string;
  artist?: string;
  album?: string;
  artwork?: string;
}

export interface ExtractedMetadata {
  title: string;
  artist: string;
  album: string;
  duration: number;
  artwork?: string;
  fingerprint: string;
}

const SUPPORTED_EXTENSIONS = new Set([
  'mp3',
  'm4a',
  'aac',
  'wav',
  'flac',
  'ogg',
  'opus',
  'mp4',
]);

@Injectable({
  providedIn: 'root',
})
export class MetadataService {
  isSupportedAudioFile(file: File): boolean {
    if (file.type && file.type.startsWith('audio/')) {
      return true;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    return SUPPORTED_EXTENSIONS.has(ext);
  }

  async extract(file: File): Promise<ExtractedMetadata> {
    const fallback = this.parseFilenameFallback(file.name);
    const [tags, duration, fingerprint] = await Promise.all([
      this.extractEmbeddedTags(file).catch((): EmbeddedTags => ({})),
      this.probeDuration(file).catch(() => 0),
      this.computeFingerprint(file),
    ]);

    return {
      title: tags.title?.trim() || fallback.title,
      artist: tags.artist?.trim() || fallback.artist,
      album: tags.album?.trim() || 'Local Library',
      duration,
      artwork: tags.artwork,
      fingerprint,
    };
  }

  /** Fast content fingerprint (fileSize + head 16KB + tail 16KB) for duplicate detection */
  async computeFingerprint(file: File): Promise<string> {
    const chunkSize = 16 * 1024;
    const headBuf = await file.slice(0, Math.min(chunkSize, file.size)).arrayBuffer();
    const tailStart = Math.max(0, file.size - chunkSize);
    const tailBuf =
      file.size > chunkSize
        ? await file.slice(tailStart, file.size).arrayBuffer()
        : new ArrayBuffer(0);

    const combined = new Uint8Array(8 + headBuf.byteLength + tailBuf.byteLength);
    new DataView(combined.buffer).setFloat64(0, file.size);
    combined.set(new Uint8Array(headBuf), 8);
    combined.set(new Uint8Array(tailBuf), 8 + headBuf.byteLength);

    if (typeof crypto !== 'undefined' && crypto.subtle) {
      try {
        const digest = await crypto.subtle.digest('SHA-256', combined);
        return Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      } catch {
        // Fall through to FNV-1a fallback
      }
    }

    // Fallback FNV-1a 64-bit-ish hash when crypto.subtle is unavailable (e.g. non-HTTPS local LAN)
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < combined.length; i++) {
      h1 ^= combined[i];
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= combined[i] ^ (i & 0xff);
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return `${file.size}-${(h1 >>> 0).toString(16)}-${(h2 >>> 0).toString(16)}`;
  }

  private parseFilenameFallback(fileName: string): { title: string; artist: string } {
    const clean = fileName.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim();
    const parts = clean.split(/\s+[-–—]\s+/);
    if (parts.length >= 2) {
      // Handle "01 - Title" vs "Artist - Title"
      if (/^\d{1,3}$/.test(parts[0].trim())) {
        return {
          title: parts.slice(1).join(' - ').trim() || clean,
          artist: 'Unknown Artist',
        };
      }
      return {
        artist: parts[0].trim() || 'Unknown Artist',
        title: parts.slice(1).join(' - ').trim() || clean,
      };
    }
    return {
      title: clean || 'Untitled Track',
      artist: 'Unknown Artist',
    };
  }

  private probeDuration(file: File): Promise<number> {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const audio = new Audio();
      audio.preload = 'metadata';

      let settled = false;
      const finish = (dur: number) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        audio.src = '';
        URL.revokeObjectURL(url);
        resolve(Number.isFinite(dur) && dur > 0 ? dur : 0);
      };

      const timer = setTimeout(() => finish(0), 4000);
      audio.onloadedmetadata = () => finish(audio.duration);
      audio.onerror = () => finish(0);
      audio.src = url;
    });
  }

  private async extractEmbeddedTags(
    file: File
  ): Promise<{ title?: string; artist?: string; album?: string; artwork?: string }> {
    // Read up to 2MB from the start of the file to capture headers & embedded cover art
    const headerSlice = await file.slice(0, Math.min(file.size, 2 * 1024 * 1024)).arrayBuffer();
    const view = new DataView(headerSlice);
    if (view.byteLength < 12) return {};

    // Check ID3v2 ("ID3")
    if (view.getUint8(0) === 0x49 && view.getUint8(1) === 0x44 && view.getUint8(2) === 0x33) {
      return this.parseID3v2(view);
    }

    // Check FLAC ("fLaC")
    if (
      view.getUint8(0) === 0x66 &&
      view.getUint8(1) === 0x4c &&
      view.getUint8(2) === 0x61 &&
      view.getUint8(3) === 0x43
    ) {
      return this.parseFlac(view);
    }

    // Check MP4/M4A ("ftyp" at offset 4)
    if (
      view.getUint8(4) === 0x66 &&
      view.getUint8(5) === 0x74 &&
      view.getUint8(6) === 0x79 &&
      view.getUint8(7) === 0x70
    ) {
      return this.parseMp4(view);
    }

    return {};
  }

  private async parseID3v2(
    view: DataView
  ): Promise<{ title?: string; artist?: string; album?: string; artwork?: string }> {
    const version = view.getUint8(3);
    if (version < 3 || version > 4) return {};

    const tagSize = this.readSyncSafeInt(view, 6);
    const limit = Math.min(view.byteLength, 10 + tagSize);
    const result: { title?: string; artist?: string; album?: string; artwork?: string } = {};

    let offset = 10;
    while (offset + 10 <= limit) {
      const frameId = this.readAscii(view, offset, 4);
      if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

      const frameSize =
        version === 4 ? this.readSyncSafeInt(view, offset + 4) : view.getUint32(offset + 4, false);
      if (frameSize <= 0 || offset + 10 + frameSize > limit) break;

      const dataStart = offset + 10;
      if (frameId === 'TIT2') {
        result.title = this.decodeId3Text(view, dataStart, frameSize);
      } else if (frameId === 'TPE1') {
        result.artist = this.decodeId3Text(view, dataStart, frameSize);
      } else if (frameId === 'TALB') {
        result.album = this.decodeId3Text(view, dataStart, frameSize);
      } else if (frameId === 'APIC' && !result.artwork) {
        const pic = this.extractId3Apic(view, dataStart, frameSize);
        if (pic) {
          result.artwork = await this.compressArtwork(pic.bytes, pic.mime);
        }
      }

      offset += 10 + frameSize;
    }

    return result;
  }

  private async parseFlac(
    view: DataView
  ): Promise<{ title?: string; artist?: string; album?: string; artwork?: string }> {
    const result: { title?: string; artist?: string; album?: string; artwork?: string } = {};
    let offset = 4;

    while (offset + 4 <= view.byteLength) {
      const header = view.getUint8(offset);
      const isLast = (header & 0x80) !== 0;
      const blockType = header & 0x7f;
      const length =
        (view.getUint8(offset + 1) << 16) |
        (view.getUint8(offset + 2) << 8) |
        view.getUint8(offset + 3);

      offset += 4;
      if (offset + length > view.byteLength) break;

      if (blockType === 4) {
        // VORBIS_COMMENT
        let pos = offset;
        if (pos + 4 <= offset + length) {
          const vendorLen = view.getUint32(pos, true);
          pos += 4 + vendorLen;
          if (pos + 4 <= offset + length) {
            const count = view.getUint32(pos, true);
            pos += 4;
            const decoder = new TextDecoder('utf-8');
            for (let i = 0; i < count && pos + 4 <= offset + length; i++) {
              const strLen = view.getUint32(pos, true);
              pos += 4;
              if (pos + strLen > offset + length) break;
              const entry = decoder.decode(new Uint8Array(view.buffer, view.byteOffset + pos, strLen));
              pos += strLen;
              const eq = entry.indexOf('=');
              if (eq > 0) {
                const key = entry.slice(0, eq).toUpperCase();
                const val = entry.slice(eq + 1).trim();
                if (key === 'TITLE' && !result.title) result.title = val;
                if (key === 'ARTIST' && !result.artist) result.artist = val;
                if (key === 'ALBUM' && !result.album) result.album = val;
              }
            }
          }
        }
      } else if (blockType === 6 && !result.artwork) {
        // PICTURE
        let pos = offset + 4; // skip picture type
        if (pos + 4 <= offset + length) {
          const mimeLen = view.getUint32(pos, false);
          pos += 4;
          const mime = this.readAscii(view, pos, mimeLen) || 'image/jpeg';
          pos += mimeLen;
          const descLen = view.getUint32(pos, false);
          pos += 4 + descLen + 16; // skip width, height, depth, colors
          if (pos + 4 <= offset + length) {
            const dataLen = view.getUint32(pos, false);
            pos += 4;
            if (pos + dataLen <= offset + length) {
              const bytes = new Uint8Array(view.buffer, view.byteOffset + pos, dataLen);
              result.artwork = await this.compressArtwork(bytes, mime);
            }
          }
        }
      }

      offset += length;
      if (isLast) break;
    }

    return result;
  }

  private async parseMp4(
    view: DataView
  ): Promise<{ title?: string; artist?: string; album?: string; artwork?: string }> {
    const result: { title?: string; artist?: string; album?: string; artwork?: string } = {};
    const ilst = this.findMp4BoxPath(view, 0, view.byteLength, ['moov', 'udta', 'meta', 'ilst']);
    if (!ilst) return result;

    const decoder = new TextDecoder('utf-8');
    let offset = ilst.start;
    while (offset + 8 <= ilst.end) {
      const size = view.getUint32(offset, false);
      if (size < 8 || offset + size > ilst.end) break;
      const type = this.readLatin1(view, offset + 4, 4);

      const dataBox = this.findMp4BoxPath(view, offset + 8, offset + size, ['data']);
      if (dataBox && dataBox.end - dataBox.start > 8) {
        const payloadStart = dataBox.start + 8;
        const payloadLen = dataBox.end - payloadStart;
        const bytes = new Uint8Array(view.buffer, view.byteOffset + payloadStart, payloadLen);

        if (type === '©nam') {
          result.title = decoder.decode(bytes);
        } else if (type === '©ART') {
          result.artist = decoder.decode(bytes);
        } else if (type === '©alb') {
          result.album = decoder.decode(bytes);
        } else if (type === 'covr' && !result.artwork) {
          const flags = view.getUint32(dataBox.start, false);
          const mime = flags === 14 ? 'image/png' : 'image/jpeg';
          result.artwork = await this.compressArtwork(bytes, mime);
        }
      }

      offset += size;
    }

    return result;
  }

  private findMp4BoxPath(
    view: DataView,
    start: number,
    end: number,
    path: string[]
  ): { start: number; end: number } | null {
    if (!path.length) return { start, end };
    const [target, ...rest] = path;
    let offset = start;

    while (offset + 8 <= end) {
      const size = view.getUint32(offset, false);
      const name = this.readLatin1(view, offset + 4, 4);
      if (size < 8 || offset + size > end) break;

      if (name === target) {
        // 'meta' is a FullBox with 4 extra bytes (version + flags)
        const childStart = name === 'meta' ? offset + 12 : offset + 8;
        return this.findMp4BoxPath(view, childStart, offset + size, rest);
      }
      offset += size;
    }
    return null;
  }

  private extractId3Apic(
    view: DataView,
    start: number,
    size: number
  ): { mime: string; bytes: Uint8Array } | null {
    if (size < 6) return null;
    const encoding = view.getUint8(start);
    let pos = start + 1;
    const end = start + size;

    // Null-terminated MIME type
    let mimeEnd = pos;
    while (mimeEnd < end && view.getUint8(mimeEnd) !== 0) mimeEnd++;
    const mime = this.readAscii(view, pos, mimeEnd - pos) || 'image/jpeg';
    pos = mimeEnd + 2; // skip null + picture type byte

    // Skip description (terminated by 0x00 or 0x00 0x00 for UTF-16)
    if (encoding === 1 || encoding === 2) {
      while (pos + 1 < end && !(view.getUint8(pos) === 0 && view.getUint8(pos + 1) === 0)) {
        pos += 2;
      }
      pos += 2;
    } else {
      while (pos < end && view.getUint8(pos) !== 0) pos++;
      pos += 1;
    }

    if (pos >= end) return null;
    return {
      mime: mime.includes('/') ? mime : 'image/jpeg',
      bytes: new Uint8Array(view.buffer, view.byteOffset + pos, end - pos),
    };
  }

  private decodeId3Text(view: DataView, start: number, size: number): string {
    if (size <= 1) return '';
    const encoding = view.getUint8(start);
    const bytes = new Uint8Array(view.buffer, view.byteOffset + start + 1, size - 1);

    let text = '';
    if (encoding === 1 || encoding === 2) {
      const label =
        encoding === 1 && bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe
          ? 'utf-16le'
          : 'utf-16be';
      text = new TextDecoder(label).decode(bytes);
    } else if (encoding === 3) {
      text = new TextDecoder('utf-8').decode(bytes);
    } else {
      text = new TextDecoder('iso-8859-1').decode(bytes);
    }

    return text.replace(/\0/g, '').trim();
  }

  /** Resize embedded cover art to max 360px JPEG to keep IndexedDB metadata lightweight */
  private compressArtwork(bytes: Uint8Array, mime: string): Promise<string | undefined> {
    return new Promise((resolve) => {
      if (typeof document === 'undefined' || bytes.byteLength === 0) {
        resolve(undefined);
        return;
      }

      const blob = new Blob([bytes.slice().buffer], { type: mime });
      const url = URL.createObjectURL(blob);
      const img = new Image();

      img.onload = () => {
        try {
          const maxDim = 360;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(undefined);
          } else {
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', 0.82));
          }
        } catch {
          resolve(undefined);
        } finally {
          URL.revokeObjectURL(url);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(undefined);
      };

      img.src = url;
    });
  }

  private readSyncSafeInt(view: DataView, offset: number): number {
    return (
      ((view.getUint8(offset) & 0x7f) << 21) |
      ((view.getUint8(offset + 1) & 0x7f) << 14) |
      ((view.getUint8(offset + 2) & 0x7f) << 7) |
      (view.getUint8(offset + 3) & 0x7f)
    );
  }

  private readAscii(view: DataView, offset: number, length: number): string {
    let out = '';
    for (let i = 0; i < length && offset + i < view.byteLength; i++) {
      out += String.fromCharCode(view.getUint8(offset + i));
    }
    return out;
  }

  private readLatin1(view: DataView, offset: number, length: number): string {
    return this.readAscii(view, offset, length);
  }
}
