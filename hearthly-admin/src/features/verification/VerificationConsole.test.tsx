import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { callsTo, fail, mockApi, ok, renderWithProviders } from "@/test/render";
import { verificationDetails, verificationQueue } from "./fixtures";
import type { VerificationDetail, VerificationListItem } from "./types";
import { VerificationConsole } from "./VerificationConsole";

const ready = verificationQueue.find(
  (r) => verificationDetails[r.user_id].can_approve,
)!;
const blocked = verificationQueue.find(
  (r) => !verificationDetails[r.user_id].can_approve,
)!;
const path = (id: string, action = "") =>
  `/admin/verification/${id}${action && `/${action}`}`;

/** A small stateful API: decisions remove the worker from the queue. */
function setup(overrides: Parameters<typeof mockApi>[0] = {}) {
  let rows: VerificationListItem[] = structuredClone(verificationQueue);
  const details: Record<string, VerificationDetail> =
    structuredClone(verificationDetails);
  const routes: Parameters<typeof mockApi>[0] = {
    "GET /admin/verification": ({ url }) => {
      const status = url.searchParams.get("status");
      const q = url.searchParams.get("q")?.toLowerCase() ?? "";
      const page = Number(url.searchParams.get("page"));
      const size = Number(url.searchParams.get("page_size"));
      const all = rows.filter(
        (r) =>
          (!status || r.queue_status === status) &&
          r.full_name.toLowerCase().includes(q),
      );
      return ok({
        items: all.slice((page - 1) * size, page * size),
        total: all.length,
        page,
        page_size: size,
      });
    },
  };
  for (const { user_id: id } of verificationQueue) {
    routes[`GET ${path(id)}`] = () => ok(details[id]);
    for (const action of ["approve", "reject"]) {
      routes[`POST ${path(id, action)}`] = () => {
        rows = rows.filter((r) => r.user_id !== id);
        return ok(details[id]);
      };
    }
    routes[`POST ${path(id, "chase-police")}`] = () => ok({ ok: true });
    routes[`POST ${path(id, "request-document")}`] = () => ok({ ok: true });
    routes[`PATCH ${path(id, "checks")}`] = ({ body }) => {
      Object.assign(details[id].checks, body);
      details[id].can_approve = details[id].checks.police === "passed";
      return ok(details[id]);
    };
  }
  const fetchMock = mockApi({ ...routes, ...overrides });
  renderWithProviders(<VerificationConsole />);
  return { fetchMock, user: userEvent.setup() };
}

async function open(
  user: ReturnType<typeof userEvent.setup>,
  worker: VerificationListItem,
) {
  await user.click(
    await screen.findByRole("button", { name: `Open ${worker.full_name}` }),
  );
  await screen.findByRole("heading", { name: worker.full_name });
}

