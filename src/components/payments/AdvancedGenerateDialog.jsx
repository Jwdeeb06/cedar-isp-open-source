import { useEffect, useMemo, useState } from "react";
import {
  Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, Divider, FormControl, FormControlLabel, InputLabel,
  MenuItem, Select, Switch, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import dayjs from "dayjs";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { usersApi } from "../../services/usersApi";
import { servicesApi } from "../../services/servicesApi";
import { invoicesApi } from "../../services/invoicesApi";

const PICKER_LIMIT = 1000;

export default function AdvancedGenerateDialog({ open, onClose, onGenerated, defaultTargetMonth }) {
  // billing controls
  const [targetMonth,  setTargetMonth]  = useState(dayjs());
  const [monthsCount,  setMonthsCount]  = useState(1);
  const [affectsExpiry, setAffectsExpiry] = useState(true);
  const [combine,      setCombine]      = useState(true);
  const [force,        setForce]        = useState(false);
  const [generating,   setGenerating]   = useState(false);

  // user picker filters
  const [search,       setSearch]       = useState("");
  const [service,      setService]      = useState("");
  const [status,       setStatus]       = useState("");
  const [expiryMonth,  setExpiryMonth]  = useState(null);

  const [serviceOptions, setServiceOptions] = useState([]);
  const [users,         setUsers]         = useState([]);
  const [loadingUsers,  setLoadingUsers]  = useState(false);
  const [selectedIds,   setSelectedIds]   = useState(new Set());

  useEffect(() => {
    if (!open) return;
    servicesApi.list().then(d => setServiceOptions(Array.isArray(d) ? d : [])).catch(() => {});
  }, [open]);

  // Invoice Mode is meaningless for a single month — keep it pinned to
  // Combined (single-invoice) whenever the control is hidden.
  useEffect(() => {
    if (monthsCount < 2) setCombine(true);
  }, [monthsCount]);

  // reset dialog state each time it opens — carry over the caller's selected
  // month (e.g. from the plain Generate Month dialog) if one was passed
  useEffect(() => {
    if (!open) return;
    setTargetMonth(defaultTargetMonth || dayjs());
    setMonthsCount(1);
    setAffectsExpiry(true);
    setCombine(true);
    setForce(false);
    setSearch(""); setService(""); setStatus(""); setExpiryMonth(null);
    setSelectedIds(new Set());
  }, [open, defaultTargetMonth]);

  // debounced user list fetch on filter change
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      setLoadingUsers(true);
      try {
        let expiry_after = null, expiry_before = null;
        if (expiryMonth) {
          const start = expiryMonth.startOf("month");
          const end   = expiryMonth.endOf("month");
          expiry_after  = start.format("YYYY-MM-DD");
          expiry_before = end.format("YYYY-MM-DD");
        }
        const res = await usersApi.listUsers({
          search:   search   || null,
          service:  service  || null,
          status:   status   || null,
          expiry_after, expiry_before,
          limit: PICKER_LIMIT, offset: 0,
        });
        const rows = Array.isArray(res) ? res : (res?.rows || []);
        setUsers(rows);
      } catch {
        setUsers([]);
      } finally {
        setLoadingUsers(false);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [open, search, service, status, expiryMonth]);

  const allSelected  = users.length > 0 && users.every(u => selectedIds.has(u.id));
  const someSelected = selectedIds.size > 0 && !allSelected;

  const toggleUser = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    setSelectedIds(prev => (allSelected ? new Set() : new Set(users.map(u => u.id))));
  };

  const spanLabel = useMemo(() => {
    if (!targetMonth) return "";
    const end = targetMonth.add(monthsCount - 1, "month");
    return monthsCount > 1
      ? `${targetMonth.format("MMM YYYY")} → ${end.format("MMM YYYY")}`
      : targetMonth.format("MMM YYYY");
  }, [targetMonth, monthsCount]);

  const generate = async () => {
    if (!targetMonth || !selectedIds.size) return;
    setGenerating(true);
    try {
      const res = await invoicesApi.generateAdvanced({
        target_month: targetMonth.format("YYYY-MM"),
        months_count: Math.max(1, Number(monthsCount) || 1),
        affects_expiry: affectsExpiry,
        combine,
        force,
        user_ids: Array.from(selectedIds),
      });

      if (!res?.ok) {
        onGenerated?.(`Advanced generation failed: ${res?.reason || "Unknown error"}`);
        return;
      }

      // Sum actual billed amounts — do not multiply count by a single price,
      // since a partially-skipped Separate span bills different amounts per user.
      const totalAmount = (res.billed || []).reduce((s, b) => s + Number(b.amount || 0), 0);
      const billedCount = (res.billed || []).length;
      const skippedCount = (res.skipped || []).length;

      let text = `Advanced generate ${spanLabel}: billed ${billedCount} user(s) — $${totalAmount.toFixed(2)} total` +
        (skippedCount ? `, skipped ${skippedCount}` : "");
      if (res.caveat) text += ` ⚠️ ${res.caveat}`;

      onGenerated?.(text);
      onClose?.();
    } catch {
      onGenerated?.("Advanced generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth disableRestoreFocus keepMounted>
      <DialogTitle sx={{ fontWeight: 800 }}>Advanced Generating</DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>

          {/* ── Billing controls ── */}
          <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "flex-start", overflow: "visible", pt: 1 }}>
            <DatePicker label="Target Month" views={["year", "month"]} openTo="month"
              value={targetMonth} onChange={v => setTargetMonth(v)}
              slotProps={{ textField: { size: "small", sx: { width: 160 } } }} />

            <TextField size="small" label="How many months" type="number"
              value={monthsCount} onChange={e => setMonthsCount(Math.max(1, Number(e.target.value) || 1))}
              inputProps={{ min: 1, step: 1 }} sx={{ width: 150 }}
              helperText={spanLabel} />

            <FormControl size="small" sx={{ minWidth: 170 }}>
              <InputLabel>Affects Expiry</InputLabel>
              <Select label="Affects Expiry" value={affectsExpiry ? "1" : "0"}
                onChange={e => setAffectsExpiry(e.target.value === "1")}>
                <MenuItem value="1">Yes — push expiry forward</MenuItem>
                <MenuItem value="0">No — bill only</MenuItem>
              </Select>
            </FormControl>

            {monthsCount >= 2 && (
              <FormControl size="small" sx={{ minWidth: 190 }}>
                <InputLabel>Invoice Mode</InputLabel>
                <Select label="Invoice Mode" value={combine ? "combine" : "separate"}
                  onChange={e => setCombine(e.target.value === "combine")}>
                  <MenuItem value="combine">Combined — one invoice</MenuItem>
                  <MenuItem value="separate">Separate — one per month</MenuItem>
                </Select>
              </FormControl>
            )}

            <FormControlLabel
              sx={{ ml: 0 }}
              control={<Switch checked={force} onChange={e => setForce(e.target.checked)} color="warning" />}
              label={
                <Box>
                  <Typography variant="body2" fontWeight={700}>Force Generate</Typography>
                  <Typography variant="caption" sx={{ opacity: 0.6 }}>Include already-covered users</Typography>
                </Box>
              }
            />
          </Box>

          <Divider />

          {/* ── User picker ── */}
          <Typography variant="subtitle2" fontWeight={800}>Who to generate for</Typography>

          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", overflow: "visible", pt: 1 }}>
            <TextField size="small" label="Search" placeholder="name / username"
              value={search} onChange={e => setSearch(e.target.value)}
              sx={{ flexGrow: 1, minWidth: 220 }} />

            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Service</InputLabel>
              <Select label="Service" value={service} onChange={e => setService(e.target.value)}>
                <MenuItem value="">All Services</MenuItem>
                {serviceOptions.map(s => <MenuItem key={s.id} value={s.name}>{s.name}</MenuItem>)}
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Status</InputLabel>
              <Select label="Status" value={status} onChange={e => setStatus(e.target.value)}>
                <MenuItem value="">All</MenuItem>
                <MenuItem value="ACTIVE">ACTIVE</MenuItem>
                <MenuItem value="INACTIVE">INACTIVE</MenuItem>
                <MenuItem value="SUSPENDED">SUSPENDED</MenuItem>
              </Select>
            </FormControl>

            <DatePicker label="Expiry Month" views={["year", "month"]} openTo="month"
              value={expiryMonth} onChange={v => setExpiryMonth(v)} clearable
              slotProps={{ textField: { size: "small", sx: { minWidth: 140 } }, field: { clearable: true } }} />
          </Box>

          <Box sx={{ border: "1px solid", borderColor: "grey.200", borderRadius: 2, overflow: "hidden" }}>
            <Box sx={{ px: 1.5, py: 1, bgcolor: "grey.50", display: "flex", alignItems: "center", gap: 1,
              borderBottom: "1px solid", borderColor: "grey.200" }}>
              <Checkbox size="small" checked={allSelected} indeterminate={someSelected}
                onChange={toggleSelectAllFiltered} disabled={!users.length} />
              <Typography variant="caption" fontWeight={700} sx={{ flexGrow: 1 }}>
                {loadingUsers ? "Loading…" : `${users.length} user(s) match filters`}
              </Typography>
              <Chip label={`${selectedIds.size} selected`} size="small" color="primary" sx={{ fontWeight: 700 }} />
            </Box>
            <Box sx={{ maxHeight: 260, overflowY: "auto", overflowX: "auto" }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow sx={{ bgcolor: "grey.50" }}>
                    <TableCell padding="checkbox" />
                    <TableCell sx={{ fontWeight: 800 }}>Name</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Service</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Expiry</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {users.map(u => (
                    <TableRow key={u.id} hover selected={selectedIds.has(u.id)}>
                      <TableCell padding="checkbox">
                        <Checkbox size="small" checked={selectedIds.has(u.id)} onChange={() => toggleUser(u.id)} />
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{u.name}</TableCell>
                      <TableCell sx={{ fontSize: 12, opacity: 0.75 }}>{u.service_name || "—"}</TableCell>
                      <TableCell>
                        <Chip label={u.status || "—"} size="small"
                          color={u.status === "ACTIVE" ? "success" : u.status === "SUSPENDED" ? "error" : "default"}
                          sx={{ fontWeight: 700, fontSize: 10 }} />
                      </TableCell>
                      <TableCell sx={{ fontFamily: "monospace", fontSize: 12 }}>{u.expiry_date || "—"}</TableCell>
                    </TableRow>
                  ))}
                  {!users.length && !loadingUsers && (
                    <TableRow><TableCell colSpan={5} sx={{ py: 3, textAlign: "center", opacity: 0.4 }}>
                      No users match these filters
                    </TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </Box>
          </Box>

        </LocalizationProvider>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={generating}>Cancel</Button>
        <Button variant="contained" onClick={generate} disabled={generating || !selectedIds.size}>
          {generating ? "Generating…" : `Generate for ${selectedIds.size} user(s)`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
