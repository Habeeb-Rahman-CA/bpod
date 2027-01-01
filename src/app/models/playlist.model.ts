export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  dateCreated: number; // epoch ms
  dateUpdated?: number; // epoch ms
}