describe("VerificationConsole", () => {
  it("lists the queue from the API and opens the first worker", async () => {
    setup();
    expect(
      await screen.findByText(`Waiting · ${verificationQueue.length}`),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", {
        name: verificationQueue[0].full_name,
      }),
    ).toBeInTheDocument();
  });

  it("searches on the API, once typing stops", async () => {
    const { fetchMock, user } = setup();
    await user.type(screen.getByRole("searchbox"), ready.full_name);
    expect(await screen.findByText("Waiting · 1")).toBeInTheDocument();
    expect(
      callsTo(fetchMock, "GET", "/admin/verification").length,
    ).toBeLessThan(4);
  });

  it("offers a retry when the queue or a worker cannot be loaded", async () => {
    let lists = 0;
    let loads = 0;
    const first = verificationQueue[0];
    const { user } = setup({
      "GET /admin/verification": () =>
        ++lists === 1
          ? fail(500, "INTERNAL_SERVER_ERROR", "List down")
          : ok({ items: [first], total: 1, page: 1, page_size: 20 }),
      [`GET ${path(first.user_id)}`]: () =>
        ++loads === 1
          ? fail(500, "INTERNAL_SERVER_ERROR", "Detail down")
          : ok(verificationDetails[first.user_id]),
    });
    await user.click(await screen.findByRole("button", { name: "Retry" }));
    await screen.findByText("Waiting · 1");
    await user.click(await screen.findByRole("button", { name: "Retry" }));
    expect(
      await screen.findByRole("heading", { name: first.full_name }),
    ).toBeInTheDocument();
  });

  it("says when nobody is waiting", async () => {
    setup({
      "GET /admin/verification": () =>
        ok({ items: [], total: 0, page: 1, page_size: 20 }),
    });
    expect(
      await screen.findByText("No workers are waiting for verification."),
    ).toBeInTheDocument();
  });

  it("blocks approval until the police check is set to passed", async () => {
    const { fetchMock, user } = setup();
    await open(user, blocked);
    expect(screen.getByRole("button", { name: /^Approve \(/ })).toBeDisabled();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Set Police verification status" }),
      "passed",
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Approve" })).toBeEnabled(),
    );
    expect(
      callsTo(fetchMock, "PATCH", path(blocked.user_id, "checks"))[0].body,
    ).toEqual({ police: "passed" });
  });

  it("approves a worker and removes the row with a banner", async () => {
    const { fetchMock, user } = setup();
    await open(user, ready);
    await user.click(screen.getByRole("button", { name: "Approve" }));
    expect(
      await screen.findByText(new RegExp(`${ready.full_name} approved`)),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(`Waiting · ${verificationQueue.length - 1}`),
    ).toBeInTheDocument();
    expect(
      callsTo(fetchMock, "POST", path(ready.user_id, "approve")),
    ).toHaveLength(1);
  });

  it("puts the worker back and says why when the API refuses", async () => {
    const { user } = setup({
      [`POST ${path(ready.user_id, "approve")}`]: () =>
        fail(409, "NOT_UNDER_REVIEW", "No longer under review."),
    });
    await open(user, ready);
    await user.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No longer under review.",
    );
    expect(
      screen.getByText(`Waiting · ${verificationQueue.length}`),
    ).toBeInTheDocument();
  });

  it("rejects with a reason; a failed try keeps the text", async () => {
    const id = verificationQueue[0].user_id;
    let tries = 0;
    const { fetchMock, user } = setup({
      [`POST ${path(id, "reject")}`]: () =>
        ++tries === 1
          ? fail(500, "INTERNAL_SERVER_ERROR", "Try again.")
          : ok(verificationDetails[id]),
    });
    await user.click(await screen.findByRole("button", { name: "Reject" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByRole("textbox"), "Documents unclear");
    await user.click(screen.getByRole("button", { name: "Reject worker" }));
    expect(await within(dialog).findByRole("alert")).toBeInTheDocument();
    expect(within(dialog).getByRole("textbox")).toHaveValue(
      "Documents unclear",
    );
    await user.click(screen.getByRole("button", { name: "Reject worker" }));
    expect(await screen.findByText(/rejected/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(callsTo(fetchMock, "POST", path(id, "reject"))[1].body).toEqual({
      reason: "Documents unclear",
    });
  });

  it("asks for a document and chases the police check", async () => {
    const id = verificationQueue[0].user_id;
    const { fetchMock, user } = setup();
    await user.click(
      await screen.findByRole("button", { name: "Ask for a document" }),
    );
    const dialog = screen.getByRole("dialog");
    await user.selectOptions(within(dialog).getByRole("combobox"), "selfie");
    await user.type(within(dialog).getByRole("textbox"), "No cap please");
    await user.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText(/for: Selfie/)).toBeInTheDocument();
    expect(
      callsTo(fetchMock, "POST", path(id, "request-document"))[0].body,
    ).toEqual({ document: "selfie", note: "No cap please" });
    await user.click(
      screen.getByRole("button", { name: /Chase police verification/ }),
    );
    expect(
      await screen.findByText(/Police verification chased/),
    ).toBeInTheDocument();
  });
});
