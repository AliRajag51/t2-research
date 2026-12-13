"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  ChevronRight,
  CreditCard,
  Download,
  FileCheck2,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  MapPin,
  Package,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { createCoaRecords } from "@/data/coa-records";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import type { AccountUser } from "@/lib/local-account";

interface AccountOrderItem {
  slug?: string;
  productSlug?: string;
  variantId?: string;
  variant_id?: string;
  name: string;
}
interface AccountOrder {
  id: string;
  order_number: string;
  status: string;
  total: number;
  items: AccountOrderItem[];
}
interface AccountAddress {
  id: string;
  label: string;
  full_name: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  postal_code: string;
}
interface AccountData {
  user: AccountUser | null;
  orders: AccountOrder[];
  addresses: AccountAddress[];
}
type Reload = () => Promise<void>;

const nav = [
  { slug: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { slug: "orders", label: "Orders", icon: Package },
  { slug: "downloads", label: "Downloads & COAs", icon: Download },
  { slug: "addresses", label: "Addresses", icon: MapPin },
  { slug: "details", label: "Account details", icon: UserRound },
  { slug: "password", label: "Password", icon: LockKeyhole },
  { slug: "payment-methods", label: "Payment methods", icon: CreditCard },
];
const input =
  "h-12 w-full rounded-xl border border-primary/15 bg-accent-light px-4 text-sm text-secondary outline-none transition-all duration-300 placeholder:text-muted/60 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/10";
const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    Number(n) || 0
  );
