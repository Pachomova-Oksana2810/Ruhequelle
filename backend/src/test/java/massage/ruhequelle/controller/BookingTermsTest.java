package massage.ruhequelle.controller;

import massage.ruhequelle.model.Appointment;
import massage.ruhequelle.repository.AppointmentRepository;
import massage.ruhequelle.service.BrevoService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "notification.email.enabled=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BookingTermsTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AppointmentRepository appointmentRepository;

    @MockitoBean
    private BrevoService brevoService;

    @BeforeEach
    void clear() {
        appointmentRepository.deleteAll();
    }

    private static String booking(String extra) {
        return """
                {"firstName":"Erika","lastName":"Muster","email":"erika@example.com","phone":"+49000000000",
                 "massageType":"Wellness-Massage","date":"2030-01-08","time":"11:00"%s}
                """.formatted(extra);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", ",\"termsAccepted\":false", ",\"termsAccepted\":null"})
    void rejectsBookingWithoutConsent(String extra) throws Exception {
        mockMvc.perform(post("/api/appointments").contentType(MediaType.APPLICATION_JSON).content(booking(extra)))
                .andExpect(status().isBadRequest());
        assertEquals(0, appointmentRepository.count());
        verifyNoInteractions(brevoService);
    }

    @Test
    void storesConsentAndEmailsRulesAsPdf() throws Exception {
        mockMvc.perform(post("/api/appointments").contentType(MediaType.APPLICATION_JSON)
                        .content(booking(",\"termsAccepted\":true")))
                .andExpect(status().isOk());

        Appointment saved = appointmentRepository.findAll().getFirst();
        assertNotNull(saved.getTermsAcceptedAt());
        assertEquals("2027-01", saved.getTermsVersion());
        assertEquals("confirmed", saved.getStatus());

        ArgumentCaptor<byte[]> pdf = ArgumentCaptor.forClass(byte[].class);
        verify(brevoService).sendEmailWithAttachment(eq("erika@example.com"), eq("Erika Muster"), any(),
                contains("08.01.2030"), eq("Ruhequelle-Terminregelungen.pdf"), pdf.capture());
        assertTrue(new String(pdf.getValue(), 0, 5, StandardCharsets.US_ASCII).startsWith("%PDF"));
    }
}
