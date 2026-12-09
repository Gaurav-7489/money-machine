"use client";

import Link from "next/link";
import { Bookmark, Heart, MessageCircle, MoreHorizontal, Quote, Repeat2, Send, SendHorizontal, Smile, SmilePlus, Sticker, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Avatar, MediaArt, TONES, VerifiedMark, type MediaKind } from "@/components/art";
import { LevelHeader, useLevelOf } from "@/components/level-badge";
import { useFeedback } from "@/components/feedback";
import { SampleTag, Sheet } from "@/components/ui";
import { formatCompact, timeAgo, uid } from "@/lib/format";
import { usePublishPost } from "@/lib/posts";
import { ABUSE_MESSAGE, findAbuse } from "@/lib/moderation";
import { ReportSheet } from "./report-sheet";
import { SAMPLE_COMMENTS, profileByHandle, type Tone } from "@/lib/sample-data";
import { useStore } from "@/lib/store";
import { GifPicker, GifView } from "./gifs";
import { QUICK_EMOJI } from "./composer";
import { VideoView } from "./video";

export interface FeedPost {
  id: string;
  authorHandle: string;
  authorName: string;
  authorTone: Tone;
  /** creator or business, used by the feed tabs */
  authorKind?: "creator" | "business";
  verified?: boolean;
  caption: string;
  tags: string[];
  createdAt: string;
  sample?: boolean;
  /** true for the signed-in user's own posts */
  mine?: boolean;
  media?: MediaKind;
  image?: string;
  images?: string[];
  videoId?: string;
  gif?: string;
  quoteOf?: string;
  tone: Tone;
  likes: number;
  comments: number;
  reposts?: number;
}

export const REACTIONS = ["❤️", "🔥", "😂", "😍", "👏", "💸", "🤯", "🙌"];

