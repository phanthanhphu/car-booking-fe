import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Stack,
  Table,
  TableHead,
  TableBody,
  TableCell,
  TableRow,
  Typography,
} from "@mui/material";
import {
  Close,
  DirectionsCarRounded,
  PersonOutline,
  PhoneOutlined,
} from "@mui/icons-material";
import { t as uiText, tr, useLanguage } from "../i18n/language";
import { formatDate, formatTime, dateKey } from "../utils/date";
import { useStableLoad } from "./useStableLoad";
import { carApi } from "./CarShared";

export default function TripDetailsDialog({
  trip,
  driver,
  vehicle,
  status,
  stopKey,
  onSelect,
  onClose,
}) {
  useLanguage();
  const path = "/car-bookings/" + encodeURIComponent(trip.id) + "/timeline";
  const { data, error, loading } = useStableLoad(path, () => carApi.get(path));
  const stop = trip.stops.find((s) => s.key === stopKey);
  const valid =
    data?.tripKey === trip.tripKey &&
    data?.stops?.length === trip.stops.length &&
    trip.stops.every((s, i) => s.key === data.stops[i]?.key);
  const passengers = valid && !error ? data.passengers || [] : [];
  const rows = stop
    ? passengers.filter(
        (p) => p.pickupKey === stop.key || p.dropoffKey === stop.key,
      )
    : passengers;
  const overnight = dateKey(trip.start) !== dateKey(trip.end);
  const phone = driver?.phone?.trim();
  const clock = (v) =>
    v ? (overnight ? formatDate(v) + " " : "") + formatTime(v) : "—";
  const heading = tr("Trip details", "Chi tiết chuyến đi");
  return (
    <Dialog
      open
      fullWidth
      maxWidth="md"
      onClose={onClose}
      aria-labelledby="trip-title"
      sx={{ zIndex: (theme) => theme.zIndex.modal + 1 }}
    >
      <DialogTitle id="trip-title" component="div">
        <Stack direction="row" alignItems="center" gap={1}>
          <Typography variant="h6" sx={{ flex: 1 }}>
            {heading} · {trip.plate || "—"}
          </Typography>
          <Chip
            size="small"
            color="primary"
            variant="outlined"
            label={status}
          />
          <IconButton onClick={onClose} aria-label={tr("Close", "Đóng")}>
            <Close />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent dividers>
        <Stack gap={2} sx={{ overflowWrap: "anywhere" }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
              gap: 2,
              bgcolor: "#f3f7fa",
              p: 2,
              borderRadius: 1,
            }}
          >
            <Stack direction="row" gap={1.5} alignItems="center">
              <Avatar sx={{ bgcolor: "primary.main" }}>
                <PersonOutline />
              </Avatar>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  {tr("Driver", "Tài xế")}
                </Typography>
                <Typography fontWeight={650}>
                  {trip.driver || driver?.fullName || "—"}
                </Typography>
                <Stack direction="row" alignItems="center" gap={0.5}>
                  <PhoneOutlined sx={{ fontSize: 16 }} />
                  {phone && /^[+0-9 ().-]+$/.test(phone) ? (
                    <Box
                      component="a"
                      color="primary.main"
                      href={"tel:" + phone.replace(/[^+0-9]/g, "")}
                    >
                      {phone}
                    </Box>
                  ) : (
                    <Typography variant="body2">
                      {phone ||
                        tr("No phone available", "Chưa có số điện thoại")}
                    </Typography>
                  )}
                </Stack>
              </Box>
            </Stack>
            <Stack direction="row" gap={1.5} alignItems="center">
              <Avatar sx={{ bgcolor: "primary.main" }}>
                <DirectionsCarRounded />
              </Avatar>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  {tr("Vehicle", "Xe")}
                </Typography>
                <Typography fontWeight={650}>
                  {vehicle?.name || trip.plate || "—"}
                  {vehicle?.seats
                    ? " · " + vehicle.seats + tr(" seats", " chỗ")
                    : ""}
                </Typography>
                <Typography variant="body2">
                  {formatDate(trip.start)} · {formatTime(trip.start)} –{" "}
                  {clock(trip.end)}
                </Typography>
              </Box>
            </Stack>
          </Box>
          <Stack gap={1}>
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
            >
              <Typography fontWeight={650}>
                {tr("Planned route", "Lộ trình dự kiến")} · {trip.stops.length}{" "}
                {tr("stops", "điểm")}
              </Typography>
              <Button
                variant={stop ? "outlined" : "contained"}
                size="small"
                onClick={() => onSelect(null)}
              >
                {tr("Entire trip", "Toàn chuyến")}
              </Button>
            </Stack>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {trip.stops.map((s, i) => (
                <Button
                  aria-pressed={stopKey === s.key}
                  key={s.key}
                  variant={stopKey === s.key ? "contained" : "outlined"}
                  onClick={() => onSelect(s.key)}
                  sx={{
                    display: "block",
                    textAlign: "left",
                    minWidth: 125,
                    maxWidth: "100%",
                    py: 1,
                  }}
                >
                  <Box>
                    {i + 1}. {s.name}
                  </Box>
                  <Typography variant="caption" component="div">
                    {[
                      ...new Set(
                        [s.arrivalAt, s.departureAt].filter(Boolean).map(clock),
                      ),
                    ].join(" – ") || "—"}
                  </Typography>
                </Button>
              ))}
            </Box>
          </Stack>
          {error ? (
            <Alert severity="error">{uiText(error)}</Alert>
          ) : loading ? (
            <LinearProgress />
          ) : !valid || (stopKey && !stop) ? (
            <Alert severity="info">
              {tr(
                "Route changed. Reopen this trip.",
                "Lộ trình đã đổi. Hãy mở lại chuyến.",
              )}
            </Alert>
          ) : (
            <Stack gap={1}>
              <Typography fontWeight={650}>
                {stop
                  ? stop.name +
                    " · " +
                    tr("Pickups", "Đón") +
                    " " +
                    rows.filter((p) => p.pickupKey === stopKey).length +
                    " · " +
                    tr("Drop-offs", "Trả") +
                    " " +
                    rows.filter((p) => p.dropoffKey === stopKey).length
                  : tr("Scheduled passengers", "Hành khách theo lịch") +
                    " (" +
                    rows.length +
                    ")"}
              </Typography>
              <Box
                sx={{
                  border: 1,
                  borderColor: "divider",
                  maxHeight: 310,
                  overflow: "auto",
                }}
              >
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>{tr("Passenger", "Hành khách")}</TableCell>
                      <TableCell>{tr("Pickup", "Điểm đón")}</TableCell>
                      <TableCell>{tr("Destination", "Điểm trả")}</TableCell>
                      {stop && (
                        <TableCell>
                          {tr("At this stop", "Tại điểm này")}
                        </TableCell>
                      )}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {!rows.length && (
                      <TableRow>
                        <TableCell colSpan={stop ? 4 : 3}>
                          {tr(
                            "No passengers listed",
                            "Chưa có hành khách trong danh sách",
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                    {rows.map((p, i) => (
                      <TableRow key={i}>
                        <TableCell>{p.name}</TableCell>
                        <TableCell>{p.pickup}</TableCell>
                        <TableCell>{p.destination}</TableCell>
                        {stop && (
                          <TableCell>
                            {p.pickupKey === stopKey ? (
                              <Chip
                                color="success"
                                size="small"
                                variant="outlined"
                                label={tr("Pick up", "Đón")}
                              />
                            ) : (
                              <Chip
                                color="info"
                                size="small"
                                variant="outlined"
                                label={tr("Drop off", "Trả")}
                              />
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
              <Typography variant="caption" color="text.secondary">
                {tr(
                  "Booking data only. Boarding has not been verified.",
                  "Danh sách theo yêu cầu đặt xe. Chưa xác nhận từng người đã lên xe.",
                )}
              </Typography>
            </Stack>
          )}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
