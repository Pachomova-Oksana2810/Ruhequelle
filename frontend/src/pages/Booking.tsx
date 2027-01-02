import {useEffect, useMemo, useState} from "react";
import {Link} from "react-router-dom";
import axios from "axios";
import {MASSAGE_OPTIONS} from "../data/massageTypes";
import {isJanuaryPromoActive} from "../data/promo";
import {API_URL, BOOKING_DAYS_AHEAD} from "../api/config.ts";
import {useScrollAnimation} from "../hooks/useScrollAnimation";

type Slot = {
  date: string;
  time: string;
  available: boolean;
};

type FormData = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  massageType: string;
  date: string;
  time: string;
};

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfMonth(year: number, month: number): Date {
  return new Date(year, month, 1);
}

function isSameMonth(isoDate: string, year: number, month: number): boolean {
  const date = new Date(`${isoDate}T12:00:00`);
  return date.getFullYear() === year && date.getMonth() === month;
}

const PHONE_HREF = "tel:+491705996137";
const PHONE_LABEL = "+49 170 599 6137";

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Spring ProblemDetails, Validation-API oder plain text — für lesbare Fehlermeldungen */
function formatApiErrorBody(data: unknown): string {
  if (data == null || data === "") return "";
  if (typeof data === "string") return data;
  if (typeof data !== "object") return String(data);
  const o = data as Record<string, unknown>;
  if (typeof o.detail === "string" && o.detail) return o.detail;
  if (typeof o.message === "string" && o.message) return o.message;
  if (typeof o.error === "string" && o.error) return o.error;
  if (typeof o.title === "string" && o.title) return o.title;
  const errors = o.errors;
  if (errors && typeof errors === "object" && !Array.isArray(errors)) {
    const parts = Object.entries(errors as Record<string, unknown>).flatMap(([field, val]) => {
      if (Array.isArray(val)) return val.map((m) => `${field}: ${m}`);
      if (typeof val === "string") return [`${field}: ${val}`];
      return [];
    });
    if (parts.length) return parts.join("; ");
  }
  try {
    return JSON.stringify(data);
  } catch {
    return "Unbekannter Fehler";
  }
}

