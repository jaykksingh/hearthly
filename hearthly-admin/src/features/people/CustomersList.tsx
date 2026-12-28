"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterBar, SearchField, SelectField } from "@/components/ui/FilterBar";
import { KpiRow, KpiTile } from "@/components/ui/KpiTile";
import { Pill, SampleDataPill } from "@/components/ui/Pill";
import type { CustomerListItem, CustomerQuery } from "./types";
import { CUSTOMERS, SOCIETIES } from "./data";
import { formatDate, maskPhone } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";
import {
  customerSummary,
  filterCustomers,
  pageCount,
  paginate,
  rangeText,
  relativeDay,
  riskPill,
} from "./logic";
import { Pager } from "./shared";

const PAGE_SIZE = 8;

/** ADM-CUS-01: customers list with masked phones, filters and risk flag. */
export function CustomersList() {
  const [q, setQ] = useState("");
  const [society, setSociety] = useState("");
  const [regular, setRegular] = useState<CustomerQuery["regular_help"]>("");
  const [risk, setRisk] = useState<CustomerQuery["risk"]>("");
  const [page, setPage] = useState(1);

  const filtered = filterCustomers(CUSTOMERS, {
    q,
    society,
    regular: regular ?? "",
    risk: risk ?? "",
  });
  const rows = paginate(filtered, page, PAGE_SIZE);
  const sum = customerSummary(CUSTOMERS);
  const reset =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };

  const columns: Column<CustomerListItem>[] = [
    {
      key: "name",
      header: "Name",
      cell: (c) => (
        <Link
          href={`/customers/${c.id}`}
          className="font-semibold underline-offset-2 hover:underline"
        >
          {c.full_name}
        </Link>
      ),
    },
    { key: "phone", header: "Phone", cell: (c) => maskPhone(c.phone) },
    {
      key: "society",
      header: "Society",
      cell: (c) => `${c.society} · ${c.flat}`,
    },
    {
      key: "bookings",
      header: "Bookings",
      numeric: true,
      cell: (c) => c.bookings_count,
    },
    {
      key: "last",
      header: "Last booking",
      cell: (c) => {
        const r = relativeDay(c.last_booking_at);
        return r === "Today" || !c.last_booking_at
          ? r
          : `${formatDate(c.last_booking_at)} · ${r}`;
      },
    },
    {
      key: "help",
      header: "Regular help",
      cell: (c) =>
        c.regular_help ?? <span className="text-text-muted">None</span>,
    },
    {
      key: "risk",
      header: "Off-app risk",
      cell: (c) => (
        <Pill tone={riskPill[c.risk].tone}>{riskPill[c.risk].label}</Pill>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle="Households in Greater Noida West. Phone numbers are masked."
        actions={<SampleDataPill />}
      />
      <div className="flex flex-col gap-5">
        <KpiRow>
          <KpiTile label="Total households" value={sum.total} />
          <KpiTile label="With regular help" value={sum.withHelp} />
          <KpiTile label="Booked this week" value={sum.bookedThisWeek} />
          <KpiTile
            label="Off-app risk"
            value={sum.atRisk}
            footnote="Gone quiet for 14+ days"
            tone="bad"
          />
        </KpiRow>
        <FilterBar aria-label="Customer filters">
          <SearchField
            id="cu-search"
            value={q}
            onChange={reset(setQ)}
            placeholder="Name, phone or flat"
          />
          <SelectField
            label="Society"
            id="cu-soc"
            value={society}
            onChange={reset(setSociety)}
            options={[
              { value: "", label: "All societies" },
              ...SOCIETIES.map((s) => ({
                value: s.name,
                label: s.name,
              })),
            ]}
          />
          <SelectField
            label="Regular help"
            id="cu-reg"
            value={regular ?? ""}
            onChange={reset(setRegular as (v: string) => void)}
            options={[
              { value: "", label: "Any" },
              { value: "yes", label: "Has regular help" },
              { value: "no", label: "No regular help" },
            ]}
          />
          <SelectField
            label="Risk"
            id="cu-risk"
            value={risk ?? ""}
            onChange={reset(setRisk as (v: string) => void)}
            options={[
              { value: "", label: "Any" },
              { value: "at_risk", label: "Off-app risk" },
            ]}
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={rows}
          getRowId={(c) => c.id}
          emptyMessage="No customers match these filters."
          footer={
            <Pager
              page={page}
              pages={pageCount(filtered.length, PAGE_SIZE)}
              onPage={setPage}
              text={rangeText(page, PAGE_SIZE, filtered.length)}
            />
          }
        />
      </div>
    </>
  );
}
