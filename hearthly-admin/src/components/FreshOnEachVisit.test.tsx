import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity, StrictMode, useEffect, useState } from "react";
import { describe, expect, it } from "vitest";
import { FreshOnEachVisit } from "./FreshOnEachVisit";

function Counter() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN((x) => x + 1)}>clicked {n}</button>;
}

describe("FreshOnEachVisit", () => {
  it("starts clean when a kept-alive page is shown again (Next restores pages with Activity)", async () => {
    const view = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <FreshOnEachVisit>
          <Counter />
        </FreshOnEachVisit>
      </Activity>
    );
    const { rerender } = render(view("visible"));
    await userEvent.click(screen.getByRole("button"));
    await userEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button")).toHaveTextContent("clicked 2");

    await act(async () => rerender(view("hidden")));
    await act(async () => rerender(view("visible")));
    expect(screen.getByRole("button")).toHaveTextContent("clicked 0");
  });

  it("does not remount on React StrictMode's double effect at mount", async () => {
    let effectRuns = 0;
    function Probe() {
      useEffect(() => {
        effectRuns += 1;
      }, []);
      return <input aria-label="Email" />;
    }
    render(
      <StrictMode>
        <FreshOnEachVisit>
          <Probe />
        </FreshOnEachVisit>
      </StrictMode>,
    );
    await act(async () => {});
    // StrictMode runs the effect twice; a remount would make it three times and wipe
    // anything typed before hydration.
    expect(effectRuns).toBe(2);
  });

  it("keeps state while the page stays visible", async () => {
    render(
      <FreshOnEachVisit>
        <Counter />
      </FreshOnEachVisit>,
    );
    await userEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button")).toHaveTextContent("clicked 1");
  });
});
