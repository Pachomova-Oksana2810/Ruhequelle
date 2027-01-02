import {useCallback, useEffect, useMemo, useState} from "react";
import {MASSAGE_OPTIONS} from "../data/massageTypes";
import {API_URL, BOOKING_DAYS_AHEAD} from "../api/config";
import {
  ADMIN_STORAGE_KEY,
  getAdminHeaders,
  getStoredPassword,
  passwordHeaders,
} from "../lib/adminAuth";
import AdminNewsTab from "../components/admin/AdminNewsTab";
import AdminServicesTab from "../components/admin/AdminServicesTab";
import AdminGalleryTab from "../components/admin/AdminGalleryTab";
import AdminReviewsTab from "../components/admin/AdminReviewsTab";

type AdminTab = "termine" | "nachrichten" | "behandlungen" | "galerie" | "bewertungen";

const SLOT_TIMES = [
  "08:15",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
] as const;

type Slot = {
  date: string;
  time: string;
  available: boolean;
};

type AppointmentRow = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  massageType: string;
  date: string;
  time: string;
  status: string;
  promo: string;
};

type BlockedRow = {
  id: number;
  date: string;
  time: string;
  reason: string;
  batchId: string | null;
};

type BlockedGroup = {
  key: string;
  ids: number[];
  batchId: string | null;
  startDate: string;
  endDate: string;
  timeLabel: string;
  reason: string;
};

type ManualForm = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  massageType: string;
  date: string;
  time: string;
};

type EditForm = ManualForm & { status: string };

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function normalizeTimeDisplay(time: string): string {
  if (time.length >= 5) {
    return time.slice(0, 5);
  }
  return time;
}

function parseAppointments(raw: unknown): AppointmentRow[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const out: AppointmentRow[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) {
      continue;
    }
    const o = item as Record<string, unknown>;
    if (typeof o.id !== "number") {
      continue;
    }
    out.push({
      id: o.id,
      firstName: String(o.firstName ?? ""),
      lastName: String(o.lastName ?? ""),
      email: String(o.email ?? ""),
      phone: String(o.phone ?? ""),
      massageType: String(o.massageType ?? ""),
      promo: String(o.promo ?? ""),
      date: String(o.date ?? ""),
      time: normalizeTimeDisplay(String(o.time ?? "")),
      status: String(o.status ?? "confirmed"),
    });
  }
  return out;
}

function parseBlocked(raw: unknown): BlockedRow[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const out: BlockedRow[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) {
      continue;
    }
    const o = item as Record<string, unknown>;
    if (typeof o.id !== "number") {
      continue;
    }
    out.push({
      id: o.id,
      date: String(o.date ?? ""),
      time: normalizeTimeDisplay(String(o.time ?? "")),
      reason: String(o.reason ?? ""),
      batchId: typeof o.batchId === "string" && o.batchId ? o.batchId : null,
    });
  }
  return out;
}

function groupBlocked(rows: BlockedRow[]): BlockedGroup[] {
  const byBatch = new Map<string, BlockedRow[]>();
  const singles: BlockedRow[] = [];
  for (const row of rows) {
    if (row.batchId) {
      const list = byBatch.get(row.batchId) ?? [];
      list.push(row);
      byBatch.set(row.batchId, list);
    } else {
      singles.push(row);
    }
  }

  const groups: BlockedGroup[] = [];
  for (const [batchId, items] of byBatch) {
    const dates = [...new Set(items.map((i) => i.date))].sort();
    const times = [...new Set(items.map((i) => i.time))].sort();
    const allDay = times.length > 1;
    groups.push({
      key: batchId,
      ids: items.map((i) => i.id),
      batchId,
      startDate: dates[0] ?? "",
      endDate: dates[dates.length - 1] ?? "",
      timeLabel: allDay ? "Ganzer Tag" : times.join(", "),
      reason: items[0]?.reason ?? "",
    });
  }
  for (const row of singles) {
    groups.push({
      key: `id-${row.id}`,
      ids: [row.id],
      batchId: null,
      startDate: row.date,
      endDate: row.date,
      timeLabel: row.time,
      reason: row.reason,
    });
  }
  groups.sort((a, b) => {
    const dateCmp = a.startDate.localeCompare(b.startDate);
    if (dateCmp !== 0) {
      return dateCmp;
    }
    return a.timeLabel.localeCompare(b.timeLabel);
  });
  return groups;
}

