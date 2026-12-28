"use client";

import { useEffect } from "react";
import { useAppDispatch } from "@/store";
import { BFF, sessionEndFor, type ApiErrorData } from "@/store/api";
import { sessionEnded } from "@/store/sessionSlice";

const EVENTS = `${BFF}/admin/auth/session/events`;
/** A stream that ends sooner than this counts as a failed attempt (backoff). */
const HEALTHY_MS = 10_000;
const MAX_BACKOFF_MS = 30_000;

interface SseEvent {
  event: string;
  data: string;
}

/** Splits a Server-Sent Events body into events (comments and `retry:` are skipped). */
async function* readEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<SseEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
      let end: number;
      while ((end = buffer.indexOf("\n\n")) >= 0) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        let event = "message";
        const data: string[] = [];
        for (const line of block.split("\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:"))
            data.push(line.slice(5).trimStart());
        }
        if (data.length > 0) yield { event, data: data.join("\n") };
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function toApiError(status: number, json: unknown): ApiErrorData | null {
  const e = (
    json as {
      error?: {
        code?: string;
        message?: string;
        details?: Record<string, unknown>;
      };
    } | null
  )?.error;
  if (!e?.code) return null;
  return {
    status,
    code: e.code,
    message: e.message ?? "",
    details: e.details,
  };
}

/**
 * Keeps a Server-Sent Events stream open to the API while the console is visible, so the
 * session ends here the moment it ends anywhere: signed out on another device, two-step
 * reset by a super admin, staff role removed, or the time limit reached. No polling: the
 * API pushes `ended`, and SessionWatcher signs out and explains why.
 *
 * The stream is closed while the tab is hidden and reopened when it is shown again (opening
 * it checks the session, like any request). The API ends each stream after a few minutes
 * (serverless time limits, token expiry); it is reopened straight away, with backoff only
 * when opening keeps failing.
 */
export function useSessionEvents(enabled: boolean) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;

    const end = (error: ApiErrorData) => {
      const reason = sessionEndFor("sessionEvents", error);
      if (!reason) return false;
      stopped = true;
      dispatch(sessionEnded(reason));
      return true;
    };

    const schedule = (delayMs: number) => {
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(() => void connect(), delayMs);
    };
    const retryLater = () => {
      failures += 1;
      const backoff = Math.min(MAX_BACKOFF_MS, 1_000 * 2 ** (failures - 1));
      schedule(backoff / 2 + Math.random() * (backoff / 2));
    };

    const connect = async () => {
      if (stopped || controller || document.visibilityState === "hidden")
        return;
      const current = new AbortController();
      controller = current;
      const opened = Date.now();
      try {
        const res = await fetch(EVENTS, {
          headers: { Accept: "text/event-stream" },
          credentials: "same-origin",
          cache: "no-store",
          signal: current.signal,
        });
        if (!res.ok || !res.body) {
          const error = toApiError(
            res.status,
            await res.json().catch(() => null),
          );
          if (!(error && end(error))) retryLater();
          return;
        }
        for await (const ev of readEvents(res.body)) {
          if (ev.event !== "ended") continue;
          let body: unknown = null;
          try {
            body = JSON.parse(ev.data);
          } catch {
            // fall through to a plain "expired"
          }
          const error = toApiError(401, body) ?? {
            status: 401,
            code: "UNAUTHORIZED",
            message: "",
          };
          end(error);
          return;
        }
        // The API closed the stream (recycled): reopen at once, unless it keeps happening.
        if (Date.now() - opened < HEALTHY_MS) retryLater();
        else {
          failures = 0;
          schedule(0);
        }
      } catch {
        if (!current.signal.aborted) retryLater();
      } finally {
        if (controller === current) controller = null;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        clearTimeout(timer);
        controller?.abort();
        controller = null;
      } else {
        failures = 0;
        schedule(0);
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    void connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, dispatch]);
}
