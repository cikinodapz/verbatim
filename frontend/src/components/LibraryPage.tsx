"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  AudioLines,
  Bookmark,
  Captions,
  Check,
  CheckCircle2,
  Clock,
  Columns2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FolderOpen,
  Gauge,
  LayoutGrid,
  List,
  ListMusic,
  Menu,
  Moon,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { PlaylistFormDialog } from "@/components/PlaylistFormDialog";
import { PlaylistPickerSheet } from "@/components/PlaylistPickerSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TOPIC_PACKS } from "@/data/topicPacks";
import { ApiError, fetchHistory } from "@/lib/api";
import {
  copyToClipboard,
  formatDuration,
  getWpmPace,
  triggerFileDownload,
} from "@/lib/format";
import {
  addVideoToPlaylist,
  buildAllLibraryVideos,
  buildLibraryExportPayload,
  createPlaylist,
  deletePlaylist,
  getPlaylistsContainingVideo,
  getVideoPracticeStatus,
  loadPlaylists,
  loadVideoProgress,
  mergeLibraryImport,
  movePlaylistVideo,
  PLAYLISTS_STORAGE_KEY,
  removeVideoFromPlaylist,
  savePlaylists,
  saveVideoProgress,
  setVideoPracticeStatus,
  toggleVideoInPlaylist,
  toPlaylistVideoItem,
  updatePlaylistMeta,
  VIDEO_PROGRESS_STORAGE_KEY,
} from "@/lib/libraryStorage";
import {
  getAllKnownTags,
  HISTORY_TAGS_STORAGE_KEY,
  loadHistoryTags,
  loadSavedLines,
  removeSavedLine,
  SAVED_LINES_STORAGE_KEY,
  saveSavedLines,
} from "@/lib/practiceStorage";
import type {
  HistoryItem,
  HistoryTagMap,
  LibraryVideoEntry,
  LibraryViewType,
  PlaylistVideoItem,
  PracticeStatus,
  SavedLineItem,
  SourceType,
  UserPlaylist,
  VideoProgressMap,
} from "@/types/transcript";

type SourceFilter = "all" | SourceType;
type PaceFilter = "all" | "slow" | "medium" | "fast";
type DurationFilter = "all" | "short" | "medium" | "long";
type StatusFilter = "all" | PracticeStatus;
type SortOption =
  | "newest"
  | "wpm_asc"
  | "wpm_desc"
  | "duration_asc"
  | "duration_desc"
  | "title_asc";
type LayoutView = "grid" | "list";

const PAGE_SIZE = 24;
const LAYOUT_STORAGE_KEY = "verbatim:libraryLayout";

function parseViewType(raw: string | null): LibraryViewType {
  if (
    raw === "all" ||
    raw === "category" ||
    raw === "playlist" ||
    raw === "tag" ||
    raw === "saved"
  ) {
    return raw;
  }
  return "all";
}

function formatStatusLabel(status: PracticeStatus): string {
  if (status === "in_progress") return "In progress";
  if (status === "done") return "Shadowed";
  return "New";
}

function buildStudioHref(
  videoId: string,
  options?: { playlistId?: string; categoryId?: string; startSeconds?: number }
): string {
  const params = new URLSearchParams();
  params.set("v", videoId);
  if (options?.playlistId) params.set("playlist", options.playlistId);
  if (options?.categoryId) params.set("cat", options.categoryId);
  if (
    typeof options?.startSeconds === "number" &&
    Number.isFinite(options.startSeconds) &&
    options.startSeconds > 0
  ) {
    params.set("t", String(Math.floor(options.startSeconds)));
  }
  return `/?${params.toString()}`;
}

