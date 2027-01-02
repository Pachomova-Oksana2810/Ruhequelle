package massage.ruhequelle.dto;

import java.time.LocalDate;
import java.time.LocalTime;

/** What a visitor may send when booking online. Everything else is set by the server. */
public record BookingRequest(
        String firstName,
        String lastName,
        String email,
        String phone,
        String massageType,
        LocalDate date,
        LocalTime time,
        Boolean termsAccepted,
        Boolean januaryPromo
) {
}
