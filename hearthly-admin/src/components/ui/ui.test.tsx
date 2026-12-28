import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Banner } from "./Banner";
import { Button } from "./Button";
import { DataTable } from "./DataTable";
import { Pill } from "./Pill";
import { Tabs } from "./Tabs";

describe("Pill", () => {
  it("maps tones to the spec colours", () => {
    render(<Pill tone="danger">Name mismatch</Pill>);
    expect(screen.getByText("Name mismatch")).toHaveClass(
      "bg-rose-soft",
      "text-rose-text",
    );
  });
});

describe("Banner", () => {
  it("danger banner is an alert with a working retry", async () => {
    const onRetry = vi.fn();
    render(
      <Banner tone="danger" onRetry={onRetry}>
        Could not load
      </Banner>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("Button", () => {
  it("is disabled while loading", () => {
    render(<Button loading>Save</Button>);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});

describe("DataTable", () => {
  const columns = [
    { key: "n", header: "Name", cell: (r: { id: string; n: string }) => r.n },
  ];
  const rows = [
    { id: "1", n: "Suresh" },
    { id: "2", n: "Pooja" },
  ];

  it("renders rows and highlights the selected one", async () => {
    const onRowClick = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={rows}
        getRowId={(r) => r.id}
        selectedId="2"
        onRowClick={onRowClick}
      />,
    );
    expect(screen.getByText("Pooja").closest("tr")).toHaveClass(
      "bg-marigold-soft",
    );
    await userEvent.click(screen.getByText("Suresh"));
    expect(onRowClick).toHaveBeenCalledWith(rows[0]);
  });

  it("shows loading, error with retry, and empty states", async () => {
    const onRetry = vi.fn();
    const base = { columns, getRowId: (r: { id: string }) => r.id };
    const { rerender } = render(<DataTable {...base} rows={[]} loading />);
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();

    rerender(<DataTable {...base} rows={[]} error="Boom" onRetry={onRetry} />);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalled();

    rerender(
      <DataTable {...base} rows={[]} emptyMessage="No workers waiting." />,
    );
    expect(screen.getByText("No workers waiting.")).toBeInTheDocument();
  });
});

describe("Tabs", () => {
  it("shows counts in the label and reports changes", async () => {
    const onChange = vi.fn();
    render(
      <Tabs
        label="Queue"
        value="a"
        onChange={onChange}
        items={[
          { id: "a", label: "Waiting", count: 9 },
          { id: "b", label: "Done" },
        ]}
      />,
    );
    expect(screen.getByRole("tab", { name: "Waiting · 9" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await userEvent.click(screen.getByRole("tab", { name: "Done" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });
});

describe("DataTable layout", () => {
  it("keeps a minimum width so wide tables scroll inside the panel", () => {
    render(
      <DataTable
        columns={[
          { key: "a", header: "A", cell: (r: { id: string }) => r.id },
          { key: "b", header: "B", cell: (r: { id: string }) => r.id },
          { key: "c", header: "C", cell: (r: { id: string }) => r.id },
        ]}
        rows={[{ id: "1" }]}
        getRowId={(r) => r.id}
      />,
    );
    expect(screen.getByRole("table")).toHaveStyle({ minWidth: "330px" });
  });

  it("shows an empty state when there are no rows", () => {
    render(
      <DataTable
        columns={[{ key: "a", header: "A", cell: () => null }]}
        rows={[]}
        getRowId={() => "x"}
        emptyMessage="Nothing to show."
      />,
    );
    expect(screen.getByText("Nothing to show.")).toBeInTheDocument();
  });
});