export default function Admin() {
  const [unlocked, setUnlocked] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("termine");
  const [passwordInput, setPasswordInput] = useState("");
  const [loginError, setLoginError] = useState("");

  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [blocked, setBlocked] = useState<BlockedRow[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [listError, setListError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const [manualForm, setManualForm] = useState<ManualForm>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    massageType: "",
    date: "",
    time: "",
  });

  const [blockForm, setBlockForm] = useState({fromDate: "", toDate: "", time: "", reason: ""});

  const [editing, setEditing] = useState<AppointmentRow | null>(null);
  const [editForm, setEditForm] = useState<EditForm>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    massageType: "",
    date: "",
    time: "",
    status: "confirmed",
  });

  const fetchPublicSlots = useCallback(async () => {
    setSlotsLoading(true);
    const start = new Date();
    const end = new Date();
    end.setDate(start.getDate() + BOOKING_DAYS_AHEAD);
    const startIso = toLocalIsoDate(start);
    const endIso = toLocalIsoDate(end);
    try {
      const res = await fetch(
        `${API_URL}/api/appointments/availability?start=${startIso}&end=${endIso}`
      );
      if (!res.ok) {
        setSlots([]);
        return;
      }
      const data: unknown = await res.json();
      setSlots(Array.isArray(data) ? (data as Slot[]) : []);
    } catch {
      setSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    setListError("");
    setActionMessage("");
    try {
      const headers = getAdminHeaders();
      const [aRes, bRes] = await Promise.all([
        fetch(`${API_URL}/api/admin/appointments`, {headers}),
        fetch(`${API_URL}/api/admin/slots/blocks`, {headers}),
      ]);
      if (aRes.status === 403 || bRes.status === 403) {
        sessionStorage.removeItem(ADMIN_STORAGE_KEY);
        setUnlocked(false);
        setLoginError("Sitzung abgelaufen oder ungültiges Passwort.");
        return;
      }
      if (!aRes.ok) {
        setListError(`Termine konnten nicht geladen werden (${aRes.status}).`);
        setAppointments([]);
      } else {
        const aj: unknown = await aRes.json();
        setAppointments(parseAppointments(aj));
      }
      if (!bRes.ok) {
        setBlocked([]);
      } else {
        const bj: unknown = await bRes.json();
        setBlocked(parseBlocked(bj));
      }
    } catch {
      setListError("Netzwerkfehler beim Laden der Daten.");
    }
  }, []);

  useEffect(() => {
    if (getStoredPassword()) {
      setUnlocked(true);
    }
  }, []);

  useEffect(() => {
    if (!unlocked) {
      return;
    }
    void loadDashboard();
    void fetchPublicSlots();
  }, [unlocked, loadDashboard, fetchPublicSlots]);

  const groupedSlots = useMemo(() => {
    return slots.reduce<Record<string, Slot[]>>((acc, slot) => {
      acc[slot.date] ??= [];
      acc[slot.date].push(slot);
      return acc;
    }, {});
  }, [slots]);

  const availableDates = useMemo(
    () =>
      Object.keys(groupedSlots).filter((date) =>
        groupedSlots[date].some((s) => s.available)
      ),
    [groupedSlots]
  );

  const blockedGroups = useMemo(() => groupBlocked(blocked), [blocked]);

  const tryLogin = async () => {
    const pw = passwordInput.trim();
    if (!pw) {
      setLoginError("Bitte Passwort eingeben.");
      return;
    }
    setLoginError("");
    try {
      const res = await fetch(`${API_URL}/api/admin/appointments`, {
        headers: passwordHeaders(pw),
      });
      if (res.status === 403) {
        setLoginError("Zugriff verweigert — falsches Passwort oder ADMIN_PASSWORD nicht gesetzt.");
        return;
      }
      if (!res.ok) {
        setLoginError(`Serverfehler (${res.status}).`);
        return;
      }
      sessionStorage.setItem(ADMIN_STORAGE_KEY, pw);
      setPasswordInput("");
      setUnlocked(true);
    } catch {
      setLoginError("Netzwerkfehler — Backend erreichbar?");
    }
  };

  const logout = () => {
    sessionStorage.removeItem(ADMIN_STORAGE_KEY);
    setUnlocked(false);
    setAppointments([]);
    setBlocked([]);
    setSlots([]);
  };

  const submitManual = async () => {
    setActionMessage("");
    if (
      !manualForm.firstName ||
      !manualForm.lastName ||
      !manualForm.email ||
      !manualForm.phone ||
      !manualForm.massageType ||
      !manualForm.date ||
      !manualForm.time
    ) {
      setActionMessage("Bitte alle Felder der manuellen Buchung ausfüllen.");
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/admin/appointments`, {
        method: "POST",
        headers: getAdminHeaders(),
        body: JSON.stringify({
          firstName: manualForm.firstName,
          lastName: manualForm.lastName,
          email: manualForm.email,
          phone: manualForm.phone,
          massageType: manualForm.massageType,
          date: manualForm.date,
          time: manualForm.time,
          status: "confirmed",
        }),
      });
      if (res.status === 403) {
        logout();
        return;
      }
      if (res.status === 409) {
        const t = await res.text();
        setActionMessage(t || "Zeitslot nicht verfügbar.");
        return;
      }
      if (!res.ok) {
        setActionMessage(`Fehler: ${res.status}`);
        return;
      }
      setActionMessage("Termin angelegt.");
      setManualForm({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        massageType: "",
        date: "",
        time: "",
      });
      await loadDashboard();
      await fetchPublicSlots();
    } catch {
      setActionMessage("Netzwerkfehler.");
    }
  };

  const submitBlock = async () => {
    setActionMessage("");
    if (!blockForm.fromDate || !blockForm.reason.trim()) {
      setActionMessage("Bitte Von-Datum und Grund für die Sperre angeben.");
      return;
    }
    const toDate = blockForm.toDate || blockForm.fromDate;
    if (toDate < blockForm.fromDate) {
      setActionMessage("Bis-Datum darf nicht vor dem Von-Datum liegen.");
      return;
    }
    try {
      const payload: Record<string, string> = {
        date: blockForm.fromDate,
        endDate: toDate,
        reason: blockForm.reason.trim(),
      };
      if (blockForm.time) {
        payload.time = blockForm.time;
      }
      const res = await fetch(`${API_URL}/api/admin/slots/block`, {
        method: "POST",
        headers: getAdminHeaders(),
        body: JSON.stringify(payload),
      });
      if (res.status === 403) {
        logout();
        return;
      }
      if (res.status === 409) {
        const t = await res.text();
        setActionMessage(t || "Slot bereits gesperrt oder belegt.");
        return;
      }
      if (!res.ok) {
        const t = await res.text();
        setActionMessage(t || `Fehler: ${res.status}`);
        return;
      }
      const body: unknown = await res.json();
      const created =
        typeof body === "object" && body !== null && "created" in body
          ? Number((body as {created: unknown}).created)
          : 0;
      const skippedTaken =
        typeof body === "object" && body !== null && "skippedTaken" in body
          ? Number((body as {skippedTaken: unknown}).skippedTaken)
          : 0;
      const allDay =
        typeof body === "object" && body !== null && "allDay" in body
          ? Boolean((body as {allDay: unknown}).allDay)
          : !blockForm.time;
      const isRange = toDate !== blockForm.fromDate;
      let message = isRange || allDay ? `Zeitraum gesperrt (${created} Slots).` : "Slot gesperrt.";
      if (skippedTaken > 0) {
        message += ` ${skippedTaken} bestehende Termine übersprungen.`;
      }
      setActionMessage(message);
      setBlockForm({fromDate: "", toDate: "", time: "", reason: ""});
      await loadDashboard();
      await fetchPublicSlots();
    } catch {
      setActionMessage("Netzwerkfehler.");
    }
  };

  const unblock = async (group: BlockedGroup) => {
    const rangeLabel =
      group.startDate === group.endDate
        ? formatDeDate(group.startDate)
        : `${formatDeDate(group.startDate)} – ${formatDeDate(group.endDate)}`;
    if (!confirm(`Sperre wirklich aufheben?\n${rangeLabel} · ${group.timeLabel} · ${group.reason}`)) {
      return;
    }
    setActionMessage("");
    try {
      const url = group.batchId
        ? `${API_URL}/api/admin/slots/block/batch/${encodeURIComponent(group.batchId)}`
        : `${API_URL}/api/admin/slots/block/${group.ids[0]}`;
      const res = await fetch(url, {
        method: "DELETE",
        headers: getAdminHeaders(),
      });
      if (res.status === 403) {
        logout();
        return;
      }
      if (!res.ok) {
        setActionMessage(`Aufheben fehlgeschlagen (${res.status}).`);
        return;
      }
      await loadDashboard();
      await fetchPublicSlots();
    } catch {
      setActionMessage("Netzwerkfehler.");
    }
  };

  const removeAppointment = async (id: number) => {
    if (!confirm("Diesen Termin wirklich löschen?")) {
      return;
    }
    setActionMessage("");
    try {
      const res = await fetch(`${API_URL}/api/admin/appointments/${id}`, {
        method: "DELETE",
        headers: getAdminHeaders(),
      });
      if (res.status === 403) {
        logout();
        return;
      }
      if (!res.ok) {
        setActionMessage(`Löschen fehlgeschlagen (${res.status}).`);
        return;
      }
      await loadDashboard();
      await fetchPublicSlots();
    } catch {
      setActionMessage("Netzwerkfehler.");
    }
  };

  const openEdit = (row: AppointmentRow) => {
    setEditing(row);
    setEditForm({
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      phone: row.phone,
      massageType: row.massageType,
      date: row.date,
      time: row.time,
      status: row.status,
    });
  };

  const saveEdit = async () => {
    if (!editing) {
      return;
    }
    setActionMessage("");
    try {
      const res = await fetch(`${API_URL}/api/admin/appointments/${editing.id}`, {
        method: "PUT",
        headers: getAdminHeaders(),
        body: JSON.stringify({
          firstName: editForm.firstName,
          lastName: editForm.lastName,
          email: editForm.email,
          phone: editForm.phone,
          massageType: editForm.massageType,
          date: editForm.date,
          time: editForm.time,
          status: editForm.status,
        }),
      });
      if (res.status === 403) {
        logout();
        return;
      }
      if (res.status === 409) {
        setActionMessage("Neuer Zeitslot nicht verfügbar.");
        return;
      }
      if (!res.ok) {
        setActionMessage(`Speichern fehlgeschlagen (${res.status}).`);
        return;
      }
      setEditing(null);
      await loadDashboard();
      await fetchPublicSlots();
    } catch {
      setActionMessage("Netzwerkfehler.");
    }
  };

  const formatDeDate = (iso: string) => {
    if (!iso) {
      return "—";
    }
    try {
      return new Intl.DateTimeFormat("de-DE", {
        weekday: "short",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(new Date(`${iso}T12:00:00`));
    } catch {
      return iso;
    }
  };

  if (!unlocked) {
    return (
      <section className="page admin-page">
        <div className="admin-login-card">
          <h1 className="admin-title">Admin</h1>
          <p className="admin-lead">Passwort für den Zugriff auf die Terminverwaltung.</p>
          <label className="admin-label">
            Passwort
            <input
              type="password"
              autoComplete="current-password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className="admin-input"
              onKeyDown={(e) => e.key === "Enter" && void tryLogin()}
            />
          </label>
          {loginError && <p className="admin-error">{loginError}</p>}
          <button type="button" className="admin-btn-primary" onClick={() => void tryLogin()}>
            Anmelden
          </button>
        </div>
      </section>
    );
  }

  const timesForManualDate =
    manualForm.date !== "" ? (groupedSlots[manualForm.date] ?? []) : [];

  return (
    <section className="page admin-page">
      <div className="admin-toolbar">
        <h1 className="admin-title">Admin</h1>
        <div className="admin-toolbar-actions">
          {activeTab === "termine" && (
            <>
              <button type="button" className="admin-btn-ghost" onClick={() => void loadDashboard()}>
                Aktualisieren
              </button>
              <button type="button" className="admin-btn-ghost" onClick={() => void fetchPublicSlots()}>
                Slots neu laden
              </button>
            </>
          )}
          <button type="button" className="admin-btn-muted" onClick={logout}>
            Abmelden
          </button>
        </div>
      </div>

      <nav className="admin-tabs" aria-label="Admin-Bereiche">
        <button
          type="button"
          className={`admin-tab${activeTab === "termine" ? " admin-tab-active" : ""}`}
          onClick={() => setActiveTab("termine")}
        >
          Termine
        </button>
        <button
          type="button"
          className={`admin-tab${activeTab === "nachrichten" ? " admin-tab-active" : ""}`}
          onClick={() => setActiveTab("nachrichten")}
        >
          Nachrichten
        </button>
        <button
          type="button"
          className={`admin-tab${activeTab === "behandlungen" ? " admin-tab-active" : ""}`}
          onClick={() => setActiveTab("behandlungen")}
        >
          Behandlungen
        </button>
        <button
          type="button"
          className={`admin-tab${activeTab === "galerie" ? " admin-tab-active" : ""}`}
          onClick={() => setActiveTab("galerie")}
        >
          Galerie
        </button>
        <button
          type="button"
          className={`admin-tab${activeTab === "bewertungen" ? " admin-tab-active" : ""}`}
          onClick={() => setActiveTab("bewertungen")}
        >
          Bewertungen
        </button>
      </nav>

      {listError && activeTab === "termine" && <p className="admin-error">{listError}</p>}
      {actionMessage && <p className="admin-success">{actionMessage}</p>}

      {activeTab === "termine" && (
      <div className="admin-grid">
        <div className="admin-card admin-card-wide">
          <h2>Alle Buchungen</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Datum</th>
                  <th>Zeit</th>
                  <th>Name</th>
                  <th>Telefon</th>
                  <th>Behandlung</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {appointments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="admin-table-empty">
                      Keine Termine.
                    </td>
                  </tr>
                ) : (
                  appointments.map((a) => (
                    <tr key={a.id}>
                      <td>{formatDeDate(a.date)}</td>
                      <td>{a.time}</td>
                      <td>
                        {a.firstName} {a.lastName}
                      </td>
                      <td>{a.phone}</td>
                      <td className="admin-cell-muted">
                        {a.massageType}
                        {a.promo && (
                          <>
                            <br />
                            <strong>🌿 {a.promo}</strong>
                          </>
                        )}
                      </td>
                      <td>{a.status}</td>
                      <td className="admin-actions">
                        <button type="button" className="admin-btn-small" onClick={() => openEdit(a)}>
                          Bearbeiten
                        </button>
                        <button
                          type="button"
                          className="admin-btn-small admin-btn-danger"
                          onClick={() => void removeAppointment(a.id)}
                        >
                          Löschen
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="admin-card">
          <h2>Manuelle Buchung</h2>
          <p className="admin-hint">
            Nur freie Slots (gleiche Logik wie auf der Buchungsseite). {slotsLoading && "Lade Verfügbarkeit…"}
          </p>
          <div className="admin-form-grid">
            <label>
              Vorname
              <input
                value={manualForm.firstName}
                onChange={(e) => setManualForm((p) => ({...p, firstName: e.target.value}))}
              />
            </label>
            <label>
              Nachname
              <input
                value={manualForm.lastName}
                onChange={(e) => setManualForm((p) => ({...p, lastName: e.target.value}))}
              />
            </label>
            <label>
              Telefon
              <input
                value={manualForm.phone}
                onChange={(e) => setManualForm((p) => ({...p, phone: e.target.value}))}
              />
            </label>
            <label>
              E-Mail
              <input
                type="email"
                value={manualForm.email}
                onChange={(e) => setManualForm((p) => ({...p, email: e.target.value}))}
              />
            </label>
            <label className="admin-span-2">
              Behandlung
              <select
                value={manualForm.massageType}
                onChange={(e) => setManualForm((p) => ({...p, massageType: e.target.value}))}
              >
                <option value="">— wählen —</option>
                {MASSAGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.label}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Datum
              <select
                value={manualForm.date}
                onChange={(e) =>
                  setManualForm((p) => ({...p, date: e.target.value, time: ""}))
                }
              >
                <option value="">— Datum —</option>
                {availableDates.map((d) => (
                  <option key={d} value={d}>
                    {formatDeDate(d)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Uhrzeit
              <select
                value={manualForm.time}
                disabled={!manualForm.date}
                onChange={(e) => setManualForm((p) => ({...p, time: e.target.value}))}
              >
                <option value="">— Zeit —</option>
                {timesForManualDate
                  .filter((s) => s.available)
                  .map((s) => (
                    <option key={s.time} value={s.time}>
                      {s.time}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <button type="button" className="admin-btn-primary" onClick={() => void submitManual()}>
            Termin speichern
          </button>
        </div>

        <div className="admin-card">
          <h2>Zeitraum / Slot sperren</h2>
          <p className="admin-hint">
            Urlaub: Von und Bis wählen, Uhrzeit auf „Ganzer Tag“ lassen. Einzelnen Slot: gleiches Datum und eine Uhrzeit.
            Sonntage werden übersprungen.
          </p>
          <div className="admin-form-grid">
            <label>
              Von
              <input
                type="date"
                value={blockForm.fromDate}
                onChange={(e) => {
                  const fromDate = e.target.value;
                  setBlockForm((p) => ({
                    ...p,
                    fromDate,
                    toDate: !p.toDate || p.toDate < fromDate ? fromDate : p.toDate,
                  }));
                }}
              />
            </label>
            <label>
              Bis
              <input
                type="date"
                value={blockForm.toDate}
                min={blockForm.fromDate || undefined}
                onChange={(e) => setBlockForm((p) => ({...p, toDate: e.target.value}))}
              />
            </label>
            <label className="admin-span-2">
              Uhrzeit
              <select
                value={blockForm.time}
                onChange={(e) => setBlockForm((p) => ({...p, time: e.target.value}))}
              >
                <option value="">Ganzer Tag (alle Zeiten)</option>
                {SLOT_TIMES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-span-2">
              Grund
              <input
                placeholder="Urlaub, Pause, …"
                value={blockForm.reason}
                onChange={(e) => setBlockForm((p) => ({...p, reason: e.target.value}))}
              />
            </label>
          </div>
          <button type="button" className="admin-btn-primary" onClick={() => void submitBlock()}>
            Sperren
          </button>
        </div>

        <div className="admin-card admin-card-wide">
          <h2>Gesperrte Zeiträume</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Datum</th>
                  <th>Zeit</th>
                  <th>Grund</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {blockedGroups.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="admin-table-empty">
                      Keine Sperren.
                    </td>
                  </tr>
                ) : (
                  blockedGroups.map((g) => (
                    <tr key={g.key}>
                      <td>
                        {g.startDate === g.endDate
                          ? formatDeDate(g.startDate)
                          : `${formatDeDate(g.startDate)} – ${formatDeDate(g.endDate)}`}
                      </td>
                      <td>{g.timeLabel}</td>
                      <td>{g.reason}</td>
                      <td>
                        <button
                          type="button"
                          className="admin-btn-small"
                          onClick={() => void unblock(g)}
                        >
                          Freigeben
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      )}

      {activeTab === "nachrichten" && (
        <AdminNewsTab
          onLogout={logout}
          onMessage={setActionMessage}
        />
      )}
      {activeTab === "behandlungen" && (
        <AdminServicesTab
          onLogout={logout}
          onMessage={setActionMessage}
        />
      )}
      {activeTab === "galerie" && (
        <AdminGalleryTab
          onLogout={logout}
          onMessage={setActionMessage}
        />
      )}
      {activeTab === "bewertungen" && (
        <AdminReviewsTab
          onLogout={logout}
          onMessage={setActionMessage}
        />
      )}

      {editing !== null && activeTab === "termine" && (
        <div className="admin-modal-backdrop" role="presentation" onClick={() => setEditing(null)}>
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-edit-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="admin-edit-title">Termin bearbeiten (#{editing.id})</h2>
            <div className="admin-form-grid">
              <label>
                Vorname
                <input
                  value={editForm.firstName}
                  onChange={(e) => setEditForm((p) => ({...p, firstName: e.target.value}))}
                />
              </label>
              <label>
                Nachname
                <input
                  value={editForm.lastName}
                  onChange={(e) => setEditForm((p) => ({...p, lastName: e.target.value}))}
                />
              </label>
              <label>
                Telefon
                <input
                  value={editForm.phone}
                  onChange={(e) => setEditForm((p) => ({...p, phone: e.target.value}))}
                />
              </label>
              <label>
                E-Mail
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm((p) => ({...p, email: e.target.value}))}
                />
              </label>
              <label className="admin-span-2">
                Behandlung
                <select
                  value={editForm.massageType}
                  onChange={(e) => setEditForm((p) => ({...p, massageType: e.target.value}))}
                >
                  {MASSAGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.label}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Datum
                <input
                  type="date"
                  value={editForm.date}
                  onChange={(e) => setEditForm((p) => ({...p, date: e.target.value}))}
                />
              </label>
              <label>
                Uhrzeit
                <select
                  value={editForm.time}
                  onChange={(e) => setEditForm((p) => ({...p, time: e.target.value}))}
                >
                  {SLOT_TIMES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="admin-span-2">
                Status
                <input
                  value={editForm.status}
                  onChange={(e) => setEditForm((p) => ({...p, status: e.target.value}))}
                />
              </label>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn-ghost" onClick={() => setEditing(null)}>
                Abbrechen
              </button>
              <button type="button" className="admin-btn-primary" onClick={() => void saveEdit()}>
                Speichern
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
