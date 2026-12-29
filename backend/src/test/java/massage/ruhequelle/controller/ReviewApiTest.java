package massage.ruhequelle.controller;

import massage.ruhequelle.model.Review;
import massage.ruhequelle.repository.ReviewRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDateTime;

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReviewApiTest {

    private static final String ADMIN_PASSWORD = "test-admin-password";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ReviewRepository reviewRepository;

    @BeforeEach
    void clearReviews() {
        reviewRepository.deleteAll();
    }

    private ResultActions submit(String json) throws Exception {
        return mockMvc.perform(post("/api/reviews").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private ResultActions setApproved(long id, String json) throws Exception {
        return mockMvc.perform(put("/api/admin/reviews/" + id)
                .header("X-Admin-Password", ADMIN_PASSWORD)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void reviewIsPublicOnlyWhileApproved() throws Exception {
        // A visitor cannot approve their own review
        submit("""
                {"name":" Erika ","rating":4,"text":" Schöne Massage ","approved":true}
                """).andExpect(status().isCreated());

        mockMvc.perform(get("/api/reviews")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/admin/reviews").header("X-Admin-Password", ADMIN_PASSWORD))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].approved").value(false));

        long id = reviewRepository.findAll().getFirst().getId();
        setApproved(id, "{\"approved\":true}").andExpect(status().isOk());
        mockMvc.perform(get("/api/reviews"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].name").value("Erika"))
                .andExpect(jsonPath("$[0].rating").value(4))
                .andExpect(jsonPath("$[0].text").value("Schöne Massage"));

        setApproved(id, "{\"approved\":false}").andExpect(status().isOk());
        mockMvc.perform(get("/api/reviews")).andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(delete("/api/admin/reviews/" + id).header("X-Admin-Password", ADMIN_PASSWORD))
                .andExpect(status().isNoContent());
        assertEquals(0, reviewRepository.count());
    }

    @Test
    void invalidReviewsAreRejected() throws Exception {
        submit("{\"name\":\" \",\"rating\":5,\"text\":\"Gut\"}").andExpect(status().isBadRequest());
        submit("{\"name\":\"Eva\",\"rating\":5,\"text\":\"\"}").andExpect(status().isBadRequest());
        submit("{\"name\":\"Eva\",\"rating\":6,\"text\":\"Gut\"}").andExpect(status().isBadRequest());
        submit("{\"name\":\"Eva\",\"text\":\"Gut\"}").andExpect(status().isBadRequest());
        submit("{\"name\":\"Eva\",\"rating\":5,\"text\":\"" + "a".repeat(Review.MAX_TEXT_LENGTH + 1) + "\"}")
                .andExpect(status().isBadRequest());
        assertEquals(0, reviewRepository.count());
    }

    @Test
    void honeypotSubmissionIsNotStored() throws Exception {
        submit("{\"name\":\"Bot\",\"rating\":5,\"text\":\"Spam\",\"website\":\"http://spam.example\"}")
                .andExpect(status().isCreated());
        assertEquals(0, reviewRepository.count());
    }

    @Test
    void newReviewsAreRefusedWhileTooManyArePending() throws Exception {
        for (int i = 0; i < ReviewController.MAX_PENDING_REVIEWS; i++) {
            Review review = new Review();
            review.setName("Eva");
            review.setRating(5);
            review.setText("Gut");
            review.setCreatedAt(LocalDateTime.now());
            reviewRepository.save(review);
        }
        submit("{\"name\":\"Eva\",\"rating\":5,\"text\":\"Gut\"}").andExpect(status().isTooManyRequests());
    }

    @Test
    void adminEndpointsRequirePassword() throws Exception {
        mockMvc.perform(get("/api/admin/reviews")).andExpect(status().isForbidden());
        mockMvc.perform(put("/api/admin/reviews/1").contentType(MediaType.APPLICATION_JSON)
                .content("{\"approved\":true}")).andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/admin/reviews/1")).andExpect(status().isForbidden());
    }
}
