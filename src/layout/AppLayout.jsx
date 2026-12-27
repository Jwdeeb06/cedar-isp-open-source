import { useEffect, useRef } from "react";
import { Box } from "@mui/material";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import "./AppLayout.css";

const drawerWidth = 240;

export default function AppLayout() {
  const { pathname } = useLocation();
  const mainRef = useRef(null);

  // Reset scroll position on every route change — the shell (Navbar/Sidebar)
  // stays mounted across navigation, so the old scroll offset would otherwise
  // carry over to the new page.
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <Box className="appRoot">
      <Navbar drawerWidth={drawerWidth} title="ISP Management" />
      <Sidebar drawerWidth={drawerWidth} />

      <Box component="main" className="appMain" ref={mainRef}>
        <Outlet />
      </Box>
    </Box>
  );
}