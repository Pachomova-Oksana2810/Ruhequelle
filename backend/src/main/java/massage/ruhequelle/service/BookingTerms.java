package massage.ruhequelle.service;

import org.springframework.core.io.ClassPathResource;

import java.io.IOException;
import java.io.UncheckedIOException;

/**
 * The booking rules clients accept. When the text changes, update the page Terminregelungen.tsx,
 * both copies of the PDF (backend resources and frontend/public) and VERSION together.
 */
public final class BookingTerms {

    public static final String VERSION = "2027-01";
    public static final String FILE_NAME = "Ruhequelle-Terminregelungen.pdf";

    private BookingTerms() {
    }

    public static byte[] pdf() {
        try {
            return new ClassPathResource("terms/" + FILE_NAME).getContentAsByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
