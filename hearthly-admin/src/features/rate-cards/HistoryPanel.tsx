"use client";

import { useState } from "react";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { fieldClass } from "@/components/ui/FilterBar";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { AdminService, RateHistoryItem, RatePair } from "./types";

const pair = (p: RatePair) =>
  `${formatMoney(p.customer_price_paise / 100)} / ${formatMoney(p.worker_payout_paise / 100)}`;

/** ADM-RTC-04. Prices read "customer price / worker payout". */
export function HistoryPanel({
  items,
  services,
}: {
  /** Published changes, newest first. */
  items: RateHistoryItem[];
  /** Services of the open category. */
  services: AdminService[];
}) {
  const [serviceId, setServiceId] = useState("");
  const sid = services.some((s) => s.id === serviceId) ? serviceId : "";
  const inCategory = new Set(services.map((s) => s.id));
  const rows = items.filter(
    (h) => inCategory.has(h.service.id) && (!sid || h.service.id === sid),
  );

  const columns: Column<RateHistoryItem>[] = [
    {
      key: "eff",
      header: "Effective",
      cell: (h) => formatDateTime(h.effective_from),
    },
    { key: "svc", header: "Service", cell: (h) => h.service.name.en },
    {
      key: "chg",
      header: "Change (price / payout)",
      cell: (h) => `${h.from ? pair(h.from) : "New"} → ${pair(h.to)}`,
    },
    { key: "by", header: "Author", cell: (h) => h.author.full_name },
    { key: "note", header: "Note", cell: (h) => h.note },
  ];

  return (
    <DataTable
      title="Change history"
      actions={
        <select
          aria-label="Filter history by service"
          value={sid}
          onChange={(e) => setServiceId(e.target.value)}
          className={fieldClass}
        >
          <option value="">All services</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name.en}
            </option>
          ))}
        </select>
      }
      columns={columns}
      rows={rows}
      getRowId={(h) => `${h.service.id}:${h.version}:${h.effective_from}`}
      emptyMessage="No published changes yet."
    />
  );
}
