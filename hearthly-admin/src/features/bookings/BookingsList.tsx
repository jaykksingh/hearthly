"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterBar, SearchField, SelectField } from "@/components/ui/FilterBar";
import { Pager } from "@/components/ui/Pager";
import { Pill } from "@/components/ui/Pill";
import { Tabs } from "@/components/ui/Tabs";
import { BOOKINGS } from "./data";
import type { AdminBookingRow, BookingStatus, BookingTab } from "./types";
import {
  amountLabel,
  bookingsCsv,
  categoryOptions,
  downloadText,
  placeLabel,
  queryBookings,
  rangeOptions,
  slotLabel,
  societyOptions,
  statusOptions,
  statusPill,
  tabs,
} from "./logic";

const PAGE_SIZE = 10;

/** ADM-BKG-01: bookings list with tabs (counts), search and filters. */
export function BookingsList() {
  const [tab, setTab] = useState<BookingTab>("all");
  const [q, setQ] = useState("");
  const [range, setRange] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [society, setSociety] = useState("");
  const [page, setPage] = useState(1);

  const data = useMemo(
    () =>
      queryBookings(BOOKINGS, {
        tab,
        q,
        range: range as "",
        category,
        status: status as BookingStatus | "",
        society,
        page,
        page_size: PAGE_SIZE,
      }),
    [tab, q, range, category, status, society, page],
  );
  const reset =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };
  const filtered = !!(q || range || category || status || society);
  const clear = () => {
    setQ("");
    setRange("");
    setCategory("");
    setStatus("");
    setSociety("");
    setTab("all");
    setPage(1);
  };

  const columns: Column<AdminBookingRow>[] = [
    {
      key: "id",
      header: "ID",
      cell: (r) => (
        <Link
          href={`/bookings/${r.id}`}
          className="font-semibold whitespace-nowrap text-marigold-text underline-offset-2 hover:underline"
        >
          {r.ref}
        </Link>
      ),
    },
    { key: "customer", header: "Customer", cell: (r) => r.customer.name },
    {
      key: "place",
      header: "Society and tower",
      cell: (r) => placeLabel(r.location),
    },
    { key: "cat", header: "Category", cell: (r) => r.category.name },
    {
      key: "slot",
      header: "Time",
      cell: (r) => (
        <span className="whitespace-nowrap">{slotLabel(r.slot_start)}</span>
      ),
    },
    {
      key: "worker",
      header: "Worker",
      cell: (r) =>
        r.worker ?? <span className="text-text-muted">Unassigned</span>,
    },
    {
      key: "amount",
      header: "Amount",
      numeric: true,
      cell: (r) => amountLabel(r),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => {
        const p = statusPill(r.status, r.flag);
        return <Pill tone={p.tone}>{p.label}</Pill>;
      },
    },
    {
      key: "action",
      header: "Action",
      cell: (r) =>
        r.status === "unfilled" || r.status === "finding_worker" ? (
          <Link href="/dispatch" className="font-semibold text-marigold-text">
            Dispatch
          </Link>
        ) : r.flag === "bill_disputed" ? (
          <Link href="/disputes" className="font-semibold text-marigold-text">
            Review
          </Link>
        ) : (
          <Link
            href={`/bookings/${r.id}`}
            className="font-semibold text-marigold-text"
          >
            Open
          </Link>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <FilterBar aria-label="Booking filters">
        <SearchField
          id="bk-search"
          value={q}
          onChange={reset(setQ)}
          placeholder="Booking ID, customer, phone or worker"
        />
        <SelectField
          id="bk-date"
          label="Date"
          value={range}
          onChange={reset(setRange)}
          options={rangeOptions}
        />
        <SelectField
          id="bk-cat"
          label="Category"
          value={category}
          onChange={reset(setCategory)}
          options={categoryOptions}
        />
        <SelectField
          id="bk-status"
          label="Status"
          value={status}
          onChange={reset(setStatus)}
          options={statusOptions}
        />
        <SelectField
          id="bk-soc"
          label="Society"
          value={society}
          onChange={reset(setSociety)}
          options={societyOptions}
        />
        <Button
          variant="secondary"
          disabled={data.items.length === 0}
          onClick={() => downloadText("bookings.csv", bookingsCsv(data.items))}
        >
          Export CSV
        </Button>
      </FilterBar>

      <Tabs
        label="Booking status"
        value={tab}
        onChange={(t) => {
          setTab(t as BookingTab);
          setPage(1);
        }}
        items={tabs.map((t) => ({
          ...t,
          count: data.counts[t.id],
        }))}
      />

      <DataTable
        minWidth={1100}
        columns={columns}
        rows={data.items}
        getRowId={(r) => r.id}
        emptyIcon={SearchX}
        emptyMessage={
          filtered
            ? "No bookings match these filters."
            : "No bookings in this tab."
        }
        emptyAction={
          filtered || tab !== "all" ? (
            <Button variant="secondary" onClick={clear}>
              Clear filters
            </Button>
          ) : undefined
        }
        footer={
          data.total > 0 ? (
            <Pager
              page={page}
              pageSize={PAGE_SIZE}
              total={data.total}
              onPage={setPage}
            />
          ) : undefined
        }
      />
    </div>
  );
}
