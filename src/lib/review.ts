"use client";

import { loadMedia } from "./media";
import type { ModCategory } from "./moderation";

export type ReviewResult = { status: "removed"; category: ModCategory; reason: string } | { status: "kept"; reason: string } | { status: "unavailable" };

/** A photo (data URL or URL) shrunk to a JPEG data URL for review. */
async function shrink(src: string, edge = 768): Promise<string | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.crossOrigin = "anonymous";
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = src;
    });
    const scale = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.7);
  } catch {
    return null;
  }
}

/** Three frames (start, middle, end) from a video saved on this device. */
async function videoFrames(id: string): Promise<string[]> {
  const blob = await loadMedia(id).catch(() => null);
  if (!blob) return [];
  const url = URL.createObjectURL(blob);
  try {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    await new Promise<void>((resolve, reject) => {
      v.onloadeddata = () => resolve();
      v.onerror = () => reject(new Error("video"));
    });
    const frames: string[] = [];
    for (const at of [0.1, 0.5, 0.9]) {
      v.currentTime = Math.max(0, (v.duration || 0) * at);
      await new Promise<void>((resolve) => (v.onseeked = () => resolve()));
      const scale = Math.min(1, 768 / Math.max(v.videoWidth, v.videoHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(v.videoWidth * scale));
      c.height = Math.max(1, Math.round(v.videoHeight * scale));
      c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
      frames.push(c.toDataURL("image/jpeg", 0.7));
    }
    return frames;
  } catch {
    return [];
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Sends a post's text, photos and video frames to the server review. */
export async function reviewPost(post: { caption?: string; image?: string; images?: string[]; videoId?: string }, kind: "report" | "post", reportedFor?: string): Promise<ReviewResult> {
  const photos = [post.image, ...(post.images ?? [])].filter((x): x is string => !!x).slice(0, 4);
  const images = [...(await Promise.all(photos.map((p) => shrink(p)))).filter((x): x is string => !!x), ...(post.videoId ? await videoFrames(post.videoId) : [])];
  try {
    const res = await fetch("/api/moderate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, reportedFor, text: post.caption ?? "", images }),
    });
    const data = (await res.json()) as ReviewResult;
    return data.status ? data : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}
