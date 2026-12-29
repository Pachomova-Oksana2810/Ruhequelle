package massage.ruhequelle.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import massage.ruhequelle.model.Review;

/**
 * Review submitted by a visitor.
 *
 * @param website honeypot: hidden in the form, so only bots fill it in
 */
public record ReviewRequest(
        @NotBlank @Size(max = Review.MAX_NAME_LENGTH) String name,
        @NotNull @Min(1) @Max(5) Integer rating,
        @NotBlank @Size(max = Review.MAX_TEXT_LENGTH) String text,
        String website
) {
}