/** Caption with clickable #tags and @mentions. */
function RichText({ text }: { text: string }) {
  const parts = text.split(/([#@][\p{L}\p{N}_.]+)/gu);
  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
      {parts.map((p, i) =>
        p.startsWith("#") ? (
          <Link key={i} href={`/explore?q=${encodeURIComponent(p.slice(1))}`} className="font-medium text-brand-600 underline decoration-brand-300 underline-offset-2 hover:decoration-current">{p}</Link>
        ) : p.startsWith("@") && p.length > 1 ? (
          <Link key={i} href={`/u/${p.slice(1)}`} className="font-medium text-brand-600 underline decoration-brand-300 underline-offset-2 hover:decoration-current">{p}</Link>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </p>
  );
}

function Photos({ list, alt }: { list: string[]; alt: string }) {
  if (list.length === 1)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={list[0]} alt={alt} className="max-h-[560px] w-full bg-canvas object-cover" />;
  return (
    <div className="grid grid-cols-2 gap-0.5 overflow-hidden">
      {list.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={src} alt={`${alt} (${i + 1} of ${list.length})`} className={`w-full object-cover ${list.length === 3 && i === 0 ? "row-span-2 h-full" : "aspect-square"}`} />
      ))}
    </div>
  );
}

function Stat({ onClick, pressed, label, count, icon, activeCls = "", title }: { onClick: () => void; pressed?: boolean; label: string; count?: number; icon: React.ReactNode; activeCls?: string; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      title={title ?? label}
      className={`press flex h-9 items-center gap-1.5 text-sm font-medium transition-colors ${pressed ? activeCls : "text-ink"}`}
    >
      {icon}
      <span className="sr-only">{label}</span>
      {count !== undefined && count > 0 && <span className="tabular-nums" aria-hidden="true">{formatCompact(count)}</span>}
    </button>
  );
}

/** Small embedded card for a quoted post. */
export function QuotedPost({ post }: { post: FeedPost | undefined }) {
  if (!post) return <p className="mt-2 rounded-xl border border-line px-3 py-2 text-sm text-muted">This post isn&apos;t available.</p>;
  return (
    <Link href={`/home#${post.id}`} className="mt-2 block rounded-2xl border border-line bg-canvas p-3 transition-colors hover:border-brand-300">
      <p className="flex items-center gap-1.5 text-[13px]">
        <Avatar name={post.authorName} tone={post.authorTone} size="xs" square={post.authorKind === "business"} />
        <span className="font-semibold">{post.authorName}</span>
        <span className="text-muted">@{post.authorHandle}</span>
      </p>
      <p className="mt-1 line-clamp-3 text-sm">{post.caption || (post.gif ? "GIF" : "Photo")}</p>
    </Link>
  );
}

export function PostCard({ post, quoted }: { post: FeedPost; quoted?: FeedPost }) {
  const { liked, saved, reposts, comments, likedComments, reactions, session, toggle, update } = useStore();
  const levelOf = useLevelOf();
  const authorLevel = levelOf(post.authorHandle);
  const { toast, confirm } = useFeedback();
  const publish = usePublishPost();
  const [showComments, setShowComments] = useState(false);
  const [draft, setDraft] = useState("");
  const [draftGif, setDraftGif] = useState<string | undefined>();
  const [gifOpen, setGifOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [reactOpen, setReactOpen] = useState(false);
  const [repostMenu, setRepostMenu] = useState(false);
  const [quoting, setQuoting] = useState(false);
  const [quoteText, setQuoteText] = useState("");
  const [reporting, setReporting] = useState(false);
  const isLiked = liked.includes(post.id);
  const isSaved = saved.includes(post.id);
  const isReposted = reposts.includes(post.id);
  const myReaction = reactions[post.id];
  const allComments = [...SAMPLE_COMMENTS.filter((c) => c.postId === post.id), ...comments.filter((c) => c.postId === post.id)].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const mineCount = comments.filter((c) => c.postId === post.id).length;
  const likeCount = post.likes + (isLiked ? 1 : 0);
  const commentCount = post.comments + mineCount;
  const repostCount = (post.reposts ?? 0) + (isReposted ? 1 : 0);
  const authorHref = post.mine ? "/profile" : `/u/${post.authorHandle}`;
  const photos = [post.image, ...(post.images ?? [])].filter(Boolean) as string[];
  const commentLikes = (c: { id: string; likes?: number }) => (c.likes ?? 0) + (likedComments.includes(c.id) ? 1 : 0);
  // Closed: only the most-liked comment shows. Tap the comment button to see them all and write one.
  const topComment = [...allComments].sort((a, b) => commentLikes(b) - commentLikes(a) || b.createdAt.localeCompare(a.createdAt))[0];
  const visibleComments = showComments ? allComments : topComment && commentLikes(topComment) > 0 ? [topComment] : [];
  const textCard = photos.length === 0 && !post.videoId && !post.gif && !post.media && !post.quoteOf && !!post.caption && post.caption.length <= 140;

  async function share() {
    const url = `${window.location.origin}/home#${post.id}`;
    try {
      if (navigator.share) await navigator.share({ title: "Money Machine", text: post.caption, url });
      else {
        await navigator.clipboard.writeText(url);
        toast("Link copied. Paste it anywhere to share.");
      }
    } catch {
      /* user cancelled */
    }
  }

  function repost() {
    setRepostMenu(false);
    toggle("reposts", post.id);
    toast(isReposted ? "Repost removed" : "Reposted to your profile!", isReposted ? "info" : "success");
  }

  function react(e: string) {
    setReactOpen(false);
    update((s) => {
      const next = { ...s.reactions };
      if (next[post.id] === e) delete next[post.id];
      else next[post.id] = e;
      return { ...s, reactions: next };
    });
  }

  function saveToggle() {
    toggle("saved", post.id);
    toast(isSaved ? "Removed from Saved" : "Post saved. Find it in Saved.", isSaved ? "info" : "success");
  }

  function addComment(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if ((!body && !draftGif) || !session) return;
    if (body.length > 500) return toast("Comments can be up to 500 characters.", "error");
    if (findAbuse(body)) return toast(ABUSE_MESSAGE, "error");
    update((s) => ({
      ...s,
      comments: [...s.comments, { id: uid("cmt"), postId: post.id, authorHandle: session.handle, authorName: session.displayName, body, gif: draftGif, createdAt: new Date().toISOString() }],
    }));
    setDraft("");
    setDraftGif(undefined);
    setEmojiOpen(false);
    setShowComments(true);
    toast("Comment added");
  }

  async function removeComment(id: string) {
    if (!(await confirm({ title: "Delete this comment?", confirmLabel: "Delete", danger: true }))) return;
    update((s) => ({ ...s, comments: s.comments.filter((c) => c.id !== id) }));
    toast("Comment deleted", "info");
  }

  async function removePost() {
    if (!(await confirm({ title: "Delete this post?", body: "It will be removed from the feed and your profile. This can't be undone.", confirmLabel: "Delete post", danger: true }))) return;
    update((s) => ({ ...s, posts: s.posts.filter((p) => p.id !== post.id), comments: s.comments.filter((c) => c.postId !== post.id) }));
    toast("Post deleted", "info");
  }

  function sendQuote(e: React.FormEvent) {
    e.preventDefault();
    const errs = publish({ caption: quoteText, quoteOf: post.id });
    if (errs) return toast(errs.caption ?? "Please check your post.", "error");
    setQuoting(false);
    setQuoteText("");
    toast("Quote posted!");
  }

  return (
    <article id={post.id} aria-label={`Post by ${post.authorName}`} className="card scroll-mt-28 overflow-hidden">
      <ReportSheet post={post} open={reporting} onClose={() => setReporting(false)} />
      {isReposted && (
        <p className="flex items-center gap-1.5 px-4 pt-3 text-xs font-semibold text-muted">
          <Repeat2 className="h-3.5 w-3.5" /> You reposted
        </p>
      )}
      <header className="px-3 py-2.5">
        <LevelHeader
          level={authorLevel}
          avatar={
            <Link href={authorHref} aria-label={`View ${post.authorName}'s profile`} className="relative z-[2]">
              <Avatar name={post.authorName} tone={post.authorTone} size="sm" square={post.authorKind === "business"} photoId={post.mine ? session?.avatarId : undefined} />
            </Link>
          }
        >
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 text-sm font-semibold">
                <Link href={authorHref} className="truncate hover:underline">{post.authorHandle}</Link>
                {post.verified && <VerifiedMark />}
              </p>
              <p className="text-xs text-muted">
                {timeAgo(post.createdAt)}
                {post.authorKind === "business" && " · Business"}
              </p>
            </div>
            {post.sample && <SampleTag className={authorLevel >= 26 ? "!bg-white/10 !ring-amber-200/50" : ""} />}
            {!post.mine && (
              <button onClick={() => setReporting(true)} className="press relative z-[2] -mr-1 grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-canvas hover:text-ink" aria-label="Post options: report" title="Report post">
                <MoreHorizontal className="h-4 w-4" />
              </button>
            )}
            {post.mine && (
              <button onClick={removePost} className="press -mr-1 grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-canvas hover:text-rose-600" aria-label="Delete post" title="Delete post">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </LevelHeader>
      </header>

      {photos.length > 0 ? (
        <Photos list={photos} alt={post.caption || "Photo"} />
      ) : post.videoId ? (
        <VideoView id={post.videoId} />
      ) : post.gif ? (
        <div className="px-4"><GifView id={post.gif} size="lg" /></div>
      ) : post.media ? (
        <MediaArt tone={post.tone} media={post.media} label={post.caption} />
      ) : textCard ? (
        <div className={`grid aspect-[4/3] place-items-center bg-gradient-to-br px-8 text-center ${TONES[post.tone].bg}`}>
          <p className="text-xl font-semibold leading-snug text-ink/80 dark:text-slate-900/80 md:text-2xl">{post.caption}</p>
        </div>
      ) : null}

      <div className="relative flex items-center gap-4 px-4 pt-3">
        <Stat
          onClick={() => toggle("liked", post.id)}
          pressed={isLiked}
          label={isLiked ? "Unlike" : "Like"}
          count={likeCount}
          activeCls="text-rose-500"
          icon={<span key={String(isLiked)} className={isLiked ? "burst" : ""}><Heart className={`h-[22px] w-[22px] transition-colors ${isLiked ? "animate-pop fill-rose-500 text-rose-500" : ""}`} /></span>}
        />
        <Stat onClick={() => setShowComments((v) => !v)} pressed={showComments} label="Comment" count={commentCount} activeCls="text-brand-600" icon={<MessageCircle className="h-[22px] w-[22px]" />} />
        <div className="relative">
          <Stat onClick={() => (post.mine ? setQuoting(true) : setRepostMenu((v) => !v))} pressed={isReposted} label={isReposted ? "Reposted" : "Repost"} count={repostCount} activeCls="text-brand-600" icon={<Repeat2 className={`h-[22px] w-[22px] ${isReposted ? "animate-pop" : ""}`} />} />
          {repostMenu && (
            <div className="animate-scale-in absolute bottom-full left-0 z-20 mb-1 w-44 origin-bottom-left overflow-hidden rounded-2xl border border-line bg-surface shadow-xl" role="menu">
              <button role="menuitem" onClick={repost} className="flex w-full items-center gap-2 px-3 py-2.5 text-sm font-medium hover:bg-canvas"><Repeat2 className="h-4 w-4" /> {isReposted ? "Undo repost" : "Repost"}</button>
              <button role="menuitem" onClick={() => { setRepostMenu(false); setQuoting(true); }} className="flex w-full items-center gap-2 px-3 py-2.5 text-sm font-medium hover:bg-canvas"><Quote className="h-4 w-4" /> Quote</button>
            </div>
          )}
        </div>
        <div>
          <Stat onClick={() => setReactOpen((v) => !v)} pressed={!!myReaction} label="React with an emoji" activeCls="text-ink" icon={myReaction ? <span className="text-[19px] leading-none">{myReaction}</span> : <SmilePlus className="h-[22px] w-[22px]" />} />
          {reactOpen && (
            <div className="animate-scale-in absolute bottom-full left-0 right-0 z-20 mx-auto mb-1 flex w-fit max-w-full origin-bottom flex-wrap justify-center gap-0.5 rounded-full border border-line bg-surface p-1 shadow-xl" role="menu" aria-label="Reactions">
              {REACTIONS.map((e) => (
                <button key={e} role="menuitem" onClick={() => react(e)} className={`press grid h-9 w-9 place-items-center rounded-full text-xl transition-transform hover:scale-125 ${myReaction === e ? "bg-brand-50" : ""}`} aria-label={`React ${e}`}>
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>
        <Stat onClick={share} label="Share" icon={<Send className="h-[21px] w-[21px]" />} />
        <span className="ml-auto">
          <Stat onClick={saveToggle} pressed={isSaved} label={isSaved ? "Remove from saved" : "Save"} activeCls="text-ink" icon={<Bookmark className={`h-[22px] w-[22px] transition-colors ${isSaved ? "animate-pop fill-current" : ""}`} />} />
        </span>
      </div>

      <div className="px-4 pb-4 pt-2 text-sm">
        {post.caption && !textCard && <RichText text={post.caption} />}
        {post.tags.length > 0 && !post.caption.includes("#") && (
          <p className="mt-1 flex flex-wrap gap-x-2 text-brand-600">
            {post.tags.map((t) => <Link key={t} href={`/explore?q=${encodeURIComponent(t)}`} className="hover:underline">#{t}</Link>)}
          </p>
        )}
        {post.quoteOf && <QuotedPost post={quoted} />}
        {myReaction && (
          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-canvas px-2 py-0.5 text-[12px]">
            <span>{myReaction}</span> <span className="text-muted">You reacted</span>
          </p>
        )}
      </div>

      {(visibleComments.length > 0 || showComments) && (
        <section className="animate-fade-in border-t border-line px-4 pb-4 pt-3" aria-label="Comments">
          {!showComments && <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Top comment</p>}
          {visibleComments.length > 0 && (
            <ul className="space-y-2.5">
              {visibleComments.map((c) => {
                const prof = profileByHandle(c.authorHandle);
                const isMe = c.authorHandle === session?.handle;
                const cLiked = likedComments.includes(c.id);
                const n = commentLikes(c);
                return (
                  <li key={c.id} className="flex items-start gap-3">
                    <Avatar name={c.authorName} tone={prof?.tone ?? (session?.role === "business" ? "violet" : "rose")} size="sm" square={prof?.kind === "business"} photoId={isMe ? session?.avatarId : undefined} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px]">
                        <Link href={isMe ? "/profile" : `/u/${c.authorHandle}`} className="font-semibold hover:underline">{c.authorName}</Link>{" "}
                        <span className="text-muted">· {timeAgo(c.createdAt)}</span>
                      </p>
                      {c.body && <p className="whitespace-pre-wrap break-words text-[14px]">{c.body}</p>}
                      {c.gif && <div className="mt-1"><GifView id={c.gif} size="sm" /></div>}
                    </div>
                    <button onClick={() => toggle("likedComments", c.id)} aria-pressed={cLiked} className={`press flex h-8 shrink-0 flex-col items-center justify-center rounded-full px-1.5 text-[11px] tabular-nums ${cLiked ? "text-rose-500" : "text-muted hover:text-ink"}`} aria-label={cLiked ? `Unlike comment by ${c.authorName}` : `Like comment by ${c.authorName}`}>
                      <Heart className={`h-3.5 w-3.5 ${cLiked ? "fill-rose-500" : ""}`} />
                      {n > 0 && <span>{n}</span>}
                    </button>
                    {isMe && (
                      <button onClick={() => removeComment(c.id)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-elevated hover:text-danger" aria-label="Delete comment">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {showComments && (
            <form onSubmit={addComment} className="mt-3">
              {draftGif && (
                <div className="relative mb-2 inline-block">
                  <GifView id={draftGif} size="sm" />
                  <button type="button" onClick={() => setDraftGif(undefined)} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white" aria-label="Remove GIF from comment">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              {emojiOpen && (
                <div className="mb-2 flex flex-wrap gap-1">
                  {QUICK_EMOJI.map((em) => (
                    <button key={em} type="button" onClick={() => setDraft((d) => d + em)} className="press grid h-8 w-8 place-items-center rounded-lg text-lg hover:bg-elevated" aria-label={`Add ${em}`}>{em}</button>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => setGifOpen(true)} className="press grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted hover:bg-elevated hover:text-ink" aria-label="Add a GIF to your comment" title="GIF">
                  <Sticker className="h-5 w-5" />
                </button>
                <button type="button" onClick={() => setEmojiOpen((o) => !o)} aria-pressed={emojiOpen} className="press grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted hover:bg-elevated hover:text-ink" aria-label="Add emoji to your comment" title="Emoji">
                  <Smile className="h-5 w-5" />
                </button>
                <label htmlFor={`c-${post.id}`} className="sr-only">Write a comment</label>
                <input
                  id={`c-${post.id}`}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={500}
                  placeholder={`Reply to ${post.authorName}…`}
                  className="h-10 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-sm outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
                />
                <button type="submit" disabled={!draft.trim() && !draftGif} className="press grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-600 text-white disabled:opacity-40 dark:bg-primary dark:text-on-primary" aria-label="Post comment">
                  <SendHorizontal className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      <GifPicker open={gifOpen} onClose={() => setGifOpen(false)} onPick={(id) => { setDraftGif(id); setShowComments(true); }} />
      <Sheet open={quoting} onClose={() => setQuoting(false)} title="Quote post">
        <form onSubmit={sendQuote} className="space-y-3">
          <label htmlFor={`q-${post.id}`} className="sr-only">Add your thoughts</label>
          <textarea id={`q-${post.id}`} value={quoteText} onChange={(e) => setQuoteText(e.target.value)} maxLength={2200} rows={3} autoFocus placeholder="Add your thoughts…" className="w-full resize-none rounded-xl border border-line bg-surface px-4 py-3 text-[15px] outline-none focus:border-brand-400" />
          <QuotedPost post={post} />
          <div className="flex gap-2">
            <button type="button" onClick={() => setQuoting(false)} className="press h-11 flex-1 rounded-full border border-line font-semibold hover:border-brand-300">Cancel</button>
            <button type="submit" className="press h-11 flex-1 rounded-full bg-primary font-semibold text-on-primary">Post quote</button>
          </div>
        </form>
      </Sheet>
    </article>
  );
}

export { TONES };
