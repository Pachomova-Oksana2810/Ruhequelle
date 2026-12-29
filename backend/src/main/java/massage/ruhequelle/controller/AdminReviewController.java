package massage.ruhequelle.controller;

import jakarta.validation.Valid;
import massage.ruhequelle.dto.ReviewApprovalRequest;
import massage.ruhequelle.model.Review;
import massage.ruhequelle.repository.ReviewRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/admin/reviews")
public class AdminReviewController {

    private final ReviewRepository reviewRepository;

    public AdminReviewController(ReviewRepository reviewRepository) {
        this.reviewRepository = reviewRepository;
    }

    @GetMapping
    public List<Review> listAll() {
        return reviewRepository.findAllByOrderByApprovedAscCreatedAtDescIdDesc();
    }

    @PutMapping("/{id}")
    public Review setApproved(@PathVariable Long id, @Valid @RequestBody ReviewApprovalRequest request) {
        Review review = reviewRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));
        review.setApproved(request.approved());
        return reviewRepository.save(review);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!reviewRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found");
        }
        reviewRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
