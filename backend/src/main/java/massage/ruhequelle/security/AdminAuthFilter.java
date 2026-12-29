package massage.ruhequelle.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.UrlPathHelper;

import java.io.IOException;

@Component
public class AdminAuthFilter extends OncePerRequestFilter {

    public static final String HEADER_NAME = "X-Admin-Password";

    private static final UrlPathHelper PATH_HELPER = new UrlPathHelper();

    @Value("${ADMIN_PASSWORD:}")
    private String adminPassword;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if (adminPassword == null || adminPassword.isBlank()) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        String provided = request.getHeader(HEADER_NAME);
        if (provided == null || !adminPassword.equals(provided)) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        filterChain.doFilter(request, response);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        // Compare the decoded path, as Spring does when it picks the controller. The raw URI
        // would let encoded spellings of /api/admin through without a password.
        String path = PATH_HELPER.getPathWithinApplication(request);
        return !path.startsWith("/api/admin");
    }
}
