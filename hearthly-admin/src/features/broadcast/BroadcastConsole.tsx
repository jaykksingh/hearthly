"use client";

import { DEMO_NOW_ISO } from "@/lib/demo-user";
import { Megaphone } from "lucide-react";
import { useState } from "react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import { fieldClass, FilterField } from "@/components/ui/FilterBar";
import { Panel } from "@/components/ui/Panel";
import { Pill } from "@/components/ui/Pill";
import { formatDateTime, formatTime } from "@/lib/format";
import { can } from "@/lib/access";

import { useNow } from "@/features/control/useNow";
import { Chip, Eyebrow } from "@/features/control/fields";
import {
  audienceCount,
  dltTemplates,
  seedBroadcasts,
  societies,
  trades,
} from "./data";
import type {
  BroadcastAudience,
  BroadcastChannel,
  BroadcastInput,
  BroadcastLanguage,
  BroadcastRow,
} from "./types";
import {
  channelLabel,
  dltGuard,
  languageLabel,
  MAX_CHARS,
  scheduleIso,
  statusLabel,
  statusTone,
  validateSchedule,
} from "./logic";
import { useStaffUser } from "@/lib/useStaffUser";

const SAMPLE_HI =
  "नमस्ते! दिवाली से पहले इस हफ़्ते ज़्यादा काम आएगा। रविवार को छुट्टी न लें। ऐप में अपनी उपलब्धता अपडेट करें।";

