// src/components/UserListPopup.jsx
// One reusable drill-down list dialog, fed different data/columns per mode.
// Used by Dashboard.jsx for Unpaid / Expiring Soon / Debt (current, aged, per-user) cards.
import { useMemo, useState } from "react";
import {
  Box, Chip, Dialog, DialogContent, DialogTitle, IconButton,
  InputAdornment, MenuItem, Table, TableBody, TableCell, TableHead,
  TableRow, TextField, Typography,
} from "@mui/material";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import CloseIcon  from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { bFormat } from "../utils/dateUtils";

const money = (n) => `$${(Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const STATUS_COLOR = { ACTIVE: "success", INACTIVE: "default", SUSPENDED: "error" };

// column sets per mode — keeps this ONE component instead of four bespoke dialogs
const MODE_COLUMNS = {
  unpaid:   ["name", "service", "mobile", "expiry", "amount", "status"],
  expiring: ["name", "service", "mobile", "expiry", "status"],
  debt:     ["name", "service", "mobile", "current_owed", "aged_owed", "total_owed"],
};

const COLUMN_LABEL = {
  name: "Name", service: "Service", mobile: "Mobile", expiry: "Expiry",
  amount: "Amount", status: "Status",
  current_owed: "Current", aged_owed: "Aged", total_owed: "Total Owed",
};

export default function UserListPopup({ open, onClose, title, subtitle, mode = "unpaid", rows = [] }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [expiryAfter, setExpiryAfter] = useState(null);
  const [expiryBefore, setExpiryBefore] = useState(null);

  const columns = MODE_COLUMNS[mode] || MODE_COLUMNS.unpaid;
  const hasStatusColumn = columns.includes("status") &&
    new Set(rows.map(r => r.status).filter(Boolean)).size > 1;
  const hasExpiryColumn = columns.includes("expiry") && rows.some(r => r.expiry);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const afterStr  = expiryAfter  ? expiryAfter.format("YYYY-MM-DD")  : null;
    const beforeStr = expiryBefore ? expiryBefore.format("YYYY-MM-DD") : null;
    return rows.filter(r => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (afterStr  && (!r.expiry || r.expiry < afterStr))  return false;
      if (beforeStr && (!r.expiry || r.expiry > beforeStr)) return false;
      if (!q) return true;
      return (
        (r.name || "").toLowerCase().includes(q) ||
        (r.service || "").toLowerCase().includes(q) ||
        (r.mobile || "").toLowerCase().includes(q)
      );
    });
  }, [rows, search, statusFilter, expiryAfter, expiryBefore]);

  const renderCell = (r, col) => {
    switch (col) {
      case "name":    return <Typography variant="body2" fontWeight={700}>{r.name || "—"}</Typography>;
      case "service":
        return r.service
          ? <Chip label={r.service} size="small" variant="outlined" sx={{ fontSize: 11 }} />
          : <Typography sx={{ opacity: 0.4, fontSize: 12 }}>—</Typography>;
      case "mobile":  return r.mobile && r.mobile !== "undefined" ? r.mobile : "—";
      case "expiry":  return r.expiry ? bFormat(r.expiry, "DD/MM/YY") : "—";
      case "amount":  return <Typography fontWeight={700} color="error.dark">{money(r.amount)}</Typography>;
      case "status":
        return r.status
          ? <Chip label={r.status} size="small" color={STATUS_COLOR[r.status] || "default"} sx={{ fontWeight: 700, fontSize: 10 }} />
          : "—";
      case "current_owed": return r.current_owed > 0 ? <Typography fontWeight={700}>{money(r.current_owed)}</Typography> : "—";
      case "aged_owed":     return r.aged_owed > 0    ? <Typography fontWeight={700} color="warning.dark">{money(r.aged_owed)}</Typography> : "—";
      case "total_owed":    return <Typography fontWeight={900} color="error.dark">{money(r.total_owed)}</Typography>;
      default: return r[col] ?? "—";
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth
      PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", pb: 1 }}>
        <Box>
          <Typography variant="h6" fontWeight={900}>{title}</Typography>
          {subtitle && <Typography variant="body2" sx={{ opacity: 0.6 }}>{subtitle}</Typography>}
        </Box>
        <IconButton size="small" onClick={onClose}><CloseIcon fontSize="small" /></IconButton>
      </DialogTitle>

      <DialogContent sx={{ pt: 1 }}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <Box sx={{ display: "flex", gap: 1, mb: 2, mt: 1, pt: 1, flexWrap: "wrap", alignItems: "center", overflow: "visible" }}>
            <TextField size="small" placeholder="Search…"
              value={search} onChange={e => setSearch(e.target.value)}
              sx={{ flexGrow: 1, minWidth: 160 }}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 18, opacity: 0.4 }} /></InputAdornment> }}
            />
            {hasStatusColumn && (
              <TextField select size="small" label="Status" value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)} sx={{ width: 150 }}>
                <MenuItem value="ALL">All</MenuItem>
                <MenuItem value="ACTIVE">Active</MenuItem>
                <MenuItem value="INACTIVE">Inactive</MenuItem>
                <MenuItem value="SUSPENDED">Suspended</MenuItem>
              </TextField>
            )}
            {hasExpiryColumn && (
              <>
                <DatePicker label="Expiry After" value={expiryAfter} onChange={setExpiryAfter}
                  slotProps={{ textField: { size: "small", sx: { width: 165 } }, field: { clearable: true } }} />
                <DatePicker label="Expiry Before" value={expiryBefore} onChange={setExpiryBefore}
                  slotProps={{ textField: { size: "small", sx: { width: 165 } }, field: { clearable: true } }} />
              </>
            )}
            <Chip label={`${filtered.length} of ${rows.length}`}
              size="small" sx={{ fontWeight: 700 }} />
          </Box>
        </LocalizationProvider>

        <Box sx={{ maxHeight: 420, overflowY: "auto", overflowX: "auto", border: "1px solid", borderColor: "grey.200", borderRadius: 2 }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                {columns.map(col => (
                  <TableCell key={col} sx={{ fontWeight: 800, bgcolor: "grey.50" }}>
                    {COLUMN_LABEL[col]}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map(r => (
                <TableRow key={r.id} hover>
                  {columns.map(col => (
                    <TableCell key={col}>{renderCell(r, col)}</TableCell>
                  ))}
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={columns.length} sx={{ py: 4, textAlign: "center", opacity: 0.4 }}>
                    No matching records
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
