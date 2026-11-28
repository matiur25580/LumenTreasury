import { useCallback, useEffect, useState, type FormEvent } from "react";

const API = "/api/v1";
type Organization = { id: string; name: string; slug: string; role: string };
type User = { id: string; email: string; fullName: string };
type Session = { accessToken: string; user: User; organizations: Organization[] };
type Account = { _id: string; accountReference: string; accountName: string; currency: string; status: string };
type Position = { _id: string; amount: string | { $numberDecimal: string }; currency: string; asOf: string; source: string; note?: string; bankAccountId: string | { accountReference: string; accountName: string } };
type Summary = { currency: string; total: string; accountCount: number; latestAsOf: string };

async function readJson<T>(response: Response): Promise<T> {
  const body = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(body?.error?.message ?? "The request could not be completed.");
  return body as T;
}
function localDateTime() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}
function amountText(value: Position["amount"] | string) {
  return typeof value === "object" && value !== null ? value.$numberDecimal : String(value);
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [organizationId, setOrganizationId] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authForm, setAuthForm] = useState({ fullName: "", email: "", password: "", organizationName: "" });
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [view, setView] = useState<"overview" | "positions">("overview");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [summary, setSummary] = useState<Summary[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ bankAccountId: "", amount: "", asOf: localDateTime(), note: "" });

  const request = useCallback(async <T,>(path: string, init: RequestInit = {}) => {
    if (!session) throw new Error("Sign in to continue.");
    const response = await fetch(API + path, {
      ...init,
      credentials: "include",
      headers: {
        Authorization: "Bearer " + session.accessToken,
        "X-Organization-Id": organizationId,
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
    return readJson<T>(response);
  }, [session, organizationId]);

  const restoreSession = useCallback(async () => {
    try {
      const refreshResponse = await fetch(API + "/auth/refresh", { method: "POST", credentials: "include" });
      if (!refreshResponse.ok) return;
      const refreshed = await readJson<{ data: { accessToken: string } }>(refreshResponse);
      const profileResponse = await fetch(API + "/auth/me", { credentials: "include", headers: { Authorization: "Bearer " + refreshed.data.accessToken } });
      const profile = await readJson<{ data: { user: { _id: string; email: string; fullName: string }; organizations: Organization[] } }>(profileResponse);
      const next = { accessToken: refreshed.data.accessToken, user: { id: profile.data.user._id, email: profile.data.user.email, fullName: profile.data.user.fullName }, organizations: profile.data.organizations };
      setSession(next);
      setOrganizationId(next.organizations[0]?.id ?? "");
    } catch { /* No valid refresh cookie: show sign-in. */ }
  }, []);

  useEffect(() => { void restoreSession(); }, [restoreSession]);

  const loadPositions = useCallback(async () => {
    if (!session || !organizationId) return;
    setLoading(true); setError("");
    try {
      const [accountResult, positionResult, summaryResult] = await Promise.all([
        request<{ data: Account[] }>("/treasury/accounts?status=active&limit=100"),
        request<{ data: Position[] }>("/treasury/positions?page=1&limit=50"),
        request<{ data: Summary[] }>("/treasury/positions/summary"),
      ]);
      setAccounts(accountResult.data);
      setPositions(positionResult.data);
      setSummary(summaryResult.data);
      setForm(value => ({ ...value, bankAccountId: value.bankAccountId || accountResult.data[0]?._id || "" }));
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load treasury positions."); }
    finally { setLoading(false); }
  }, [request, session, organizationId]);

  useEffect(() => { void loadPositions(); }, [loadPositions]);

  const authenticate = async (event: FormEvent) => {
    event.preventDefault(); setAuthBusy(true); setAuthError("");
    try {
      const path = authMode === "login" ? "/auth/login" : "/auth/register";
      const payload = authMode === "login"
        ? { email: authForm.email, password: authForm.password }
        : { fullName: authForm.fullName, email: authForm.email, password: authForm.password, organizationName: authForm.organizationName };
      const response = await fetch(API + path, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await readJson<{ data: { accessToken: string; user: User; organizations: Organization[] } }>(response);
      const next = { accessToken: result.data.accessToken, user: result.data.user, organizations: result.data.organizations };
      setSession(next); setOrganizationId(next.organizations[0]?.id ?? "");
    } catch (e) { setAuthError(e instanceof Error ? e.message : "Unable to authenticate."); }
    finally { setAuthBusy(false); }
  };

  const logout = async () => {
    try { await fetch(API + "/auth/logout", { method: "POST", credentials: "include" }); }
    finally { setSession(null); setOrganizationId(""); setPositions([]); setSummary([]); setAccounts([]); }
  };

  const createPosition = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      await request("/treasury/positions", {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ bankAccountId: form.bankAccountId, amount: form.amount, asOf: new Date(form.asOf).toISOString(), note: form.note }),
      });
      setForm(value => ({ ...value, amount: "", note: "", asOf: localDateTime() }));
      setNotice("Cash position snapshot recorded and audited.");
      await loadPositions();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to record cash position."); }
    finally { setBusy(false); }
  };

  if (!session) return <main className="auth-shell">
    <section className="auth-card">
      <div className="brand"><span className="brand-mark">L</span><span>Lumen<span className="muted">Treasury</span></span></div>
      <p className="eyebrow">SECURE TREASURY WORKSPACE</p>
      <h1>{authMode === "login" ? "Welcome back" : "Create your organization"}</h1>
      <p className="subheading">Sign in to manage organization-scoped treasury records. Use synthetic data only.</p>
      <div className="auth-tabs"><button className={authMode === "login" ? "selected" : ""} onClick={() => { setAuthMode("login"); setAuthError(""); }}>Sign in</button><button className={authMode === "register" ? "selected" : ""} onClick={() => { setAuthMode("register"); setAuthError(""); }}>Create account</button></div>
      <form className="auth-form" onSubmit={authenticate}>
        {authMode === "register" && <><label>Full name<input required minLength={2} maxLength={120} value={authForm.fullName} onChange={e => setAuthForm(v => ({ ...v, fullName: e.target.value }))}/></label><label>Organization name<input required minLength={2} maxLength={160} value={authForm.organizationName} onChange={e => setAuthForm(v => ({ ...v, organizationName: e.target.value }))}/></label></>}
        <label>Work email<input type="email" required value={authForm.email} onChange={e => setAuthForm(v => ({ ...v, email: e.target.value }))}/></label>
        <label>Password<input type="password" required minLength={authMode === "register" ? 12 : 1} maxLength={128} value={authForm.password} onChange={e => setAuthForm(v => ({ ...v, password: e.target.value }))}/></label>
        {authError && <p className="form-error" role="alert">{authError}</p>}
        <button className="primary" disabled={authBusy}>{authBusy ? "Please wait..." : authMode === "login" ? "Sign in securely" : "Create workspace"}</button>
      </form>
    </section>
  </main>;

  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">L</span><span>Lumen<span className="muted">Treasury</span></span></div>
      <div className="org-select"><label>ORGANIZATION</label><select value={organizationId} onChange={e => setOrganizationId(e.target.value)}>{session.organizations.map(org => <option key={org.id} value={org.id}>{org.name} · {org.role}</option>)}</select></div>
      <p className="nav-label">WORKSPACE</p>
      <button className={"nav-item " + (view === "overview" ? "active" : "")} onClick={() => setView("overview")}>Overview</button>
      <button className={"nav-item " + (view === "positions" ? "active" : "")} onClick={() => setView("positions")}>Cash positions</button>
      <div className="sidebar-footer">DEMO ENVIRONMENT<br/><span>Sample data only · no live banking</span></div>
    </aside>
    <section className="content">
      <header className="topbar"><div><p className="eyebrow">TREASURY WORKSPACE / {view === "overview" ? "OVERVIEW" : "CASH POSITIONS"}</p><h1>{view === "overview" ? "Treasury overview" : "Cash position ledger"}</h1><p className="subheading">{session.user.fullName} · {session.user.email}</p></div><button className="signout" onClick={() => void logout()}>Sign out</button></header>
      <section className="notice"><strong>Demonstration environment</strong><span>Use synthetic balances only. This workspace does not connect to banks or move funds.</span></section>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-notice" role="status">{notice}</p>}
      {view === "overview" ? <>
        <section className="metrics">
          <article className="metric"><p>Tracked currencies</p><strong>{summary.length}</strong><span>Shown separately, never added together</span></article>
          <article className="metric"><p>Latest account snapshots</p><strong>{summary.reduce((count, item) => count + item.accountCount, 0)}</strong><span>One latest balance per active account with a snapshot</span></article>
          <article className="metric"><p>Position records</p><strong>{positions.length}</strong><span>Most recent 50 recorded snapshots</span></article>
          <article className="metric"><p>Connected banks</p><strong>0</strong><span>Bank connectivity is not implemented</span></article>
        </section>
        <section className="panels">
          <article className="panel"><div className="panel-head"><div><p className="eyebrow">LIQUIDITY BY CURRENCY</p><h2>Latest cash positions</h2></div><button className="secondary" onClick={() => setView("positions")}>Open ledger</button></div>
            {summary.length ? <div className="summary-list">{summary.map(item => <div key={item.currency}><span>{item.currency}</span><strong>{item.total}</strong><small>{item.accountCount} account(s)</small></div>)}</div> : <div className="empty-state">No cash position snapshots have been recorded yet.</div>}
          </article>
          <article className="panel"><p className="eyebrow">CONTROL CENTER</p><h2>Data provenance</h2><div className="empty-state">Balances are operator-entered snapshots. They are not bank-confirmed, reconciled or real-time.</div></article>
        </section>
      </> : <>
        <div className="ledger-layout">
          <article className="panel">
            <p className="eyebrow">MANUAL SNAPSHOT</p><h2>Record a cash position</h2>
            <form className="position-form" onSubmit={createPosition}>
              <label>Bank account<select required value={form.bankAccountId} onChange={e => setForm(v => ({ ...v, bankAccountId: e.target.value }))}><option value="">Select an active account</option>{accounts.map(account => <option key={account._id} value={account._id}>{account.accountReference} · {account.accountName} ({account.currency})</option>)}</select></label>
              <label>Balance amount<input required value={form.amount} onChange={e => setForm(v => ({ ...v, amount: e.target.value }))} placeholder="e.g. 125000.50" inputMode="decimal"/></label>
              <label>As of<input required type="datetime-local" value={form.asOf} onChange={e => setForm(v => ({ ...v, asOf: e.target.value }))}/></label>
              <label>Note <span className="optional">Optional</span><textarea maxLength={500} rows={3} value={form.note} onChange={e => setForm(v => ({ ...v, note: e.target.value }))} placeholder="Source or reconciliation context"/></label>
              <button className="primary" disabled={busy || !accounts.length}>{busy ? "Recording..." : "Record audited snapshot"}</button>
            </form>
            {!accounts.length && <p className="helper">Register an active bank account in the treasury API before recording a snapshot.</p>}
          </article>
          <article className="panel">
            <div className="panel-head"><div><p className="eyebrow">AUDITABLE HISTORY</p><h2>Recent snapshots</h2></div><button className="secondary" onClick={() => void loadPositions()} disabled={loading}>{loading ? "Refreshing..." : "Refresh"}</button></div>
            {positions.length ? <div className="position-list">{positions.map(position => <div className="position-row" key={position._id}>
              <div><strong>{typeof position.bankAccountId === "object" ? position.bankAccountId.accountName : "Bank account"}</strong><small>{typeof position.bankAccountId === "object" ? position.bankAccountId.accountReference : position.bankAccountId}</small></div>
              <div className="position-amount"><strong>{position.currency} {amountText(position.amount)}</strong><small>{new Date(position.asOf).toLocaleString()}</small></div>
            </div>)}</div> : <div className="empty-state">No snapshots recorded. Create the first manual position above.</div>}
          </article>
        </div>
      </>}
      <footer>LumenTreasury · Cash position ledger · Financial decisions require authorized human review.</footer>
    </section>
  </main>;
}
