import { useEffect, useState } from "react";
import {
  Box, Button, Chip, IconButton, InputAdornment,
  MenuItem, Popover, TextField, Typography,
} from "@mui/material";
import ChevronLeftIcon  from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import SearchIcon     from "@mui/icons-material/Search";
import CloseIcon      from "@mui/icons-material/Close";
import FilterListIcon from "@mui/icons-material/FilterList";
import GenerateMonthDialog from "./GenerateMonthDialog";
import { servicesApi } from "../../services/servicesApi";

const MONTH_LABELS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// ── Month grid picker — same 3×4 grid as the GenerateMonthDialog month view,
// but toggles multiple months on/off instead of picking a single date ──────
function MonthGridPopover({ anchorEl, onClose, selected, onToggle }) {
  const [year, setYear] = useState(() => {
    const last = selected[selected.length - 1];
    return last ? Number(last.slice(0, 4)) : dayjs().year();
  });

  return (
    <Popover open={Boolean(anchorEl)} anchorEl={anchorEl} onClose={onClose}
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }}>
      <Box sx={{ p: 1.5, width: 230 }}>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
          <IconButton size="small" onClick={() => setYear(y => y - 1)}>
            <ChevronLeftIcon fontSize="small" />
          </IconButton>
          <Typography fontWeight={800}>{year}</Typography>
          <IconButton size="small" onClick={() => setYear(y => y + 1)}>
            <ChevronRightIcon fontSize="small" />
          </IconButton>
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 0.75 }}>
          {MONTH_LABELS.map((lbl, i) => {
            const value = `${year}-${String(i + 1).padStart(2, "0")}`;
            const isSelected = selected.includes(value);
            return (
              <Button key={value} size="small"
                variant={isSelected ? "contained" : "outlined"}
                onClick={() => onToggle(value)}
                sx={{ minWidth: 0, borderRadius: 5, fontWeight: 700 }}>
                {lbl}
              </Button>
            );
          })}
        </Box>
      </Box>
    </Popover>
  );
}

