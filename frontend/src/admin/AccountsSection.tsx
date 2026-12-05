import { RotateCcw, Trash2, UserCheck, UserPlus, Users, UserX } from "lucide-react";
import { useState, type FormEvent } from "react";

import { api, type Role } from "../api/client";
import { Badge, Button, Field, INPUT, Panel, Spinner, describedBy } from "../components/ui";
import { cn, kycLine } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { ROLE_LABEL, ROLE_TONE } from "../lib/roles";
import { useAppState } from "../state/store";
import { TABLE, TD, TH, useAdmin, when } from "./useAdmin";

const PENDING = {
  en: {
    title: (n: number) => `Waiting for approval (${n})`,
    lede: "Co-op, cold-storage and bank accounts that signed themselves up. Identity numbers are shown masked only.",
    none: "No accounts are waiting for approval.",
    approve: "Approve", reject: "Reject",
    approved: (name: string) => `${name} can log in now`,
    rejected: (name: string) => `${name}'s sign-up was rejected`,
    confirmReject: (name: string) => `Reject and delete the sign-up of "${name}"? This cannot be undone.`,
    signedUp: (at: string) => `Signed up ${at}`,
  },
  bn: {
    title: (n: number) => `অনুমোদনের অপেক্ষায় (${n})`,
    lede: "নিজে নিবন্ধন করা সমবায়, হিমাগার ও ব্যাংক অ্যাকাউন্ট। পরিচয়ের নম্বর শুধু ঢাকা রূপে দেখানো হয়।",
    none: "কোনো অ্যাকাউন্ট অনুমোদনের অপেক্ষায় নেই।",
    approve: "অনুমোদন দিন", reject: "বাতিল",
    approved: (name: string) => `${name} এখন লগইন করতে পারবেন`,
    rejected: (name: string) => `${name}-এর নিবন্ধন বাতিল হয়েছে`,
    confirmReject: (name: string) => `"${name}"-এর নিবন্ধন বাতিল করে মুছে ফেলবেন? এটি ফেরানো যাবে না।`,
    signedUp: (at: string) => `নিবন্ধন ${at}`,
  },
};

