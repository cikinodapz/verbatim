"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  Clock,
  FolderPlus,
  ListMusic,
  Plus,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_PLAYLIST_NAME_LENGTH } from "@/lib/libraryStorage";
import { formatDuration } from "@/lib/format";
import type {
  PlaylistVideoItem,
  PracticeStatus,
  UserPlaylist,
} from "@/types/transcript";

export interface PlaylistPickerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  video: PlaylistVideoItem | null;
  playlists: UserPlaylist[];
  status: PracticeStatus;
  onStatusChange: (videoId: string, status: PracticeStatus) => void;
  onToggleInPlaylist: (playlistId: string, video: PlaylistVideoItem) => void;
  onCreatePlaylistAndAdd: (name: string, video: PlaylistVideoItem) => void;
}

const STATUS_OPTIONS: Array<{
  value: PracticeStatus;
  label: string;
  icon: React.ReactNode;
}> = [
  {
    value: "new",
    label: "New",
    icon: <Circle aria-hidden="true" className="size-3.5" />,
  },
  {
    value: "in_progress",
    label: "In progress",
    icon: <Clock aria-hidden="true" className="size-3.5" />,
  },
  {
    value: "done",
    label: "Shadowed",
    icon: <CheckCircle2 aria-hidden="true" className="size-3.5" />,
  },
];

export function PlaylistPickerSheet({
  open,
  onOpenChange,
  video,
  playlists,
  status,
  onStatusChange,
  onToggleInPlaylist,
  onCreatePlaylistAndAdd,
}: PlaylistPickerSheetProps) {
  const [newName, setNewName] = React.useState("");

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setNewName("");
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange]
  );

  const handleCreate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!video) return;
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreatePlaylistAndAdd(trimmed, video);
    setNewName("");
  };

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="right"
        className="flex h-full w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
      >
        <SheetHeader className="shrink-0 border-b border-border/80 px-4 py-4">
          <div className="flex items-center gap-2 pr-8">
            <ListMusic aria-hidden="true" className="size-4 text-muted-foreground" />
            <SheetTitle>Save to playlist</SheetTitle>
          </div>
          <SheetDescription>
            Add this video to custom playlists and track your shadowing progress.
          </SheetDescription>

          {video && (
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-border/70 bg-muted/35 p-2.5">
              <div className="relative aspect-video w-20 shrink-0 overflow-hidden rounded-md bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={video.thumbnail_url}
                  alt={video.title}
                  width={160}
                  height={90}
                  className="size-full object-cover"
                />
                <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 py-0.5 font-mono text-[9px] text-white tabular-nums">
                  {formatDuration(video.duration_seconds)}
                </span>
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="line-clamp-2 text-xs leading-snug font-medium text-foreground">
                  {video.title}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {video.channel}
                </p>
              </div>
            </div>
          )}
        </SheetHeader>

        {video && (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 space-y-5">
            {/* Practice Status */}
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-muted-foreground">
                Practice status
              </h3>
              <div
                role="group"
                aria-label="Practice status"
                className="grid grid-cols-3 gap-1.5"
              >
                {STATUS_OPTIONS.map((option) => {
                  const selected = status === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onStatusChange(video.video_id, option.value)}
                      className={[
                        "inline-flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-10 sm:flex-row sm:gap-1.5",
                        selected
                          ? "border-amber-600/45 bg-amber-500/12 text-amber-900 dark:border-amber-400/45 dark:bg-amber-400/15 dark:text-amber-200"
                          : "border-border/80 bg-card text-muted-foreground hover:border-foreground/25 hover:bg-muted/50 hover:text-foreground",
                      ].join(" ")}
                    >
                      {option.icon}
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Existing Playlists */}
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-muted-foreground">
                Your playlists ({playlists.length})
              </h3>

              {playlists.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/80 bg-muted/20 px-4 py-6 text-center">
                  <FolderPlus
                    aria-hidden="true"
                    className="mx-auto size-5 text-muted-foreground"
                  />
                  <p className="mt-2 text-xs text-muted-foreground">
                    No playlists yet. Create one below to save this video.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {playlists.map((pl) => {
                    const included = pl.videos.some(
                      (item) => item.video_id === video.video_id
                    );
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        aria-pressed={included}
                        onClick={() => onToggleInPlaylist(pl.id, video)}
                        className={[
                          "flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          included
                            ? "border-amber-600/45 bg-amber-500/10 text-foreground dark:border-amber-400/45 dark:bg-amber-400/12"
                            : "border-border/80 bg-card text-foreground hover:border-foreground/25 hover:bg-muted/40",
                        ].join(" ")}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium">{pl.name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            {pl.videos.length}{" "}
                            {pl.videos.length === 1 ? "video" : "videos"}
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
                  })}
                </div>
              )}
            </div>

            {/* Quick Create Playlist */}
            <form
              onSubmit={handleCreate}
              className="space-y-2 border-t border-border/70 pt-4"
            >
              <label
                htmlFor="quick-new-playlist-name"
                className="block text-xs font-medium text-muted-foreground"
              >
                Create new playlist and add
              </label>
              <div className="flex items-center gap-2">
                <Input
                  id="quick-new-playlist-name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={MAX_PLAYLIST_NAME_LENGTH}
                  placeholder="New playlist name"
                  className="h-11 flex-1 text-xs sm:h-9"
                />
                <Button
                  type="submit"
                  disabled={!newName.trim()}
                  className="h-11 shrink-0 gap-1.5 px-3 sm:h-9"
                >
                  <Plus aria-hidden="true" className="size-3.5" />
                  Create
                </Button>
              </div>
            </form>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
