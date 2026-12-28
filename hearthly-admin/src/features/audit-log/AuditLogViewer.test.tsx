import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callsTo, fail, mockApi, ok, renderWithProviders } from "@/test/render";

const dl = vi.hoisted(() => vi.fn());
vi.mock("@/features/control/csv", async (orig) => ({
  ...(await orig<typeof import("@/features/control/csv")>()),
  downloadCsv: dl,
}));

import { AuditLogViewer } from "./AuditLogViewer";

const actors = [
  {
    user_id: "u-priya",
    full_name: "Priya Nair",
    email: "priya@hearthly.local",
  },
  {
    user_id: "u-karan",
    full_name: "Karan Bose",
    email: "karan@hearthly.local",
  },
];

/** 23 entries, newest first, alternating actors and actions. */
const entries = Array.from({ length: 23 }, (_, i) => ({
  id: `a${i}`,
  created_at: new Date(
    Date.UTC(2026, 10, 12, 10) - i * 3_600_000,
  ).toISOString(),
  actor_id: actors[i % 2].user_id,
  actor_name: actors[i % 2].full_name,
  actor_email: actors[i % 2].email,
  action: i % 3 === 0 ? "admin.staff.role_changed" : "admin.sign_in.success",
  target_type: "user",
  target_id: "u-karan",
  target_name: "Karan Bose",
  metadata:
    i % 3 === 0
      ? { from: "ops", to: "finance", user_agent: "Firefox 140" }
      : { email: "priya@hearthly.local" },
  ip: "203.0.113.9",
}));

/** A tiny GET /admin/audit-logs: filters and pages like the API. */
function auditRoute({ url }: { url: URL }) {
  const q = url.searchParams;
  const rows = entries.filter(
    (e) =>
      (!q.get("actor_id") || e.actor_id === q.get("actor_id")) &&
      (!q.get("action") || e.action === q.get("action")) &&
      (!q.get("target_type") || e.target_type === q.get("target_type")) &&
      (!q.get("from") || e.created_at >= q.get("from")!) &&
      (!q.get("to") || e.created_at < q.get("to")!),
  );
  const page = Number(q.get("page") ?? 1);
  const size = Number(q.get("page_size") ?? 20);
  return ok({
    items: rows.slice((page - 1) * size, page * size),
    total: rows.length,
    page,
    page_size: size,
  });
}

let fetchMock: ReturnType<typeof mockApi>;
beforeEach(() => {
  dl.mockReset();
  fetchMock = mockApi({
    "GET /admin/audit-logs": auditRoute,
    "GET /admin/staff": () =>
      ok({
        items: actors.map((a) => ({
          ...a,
          staff_role: "ops",
          mfa_enrolled: true,
          created_at: "2026-01-01T00:00:00Z",
        })),
      }),
  });
});
afterEach(() => vi.unstubAllGlobals());

const lastQuery = () => {
  const calls = fetchMock.mock.calls.filter(([u]) =>
    String(u).includes("/admin/audit-logs"),
  );
  return new URL(String(calls.at(-1)![0]), "http://localhost").searchParams;
};

describe("AuditLogViewer (hearthly-api)", () => {
  it("shows the newest page from the API and pages on the server", async () => {
    renderWithProviders(<AuditLogViewer />);
    expect(
      await screen.findByText(/Showing 1 to 10 of 23 entries/),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Ops to Finance").length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(
      await screen.findByText(/Showing 11 to 20 of 23 entries/),
    ).toBeInTheDocument();
    expect(lastQuery().get("page")).toBe("2");
    expect(lastQuery().get("page_size")).toBe("10");
  });

  it("filters by staff, action, entity and IST dates; shows the empty state and clears", async () => {
    renderWithProviders(<AuditLogViewer />);
    await screen.findByText(/of 23 entries/);
    await userEvent.selectOptions(
      await screen
        .findByRole("option", { name: "Karan Bose" })
        .then(() => screen.getByLabelText("Staff")),
      "u-karan",
    );
    await userEvent.selectOptions(
      screen.getByLabelText("Action type"),
      "admin.staff.role_changed",
    );
    await waitFor(() =>
      expect(lastQuery().get("action")).toBe("admin.staff.role_changed"),
    );
    expect(lastQuery().get("actor_id")).toBe("u-karan");
    expect(lastQuery().get("page")).toBe("1");

    await userEvent.type(screen.getByLabelText("From"), "2026-11-12");
    await waitFor(() =>
      expect(lastQuery().get("from")).toBe("2026-11-11T18:30:00.000Z"),
    );
    await userEvent.selectOptions(
      screen.getByLabelText("Entity"),
      "staff_invite",
    );
    expect(
      await screen.findByText("No entries match these filters."),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getAllByRole("button", { name: "Clear filters" })[0],
    );
    expect(await screen.findByText(/of 23 entries/)).toBeInTheDocument();
  });

  it("opens the detail drawer with the recorded data", async () => {
    renderWithProviders(<AuditLogViewer />);
    await screen.findByText(/of 23 entries/);
    await userEvent.click(
      screen.getAllByRole("button", {
        name: /Open audit entry: Role changed/,
      })[0],
    );
    const drawer = screen.getByRole("dialog");
    expect(within(drawer).getByText("Firefox 140")).toBeInTheDocument();
    expect(within(drawer).getByText(/"from": "ops"/)).toBeInTheDocument();
    await userEvent.click(
      within(drawer).getByRole("button", { name: "Close" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("exports every matching entry (all pages) as CSV", async () => {
    renderWithProviders(<AuditLogViewer />);
    await screen.findByText(/of 23 entries/);
    await userEvent.click(
      screen.getByRole("button", { name: "Export as CSV" }),
    );
    await waitFor(() => expect(dl).toHaveBeenCalled());
    const [name, csv] = dl.mock.calls[0];
    expect(name).toBe("hearthly-audit-log.csv");
    expect(String(csv).split("\r\n")).toHaveLength(24); // header + 23
    expect(
      callsTo(fetchMock, "GET", "/admin/audit-logs").length,
    ).toBeGreaterThan(1);
  });

  it("shows the API error with a retry", async () => {
    fetchMock = mockApi({
      "GET /admin/audit-logs": () =>
        fail(500, "INTERNAL_SERVER_ERROR", "Something went wrong. Try again."),
      "GET /admin/staff": () => ok({ items: [] }),
    });
    renderWithProviders(<AuditLogViewer />);
    expect(
      await screen.findByText("Something went wrong. Try again."),
    ).toBeInTheDocument();
  });
});
