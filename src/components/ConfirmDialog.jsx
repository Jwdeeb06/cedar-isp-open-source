import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
} from "@mui/material";

export default function ConfirmDialog({
  open,
  title = "Confirm",
  message = "Are you sure?",
  confirmText = "OK",
  confirmColor = "primary",
  confirmDisabled = false,
  cancelText = "Cancel",
  onConfirm,
  onCancel,
}) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      disableRestoreFocus
      keepMounted
    >
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Typography>{message}</Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onCancel}>{cancelText}</Button>
        <Button variant="contained" color={confirmColor} onClick={onConfirm} disabled={confirmDisabled}>
          {confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
