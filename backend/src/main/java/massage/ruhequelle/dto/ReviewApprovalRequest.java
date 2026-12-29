package massage.ruhequelle.dto;

import jakarta.validation.constraints.NotNull;

public record ReviewApprovalRequest(@NotNull Boolean approved) {
}
