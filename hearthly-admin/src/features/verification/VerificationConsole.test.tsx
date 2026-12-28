import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { verificationDetails, verificationQueue } from "./data";
import { VerificationConsole } from "./VerificationConsole";

const ready = verificationQueue.find(
  (r) => verificationDetails[r.user_id].can_approve,
)!;
const blocked = verificationQueue.find(
  (r) => !verificationDetails[r.user_id].can_approve,
)!;

describe("VerificationConsole (static)", () => {
  it("lists the queue and opens the first worker", () => {
    render(<VerificationConsole />);
    expect(
      screen.getByText(`Waiting · ${verificationQueue.length}`),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: verificationQueue[0].full_name }),
    ).toBeInTheDocument();
  });

  it("filters by search text", async () => {
    const user = userEvent.setup();
    render(<VerificationConsole />);
    await user.type(screen.getByRole("searchbox"), ready.full_name);
    expect(screen.getByText("Waiting · 1")).toBeInTheDocument();
  });

  it("blocks approval until police verification passes", async () => {
    const user = userEvent.setup();
    render(<VerificationConsole />);
    await user.click(
      screen.getByRole("button", { name: `Open ${blocked.full_name}` }),
    );
    expect(screen.getByRole("button", { name: /^Approve \(/ })).toBeDisabled();
  });

  it("approves a worker and removes the row with a banner", async () => {
    const user = userEvent.setup();
    render(<VerificationConsole />);
    await user.click(
      screen.getByRole("button", { name: `Open ${ready.full_name}` }),
    );
    await user.click(screen.getByRole("button", { name: "Approve" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      new RegExp(`${ready.full_name} approved`),
    );
    expect(
      screen.getByText(`Waiting · ${verificationQueue.length - 1}`),
    ).toBeInTheDocument();
  });

  it("rejects with a reason", async () => {
    const user = userEvent.setup();
    render(<VerificationConsole />);
    await user.click(screen.getByRole("button", { name: "Reject" }));
    await user.type(
      within(screen.getByRole("dialog")).getByRole("textbox"),
      "Documents unclear",
    );
    await user.click(screen.getByRole("button", { name: "Reject worker" }));
    expect(screen.getByRole("status")).toHaveTextContent(/rejected/);
  });
});
