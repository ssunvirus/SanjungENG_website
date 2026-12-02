export function isProjectMediaKey(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^projects\/migration-[0-9TZ.-]+\/(?:images|videos)\/projects\/[a-z0-9-]+\/[a-zA-Z0-9_-]+\.(?:mp4|jpg|png|webp)$/.test(
      value,
    )
  );
}

export type ProjectVideoRecord = { key: string; posterKey?: string; caption: string };

export function parseProjectVideo(value: unknown): ProjectVideoRecord | undefined {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object") throw new Error("InvalidProject");
  const video = value as Record<string, unknown>;
  if (
    !isProjectMediaKey(video.key) ||
    !video.key.endsWith(".mp4") ||
    (video.posterKey !== undefined &&
      (!isProjectMediaKey(video.posterKey) || video.posterKey.endsWith(".mp4"))) ||
    typeof video.caption !== "string" ||
    video.caption.length > 300
  )
    throw new Error("InvalidProject");
  return {
    key: video.key,
    ...(typeof video.posterKey === "string" ? { posterKey: video.posterKey } : {}),
    caption: video.caption,
  };
}
