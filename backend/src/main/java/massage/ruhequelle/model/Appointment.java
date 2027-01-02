package massage.ruhequelle.model;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.Data;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Data
@Entity
@Getter
@Setter
@Table(name = "appointments")
public class Appointment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String firstName;
    private String lastName;
    private String email;
    private String phone;
    private String massageType;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate date;

    @JsonFormat(pattern = "HH:mm")
    private LocalTime time;

    /** e.g. confirmed, cancelled — used in admin list */
    @Column(length = 64)
    private String status = "confirmed";

    @Column(name = "google_calendar_event_id", length = 256)
    private String googleCalendarEventId;

    /** When the client accepted the booking rules online (Berlin time); null for bookings added by the admin. */
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private LocalDateTime termsAcceptedAt;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    @Column(length = 32)
    private String termsVersion;

    /** Promotion the client asked for when booking online; null if none. */
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    @Column(length = 64)
    private String promo;
}