export default function Booking() {
  const [form, setForm] = useState<FormData>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    massageType: "",
    date: "",
    time: "",
  });
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [promoActive] = useState(isJanuaryPromoActive);
  const [januaryPromo, setJanuaryPromo] = useState(false);
  const pageRef = useScrollAnimation<HTMLElement>();
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return {year: now.getFullYear(), month: now.getMonth()};
  });

  useEffect(() => {
    const fetchSlots = async () => {
      setLoading(true);
      setLoadFailed(false);
      const start = new Date();
      const end = addDays(start, BOOKING_DAYS_AHEAD);
      const startIso = toLocalIsoDate(start);
      const endIso = toLocalIsoDate(end);

      try {
        const res = await axios.get(
          `${API_URL}/api/appointments/availability?start=${startIso}&end=${endIso}`
        );
        if (!Array.isArray(res.data)) throw new Error("Unexpected availability response");
        setSlots(res.data);
      } catch {
        // Nie erfundene Zeiten anzeigen: ohne echte Daten ist keine Online-Buchung möglich
        setSlots([]);
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };
    fetchSlots();
  }, [reloadKey]);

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

  const datesInVisibleMonth = useMemo(
    () =>
      availableDates.filter((date) =>
        isSameMonth(date, visibleMonth.year, visibleMonth.month)
      ),
    [availableDates, visibleMonth]
  );

  const calendarBaseDate = useMemo(
    () => new Date(visibleMonth.year, visibleMonth.month, 1),
    [visibleMonth]
  );

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("de-DE", {month: "long", year: "numeric"}).format(
        calendarBaseDate
      ),
    [calendarBaseDate]
  );

  const canGoPrevMonth = useMemo(() => {
    const now = new Date();
    const current = startOfMonth(now.getFullYear(), now.getMonth());
    const visible = startOfMonth(visibleMonth.year, visibleMonth.month);
    return visible > current;
  }, [visibleMonth]);

  const canGoNextMonth = useMemo(() => {
    const windowEnd = addDays(new Date(), BOOKING_DAYS_AHEAD);
    const nextMonthStart = startOfMonth(visibleMonth.year, visibleMonth.month + 1);
    return nextMonthStart <= windowEnd;
  }, [visibleMonth]);

  const shiftMonth = (delta: number) => {
    setVisibleMonth((current) => {
      const next = startOfMonth(current.year, current.month + delta);
      return {year: next.getFullYear(), month: next.getMonth()};
    });
  };

  const calendarDays = useMemo(() => {
    const year = calendarBaseDate.getFullYear();
    const month = calendarBaseDate.getMonth();
    const first = new Date(year, month, 1);
    const last = new Date(year, month + 1, 0);
    const startWeekday = (first.getDay() + 6) % 7;
    const cells: Array<{date: string | null; label: number | null}> = [];

    for (let i = 0; i < startWeekday; i++) cells.push({date: null, label: null});
    for (let d = 1; d <= last.getDate(); d++) {
      const date = new Date(year, month, d);
      cells.push({date: toLocalIsoDate(date), label: d});
    }
    return cells;
  }, [calendarBaseDate]);

  const selectDate = (date: string) => {
    setSelectedDate(date);
    setSelectedTime("");
    setSuccess("");
    setForm((prev) => ({...prev, date, time: ""}));
    setError("");
  };

  const selectTime = (time: string) => {
    setSelectedTime(time);
    setForm((prev) => ({...prev, time, date: selectedDate}));
    setError("");
    setSuccess("");
  };

  const submit = async () => {
    if (!form.firstName || !form.lastName || !form.email || !form.phone) {
      setError("Bitte alle Felder ausfüllen");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError("Bitte eine gültige E-Mail-Adresse eingeben");
      return;
    }
    if (!form.massageType) {
      setError("Bitte Art der Behandlung wählen");
      return;
    }
    if (!form.date || !form.time) {
      setError("Bitte Datum und Uhrzeit wählen");
      return;
    }
    if (!privacyAccepted) {
      setError("Bitte der Datenschutzerklärung zustimmen");
      return;
    }
    if (!termsAccepted) {
      setError("Bitte den Terminregelungen zustimmen");
      return;
    }
    setError("");
    try {
      await axios.post(`${API_URL}/api/appointments`, {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email.trim(),
        phone: form.phone,
        massageType: form.massageType,
        date: form.date,
        time: form.time,
        termsAccepted,
        januaryPromo,
      });
      setSuccess(
        "Termin erfolgreich gebucht! Die Bestätigung mit den Terminregelungen (PDF) kommt per E-Mail."
      );
      setForm({firstName: "", lastName: "", email: "", phone: "", massageType: "", date: "", time: ""});
      setSelectedDate("");
      setSelectedTime("");
      setPrivacyAccepted(false);
      setTermsAccepted(false);
      setJanuaryPromo(false);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        if (err.code === "ERR_NETWORK" || !err.response) {
          setError(`Die Buchung konnte nicht bestätigt werden. Bitte ruf kurz an: ${PHONE_LABEL}`);
        } else if (err.response?.status === 409) {
          setError("Slot ist bereits belegt. Bitte anderes Datum oder Zeit wählen.");
        } else if (err.response?.status === 400) {
          const detail = formatApiErrorBody(err.response?.data);
          setError(detail || "Ungültige Daten. Bitte prüfen.");
        } else if (err.response.status >= 500) {
          setError(`Die Online-Buchung ist gerade nicht möglich. Bitte ruf an: ${PHONE_LABEL}`);
        } else {
          const detail = formatApiErrorBody(err.response?.data);
          setError(
            detail
              ? `Fehler: ${detail}`
              : err.message || "Ein Fehler ist beim Buchen aufgetreten."
          );
        }
      } else {
        setError("Ein unerwarteter Fehler ist aufgetreten.");
      }
    }
  };

  const formatWeekday = (date: string) =>
    new Intl.DateTimeFormat("de-DE", {weekday: "short"}).format(
      new Date(`${date}T12:00:00`)
    );
  const formatDayNum = (date: string) =>
    new Intl.DateTimeFormat("de-DE", {day: "2-digit"}).format(
      new Date(`${date}T12:00:00`)
    );

  return (
    <section ref={pageRef} className="page booking-page scroll-animate">
      <div className="booking-card">
        <div className="booking-hero">
          <div className="booking-hero-text">
            <h2>Online-Termin buchen</h2>
            <p>
              Wähle deinen Wunschtermin bis zu drei Monate im Voraus und erhalte
              sofort die Bestätigung. Ich melde mich bei dir, falls eine
              Alternative nötig ist.
            </p>
          </div>
          <div className="booking-hero-image">
            <img
              src="/images/8-maerz.png"
              alt="Intensive Rückenpflege mit Beinmassage"
              loading="lazy"
            />
          </div>
        </div>

        <div className="booking-form-container">
          <div className="booking-form-header">
            <h3>Deine Daten</h3>
            <p>Bitte fülle das Formular für die Terminbestätigung aus.</p>
          </div>
          <div className="booking-form-grid">
            <label>
              Vorname
              <input
                placeholder="Vorname"
                value={form.firstName}
                onChange={(e) => setForm((p) => ({...p, firstName: e.target.value}))}
              />
            </label>
            <label>
              Nachname
              <input
                placeholder="Nachname"
                value={form.lastName}
                onChange={(e) => setForm((p) => ({...p, lastName: e.target.value}))}
              />
            </label>
            <label>
              Telefon
              <input
                placeholder="Telefon"
                value={form.phone}
                onChange={(e) => setForm((p) => ({...p, phone: e.target.value}))}
              />
            </label>
            <label>
              E-Mail
              <input
                placeholder="E-Mail"
                value={form.email}
                onChange={(e) => setForm((p) => ({...p, email: e.target.value}))}
              />
            </label>
            <label className="booking-massage-label">
              Art der Behandlung
              <select
                value={form.massageType}
                onChange={(e) => setForm((p) => ({...p, massageType: e.target.value}))}
                className="booking-massage-select"
              >
                <option value="">— Bitte wählen —</option>
                {MASSAGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.label}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="booking-calendar-container">
          <div className="booking-calendar-header">
            <h3>Datum & Uhrzeit auswählen</h3>
            {loading && <span>Verfügbare Termine laden...</span>}
          </div>
          {error && <p className="error-text">{error}</p>}
          {success && <p className="success-text">{success}</p>}

          {loading ? (
            <div className="skeleton-calendar" aria-hidden>
              <div className="skeleton skeleton-cell" style={{height: 28, width: "40%"}} />
              <div className="skeleton-row">
                {Array.from({length: 7}).map((_, i) => (
                  <div key={`w-${i}`} className="skeleton skeleton-cell" />
                ))}
              </div>
              <div className="skeleton-row">
                {Array.from({length: 7}).map((_, i) => (
                  <div key={`d-${i}`} className="skeleton skeleton-cell" />
                ))}
              </div>
              <div className="skeleton-times">
                {Array.from({length: 8}).map((_, i) => (
                  <div key={`t-${i}`} className="skeleton skeleton-time" />
                ))}
              </div>
            </div>
          ) : loadFailed ? (
            <div role="alert">
              <p className="error-text">
                Die Online-Buchung ist vorübergehend nicht verfügbar. Bitte
                vereinbare deinen Termin telefonisch:{" "}
                <a href={PHONE_HREF}>{PHONE_LABEL}</a>
              </p>
              <button
                type="button"
                className="booking-submit-button"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                Erneut versuchen
              </button>
            </div>
          ) : (
            <>
          <div className="booking-calendar-panel">
            <div className="booking-calendar-month-row">
              <button
                type="button"
                className="booking-calendar-nav"
                onClick={() => shiftMonth(-1)}
                disabled={!canGoPrevMonth}
                aria-label="Vorheriger Monat"
              >
                ‹
              </button>
              <div className="booking-calendar-month">{monthLabel}</div>
              <button
                type="button"
                className="booking-calendar-nav"
                onClick={() => shiftMonth(1)}
                disabled={!canGoNextMonth}
                aria-label="Nächster Monat"
              >
                ›
              </button>
            </div>
            <div className="booking-calendar-weekdays">
              {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="booking-calendar-grid">
              {calendarDays.map((cell, i) => {
                if (!cell.date || cell.label === null) {
                  return <span key={`e-${i}`} />;
                }
                const isAvailable = availableDates.includes(cell.date);
                return (
                  <button
                    key={cell.date}
                    type="button"
                    className={`booking-calendar-day ${
                      selectedDate === cell.date ? "is-active" : ""
                    } ${!isAvailable ? "is-disabled" : ""}`}
                    onClick={() => isAvailable && cell.date && selectDate(cell.date)}
                    disabled={!isAvailable}
                  >
                    {cell.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="booking-date-row">
            {datesInVisibleMonth.map((date) => (
              <button
                key={date}
                type="button"
                onClick={() => selectDate(date)}
                className={`booking-date-button ${
                  selectedDate === date ? "is-active" : ""
                }`}
              >
                <span className="booking-date-weekday">{formatWeekday(date)}</span>
                <span className="booking-date-day">{formatDayNum(date)}</span>
              </button>
            ))}
          </div>

          {selectedDate && (
            <div className="booking-time-section">
              <p className="booking-time-label">Uhrzeit für {selectedDate}:</p>
              <div className="booking-time-grid">
                {(groupedSlots[selectedDate] ?? []).map((slot) => (
                  <button
                    key={slot.time}
                    type="button"
                    onClick={() => slot.available && selectTime(slot.time)}
                    disabled={!slot.available}
                    className={`booking-time-button ${
                      selectedTime === slot.time ? "is-active" : ""
                    } ${!slot.available ? "is-occupied" : ""}`}
                  >
                    {slot.time}
                  </button>
                ))}
              </div>
            </div>
          )}
            </>
          )}

          {!loadFailed && (
          <div className="booking-submit-row">
            {promoActive && (
              <label className="booking-privacy-consent">
                <input
                  type="checkbox"
                  checked={januaryPromo}
                  onChange={(e) => setJanuaryPromo(e.target.checked)}
                />
                <span>
                  🌿 Ich möchte die <strong>Januar-Aktion 4+1</strong> nutzen:
                  4 Massagen im Voraus bezahlen, die 5. (günstigste) ist gratis.
                  Anna meldet sich wegen Zahlung und weiterer Termine. (optional)
                </span>
              </label>
            )}
            <label className="booking-privacy-consent">
              <input
                type="checkbox"
                checked={privacyAccepted}
                onChange={(e) => setPrivacyAccepted(e.target.checked)}
              />
              <span>
                Ich habe die{" "}
                <Link to="/datenschutz" target="_blank" rel="noopener noreferrer">
                  Datenschutzerklärung
                </Link>{" "}
                gelesen und stimme der Verarbeitung meiner Daten zur
                Terminbuchung zu. *
              </span>
            </label>
            <label className="booking-privacy-consent">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
              />
              <span>
                Ich habe die{" "}
                <Link to="/terminregelungen" target="_blank" rel="noopener noreferrer">
                  Terminregelungen
                </Link>{" "}
                gelesen und stimme ihnen zu. Kostenfreie Absage bis 24 Stunden
                vorher. Bei Nichterscheinen ohne Absage: Ausfallpauschale von
                50 €, höchstens der Preis der Behandlung. *
              </span>
            </label>
            <button
              className="booking-submit-button"
              onClick={submit}
              disabled={
                !form.firstName ||
                !form.lastName ||
                !form.email ||
                !form.phone ||
                !form.massageType ||
                !form.date ||
                !form.time ||
                !privacyAccepted ||
                !termsAccepted
              }
            >
              Termin bestätigen
            </button>
          </div>
          )}
        </div>
      </div>
    </section>
  );
}
