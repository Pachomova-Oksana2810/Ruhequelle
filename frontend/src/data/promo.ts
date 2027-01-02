/** Januar-Aktion 4+1: endet nach dem 31.01.2027 (Berliner Zeit). Im Backend: JanuaryPromo.java */
const JANUARY_PROMO_END = new Date("2027-02-01T00:00:00+01:00");

export function isJanuaryPromoActive(): boolean {
  return new Date() < JANUARY_PROMO_END;
}
