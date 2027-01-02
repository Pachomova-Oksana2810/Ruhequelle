/** Bei Textänderungen auch beide PDFs und BookingTerms.VERSION im Backend anpassen. */
export default function Terminregelungen() {
  return (
    <section className="page datenschutz-page">
      <h2>Terminvereinbarung &amp; Ausfallregelung</h2>
      <p className="datenschutz-subtitle">
        Ruhequelle – Massage und kosmetische Behandlungen
      </p>

      <div className="datenschutz-block">
        <h3>Verbindliche Terminvereinbarung</h3>
        <p>
          Ein Termin gilt als verbindlich vereinbart, sobald er von
          Ruhequelle ausdrücklich bestätigt wurde.
        </p>
      </div>

      <div className="datenschutz-block">
        <h3>Rechtzeitige Terminabsage</h3>
        <p>
          Eine kostenfreie Absage oder Verschiebung ist bis spätestens
          24 Stunden vor dem vereinbarten Termin möglich.
        </p>
      </div>

      <div className="datenschutz-block">
        <h3>Nichterscheinen ohne Absage</h3>
        <p>
          Erscheint die Kundin bzw. der Kunde ohne vorherige
          Benachrichtigung nicht zum vereinbarten Termin, berechnen wir
          eine Ausfallpauschale von 50 €, höchstens jedoch den Preis der
          gebuchten Behandlung.
        </p>
      </div>

      <div className="datenschutz-block">
        <h3>Kurzfristige Absage</h3>
        <p>
          Bei einer Absage weniger als 24 Stunden vor dem vereinbarten
          Termin kann unter den gesetzlichen Voraussetzungen ein
          Ausfallhonorar gemäß § 615 BGB geltend gemacht werden.
        </p>
        <p>
          Die Höhe richtet sich nach dem tatsächlich entstandenen
          Ausfall. Ersparte Aufwendungen sowie Einnahmen aus einer
          anderweitigen Vergabe des Termins werden berücksichtigt.
        </p>
      </div>

      <div className="datenschutz-block">
        <h3>Nachweis eines geringeren Schadens</h3>
        <p>
          Der Kundin bzw. dem Kunden bleibt in allen Fällen der Nachweis
          vorbehalten, dass kein oder ein wesentlich geringerer Schaden
          entstanden ist.
        </p>
      </div>

      <div className="datenschutz-block">
        <h3>Unvorhersehbare Verhinderung</h3>
        <p>
          Bei unvorhersehbaren und unvermeidbaren Verhinderungsgründen
          bitten wir um eine möglichst frühzeitige Nachricht. Wir prüfen
          solche Fälle individuell.
        </p>
      </div>

      <div className="datenschutz-block">
        <h3>Terminbestätigung</h3>
        <p>
          Mit der Bestätigung der Terminbuchung und der Zustimmung zu
          diesen Bedingungen werden die Terminregelungen Bestandteil der
          Vereinbarung.
        </p>
      </div>

      <div className="datenschutz-block">
        <p>
          Vielen Dank für dein Verständnis und deinen respektvollen Umgang mit
          unserer gemeinsamen Zeit.
        </p>
        <p>Ruhequelle – Zeit für dich.</p>
        <p>
          Stand: Januar 2027 ·{" "}
          <a href="/Ruhequelle-Terminregelungen.pdf" target="_blank" rel="noopener noreferrer">
            Als PDF öffnen
          </a>
        </p>
      </div>
    </section>
  );
}
