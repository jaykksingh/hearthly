import { render, type RenderOptions } from "@testing-library/react";
import { vi } from "vitest";
import { Providers } from "@/app/Providers";
import { makeStore, type AppStore } from "@/store";

/**
 * Renders inside the real app providers (Redux store, motion, toasts). The session
 * watcher needs the Next router; tests that mock next/navigation can turn it on.
 */
export function renderWithProviders(
  ui: React.ReactElement,
  {
    store = makeStore(),
    watchSession = false,
    ...options
  }: { store?: AppStore; watchSession?: boolean } & RenderOptions = {},
) {
  const result = render(ui, {
    wrapper: ({ children }) => (
      <Providers store={store} watchSession={watchSession}>
        {children}
      </Providers>
    ),
    ...options,
  });
  return { store, ...result };
}

type Handler = (req: {
  body: unknown;
  url: URL;
  headers: Headers;
}) =>
  | { status: number; body?: unknown }
  | Promise<{ status: number; body?: unknown }>;

/**
 * Stubs global fetch with handlers keyed by "METHOD /path" (the API path; the browser
 * calls it under /bff).
 * Unknown routes return 404 in the contract's error shape. Returns the fetch mock.
 */
export function mockApi(routes: Record<string, Handler>) {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      const path = url.pathname.replace(/^\/bff/, "");
      const key = `${init?.method ?? "GET"} ${path}`;
      const handler = routes[key];
      const headers = new Headers(init?.headers);
      const body =
        typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
      const res = handler
        ? await handler({ body, url, headers })
        : { status: 404, body: { error: { code: "NOT_FOUND", message: key } } };
      return new Response(
        res.status === 204 ? null : JSON.stringify(res.body ?? null),
        { status: res.status, headers: { "Content-Type": "application/json" } },
      );
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export const ok = (data: unknown) => ({ status: 200, body: { data } });
export const noContent = () => ({ status: 204 });
export const fail = (
  status: number,
  code: string,
  message = code,
  details?: Record<string, unknown>,
) => ({
  status,
  body: { error: { code, message, ...(details ? { details } : {}) } },
});

/** Calls made to one route, with parsed JSON bodies. */
export function callsTo(
  fetchMock: ReturnType<typeof mockApi>,
  method: string,
  path: string,
) {
  return fetchMock.mock.calls
    .filter(([input, init]) => {
      const p = new URL(String(input), "http://localhost").pathname.replace(
        /^\/bff/,
        "",
      );
      return (init?.method ?? "GET") === method && p === path;
    })
    .map(([, init]) => ({
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      headers: new Headers(init?.headers),
    }));
}