/** ADM-BRD-01/02: compose, target and send (or schedule) a message, with the DLT template guard. */
export function BroadcastConsole() {
  const staffUser = useStaffUser();
  const now = useNow();
  const canSend = can(staffUser.staff_role, "broadcast");
  const [history, setHistory] = useState<BroadcastRow[]>(() =>
    seedBroadcasts(),
  );

  const [audience, setAudience] = useState<BroadcastAudience>("workers");
  const [trade, setTrade] = useState("");
  const [society, setSociety] = useState("");
  const [language, setLanguage] = useState<BroadcastLanguage>("hi");
  const [channel, setChannel] = useState<BroadcastChannel>("whatsapp");
  const [message, setMessage] = useState(SAMPLE_HI);
  const [tplId, setTplId] = useState("");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("09:00");
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState<null | {
    tone: "success" | "danger";
    text: string;
  }>(null);

  const target = { audience, trade, society, language };
  const count = audienceCount(target);

  const guard = dltGuard(channel, audience, language, dltTemplates);
  const tpl = guard.approved.find((t) => t.id === tplId) ?? guard.approved[0];
  const text = channel === "sms" ? (tpl?.body ?? "") : message;
  const scheduleError =
    when === "later" ? validateSchedule(date, time, now) : null;
  const tooLong = text.length > MAX_CHARS;
  const blockedReason =
    guard.blocked ??
    (!text.trim() ? "Write a message to send." : null) ??
    (tooLong ? `Keep the message under ${MAX_CHARS} characters.` : null);
  const sendDisabled = !canSend || !!blockedReason || !!scheduleError;

  const tradeLabel = trades.find((t) => t.value === trade)?.label;
  const societyLabel = societies.find((s) => s.id === society)?.name;
  const who = `${tradeLabel ? tradeLabel.toLowerCase() + "s" : audience} ${
    societyLabel ? `in ${societyLabel}` : "across all societies"
  }`;

  const input = (): BroadcastInput => ({
    ...target,
    channel,
    message: text,
    ...(channel === "sms" && tpl ? { dlt_template_id: tpl.id } : {}),
    send_at: when === "later" ? scheduleIso(date, time) : null,
  });

  function send() {
    const inp = input();
    const scheduled = inp.send_at !== null;
    const row: BroadcastRow = {
      id: `bc-${history.length + 1}`,
      at: inp.send_at ?? DEMO_NOW_ISO,
      audience_label: `${audience === "workers" ? (tradeLabel ?? "Workers") : "Customers"}${societyLabel ? `, ${societyLabel}` : ""} · ${languageLabel[language]}`,
      channel,
      message: text,
      delivered: scheduled ? null : count,
      total: scheduled ? null : count,
      status: scheduled ? "scheduled" : "sent",
    };
    setHistory((h) => [row, ...h]);
    setNotice({
      tone: "success",
      text: scheduled
        ? `Scheduled for ${formatDateTime(row.at)}.`
        : `Sent to ${count.toLocaleString("en-IN")} people.`,
    });
    setConfirm(false);
  }

  function sendTest() {
    setNotice({ tone: "success", text: "Test message sent to you." });
  }

  const cols: Column<BroadcastRow>[] = [
    {
      key: "at",
      header: "Sent",
      cell: (r) => (
        <span className="whitespace-nowrap">{formatDateTime(r.at)}</span>
      ),
    },
    { key: "a", header: "Audience", cell: (r) => r.audience_label },
    { key: "c", header: "Channel", cell: (r) => channelLabel[r.channel] },
    {
      key: "m",
      header: "Message",
      cell: (r) => <span className="line-clamp-1 max-w-64">{r.message}</span>,
    },
    {
      key: "d",
      header: "Delivered",
      numeric: true,
      cell: (r) =>
        r.delivered === null ? (
          <span className="text-text-muted">Not sent yet</span>
        ) : (
          `${r.delivered} of ${r.total}`
        ),
    },
    {
      key: "s",
      header: "Status",
      cell: (r) => (
        <Pill tone={statusTone(r.status)}>
          {statusLabel(r.status, r.blocked_reason)}
        </Pill>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {!canSend && (
        <Banner tone="neutral">Only Ops and Admin can send broadcasts.</Banner>
      )}
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}
      <div className="flex flex-wrap items-start gap-4">
        <Panel title="Compose message" className="min-w-0 flex-[3_1_32rem]">
          {
            <>
              <div className="flex flex-col gap-4.5 p-4">
                <div className="flex flex-col gap-2">
                  <Eyebrow>Audience</Eyebrow>
                  <div className="flex flex-wrap gap-2">
                    <Chip
                      pressed={audience === "workers"}
                      onClick={() => setAudience("workers")}
                    >
                      Workers
                    </Chip>
                    <Chip
                      pressed={audience === "customers"}
                      onClick={() => {
                        setAudience("customers");
                        setTrade("");
                      }}
                    >
                      Customers
                    </Chip>
                  </div>
                </div>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(calc(var(--spacing)*45),1fr))] gap-3">
                  {audience === "workers" && (
                    <FilterField label="Trade" htmlFor="bc-trade">
                      <select
                        id="bc-trade"
                        value={trade}
                        onChange={(e) => setTrade(e.target.value)}
                        className={fieldClass}
                      >
                        <option value="">All trades</option>
                        {trades.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </FilterField>
                  )}
                  <FilterField label="Society" htmlFor="bc-society">
                    <select
                      id="bc-society"
                      value={society}
                      onChange={(e) => setSociety(e.target.value)}
                      className={fieldClass}
                    >
                      <option value="">All societies</option>
                      {societies.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </FilterField>
                  <FilterField label="Language" htmlFor="bc-lang">
                    <select
                      id="bc-lang"
                      value={language}
                      onChange={(e) =>
                        setLanguage(e.target.value as BroadcastLanguage)
                      }
                      className={fieldClass}
                    >
                      <option value="hi">Hindi</option>
                      <option value="en">English</option>
                    </select>
                  </FilterField>
                </div>
                <p className="text-caption text-text-muted" aria-live="polite">
                  {`${count.toLocaleString("en-IN")} ${who} will receive this message.`}
                </p>

                <div className="flex flex-col gap-2">
                  <Eyebrow>Channel</Eyebrow>
                  <div className="flex flex-wrap gap-2">
                    {(["whatsapp", "sms", "push"] as const).map((c) => (
                      <Chip
                        key={c}
                        pressed={channel === c}
                        onClick={() => setChannel(c)}
                      >
                        {channelLabel[c]}
                      </Chip>
                    ))}
                  </div>
                  <span className="text-caption text-text-muted">
                    SMS uses approved DLT templates. Sender ID and template are
                    picked for you when you choose SMS.
                  </span>
                  {channel === "sms" && guard.blocked && (
                    <Banner tone="danger">{guard.blocked}</Banner>
                  )}
                  {channel === "sms" && tpl && (
                    <FilterField label="DLT template" htmlFor="bc-tpl">
                      <select
                        id="bc-tpl"
                        value={tpl.id}
                        onChange={(e) => setTplId(e.target.value)}
                        className={fieldClass}
                      >
                        {guard.approved.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} · {t.sender_id}
                          </option>
                        ))}
                      </select>
                    </FilterField>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="bc-msg">
                    <Eyebrow>{`Message (${languageLabel[language]})`}</Eyebrow>
                  </label>
                  <textarea
                    id="bc-msg"
                    rows={4}
                    lang={language}
                    value={text}
                    readOnly={channel === "sms"}
                    onChange={(e) => setMessage(e.target.value)}
                    className="rounded-control border-2 border-ink px-3 py-2.5 text-body read-only:border-line read-only:bg-page"
                  />
                  <span
                    className={`text-right text-small ${tooLong ? "font-semibold text-rose-text" : "text-text-muted"}`}
                  >
                    {text.length.toLocaleString("en-IN")} of{" "}
                    {MAX_CHARS.toLocaleString("en-IN")} characters
                    {channel === "sms" && " · locked to the approved template"}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  <Eyebrow>Schedule</Eyebrow>
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip
                      pressed={when === "now"}
                      onClick={() => setWhen("now")}
                    >
                      Send now
                    </Chip>
                    <Chip
                      pressed={when === "later"}
                      onClick={() => setWhen("later")}
                    >
                      Schedule
                    </Chip>
                    {when === "later" && (
                      <>
                        <input
                          aria-label="Send date"
                          type="date"
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                          className={fieldClass}
                        />
                        <input
                          aria-label="Send time"
                          type="time"
                          value={time}
                          onChange={(e) => setTime(e.target.value)}
                          className={fieldClass}
                        />
                      </>
                    )}
                  </div>
                  {when === "later" && date && scheduleError && (
                    <span className="text-caption font-semibold text-rose-text">
                      {scheduleError}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2.5 border-t border-line px-4 py-3.5">
                {blockedReason && canSend && (
                  <span className="mr-auto self-center text-caption text-text-muted">
                    Sending is blocked: {blockedReason.split(". ")[0]}.
                  </span>
                )}
                <Button
                  variant="secondary"
                  disabled={sendDisabled}
                  onClick={sendTest}
                >
                  Send test to me
                </Button>
                <Button
                  disabled={sendDisabled}
                  onClick={() => setConfirm(true)}
                >
                  {when === "later" && !scheduleError
                    ? `Schedule for ${formatDateTime(scheduleIso(date, time)!)}`
                    : "Send message"}
                </Button>
              </div>
            </>
          }
        </Panel>

        <Panel
          title={`Preview · ${channelLabel[channel]}`}
          className="min-w-0 flex-[1_1_20rem]"
        >
          <div className="flex justify-center px-4 py-5">
            <div className="flex min-h-90 w-70 flex-col gap-2.5 rounded-sheet bg-indigo-soft px-3 pt-3.5 pb-5">
              <span className="text-center text-small font-semibold text-text-muted">
                Hearthly {audience === "workers" ? "Partner" : ""}
              </span>
              {text && (
                <div
                  lang={language}
                  className="max-w-11/12 self-start rounded-card rounded-bl-sm bg-surface px-3 py-2.5 text-body"
                >
                  {text}
                  <div className="mt-1 text-right text-eyebrow text-text-muted">
                    {formatTime(
                      when === "later" && date
                        ? (scheduleIso(date, time) ?? now)
                        : now,
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </Panel>
      </div>

      <DataTable
        title="History"
        columns={cols}
        rows={history}
        getRowId={(r) => r.id}
        emptyIcon={Megaphone}
        emptyMessage="No broadcasts yet."
      />

      {confirm && (
        <Dialog
          title={
            when === "later" ? "Schedule this message?" : "Send this message?"
          }
          onClose={() => setConfirm(false)}
        >
          <p className="text-body-s">
            {count.toLocaleString("en-IN")} {who} will get this{" "}
            {channelLabel[channel]} message in {languageLabel[language]}. Sent
            messages cannot be recalled.
          </p>
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button onClick={send}>
              {when === "later" ? "Schedule" : "Send"}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
