import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const role = vi.hoisted(() => ({ v: "ops" }));
vi.mock("@/lib/demo-user", async (orig) => {
  const m = await orig<typeof import("@/lib/demo-user")>();
  return {
    ...m,
    demoUser: {
      ...m.demoUser,
      get staff_role() {
        return role.v;
      },
    },
  };
});

import { BroadcastConsole } from "./BroadcastConsole";

beforeEach(() => {
  role.v = "ops";
});

describe("BroadcastConsole", () => {
  it("shows the audience count, preview and history", () => {
    render(<BroadcastConsole />);
    expect(screen.getByText(/will receive this message/)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Preview · WhatsApp" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Blocked, template not approved"),
    ).toBeInTheDocument();
  });

  it("blocks SMS to Hindi workers because no DLT template is approved", async () => {
    render(<BroadcastConsole />);
    await userEvent.click(screen.getByRole("button", { name: "SMS" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      /no approved DLT template/,
    );
    expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText("Language"), "en");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByLabelText("DLT template")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send message" })).toBeEnabled();
  });

  it("confirms, then adds the broadcast to history", async () => {
    render(<BroadcastConsole />);
    await userEvent.click(screen.getByRole("button", { name: "Send message" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Send" }));
    expect(screen.getByText(/Sent to .* people/)).toBeInTheDocument();
    expect(screen.getAllByText("Sent").length).toBeGreaterThan(3);
  });

  it("rejects a schedule in the past", async () => {
    render(<BroadcastConsole />);
    await userEvent.click(screen.getByRole("button", { name: "Schedule" }));
    await userEvent.type(screen.getByLabelText("Send date"), "2020-01-01");
    expect(
      screen.getByText("Choose a time in the future."),
    ).toBeInTheDocument();
  });

  it("disables sending for other roles", () => {
    role.v = "finance";
    render(<BroadcastConsole />);
    expect(screen.getByText(/Only Ops and Admin can send/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  });
});