/** Self-registered desk accounts waiting for an admin: approve (PATCH active) or reject (DELETE). */
export function PendingAccounts() {
  const c = useCopy(PENDING);
  const lang = useAppState((s) => s.lang);
  const { data: users, busy, run } = useAdmin(api.adminUsers);
  const pending = (users ?? []).filter((u) => u.pending_review);
  return (
    <Panel title={c.title(pending.length)} icon={<UserCheck className="size-4 text-amber-700" aria-hidden />}>
      <p className="m-0 mb-3 text-sm text-muted">{c.lede}</p>
      {!users ? <Spinner /> : pending.length === 0 ? <p className="m-0 text-sm text-muted">{c.none}</p> : (
        <ul className="m-0 grid list-none gap-2.5 p-0">
          {pending.map((u) => (
            <li key={u.user_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-600/20 bg-amber-50/60 p-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold text-ink">{u.name}</span>
                  <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[lang][u.role]}</Badge>
                </div>
                <div className="text-sm text-ink">{[u.title, u.district].filter(Boolean).join(" · ")}</div>
                <div className="text-xs text-muted">
                  <span className="font-mono">{u.user_id}</span>
                  {u.kyc && <> · {kycLine(u.kyc)} · {u.kyc.phone_masked} · {c.signedUp(when(u.kyc.registered_at))}</>}
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="primary" disabled={busy !== null}
                  onClick={() => void run(`approve-${u.user_id}`, () => api.adminUpdateUser(u.user_id, { active: true }), c.approved(u.name))}>
                  {busy === `approve-${u.user_id}` ? <Spinner /> : <UserCheck className="size-4" aria-hidden />} {c.approve}
                </Button>
                <Button variant="quiet" className="text-rose-700" disabled={busy !== null}
                  onClick={() => window.confirm(c.confirmReject(u.name)) && void run(`reject-${u.user_id}`, () => api.adminDeleteUser(u.user_id), c.rejected(u.name))}>
                  <UserX className="size-4" aria-hidden /> {c.reject}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export const ROLES: Role[] = ["farmer", "coop", "storage", "buyer", "bank", "driver", "judge", "admin"];

const COPY = {
  en: {
    users: "Accounts",
    add: "Add a demo account",
    name: "Name",
    role: "Role",
    district: "District",
    titleField: "Description",
    passwordField: "Password (optional)",
    passwordHint: "Leave empty to use the demo password.",
    create: "Add account",
    headers: ["Account", "Role", "District", "Status", ""],
    active: "Active",
    disabled: "Disabled",
    pending: "Waiting for approval",
    approve: "Approve",
    enable: "Enable",
    disable: "Disable",
    remove: "Delete",
    you: "you",
    confirmDelete: (name: string) => `Delete the account "${name}"? This cannot be undone.`,
    resetUsers: "Restore the seeded accounts",
    confirmReset: "Replace every account with the seeded demo accounts?",
    saved: "Account saved",
    deleted: "Account deleted",
    restored: "Seeded accounts restored",
  },
  bn: {
    users: "অ্যাকাউন্ট",
    add: "ডেমো অ্যাকাউন্ট যোগ করুন",
    name: "নাম",
    role: "ভূমিকা",
    district: "জেলা",
    titleField: "বিবরণ",
    passwordField: "পাসওয়ার্ড (ঐচ্ছিক)",
    passwordHint: "খালি রাখলে ডেমো পাসওয়ার্ড থাকবে।",
    create: "যোগ করুন",
    headers: ["অ্যাকাউন্ট", "ভূমিকা", "জেলা", "অবস্থা", ""],
    active: "সক্রিয়",
    disabled: "বন্ধ",
    pending: "অনুমোদনের অপেক্ষায়",
    approve: "অনুমোদন দিন",
    enable: "চালু",
    disable: "বন্ধ করুন",
    remove: "মুছুন",
    you: "আপনি",
    confirmDelete: (name: string) => `"${name}" অ্যাকাউন্ট মুছবেন? এটি ফেরানো যাবে না।`,
    resetUsers: "মূল অ্যাকাউন্টগুলো ফিরিয়ে আনুন",
    confirmReset: "সব অ্যাকাউন্ট বদলে মূল ডেমো অ্যাকাউন্টগুলো ফিরিয়ে আনবেন?",
    saved: "অ্যাকাউন্ট সংরক্ষিত",
    deleted: "অ্যাকাউন্ট মুছে ফেলা হয়েছে",
    restored: "মূল অ্যাকাউন্ট ফিরেছে",
  },
};

export function AccountsSection() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const me = useAppState((s) => s.user);
  const { data: users, busy, run } = useAdmin(api.adminUsers);
  const [form, setForm] = useState({ name: "", role: "farmer" as Role, district: "", title: "", password: "" });

  const create = (event: FormEvent) => {
    event.preventDefault();
    void run("create", async () => {
      await api.adminCreateUser({ ...form, password: form.password || undefined });
      setForm({ name: "", role: form.role, district: "", title: "", password: "" });
    }, c.saved);
  };

  return (
    <div className="grid gap-5 2xl:grid-cols-3">
      <Panel className="2xl:col-span-2" title={c.users} icon={<Users className="size-4" aria-hidden />}
        actions={
          <Button variant="quiet" disabled={busy !== null}
            onClick={() => window.confirm(c.confirmReset) && void run("reset", api.adminResetUsers, c.restored)}>
            <RotateCcw className="size-4" aria-hidden /> {c.resetUsers}
          </Button>
        }>
        {!users ? <Spinner /> : (
          <div className="scroll-thin -mx-1 overflow-x-auto">
            <table className={TABLE}>
              <thead><tr className="border-b border-line">{c.headers.map((h, i) => <th key={i} scope="col" className={TH}>{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => {
                  const self = u.user_id === me?.user_id;
                  return (
                    <tr key={u.user_id} className={cn(!u.active && "text-muted")}>
                      <td className={TD}>
                        <div className="font-semibold">{u.name}{self && <span className="ml-1.5 text-xs font-normal text-muted">({c.you})</span>}</div>
                        <div className="font-mono text-xs text-muted">{u.user_id}{u.title ? ` · ${u.title}` : ""}</div>
                      </td>
                      <td className={TD}>
                        <select aria-label={`${c.role}: ${u.name}`} value={u.role} disabled={busy !== null || self}
                          onChange={(e) => void run(`role-${u.user_id}`, () => api.adminUpdateUser(u.user_id, { role: e.target.value as Role }), c.saved)}
                          className={cn(INPUT, "w-auto px-2 text-sm sm:min-h-9")}>
                          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[lang][r]}</option>)}
                        </select>
                      </td>
                      <td className={TD}>{u.district || "—"}</td>
                      <td className={TD}>
                        {u.pending_review ? <Badge tone="amber">{c.pending}</Badge>
                          : <Badge tone={u.active ? ROLE_TONE[u.role] : "slate"}>{u.active ? c.active : c.disabled}</Badge>}
                      </td>
                      <td className={TD}>
                        <div className="flex justify-end gap-1">
                          <Button variant="quiet" disabled={busy !== null || self}
                            onClick={() => void run(`active-${u.user_id}`, () => api.adminUpdateUser(u.user_id, { active: u.pending_review ? true : !u.active }), c.saved)}>
                            {u.pending_review ? c.approve : u.active ? c.disable : c.enable}
                          </Button>
                          <Button variant="quiet" className="text-rose-700" disabled={busy !== null || self} aria-label={`${c.remove}: ${u.name}`}
                            onClick={() => window.confirm(c.confirmDelete(u.name)) && void run(`del-${u.user_id}`, () => api.adminDeleteUser(u.user_id), c.deleted)}>
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel className="content-start" title={c.add} icon={<UserPlus className="size-4" aria-hidden />}>
        <form onSubmit={create} className="grid gap-3">
          <Field id="acct-name" label={c.name}>
            <input id="acct-name" required minLength={2} maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={INPUT} />
          </Field>
          <Field id="acct-role" label={c.role}>
            <select id="acct-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} className={INPUT}>
              {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[lang][r]}</option>)}
            </select>
          </Field>
          <Field id="acct-district" label={c.district}>
            <input id="acct-district" maxLength={40} value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className={INPUT} />
          </Field>
          <Field id="acct-title" label={c.titleField}>
            <input id="acct-title" maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={INPUT} />
          </Field>
          <Field id="acct-password" label={c.passwordField} hint={c.passwordHint}>
            <input id="acct-password" type="password" autoComplete="new-password" minLength={6} maxLength={128} value={form.password}
              aria-describedby={describedBy("acct-password", { hint: c.passwordHint })}
              onChange={(e) => setForm({ ...form, password: e.target.value })} className={INPUT} />
          </Field>
          <Button variant="primary" type="submit" disabled={busy !== null}>
            {busy === "create" ? <Spinner /> : <UserPlus className="size-4" aria-hidden />} {c.create}
          </Button>
        </form>
      </Panel>
    </div>
  );
}
