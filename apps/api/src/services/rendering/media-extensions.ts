/**
 * Map provider MIME types to filesystem extensions for FFmpeg temp files
 * and storage object keys. FFmpeg demuxes more reliably with matching extensions.
 */
export function extensionForMime(
  mimeType: string,
  kind: "image" | "audio",
): string {
  const mime = mimeType.toLowerCase().split(";")[0]?.trim() ?? "";
  if (kind === "image") {
    if (mime === "image/jpeg" || mime === "image/jpg") return "jpg";
    if (mime === "image/webp") return "webp";
    if (mime === "image/gif") return "gif";
    return "png";
  }
  if (mime === "audio/mpeg" || mime === "audio/mp3") return "mp3";
  if (mime === "audio/mp4" || mime === "audio/aac" || mime === "audio/x-m4a") {
    return "m4a";
  }
  if (mime === "audio/ogg" || mime === "audio/opus") return "ogg";
  if (mime === "audio/webm") return "webm";
  if (
    mime === "audio/wav" ||
    mime === "audio/wave" ||
    mime === "audio/x-wav"
  ) {
    return "wav";
  }
  return "bin";
}