const emptyAddress = {
  label: "Shipping",
  full_name: "",
  address1: "",
  address2: "",
  city: "",
  state: "",
  postal_code: "",
};
async function api(
  action: string,
  data: object
): Promise<Record<string, unknown>> {
  const res = await fetch(`/api/account/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const json = (await res.json()) as Record<string, unknown>;
  if (!res.ok) throw new Error(String(json.error || "Request failed."));
  return json;
}
function Field({
  label,
  name,
  type = "text",
  value,
  onChange,
  required = true,
  minLength,
  autoComplete,
}: {
  label: string;
  name: string;
  type?: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
}) {
  return (
    <label className="block text-[14px] font-semibold text-secondary">
      {label}
      <input
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        className={`${input} mt-2`}
      />
    </label>
  );
}

function Button({
  children,
  busy = false,
}: {
  children: ReactNode;
  busy?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="btn-primary h-12 gap-2 px-6 sm:h-12 sm:px-7"
    >
      {busy && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none"
        />
      )}

      {busy ? "Please wait..." : children}
    </button>
  );
}
function Panel({
  title,
  subtitle,
  children,
  action,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-3xl border border-border bg-white p-4 sm:p-7">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-primary/10 pb-5">
        <div>
          <h2 className="font-heading text-xl font-semibold tracking-tight text-secondary sm:text-2xl">
            {title}
          </h2>

          {subtitle && (
            <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">
              {subtitle}
            </p>
          )}
        </div>

        {action}
      </header>

      {children}
    </section>
  );
}
function Empty({
  icon: Icon,
  title,
  description,
  href,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="bg-linear-to-br from-white via-accent-light to-accent relative isolate flex flex-col items-center overflow-hidden rounded-2xl border border-primary/10 px-5 py-10 text-center sm:py-12">
      <div className="relative flex size-20 items-center justify-center rounded-full border border-primary/15 bg-white/80 text-primary-dark shadow-sm">
        <span
          aria-hidden="true"
          className="absolute -inset-2 rounded-full border border-primary/20"
        />

        <Icon size={32} strokeWidth={1.4} aria-hidden="true" />
      </div>

      <h3 className="font-heading mt-6 text-xl font-semibold tracking-tight text-secondary">
        {title}
      </h3>

      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
        {description}
      </p>

      {href && (
        <Link href={href} className="btn-primary mt-5">
          {action}
        </Link>
      )}
    </div>
  );
}
function AuthForms({
  section,
  onSuccess,
}: {
  section: string;
  onSuccess: () => void;
}) {
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
  });

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const change = (e: ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({
      ...p,
      [e.target.name]: e.target.value,
    }));

  async function submit(e: FormEvent<HTMLFormElement>, action: string) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");

    try {
      const result = await api(action, form);

      if (action === "forgot") {
        setMessage(String(result.message));
      } else {
        onSuccess();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  /* ==========================================
     FORGOT PASSWORD
  ========================================== */

  if (section === "lost-password") {
    return (
      <div className="mx-auto max-w-lg py-10 sm:py-16">
        <section className="bg-linear-to-br from-white via-accent-light to-accent relative isolate overflow-hidden rounded-3xl border border-primary/15 p-5 shadow-sm sm:p-9">
          <header className="mb-7 text-center">
            <span className="mx-auto flex size-16 items-center justify-center rounded-2xl border border-primary/15 bg-white text-primary-dark shadow-sm">
              <LockKeyhole size={28} strokeWidth={1.5} />
            </span>

            <h2 className="font-heading mt-5 text-3xl font-semibold tracking-tight text-secondary">
              Reset Your Password.
            </h2>

            <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-muted">
              Enter your account email to request a password reset.
            </p>
          </header>

          <form onSubmit={(e) => submit(e, "forgot")} className="space-y-5">
            <Field
              label="Email address"
              name="email"
              type="email"
              value={form.email}
              onChange={change}
              autoComplete="email"
            />

            <button
              type="submit"
              disabled={busy}
              className="btn-primary w-full"
            >
              {busy ? "Please wait..." : "Request Password Reset"}
            </button>
          </form>

          {message && (
            <p
              role="status"
              className="mt-4 rounded-xl border border-primary/15 bg-white/80 p-3 text-xs leading-relaxed text-primary-dark"
            >
              {message}
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-100 bg-red-50 p-3 text-xs text-red-600"
            >
              {error}
            </p>
          )}

          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
            Development mode: reset links are printed in the server terminal.
          </p>

          <div className="mt-6 border-t border-primary/10 pt-5 text-center">
            <Link
              href="/account"
              className="text-sm font-semibold text-primary-dark underline-offset-4 hover:underline"
            >
              Back to Sign In
            </Link>
          </div>
        </section>
      </div>
    );
  }

  /* ==========================================
     LOGIN & REGISTRATION
  ========================================== */
  return (
    <div className="mx-auto max-w-5xl py-8 sm:py-12 lg:py-16">
      <div className="grid overflow-hidden rounded-3xl border border-primary/15 bg-white shadow-[0_10px_50px_rgba(8,13,16,0.04)] lg:grid-cols-2">
        {/* Sign In */}
        <section
          aria-labelledby="signin-heading"
          className="flex min-w-0 flex-col p-5 sm:p-8 lg:p-10"
        >
          <header className="mb-7">
            <span className="text-[10px] font-semibold tracking-widest text-primary-dark uppercase">
              Existing Customers
            </span>

            <h2
              id="signin-heading"
              className="font-heading mt-2 text-[clamp(1.8rem,3vw,2.4rem)] leading-tight font-semibold tracking-[-0.04em] text-secondary"
            >
              Welcome Back.
            </h2>

            <p className="mt-2 text-sm text-muted">
              Access your T2 Research Labs account.
            </p>
          </header>

          <form onSubmit={(e) => submit(e, "login")} className="space-y-5">
            <Field
              label="Email address"
              name="email"
              type="email"
              value={form.email}
              onChange={change}
              autoComplete="email"
            />

            <Field
              label="Password"
              name="password"
              type="password"
              value={form.password}
              onChange={change}
              autoComplete="current-password"
            />

            <div className="flex justify-end">
              <Link
                href="/account/lost-password"
                className="text-xs font-semibold text-primary-dark underline-offset-4 hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="btn-primary w-full"
            >
              {busy ? "Please wait..." : "Sign In"}
            </button>
          </form>

          {/* Account Benefits */}
          <div className="mt-auto pt-8">
            <div className="rounded-2xl border border-primary/10 bg-accent-light p-4 sm:p-5">
              <h3 className="font-heading text-sm font-semibold text-secondary">
                Your Research, Organized.
              </h3>

              <ul className="mt-3 space-y-3">
                {[
                  { icon: Package, label: "Manage your orders" },
                  { icon: FileCheck2, label: "Access batch documentation" },
                  { icon: MapPin, label: "Manage shipping addresses" },
                ].map(({ icon: Icon, label }) => (
                  <li
                    key={label}
                    className="flex items-center gap-3 text-xs text-muted"
                  >
                    <Icon
                      size={16}
                      strokeWidth={1.7}
                      className="shrink-0 text-primary-dark"
                      aria-hidden="true"
                    />

                    {label}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Create Account */}
        <section
          aria-labelledby="register-heading"
          className="bg-linear-to-br from-white via-accent-light to-accent relative isolate min-w-0 border-t border-primary/15 p-5 sm:p-8 lg:border-t-0 lg:border-l lg:p-10"
        >
          <header className="mb-7">
            <span className="text-[10px] font-semibold tracking-widest text-primary-dark uppercase">
              New Customers
            </span>

            <h2
              id="register-heading"
              className="font-heading mt-2 text-[clamp(1.8rem,3vw,2.4rem)] leading-tight font-semibold tracking-[-0.04em] text-secondary"
            >
              Create an Account.
            </h2>

            <p className="mt-2 text-sm text-muted">
              Manage your orders and research documents.
            </p>
          </header>

          <form onSubmit={(e) => submit(e, "register")} className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Field
                label="First name"
                name="first_name"
                value={form.first_name}
                onChange={change}
                autoComplete="given-name"
              />

              <Field
                label="Last name"
                name="last_name"
                value={form.last_name}
                onChange={change}
                autoComplete="family-name"
              />
            </div>

            <Field
              label="Email address"
              name="email"
              type="email"
              value={form.email}
              onChange={change}
              autoComplete="email"
            />

            <div>
              <Field
                label="Password"
                name="password"
                type="password"
                minLength={8}
                value={form.password}
                onChange={change}
                autoComplete="new-password"
              />

              <p className="mt-2 text-[11px] text-muted">
                Minimum 8 characters.
              </p>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="btn-primary w-full"
            >
              {busy ? "Please wait..." : "Create Account"}
            </button>

            <p className="flex items-center justify-center gap-2 text-[11px] text-muted">
              <LockKeyhole size={13} strokeWidth={1.7} />
              Your research account
            </p>
          </form>
        </section>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}
function Orders({ orders }: { orders: AccountOrder[] }) {
  return (
    <Panel
      title="Orders"
      subtitle="View your order history and current order status."
    >
      {orders.length ? (
        <div className="divide-y divide-border">
          {orders.map((o) => (
            <div
              key={o.id}
              className="flex justify-between gap-4 py-4 text-[15px]"
            >
              <div>
                <p className="text-primary font-semibold">{o.order_number}</p>
                <p className="mt-1 text-muted capitalize">
                  {o.status.replaceAll("_", " ")}
                </p>
              </div>
              <strong className="text-primary">{money(o.total)}</strong>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          icon={Package}
          title="No orders yet"
          description="No orders are recorded in your account yet."
          href="/shop"
          action="Browse compounds"
        />
      )}
    </Panel>
  );
}
function Downloads({ orders }: { orders: AccountOrder[] }) {
  const products = useCatalog();
  const coaRecords = useMemo(() => createCoaRecords(products), [products]);
  const docs: { key: string; name: string; lot: string; url: string }[] = [],
    seen = new Set<string>();
  for (const order of orders)
    for (const item of order.items || []) {
      const slug = item.slug || item.productSlug,
        variantId = item.variantId || item.variant_id;
      const record =
        coaRecords[`${slug}:${variantId}`] ||
        (variantId ? coaRecords[variantId] : undefined);
      if (!record?.pdfUrl || record.demo || !slug || !variantId) continue;
      const key = `${slug}:${variantId}:${record.lot || ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      docs.push({ key, name: item.name, lot: record.lot, url: record.pdfUrl });
    }
  return (
    <Panel
      title="Downloads & COAs"
      subtitle="Certificates associated with recorded orders."
    >
      {docs.length ? (
        <div className="space-y-4">
          {docs.map((d) => (
            <a
              key={d.key}
              target="_blank"
              rel="noopener noreferrer"
              href={d.url}
              className="text-primary flex items-center justify-between rounded-xl border border-border p-4"
            >
              <span>
                {d.name} · {d.lot}
              </span>
              <ArrowUpRight size={18} />
            </a>
          ))}
        </div>
      ) : (
        <Empty
          icon={FileCheck2}
          title="No documents available"
          description="Verified certificates for your orders will appear here when available."
          href="/coa"
          action="Browse CoA library"
        />
      )}
    </Panel>
  );
}
function Addresses({
  addresses,
  reload,
}: {
  addresses: AccountAddress[];
  reload: Reload;
}) {
  const [editing, setEditing] = useState(false),
    [form, setForm] = useState(emptyAddress),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const change = (e: ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  const edit = (row: AccountAddress | null) => {
    setForm(row ? { ...emptyAddress, ...row } : emptyAddress);
    setEditing(true);
    setError("");
  };
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("address-save", form);
      setEditing(false);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    if (!confirm("Remove this address?")) return;
    try {
      await api("address-delete", { id });
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Panel
      title="Addresses"
      subtitle="Manage your saved US shipping addresses."
      action={
        !editing && (
          <button
            type="button"
            onClick={() => edit(null)}
            className="btn-primary h-11! px-5!"
          >
            <Plus size={17} /> Add address
          </button>
        )
      }
    >
      {editing ? (
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Label"
              name="label"
              value={form.label}
              onChange={change}
            />
            <Field
              label="Full name"
              name="full_name"
              value={form.full_name}
              onChange={change}
            />
          </div>
          <Field
            label="Address line 1"
            name="address1"
            value={form.address1}
            onChange={change}
          />
          <Field
            label="Address line 2"
            name="address2"
            required={false}
            value={form.address2}
            onChange={change}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label="City"
              name="city"
              value={form.city}
              onChange={change}
            />
            <Field
              label="State"
              name="state"
              value={form.state}
              onChange={change}
            />
            <Field
              label="ZIP"
              name="postal_code"
              value={form.postal_code}
              onChange={change}
            />
          </div>
          <div className="flex gap-3">
            <Button busy={busy}>Save address</Button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-primary rounded-full border border-border px-5 text-[14px]"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : addresses.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {addresses.map((a) => (
            <article key={a.id} className="rounded-xl border border-border p-5">
              <strong className="text-primary">{a.label}</strong>
              <address className="mt-3 text-[14px] leading-7 text-muted not-italic">
                {a.full_name}
                <br />
                {a.address1} {a.address2}
                <br />
                {a.city}, {a.state} {a.postal_code}
              </address>
              <div className="mt-4 flex gap-4">
                <button
                  type="button"
                  onClick={() => edit(a)}
                  className="text-primary text-[14px] font-semibold"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => remove(a.id)}
                  className="flex items-center gap-1 text-[14px] text-red-600"
                >
                  <Trash2 size={15} /> Remove
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty
          icon={MapPin}
          title="No addresses saved"
          description="Add a shipping address to your account."
        />
      )}
      {error && (
        <p role="alert" className="mt-4 text-[14px] text-red-600">
          {error}
        </p>
      )}
    </Panel>
  );
}
function Details({ user, reload }: { user: AccountUser; reload: Reload }) {
  const [form, setForm] = useState({ ...user }),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const change = (e: ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("details", form);
      setNotice("Account details saved.");
      reload();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="Account details" subtitle="Keep your information up to date.">
      <form onSubmit={save} className="max-w-2xl space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="First name"
            name="first_name"
            value={form.first_name}
            onChange={change}
          />
          <Field
            label="Last name"
            name="last_name"
            value={form.last_name}
            onChange={change}
          />
        </div>
        <Field
          label="Email"
          name="email"
          type="email"
          value={form.email}
          onChange={change}
        />
        <Field
          label="Phone"
          name="phone"
          type="tel"
          required={false}
          value={form.phone || ""}
          onChange={change}
        />
        <Button busy={busy}>Save changes</Button>
        {notice && (
          <p role="status" className="text-primary text-[14px]">
            {notice}
          </p>
        )}
      </form>
    </Panel>
  );
}
function Password({
  resetToken,
  onSuccess,
}: {
  resetToken?: string;
  onSuccess?: () => void;
}) {
  const [form, setForm] = useState({
      current_password: "",
      password: "",
      confirm: "",
    }),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const change = (e: ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (form.password !== form.confirm) {
      setNotice("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await api(resetToken ? "reset" : "password", {
        ...form,
        token: resetToken,
      });
      setNotice(String(res.message));
      setForm({ current_password: "", password: "", confirm: "" });
      if (resetToken && onSuccess) setTimeout(onSuccess, 900);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel
      title={resetToken ? "Reset password" : "Change password"}
      subtitle="Use at least eight characters."
    >
      <form onSubmit={submit} className="max-w-xl space-y-5">
        {!resetToken && (
          <Field
            label="Current password"
            name="current_password"
            type="password"
            value={form.current_password}
            onChange={change}
          />
        )}
        <Field
          label="New password"
          name="password"
          type="password"
          minLength={8}
          value={form.password}
          onChange={change}
        />
        <Field
          label="Confirm password"
          name="confirm"
          type="password"
          minLength={8}
          value={form.confirm}
          onChange={change}
        />
        <Button busy={busy}>Update password</Button>
        {notice && (
          <p role="status" className="text-primary text-[14px]">
            {notice}
          </p>
        )}
      </form>
    </Panel>
  );
}

export default function AccountClient({
  section = "dashboard",
}: {
  section?: string;
}) {
  const router = useRouter(),
    params = useSearchParams(),
    token = params.get("token");
  const [data, setData] = useState<AccountData>({
      user: null,
      orders: [],
      addresses: [],
    }),
    [ready, setReady] = useState(false);
  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/account/me", { cache: "no-store" });
      setData((await res.json()) as AccountData);
    } catch {
      setData({ user: null, orders: [], addresses: [] });
    } finally {
      setReady(true);
    }
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);
  async function logout() {
    await api("logout", {});
    setData({ user: null, orders: [], addresses: [] });
    router.replace("/account");
  }
  const { user, orders, addresses } = data;
  const active = nav.find((n) => n.slug === section) || nav[0];
  return (
    <main className="min-h-screen bg-white">
      <header className="relative isolate overflow-hidden border-b border-primary/10 bg-linear-to-r from-primary/10 via-primary/5 to-primary/20">
        {/* Refracted Glass Background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[repeating-linear-gradient(90deg,rgba(13,195,234,0.12)_0px,rgba(13,195,234,0.05)_5px,transparent_15px,rgba(255,255,255,0.35)_30px,rgba(255,255,255,0.15)_38px)] mask-[linear-gradient(to_right,transparent_15%,black_100%)]"
        />

        {/* Gradient Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-white/30 via-transparent to-primary/5"
        />

        {/* Header Content */}
        <div className="relative mx-auto max-w-7xl px-4 pt-6 pb-8 text-left sm:px-6 sm:pt-8 sm:pb-10 lg:px-8 lg:pb-12">
          <h1 className="font-heading text-[clamp(2rem,4.5vw,3.25rem)] font-semibold leading-tight tracking-[-0.045em] text-secondary">
            {user && section !== "dashboard" ? (
              active.label
            ) : (
              <>
                Your <span className="text-primary">Account.</span>
              </>
            )}
          </h1>

          <p className="mt-3 max-w-lg font-sans text-sm leading-relaxed text-muted sm:text-base">
            {user
              ? "Manage your orders, profile, and research documents."
              : "Sign in or create your research account."}
          </p>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {!ready ? (
          <p role="status" className="py-16 text-[15px] text-muted">
            Loading account...
          </p>
        ) : section === "reset-password" && token ? (
          <div className="mx-auto max-w-xl py-12">
            <Password
              resetToken={token}
              onSuccess={() => router.replace("/account")}
            />
          </div>
        ) : !user ? (
          <AuthForms
            section={section}
            onSuccess={() => {
              reload();
              router.replace("/account");
            }}
          />
        ) : (
          <div className="grid items-start gap-7 py-10 lg:grid-cols-[260px_minmax(0,1fr)] lg:py-14">
            <aside className="overflow-hidden rounded-3xl border border-border bg-white p-3 lg:sticky lg:top-[calc(var(--header-offset,96px)+16px)]">
              {/* Profile */}
              <div className="bg-linear-to-br from-white via-accent-light to-accent flex items-center gap-3 rounded-2xl border border-primary/10 p-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-white text-lg font-bold text-primary-dark">
                  {user.first_name?.charAt(0)?.toUpperCase() || "R"}
                </span>

                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-secondary">
                    {user.first_name} {user.last_name}
                  </p>

                  <p className="mt-1 truncate text-[11px] text-muted">
                    {user.email}
                  </p>
                </div>
              </div>

              {/* Navigation */}
              <nav
                aria-label="Account sections"
                className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-1"
              >
                {nav.map(({ slug, label, icon: Icon }) => {
                  const selected = active.slug === slug;

                  return (
                    <Link
                      key={slug}
                      href={
                        slug === "dashboard" ? "/account" : `/account/${slug}`
                      }
                      aria-current={selected ? "page" : undefined}
                      className={`flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-3 text-xs font-semibold transition-all duration-300 sm:text-sm ${
                        selected
                          ? "border-primary/25 bg-primary/10 text-primary-dark"
                          : "border-transparent text-secondary/75 hover:bg-accent-light hover:text-primary-dark"
                      }`}
                    >
                      <Icon size={17} strokeWidth={1.7} className="shrink-0" />

                      <span>{label}</span>

                      {selected && (
                        <ChevronRight
                          size={15}
                          className="ml-auto hidden lg:block"
                        />
                      )}
                    </Link>
                  );
                })}
              </nav>

              {/* Logout */}
              <button
                type="button"
                onClick={logout}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-xs font-semibold text-red-600 transition-colors duration-300 hover:bg-red-100"
              >
                <LogOut size={16} strokeWidth={1.8} />
                Sign Out
              </button>
            </aside>
            <div className="min-w-0 space-y-5">
              {active.slug === "dashboard" && (
                <>
                  <div className="relative isolate overflow-hidden rounded-3xl border border-primary/15 bg-linear-to-br from-accent-light via-white to-accent p-6 sm:p-8">
                    <h2 className="font-heading text-[clamp(1.8rem,3vw,2.8rem)] font-semibold tracking-tight text-secondary">
                      Welcome,{" "}
                      <span className="text-primary-dark">
                        {user.first_name}.
                      </span>
                    </h2>

                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      Manage your orders, documentation, and account in one
                      place.
                    </p>
                  </div>
                  <Orders orders={orders.slice(0, 3)} />
                  <Panel title="Quick Access">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {nav.slice(1, 5).map(({ slug, label, icon: Icon }) => (
                        <Link
                          key={slug}
                          href={`/account/${slug}`}
                          className="flex items-center gap-3 rounded-xl border border-border bg-white p-5 text-sm font-semibold text-primary transition-colors hover:border-primary/30 hover:bg-accent-light"
                        >
                          <Icon size={21} />
                          {label}
                          <ArrowUpRight size={16} className="ml-auto" />
                        </Link>
                      ))}
                    </div>
                  </Panel>
                </>
              )}
              {active.slug === "orders" && <Orders orders={orders} />}
              {active.slug === "downloads" && <Downloads orders={orders} />}
              {active.slug === "addresses" && (
                <Addresses addresses={addresses} reload={reload} />
              )}
              {active.slug === "details" && (
                <Details key={user.id} user={user} reload={reload} />
              )}
              {active.slug === "password" && <Password />}
              {active.slug === "payment-methods" && (
                <Panel
                  title="Payment methods"
                  subtitle="Saved payment methods require an integrated payment provider."
                >
                  <Empty
                    icon={CreditCard}
                    title="No saved payment methods"
                    description="Card data is not stored by this local account system."
                  />
                </Panel>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
