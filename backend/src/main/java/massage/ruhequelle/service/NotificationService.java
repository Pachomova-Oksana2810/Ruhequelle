package massage.ruhequelle.service;

import massage.ruhequelle.model.Appointment;
import massage.ruhequelle.model.Review;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestTemplate;

import jakarta.annotation.PostConstruct;

import java.util.Map;
import java.time.format.DateTimeFormatter;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd.MM.yyyy");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter DATE_TIME_FMT = DateTimeFormatter.ofPattern("dd.MM.yyyy, HH:mm");

    private final BrevoService brevoService;
    private final RestTemplate restTemplate;

    @Value("${notification.email.enabled:true}")
    private boolean emailEnabled;

    @Value("${notification.email.to:koldakova.anna88@gmail.com}")
    private String emailTo;

    @Value("${notification.telegram.enabled:true}")
    private boolean telegramEnabled;

    @Value("${notification.telegram.bot-token:}")
    private String telegramBotToken;

    @Value("${notification.telegram.chat-id:}")
    private String telegramChatId;

    public NotificationService(BrevoService brevoService, RestTemplate restTemplate) {
        this.brevoService = brevoService;
        this.restTemplate = restTemplate;
    }

    @PostConstruct
    public void logConfig() {
        log.info("Notification config: emailEnabled={}, telegramEnabled={}, hasTelegramToken={}, hasTelegramChatId={}",
                emailEnabled, telegramEnabled,
                telegramBotToken != null && !telegramBotToken.isBlank(),
                telegramChatId != null && !telegramChatId.isBlank());
    }

    public void sendReminder(Appointment appointment) {
        String dateStr = appointment.getDate().format(DATE_FMT);
        String timeStr = appointment.getTime().format(TIME_FMT);
        String treatment = appointment.getMassageType() != null ? appointment.getMassageType() : "—";

        try {
            String subject = "Erinnerung: Ihr Massagetermin morgen – Ruhequelle";
            String body =
                    "Guten Tag \n\n"
                            + "wir möchten Sie an Ihren Massagetermin morgen erinnern:\n\n"
                            + "Datum: " + dateStr + "\n"
                            + "Uhrzeit: " + timeStr + " Uhr\n"
                            + "Behandlung: " + treatment + "\n\n"
                            + "Adresse: Neustadt 23A, 56068 Koblenz\n\n"
                            + "Bei Fragen oder falls Sie absagen müssen, melden Sie sich bitte rechtzeitig.\n\n"
                            + "Bis morgen!\n"
                            + "Ihr Ruhequelle-Team";

            String clientEmail = appointment.getEmail();
            if (emailEnabled && clientEmail != null && !clientEmail.isBlank()) {
                String fn = appointment.getFirstName() != null ? appointment.getFirstName().trim() : "";
                String ln = appointment.getLastName() != null ? appointment.getLastName().trim() : "";
                String clientName = (fn + " " + ln).trim();
                brevoService.sendEmail(
                        clientEmail,
                        clientName,
                        "Erinnerung: Ihr Massagetermin morgen - Ruhequelle",
                        body
                );
            } else if (emailEnabled) {
                log.debug("Reminder email skipped: empty client email for appointment id={}", appointment.getId());
            }

            brevoService.sendSms(
                    appointment.getPhone(),
                    "Erinnerung Ruhequelle: Morgen " + dateStr + " um " + timeStr + " Uhr - " + treatment + ". "
                            + "Neustadt 23A, Koblenz. Bei Fragen bitte melden."
            );

            boolean hasTelegram = telegramBotToken != null && !telegramBotToken.isBlank()
                    && telegramChatId != null && !telegramChatId.isBlank();
            if (telegramEnabled && hasTelegram) {
                try {
                    String ownerMessage = String.format(
                            "⏰ Erinnerung gesendet für morgen %s um %s Uhr – %s",
                            dateStr,
                            timeStr,
                            treatment
                    );
                    postTelegramMessageToOwner(ownerMessage);
                    log.info(
                            "Reminder Telegram notification sent for appointment id={}",
                            appointment.getId()
                    );
                } catch (Exception e) {
                    log.error(
                            "Failed to send reminder Telegram for appointment id={}: {}",
                            appointment.getId(),
                            e.getMessage(),
                            e
                    );
                }
            } else {
                log.debug(
                        "Reminder Telegram skipped: enabled={}, hasToken={}, hasChatId={}",
                        telegramEnabled,
                        telegramBotToken != null && !telegramBotToken.isBlank(),
                        telegramChatId != null && !telegramChatId.isBlank()
                );
            }

            log.info("Reminder processed for appointment id={}", appointment.getId());
        } catch (Exception e) {
            log.error(
                    "Unexpected error in sendReminder for appointment id={}: {}",
                    appointment.getId(),
                    e.getMessage(),
                    e
            );
        }
    }

    public void notifyNewBooking(Appointment appointment) {
        String subject = "Neue Buchung: Ruhequelle";
        String body = buildMessage(appointment);
        log.info("Sending booking notifications for appointment: {} {} at {} {}",
                appointment.getFirstName(), appointment.getLastName(),
                appointment.getDate(), appointment.getTime());

        String dateStr = appointment.getDate().format(DATE_FMT);
        String timeStr = appointment.getTime().format(TIME_FMT);
        String massageType = appointment.getMassageType() != null ? appointment.getMassageType() : "—";
        String firstName = appointment.getFirstName() != null ? appointment.getFirstName() : "";

        if (emailEnabled) {
            brevoService.sendEmail(
                    emailTo,
                    "Ruhequelle",
                    "Neue Buchung: " + appointment.getFirstName() + " " + appointment.getLastName(),
                    body
            );
            sendBookingConfirmation(appointment);
        } else {
            log.debug("Email notifications disabled");
        }

        brevoService.sendSms(
                appointment.getPhone(),
                "Hallo " + firstName + "! Ihr Termin bei Ruhequelle wurde bestaetigt. "
                        + "Datum: " + dateStr + " um " + timeStr + " Uhr. "
                        + "Behandlung: " + massageType + ". "
                        + "Adresse: Neustadt 23A, 56068 Koblenz."
        );

        boolean hasTelegram = telegramBotToken != null && !telegramBotToken.isBlank()
                && telegramChatId != null && !telegramChatId.isBlank();
        if (telegramEnabled && hasTelegram) {
            sendTelegram("📅 " + subject + "\n\n" + body);
        } else {
            log.warn("Telegram skipped: enabled={}, hasToken={}, hasChatId={}",
                    telegramEnabled, telegramBotToken != null && !telegramBotToken.isBlank(),
                    telegramChatId != null && !telegramChatId.isBlank());
        }
    }

    /** Confirms the booking to the client and attaches the booking rules they accepted. */
    private void sendBookingConfirmation(Appointment a) {
        String firstName = a.getFirstName() != null ? a.getFirstName().trim() : "";
        String lastName = a.getLastName() != null ? a.getLastName().trim() : "";
        String clientName = (firstName + " " + lastName).trim();
        String body = "Guten Tag " + clientName + ",\n\n"
                + "vielen Dank für Ihre Buchung. Hiermit bestätigen wir Ihren Termin:\n\n"
                + "Datum: " + a.getDate().format(DATE_FMT) + "\n"
                + "Uhrzeit: " + a.getTime().format(TIME_FMT) + " Uhr\n"
                + "Behandlung: " + (a.getMassageType() != null ? a.getMassageType() : "—") + "\n"
                + "Adresse: Neustadt 23A, 56068 Koblenz\n\n"
                + (a.getPromo() != null
                        ? "Sie haben die " + a.getPromo() + " gewählt. Zur Vorauszahlung der vier Massagen und zu "
                                + "den weiteren Terminen melden wir uns bei Ihnen.\n\n"
                        : "")
                + "Bis 24 Stunden vor dem Termin können Sie kostenfrei absagen oder verschieben: "
                + "Tel. +49 170 599 6137 oder per Antwort auf diese E-Mail.\n"
                + "Wenn Sie ohne Absage nicht erscheinen, berechnen wir eine Ausfallpauschale von 50 €, "
                + "höchstens jedoch den Preis der gebuchten Behandlung.\n\n"
                + "Die vollständigen Terminregelungen finden Sie im Anhang (PDF). Sie haben ihnen bei der Buchung am "
                + a.getTermsAcceptedAt().format(DATE_TIME_FMT) + " Uhr zugestimmt.\n\n"
                + "Wir freuen uns auf Sie!\n"
                + "Ihr Ruhequelle-Team";
        brevoService.sendEmailWithAttachment(
                a.getEmail(),
                clientName,
                "Terminbestätigung: " + a.getDate().format(DATE_FMT) + " um " + a.getTime().format(TIME_FMT)
                        + " Uhr – Ruhequelle",
                body,
                BookingTerms.FILE_NAME,
                BookingTerms.pdf()
        );
    }

    /** Tells the owner that a review is waiting for approval in the admin panel. */
    public void notifyNewReview(Review review) {
        String body = "Name: " + review.getName() + "\n"
                + "Bewertung: " + review.getRating() + " von 5\n\n"
                + review.getText() + "\n\n"
                + "Die Bewertung ist noch nicht öffentlich. Freigeben oder löschen im Admin-Bereich unter \"Bewertungen\".";

        if (emailEnabled) {
            brevoService.sendEmail(emailTo, "Ruhequelle", "Neue Bewertung wartet auf Freigabe", body);
        }
        boolean hasTelegram = telegramBotToken != null && !telegramBotToken.isBlank()
                && telegramChatId != null && !telegramChatId.isBlank();
        if (telegramEnabled && hasTelegram) {
            sendTelegram("⭐ Neue Bewertung: Ruhequelle\n\n" + body);
        }
    }

    private String buildMessage(Appointment a) {
        String promo = a.getPromo() != null
                ? "\n\n🌿 " + a.getPromo() + ": Bitte Vorauszahlung und weitere Termine vereinbaren."
                : "";
        return String.format(
                "Neue Terminbuchung:\n\n" +
                "Name: %s %s\n" +
                "E-Mail: %s\n" +
                "Telefon: %s\n" +
                "Behandlung: %s\n" +
                "Datum: %s\n" +
                "Uhrzeit: %s\n" +
                "Terminregelungen zugestimmt: %s",
                a.getFirstName(), a.getLastName(),
                a.getEmail(), a.getPhone(),
                a.getMassageType() != null ? a.getMassageType() : "—",
                a.getDate().format(DATE_FMT),
                a.getTime().format(TIME_FMT),
                a.getTermsAcceptedAt() != null ? a.getTermsAcceptedAt().format(DATE_TIME_FMT) + " Uhr" : "—"
        ) + promo;
    }

    private void postTelegramMessageToOwner(String text) {
        String url = "https://api.telegram.org/bot" + telegramBotToken + "/sendMessage";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, Object>> request = new HttpEntity<>(
                Map.of("chat_id", telegramChatId, "text", text),
                headers
        );
        restTemplate.postForObject(url, request, String.class);
    }

    private void sendTelegram(String text) {
        try {
            String url = "https://api.telegram.org/bot" + telegramBotToken + "/sendMessage";
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> request = new HttpEntity<>(
                    Map.of("chat_id", telegramChatId, "text", text),
                    headers
            );
            restTemplate.postForObject(url, request, String.class);
            log.info("Booking notification sent to Telegram chat {}", telegramChatId);
        } catch (Exception e) {
            log.error("Failed to send Telegram notification: {}. Check TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID", e.getMessage(), e);
        }
    }
}
