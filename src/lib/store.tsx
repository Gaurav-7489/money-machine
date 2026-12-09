"use client";

/**
 * Preview data store.
 *
 * Until the PostgreSQL + auth backend is connected (see docs/PLAN.md), all
 * user-entered data is kept in this browser's localStorage and is labelled in
 * the UI as "saved on this device". It is never sent anywhere and is never
 * presented as verified.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Achievement, AffiliateApplication, AffiliateSale, AffiliateProgram, Comment, Contract, FinancialRecord, Message, Opportunity, Post, Session, Thread } from "./types";

interface StoreState {
  session: Session | null;
  records: FinancialRecord[];
  programs: AffiliateProgram[];
  applications: AffiliateApplication[];
  posts: Post[];
  messages: Message[];
  liked: string[];
  saved: string[];
  following: string[];
  readThreads: string[];
  /** profile handles the user saved from Search ("Saved" page) */
  savedProfiles: string[];
  /** posts the user reposted to their profile */
  reposts: string[];
  /** comment ids the user liked */
  likedComments: string[];
  comments: Comment[];
  /** conversations started by the user */
  threads: Thread[];
  starredThreads: string[];
  /** threads moved to Trash (restorable) */
  trashedThreads: string[];
  /** threads permanently deleted from Trash */
  deletedThreads: string[];
  /** onboarding tips the user has closed */
  dismissedTips: string[];
  /** profiles starred from Search or a profile page */
  starredProfiles: string[];
  /** profiles removed from Search results ("Remove"); restorable */
  hiddenProfiles: string[];
  /** profiles the user blocked from a conversation; they can't be messaged until unblocked */
  blockedProfiles: string[];
  /** emoji reaction per post id */
  reactions: Record<string, string>;
  /** opportunities the business posted */
  opportunities: Opportunity[];
  /** opportunity ids the creator applied to */
  oppApplied: string[];
  /** ISO time of the last bulk DM (one every BULK_DM_COOLDOWN_DAYS) */
  lastBulkDmAt: string | null;
  /** notification keys the user cleared; a newer event gets a new key and shows again */
  clearedNotifications: string[];
  /** Stripe Checkout session id from paying on the landing page (finds the subscription) */
  checkoutSessionId: string | null;
  /** conversations the user moved to another folder: thread id → folder id */
  threadFolders: Record<string, string>;
  /** creators: hide the "approx $ worth of offers" amount */
  hideOfferWorth: boolean;
  /** hide your own badge level everywhere (profile, banner, light run-through) */
  hideBadge: boolean;
  /** highest badge level already celebrated with the level-up pop-up (null: not set yet) */
  seenLevel: number | null;
  /** posts taken down after a report or the automatic check; hidden everywhere */
  removedPosts: string[];
  /** posts this person reported (one report per post) */
  reportedPosts: string[];
  /** safety notices: reports reviewed, your posts removed */
  notices: { id: string; text: string; at: string; href?: string }[];
  /** messages and screenshots saved from DMs */
  contracts: Contract[];
  /** top-3 leaderboard finishes (daily and monthly) */
  achievements: Achievement[];
  /** affiliate sales and the commission owed on each */
  affiliateSales: AffiliateSale[];
}

export type ListKey = "liked" | "saved" | "following" | "readThreads" | "savedProfiles" | "reposts" | "likedComments" | "starredThreads" | "trashedThreads" | "deletedThreads" | "dismissedTips" | "starredProfiles" | "hiddenProfiles" | "blockedProfiles" | "oppApplied" | "clearedNotifications" | "removedPosts" | "reportedPosts";

const EMPTY: StoreState = {
  session: null,
  records: [],
  programs: [],
  applications: [],
  posts: [],
  messages: [],
  liked: [],
  saved: [],
  following: [],
  readThreads: [],
  savedProfiles: [],
  reposts: [],
  likedComments: [],
  comments: [],
  threads: [],
  starredThreads: [],
  trashedThreads: [],
  deletedThreads: [],
  dismissedTips: [],
  starredProfiles: [],
  hiddenProfiles: [],
  blockedProfiles: [],
  reactions: {},
  opportunities: [],
  oppApplied: [],
  lastBulkDmAt: null,
  clearedNotifications: [],
  checkoutSessionId: null,
  threadFolders: {},
  hideOfferWorth: false,
  hideBadge: false,
  seenLevel: null,
  removedPosts: [],
  reportedPosts: [],
  notices: [],
  contracts: [],
  achievements: [],
  affiliateSales: [],
};

const KEY = "mm.preview.v1";

interface StoreApi extends StoreState {
  ready: boolean;
  update: (fn: (s: StoreState) => StoreState) => void;
  toggle: (key: ListKey, id: string) => void;
  /** add (on=true) or remove (on=false) many ids at once */
  setMany: (key: ListKey, ids: string[], on: boolean) => void;
  /** false when the last save to this device failed (e.g. storage full) */
  saveOk: boolean;
  reset: () => void;
}

const Ctx = createContext<StoreApi | null>(null);

function load(): StoreState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    return { ...EMPTY, ...(JSON.parse(raw) as Partial<StoreState>) };
  } catch {
    return EMPTY;
  }
}

export type { StoreState };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoreState>(EMPTY);
  const [ready, setReady] = useState(false);
  const [saveOk, setSaveOk] = useState(true);

  useEffect(() => {
    setState(load());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
      setSaveOk(true);
    } catch {
      /* storage unavailable (private mode) or full — keep in memory */
      setSaveOk(false);
    }
  }, [state, ready]);

  const update = useCallback((fn: (s: StoreState) => StoreState) => setState(fn), []);
  const toggle = useCallback((key: ListKey, id: string) => {
    setState((s) => ({ ...s, [key]: s[key].includes(id) ? s[key].filter((x) => x !== id) : [...s[key], id] }));
  }, []);
  const setMany = useCallback((key: ListKey, ids: string[], on: boolean) => {
    setState((s) => ({
      ...s,
      [key]: on ? [...s[key], ...ids.filter((id) => !s[key].includes(id))] : s[key].filter((x) => !ids.includes(x)),
    }));
  }, []);
  // Logging out keeps the link to the paid subscription on this device.
  const reset = useCallback(() => setState((s) => ({ ...EMPTY, checkoutSessionId: s.checkoutSessionId })), []);

  const api = useMemo(() => ({ ...state, ready, saveOk, update, toggle, setMany, reset }), [state, ready, saveOk, update, toggle, setMany, reset]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useStore(): StoreApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore must be used inside <StoreProvider>");
  return v;
}
