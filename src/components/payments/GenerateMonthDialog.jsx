import { Box, Button, Dialog, DialogActions, DialogContent, Typography } from "@mui/material";
import dayjs from "dayjs";
import { useState } from "react";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { paymentsApi } from "../../services/paymentsApi";
import { invoicesApi } from "../../services/invoicesApi";
import AdvancedGenerateDialog from "./AdvancedGenerateDialog";
import ConfirmDialog from "../ConfirmDialog";

export default function GenerateMonthDialog({ open, onOpen, onClose, onGenerated }) {
  const [genMonth, setGenMonth] = useState(dayjs());
  const [loading, setLoading] = useState(false);
  const [advOpen, setAdvOpen] = useState(false);
  const [undoConfirmOpen, setUndoConfirmOpen] = useState(false);
  const [undoBusy, setUndoBusy] = useState(false);

  // Plain are-you-sure before Generate — no eligibility check, no preview query.
  const [genConfirmOpen, setGenConfirmOpen] = useState(false);

  const generate = async () => {
    if (!genMonth) return;

    const m = genMonth.format("YYYY-MM");
    setLoading(true);
    try {
      const res = await paymentsApi.generateMonth({ month: m });
      onGenerated?.(
        `Generated ${res.inserted} invoice(s) for ${m}. ` +
        `Users with sufficient balance were auto-paid and expiry extended.`
      );
      onClose?.();
    } catch (e) {
      onGenerated?.("Generation failed.");
    } finally {
      setLoading(false);
    }
  };

  const confirmGenerate = () => {
    setGenConfirmOpen(false);
    generate();
  };

  const openAdvanced = () => {
    onClose?.();
    setAdvOpen(true);
  };

  const runUndo = async () => {
    setUndoConfirmOpen(false);
    setUndoBusy(true);
    try {
      const res = await invoicesApi.undoLastGenerate();
      if (!res?.ok) {
        onGenerated?.(res?.reason || "Undo failed.");
        return;
      }
      onGenerated?.(
        `Undid last generate (batch ${res.batchId}): deleted ${res.deleted} invoice(s)`
        + (res.refundedUsers ? `, refunded $${Number(res.refundedTotal).toFixed(2)} to ${res.refundedUsers} wallet(s)` : "")
        + (res.expiryRolledBackUsers ? `, expiry rolled back for ${res.expiryRolledBackUsers} user(s)` : "")
        + "."
      );
    } finally {
      setUndoBusy(false);
    }
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} disableRestoreFocus keepMounted>
        <DialogContent
          sx={{
            pt: 2,
            display: "flex",
            flexDirection: "column",
            gap: 2,
            minWidth: 360,
          }}
        >
          <LocalizationProvider dateAdapter={AdapterDayjs}>
            <DatePicker
              label="Month"
              views={["year", "month"]}
              openTo="month"
              value={genMonth}
              onChange={(v) => setGenMonth(v)}
              slotProps={{
                textField: {
                  sx: { mt: 2 },
                  fullWidth: true,
                },
              }}
            />
          </LocalizationProvider>

          <Typography variant="body2" sx={{ opacity: 0.85 }}>
            This will:
          </Typography>

          <Typography variant="body2" sx={{ opacity: 0.75 }}>
            • Create invoices for all <b>unblocked users</b> who don't already have one for this month.<br />
            • Automatically mark invoices as <b>PAID</b> if the user's balance covers the price.<br />
            • Extend the user's <b>expiry date by 1 month</b> for each paid invoice.
          </Typography>

          <Typography variant="caption" sx={{ opacity: 0.7 }}>
            Blocked users and users expiring in other months are ignored.
          </Typography>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button size="small" variant="text" color="warning" disabled={undoBusy || loading}
            onClick={() => setUndoConfirmOpen(true)}>
            {undoBusy ? "Undoing…" : "Undo Last Generate"}
          </Button>
          <Box sx={{ flexGrow: 1 }} />
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button onClick={openAdvanced} disabled={loading}>
              Advanced generating…
            </Button>
            <Button
              variant="contained"
              onClick={() => setGenConfirmOpen(true)}
              disabled={loading}
            >
              {loading ? "Generating..." : "Generate"}
            </Button>
          </Box>
        </DialogActions>
      </Dialog>

      <AdvancedGenerateDialog
        open={advOpen}
        onClose={() => setAdvOpen(false)}
        onGenerated={onGenerated}
        defaultTargetMonth={genMonth}
      />

      <ConfirmDialog
        open={undoConfirmOpen}
        title="Undo Last Generate"
        message="Undo the most recent generate run? This permanently deletes every invoice it created, refunds any auto-paid amounts back to the affected wallets, and rolls back the expiry extension it caused. Invoices already paid manually (cash/LBP) will block this entirely — nothing is changed in that case. This cannot be undone."
        confirmText="Undo Generate"
        confirmColor="warning"
        cancelText="Cancel"
        onCancel={() => setUndoConfirmOpen(false)}
        onConfirm={runUndo}
      />

      <ConfirmDialog
        open={genConfirmOpen}
        title="Generate Invoices"
        message={`Generate invoices for ${genMonth?.format("MMMM YYYY")}?`}
        confirmText="Generate"
        confirmColor="primary"
        cancelText="Cancel"
        onCancel={() => setGenConfirmOpen(false)}
        onConfirm={confirmGenerate}
      />
    </>
  );
}
