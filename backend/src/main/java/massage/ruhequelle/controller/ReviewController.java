package massage.ruhequelle.controller;

import jakarta.validation.Valid;
import massage.ruhequelle.dto.ReviewRequest;
import massage.ruhequelle.model.Review;
import massage.ruhequelle.repository.ReviewRepository;
import massage.ruhequelle.service.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {

    private static final Logger log = LoggerFactory.getLogger(ReviewController.class);

    /** Stops a spam wave from filling the database and the owner's inbox. */
    static final int MAX_PENDING_REVIEWS = 50;

    private final ReviewRepository reviewRepository;
    private final NotificationService notificationService;

    public ReviewController(ReviewRepository reviewRepository, NotificationService notificationService) {
        this.reviewRepository = reviewRepository;
        this.notificationService = notificationService;
    }

    @GetMapping
    public List<Review> listApproved() {
        return reviewRepository.findByApprovedTrueOrderByCreatedAtDescIdDesc();
    }

    @PostMapping
    public ResponseEntity<Void> submit(@Valid @RequestBody ReviewRequest request) {
        if (request.website() != null && !request.website().isBlank()) {
            // Answer as usual so that the bot does not learn it was detected
            return ResponseEntity.status(HttpStatus.CREATED).build();
        }
        if (reviewRepository.countByApprovedFalse() >= MAX_PENDING_REVIEWS) {
            log.warn("Review rejected: {} reviews are already waiting for approval", MAX_PENDING_REVIEWS);
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).build();
        }

        Review review = new Review();
        review.setName(request.name().trim());
        review.setRating(request.rating());
        review.setText(request.text().trim());
        review.setCreatedAt(LocalDateTime.now());
        Review saved = reviewRepository.save(review);

        try {
            notificationService.notifyNewReview(saved);
        } catch (Exception e) {
            log.error("Review saved (id={}) but notification failed: {}", saved.getId(), e.getMessage(), e);
        }
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }
}