export function LibraryPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  // URL-driven view state
  const viewType = parseViewType(searchParams.get("view"));
  const viewId = searchParams.get("id") ?? "";

  // Remote history state
  const [historyItems, setHistoryItems] = React.useState<HistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = React.useState(true);
  const [historyError, setHistoryError] = React.useState<string | null>(null);

  // Local state (SSR-safe via useSyncExternalStore + override for immediate updates)
  const [playlistsOverride, setPlaylistsOverride] = React.useState<
    UserPlaylist[] | null
  >(null);
  const storedPlaylistsRaw = React.useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return window.localStorage.getItem(PLAYLISTS_STORAGE_KEY);
      } catch {
        return null;
      }
    },
    () => null
  );
  const playlists = React.useMemo<UserPlaylist[]>(
    () => playlistsOverride ?? (storedPlaylistsRaw ? loadPlaylists() : []),
    [playlistsOverride, storedPlaylistsRaw]
  );

  const [videoProgressOverride, setVideoProgressOverride] =
    React.useState<VideoProgressMap | null>(null);
  const storedProgressRaw = React.useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return window.localStorage.getItem(VIDEO_PROGRESS_STORAGE_KEY);
      } catch {
        return null;
      }
    },
    () => null
  );
  const videoProgress = React.useMemo<VideoProgressMap>(
    () =>
      videoProgressOverride ??
      (storedProgressRaw ? loadVideoProgress() : {}),
    [videoProgressOverride, storedProgressRaw]
  );

  const [historyTagsOverride, setHistoryTagsOverride] =
    React.useState<HistoryTagMap | null>(null);
  const storedHistoryTagsRaw = React.useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return window.localStorage.getItem(HISTORY_TAGS_STORAGE_KEY);
      } catch {
        return null;
      }
    },
    () => null
  );
  const historyTags = React.useMemo<HistoryTagMap>(
    () =>
      historyTagsOverride ?? (storedHistoryTagsRaw ? loadHistoryTags() : {}),
    [historyTagsOverride, storedHistoryTagsRaw]
  );

  const [savedLinesOverride, setSavedLinesOverride] = React.useState<
    SavedLineItem[] | null
  >(null);
  const storedSavedLinesRaw = React.useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return window.localStorage.getItem(SAVED_LINES_STORAGE_KEY);
      } catch {
        return null;
      }
    },
    () => null
  );
  const savedLines = React.useMemo<SavedLineItem[]>(
    () => savedLinesOverride ?? (storedSavedLinesRaw ? loadSavedLines() : []),
    [savedLinesOverride, storedSavedLinesRaw]
  );

  const [layoutViewOverride, setLayoutViewOverride] =
    React.useState<LayoutView | null>(null);
  const storedLayoutViewRaw = React.useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return window.localStorage.getItem(LAYOUT_STORAGE_KEY);
      } catch {
        return null;
      }
    },
    () => null
  );
  const layoutView: LayoutView =
    layoutViewOverride ?? (storedLayoutViewRaw === "list" ? "list" : "grid");
  const storageReady = mounted;

  const setPlaylists = React.useCallback(
    (updater: UserPlaylist[] | ((prev: UserPlaylist[]) => UserPlaylist[])) => {
      setPlaylistsOverride((prev) => {
        const base = prev ?? loadPlaylists();
        return typeof updater === "function" ? updater(base) : updater;
      });
    },
    []
  );

  const setVideoProgress = React.useCallback(
    (
      updater:
        | VideoProgressMap
        | ((prev: VideoProgressMap) => VideoProgressMap)
    ) => {
      setVideoProgressOverride((prev) => {
        const base = prev ?? loadVideoProgress();
        return typeof updater === "function" ? updater(base) : updater;
      });
    },
    []
  );

  const setHistoryTags = React.useCallback((next: HistoryTagMap) => {
    setHistoryTagsOverride(next);
  }, []);

  const setSavedLines = React.useCallback(
    (
      updater: SavedLineItem[] | ((prev: SavedLineItem[]) => SavedLineItem[])
    ) => {
      setSavedLinesOverride((prev) => {
        const base = prev ?? loadSavedLines();
        return typeof updater === "function" ? updater(base) : updater;
      });
    },
    []
  );

  // Filter / search / sort state
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sourceFilter, setSourceFilter] = React.useState<SourceFilter>("all");
  const [paceFilter, setPaceFilter] = React.useState<PaceFilter>("all");
  const [durationFilter, setDurationFilter] =
    React.useState<DurationFilter>("all");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [sortOption, setSortOption] = React.useState<SortOption>("newest");
  const paginationKey = `${viewType}|${viewId}|${searchQuery}|${sourceFilter}|${paceFilter}|${durationFilter}|${statusFilter}|${sortOption}`;
  const [paginationState, setPaginationState] = React.useState<{
    key: string;
    count: number;
  }>({ key: paginationKey, count: PAGE_SIZE });
  const visibleCount =
    paginationState.key === paginationKey ? paginationState.count : PAGE_SIZE;

  // Saved lines search
  const [savedSearch, setSavedSearch] = React.useState("");
  const [savedVideoFilter, setSavedVideoFilter] = React.useState("all");

  // UI overlays
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [formDialogOpen, setFormDialogOpen] = React.useState(false);
  const [formDialogMode, setFormDialogMode] = React.useState<"create" | "edit">(
    "create"
  );
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [pickerVideo, setPickerVideo] = React.useState<PlaylistVideoItem | null>(
    null
  );
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [addVideosOpen, setAddVideosOpen] = React.useState(false);
  const [addVideosSearch, setAddVideosSearch] = React.useState("");
  const [filtersOpen, setFiltersOpen] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const loadHistory = React.useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const data = await fetchHistory();
      setHistoryItems(data.items);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : "Could not load cached history from backend.";
      setHistoryError(message);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetchHistory()
      .then((data) => {
        if (!active) return;
        setHistoryItems(data.items);
        setHistoryError(null);
      })
      .catch((err) => {
        if (!active) return;
        const message =
          err instanceof ApiError
            ? err.detail
            : "Could not load cached history from backend.";
        setHistoryError(message);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const navigateView = React.useCallback(
    (nextView: LibraryViewType, nextId?: string) => {
      const params = new URLSearchParams();
      if (nextView !== "all") {
        params.set("view", nextView);
      }
      if (nextId) {
        params.set("id", nextId);
      }
      const query = params.toString();
      router.push(query ? `/library?${query}` : "/library");
      setMobileNavOpen(false);
    },
    [router]
  );

  const handleSetLayoutView = React.useCallback((next: LayoutView) => {
    setLayoutViewOverride(next);
    try {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Derived data collections
  const allLibraryVideos = React.useMemo(
    () => buildAllLibraryVideos(historyItems, TOPIC_PACKS, playlists),
    [historyItems, playlists]
  );

  const allKnownTags = React.useMemo(
    () => getAllKnownTags(historyTags),
    [historyTags]
  );

  const tagCounts = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const video of allLibraryVideos) {
      const tags = historyTags[video.video_id] ?? [];
      for (const tag of tags) {
        const key = tag.toLowerCase();
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    return counts;
  }, [allLibraryVideos, historyTags]);

  const activeCategory = React.useMemo(
    () =>
      viewType === "category"
        ? TOPIC_PACKS.find((pack) => pack.id === viewId) ?? null
        : null,
    [viewType, viewId]
  );

  const activePlaylist = React.useMemo(
    () =>
      viewType === "playlist"
        ? playlists.find((pl) => pl.id === viewId) ?? null
        : null,
    [viewType, viewId, playlists]
  );

  const baseVideos = React.useMemo<LibraryVideoEntry[]>(() => {
    if (viewType === "category") {
      if (!activeCategory) return [];
      return activeCategory.videos.map((starter) => {
        const existing = allLibraryVideos.find(
          (v) => v.video_id === starter.video_id
        );
        return (
          existing ?? {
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
            starter_category_ids: [activeCategory.id],
          }
        );
      });
    }

    if (viewType === "playlist") {
      if (!activePlaylist) return [];
      return activePlaylist.videos.map((video) => {
        const existing = allLibraryVideos.find(
          (v) => v.video_id === video.video_id
        );
        return {
          video_id: video.video_id,
          title: video.title,
          channel: video.channel,
          thumbnail_url: video.thumbnail_url,
          duration_seconds: video.duration_seconds,
          estimated_wpm: video.estimated_wpm,
          source_type: video.source_type,
          focus_note: video.focus_note ?? existing?.focus_note,
          added_at: video.added_at,
          extracted_at: existing?.extracted_at,
          word_count: existing?.word_count,
          is_cached: existing?.is_cached ?? false,
          is_starter: existing?.is_starter ?? false,
          starter_category_ids: existing?.starter_category_ids ?? [],
        };
      });
    }

    if (viewType === "tag" && viewId) {
      const targetLower = viewId.toLowerCase();
      return allLibraryVideos.filter((video) =>
        (historyTags[video.video_id] ?? []).some(
          (tag) => tag.toLowerCase() === targetLower
        )
      );
    }

    return allLibraryVideos;
  }, [
    viewType,
    viewId,
    activeCategory,
    activePlaylist,
    allLibraryVideos,
    historyTags,
  ]);

  const filteredVideos = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = baseVideos.filter((video) => {
      if (sourceFilter !== "all" && video.source_type !== sourceFilter) {
        return false;
      }

      if (paceFilter === "slow" && !(video.estimated_wpm > 0 && video.estimated_wpm < 150)) {
        return false;
      }
      if (
        paceFilter === "medium" &&
        !(video.estimated_wpm >= 150 && video.estimated_wpm <= 185)
      ) {
        return false;
      }
      if (paceFilter === "fast" && !(video.estimated_wpm > 185)) {
        return false;
      }

      if (durationFilter === "short" && video.duration_seconds >= 300) {
        return false;
      }
      if (
        durationFilter === "medium" &&
        (video.duration_seconds < 300 || video.duration_seconds > 900)
      ) {
        return false;
      }
      if (durationFilter === "long" && video.duration_seconds <= 900) {
        return false;
      }

      if (statusFilter !== "all") {
        const status = getVideoPracticeStatus(videoProgress, video.video_id);
        if (status !== statusFilter) return false;
      }

      if (!q) return true;
      const tags = historyTags[video.video_id] ?? [];
      return (
        video.title.toLowerCase().includes(q) ||
        video.channel.toLowerCase().includes(q) ||
        video.video_id.toLowerCase().includes(q) ||
        (video.focus_note ?? "").toLowerCase().includes(q) ||
        tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (viewType === "playlist" && sortOption === "newest") {
      return list;
    }

    const sorted = [...list];
    switch (sortOption) {
      case "wpm_asc":
        sorted.sort((a, b) => a.estimated_wpm - b.estimated_wpm);
        break;
      case "wpm_desc":
        sorted.sort((a, b) => b.estimated_wpm - a.estimated_wpm);
        break;
      case "duration_asc":
        sorted.sort((a, b) => a.duration_seconds - b.duration_seconds);
        break;
      case "duration_desc":
        sorted.sort((a, b) => b.duration_seconds - a.duration_seconds);
        break;
      case "title_asc":
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "newest":
      default:
        break;
    }
    return sorted;
  }, [
    baseVideos,
    searchQuery,
    sourceFilter,
    paceFilter,
    durationFilter,
    statusFilter,
    sortOption,
    videoProgress,
    historyTags,
    viewType,
  ]);

  const sheetFilterCount =
    (sourceFilter !== "all" ? 1 : 0) +
    (paceFilter !== "all" ? 1 : 0) +
    (durationFilter !== "all" ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0) +
    (sortOption !== "newest" ? 1 : 0);

  const activeFilterCount =
    (searchQuery.trim() ? 1 : 0) +
    (sourceFilter !== "all" ? 1 : 0) +
    (paceFilter !== "all" ? 1 : 0) +
    (durationFilter !== "all" ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0);

  const activeFilterChips = React.useMemo(() => {
    const chips: Array<{ key: string; label: string; onClear: () => void }> = [];
    if (sourceFilter !== "all") {
      const labelMap: Record<SourceType, string> = {
        manual: "Manual",
        auto_generated: "Auto caption",
        whisper_ai: "Local Whisper",
      };
      chips.push({
        key: "source",
        label: labelMap[sourceFilter],
        onClear: () => setSourceFilter("all"),
      });
    }
    if (paceFilter !== "all") {
      const labelMap: Record<Exclude<PaceFilter, "all">, string> = {
        slow: "Slow (<150 WPM)",
        medium: "Medium (150 to 185)",
        fast: "Fast (>185 WPM)",
      };
      chips.push({
        key: "pace",
        label: labelMap[paceFilter],
        onClear: () => setPaceFilter("all"),
      });
    }
    if (durationFilter !== "all") {
      const labelMap: Record<Exclude<DurationFilter, "all">, string> = {
        short: "Under 5 min",
        medium: "5 to 15 min",
        long: "Over 15 min",
      };
      chips.push({
        key: "duration",
        label: labelMap[durationFilter],
        onClear: () => setDurationFilter("all"),
      });
    }
    if (statusFilter !== "all") {
      chips.push({
        key: "status",
        label: formatStatusLabel(statusFilter),
        onClear: () => setStatusFilter("all"),
      });
    }
    if (sortOption !== "newest") {
      const sortLabels: Record<Exclude<SortOption, "newest">, string> = {
        wpm_asc: "Sort: WPM low to high",
        wpm_desc: "Sort: WPM high to low",
        duration_asc: "Sort: Shortest first",
        duration_desc: "Sort: Longest first",
        title_asc: "Sort: Title A to Z",
      };
      chips.push({
        key: "sort",
        label: sortLabels[sortOption],
        onClear: () => setSortOption("newest"),
      });
    }
    return chips;
  }, [sourceFilter, paceFilter, durationFilter, statusFilter, sortOption]);

  const resetFilters = React.useCallback(() => {
    setSearchQuery("");
    setSourceFilter("all");
    setPaceFilter("all");
    setDurationFilter("all");
    setStatusFilter("all");
    setSortOption("newest");
  }, []);

  const displayedVideos = React.useMemo(
    () => filteredVideos.slice(0, visibleCount),
    [filteredVideos, visibleCount]
  );

  // Saved lines filtering
  const savedVideoOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const item of savedLines) {
      if (!map.has(item.video_id)) map.set(item.video_id, item.video_title);
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [savedLines]);

  const filteredSavedLines = React.useMemo(() => {
    const q = savedSearch.trim().toLowerCase();
    return savedLines.filter((item) => {
      if (savedVideoFilter !== "all" && item.video_id !== savedVideoFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.text.toLowerCase().includes(q) ||
        item.video_title.toLowerCase().includes(q) ||
        item.channel.toLowerCase().includes(q) ||
        item.timestamp.toLowerCase().includes(q)
      );
    });
  }, [savedLines, savedSearch, savedVideoFilter]);

  // Add-videos picker modal list
  const candidateVideosForAdd = React.useMemo(() => {
    const q = addVideosSearch.trim().toLowerCase();
    return allLibraryVideos.filter((video) => {
      if (!q) return true;
      return (
        video.title.toLowerCase().includes(q) ||
        video.channel.toLowerCase().includes(q) ||
        video.video_id.toLowerCase().includes(q)
      );
    });
  }, [allLibraryVideos, addVideosSearch]);

  // Mutations
  const handleStatusChange = React.useCallback(
    (videoId: string, status: PracticeStatus) => {
      setVideoProgress((prev) => {
        const next = setVideoPracticeStatus(prev, videoId, status);
        saveVideoProgress(next);
        return next;
      });
    },
    [setVideoProgress]
  );

  const handleCreatePlaylistSubmit = React.useCallback(
    (name: string, description: string) => {
      if (formDialogMode === "edit" && activePlaylist) {
        setPlaylists((prev) => {
          const next = updatePlaylistMeta(
            prev,
            activePlaylist.id,
            name,
            description
          );
          savePlaylists(next);
          return next;
        });
        toast.success(`Updated "${name}"`);
        return;
      }

      const { playlists: next, created } = createPlaylist(
        playlists,
        name,
        description
      );
      setPlaylists(next);
      savePlaylists(next);
      toast.success(`Created playlist "${created.name}"`);
      navigateView("playlist", created.id);
    },
    [formDialogMode, activePlaylist, playlists, navigateView, setPlaylists]
  );

  const handleDeleteActivePlaylist = React.useCallback(() => {
    if (!activePlaylist) return;
    const deletedName = activePlaylist.name;
    setPlaylists((prev) => {
      const next = deletePlaylist(prev, activePlaylist.id);
      savePlaylists(next);
      return next;
    });
    setDeleteDialogOpen(false);
    toast.success(`Deleted playlist "${deletedName}"`);
    navigateView("all");
  }, [activePlaylist, navigateView, setPlaylists]);

  const handleToggleInPlaylist = React.useCallback(
    (playlistId: string, video: PlaylistVideoItem) => {
      setPlaylists((prev) => {
        const { playlists: next, added } = toggleVideoInPlaylist(
          prev,
          playlistId,
          video
        );
        savePlaylists(next);
        const target = next.find((pl) => pl.id === playlistId);
        if (target) {
          toast.success(
            added
              ? `Added to "${target.name}"`
              : `Removed from "${target.name}"`
          );
        }
        return next;
      });
    },
    [setPlaylists]
  );

  const handleCreatePlaylistAndAdd = React.useCallback(
    (name: string, video: PlaylistVideoItem) => {
      setPlaylists((prev) => {
        const { playlists: withNew, created } = createPlaylist(prev, name);
        const next = addVideoToPlaylist(withNew, created.id, video);
        savePlaylists(next);
        toast.success(`Created "${created.name}" and added video`);
        return next;
      });
    },
    [setPlaylists]
  );

  const handleRemoveFromActivePlaylist = React.useCallback(
    (videoId: string, title: string) => {
      if (!activePlaylist) return;
      setPlaylists((prev) => {
        const next = removeVideoFromPlaylist(prev, activePlaylist.id, videoId);
        savePlaylists(next);
        return next;
      });
      toast.info(`Removed "${title}" from ${activePlaylist.name}`);
    },
    [activePlaylist, setPlaylists]
  );

  const handleMoveInActivePlaylist = React.useCallback(
    (fromIndex: number, direction: -1 | 1) => {
      if (!activePlaylist) return;
      const toIndex = fromIndex + direction;
      setPlaylists((prev) => {
        const next = movePlaylistVideo(
          prev,
          activePlaylist.id,
          fromIndex,
          toIndex
        );
        savePlaylists(next);
        return next;
      });
    },
    [activePlaylist, setPlaylists]
  );

  const handleExportBackup = React.useCallback(() => {
    const payload = buildLibraryExportPayload();
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      JSON.stringify(payload, null, 2),
      `verbatim-library-${stamp}.json`,
      "application/json"
    );
    toast.success("Exported library backup JSON");
  }, []);

  const handleImportFile = React.useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      try {
        const text = await file.text();
        const result = mergeLibraryImport(text);
        setPlaylists(result.playlists);
        setVideoProgress(result.progress);
        setHistoryTags(result.tags);
        setSavedLines(result.savedLines);
        toast.success(
          `Imported ${result.addedPlaylists} playlists, ${result.mergedVideos} videos, and ${result.addedSavedLines} saved lines`
        );
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to import backup."
        );
      }
    },
    [setHistoryTags, setPlaylists, setSavedLines, setVideoProgress]
  );

  const handleDeleteSavedLine = React.useCallback((id: string) => {
    setSavedLines((prev) => {
      const next = removeSavedLine(prev, id);
      saveSavedLines(next);
      return next;
    });
    toast.info("Removed saved line");
  }, [setSavedLines]);

  const handleCopyLine = React.useCallback(async (item: SavedLineItem) => {
    const ok = await copyToClipboard(`${item.timestamp} ${item.text}`);
    if (ok) toast.success("Copied line");
    else toast.error("Could not copy to clipboard");
  }, []);

  const openPickerForVideo = React.useCallback((video: LibraryVideoEntry) => {
    setPickerVideo(toPlaylistVideoItem(video));
    setPickerOpen(true);
  }, []);

  // Page heading & description based on active collection
  const headerMeta = React.useMemo(() => {
    if (viewType === "saved") {
      return {
        title: "Saved lines",
        description:
          "Bookmarked sentences from across your shadowing sessions. Copy in one click or jump straight to that timestamp in Studio.",
        count: savedLines.length,
      };
    }
    if (viewType === "category") {
      return activeCategory
        ? {
            title: activeCategory.label,
            description: activeCategory.description,
            count: activeCategory.videos.length,
          }
        : {
            title: "Category not found",
            description:
              "This starter category does not exist. Pick another collection from the sidebar.",
            count: 0,
          };
    }
    if (viewType === "playlist") {
      return activePlaylist
        ? {
            title: activePlaylist.name,
            description:
              activePlaylist.description ||
              "Custom shadowing playlist saved locally in this browser.",
            count: activePlaylist.videos.length,
          }
        : {
            title: "Playlist not found",
            description:
              "This playlist may have been deleted or created in another browser.",
            count: 0,
          };
    }
    if (viewType === "tag") {
      return {
        title: viewId ? `Tag: ${viewId}` : "Tagged videos",
        description:
          "Videos marked with this practice tag from your cached history.",
        count: baseVideos.length,
      };
    }
    return {
      title: "All videos",
      description:
        "Browse cached transcripts, curated starter packs, and videos saved across your custom playlists.",
      count: allLibraryVideos.length,
    };
  }, [
    viewType,
    viewId,
    activeCategory,
    activePlaylist,
    baseVideos.length,
    allLibraryVideos.length,
    savedLines.length,
  ]);

  const queueStartHref = React.useMemo(() => {
    if (viewType === "playlist" && activePlaylist && activePlaylist.videos.length > 0) {
      return buildStudioHref(activePlaylist.videos[0].video_id, {
        playlistId: activePlaylist.id,
      });
    }
    if (viewType === "category" && activeCategory && activeCategory.videos.length > 0) {
      return buildStudioHref(activeCategory.videos[0].video_id, {
        categoryId: activeCategory.id,
      });
    }
    return null;
  }, [viewType, activePlaylist, activeCategory]);

  const canReorder =
    viewType === "playlist" &&
    Boolean(activePlaylist) &&
    activeFilterCount === 0 &&
    sortOption === "newest";

  const sidebarContent = (
    <div className="flex h-full flex-col gap-5">
      {/* Primary Views */}
      <div className="space-y-1">
        <p className="px-2.5 text-[11px] font-medium text-muted-foreground">
          Library
        </p>
        <button
          type="button"
          onClick={() => navigateView("all")}
          aria-current={viewType === "all" ? "true" : undefined}
          className={[
            "flex min-h-11 w-full items-center justify-between rounded-lg px-2.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9",
            viewType === "all"
              ? "bg-amber-500/12 font-semibold text-amber-900 dark:bg-amber-400/15 dark:text-amber-200"
              : "font-medium text-foreground/85 hover:bg-muted/70 hover:text-foreground",
          ].join(" ")}
        >
          <span className="flex items-center gap-2">
            <FolderOpen aria-hidden="true" className="size-3.5 shrink-0" />
            All videos
          </span>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {allLibraryVideos.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigateView("saved")}
          aria-current={viewType === "saved" ? "true" : undefined}
          className={[
            "flex min-h-11 w-full items-center justify-between rounded-lg px-2.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9",
            viewType === "saved"
              ? "bg-amber-500/12 font-semibold text-amber-900 dark:bg-amber-400/15 dark:text-amber-200"
              : "font-medium text-foreground/85 hover:bg-muted/70 hover:text-foreground",
          ].join(" ")}
        >
          <span className="flex items-center gap-2">
            <Bookmark aria-hidden="true" className="size-3.5 shrink-0" />
            Saved lines
          </span>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {savedLines.length}
          </span>
        </button>
      </div>

      {/* Starter Categories */}
      <div className="space-y-1">
        <p className="px-2.5 text-[11px] font-medium text-muted-foreground">
          Starter categories
        </p>
        {TOPIC_PACKS.map((pack) => {
          const active = viewType === "category" && viewId === pack.id;
          return (
            <button
              key={pack.id}
              type="button"
              onClick={() => navigateView("category", pack.id)}
              aria-current={active ? "true" : undefined}
              className={[
                "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9",
                active
                  ? "bg-amber-500/12 font-semibold text-amber-900 dark:bg-amber-400/15 dark:text-amber-200"
                  : "font-medium text-foreground/85 hover:bg-muted/70 hover:text-foreground",
              ].join(" ")}
            >
              <span className="truncate">{pack.label}</span>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {pack.videos.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Custom Playlists */}
      <div className="space-y-1">
        <div className="flex items-center justify-between px-2.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            My playlists
          </p>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => {
              setFormDialogMode("create");
              setFormDialogOpen(true);
            }}
            className="h-8 gap-1 px-1.5 text-[11px] text-foreground hover:bg-muted sm:h-6"
          >
            <Plus aria-hidden="true" className="size-3" />
            New
          </Button>
        </div>

        {!storageReady ? (
          <div className="space-y-1.5 px-2" aria-busy="true">
            <div className="h-8 rounded-lg bg-muted/60" />
            <div className="h-8 rounded-lg bg-muted/60" />
          </div>
        ) : playlists.length === 0 ? (
          <p className="px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
            Create custom playlists to organize larger sets of shadowing videos.
          </p>
        ) : (
          playlists.map((pl) => {
            const active = viewType === "playlist" && viewId === pl.id;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => navigateView("playlist", pl.id)}
                aria-current={active ? "true" : undefined}
                className={[
                  "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9",
                  active
                    ? "bg-amber-500/12 font-semibold text-amber-900 dark:bg-amber-400/15 dark:text-amber-200"
                    : "font-medium text-foreground/85 hover:bg-muted/70 hover:text-foreground",
                ].join(" ")}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <ListMusic aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="truncate">{pl.name}</span>
                </span>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {pl.videos.length}
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* Practice Tags */}
      <div className="space-y-1">
        <p className="px-2.5 text-[11px] font-medium text-muted-foreground">
          Practice tags
        </p>
        <div className="flex flex-wrap gap-1.5 px-2 pt-0.5">
          {allKnownTags.map((tag) => {
            const count = tagCounts.get(tag.toLowerCase()) ?? 0;
            const active =
              viewType === "tag" && viewId.toLowerCase() === tag.toLowerCase();
            return (
              <button
                key={tag}
                type="button"
                onClick={() => navigateView("tag", tag)}
                aria-pressed={active}
                className={[
                  "inline-flex min-h-9 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-7",
                  active
                    ? "border-amber-600/45 bg-amber-500/12 text-amber-900 dark:border-amber-400/45 dark:bg-amber-400/15 dark:text-amber-200"
                    : "border-border/80 bg-card text-muted-foreground hover:border-foreground/25 hover:bg-muted/50 hover:text-foreground",
                ].join(" ")}
              >
                <Tag aria-hidden="true" className="size-2.5" />
                <span>{tag}</span>
                {count > 0 && (
                  <span className="font-mono tabular-nums opacity-75">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Backup / Restore JSON */}
      <div className="mt-auto space-y-2 border-t border-border/70 pt-4">
        <p className="px-1 text-[11px] text-muted-foreground">
          Playlists and status are stored in this browser.
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportBackup}
            className="h-10 gap-1.5 px-2 text-xs sm:h-8"
          >
            <Download aria-hidden="true" className="size-3" />
            Export
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="h-10 gap-1.5 px-2 text-xs sm:h-8"
          >
            <Upload aria-hidden="true" className="size-3" />
            Import
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        aria-label="Import library JSON backup"
        onChange={handleImportFile}
      />

      {/* Sticky Header matching Studio */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="flex min-h-11 items-center gap-2 rounded-md text-left transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-foreground text-background">
                <AudioLines aria-hidden="true" className="size-4" />
              </span>
              <div className="leading-tight">
                <span className="block text-sm font-semibold tracking-tight">
                  Verbatim
                </span>
                <span className="hidden text-[11px] text-muted-foreground sm:block">
                  English shadowing studio
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/"
              aria-label="Back to Studio"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8"
            >
              <Columns2 aria-hidden="true" className="size-3.5" />
              <span className="hidden sm:inline">Studio</span>
            </Link>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open collections sidebar"
              className="h-10 gap-1.5 px-2.5 lg:hidden"
            >
              <Menu aria-hidden="true" className="size-3.5" />
              <span className="hidden sm:inline">Collections</span>
              <span className="sm:hidden">Lists</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => {
                setFormDialogMode("create");
                setFormDialogOpen(true);
              }}
              aria-label="Create new playlist"
              className="size-10 px-0 sm:h-8 sm:w-auto sm:gap-1.5 sm:px-2.5"
            >
              <Plus aria-hidden="true" className="size-3.5" />
              <span className="hidden sm:inline">New playlist</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
              aria-label="Toggle light or dark theme"
              title="Toggle theme"
              className="size-10 sm:size-8"
            >
              {mounted && resolvedTheme === "dark" ? (
                <Sun aria-hidden="true" className="size-4" />
              ) : (
                <Moon aria-hidden="true" className="size-4" />
              )}
            </Button>
          </div>
        </div>
      </header>

      {/* Main 2-column Layout */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 gap-6 px-4 py-5 sm:px-6 lg:gap-8">
        {/* Desktop Sidebar Rail */}
        <aside
          aria-label="Library collections"
          className="hidden lg:sticky lg:top-[76px] lg:block lg:h-[calc(100vh-96px)] lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:pr-1"
        >
          {sidebarContent}
        </aside>

        {/* Right Content Area */}
        <main className="min-w-0 flex-1 space-y-5 pb-12">
          {/* Collection Title & Actions */}
          <div className="flex flex-col gap-3 border-b border-border/70 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                  {headerMeta.title}
                </h1>
                <Badge
                  variant="secondary"
                  className="font-mono text-[11px] tabular-nums"
                >
                  {headerMeta.count}
                </Badge>
              </div>
              <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {headerMeta.description}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {queueStartHref && (
                <Link
                  href={queueStartHref}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-foreground px-3.5 text-xs font-medium text-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:px-3"
                >
                  <Play aria-hidden="true" className="size-3.5" />
                  <span>Start queue</span>
                </Link>
              )}

              {viewType === "playlist" && activePlaylist && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setAddVideosSearch("");
                      setAddVideosOpen(true);
                    }}
                    className="h-10 gap-1.5 px-3 sm:h-8 sm:px-2.5"
                  >
                    <Plus aria-hidden="true" className="size-3.5" />
                    Add videos
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setFormDialogMode("edit");
                      setFormDialogOpen(true);
                    }}
                    className="h-10 gap-1.5 px-3 sm:h-8 sm:px-2.5"
                  >
                    <Pencil aria-hidden="true" className="size-3.5" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setDeleteDialogOpen(true)}
                    className="h-10 gap-1.5 px-3 text-destructive hover:bg-destructive/10 hover:text-destructive sm:h-8 sm:px-2.5"
                  >
                    <Trash2 aria-hidden="true" className="size-3.5" />
                    Delete
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Backend history error notice (non-blocking) */}
          {historyError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0"
                />
                <span>
                  Cached backend history could not be loaded: {historyError}.
                  Starter packs and local playlists are still available.
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={loadHistory}
                className="h-9 shrink-0 gap-1 border-destructive/30 bg-background text-foreground hover:bg-muted sm:h-7"
              >
                <RefreshCw aria-hidden="true" className="size-3" />
                Retry
              </Button>
            </div>
          )}

          {viewType === "saved" ? (
            /* Saved Lines Full-Width View */
            <div className="space-y-4">
              {savedLines.length > 0 && (
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      value={savedSearch}
                      onChange={(e) => setSavedSearch(e.target.value)}
                      placeholder="Search saved lines by text, video, or timestamp..."
                      aria-label="Search saved lines"
                      className="h-11 pr-9 pl-9 text-xs sm:h-9"
                    />
                    {savedSearch && (
                      <button
                        type="button"
                        onClick={() => setSavedSearch("")}
                        aria-label="Clear saved line search"
                        className="absolute top-1/2 right-1.5 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground sm:size-6"
                      >
                        <X aria-hidden="true" className="size-3.5" />
                      </button>
                    )}
                  </div>

                  {savedVideoOptions.length > 1 && (
                    <Select
                      value={savedVideoFilter}
                      onValueChange={(val) => setSavedVideoFilter(val ?? "all")}
                    >
                      <SelectTrigger
                        aria-label="Filter saved lines by video"
                        className="h-11 w-full text-xs sm:h-9 sm:w-64"
                      >
                        <SelectValue placeholder="All videos" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">
                          All videos ({savedLines.length})
                        </SelectItem>
                        {savedVideoOptions.map((opt) => (
                          <SelectItem key={opt.id} value={opt.id}>
                            <span className="line-clamp-1">{opt.title}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              )}

              {savedLines.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border/80 bg-card px-6 py-14 text-center">
                  <Bookmark
                    aria-hidden="true"
                    className="mx-auto size-6 text-muted-foreground"
                  />
                  <h2 className="mt-3 text-sm font-medium text-foreground">
                    No saved lines yet
                  </h2>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                    While shadowing in Studio, click the bookmark icon on any
                    difficult sentence to collect it here.
                  </p>
                  <Link
                    href="/"
                    className="mt-4 inline-flex h-10 items-center justify-center rounded-lg border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted sm:h-8"
                  >
                    Open Studio
                  </Link>
                </div>
              ) : filteredSavedLines.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border/80 bg-card px-6 py-12 text-center">
                  <p className="text-xs text-muted-foreground">
                    No saved lines match your search.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSavedSearch("");
                      setSavedVideoFilter("all");
                    }}
                    className="mt-3 h-10 px-3 text-xs sm:h-8"
                  >
                    Reset filter
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {filteredSavedLines.map((item) => (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-border/80 bg-card p-4"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span className="truncate font-medium text-foreground/85">
                            {item.video_title}
                          </span>
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground tabular-nums">
                            {item.timestamp}
                          </span>
                        </div>
                        <p className="text-sm leading-relaxed text-foreground">
                          {item.text}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {item.channel}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                        <Link
                          href={buildStudioHref(item.video_id, {
                            startSeconds: item.start,
                          })}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border/80 bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8"
                        >
                          <ExternalLink aria-hidden="true" className="size-3" />
                          Jump in Studio
                        </Link>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleCopyLine(item)}
                            className="h-10 gap-1.5 px-2.5 text-xs sm:h-8"
                          >
                            <Copy aria-hidden="true" className="size-3" />
                            Copy
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleDeleteSavedLine(item.id)}
                            aria-label={`Remove saved line at ${item.timestamp}`}
                            className="size-10 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:size-8"
                          >
                            <Trash2 aria-hidden="true" className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Videos Collection View */
            <div className="space-y-4">
              {/* Unified Search + Filters Button + View Toggle */}
              <div className="space-y-2.5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search title, channel, tag, or note..."
                      aria-label="Search videos in library"
                      className="h-11 pr-9 pl-9 text-xs sm:h-9"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                        className="absolute top-1/2 right-1.5 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground sm:size-6"
                      >
                        <X aria-hidden="true" className="size-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant={sheetFilterCount > 0 ? "secondary" : "outline"}
                      size="sm"
                      onClick={() => setFiltersOpen(true)}
                      aria-label={
                        sheetFilterCount > 0
                          ? `Open filters and sort (${sheetFilterCount} active)`
                          : "Open filters and sort"
                      }
                      className={[
                        "h-11 flex-1 gap-1.5 px-3 text-xs sm:h-9 sm:flex-none",
                        sheetFilterCount > 0
                          ? "border-amber-600/45 bg-amber-500/12 text-amber-900 hover:bg-amber-500/20 dark:border-amber-400/45 dark:bg-amber-400/15 dark:text-amber-200 dark:hover:bg-amber-400/25"
                          : "",
                      ].join(" ")}
                    >
                      <SlidersHorizontal
                        aria-hidden="true"
                        className="size-3.5"
                      />
                      <span>Filters</span>
                      {sheetFilterCount > 0 && (
                        <span className="font-mono text-[11px] tabular-nums">
                          ({sheetFilterCount})
                        </span>
                      )}
                    </Button>

                    <div
                      role="group"
                      aria-label="Layout view"
                      className="inline-flex shrink-0 rounded-lg border border-border/80 bg-card p-0.5"
                    >
                      <button
                        type="button"
                        aria-label="Grid view"
                        aria-pressed={layoutView === "grid"}
                        onClick={() => handleSetLayoutView("grid")}
                        className={[
                          "inline-flex size-10 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-8",
                          layoutView === "grid"
                            ? "bg-muted text-foreground"
                            : "text-muted-foreground hover:text-foreground",
                        ].join(" ")}
                      >
                        <LayoutGrid aria-hidden="true" className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="List view"
                        aria-pressed={layoutView === "list"}
                        onClick={() => handleSetLayoutView("list")}
                        className={[
                          "inline-flex size-10 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-8",
                          layoutView === "list"
                            ? "bg-muted text-foreground"
                            : "text-muted-foreground hover:text-foreground",
                        ].join(" ")}
                      >
                        <List aria-hidden="true" className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Active Filter Chips (only shown when a filter or custom sort is active) */}
                {activeFilterChips.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeFilterChips.map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={chip.onClear}
                        aria-label={`Remove filter ${chip.label}`}
                        className="inline-flex min-h-9 items-center gap-1 rounded-md border border-amber-600/35 bg-amber-500/10 px-2 text-[11px] font-medium text-amber-900 transition-colors hover:bg-amber-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-amber-400/35 dark:bg-amber-400/12 dark:text-amber-200 dark:hover:bg-amber-400/20 sm:min-h-7"
                      >
                        <span>{chip.label}</span>
                        <X aria-hidden="true" className="size-3" />
                      </button>
                    ))}
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={resetFilters}
                      className="h-9 px-2 text-[11px] text-muted-foreground hover:text-foreground sm:h-7"
                    >
                      Reset all
                    </Button>
                    <span className="ml-auto hidden font-mono text-[11px] text-muted-foreground tabular-nums sm:inline">
                      {filteredVideos.length} shown
                    </span>
                  </div>
                )}
              </div>

              {/* Loading Skeleton (only when no local items yet) */}
              {historyLoading && baseVideos.length === 0 ? (
                <div
                  aria-busy="true"
                  aria-label="Loading library videos"
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
                >
                  {[0, 1, 2, 3, 4, 5].map((idx) => (
                    <div
                      key={idx}
                      className="overflow-hidden rounded-xl border border-border/70 bg-card"
                    >
                      <div className="aspect-video w-full bg-muted" />
                      <div className="space-y-2 p-3">
                        <div className="h-4 w-4/5 rounded bg-muted" />
                        <div className="h-3 w-1/2 rounded bg-muted" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : viewType === "playlist" && !activePlaylist ? (
                <div className="rounded-xl border border-dashed border-border/80 bg-card px-6 py-14 text-center">
                  <ListMusic
                    aria-hidden="true"
                    className="mx-auto size-6 text-muted-foreground"
                  />
                  <h2 className="mt-3 text-sm font-medium text-foreground">
                    Playlist not found
                  </h2>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
                    Go back to All videos or create a new playlist.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigateView("all")}
                    className="mt-4 h-10 px-4 text-xs sm:h-8"
                  >
                    View all videos
                  </Button>
                </div>
              ) : baseVideos.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border/80 bg-card px-6 py-14 text-center">
                  <ListMusic
                    aria-hidden="true"
                    className="mx-auto size-6 text-muted-foreground"
                  />
                  <h2 className="mt-3 text-sm font-medium text-foreground">
                    {viewType === "playlist"
                      ? "This playlist has no videos yet"
                      : viewType === "tag"
                        ? `No videos tagged "${viewId}"`
                        : "No videos in your library yet"}
                  </h2>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                    {viewType === "playlist"
                      ? "Add videos from your cached history and starter packs, or save any video from Studio."
                      : viewType === "tag"
                        ? "Assign this tag to any video inside the History drawer in Studio."
                        : "Extract a YouTube video in Studio and it will appear here automatically."}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {viewType === "playlist" && activePlaylist && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setAddVideosSearch("");
                          setAddVideosOpen(true);
                        }}
                        className="h-10 gap-1.5 px-4 text-xs sm:h-8"
                      >
                        <Plus aria-hidden="true" className="size-3.5" />
                        Add videos
                      </Button>
                    )}
                    <Link
                      href="/"
                      className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted sm:h-8"
                    >
                      Open Studio
                    </Link>
                  </div>
                </div>
              ) : filteredVideos.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border/80 bg-card px-6 py-12 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No videos match these filters
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Try widening the WPM range, duration, or search text.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetFilters}
                    className="mt-4 h-10 px-4 text-xs sm:h-8"
                  >
                    Reset filters
                  </Button>
                </div>
              ) : layoutView === "grid" ? (
                /* Grid Cards View */
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {displayedVideos.map((video, index) => {
                    const isManual = video.source_type === "manual";
                    const isWhisper = video.source_type === "whisper_ai";
                    const pace = getWpmPace(video.estimated_wpm);
                    const status = getVideoPracticeStatus(
                      videoProgress,
                      video.video_id
                    );
                    const itemTags = historyTags[video.video_id] ?? [];
                    const assignedPlaylists = getPlaylistsContainingVideo(
                      playlists,
                      video.video_id
                    );
                    const href = buildStudioHref(video.video_id, {
                      playlistId:
                        viewType === "playlist" ? activePlaylist?.id : undefined,
                      categoryId:
                        viewType === "category" ? activeCategory?.id : undefined,
                    });

                    return (
                      <article
                        key={video.video_id}
                        className="flex flex-col overflow-hidden rounded-xl border border-border/80 bg-card transition-colors hover:border-foreground/25"
                      >
                        <Link
                          href={href}
                          className="group relative block aspect-video w-full overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={video.thumbnail_url}
                            alt={video.title}
                            width={320}
                            height={180}
                            loading="lazy"
                            className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                          <span className="absolute right-1.5 bottom-1.5 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white tabular-nums">
                            {formatDuration(video.duration_seconds)}
                          </span>
                          {status !== "new" && (
                            <span
                              className={[
                                "absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium",
                                status === "done"
                                  ? "bg-emerald-900/90 text-emerald-100"
                                  : "bg-amber-900/90 text-amber-100",
                              ].join(" ")}
                            >
                              {status === "done" ? (
                                <CheckCircle2
                                  aria-hidden="true"
                                  className="size-2.5"
                                />
                              ) : (
                                <Clock aria-hidden="true" className="size-2.5" />
                              )}
                              {formatStatusLabel(status)}
                            </span>
                          )}
                        </Link>

                        <div className="flex flex-1 flex-col gap-2 p-3">
                          <div className="space-y-1">
                            <Link
                              href={href}
                              className="line-clamp-2 text-sm leading-snug font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {video.title}
                            </Link>
                            <p className="truncate text-xs text-muted-foreground">
                              {video.channel}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                            <Badge
                              variant="outline"
                              className={
                                isManual || isWhisper
                                  ? "h-5 border-foreground/20 bg-muted/60 px-1.5 text-[10px] text-foreground"
                                  : "h-5 border-amber-500/35 bg-amber-500/10 px-1.5 text-[10px] text-amber-800 dark:text-amber-300"
                              }
                            >
                              {isManual ? (
                                <ShieldCheck
                                  aria-hidden="true"
                                  className="size-2.5"
                                />
                              ) : isWhisper ? (
                                <Cpu aria-hidden="true" className="size-2.5" />
                              ) : (
                                <Captions
                                  aria-hidden="true"
                                  className="size-2.5"
                                />
                              )}
                              {isManual
                                ? "Manual"
                                : isWhisper
                                  ? "Whisper"
                                  : "Auto"}
                            </Badge>

                            <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                              <Gauge aria-hidden="true" className="size-3" />
                              {video.estimated_wpm} WPM
                            </span>
                            <span className="text-[10px] opacity-80">
                              ({pace.shortLabel})
                            </span>
                          </div>

                          {video.focus_note && (
                            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                              {video.focus_note}
                            </p>
                          )}

                          {itemTags.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {itemTags.slice(0, 3).map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded border border-border/70 bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium text-foreground/85"
                                >
                                  {tag}
                                </span>
                              ))}
                              {itemTags.length > 3 && (
                                <span className="px-1 text-[10px] text-muted-foreground">
                                  +{itemTags.length - 3}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="mt-auto flex items-center justify-between gap-1.5 border-t border-border/60 pt-2.5">
                            <Button
                              type="button"
                              variant={
                                assignedPlaylists.length > 0
                                  ? "secondary"
                                  : "outline"
                              }
                              size="xs"
                              onClick={() => openPickerForVideo(video)}
                              className="h-9 gap-1 px-2.5 text-[11px] sm:h-7 sm:px-2"
                            >
                              <ListMusic aria-hidden="true" className="size-3" />
                              <span>
                                {assignedPlaylists.length > 0
                                  ? `Saved (${assignedPlaylists.length})`
                                  : "Playlist"}
                              </span>
                            </Button>

                            <div className="flex items-center gap-1">
                              {canReorder && (
                                <>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    disabled={index === 0}
                                    onClick={() =>
                                      handleMoveInActivePlaylist(index, -1)
                                    }
                                    aria-label={`Move ${video.title} up`}
                                    className="size-9 sm:size-7"
                                  >
                                    <ArrowUp
                                      aria-hidden="true"
                                      className="size-3.5"
                                    />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    disabled={
                                      index === displayedVideos.length - 1 &&
                                      displayedVideos.length ===
                                        filteredVideos.length
                                    }
                                    onClick={() =>
                                      handleMoveInActivePlaylist(index, 1)
                                    }
                                    aria-label={`Move ${video.title} down`}
                                    className="size-9 sm:size-7"
                                  >
                                    <ArrowDown
                                      aria-hidden="true"
                                      className="size-3.5"
                                    />
                                  </Button>
                                </>
                              )}
                              {viewType === "playlist" && activePlaylist ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() =>
                                    handleRemoveFromActivePlaylist(
                                      video.video_id,
                                      video.title
                                    )
                                  }
                                  aria-label={`Remove ${video.title} from playlist`}
                                  className="size-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:size-7"
                                >
                                  <Trash2
                                    aria-hidden="true"
                                    className="size-3.5"
                                  />
                                </Button>
                              ) : (
                                <Link
                                  href={href}
                                  className="inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-7 sm:px-2"
                                >
                                  <Play aria-hidden="true" className="size-3" />
                                  <span>Shadow</span>
                                </Link>
                              )}
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                /* Compact List View (great for 50-100+ items) */
                <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/80 bg-card">
                  {displayedVideos.map((video, index) => {
                    const isManual = video.source_type === "manual";
                    const isWhisper = video.source_type === "whisper_ai";
                    const status = getVideoPracticeStatus(
                      videoProgress,
                      video.video_id
                    );
                    const assignedPlaylists = getPlaylistsContainingVideo(
                      playlists,
                      video.video_id
                    );
                    const href = buildStudioHref(video.video_id, {
                      playlistId:
                        viewType === "playlist" ? activePlaylist?.id : undefined,
                      categoryId:
                        viewType === "category" ? activeCategory?.id : undefined,
                    });

                    return (
                      <div
                        key={video.video_id}
                        className="flex flex-col gap-2.5 p-3 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:gap-3.5"
                      >
                        <Link
                          href={href}
                          className="flex min-w-0 flex-1 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-muted sm:w-28">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={video.thumbnail_url}
                              alt={video.title}
                              width={160}
                              height={90}
                              loading="lazy"
                              className="size-full object-cover"
                            />
                            <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 py-0.5 font-mono text-[9px] text-white tabular-nums">
                              {formatDuration(video.duration_seconds)}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="line-clamp-2 text-xs leading-snug font-medium text-foreground sm:line-clamp-1 sm:text-sm">
                              {video.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                              <span className="truncate font-medium text-foreground/80">
                                {video.channel}
                              </span>
                              <Badge
                                variant="outline"
                                className={
                                  isManual || isWhisper
                                    ? "h-4 border-foreground/20 bg-muted/60 px-1.5 text-[10px] text-foreground"
                                    : "h-4 border-amber-500/35 bg-amber-500/10 px-1.5 text-[10px] text-amber-800 dark:text-amber-300"
                                }
                              >
                                {isManual
                                  ? "Manual"
                                  : isWhisper
                                    ? "Whisper"
                                    : "Auto"}
                              </Badge>
                              <span className="font-mono tabular-nums">
                                {video.estimated_wpm} WPM
                              </span>
                              {status !== "new" && (
                                <span
                                  className={
                                    status === "done"
                                      ? "font-medium text-emerald-700 dark:text-emerald-400"
                                      : "font-medium text-amber-800 dark:text-amber-300"
                                  }
                                >
                                  {formatStatusLabel(status)}
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>

                        <div className="flex shrink-0 items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant={
                              assignedPlaylists.length > 0
                                ? "secondary"
                                : "outline"
                            }
                            size="xs"
                            onClick={() => openPickerForVideo(video)}
                            className="h-9 gap-1 px-2.5 text-[11px] sm:h-7 sm:px-2"
                          >
                            <ListMusic aria-hidden="true" className="size-3" />
                            <span>
                              {assignedPlaylists.length > 0
                                ? `Saved (${assignedPlaylists.length})`
                                : "Playlist"}
                            </span>
                          </Button>

                          {canReorder && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                disabled={index === 0}
                                onClick={() =>
                                  handleMoveInActivePlaylist(index, -1)
                                }
                                aria-label={`Move ${video.title} up`}
                                className="size-9 sm:size-7"
                              >
                                <ArrowUp
                                  aria-hidden="true"
                                  className="size-3.5"
                                />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                disabled={
                                  index === displayedVideos.length - 1 &&
                                  displayedVideos.length ===
                                    filteredVideos.length
                                }
                                onClick={() =>
                                  handleMoveInActivePlaylist(index, 1)
                                }
                                aria-label={`Move ${video.title} down`}
                                className="size-9 sm:size-7"
                              >
                                <ArrowDown
                                  aria-hidden="true"
                                  className="size-3.5"
                                />
                              </Button>
                            </>
                          )}

                          {viewType === "playlist" && activePlaylist ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              onClick={() =>
                                handleRemoveFromActivePlaylist(
                                  video.video_id,
                                  video.title
                                )
                              }
                              aria-label={`Remove ${video.title} from playlist`}
                              className="size-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:size-7"
                            >
                              <Trash2 aria-hidden="true" className="size-3.5" />
                            </Button>
                          ) : (
                            <Link
                              href={href}
                              className="inline-flex h-9 items-center gap-1 rounded-md border border-border/80 bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted sm:h-7"
                            >
                              <Play aria-hidden="true" className="size-3" />
                              <span>Shadow</span>
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pagination / Load More */}
              {filteredVideos.length > displayedVideos.length && (
                <div className="flex flex-col items-center justify-center gap-2 pt-3">
                  <p className="font-mono text-xs text-muted-foreground tabular-nums">
                    Showing {displayedVideos.length} of {filteredVideos.length}{" "}
                    videos
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setPaginationState({
                        key: paginationKey,
                        count: visibleCount + PAGE_SIZE,
                      })
                    }
                    className="h-11 px-5 text-xs sm:h-9"
                  >
                    Load{" "}
                    {Math.min(
                      PAGE_SIZE,
                      filteredVideos.length - displayedVideos.length
                    )}{" "}
                    more
                  </Button>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Collections Drawer */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          className="flex h-full w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-xs"
        >
          <SheetHeader className="shrink-0 border-b border-border/80 px-4 py-4">
            <SheetTitle>Collections</SheetTitle>
            <SheetDescription>
              Switch between categories, playlists, tags, and saved lines.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            {sidebarContent}
          </div>
        </SheetContent>
      </Sheet>

      {/* Create / Edit Playlist Modal */}
      <PlaylistFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        mode={formDialogMode}
        initialName={
          formDialogMode === "edit" ? activePlaylist?.name ?? "" : ""
        }
        initialDescription={
          formDialogMode === "edit" ? activePlaylist?.description ?? "" : ""
        }
        onSubmit={handleCreatePlaylistSubmit}
      />

      {/* Delete Playlist Confirmation Modal */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete playlist?</DialogTitle>
            <DialogDescription>
              {activePlaylist
                ? `This removes "${activePlaylist.name}" from your browser. Your cached transcripts and starter videos will stay safe.`
                : "This removes the playlist from your browser."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              className="h-11 px-4 sm:h-9 sm:px-3"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteActivePlaylist}
              className="h-11 px-4 sm:h-9 sm:px-3"
            >
              Delete playlist
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Save to Playlist / Status Drawer */}
      <PlaylistPickerSheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        video={pickerVideo}
        playlists={playlists}
        status={
          pickerVideo
            ? getVideoPracticeStatus(videoProgress, pickerVideo.video_id)
            : "new"
        }
        onStatusChange={handleStatusChange}
        onToggleInPlaylist={handleToggleInPlaylist}
        onCreatePlaylistAndAdd={handleCreatePlaylistAndAdd}
      />

      {/* Add Existing Videos to Active Playlist Drawer */}
      <Sheet open={addVideosOpen} onOpenChange={setAddVideosOpen}>
        <SheetContent
          side="right"
          className="flex h-full w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
        >
          <SheetHeader className="shrink-0 border-b border-border/80 px-4 py-4">
            <SheetTitle>
              Add videos{activePlaylist ? ` to ${activePlaylist.name}` : ""}
            </SheetTitle>
            <SheetDescription>
              Pick from cached transcripts and curated starter packs.
            </SheetDescription>
            <div className="relative pt-2">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-[calc(50%+4px)] left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={addVideosSearch}
                onChange={(e) => setAddVideosSearch(e.target.value)}
                placeholder="Search available videos..."
                aria-label="Search videos to add"
                className="h-10 pl-8 text-xs sm:h-8"
              />
            </div>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 space-y-1.5">
            {candidateVideosForAdd.length === 0 ? (
              <p className="px-3 py-8 text-center text-xs text-muted-foreground">
                No matching videos found.
              </p>
            ) : (
              candidateVideosForAdd.map((video) => {
                const included = Boolean(
                  activePlaylist?.videos.some(
                    (item) => item.video_id === video.video_id
                  )
                );
                return (
                  <button
                    key={video.video_id}
                    type="button"
                    aria-pressed={included}
                    onClick={() => {
                      if (!activePlaylist) return;
                      handleToggleInPlaylist(
                        activePlaylist.id,
                        toPlaylistVideoItem(video)
                      );
                    }}
                    className={[
                      "flex min-h-14 w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      included
                        ? "border-amber-600/45 bg-amber-500/10 dark:border-amber-400/45 dark:bg-amber-400/12"
                        : "border-border/70 bg-card hover:border-foreground/25 hover:bg-muted/40",
                    ].join(" ")}
                  >
                    <div className="relative aspect-video w-20 shrink-0 overflow-hidden rounded bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={video.thumbnail_url}
                        alt={video.title}
                        width={160}
                        height={90}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="line-clamp-2 text-xs leading-snug font-medium text-foreground">
                        {video.title}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {video.channel} · {formatDuration(video.duration_seconds)}{" "}
                        · {video.estimated_wpm} WPM
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className={[
                        "inline-flex size-6 shrink-0 items-center justify-center rounded-md border",
                        included
                          ? "border-amber-700 bg-amber-700 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-neutral-950"
                          : "border-border/80 bg-background text-transparent",
                      ].join(" ")}
                    >
                      <Check className="size-3.5" />
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Unified Filters & Sort Sheet */}
      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <SheetContent
          side="right"
          className="flex h-full w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-sm"
        >
          <SheetHeader className="shrink-0 border-b border-border/80 px-4 py-4">
            <div className="flex items-center gap-2 pr-8">
              <SlidersHorizontal
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              <SheetTitle>Filters &amp; sort</SheetTitle>
            </div>
            <SheetDescription>
              Narrow down videos by caption source, speaking speed, duration,
              or practice status.
            </SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4">
            {/* Sort */}
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-muted-foreground">
                Sort by
              </h3>
              <div
                role="group"
                aria-label="Sort videos"
                className="flex flex-wrap gap-1.5"
              >
                {(
                  [
                    {
                      value: "newest",
                      label:
                        viewType === "playlist" ? "Playlist order" : "Newest",
                    },
                    { value: "wpm_asc", label: "WPM: Low to high" },
                    { value: "wpm_desc", label: "WPM: High to low" },
                    { value: "duration_asc", label: "Shortest" },
                    { value: "duration_desc", label: "Longest" },
                    { value: "title_asc", label: "Title A to Z" },
                  ] as Array<{ value: SortOption; label: string }>
                ).map((opt) => {
                  const selected = sortOption === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSortOption(opt.value)}
                      className={[
                        "inline-flex min-h-10 items-center rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8 sm:px-2.5",
                        selected
                          ? "border-amber-600/45 bg-amber-500/12 text-amber-900 dark:border-amber-400/45 dark:bg-amber-400/15 dark:text-amber-200"
                          : "border-border/80 bg-card text-muted-foreground hover:border-foreground/25 hover:bg-muted/50 hover:text-foreground",
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Source */}
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-muted-foreground">
                Caption source
              </h3>
              <div
                role="group"
                aria-label="Filter by caption source"
                className="flex flex-wrap gap-1.5"
              >
                {(
                  [
                    { value: "all", label: "All sources" },
                    { value: "manual", label: "Manual" },
                    { value: "auto_generated", label: "Auto caption" },
                    { value: "whisper_ai", label: "Local Whisper" },
                  ] as Array<{ value: SourceFilter; label: string }>
                ).map((opt) => {
                  const selected = sourceFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSourceFilter(opt.value)}
                      className={[
                        "inline-flex min-h-10 items-center rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8 sm:px-2.5",
                        selected
                          ? "border-amber-600/45 bg-amber-500/12 text-amber-900 dark:border-amber-400/45 dark:bg-amber-400/15 dark:text-amber-200"
                          : "border-border/80 bg-card text-muted-foreground hover:border-foreground/25 hover:bg-muted/50 hover:text-foreground",
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pace */}
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-muted-foreground">
                Speaking pace (WPM)
              </h3>
              <div
                role="group"
                aria-label="Filter by speaking pace"
                className="flex flex-wrap gap-1.5"
              >
                {(
                  [
                    { value: "all", label: "All speeds" },
                    { value: "slow", label: "Slow (<150)" },
                    { value: "medium", label: "Medium (150 to 185)" },
                    { value: "fast", label: "Fast (>185)" },
                  ] as Array<{ value: PaceFilter; label: string }>
                ).map((opt) => {
                  const selected = paceFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setPaceFilter(opt.value)}
                      className={[
                        "inline-flex min-h-10 items-center rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8 sm:px-2.5",
                        selected
                          ? "border-amber-600/45 bg-amber-500/12 text-amber-900 dark:border-amber-400/45 dark:bg-amber-400/15 dark:text-amber-200"
                          : "border-border/80 bg-card text-muted-foreground hover:border-foreground/25 hover:bg-muted/50 hover:text-foreground",
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Duration */}
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-muted-foreground">
                Duration
              </h3>
              <div
                role="group"
                aria-label="Filter by duration"
                className="flex flex-wrap gap-1.5"
              >
                {(
                  [
                    { value: "all", label: "Any duration" },
                    { value: "short", label: "Under 5 min" },
                    { value: "medium", label: "5 to 15 min" },
                    { value: "long", label: "Over 15 min" },
                  ] as Array<{ value: DurationFilter; label: string }>
                ).map((opt) => {
                  const selected = durationFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDurationFilter(opt.value)}
                      className={[
                        "inline-flex min-h-10 items-center rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8 sm:px-2.5",
                        selected
                          ? "border-amber-600/45 bg-amber-500/12 text-amber-900 dark:border-amber-400/45 dark:bg-amber-400/15 dark:text-amber-200"
                          : "border-border/80 bg-card text-muted-foreground hover:border-foreground/25 hover:bg-muted/50 hover:text-foreground",
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Practice Status */}
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-muted-foreground">
                Practice status
              </h3>
              <div
                role="group"
                aria-label="Filter by practice status"
                className="flex flex-wrap gap-1.5"
              >
                {(
                  [
                    { value: "all", label: "All status" },
                    { value: "new", label: "New" },
                    { value: "in_progress", label: "In progress" },
                    { value: "done", label: "Shadowed" },
                  ] as Array<{ value: StatusFilter; label: string }>
                ).map((opt) => {
                  const selected = statusFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setStatusFilter(opt.value)}
                      className={[
                        "inline-flex min-h-10 items-center rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8 sm:px-2.5",
                        selected
                          ? "border-amber-600/45 bg-amber-500/12 text-amber-900 dark:border-amber-400/45 dark:bg-amber-400/15 dark:text-amber-200"
                          : "border-border/80 bg-card text-muted-foreground hover:border-foreground/25 hover:bg-muted/50 hover:text-foreground",
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border/80 bg-background/95 p-4">
            <Button
              type="button"
              variant="outline"
              disabled={sheetFilterCount === 0 && !searchQuery.trim()}
              onClick={resetFilters}
              className="h-11 px-4 text-xs sm:h-9"
            >
              Reset all
            </Button>
            <Button
              type="button"
              onClick={() => setFiltersOpen(false)}
              className="h-11 flex-1 px-4 text-xs sm:h-9"
            >
              Show {filteredVideos.length}{" "}
              {filteredVideos.length === 1 ? "video" : "videos"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
