"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type AdminUserItem = {
  id: string;
  email: string;
  role: "user" | "admin";
  accountStatus: "active" | "suspended";
  plan: "free" | "pro";
  subscriptionStatus: "active" | "trialing" | "past_due" | "canceled" | "incomplete";
  subscriptionProvider: "stripe" | "manual";
  manualPlanExpiresAt: string | null;
  todayUsageCount: number;
  createdAt: string;
  updatedAt: string;
  deactivatedAt: string | null;
};

type AdminUsersClientProps = {
  currentUserId: string;
};

type UserQuery = {
  search: string;
  role: "all" | "user" | "admin";
  plan: "all" | "free" | "pro";
  status: "all" | "active" | "suspended";
};

const defaultQuery: UserQuery = {
  search: "",
  role: "all",
  plan: "all",
  status: "all"
};

function buildQueryString(query: UserQuery, cursor?: string | null) {
  const params = new URLSearchParams();
  if (query.search.trim()) {
    params.set("search", query.search.trim());
  }
  if (query.role !== "all") {
    params.set("role", query.role);
  }
  if (query.plan !== "all") {
    params.set("plan", query.plan);
  }
  if (query.status !== "all") {
    params.set("status", query.status);
  }
  if (cursor) {
    params.set("cursor", cursor);
  }
  params.set("limit", "20");
  return params.toString();
}

function formatDate(value: string | null) {
  if (!value) {
    return "-";
  }
  return new Date(value).toLocaleString();
}

function toDateTimeLocal(value: string | null): string {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const offset = date.getTimezoneOffset();
  const localTime = new Date(date.getTime() - offset * 60_000);
  return localTime.toISOString().slice(0, 16);
}

function toIsoOrNull(localValue: string): string | null {
  if (!localValue.trim()) {
    return null;
  }

  const parsed = new Date(localValue);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString();
}

