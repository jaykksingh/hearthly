import { act, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";

const replace = vi.hoisted(() => vi.fn());
const nav = vi.hoisted(() => ({ path: "/dashboard" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => nav.path,
}));

import { AdminShell } from "./AdminShell";

const me = {
  profile: {
    id: "u1",
    full_name: "Priya Nair",
    email: "p@x.in",
    role: "admin",
  },
  staff_role: "ops",
  landing: "/dashboard",
  access: ["dashboard"],
};

const EVENTS = "/bff/admin/auth/session/events";

/**
 * fetch stub with a controllable event stream. Each open of the stream gets its own
 * controller (streams[i]); `opens` counts them. `eventsAnswer` can make opening fail.
 */
function stubFetch(eventsAnswer: () => Response | null = () => null) {
  const streams: ReadableStreamDefaultController<Uint8Array>[] = [];
  const aborted: boolean[] = [];
  const calls: string[] = [];
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url === "/bff/admin/me")
        return new Response(JSON.stringify({ data: me }), { status: 200 });
      if (url === "/bff/admin/auth/sign-out")
        return new Response(null, { status: 204 });
      if (url === EVENTS) {
        const refused = eventsAnswer();
        if (refused) return refused;
        const index = streams.length;
        aborted[index] = false;
        init?.signal?.addEventListener("abort", () => {
          aborted[index] = true;
          try {
            streams[index].error(new DOMException("aborted", "AbortError"));
          } catch {
            // closed already
          }
        });
        const body = new ReadableStream<Uint8Array>({
          start(c) {
            streams[index] = c;
            c.enqueue(
              new TextEncoder().encode(
                "retry: 3000\nevent: ready\ndata: {}\n\n",
              ),
            );
          },
        });
        return new Response(body, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        });
      }
      return new Response(
        JSON.stringify({ error: { code: "NOT_FOUND", message: url } }),
        {
          status: 404,
        },
      );
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  const push = (i: number, text: string) =>
    streams[i].enqueue(new TextEncoder().encode(text));
  return {
    streams,
    aborted,
    calls,
    push,
    opens: () => calls.filter((c) => c === `GET ${EVENTS}`).length,
  };
}

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.clearAllMocks();
  nav.path = "/dashboard";
  setVisibility("visible");
});

describe("session event stream (signed out elsewhere, while on the dashboard)", () => {
  it("signing out on another device signs this console out at once, without polling", async () => {
    const api = stubFetch();
    renderWithProviders(<AdminShell>dashboard</AdminShell>, {
      watchSession: true,
    });
    expect(await screen.findByText("dashboard")).toBeInTheDocument();
    await waitFor(() => expect(api.opens()).toBe(1));
    act(() =>
      api.push(
        0,
        `event: ended\ndata: ${JSON.stringify({
          error: {
            code: "UNAUTHORIZED",
            message: "You signed out on another device.",
            details: {
              reason: "session_revoked",
              revoked_because: "signed_out",
            },
          },
        })}\n\n`,
      ),
    );
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        "/login?error=session_revoked&because=signed_out",
      ),
    );
    expect(
      api.calls.filter((c) => c === "POST /bff/admin/auth/sign-out"),
    ).toHaveLength(1);
    expect(api.calls.filter((c) => c === "GET /bff/admin/me")).toHaveLength(1);
  });

  it.each([
    [{ code: "NOT_ADMIN", message: "No access." }, "/login?error=forbidden"],
    [
      {
        code: "UNAUTHORIZED",
        message: "Reset.",
        details: { reason: "session_revoked", revoked_because: "mfa_reset" },
      },
      "/login?error=session_revoked&because=mfa_reset",
    ],
    [
      {
        code: "UNAUTHORIZED",
        message: "12 hours.",
        details: { reason: "session_limit", max_hours: 12 },
      },
      "/login?error=session_limit&hours=12",
    ],
  ])("ended %o -> %s", async (error, url) => {
    const api = stubFetch();
    renderWithProviders(<AdminShell>dashboard</AdminShell>, {
      watchSession: true,
    });
    await waitFor(() => expect(api.opens()).toBe(1));
    act(() =>
      api.push(0, `event: ended\ndata: ${JSON.stringify({ error })}\n\n`),
    );
    await waitFor(() => expect(replace).toHaveBeenCalledWith(url));
  });

  it("a stream refused on opening (session already over) signs out with the reason", async () => {
    const api = stubFetch(
      () =>
        new Response(
          JSON.stringify({
            error: {
              code: "UNAUTHORIZED",
              message: "x",
              details: {
                reason: "session_revoked",
                revoked_because: "signed_out",
              },
            },
          }),
          { status: 401 },
        ),
    );
    renderWithProviders(<AdminShell>dashboard</AdminShell>, {
      watchSession: true,
    });
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        "/login?error=session_revoked&because=signed_out",
      ),
    );
    expect(api.opens()).toBe(1);
  });

  it("closes the stream while the tab is hidden and reopens it when shown", async () => {
    const api = stubFetch();
    renderWithProviders(<AdminShell>dashboard</AdminShell>, {
      watchSession: true,
    });
    await waitFor(() => expect(api.opens()).toBe(1));
    act(() => setVisibility("hidden"));
    await waitFor(() => expect(api.aborted[0]).toBe(true));
    act(() => setVisibility("visible"));
    await waitFor(() => expect(api.opens()).toBe(2));
    expect(replace).not.toHaveBeenCalled();
  });

  it("an API hiccup (502) does not sign anyone out; it tries again", async () => {
    let first = true;
    const api = stubFetch(() => {
      if (!first) return null;
      first = false;
      return new Response(
        JSON.stringify({ error: { code: "NETWORK_ERROR", message: "down" } }),
        { status: 502 },
      );
    });
    renderWithProviders(<AdminShell>dashboard</AdminShell>, {
      watchSession: true,
    });
    await waitFor(() => expect(api.opens()).toBe(2), { timeout: 3000 });
    expect(replace).not.toHaveBeenCalled();
  });

  it("when the API closes the stream (it recycles them), it is opened again", async () => {
    const api = stubFetch();
    renderWithProviders(<AdminShell>dashboard</AdminShell>, {
      watchSession: true,
    });
    await waitFor(() => expect(api.opens()).toBe(1));
    act(() => api.streams[0].close());
    await waitFor(() => expect(api.opens()).toBe(2), { timeout: 3000 });
    expect(replace).not.toHaveBeenCalled();
  });

  it("stops the stream when the console unmounts", async () => {
    const api = stubFetch();
    const view = renderWithProviders(<AdminShell>dashboard</AdminShell>);
    await waitFor(() => expect(api.opens()).toBe(1));
    view.unmount();
    await waitFor(() => expect(api.aborted[0]).toBe(true));
  });
});
