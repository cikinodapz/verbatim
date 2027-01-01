import type {
  HistoryItem,
  HistoryTagMap,
  LibraryExportPayload,
  LibraryVideoEntry,
  PlaylistVideoItem,
  PracticeStatus,
  SavedLineItem,
  SourceType,
  StarterVideo,
  TopicPack,
  TranscriptResponse,
  UserPlaylist,
  VideoProgressMap,
} from "@/types/transcript";
import {
  loadHistoryTags,
  loadSavedLines,
  saveHistoryTags,
  saveSavedLines,
} from "@/lib/practiceStorage";

export const PLAYLISTS_STORAGE_KEY = "verbatim:playlists";
export const VIDEO_PROGRESS_STORAGE_KEY = "verbatim:videoProgress";
export const MAX_PLAYLIST_NAME_LENGTH = 60;
export const MAX_PLAYLIST_DESC_LENGTH = 180;

const VALID_SOURCE_TYPES = new Set<SourceType>([
  "manual",
  "auto_generated",
  "whisper_ai",
]);

const VALID_STATUSES = new Set<PracticeStatus>(["new", "in_progress", "done"]);

function canUseLocalStorage(): boolean {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

export function makePlaylistId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `pl_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  }
  return `pl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function isValidPlaylistVideo(value: unknown): value is PlaylistVideoItem {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.video_id === "string" &&
    v.video_id.trim().length > 0 &&
    typeof v.title === "string" &&
    typeof v.channel === "string" &&
    typeof v.thumbnail_url === "string" &&
    typeof v.duration_seconds === "number" &&
    Number.isFinite(v.duration_seconds) &&
    typeof v.estimated_wpm === "number" &&
    Number.isFinite(v.estimated_wpm) &&
    typeof v.source_type === "string" &&
    VALID_SOURCE_TYPES.has(v.source_type as SourceType) &&
    typeof v.added_at === "string"
  );
}

function normalizePlaylist(value: unknown): UserPlaylist | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const p = value as Record<string, unknown>;
  if (
    typeof p.id !== "string" ||
    !p.id.trim() ||
    typeof p.name !== "string" ||
    !p.name.trim()
  ) {
    return null;
  }

  const seenIds = new Set<string>();
  const videos: PlaylistVideoItem[] = [];
  if (Array.isArray(p.videos)) {
    for (const rawVideo of p.videos) {
      if (!isValidPlaylistVideo(rawVideo)) continue;
      if (seenIds.has(rawVideo.video_id)) continue;
      seenIds.add(rawVideo.video_id);
      videos.push({
        video_id: rawVideo.video_id.trim(),
        title: rawVideo.title,
        channel: rawVideo.channel,
        thumbnail_url: rawVideo.thumbnail_url,
        duration_seconds: Math.max(0, Math.round(rawVideo.duration_seconds)),
        estimated_wpm: Math.max(0, Math.round(rawVideo.estimated_wpm)),
        source_type: rawVideo.source_type,
        ...(typeof rawVideo.focus_note === "string" && rawVideo.focus_note.trim()
          ? { focus_note: rawVideo.focus_note.trim() }
          : {}),
        added_at: rawVideo.added_at,
      });
    }
  }

  const now = new Date().toISOString();
  return {
    id: p.id.trim(),
    name: p.name.trim().slice(0, MAX_PLAYLIST_NAME_LENGTH),
    description:
      typeof p.description === "string"
        ? p.description.trim().slice(0, MAX_PLAYLIST_DESC_LENGTH)
        : "",
    created_at: typeof p.created_at === "string" ? p.created_at : now,
    updated_at: typeof p.updated_at === "string" ? p.updated_at : now,
    videos,
  };
}

