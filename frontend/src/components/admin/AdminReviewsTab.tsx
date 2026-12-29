import {useCallback, useEffect, useState} from "react";
import {API_URL} from "../../api/config";
import {getAdminHeaders, handleAdminForbidden} from "../../lib/adminAuth";
import {parseReviewList, type ReviewDto} from "../../types/cms";

type Props = {
  onLogout: () => void;
  onMessage: (msg: string) => void;
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("de-DE");
}

export default function AdminReviewsTab({onLogout, onMessage}: Props) {
  const [items, setItems] = useState<ReviewDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/admin/reviews`, {headers: getAdminHeaders()});
      if (handleAdminForbidden(res.status, onLogout)) {
        return;
      }
      if (!res.ok) {
        setError(`Laden fehlgeschlagen (${res.status}).`);
        setItems([]);
        return;
      }
      setItems(parseReviewList(await res.json()));
    } catch {
      setError("Netzwerkfehler.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [onLogout]);

  useEffect(() => {
    void load();
  }, [load]);

  const setApproved = async (item: ReviewDto, approved: boolean) => {
    onMessage("");
    try {
      const res = await fetch(`${API_URL}/api/admin/reviews/${item.id}`, {
        method: "PUT",
        headers: getAdminHeaders(),
        body: JSON.stringify({approved}),
      });
      if (handleAdminForbidden(res.status, onLogout)) {
        return;
      }
      if (!res.ok) {
        onMessage(`Aktualisierung fehlgeschlagen (${res.status}).`);
        return;
      }
      onMessage(approved ? "Bewertung veröffentlicht." : "Bewertung ausgeblendet.");
      await load();
    } catch {
      onMessage("Netzwerkfehler.");
    }
  };

  const remove = async (id: number) => {
    if (!confirm("Diese Bewertung wirklich löschen?")) {
      return;
    }
    onMessage("");
    try {
      const res = await fetch(`${API_URL}/api/admin/reviews/${id}`, {
        method: "DELETE",
        headers: getAdminHeaders(),
      });
      if (handleAdminForbidden(res.status, onLogout)) {
        return;
      }
      if (!res.ok) {
        onMessage(`Löschen fehlgeschlagen (${res.status}).`);
        return;
      }
      onMessage("Bewertung gelöscht.");
      await load();
    } catch {
      onMessage("Netzwerkfehler.");
    }
  };

  const pendingCount = items.filter((item) => !item.approved).length;

  return (
    <div className="admin-grid">
      <div className="admin-card admin-card-wide">
        <div className="admin-section-header">
          <h2>Bewertungen</h2>
          <button type="button" className="admin-btn-ghost" onClick={() => void load()}>
            Aktualisieren
          </button>
        </div>
        {loading && <p className="admin-hint">Lade Bewertungen…</p>}
        {error && <p className="admin-error">{error}</p>}
        {!loading && !error && (
          <p className="admin-hint">Warten auf Freigabe: {pendingCount}</p>
        )}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Sterne</th>
                <th>Text</th>
                <th>Datum</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {!loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="admin-table-empty">
                    Keine Bewertungen.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.rating} ★</td>
                    <td className="admin-review-text">{item.text}</td>
                    <td>{formatDate(item.createdAt)}</td>
                    <td>{item.approved ? "Veröffentlicht" : "Wartet auf Freigabe"}</td>
                    <td className="admin-actions">
                      <button
                        type="button"
                        className="admin-btn-small"
                        onClick={() => void setApproved(item, !item.approved)}
                      >
                        {item.approved ? "Ausblenden" : "Freigeben"}
                      </button>
                      <button
                        type="button"
                        className="admin-btn-small admin-btn-danger"
                        onClick={() => void remove(item.id)}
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
    </div>
  );
}
