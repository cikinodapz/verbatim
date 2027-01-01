"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MAX_PLAYLIST_DESC_LENGTH,
  MAX_PLAYLIST_NAME_LENGTH,
} from "@/lib/libraryStorage";

export interface PlaylistFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  initialName?: string;
  initialDescription?: string;
  onSubmit: (name: string, description: string) => void;
}

function PlaylistFormBody({
  mode,
  initialName,
  initialDescription,
  onClose,
  onSubmit,
}: {
  mode: "create" | "edit";
  initialName: string;
  initialDescription: string;
  onClose: () => void;
  onSubmit: (name: string, description: string) => void;
}) {
  const [name, setName] = React.useState(initialName);
  const [description, setDescription] = React.useState(initialDescription);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, []);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Playlist name is required.");
      inputRef.current?.focus();
      return;
    }
    onSubmit(trimmed, description.trim());
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div className="space-y-1.5">
        <label
          htmlFor="playlist-form-name"
          className="block text-xs font-medium text-foreground"
        >
          Playlist name
        </label>
        <Input
          ref={inputRef}
          id="playlist-form-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          maxLength={MAX_PLAYLIST_NAME_LENGTH}
          placeholder="e.g. System Design Prep"
          className="h-11 text-sm sm:h-9"
          aria-invalid={error ? true : undefined}
        />
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="playlist-form-description"
            className="block text-xs font-medium text-foreground"
          >
            Description (optional)
          </label>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {description.length}/{MAX_PLAYLIST_DESC_LENGTH}
          </span>
        </div>
        <Input
          id="playlist-form-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={MAX_PLAYLIST_DESC_LENGTH}
          placeholder="Short note about what you practice here"
          className="h-11 text-sm sm:h-9"
        />
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="h-11 px-4 sm:h-9 sm:px-3"
        >
          Cancel
        </Button>
        <Button type="submit" className="h-11 px-4 sm:h-9 sm:px-3">
          {mode === "create" ? "Create playlist" : "Save changes"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function PlaylistFormDialog({
  open,
  onOpenChange,
  mode,
  initialName = "",
  initialDescription = "",
  onSubmit,
}: PlaylistFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Create playlist" : "Edit playlist"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Group shadowing videos by topic, goal, or speaking speed."
              : "Update the name or short description for this playlist."}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <PlaylistFormBody
            key={`${mode}:${initialName}:${initialDescription}`}
            mode={mode}
            initialName={initialName}
            initialDescription={initialDescription}
            onClose={() => onOpenChange(false)}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
