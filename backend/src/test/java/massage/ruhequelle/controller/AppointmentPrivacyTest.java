package massage.ruhequelle.controller;

import massage.ruhequelle.model.Appointment;
import massage.ruhequelle.repository.AppointmentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.LocalTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Client data must only be readable with the admin password. Uses a real server to cover URL encoding tricks. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class AppointmentPrivacyTest {

    private static final LocalDate DATE = LocalDate.of(2030, 1, 8);

    @Value("${local.server.port}")
    private int port;

    @Autowired
    private AppointmentRepository appointmentRepository;

    private Long id;

    @BeforeEach
    void createAppointment() {
        appointmentRepository.deleteAll();
        Appointment appointment = new Appointment();
        appointment.setFirstName("Erika");
        appointment.setLastName("Geheim");
        appointment.setPhone("+49000000000");
        appointment.setDate(DATE);
        appointment.setTime(LocalTime.of(10, 0));
        id = appointmentRepository.save(appointment).getId();
    }

    private HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
        }
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "/api/appointments",
            "/api/appointments/calendar",
            "/api/appointments/calendar/ID",
            "/api/admin/appointments",
            "/%61pi/admin/appointments",
            "/api/%61dmin/appointments",
            "/api;x=1/admin/appointments",
            "//api/admin/appointments",
            "/api//admin/appointments",
            "/x/../api/admin/appointments"
    })
    void clientDataIsNotReadableWithoutPassword(String path) throws Exception {
        HttpResponse<String> response = send(request(path.replace("ID", id.toString())));
        assertTrue(response.statusCode() >= 400, path + " answered " + response.statusCode());
        assertFalse(response.body().contains("Geheim"), path);
    }

    @Test
    void adminStillSeesAppointments() throws Exception {
        HttpResponse<String> response = send(request("/api/admin/appointments")
                .header("X-Admin-Password", "test-admin-password"));
        assertEquals(200, response.statusCode());
        assertTrue(response.body().contains("Geheim"));
    }

    @Test
    void visitorsStillSeeFreeTimes() throws Exception {
        HttpResponse<String> response = send(request("/api/appointments/availability?start=" + DATE + "&end=" + DATE));
        assertEquals(200, response.statusCode());
        assertFalse(response.body().contains("Geheim"));
    }

    @Test
    void bookingCannotOverwriteAnotherAppointment() throws Exception {
        HttpResponse<String> response = send(request("/api/appointments")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("""
                        {"id":%d,"firstName":"Max","lastName":"Neu","date":"2030-01-08","time":"11:00","termsAccepted":true}
                        """.formatted(id))));
        assertEquals(200, response.statusCode());
        assertEquals(2, appointmentRepository.count());
        assertEquals("Geheim", appointmentRepository.findById(id).orElseThrow().getLastName());
    }
}
