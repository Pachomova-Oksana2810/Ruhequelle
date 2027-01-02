import {useEffect, useState} from "react";
import {Link} from "react-router-dom";
import {API_URL} from "../api/config";
import {fetchPublicNews} from "../api/cms";
import type {NewsItem} from "../types/cms";
import {useScrollAnimation} from "../hooks/useScrollAnimation";

const NEWS_POLL_MS = 5000;

/** Die Januar-Aktion verschwindet nach dem 31.01.2027 (Berliner Zeit) automatisch. */
const JANUARY_PROMO_END = new Date("2027-02-01T00:00:00+01:00");

function formatNewsDate(iso: string): string {
  if (!iso) {
    return "";
  }
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return iso;
    }
    return new Intl.DateTimeFormat("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date);
  } catch {
    return iso;
  }
}

export default function Home() {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [muted, setMuted] = useState(true);
  const [showPromo] = useState(() => new Date() < JANUARY_PROMO_END);
  const promoRef = useScrollAnimation<HTMLElement>();
  const newsRef = useScrollAnimation<HTMLElement>();
  const actionsRef = useScrollAnimation<HTMLElement>();

  useEffect(() => {
    fetch(`${API_URL}/api/news`)
      .then((r) => r.json())
      .then((data) => console.log("News API response:", data))
      .catch((e) => console.error("News API error:", e));
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = async (initial: boolean) => {
      try {
        const items = await fetchPublicNews();
        if (!cancelled) {
          setNews(items);
        }
      } catch (e) {
        console.error("News API error:", e);
        if (!cancelled) {
          setNews([]);
        }
      } finally {
        if (!cancelled && initial) {
          setNewsLoading(false);
        }
      }
    };

    void load(true);
    const intervalId = window.setInterval(() => void load(false), NEWS_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <>
      <div className="video-hero">
        <div className="video-hero__media">
          <video
            className="video-hero__video"
            src="https://res.cloudinary.com/dxkyx2vsa/video/upload/fl_progressive/v1789130237/Heder12_zpaiyb.mp4"
            poster="https://res.cloudinary.com/dxkyx2vsa/video/upload/so_0,f_jpg/v1789130237/Heder12_zpaiyb.jpg"
            autoPlay
            muted={muted}
            loop
            playsInline
            preload="metadata"
            width={1280}
            height={720}
          />
          <div className="video-hero__overlay" />
          <button
            className="video-hero__sound"
            onClick={() => setMuted(!muted)}
            aria-label={muted ? "Ton einschalten" : "Ton ausschalten"}
          >
            {muted ? "🔇" : "🔊"}
          </button>
        </div>
        <div className="video-hero__content">
          <h1 className="video-hero__title">Ruhequelle</h1>
          <p className="video-hero__subtitle">
            Massage & Entspannung in Koblenz
          </p>
          <Link to="/appointment" className="video-hero__button pill-button">
            Termin buchen
          </Link>
        </div>
        <div className="video-hero__scroll" aria-hidden />
      </div>

      {showPromo && (
        <>
          <hr className="section-divider" />

          <section
            ref={promoRef}
            className="page actions-page scroll-animate section-watermark"
          >
            <h2>Januar-Aktion bei Ruhequelle</h2>
            <p className="actions-subtitle">
              Starte entspannt ins neue Jahr und gönn dir regelmäßig eine
              Auszeit vom Alltag. 🤍
            </p>

            <article className="action-card promo-card">
              <div className="action-image">
                <img
                  src="/images/januar-aktion-2027.jpg"
                  alt="Januar Special: 4 + 1 gratis. Vier Massagen buchen und die 5. Massage geschenkt bekommen. Gültig vom 01.01. bis 31.01."
                  width={1024}
                  height={1280}
                />
              </div>
              <div className="action-content">
                <h3 className="action-title">
                  4 Massagen buchen und bezahlen – die 5. Massage bekommst du
                  geschenkt!
                </h3>
                <p className="action-tagline">
                  Im gesamten Januar wartet ein besonderes Angebot auf dich.
                </p>
                <p>
                  <strong>Die Aktionsbedingungen:</strong>
                </p>
                <ul className="action-list">
                  <li>
                    Du buchst 4 Massagen und bezahlst diese direkt zusammen im
                    Voraus.
                  </li>
                  <li>Als Dankeschön erhältst du eine 5. Massage kostenlos.</li>
                  <li>
                    Die Aktion gilt für Buchungen im Zeitraum vom 01.01. bis
                    einschließlich 31.01.2027.
                  </li>
                  <li>
                    Das Angebot gilt nur bei gemeinsamer Vorauszahlung der vier
                    Massagen.
                  </li>
                  <li>
                    Die Termine für deine Massagen werden individuell und nach
                    Verfügbarkeit vereinbart.
                  </li>
                </ul>
                <p>
                  Eine wunderbare Gelegenheit, dir selbst etwas Gutes zu tun,
                  regelmäßig Zeit für dich einzuplanen und dabei eine Massage
                  geschenkt zu bekommen. 🌸
                </p>
                <p>
                  Du möchtest dir das Angebot sichern?{" "}
                  <a href="mailto:koldakova.anna88@gmail.com?subject=Januar-Aktion%204%2B1">
                    Schreib mir gerne eine Nachricht
                  </a>{" "}
                  oder vereinbare direkt deinen Termin. Ich freue mich auf dich!
                </p>
                <Link className="pill-button" to="/appointment">
                  Termin buchen
                </Link>
              </div>
            </article>
          </section>
        </>
      )}

      <hr className="section-divider" />

      <section
        ref={newsRef}
        className="page news-page scroll-animate section-watermark"
      >
        <h2>Aktuelles</h2>
        <p className="news-subtitle">Neuigkeiten aus der Praxis</p>
        {newsLoading && (
          <p className="news-loading">Nachrichten werden geladen…</p>
        )}
        {!newsLoading && news.length === 0 && (
          <p className="news-empty">Derzeit sind keine Neuigkeiten vorhanden.</p>
        )}
        {!newsLoading && news.length > 0 && (
          <div className="news-list">
            {news.map((item) => (
              <article key={item.id} className="action-card news-card">
                {item.imageUrl && (
                  <div className="action-image">
                    <img
                      src={encodeURI(item.imageUrl)}
                      alt={item.title}
                      loading="lazy"
                    />
                  </div>
                )}
                <div className="action-content">
                  <h3 className="action-title">{item.title}</h3>
                  {item.publishedAt && (
                    <p className="news-date">{formatNewsDate(item.publishedAt)}</p>
                  )}
                  <div className="news-content">
                    {item.content.split("\n").map((paragraph, index) =>
                      paragraph.trim() ? <p key={index}>{paragraph}</p> : null
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <hr className="section-divider" />

      <section
        ref={actionsRef}
        className="page actions-page scroll-animate section-watermark"
      >
        <h2>Aktuelle Aktionen & Specials</h2>
        <p className="actions-subtitle">Besondere Rituale für besondere Momente</p>

        <article className="action-card">
          <div className="action-image">
            <img
              src="/images/rueckenpflege.png"
              alt="Intensive Rückenpflege mit Beinmassage"
              loading="lazy"
            />
          </div>
          <div className="action-content">
            <h3 className="action-title">
              <span className="action-icon">✨</span> Neue Behandlung – Intensive
              Rückenpflege
            </h3>
            <p className="action-tagline">
              Zeit für Ihre Haut. Zeit für sich.
            </p>
            <p>
              Die Haut am Rücken benötigt ebenso regelmäßige Pflege wie die
              Gesichtshaut. Dennoch wird dieser Bereich häufig vernachlässigt.
            </p>
            <p>
              Diese intensive Rückenpflege unterstützt die Reinigung der Haut,
              verbessert ihr Erscheinungsbild und sorgt für ein angenehmes
              Hautgefühl.
            </p>
            <p>Die Behandlung umfasst:</p>
            <ul className="action-list">
              <li>Reinigung der Rückenhaut</li>
              <li>Peeling für ein glatteres und ebenmäßigeres Hautbild</li>
              <li>
                Eine individuell auf die Bedürfnisse der Haut abgestimmte Maske
              </li>
              <li>Abschließende Pflege</li>
            </ul>
            <p>
              Während die Maske einwirkt, genießen Sie eine Beinmassage, die zur
              Entspannung beiträgt und die Behandlung besonders angenehm macht.
            </p>
            <p>
              Nach der Behandlung wirkt die Haut gepflegter, glatter und
              frischer. Gleichzeitig sorgt die Kombination aus Hautpflege und
              Massage für Wohlbefinden und Entspannung.
            </p>
            <div className="action-meta">
              <span>
                <span className="action-meta-icon">⏱</span> Dauer: 60 Minuten
              </span>
              <span>
                <span className="action-meta-icon">💶</span> Preis: 75 €
              </span>
            </div>
            <p>
              Terminvereinbarung telefonisch oder per Direktnachricht.
            </p>
            <Link className="pill-button" to="/appointment">
              Jetzt Termin buchen
            </Link>
          </div>
        </article>
      </section>
    </>
  );
}
