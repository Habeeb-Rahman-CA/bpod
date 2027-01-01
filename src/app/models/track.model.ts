export interface TrackMetadata {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number; // seconds
  fileName: string;
  fileType: string;
  fileSize: number; // bytes
  dateAdded: number; // epoch ms
  lastPlayed?: number; // epoch ms
  playCount: number;
  isFavorite: boolean;
  /** Data URL or Blob URL for album artwork; undefined uses generated placeholder */
  artwork?: string;
  /** Content fingerprint for duplicate detection across repeated imports */
  fingerprint: string;
}

export interface TrackBlobRecord {
  id: string;
  blob: Blob;
}

export interface Track extends TrackMetadata {
  blob?: Blob;
}

export type TrackSortField = 'title' | 'artist' | 'dateAdded';
export type SortDirection = 'asc' | 'desc';
export type LibraryTab = 'all' | 'recent' | 'played' | 'favorites';

export interface ImportProgress {
  active: boolean;
  total: number;
  processed: number;
  imported: number;
  skippedDuplicates: number;
  failed: number;
  currentFileName: string;
  error?: string;
}