export function loadPlaylists(): UserPlaylist[] {
  if (!canUseLocalStorage()) return [];
  try {
    const raw = window.localStorage.getItem(PLAYLISTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: UserPlaylist[] = [];
    for (const entry of parsed) {
      const normalized = normalizePlaylist(entry);
      if (!normalized || seen.has(normalized.id)) continue;
      seen.add(normalized.id);
      result.push(normalized);
    }
    return result;
  } catch {
    return [];
  }
}

export function savePlaylists(list: UserPlaylist[]): void {
  if (!canUseLocalStorage()) return;
  try {
    window.localStorage.setItem(PLAYLISTS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota or restricted storage errors
  }
}

export function loadVideoProgress(): VideoProgressMap {
  if (!canUseLocalStorage()) return {};
  try {
    const raw = window.localStorage.getItem(VIDEO_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const clean: VideoProgressMap = {};
    for (const [videoId, status] of Object.entries(
      parsed as Record<string, unknown>
    )) {
      if (
        typeof videoId === "string" &&
        videoId.trim().length > 0 &&
        typeof status === "string" &&
        VALID_STATUSES.has(status as PracticeStatus)
      ) {
        clean[videoId] = status as PracticeStatus;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveVideoProgress(map: VideoProgressMap): void {
  if (!canUseLocalStorage()) return;
  try {
    window.localStorage.setItem(
      VIDEO_PROGRESS_STORAGE_KEY,
      JSON.stringify(map)
    );
  } catch {
    // Ignore quota or restricted storage errors
  }
}

export function setVideoPracticeStatus(
  map: VideoProgressMap,
  videoId: string,
  status: PracticeStatus
): VideoProgressMap {
  if (!videoId) return map;
  if (status === "new") {
    if (!(videoId in map)) return map;
    const next = { ...map };
    delete next[videoId];
    return next;
  }
  if (map[videoId] === status) return map;
  return { ...map, [videoId]: status };
}

export function getVideoPracticeStatus(
  map: VideoProgressMap,
  videoId: string
): PracticeStatus {
  return map[videoId] ?? "new";
}

export function createPlaylist(
  list: UserPlaylist[],
  name: string,
  description = ""
): { playlists: UserPlaylist[]; created: UserPlaylist } {
  const now = new Date().toISOString();
  const created: UserPlaylist = {
    id: makePlaylistId(),
    name: name.trim().slice(0, MAX_PLAYLIST_NAME_LENGTH),
    description: description.trim().slice(0, MAX_PLAYLIST_DESC_LENGTH),
    created_at: now,
    updated_at: now,
    videos: [],
  };
  return {
    playlists: [created, ...list],
    created,
  };
}

export function updatePlaylistMeta(
  list: UserPlaylist[],
  playlistId: string,
  name: string,
  description: string
): UserPlaylist[] {
  const now = new Date().toISOString();
  return list.map((pl) =>
    pl.id === playlistId
      ? {
          ...pl,
          name: name.trim().slice(0, MAX_PLAYLIST_NAME_LENGTH) || pl.name,
          description: description.trim().slice(0, MAX_PLAYLIST_DESC_LENGTH),
          updated_at: now,
        }
      : pl
  );
}

export function deletePlaylist(
  list: UserPlaylist[],
  playlistId: string
): UserPlaylist[] {
  return list.filter((pl) => pl.id !== playlistId);
}

export function toPlaylistVideoItem(
  source:
    | HistoryItem
    | StarterVideo
    | TranscriptResponse
    | LibraryVideoEntry
    | PlaylistVideoItem
): PlaylistVideoItem {
  const now = new Date().toISOString();
  if ("stats" in source) {
    return {
      video_id: source.video_id,
      title: source.title,
      channel: source.channel,
      thumbnail_url:
        source.thumbnail_url ||
        `https://i.ytimg.com/vi/${source.video_id}/hqdefault.jpg`,
      duration_seconds: source.duration_seconds,
      estimated_wpm: source.stats.estimated_wpm,
      source_type: source.source_type,
      added_at: now,
    };
  }
  return {
    video_id: source.video_id,
    title: source.title,
    channel: source.channel,
    thumbnail_url:
      source.thumbnail_url ||
      `https://i.ytimg.com/vi/${source.video_id}/hqdefault.jpg`,
    duration_seconds: source.duration_seconds,
    estimated_wpm: source.estimated_wpm,
    source_type: source.source_type,
    ...("focus_note" in source && source.focus_note
      ? { focus_note: source.focus_note }
      : {}),
    added_at: now,
  };
}

export function toggleVideoInPlaylist(
  list: UserPlaylist[],
  playlistId: string,
  video: PlaylistVideoItem
): { playlists: UserPlaylist[]; added: boolean } {
  let added = false;
  const now = new Date().toISOString();
  const playlists = list.map((pl) => {
    if (pl.id !== playlistId) return pl;
    const exists = pl.videos.some((item) => item.video_id === video.video_id);
    if (exists) {
      added = false;
      return {
        ...pl,
        updated_at: now,
        videos: pl.videos.filter((item) => item.video_id !== video.video_id),
      };
    }
    added = true;
    return {
      ...pl,
      updated_at: now,
      videos: [...pl.videos, { ...video, added_at: now }],
    };
  });
  return { playlists, added };
}

export function addVideoToPlaylist(
  list: UserPlaylist[],
  playlistId: string,
  video: PlaylistVideoItem
): UserPlaylist[] {
  const target = list.find((pl) => pl.id === playlistId);
  if (!target) return list;
  if (target.videos.some((item) => item.video_id === video.video_id)) {
    return list;
  }
  const now = new Date().toISOString();
  return list.map((pl) =>
    pl.id === playlistId
      ? {
          ...pl,
          updated_at: now,
          videos: [...pl.videos, { ...video, added_at: now }],
        }
      : pl
  );
}

export function removeVideoFromPlaylist(
  list: UserPlaylist[],
  playlistId: string,
  videoId: string
): UserPlaylist[] {
  const now = new Date().toISOString();
  return list.map((pl) =>
    pl.id === playlistId
      ? {
          ...pl,
          updated_at: now,
          videos: pl.videos.filter((item) => item.video_id !== videoId),
        }
      : pl
  );
}

export function movePlaylistVideo(
  list: UserPlaylist[],
  playlistId: string,
  fromIndex: number,
  toIndex: number
): UserPlaylist[] {
  const now = new Date().toISOString();
  return list.map((pl) => {
    if (pl.id !== playlistId) return pl;
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= pl.videos.length ||
      toIndex >= pl.videos.length ||
      fromIndex === toIndex
    ) {
      return pl;
    }
    const nextVideos = [...pl.videos];
    const [moved] = nextVideos.splice(fromIndex, 1);
    nextVideos.splice(toIndex, 0, moved);
    return {
      ...pl,
      updated_at: now,
      videos: nextVideos,
    };
  });
}

export function getPlaylistsContainingVideo(
  playlists: UserPlaylist[],
  videoId: string
): UserPlaylist[] {
  return playlists.filter((pl) =>
    pl.videos.some((video) => video.video_id === videoId)
  );
}

export function buildAllLibraryVideos(
  historyItems: HistoryItem[],
  topicPacks: TopicPack[],
  playlists: UserPlaylist[]
): LibraryVideoEntry[] {
  const byId = new Map<string, LibraryVideoEntry>();

  for (const item of historyItems) {
    if (!byId.has(item.video_id)) {
      byId.set(item.video_id, {
        video_id: item.video_id,
        title: item.title,
        channel: item.channel,
        thumbnail_url:
          item.thumbnail_url ||
          `https://i.ytimg.com/vi/${item.video_id}/hqdefault.jpg`,
        duration_seconds: item.duration_seconds,
        estimated_wpm: item.estimated_wpm,
        source_type: item.source_type,
        language: item.language,
        language_name: item.language_name,
        word_count: item.word_count,
        extracted_at: item.extracted_at,
        is_cached: true,
        is_starter: false,
        starter_category_ids: [],
      });
    }
  }

  for (const pack of topicPacks) {
    for (const starter of pack.videos) {
      const existing = byId.get(starter.video_id);
      if (existing) {
        existing.is_starter = true;
        if (!existing.focus_note) {
          existing.focus_note = starter.focus_note;
        }
        if (!existing.starter_category_ids.includes(pack.id)) {
          existing.starter_category_ids.push(pack.id);
        }
      } else {
        byId.set(starter.video_id, {
          video_id: starter.video_id,
          title: starter.title,
          channel: starter.channel,
          thumbnail_url: starter.thumbnail_url,
          duration_seconds: starter.duration_seconds,
          estimated_wpm: starter.estimated_wpm,
          source_type: starter.source_type,
          focus_note: starter.focus_note,
          is_cached: false,
          is_starter: true,
          starter_category_ids: [pack.id],
        });
      }
    }
  }

  for (const pl of playlists) {
    for (const video of pl.videos) {
      const existing = byId.get(video.video_id);
      if (existing) {
        if (!existing.focus_note && video.focus_note) {
          existing.focus_note = video.focus_note;
        }
        if (!existing.added_at) {
          existing.added_at = video.added_at;
        }
      } else {
        byId.set(video.video_id, {
          video_id: video.video_id,
          title: video.title,
          channel: video.channel,
          thumbnail_url: video.thumbnail_url,
          duration_seconds: video.duration_seconds,
          estimated_wpm: video.estimated_wpm,
          source_type: video.source_type,
          focus_note: video.focus_note,
          added_at: video.added_at,
          is_cached: false,
          is_starter: false,
          starter_category_ids: [],
        });
      }
    }
  }

  return Array.from(byId.values()).sort((a, b) => {
    const timeA = a.extracted_at ?? a.added_at ?? "";
    const timeB = b.extracted_at ?? b.added_at ?? "";
    if (timeA && timeB) return timeB.localeCompare(timeA);
    if (timeA) return -1;
    if (timeB) return 1;
    return 0;
  });
}

export function buildLibraryExportPayload(): LibraryExportPayload {
  return {
    version: 1,
    exported_at: new Date().toISOString(),
    playlists: loadPlaylists(),
    video_progress: loadVideoProgress(),
    history_tags: loadHistoryTags(),
    saved_lines: loadSavedLines(),
  };
}

export interface LibraryImportResult {
  playlists: UserPlaylist[];
  progress: VideoProgressMap;
  tags: HistoryTagMap;
  savedLines: SavedLineItem[];
  addedPlaylists: number;
  mergedVideos: number;
  addedSavedLines: number;
}

export function mergeLibraryImport(rawJson: string): LibraryImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid JSON file. Could not parse library backup.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid backup format. Expected a JSON object.");
  }

  const obj = parsed as Record<string, unknown>;
  const currentPlaylists = loadPlaylists();
  const currentProgress = loadVideoProgress();
  const currentTags = loadHistoryTags();
  const currentSavedLines = loadSavedLines();

  const nextPlaylists = [...currentPlaylists];
  let addedPlaylists = 0;
  let mergedVideos = 0;

  if (Array.isArray(obj.playlists)) {
    for (const rawPl of obj.playlists) {
      const incoming = normalizePlaylist(rawPl);
      if (!incoming) continue;
      const existingIdx = nextPlaylists.findIndex((p) => p.id === incoming.id);
      if (existingIdx === -1) {
        nextPlaylists.push(incoming);
        addedPlaylists += 1;
        mergedVideos += incoming.videos.length;
      } else {
        const existing = nextPlaylists[existingIdx];
        const existingIds = new Set(existing.videos.map((v) => v.video_id));
        const newVideos = incoming.videos.filter(
          (v) => !existingIds.has(v.video_id)
        );
        if (newVideos.length > 0) {
          nextPlaylists[existingIdx] = {
            ...existing,
            updated_at: new Date().toISOString(),
            videos: [...existing.videos, ...newVideos],
          };
          mergedVideos += newVideos.length;
        }
      }
    }
  }

  const nextProgress: VideoProgressMap = { ...currentProgress };
  if (
    obj.video_progress &&
    typeof obj.video_progress === "object" &&
    !Array.isArray(obj.video_progress)
  ) {
    for (const [videoId, status] of Object.entries(
      obj.video_progress as Record<string, unknown>
    )) {
      if (
        typeof videoId === "string" &&
        typeof status === "string" &&
        VALID_STATUSES.has(status as PracticeStatus)
      ) {
        if (status !== "new") {
          nextProgress[videoId] = status as PracticeStatus;
        }
      }
    }
  }

  const nextTags: HistoryTagMap = { ...currentTags };
  if (
    obj.history_tags &&
    typeof obj.history_tags === "object" &&
    !Array.isArray(obj.history_tags)
  ) {
    for (const [videoId, values] of Object.entries(
      obj.history_tags as Record<string, unknown>
    )) {
      if (!Array.isArray(values)) continue;
      const existing = nextTags[videoId] ?? [];
      const seen = new Set(existing.map((t) => t.toLowerCase()));
      const merged = [...existing];
      for (const rawTag of values) {
        if (typeof rawTag !== "string") continue;
        const cleaned = rawTag.trim();
        if (!cleaned || seen.has(cleaned.toLowerCase())) continue;
        seen.add(cleaned.toLowerCase());
        merged.push(cleaned);
      }
      if (merged.length > 0) nextTags[videoId] = merged;
    }
  }

  const nextSavedLines = [...currentSavedLines];
  const savedSeen = new Set(currentSavedLines.map((item) => item.id));
  let addedSavedLines = 0;
  if (Array.isArray(obj.saved_lines)) {
    for (const entry of obj.saved_lines) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const candidate = entry as SavedLineItem;
      if (
        typeof candidate.id === "string" &&
        !savedSeen.has(candidate.id) &&
        typeof candidate.video_id === "string" &&
        typeof candidate.text === "string"
      ) {
        savedSeen.add(candidate.id);
        nextSavedLines.push(candidate);
        addedSavedLines += 1;
      }
    }
  }

  savePlaylists(nextPlaylists);
  saveVideoProgress(nextProgress);
  saveHistoryTags(nextTags);
  saveSavedLines(nextSavedLines);

  return {
    playlists: nextPlaylists,
    progress: nextProgress,
    tags: nextTags,
    savedLines: nextSavedLines,
    addedPlaylists,
    mergedVideos,
    addedSavedLines,
  };
}
