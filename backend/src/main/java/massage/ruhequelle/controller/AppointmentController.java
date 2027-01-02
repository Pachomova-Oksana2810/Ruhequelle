package massage.ruhequelle.controller;

import massage.ruhequelle.dto.BookingRequest;
import massage.ruhequelle.dto.SlotDto;
import massage.ruhequelle.model.Appointment;
import massage.ruhequelle.model.BlockedSlot;
import massage.ruhequelle.repository.BlockedSlotRepository;
import massage.ruhequelle.service.AppointmentService;
import massage.ruhequelle.service.BookingTerms;
import massage.ruhequelle.service.JanuaryPromo;
import massage.ruhequelle.service.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

    private static final Logger log = LoggerFactory.getLogger(AppointmentController.class);
    private static final ZoneId BERLIN = ZoneId.of("Europe/Berlin");

    private final AppointmentService service;
    private final NotificationService notificationService;
    private final BlockedSlotRepository blockedSlotRepository;

    public AppointmentController(
            AppointmentService service,
            NotificationService notificationService,
            BlockedSlotRepository blockedSlotRepository
    ) {
        this.service = service;
        this.notificationService = notificationService;
        this.blockedSlotRepository = blockedSlotRepository;
    }

    private final List<LocalTime> workingHours = List.of(
            LocalTime.of(8, 15),
            LocalTime.of(9, 0),
            LocalTime.of(10, 0),
            LocalTime.of(11, 0),
            LocalTime.of(12, 0),
            LocalTime.of(13, 0),
            LocalTime.of(14, 0),
            LocalTime.of(15, 0),
            LocalTime.of(16, 0),
            LocalTime.of(17, 0),
            LocalTime.of(18, 0)
    );

    @GetMapping("/availability")
    public List<SlotDto> getAvailability(@RequestParam String start, @RequestParam String end) {
        LocalDate startDate = LocalDate.parse(start);
        LocalDate endDate = LocalDate.parse(end);

        List<Appointment> appointments = service.findBetween(startDate, endDate);
        List<BlockedSlot> blockedSlots = blockedSlotRepository.findByDateBetween(startDate, endDate);

        Map<LocalDate, List<LocalTime>> busy = appointments.stream()
                .collect(Collectors.groupingBy(Appointment::getDate,
                        Collectors.mapping(Appointment::getTime, Collectors.toList())));

        Map<LocalDate, List<LocalTime>> blocked = blockedSlots.stream()
                .collect(Collectors.groupingBy(BlockedSlot::getDate,
                        Collectors.mapping(BlockedSlot::getTime, Collectors.toList())));

        List<SlotDto> result = new ArrayList<>();

        LocalDate current = startDate;
        while (!current.isAfter(endDate)) {
            if (current.getDayOfWeek() != java.time.DayOfWeek.SUNDAY) {
                for (LocalTime time : workingHours) {
                    boolean available = !busy
                            .getOrDefault(current, List.of())
                            .contains(time)
                            && !blocked
                            .getOrDefault(current, List.of())
                            .contains(time);

                    result.add(new SlotDto(
                            current.toString(),
                            time.format(DateTimeFormatter.ofPattern("HH:mm")),
                            available));
                }
            }
            current = current.plusDays(1);
        }
        return result;

    }


    @PostMapping
    public ResponseEntity<?> save(@RequestBody BookingRequest request) {
        if (!Boolean.TRUE.equals(request.termsAccepted())) {
            return ResponseEntity.badRequest()
                    .body("Bitte den Terminregelungen zustimmen. Falls das Feld fehlt, die Seite neu laden.");
        }
        if (!service.isBookable(request.date(), request.time())) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body("Slot is not available");
        }
        Appointment appointment = new Appointment();
        appointment.setFirstName(request.firstName());
        appointment.setLastName(request.lastName());
        appointment.setEmail(request.email());
        appointment.setPhone(request.phone());
        appointment.setMassageType(request.massageType());
        appointment.setDate(request.date());
        appointment.setTime(request.time());
        appointment.setTermsAcceptedAt(LocalDateTime.now(BERLIN).truncatedTo(ChronoUnit.SECONDS));
        appointment.setTermsVersion(BookingTerms.VERSION);
        if (Boolean.TRUE.equals(request.januaryPromo()) && JanuaryPromo.isActive(LocalDate.now(BERLIN))) {
            appointment.setPromo(JanuaryPromo.LABEL);
        }
        Appointment saved = service.save(appointment);
        try {
            notificationService.notifyNewBooking(saved);
        } catch (Exception e) {
            log.error(
                    "Booking saved (id={}) but notifications failed: {}",
                    saved.getId(),
                    e.getMessage(),
                    e
            );
        }
        return ResponseEntity.ok().build();
    }
}
