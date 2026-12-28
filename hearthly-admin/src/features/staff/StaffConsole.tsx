"use client";

import { Users } from "lucide-react";
import { useState } from "react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import { fieldClass } from "@/components/ui/FilterBar";
import { Panel } from "@/components/ui/Panel";
import { Pill } from "@/components/ui/Pill";
import { staffRoleLabel } from "@/lib/access";
import { formatDate, formatDateTime } from "@/lib/format";
import { Drawer } from "@/features/control/Drawer";
import { can } from "@/lib/access";
import { ActionDialog } from "@/features/ops/ActionDialog";

import type { StaffRole } from "@/types";
import {
  apiErrorMessage,
  useChangeStaffRoleMutation,
  useGetTwoStepPolicyQuery,
  useInviteStaffMutation,
  useListStaffInvitesQuery,
  useListStaffQuery,
  useResetStaffMfaMutation,
  useRevokeStaffInviteMutation,
  useSetTwoStepPolicyMutation,
} from "@/store/api";
import type { TwoStepPolicy as Policy } from "@/lib/api/types";
import { useToast } from "@/store/toast";
import {
  matrixRows,
  missingTwoStep,
  roleOptions,
  ROLES,
  validateEmail,
  validRequiredBy,
} from "./logic";
import type { StaffInvite, StaffMember } from "./types";
import { useStaffUser } from "@/lib/useStaffUser";

const ymdLabel = (ymd: string) => formatDate(`${ymd}T00:00:00+05:30`);

/**
 * ADM-STF-01..04 (+ ADM-AUTH-04): staff list, invites, roles matrix, two-step by a date.
 * super_admin only. hearthly-api serves the staff list, "Reset two-step", invites
 * (GET/POST /admin/staff/invites, DELETE /admin/staff/invites/:id) and role changes
 * (PATCH /admin/staff/:userId) and the two-step deadline (GET/PUT
 * /admin/staff/two-step-policy).
 */