export function AdminUsersClient({ currentUserId }: AdminUsersClientProps) {
  const [draftQuery, setDraftQuery] = useState<UserQuery>(defaultQuery);
  const [query, setQuery] = useState<UserQuery>(defaultQuery);

  const [items, setItems] = useState<AdminUserItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [planExpiryDrafts, setPlanExpiryDrafts] = useState<Record<string, string>>({});

  const queryKey = useMemo(() => JSON.stringify(query), [query]);

  async function loadUsers(options?: { reset?: boolean; cursor?: string | null }) {
    const isReset = Boolean(options?.reset);

    if (isReset) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }

    setMessage(null);

    try {
      const queryString = buildQueryString(query, options?.cursor ?? null);
      const response = await fetch(`/api/admin/users?${queryString}`);
      const data = await response.json();

      if (!response.ok) {
        setMessage(data.error?.message ?? "Failed to load users.");
        return;
      }

      const nextItems = (data.items ?? []) as AdminUserItem[];
      setItems((current) => (isReset ? nextItems : [...current, ...nextItems]));
      setCursor(data.cursor ?? null);
    } catch {
      setMessage("Failed to load users.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    loadUsers({ reset: true }).catch(() => setMessage("Failed to load users."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);

  async function onUpdateUser(
    userId: string,
    patch: {
      role?: "user" | "admin";
      status?: "active" | "suspended";
      plan?: "free" | "pro";
      manualPlanExpiresAt?: string | null;
    }
  ) {
    setSavingUserId(userId);
    setMessage(null);

    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(patch)
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error?.message ?? "Failed to update user.");
        return;
      }

      const updated = data.user as AdminUserItem;
      setItems((current) => current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
      setPlanExpiryDrafts((current) => ({
        ...current,
        [updated.id]: toDateTimeLocal(updated.manualPlanExpiresAt)
      }));
      if (data.updated) {
        setMessage(`Updated ${updated.email}.`);
      }
    } catch {
      setMessage("Failed to update user.");
    } finally {
      setSavingUserId(null);
    }
  }

  function onApplyFilters(event: FormEvent) {
    event.preventDefault();
    setItems([]);
    setCursor(null);
    setQuery({
      search: draftQuery.search,
      role: draftQuery.role,
      plan: draftQuery.plan,
      status: draftQuery.status
    });
  }

  return (
    <div className="stack" style={{ gap: "1rem" }}>
      <div className="card stack">
        <h1 style={{ margin: 0 }}>User Management</h1>
        <p className="muted" style={{ margin: 0 }}>
          Search and filter users, then update role, account status, and plan.
        </p>
      </div>

      <div className="card stack">
        <h2 style={{ margin: 0 }}>Filters</h2>
        <form className="stack" onSubmit={onApplyFilters}>
          <label className="stack">
            <span>Search Email</span>
            <input
              type="search"
              value={draftQuery.search}
              onChange={(event) =>
                setDraftQuery((current) => ({
                  ...current,
                  search: event.target.value
                }))
              }
              placeholder="user@example.com"
            />
          </label>

          <div className="row" style={{ flexWrap: "wrap" }}>
            <label className="stack" style={{ minWidth: "11rem" }}>
              <span>Role</span>
              <select
                value={draftQuery.role}
                onChange={(event) =>
                  setDraftQuery((current) => ({
                    ...current,
                    role: event.target.value as UserQuery["role"]
                  }))
                }
              >
                <option value="all">All</option>
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </label>

            <label className="stack" style={{ minWidth: "11rem" }}>
              <span>Plan</span>
              <select
                value={draftQuery.plan}
                onChange={(event) =>
                  setDraftQuery((current) => ({
                    ...current,
                    plan: event.target.value as UserQuery["plan"]
                  }))
                }
              >
                <option value="all">All</option>
                <option value="free">Free</option>
                <option value="pro">Pro</option>
              </select>
            </label>

            <label className="stack" style={{ minWidth: "11rem" }}>
              <span>Status</span>
              <select
                value={draftQuery.status}
                onChange={(event) =>
                  setDraftQuery((current) => ({
                    ...current,
                    status: event.target.value as UserQuery["status"]
                  }))
                }
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </label>
          </div>

          <div className="row">
            <button className="primary" type="submit" disabled={loading}>
              Apply Filters
            </button>
          </div>
        </form>
      </div>

      <div className="card stack">
        <h2 style={{ margin: 0 }}>Users</h2>
        {loading ? <p className="muted">Loading users...</p> : null}
        {message ? <p className="muted">{message}</p> : null}
        {!loading && items.length === 0 ? <p className="muted">No matching users.</p> : null}

        {items.length ? (
          <div className="table-wrap">
            <table className="admin-users-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Plan</th>
                  <th>Subscription</th>
                  <th>Provider</th>
                  <th>Pro Expiry</th>
                  <th>Today Usage</th>
                  <th>Created</th>
                  <th>Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const isSelf = item.id === currentUserId;
                  const demoteDisabled = isSelf && item.role === "admin";
                  const suspendDisabled = isSelf && item.accountStatus === "active";
                  const freePlanDisabled = item.plan === "free" || item.role === "admin";
                  const isSaving = savingUserId === item.id;

                  return (
                    <tr key={item.id} className={isSelf ? "admin-users-table__self" : undefined}>
                      <td>
                        <div className="stack" style={{ gap: "0.2rem" }}>
                          <strong>{item.email}</strong>
                          <span className="muted">ID: {item.id}</span>
                          {isSelf ? <span className="muted">Current account</span> : null}
                        </div>
                      </td>
                      <td>{item.role}</td>
                      <td>
                        {item.accountStatus}
                        {item.deactivatedAt ? (
                          <div className="muted">at {formatDate(item.deactivatedAt)}</div>
                        ) : null}
                      </td>
                      <td>
                        {item.plan}
                        {item.role === "admin" ? <div className="muted">Forced Pro</div> : null}
                      </td>
                      <td>{item.subscriptionStatus}</td>
                      <td>{item.subscriptionProvider}</td>
                      <td>{formatDate(item.manualPlanExpiresAt)}</td>
                      <td>{item.todayUsageCount}</td>
                      <td>{formatDate(item.createdAt)}</td>
                      <td>{formatDate(item.updatedAt)}</td>
                      <td>
                        <div className="admin-users-table__actions">
                          <button
                            className="secondary"
                            type="button"
                            disabled={isSaving || demoteDisabled}
                            onClick={() =>
                              onUpdateUser(item.id, {
                                role: item.role === "admin" ? "user" : "admin"
                              })
                            }
                          >
                            {item.role === "admin" ? "Set User" : "Set Admin"}
                          </button>
                          <button
                            className="secondary"
                            type="button"
                            disabled={isSaving || suspendDisabled}
                            onClick={() =>
                              onUpdateUser(item.id, {
                                status: item.accountStatus === "active" ? "suspended" : "active"
                              })
                            }
                          >
                            {item.accountStatus === "active" ? "Suspend" : "Activate"}
                          </button>
                          <button
                            className="secondary"
                            type="button"
                            disabled={isSaving || item.plan === "pro"}
                            onClick={() =>
                              onUpdateUser(item.id, {
                                plan: "pro"
                              })
                            }
                          >
                            Set Pro
                          </button>
                          <button
                            className="secondary"
                            type="button"
                            disabled={isSaving || freePlanDisabled}
                            onClick={() =>
                              onUpdateUser(item.id, {
                                plan: "free"
                              })
                            }
                          >
                            Set Free
                          </button>
                          <input
                            type="datetime-local"
                            value={planExpiryDrafts[item.id] ?? toDateTimeLocal(item.manualPlanExpiresAt)}
                            onChange={(event) =>
                              setPlanExpiryDrafts((current) => ({
                                ...current,
                                [item.id]: event.target.value
                              }))
                            }
                            disabled={isSaving || item.role === "admin"}
                            title="Optional expiry for manual Pro plan"
                          />
                          <button
                            className="secondary"
                            type="button"
                            disabled={isSaving || item.role === "admin"}
                            onClick={() => {
                              const localValue =
                                planExpiryDrafts[item.id] ?? toDateTimeLocal(item.manualPlanExpiresAt);
                              const iso = toIsoOrNull(localValue);
                              if (!iso) {
                                setMessage("Set a valid expiry datetime first.");
                                return;
                              }

                              onUpdateUser(item.id, {
                                plan: "pro",
                                manualPlanExpiresAt: iso
                              }).catch(() => setMessage("Failed to update user."));
                            }}
                          >
                            Set Pro Until
                          </button>
                          <button
                            className="secondary"
                            type="button"
                            disabled={isSaving || item.role === "admin"}
                            onClick={() =>
                              onUpdateUser(item.id, {
                                plan: "pro",
                                manualPlanExpiresAt: null
                              })
                            }
                          >
                            Clear Expiry
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}

        {cursor ? (
          <button
            className="secondary"
            type="button"
            disabled={loadingMore}
            onClick={() => loadUsers({ cursor })}
          >
            {loadingMore ? "Loading..." : "Load More"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
