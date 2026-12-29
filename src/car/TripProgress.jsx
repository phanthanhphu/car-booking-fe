import TripDetailsDialog from "./TripDetailsDialog";
import {
  activeVehicleTripIds,
  progressColumns,
  routeGeometry,
} from "./progressColumns";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Chip,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
  TablePagination,
} from "@mui/material";
import { DirectionsCarRounded } from "@mui/icons-material";
import CompanyDateField from "../components/CompanyDateField";
import { t as uiText, tr, useLanguage } from "../i18n/language";
import { companyInstant, dateKey, formatDate, formatTime } from "../utils/date";
import { carApi } from "./CarShared";
import { useStableLoad } from "./useStableLoad";

const labels = () => ({
  ASSIGNED: tr("Scheduled", "Chưa khởi hành"),
  IN_PROGRESS: tr("In progress", "Đang thực hiện"),
  WAIT: tr("Awaiting End Trip", "Chờ kết thúc"),
  COMPLETED: tr("Completed", "Hoàn thành"),
});
const phase = (t, now) =>
  t.status === "IN_PROGRESS" && now >= companyInstant(t.end)
    ? "WAIT"
    : t.status;
function LocationGrid({
  columns,
  rows,
  activeCarIds,
  offset,
  now,
  open,
  setOpen,
  states,
  loading,
}) {
  const count = columns.list.length;
  const frozen = 350;
  const template = {
    display: "grid",
    gridTemplateColumns:
      "211px 139px repeat(" + Math.max(1, count) + ",minmax(132px,1fr))",
    minWidth: frozen + Math.max(count, 1) * 132,
  };
  const cell = {
    borderRight: 1,
    borderColor: "divider",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    px: 1,
  };
  const fixed = (left, bg) => ({
    ...cell,
    position: "sticky",
    left,
    zIndex: 4,
    bgcolor: bg,
  });
  const heading = "#f0f4f7";
  return (
    <>
      <Box
        sx={{
          ...template,
          position: "sticky",
          top: 0,
          zIndex: 6,
          bgcolor: heading,
          color: "#40566e",
          fontWeight: 650,
          fontSize: 14,
          minHeight: 42,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Box sx={{ ...fixed(0, heading), alignItems: "flex-start", pl: 1.5 }}>
          {tr("Trip / Vehicle / Driver", "Chuyến / Xe / Tài xế")}
        </Box>
        <Box sx={fixed(211, heading)}>{tr("Status", "Trạng thái")}</Box>
        {columns.list.map((c) => (
          <Box
            key={c.key}
            sx={{
              ...cell,
              textAlign: "center",
              overflowWrap: "anywhere",
              py: 0.75,
            }}
            title={c.address || c.name}
          >
            {c.name}
          </Box>
        ))}
      </Box>
      {!rows.length && !loading && (
        <Box sx={{ p: 2 }}>
          {tr("No matching trips", "Không có chuyến phù hợp")}
        </Box>
      )}
      {rows.map((t, i) => {
        const { xs, car, direction, valid } = routeGeometry(
          t,
          columns.column,
          now,
        );
        const selected =
          t.id === open?.id ? t.stops.find((s) => s.key === open.key) : null;
        const bg = selected ? "#eaf3fa" : i % 2 ? "#f9fbfd" : "#fff";
        const state = phase(t, now);
        const pct = (x) => ((x + 0.5) * 100) / count + "%";
        const multi = dateKey(t.start) !== dateKey(t.end);
        return (
          <Box
            key={t.tripKey}
            sx={{
              ...template,
              bgcolor: bg,
              borderBottom: 1,
              borderColor: "divider",
            }}
            data-trip={t.id}
          >
            <ButtonBase
              aria-haspopup="dialog"
              title={tr("Trip details", "Chi tiết chuyến đi")}
              onClick={() => setOpen({ id: t.id, key: null })}
              sx={{
                ...fixed(0, bg),
                textAlign: "left",
                color: "primary.main",
                "&:hover,&:focus-visible": { bgcolor: "#deedf7" },
                alignItems: "flex-start",
                pl: 1.5,
                overflowWrap: "anywhere",
              }}
            >
              <Typography variant="body2" fontWeight={650}>
                {String(offset + i + 1).padStart(2, "0")}　{t.plate || "—"}
              </Typography>
              <Typography variant="caption">{t.driver || "—"}</Typography>
              <Typography variant="caption" color="text.secondary">
                {formatDate(t.start)} · {t.stops.length} {tr("stops", "điểm")}
              </Typography>
            </ButtonBase>
            <Box sx={fixed(211, bg)}>
              <Chip
                size="small"
                color={
                  state === "WAIT"
                    ? "warning"
                    : state === "COMPLETED"
                      ? "success"
                      : state === "IN_PROGRESS"
                        ? "info"
                        : "default"
                }
                variant="outlined"
                label={states[state]}
                sx={{ fontSize: 12 }}
              />
              <Typography variant="caption" sx={{ mt: 0.5 }}>
                {direction === 1
                  ? tr("Forward →", "Chiều đi →")
                  : direction === -1
                    ? tr("← Reverse", "← Chiều về")
                    : tr("Mixed route", "Nhiều hướng")}
              </Typography>
              {!valid && (
                <Typography variant="caption" color="warning.main">
                  {tr("Check schedule", "Kiểm tra giờ")}
                </Typography>
              )}
            </Box>
            <Box
              sx={{
                gridColumn: "3 / -1",
                position: "relative",
                height: multi ? 110 : 88,
                backgroundImage:
                  "linear-gradient(to left,#d9e1e8 1px, transparent 1px)",
                backgroundSize: 100 / count + "% 100%",
              }}
            >
              {direction !== 0 && (
                <Box
                  sx={{
                    position: "absolute",
                    top: 38,
                    height: 3,
                    bgcolor: "#a0b8ca",
                    left: pct(Math.min(...xs)),
                    width:
                      ((Math.max(...xs) - Math.min(...xs)) * 100) / count + "%",
                  }}
                />
              )}
              {t.stops.map((s, j) => {
                const end = j === xs.length - 1,
                  chosen = s.key === selected?.key;
                const hours = [
                  ...new Set(
                    [s.arrivalAt, s.departureAt]
                      .filter(Boolean)
                      .map(formatTime),
                  ),
                ].join(" – ");
                return (
                  <ButtonBase
                    key={s.key}
                    aria-haspopup="dialog"
                    aria-expanded={chosen}
                    aria-label={s.name + " " + hours}
                    title={s.name + " " + hours}
                    onClick={() =>
                      setOpen(chosen ? null : { id: t.id, key: s.key })
                    }
                    sx={{
                      position: "absolute",
                      top: 29,
                      left: pct(xs[j]),
                      transform: "translateX(-50%)",
                      width: 126,
                      display: "flex",
                      flexDirection: "column",
                      borderRadius: 1,
                      "&:hover,&:focus-visible": { bgcolor: "action.hover" },
                    }}
                  >
                    <Box
                      sx={{
                        width: 20,
                        height: 20,
                        borderRadius: end ? "3px" : "50%",
                        border: 2,
                        borderColor: end ? "success.main" : "info.main",
                        bgcolor: end
                          ? "success.main"
                          : j
                            ? "white"
                            : "info.main",
                        boxShadow: chosen ? "0 0 0 4px #aad2eb" : "none",
                        fontSize: 11,
                        color: j && !end ? "primary.main" : "white",
                        fontWeight: 700,
                      }}
                    >
                      {!direction ? j + 1 : null}
                    </Box>
                    <Typography
                      variant="caption"
                      fontWeight={chosen ? 700 : 500}
                      mt={0.5}
                    >
                      {hours || "—"}
                    </Typography>
                    {multi && (
                      <Typography variant="caption">
                        {formatDate(s.arrivalAt || s.departureAt)}
                      </Typography>
                    )}
                  </ButtonBase>
                );
              })}
              {car !== null && activeCarIds.has(t.id) && (
                <ButtonBase
                  aria-haspopup="dialog"
                  aria-label={
                    tr("Trip details", "Chi tiết chuyến đi") + " " + t.plate
                  }
                  title={
                    (t.plate || "—") +
                    " · " +
                    (state === "COMPLETED"
                      ? tr("Parked at destination", "Đang đậu tại điểm đến")
                      : tr("In transit", "Đang di chuyển"))
                  }
                  onClick={() => setOpen({ id: t.id, key: null })}
                  data-marker
                  sx={{
                    position: "absolute",
                    top: 3,
                    left: pct(car),
                    transform: "translateX(-50%)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.6,
                    px: 1.1,
                    height: 23,
                    borderRadius: 999,
                    bgcolor: state === "COMPLETED" ? "#059669" : "#0284c7",
                    color: "#ffffff",
                    boxShadow:
                      state === "COMPLETED"
                        ? "0 0 0 2px #a7f3d0, 0 1px 3px rgba(5,150,105,0.28)"
                        : "0 0 0 2px #bae6fd, 0 1px 3px rgba(2,132,199,0.28)",
                    whiteSpace: "nowrap",
                    zIndex: 2,
                    "&:hover": { filter: "brightness(0.95)" },
                    "&:focus-visible": { outline: "2px solid #1e3a52" },
                  }}
                >
                  <DirectionsCarRounded sx={{ fontSize: 14, flexShrink: 0 }} />
                  {t.plate && (
                    <Typography
                      component="span"
                      sx={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        lineHeight: 1,
                        color: "inherit",
                        letterSpacing: "0.015em",
                      }}
                    >
                      {t.plate}
                    </Typography>
                  )}
                </ButtonBase>
              )}
            </Box>
          </Box>
        );
      })}
    </>
  );
}

export default function TripProgress({
  revision,
  locations = [],
  locationError,
  drivers = [],
  vehicles = [],
}) {
  const [page, setPage] = useState(0),
    [size, setSize] = useState(10);
  const scroll = useRef(null);

  useLanguage();
  const today = dateKey(new Date());
  const [draft, setDraft] = useState({
    from: today,
    to: today,
    location: "",
    vehicleId: "",
    driverId: "",
    status: "",
  });
  const [filter, setFilter] = useState(draft),
    [open, setOpen] = useState(null);
  const path =
    "/car-bookings/admin/progress?" +
    new URLSearchParams({ from: filter.from, to: filter.to });
  const { data, error, loading, refresh } = useStableLoad(path, () =>
    carApi.get(path),
  );
  useEffect(() => {
    if (revision) refresh();
  }, [revision, refresh]);
  const now = companyInstant(data?.serverNow);
  const all = data?.trips || [],
    states = labels();
  const columns = useMemo(
    () => progressColumns(locations, all),
    [locations, all],
  );
  const activeCarIds = useMemo(() => activeVehicleTripIds(all), [all]);
  const invalid = !draft.from || !draft.to || draft.from > draft.to;
  const bind = (k) => ({
    value: draft[k],
    onChange: (e) => setDraft({ ...draft, [k]: e.target.value }),
  });
  const rows = all.filter(
    (t) =>
      (!filter.location ||
        t.stops.some((s) => columns.keyOf(s) === filter.location)) &&
      (!filter.vehicleId || filter.vehicleId === t.vehicleId) &&
      (!filter.driverId || filter.driverId === t.driverId) &&
      (!filter.status || filter.status === phase(t, now)),
  );
  const currentPage = Math.min(
    page,
    Math.max(0, Math.ceil(rows.length / size) - 1),
  );
  const offset = currentPage * size,
    visible = rows.slice(offset, offset + size);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTo(0, 0);
    setOpen(null);
  }, [filter, currentPage, size]);
  const active = visible.find((t) => t.id === open?.id);
  function options(key, label) {
    const map = new Map(
      all.filter((t) => t[key]).map((t) => [t[key], t[label] || t[key]]),
    );
    if (draft[key] && !map.has(draft[key])) map.set(draft[key], draft[key]);
    return [...map];
  }
  return (
    <Stack className="desktop-workspace" gap={1}>
      <Stack direction="row" gap={1} flexWrap="wrap" sx={{ pt: 1 }}>
        {["from", "to"].map((k, i) => (
          <CompanyDateField
            key={k}
            label={i ? tr("To date", "Đến ngày") : tr("From date", "Từ ngày")}
            {...bind(k)}
            sx={{ width: 165 }}
          />
        ))}
        {[
          [
            "location",
            tr("Location", "Địa điểm"),
            columns.list
              .map((l) => [l.key, l.name])
              .concat(
                draft.location &&
                  !columns.list.some((l) => l.key === draft.location)
                  ? [[draft.location, draft.location]]
                  : [],
              ),
          ],
          ["vehicleId", tr("Vehicle", "Xe"), options("vehicleId", "plate")],
          ["driverId", tr("Driver", "Tài xế"), options("driverId", "driver")],
          ["status", tr("Status", "Trạng thái"), Object.entries(states)],
        ].map(([key, label, choices]) => (
          <TextField
            select
            key={key}
            label={label}
            size="small"
            {...bind(key)}
            InputLabelProps={{ shrink: true }}
            SelectProps={{ displayEmpty: true }}
            sx={{ minWidth: 155, flex: 1 }}
          >
            <MenuItem value="">{tr("All", "Tất cả")}</MenuItem>
            {choices.map(([id, name]) => (
              <MenuItem key={id} value={id}>
                {name}
              </MenuItem>
            ))}
          </TextField>
        ))}
        <Button
          variant="contained"
          disabled={invalid}
          onClick={() => {
            setOpen(null);
            setPage(0);
            setFilter({ ...draft });
            if (filter.from === draft.from && filter.to === draft.to) refresh();
          }}
        >
          {tr("Search", "Tìm kiếm")}
        </Button>
      </Stack>
      {invalid && (
        <Alert severity="warning">
          {tr("Check date range", "Kiểm tra lại khoảng ngày")}
        </Alert>
      )}
      {error && <Alert severity="error">{uiText(error)}</Alert>}
      {data?.invalidRoutes > 0 && (
        <Alert severity="warning">
          {tr(
            "Trips with invalid routes omitted",
            "Số chuyến không hiển thị do lộ trình không hợp lệ",
          )}
          : {data.invalidRoutes}
        </Alert>
      )}
      {loading && <LinearProgress />}
      {locationError && <Alert severity="warning">{uiText(locationError)}</Alert>}
      <Stack
        direction="row"
        gap={1}
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
      >
        <Typography variant="body2" fontWeight={650}>
          {formatTime(data?.serverNow)} · {rows.length} {tr("trips", "chuyến")}
        </Typography>
        <Typography variant="caption">
          <b style={{ color: "#2e6fa3" }}>●</b> {tr("Origin", "Xuất phát")}
          {"　"}○ {tr("Stop", "Điểm dừng")}　{" "}
          <b style={{ color: "#237a50" }}>■</b> {tr("Destination", "Điểm đến")}
          　 ─ {tr("No stop", "Không dừng")}
        </Typography>
      </Stack>
      <Box
        ref={scroll}
        className="desktop-data-body"
        sx={{
          overflow: "auto",
          minHeight: 0,
          flex: 1,
          containerType: "inline-size",
          isolation: "isolate",
        }}
      >
        {active && (
          <TripDetailsDialog
            key={active.id}
            trip={active}
            stopKey={open.key}
            driver={drivers.find((d) => d.id === active.driverId)}
            vehicle={vehicles.find((v) => v.id === active.vehicleId)}
            status={states[phase(active, now)]}
            onClose={() => setOpen(null)}
            onSelect={(key) => setOpen({ id: active.id, key })}
          />
        )}
        <LocationGrid
          columns={columns}
          rows={visible}
          activeCarIds={activeCarIds}
          offset={offset}
          now={now}
          open={open}
          setOpen={setOpen}
          states={states}
          loading={loading}
        />
      </Box>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
        flexWrap="wrap"
      >
        <Typography variant="caption" color="text.secondary">
          {tr(
            "Select a vehicle for trip details or a stop for scheduled pickups and drop-offs.",
            "Chọn xe để xem chi tiết chuyến hoặc chọn điểm để xem danh sách đón, trả dự kiến.",
          )}
        </Typography>
        <TablePagination
          component="div"
          count={rows.length}
          page={currentPage}
          rowsPerPage={size}
          rowsPerPageOptions={[10, 20, 50, 100]}
          onPageChange={(_, v) => setPage(v)}
          onRowsPerPageChange={(e) => {
            setSize(Number(e.target.value));
            setPage(0);
          }}
          labelRowsPerPage={tr("Rows per page", "Số dòng")}
          labelDisplayedRows={({ from, to, count }) =>
            from + "–" + to + " / " + count
          }
          getItemAriaLabel={(type) =>
            type === "next"
              ? tr("Next page", "Trang sau")
              : tr("Previous page", "Trang trước")
          }
        />
      </Stack>
    </Stack>
  );
}
