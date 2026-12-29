import {useEffect, useState} from "react";
import {Link} from "react-router-dom";
import {fetchPublicGallery, fetchPublicReviews, submitReview} from "../api/cms";
import type {GalleryItemDto} from "../types/cms";
import {useScrollAnimation} from "../hooks/useScrollAnimation";

// Must match the limits in the backend (Review.java)
const MAX_NAME_LENGTH = 80;
const MAX_TEXT_LENGTH = 1500;

const emptyForm = {name: "", rating: 5, text: "", website: ""};

type Review = {
  id: string;
  name: string;
  rating: number;
  text: string;
  date: string;
};

const initialReviews: Review[] = [
  {
    id: "1",
    name: "Maria S.",
    rating: 5,
    text: "Sehr entspannte Atmosphäre und eine Massage, die genau auf meine Bedürfnisse abgestimmt war.",
    date: "",
  },
  {
    id: "2",
    name: "Leon K.",
    rating: 5,
    text: "Professionell, freundlich und mit viel Herz. Ich komme definitiv wieder.",
    date: "",
  },
  {
    id: "3",
    name: "Natalia P.",
    rating: 5,
    text: "Man fühlt sich sofort wohl. Meine Verspannungen waren nach der Sitzung deutlich besser.",
    date: "",
  },
];

export default function Gallery() {
  const [galleryItems, setGalleryItems] = useState<GalleryItemDto[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(true);
  const [galleryError, setGalleryError] = useState("");
  const [userReviews, setUserReviews] = useState<Review[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const pageRef = useScrollAnimation<HTMLElement>();
  const reviewsRef = useScrollAnimation<HTMLDivElement>();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setGalleryLoading(true);
      setGalleryError("");
      try {
        const items = await fetchPublicGallery();
        if (!cancelled) {
          setGalleryItems(items);
        }
      } catch {
        if (!cancelled) {
          setGalleryError("Galerie konnte nicht geladen werden.");
        }
      } finally {
        if (!cancelled) {
          setGalleryLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const reviews = await fetchPublicReviews();
      if (!cancelled) {
        setUserReviews(
          reviews.map((r) => ({
            id: `review-${r.id}`,
            name: r.name,
            rating: r.rating,
            text: r.text,
            date: r.createdAt ? new Date(r.createdAt).toLocaleDateString("de-DE") : "",
          }))
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const allReviews = [...initialReviews, ...userReviews];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const trimmedName = form.name.trim();
    const trimmedText = form.text.trim();

    if (!trimmedName) {
      setError("Bitte geben Sie Ihren Namen ein.");
      return;
    }
    if (!trimmedText) {
      setError("Bitte schreiben Sie Ihren Bewertungstext.");
      return;
    }

    setSubmitting(true);
    const accepted = await submitReview({...form, name: trimmedName, text: trimmedText});
    setSubmitting(false);

    if (!accepted) {
      setError(
        "Ihre Bewertung konnte nicht gesendet werden. Bitte versuchen Sie es später noch einmal."
      );
      return;
    }
    setForm(emptyForm);
    setSuccess("Vielen Dank! Ihre Bewertung wird nach einer Prüfung veröffentlicht.");
  };

  return (
    <section
      ref={pageRef}
      className="page gallery-page scroll-animate section-watermark"
    >
      <div className="gallery-header">
        <p className="eyebrow">Galerie</p>
        <h2>Einblicke in die Praxis</h2>
        <p className="lead">
          Helle Räume, warme Farben und eine ruhige Atmosphäre für deine
          Erholung.
        </p>
      </div>

      {galleryLoading && <p className="gallery-loading">Galerie wird geladen…</p>}
      {galleryError && <p className="gallery-error">{galleryError}</p>}
      {!galleryLoading && !galleryError && galleryItems.length === 0 && (
        <p className="gallery-empty">Derzeit sind keine Galerie-Einträge vorhanden.</p>
      )}

      {galleryItems.length > 0 && (
        <>
          <p className="gallery-swipe-hint">← Wischen für mehr Einblicke →</p>
          <div className="gallery-grid">
            {galleryItems.map((item) => (
              <div
                key={item.id}
                className={`gallery-item${item.type === "VIDEO" ? " gallery-video" : ""}`}
              >
                {item.type === "VIDEO" ? (
                  <video src={item.url} controls muted loop playsInline />
                ) : (
                  <img
                    src={item.url}
                    alt={item.caption ?? "Galerie"}
                    loading="lazy"
                  />
                )}
                {item.caption && <p className="gallery-caption">{item.caption}</p>}
              </div>
            ))}
          </div>
        </>
      )}

      <hr className="section-divider" />

      <div ref={reviewsRef} className="reviews scroll-animate">
        <h3>Kundenstimmen</h3>

        <form className="review-form" onSubmit={(e) => void handleSubmit(e)}>
          <h4>Bewertung schreiben</h4>
          {error && <p className="review-form-error">{error}</p>}
          {success && <p className="review-form-success">{success}</p>}
          <div className="review-form-row">
            <label>
              Name *
              <input
                type="text"
                placeholder="Ihr Name"
                maxLength={MAX_NAME_LENGTH}
                value={form.name}
                onChange={(e) => setForm((p) => ({...p, name: e.target.value}))}
              />
            </label>
            <label>
              Bewertung
              <select
                value={form.rating}
                onChange={(e) =>
                  setForm((p) => ({...p, rating: Number(e.target.value)}))
                }
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} ★
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Ihre Bewertung *
            <textarea
              placeholder="Teilen Sie Ihre Erfahrung..."
              rows={4}
              maxLength={MAX_TEXT_LENGTH}
              value={form.text}
              onChange={(e) => setForm((p) => ({...p, text: e.target.value}))}
            />
          </label>
          <input
            className="review-form-website"
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={form.website}
            onChange={(e) => setForm((p) => ({...p, website: e.target.value}))}
          />
          <p className="review-form-hint">
            Mit dem Absenden stimmen Sie der Veröffentlichung von Name und
            Bewertung auf dieser Website zu. Die Einwilligung können Sie
            jederzeit widerrufen. Mehr dazu in der{" "}
            <Link to="/datenschutz">Datenschutzerklärung</Link>.
          </p>
          <button type="submit" className="pill-button" disabled={submitting}>
            {submitting ? "Wird gesendet…" : "Bewertung absenden"}
          </button>
        </form>

        <p className="review-form-hint">
          Wir sichten Bewertungen vor der Veröffentlichung. Ob sie von
          tatsächlichen Kundinnen und Kunden stammen, wird nicht überprüft.
        </p>
        <div className="review-grid">
          {allReviews.map((r) => (
            <article key={r.id} className="review-card">
              <div className="review-rating">
                {"★".repeat(r.rating)}
                {r.rating < 5 && (
                  <span className="review-rating-empty">
                    {"★".repeat(5 - r.rating)}
                  </span>
                )}
              </div>
              <p>"{r.text}"</p>
              <span>
                — {r.name}
                {r.date && ` · ${r.date}`}
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
