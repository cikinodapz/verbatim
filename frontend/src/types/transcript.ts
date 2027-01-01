export type SourceType = "manual" | "auto_generated" | "whisper_ai";

export interface AvailableTrack {
  code: string;
  name: string;
  is_generated: boolean;
  source_type?: SourceType | null;
}

export interface TranscriptStats {
  segment_count: number;
  word_count: number;
  estimated_wpm: number;
}

export interface TranscriptSegment {
  start: number;
  duration: number;
  timestamp: string;
  text: string;
}

export interface TranscriptResponse {
  video_id: string;
  title: string;
  channel: string;
  thumbnail_url: string;
  duration_seconds: number;
  language: string;
  language_name: string;
  source_type: SourceType;
  cached: boolean;
  extracted_at: string;
  available_tracks: AvailableTrack[];
  stats: TranscriptStats;
  segments: TranscriptSegment[];
}

export interface TranscriptRequest {
  url: string;
  lang?: string;
  prefer_manual?: boolean;
  prefer_source?: SourceType | null;
  force_refresh?: boolean;
}

export interface WhisperStatusResponse {
  available: boolean;
  device: string;
  compute_type: string;
  model_name: string;
  gpu_name: string | null;
}

export interface WhisperTranscribeRequest {
  url: string;
  lang?: string;
  force_refresh?: boolean;
}

export type WhisperJobStatus =
  | "queued"
  | "downloading_audio"
  | "loading_model"
  | "transcribing"
  | "completed"
  | "failed";

export interface WhisperJobResponse {
  job_id: string;
  video_id: string;
  status: WhisperJobStatus;
  progress: number;
  message: string;
  device: string | null;
  model_name: string | null;
  result: TranscriptResponse | null;
  error: string | null;
}

export interface HistoryItem {
  video_id: string;
  title: string;
  channel: string;
  thumbnail_url: string;
  duration_seconds: number;
  language: string;
  language_name: string;
  source_type: SourceType;
  word_count: number;
  segment_count: number;
  estimated_wpm: number;
  extracted_at: string;
}

export interface HistoryResponse {
  items: HistoryItem[];
}

export interface DeleteHistoryResponse {
  deleted: boolean;
  video_id: string;
}

export interface HealthResponse {
  status: string;
}

export interface ExportOptions {
  includeTimestamps: boolean;
  includeHeader: boolean;
  hideNonSpeechTags: boolean;
}

export interface LoopRange {
  startIndex: number | null;
  endIndex: number | null;
}

export type StudioMode = "studio" | "reader";

export type ShadowingLayoutPreset =
  | "split-left"
  | "split-right"
  | "theater"
  | "teleprompter"
  | "mini-float";

export type SplitRatio = "compact" | "balanced" | "wide";

export type TranscriptFontSize = "sm" | "md" | "lg" | "xl";

export interface StudioLayoutConfig {
  preset: ShadowingLayoutPreset;
  splitRatio: SplitRatio;
  fontSize: TranscriptFontSize;
  zenTop: boolean;
}

export const DEFAULT_LAYOUT_CONFIG: StudioLayoutConfig = {
  preset: "split-left",
  splitRatio: "balanced",
  fontSize: "md",
  zenTop: false,
};

export type TopicPackId =
  | "remote-client"
  | "tech-interviews"
  | "daily-podcast"
  | "casual-entertainment";

export interface StarterVideo {
  video_id: string;
  title: string;
  channel: string;
  duration_seconds: number;
  estimated_wpm: number;
  source_type: SourceType;
  thumbnail_url: string;
  focus_note: string;
}

export interface TopicPack {
  id: TopicPackId;
  label: string;
  description: string;
  videos: StarterVideo[];
}

export interface SavedLineItem {
  id: string;
  video_id: string;
  video_title: string;
  channel: string;
  timestamp: string;
  start: number;
  text: string;
  saved_at: string;
}

export type HistoryTagMap = Record<string, string[]>;

export type PracticeStatus = "new" | "in_progress" | "done";

export interface PlaylistVideoItem {
  video_id: string;
  title: string;
  channel: string;
  thumbnail_url: string;
  duration_seconds: number;
  estimated_wpm: number;
  source_type: SourceType;
  focus_note?: string;
  added_at: string;
}

export interface UserPlaylist {
  id: string;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
  videos: PlaylistVideoItem[];
}

export type VideoProgressMap = Record<string, PracticeStatus>;

export type LibraryViewType = "all" | "category" | "playlist" | "tag" | "saved";

export interface LibraryVideoEntry {
  video_id: string;
  title: string;
  channel: string;
  thumbnail_url: string;
  duration_seconds: number;
  estimated_wpm: number;
  source_type: SourceType;
  language?: string;
  language_name?: string;
  word_count?: number;
  extracted_at?: string;
  focus_note?: string;
  is_cached: boolean;
  is_starter: boolean;
  starter_category_ids: TopicPackId[];
  added_at?: string;
}

export interface LibraryExportPayload {
  version: 1;
  exported_at: string;
  playlists: UserPlaylist[];
  video_progress: VideoProgressMap;
  history_tags?: HistoryTagMap;
  saved_lines?: SavedLineItem[];
}
