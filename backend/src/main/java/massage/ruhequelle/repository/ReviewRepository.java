package massage.ruhequelle.repository;

import massage.ruhequelle.model.Review;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ReviewRepository extends JpaRepository<Review, Long> {

    List<Review> findByApprovedTrueOrderByCreatedAtDescIdDesc();

    /** Reviews waiting for approval first, newest first within each group. */
    List<Review> findAllByOrderByApprovedAscCreatedAtDescIdDesc();

    long countByApprovedFalse();
}
