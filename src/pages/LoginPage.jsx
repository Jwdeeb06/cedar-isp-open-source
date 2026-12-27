import { useRef, useState } from "react";
import {
  Box, Button, CircularProgress, Divider, IconButton,
  InputAdornment, TextField, Typography,
} from "@mui/material";
import VisibilityIcon    from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";


function LoginDragRegion() {
  return (
    <Box sx={{
      position: "fixed", top: 0, left: 0, right: 138, height: 40,
      WebkitAppRegion: "drag", zIndex: 9998,
    }} />
  );
}

export default function LoginPage({ onLogin }) {
  // Employee login state
  const [username,  setUsername]  = useState("");
  const [password,  setPassword]  = useState("");
  const [showPass,  setShowPass]  = useState(false);
  const [error,     setError]     = useState("");
  const passwordRef = useRef(null);

  const [loading, setLoading] = useState(false);

  // ── Employee login ───────────────────────────────────────────────────────
  const submitLogin = async (e) => {
    e?.preventDefault?.();
    if (!username.trim() || !password) return setError("Please enter username and password");
    setLoading(true);
    setError("");
    try {
      const res = await window.api.authLogin({ username: username.trim(), password });
      if (res?.ok) onLogin(res.employee);
      else setError("Invalid username or password");
    } catch {
      setError("Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{
      width: "100vw", height: "100vh",
      display: "flex", alignItems: "center", justifyContent: "center",
      background: "linear-gradient(145deg, #1565c0 0%, #0d47a1 45%, #1a237e 100%)",
      position: "fixed", top: 0, left: 0, overflow: "hidden",
    }}>
      <LoginDragRegion />

      {/* Background texture */}
      <Box sx={{
        position: "absolute", inset: 0, opacity: 0.04,
        backgroundImage: `repeating-linear-gradient(45deg,#fff 0,#fff 1px,transparent 0,transparent 50%)`,
        backgroundSize: "18px 18px",
      }} />

      {/* Glow blobs */}
      <Box sx={{
        position: "absolute", top: -120, left: -120, width: 400, height: 400,
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(100,181,246,0.25) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />
      <Box sx={{
        position: "absolute", bottom: -80, right: -80, width: 350, height: 350,
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(26,35,126,0.4) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />

      {/* ── Card ───────────────────────────────────────────────────────────── */}
      <Box sx={{
        width: 400, position: "relative", zIndex: 1,
        bgcolor: "white", borderRadius: 4, overflow: "hidden",
        boxShadow: "0 32px 80px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.08)",
      }}>

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <Box sx={{
          px: 4, pt: 4, pb: 3.5, textAlign: "center",
          background: "linear-gradient(145deg, #1976d2 0%, #1565c0 100%)",
          position: "relative",
        }}>
          <Box sx={{
            width: 72, height: 72, borderRadius: 3, mx: "auto", mb: 2.5,
            overflow: "hidden",
            boxShadow: "0 8px 24px rgba(0,0,0,0.3), 0 0 0 3px rgba(255,255,255,0.2)",
          }}>
            <img
              src="icon_256.png" alt="Cedar ISP"
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              onError={e => { e.target.style.display = "none"; }}
            />
          </Box>
          <Typography sx={{ fontWeight: 900, fontSize: 22, color: "white", letterSpacing: "-0.02em", lineHeight: 1 }}>
            Cedar ISP
          </Typography>
          <Typography sx={{ color: "rgba(255,255,255,0.6)", fontSize: 13, mt: 0.75 }}>
            Sign in to continue
          </Typography>
        </Box>

        <Box sx={{ px: 4, py: 3.5, display: "flex", flexDirection: "column", gap: 2 }}>

          {/* ── EMPLOYEE LOGIN ── */}
          <>
              <Divider sx={{ mb: 0.5 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>SIGN IN</Typography>
              </Divider>

              <TextField
                label="Username" fullWidth autoFocus
                value={username}
                onChange={e => { setUsername(e.target.value); setError(""); }}
                onKeyDown={e => e.key === "Enter" && passwordRef.current?.focus()}
                sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
              />

              <TextField
                label="Password" fullWidth
                type={showPass ? "text" : "password"}
                value={password}
                inputRef={passwordRef}
                onChange={e => { setPassword(e.target.value); setError(""); }}
                onKeyDown={e => e.key === "Enter" && submitLogin()}
                sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setShowPass(p => !p)} tabIndex={-1}
                        sx={{ color: "text.disabled" }}>
                        {showPass ? <VisibilityOffIcon sx={{ fontSize: 18 }} /> : <VisibilityIcon sx={{ fontSize: 18 }} />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              {error && (
                <Box sx={{
                  px: 2, py: 1.25, borderRadius: 2,
                  bgcolor: "rgba(211,47,47,0.06)", border: "1px solid rgba(211,47,47,0.2)",
                }}>
                  <Typography variant="body2" color="error.main" fontWeight={600} textAlign="center">
                    {error}
                  </Typography>
                </Box>
              )}

              <Button
                variant="contained" fullWidth disabled={loading}
                onClick={submitLogin}
                sx={{
                  py: 1.4, fontWeight: 800, fontSize: 14, borderRadius: 2, mt: 0.5,
                  background: "linear-gradient(135deg, #1976d2, #1565c0)",
                  boxShadow: "0 4px 16px rgba(21,101,192,0.4)",
                  "&:hover": { boxShadow: "0 6px 20px rgba(21,101,192,0.5)" },
                }}
              >
                {loading ? <CircularProgress size={20} color="inherit" /> : "SIGN IN"}
              </Button>
          </>

        </Box>
      </Box>
    </Box>
  );
}