export default function PaymentsFiltersBar({
  filterMonths, setFilterMonths,
  filterStatus, setFilterStatus,
  filterType,   setFilterType,
  paidOn,       setPaidOn,
  paidDays,
  service,      setService,
  // address/region props kept in signature for backward compat,
  // but no longer rendered. Safe to remove from parent later.
  address,      setAddress,
  region,       setRegion,
  userStatus,   setUserStatus,
  search,       setSearch,
  onGenerated,
}) {
  const [genOpen, setGenOpen] = useState(false);
  const [serviceOptions, setServiceOptions] = useState([]);
  const [monthsAnchor, setMonthsAnchor] = useState(null);

  const toggleMonth = (value) => {
    setFilterMonths(prev => {
      if (prev.includes(value)) {
        if (prev.length <= 1) return prev; // always keep at least one month selected
        return prev.filter(m => m !== value);
      }
      return [...prev, value];
    });
  };

  // Load service list once for the dropdown
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const rows = await servicesApi.list();
        if (alive) setServiceOptions(Array.isArray(rows) ? rows : []);
      } catch {
        if (alive) setServiceOptions([]);
      }
    })();
    return () => { alive = false; };
  }, []);

  const clearAll = () => {
    setFilterStatus("ALL"); setFilterType("ALL"); setPaidOn("");
    setService(""); setUserStatus?.("ALL"); setSearch("");
    // also clear region/address state if parent still tracks them
    setAddress?.(""); setRegion?.("");
  };

  const activeCount = [
    filterStatus !== "ALL", filterType !== "ALL", paidOn,
    service, userStatus !== "ALL", search,
  ].filter(Boolean).length;

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>

        {/* Filter icon + label */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mr: 0.5 }}>
          <FilterListIcon sx={{ opacity: 0.45, fontSize: 20 }} />
          <Typography variant="subtitle2" fontWeight={800} sx={{ opacity: 0.7 }}>Filters</Typography>
          {activeCount > 0 && (
            <Chip label={activeCount} size="small" color="primary"
              sx={{ height: 18, fontSize: 10, fontWeight: 800, "& .MuiChip-label": { px: 0.75 } }} />
          )}
        </Box>

        {/* Search */}
        <TextField size="small" label="Search" placeholder="Name, phone, invoice…"
          value={search} onChange={e => setSearch(e.target.value)} sx={{ width: 200 }}
          InputProps={{
            startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 18, opacity: 0.4 }} /></InputAdornment>,
            endAdornment: search ? (
              <InputAdornment position="end">
                <IconButton size="small" onClick={() => setSearch("")} edge="end">
                  <CloseIcon sx={{ fontSize: 15 }} />
                </IconButton>
              </InputAdornment>
            ) : null,
          }}
        />

        {/* Months — opens a toggleable month-grid popover, selected months shown as chips.
            Matches the stock MUI size="small" fields' 40px height when 1 month is
            selected; grows (chips wrap onto more lines) only when more are picked.
            NOTE: the label lives in this outer, non-clipping box (position:relative,
            overflow:visible) so it can float above the border without being cut off —
            the inner chip row is the only part that wraps/scrolls. */}
        <Box onClick={e => setMonthsAnchor(e.currentTarget)}
          sx={{
            position: "relative", cursor: "pointer",
            minWidth: 175, minHeight: 40, boxSizing: "border-box",
            border: "1px solid", borderColor: "rgba(0,0,0,0.23)", borderRadius: 1,
            display: "flex", alignItems: "center",
            px: "14px", py: "8px",
            "&:hover": { borderColor: "text.primary" },
          }}>
          <Typography variant="caption" sx={{
            position: "absolute", top: -8, left: 8, px: 0.5, zIndex: 1,
            bgcolor: "background.paper", fontSize: 11, color: "text.secondary",
          }}>
            Months
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, width: "100%" }}>
            {filterMonths.map(m => (
              <Chip key={m} label={m} size="small" sx={{ height: 18, fontSize: 10, "& .MuiChip-label": { px: 0.75 } }} />
            ))}
          </Box>
        </Box>
        <MonthGridPopover
          anchorEl={monthsAnchor}
          onClose={() => setMonthsAnchor(null)}
          selected={filterMonths}
          onToggle={toggleMonth}
        />

        {/* Paid On */}
        <TextField select size="small" label="Paid On"
          value={paidOn || ""} onChange={e => setPaidOn(e.target.value)}
          sx={{ width: 175 }}
          InputProps={{
            endAdornment: paidOn ? (
              <InputAdornment position="end" sx={{ mr: 2 }}>
                <IconButton size="small" onClick={() => setPaidOn("")} edge="end">
                  <CloseIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </InputAdornment>
            ) : undefined,
          }}
        >
          <MenuItem value="">All Days</MenuItem>
          {(paidDays || []).map(d => (
            <MenuItem key={d.day} value={d.day}>{d.day} ({d.count})</MenuItem>
          ))}
        </TextField>

        {/* Status */}
        <TextField select size="small" label="Status"
          value={filterStatus} onChange={e => setFilterStatus(e.target.value)} sx={{ width: 115 }}>
          <MenuItem value="ALL">All</MenuItem>
          <MenuItem value="UNPAID">Unpaid</MenuItem>
          <MenuItem value="PAID">Paid</MenuItem>
        </TextField>

        {/* User Status — filters by users.status, a distinct concept from
            invoice Status above (Paid/Unpaid). Both combine with AND. */}
        <TextField select size="small" label="User Status"
          value={userStatus || "ALL"} onChange={e => setUserStatus?.(e.target.value)} sx={{ width: 140 }}>
          <MenuItem value="ALL">All</MenuItem>
          <MenuItem value="ACTIVE">Active</MenuItem>
          <MenuItem value="INACTIVE">Inactive</MenuItem>
          <MenuItem value="SUSPENDED">Suspended</MenuItem>
        </TextField>

        {/* Type */}
        <TextField select size="small" label="Type"
          value={filterType} onChange={e => setFilterType(e.target.value)} sx={{ width: 140 }}>
          <MenuItem value="ALL">All</MenuItem>
          <MenuItem value="SUBSCRIPTION">Subscription</MenuItem>
          <MenuItem value="STATIC">Static</MenuItem>
        </TextField>

        {/* Service — dropdown of existing services */}
        <TextField select size="small" label="Service"
          value={service || ""} onChange={e => setService(e.target.value)}
          sx={{ width: 170 }}>
          <MenuItem value="">All Services</MenuItem>
          {serviceOptions.map(s => (
            <MenuItem key={s.id} value={s.name}>{s.name}</MenuItem>
          ))}
        </TextField>

        {/* Clear All */}
        <Button size="small" variant="outlined" color="error" onClick={clearAll}
          disabled={activeCount === 0}
          sx={{ height: 40, fontWeight: 700, whiteSpace: "nowrap" }}>
          Clear All
        </Button>

        <Box sx={{ flexGrow: 1 }} />

        {/* Generate Month — right side */}
        <Button size="small" variant="contained" onClick={() => setGenOpen(true)}
          sx={{ fontWeight: 700, height: 40, whiteSpace: "nowrap" }}>
          Generate Month
        </Button>

      </Box>

      <GenerateMonthDialog
        open={genOpen}
        onOpen={() => setGenOpen(true)}
        onClose={() => setGenOpen(false)}
        onGenerated={text => { setGenOpen(false); onGenerated?.(text); }}
      />
    </LocalizationProvider>
  );
}