export function StaffConsole() {
  const staffUser = useStaffUser();
  const isAdmin = can(staffUser.staff_role, "admin");
  const list = useListStaffQuery(undefined, { skip: !isAdmin });
  const [resetMfa, { isLoading: resetting }] = useResetStaffMfaMutation();
  const toast = useToast();
  const [resetError, setResetError] = useState<string | null>(null);
  const invitesQuery = useListStaffInvitesQuery(undefined, { skip: !isAdmin });
  const policy = useGetTwoStepPolicyQuery(undefined, { skip: !isAdmin });
  const requiredBy = policy.data?.required_by ?? null;
  const [notice, setNotice] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<StaffMember | null>(null);
  const [editTarget, setEditTarget] = useState<StaffMember | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<StaffInvite | null>(null);

  if (!isAdmin) return null;

  const staff: StaffMember[] = (list.data ?? []).map((s) => ({
    user_id: s.user_id,
    full_name: s.full_name ?? "",
    email: s.email ?? "",
    staff_role: s.staff_role,
    mfa_enrolled: s.mfa_enrolled,
    created_at: s.created_at,
    last_sign_in_at: null,
    // The API sends the deadline per person; older APIs only have the policy.
    mfa_required_by:
      s.mfa_required_by !== undefined
        ? s.mfa_required_by
        : s.mfa_enrolled
          ? null
          : requiredBy,
  }));
  const label = (s: StaffMember) => s.full_name || s.email;

  const columns: Column<StaffMember>[] = [
    {
      key: "name",
      header: "Name",
      cell: (s) => (
        <span className="flex flex-col leading-snug">
          <span className="font-semibold">{s.full_name}</span>
          <span className="text-small text-text-muted">{s.email}</span>
        </span>
      ),
    },
    {
      key: "role",
      header: "Role",
      cell: (s) => (
        <Pill tone={s.staff_role === "super_admin" ? "neutral" : "neutral"}>
          {s.staff_role === "super_admin"
            ? "Admin"
            : staffRoleLabel[s.staff_role]}
        </Pill>
      ),
    },
    {
      key: "mfa",
      header: "Two-step sign-in",
      cell: (s) =>
        s.mfa_enrolled ? (
          <Pill tone="success">On</Pill>
        ) : (
          <Pill tone="danger">
            {s.mfa_required_by
              ? `Off, required by ${ymdLabel(s.mfa_required_by).replace(/^\w+, /, "")}`
              : "Off"}
          </Pill>
        ),
    },
    {
      key: "last",
      header: "Last sign-in",
      cell: (s) =>
        s.last_sign_in_at ? formatDateTime(s.last_sign_in_at) : "Never",
    },
    {
      key: "action",
      header: "Actions",
      cell: (s) => {
        const self = s.user_id === staffUser.id;
        return (
          <span className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              disabled={self}
              onClick={() => setEditTarget(s)}
              aria-label={`Edit role for ${label(s)}`}
            >
              Edit
            </Button>
            <Button
              variant="destructive"
              disabled={!s.mfa_enrolled || self}
              onClick={() => setResetTarget(s)}
              aria-label={`Reset two-step for ${label(s)}`}
            >
              Reset two-step
            </Button>
          </span>
        );
      },
    },
  ];

  const pending = missingTwoStep(staff);
  const invites = invitesQuery.data ?? [];

  return (
    <div className="flex flex-col gap-5">
      {notice && <Banner tone="success">{notice}</Banner>}

      <DataTable
        title="Staff"
        actions={
          <Button onClick={() => setInviteOpen(true)}>Invite staff</Button>
        }
        columns={columns}
        rows={staff}
        getRowId={(s) => s.user_id}
        loading={list.isLoading}
        error={list.isError ? apiErrorMessage(list.error) : null}
        onRetry={() => void list.refetch()}
        emptyIcon={Users}
        emptyMessage="No staff members yet."
        footer={
          <div className="flex flex-col gap-2 text-caption text-text-muted">
            <p>
              Lost phone? Resetting removes the authenticator. The person sets
              up a new one at their next sign-in. Resets are recorded in the
              audit log.
            </p>
            <PendingInvites
              invites={invites}
              loading={invitesQuery.isLoading}
              error={
                invitesQuery.isError
                  ? apiErrorMessage(invitesQuery.error)
                  : null
              }
              onRetry={() => void invitesQuery.refetch()}
              onRevoke={setRevokeTarget}
            />
          </div>
        }
      />

      <TwoStepPolicy
        // Starts again from the stored value whenever it changes (after a save or a load).
        key={policy.data?.updated_at ?? "none"}
        policy={policy.data}
        loading={policy.isLoading}
        loadError={policy.isError ? apiErrorMessage(policy.error) : null}
        onRetry={() => void policy.refetch()}
        missing={pending.length}
        onSaved={(d) =>
          setNotice(
            d
              ? `Two-step is now required by ${ymdLabel(d)}.`
              : "The two-step deadline was removed.",
          )
        }
      />

      <RolesMatrix />

      {inviteOpen && (
        <InviteDrawer
          existing={[
            ...staff.map((s) => s.email),
            // An expired invite can be replaced by inviting the email again.
            ...invites.filter((i) => !i.expired).map((i) => i.email),
          ]}
          onClose={() => setInviteOpen(false)}
          onInvited={(inv) => {
            setInviteOpen(false);
            setNotice(
              `Invite sent to ${inv.email} as ${staffRoleLabel[inv.staff_role]}.`,
            );
          }}
        />
      )}

      {editTarget && (
        <EditRoleDialog
          member={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={(role) => {
            setNotice(`${label(editTarget)} is now ${staffRoleLabel[role]}.`);
            setEditTarget(null);
          }}
        />
      )}

      {revokeTarget && (
        <RevokeInviteDialog
          invite={revokeTarget}
          onClose={() => setRevokeTarget(null)}
          onRevoked={() => {
            setNotice(`Invite for ${revokeTarget.email} revoked.`);
            setRevokeTarget(null);
          }}
        />
      )}

      {resetTarget && (
        <Dialog
          title="Reset two-step sign-in?"
          busy={resetting}
          onClose={() => {
            setResetTarget(null);
            setResetError(null);
          }}
        >
          <p className="text-body-s">
            This removes the authenticator for{" "}
            <strong className="font-semibold">{label(resetTarget)}</strong>.
            They are signed out on every device and will be asked to set up a
            new one at their next sign-in.
          </p>
          {resetError && <Banner tone="danger">{resetError}</Banner>}
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button
              variant="secondary"
              disabled={resetting}
              onClick={() => {
                setResetTarget(null);
                setResetError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={resetting}
              onClick={async () => {
                setResetError(null);
                try {
                  await resetMfa(resetTarget.user_id).unwrap();
                } catch (e) {
                  setResetError(apiErrorMessage(e));
                  return;
                }
                toast.success(
                  `Two-step sign-in reset for ${label(resetTarget)}. They have been signed out and will set up a new authenticator when they sign in again.`,
                );
                setResetTarget(null);
              }}
            >
              Reset
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function TwoStepPolicy({
  policy,
  loading,
  loadError,
  onRetry,
  missing,
  onSaved,
}: {
  policy: Policy | undefined;
  loading: boolean;
  loadError: string | null;
  onRetry: () => void;
  missing: number;
  onSaved: (d: string | null) => void;
}) {
  const requiredBy = policy?.required_by ?? null;
  const [date, setDate] = useState(requiredBy ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [save, { isLoading: saving }] = useSetTwoStepPolicyMutation();

  const store = async (d: string | null) => {
    setErr(null);
    try {
      await save(d).unwrap();
    } catch (e) {
      setErr(apiErrorMessage(e));
      return false;
    }
    onSaved(d);
    return true;
  };

  return (
    <Panel
      title="Require two-step sign-in"
      bodyClassName="flex flex-col gap-3 p-4"
    >
      <p className="text-body-s text-text-muted">
        Every staff member has to set up two-step sign-in before they can use
        the console: they are asked for it at their next sign-in. People who
        have not done it yet are flagged with this date.{" "}
        {missing > 0
          ? `${missing} ${missing === 1 ? "person has" : "people have"} not set it up yet.`
          : "Everyone has set it up."}
      </p>
      {loadError ? (
        <Banner tone="danger">
          Could not load the deadline: {loadError}{" "}
          <button type="button" className="underline" onClick={onRetry}>
            Try again
          </button>
        </Banner>
      ) : null}
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="flex flex-col gap-1">
          <label
            htmlFor="stf-required"
            className="text-small font-semibold text-text-muted"
          >
            Required by
          </label>
          <input
            id="stf-required"
            type="date"
            value={date}
            disabled={loading || saving}
            onChange={(e) => {
              setDate(e.target.value);
              setErr(null);
            }}
            className={fieldClass}
          />
        </div>
        <Button
          loading={saving}
          disabled={loading || !!loadError || date === (requiredBy ?? "")}
          onClick={() => {
            if (!validRequiredBy(date))
              return setErr("Choose today or a later date.");
            void store(date);
          }}
        >
          Save date
        </Button>
        <Button
          variant="secondary"
          disabled={!requiredBy || saving}
          onClick={() => setConfirmRemove(true)}
        >
          Remove deadline
        </Button>
      </div>
      {policy?.updated_at && (
        <span className="text-caption text-text-muted">
          {policy.required_by ? "Set" : "Removed"}
          {policy.updated_by_name
            ? ` by ${policy.updated_by_name}`
            : ""} on {formatDateTime(policy.updated_at)}. Changes are recorded
          in the audit log.
        </span>
      )}
      {confirmRemove && (
        <ActionDialog
          title="Remove the two-step deadline?"
          confirmLabel="Remove deadline"
          destructive
          onClose={() => setConfirmRemove(false)}
          onConfirm={async () => {
            setConfirmRemove(false);
            if (await store(null)) setDate("");
          }}
        >
          <p>
            Staff without two-step will no longer be flagged with a date. They
            still have to set it up at their next sign-in before they can use
            the console.
          </p>
        </ActionDialog>
      )}
      {err && (
        <span
          role="alert"
          className="text-caption font-semibold text-rose-text"
        >
          {err}
        </span>
      )}
    </Panel>
  );
}

function RolesMatrix() {
  const rows = matrixRows();
  return (
    <Panel title="Roles matrix" bodyClassName="overflow-x-auto">
      <table className="w-full min-w-160 border-collapse text-body-s">
        <caption className="sr-only">Which role can open which area</caption>
        <thead>
          <tr className="text-left text-small font-semibold text-text-muted">
            <th scope="col" className="px-4 py-2.5">
              Area
            </th>
            {ROLES.map((r) => (
              <th key={r} scope="col" className="px-2 py-2.5 text-center">
                {r === "super_admin" ? "Admin" : staffRoleLabel[r]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.area} className="border-t border-line">
              <th scope="row" className="px-4 py-2.5 text-left font-normal">
                {row.label}
              </th>
              {ROLES.map((r) => (
                <td key={r} className="px-2 py-2.5 text-center">
                  {row.roles.includes(r) ? (
                    <span aria-label="Allowed" className="font-bold text-leaf">
                      &#10003;
                    </span>
                  ) : (
                    <span aria-label="Not allowed" className="text-text-muted">
                      -
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-line px-4 py-3 text-caption text-text-muted">
        The API enforces this table on every admin route and the sidebar hides
        what a role cannot open.
      </p>
    </Panel>
  );
}

function PendingInvites({
  invites,
  loading,
  error,
  onRetry,
  onRevoke,
}: {
  invites: StaffInvite[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onRevoke: (i: StaffInvite) => void;
}) {
  if (loading) return <p>Loading invites…</p>;
  if (error)
    return (
      <p className="flex flex-wrap items-center gap-2">
        <span>Could not load the pending invites: {error}</span>
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      </p>
    );
  if (invites.length === 0) return <p>No pending invites.</p>;
  return (
    <ul className="flex flex-col gap-1.5">
      {invites.map((i) => (
        <li key={i.id} className="flex flex-wrap items-center gap-2">
          <span>
            {i.expired ? "Invite expired" : "Invite pending"}: {i.email} as{" "}
            {staffRoleLabel[i.staff_role]}, sent {formatDate(i.created_at)}
            {i.invited_by_name ? ` by ${i.invited_by_name}` : ""}.{" "}
            {i.expired
              ? "Invite them again to send a new link."
              : `The link works until ${formatDateTime(i.expires_at)}.`}
          </span>
          <Button
            variant="secondary"
            aria-label={`Revoke invite for ${i.email}`}
            onClick={() => onRevoke(i)}
          >
            Revoke
          </Button>
        </li>
      ))}
    </ul>
  );
}

function InviteDrawer({
  existing,
  onClose,
  onInvited,
}: {
  existing: string[];
  onClose: () => void;
  onInvited: (invite: StaffInvite) => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("ops");
  const [err, setErr] = useState<string | null>(null);
  const [invite, { isLoading }] = useInviteStaffMutation();
  return (
    <Drawer title="Invite staff" onClose={onClose} busy={isLoading}>
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const m = validateEmail(email, existing);
          if (m) return setErr(m);
          try {
            const created = await invite({
              email: email.trim().toLowerCase(),
              staff_role: role,
            }).unwrap();
            onInvited(created);
          } catch (error) {
            setErr(apiErrorMessage(error));
          }
        }}
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="inv-email" className="text-body-s font-semibold">
            Work email
          </label>
          <input
            id="inv-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErr(null);
            }}
            aria-invalid={err ? true : undefined}
            aria-describedby={err ? "inv-email-error" : undefined}
            className="h-12 rounded-control border border-line px-3.5"
          />
          {err && (
            <span
              id="inv-email-error"
              role="alert"
              className="text-caption font-semibold text-rose-text"
            >
              {err}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="inv-role" className="text-body-s font-semibold">
            Role
          </label>
          <select
            id="inv-role"
            value={role}
            onChange={(e) => setRole(e.target.value as StaffRole)}
            className="h-12 rounded-control border border-line px-3.5"
          >
            {roleOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <p className="text-caption text-text-muted">
          They get an email link that works once for 7 days. They choose their
          name and password, then set up two-step sign-in at their first
          sign-in.
        </p>
        <div className="flex justify-end gap-2.5">
          <Button variant="secondary" disabled={isLoading} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={isLoading}>
            Send invite
          </Button>
        </div>
      </form>
    </Drawer>
  );
}

function RevokeInviteDialog({
  invite,
  onClose,
  onRevoked,
}: {
  invite: StaffInvite;
  onClose: () => void;
  onRevoked: () => void;
}) {
  const [revoke, { isLoading }] = useRevokeStaffInviteMutation();
  const [err, setErr] = useState<string | null>(null);
  return (
    <Dialog title="Revoke this invite?" busy={isLoading} onClose={onClose}>
      <p className="text-body-s">
        <strong className="font-semibold">{invite.email}</strong> will no longer
        be able to join as {staffRoleLabel[invite.staff_role]}: the link in
        their email stops working at once. You can invite them again later.
      </p>
      {err && <Banner tone="danger">{err}</Banner>}
      <div className="flex justify-end gap-2.5">
        <Button variant="secondary" disabled={isLoading} onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          loading={isLoading}
          onClick={async () => {
            setErr(null);
            try {
              await revoke(invite.id).unwrap();
            } catch (e) {
              setErr(apiErrorMessage(e));
              return;
            }
            onRevoked();
          }}
        >
          Revoke invite
        </Button>
      </div>
    </Dialog>
  );
}

function EditRoleDialog({
  member,
  onClose,
  onSaved,
}: {
  member: StaffMember;
  onClose: () => void;
  onSaved: (r: StaffRole) => void;
}) {
  const [role, setRole] = useState<StaffRole>(member.staff_role);
  const [change, { isLoading }] = useChangeStaffRoleMutation();
  const [err, setErr] = useState<string | null>(null);
  return (
    <Dialog
      title={`Edit role for ${member.full_name || member.email}`}
      busy={isLoading}
      onClose={onClose}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-role" className="text-body-s font-semibold">
          Role
        </label>
        <select
          id="edit-role"
          value={role}
          disabled={isLoading}
          onChange={(e) => {
            setRole(e.target.value as StaffRole);
            setErr(null);
          }}
          className="h-12 rounded-control border border-line px-3.5"
        >
          {roleOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <p className="text-caption text-text-muted">
        The new role applies at once. They are signed out on every device and
        sign in again to see what the new role can open. The change is recorded
        in the audit log.
      </p>
      {err && <Banner tone="danger">{err}</Banner>}
      <div className="flex justify-end gap-2.5">
        <Button variant="secondary" disabled={isLoading} onClick={onClose}>
          Cancel
        </Button>
        <Button
          disabled={role === member.staff_role}
          loading={isLoading}
          onClick={async () => {
            setErr(null);
            try {
              await change({
                userId: member.user_id,
                staff_role: role,
              }).unwrap();
            } catch (e) {
              setErr(apiErrorMessage(e));
              return;
            }
            onSaved(role);
          }}
        >
          Save role
        </Button>
      </div>
    </Dialog>
  );
}
