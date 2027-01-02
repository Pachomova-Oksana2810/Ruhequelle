package massage.ruhequelle.service;

import java.time.LocalDate;

/** "4 + 1 gratis": valid for bookings made from 01.01. to 31.01.2027 (see frontend/src/data/promo.ts). */
public final class JanuaryPromo {

    public static final String LABEL = "Januar-Aktion 4+1";

    private static final LocalDate START = LocalDate.of(2027, 1, 1);
    private static final LocalDate END = LocalDate.of(2027, 1, 31);

    private JanuaryPromo() {
    }

    public static boolean isActive(LocalDate bookingDay) {
        return !bookingDay.isBefore(START) && !bookingDay.isAfter(END);
    }
}
