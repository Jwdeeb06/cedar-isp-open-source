import { useEffect, useMemo, useState } from "react";
import {
  Box, Chip, Divider, Paper, Typography,
} from "@mui/material";
import dayjs from "dayjs";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";
import { paymentsApi }  from "../services/paymentsApi";
import { invoicesApi }  from "../services/invoicesApi";
import { useAuth } from "../context/AuthContext";
import { usersApi }    from "../services/usersApi";
import { KPI_COLORS }  from "../utils/uiColors";
import UserListPopup from "../components/UserListPopup";

const money = (n) => (Number(n)||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
const fmt   = (n) => (Number(n)||0).toLocaleString();

// ── Clickable KPI card ──────────────────────────────────────────────────────
function KpiCard({ label, value, sub, bg, border, color, onClick }) {
  return (
    <Paper elevation={0} onClick={onClick} sx={{
      px:2.5, py:2, borderRadius:3,
      border:"1.5px solid", borderColor: border,
      bgcolor: bg,
      cursor: onClick ? "pointer" : "default",
      transition: "transform 0.12s, box-shadow 0.12s",
      "&:hover": onClick ? { transform:"translateY(-2px)", boxShadow:"0 6px 16px rgba(0,0,0,0.08)" } : {},
    }}>
      <Typography sx={{ fontSize:11, fontWeight:800, opacity:0.55, textTransform:"uppercase", letterSpacing:0.8 }}>
        {label}
      </Typography>
      <Typography sx={{ fontSize:24, fontWeight:900, color, lineHeight:1.2, mt:0.5 }}>
        {value}
      </Typography>
      {sub && <Typography sx={{ fontSize:12, opacity:0.6, mt:0.25 }}>{sub}</Typography>}
    </Paper>
  );
}

const emptyDebts = { current:{rows:[],total:0,count:0}, aged:{rows:[],total:0,count:0}, totalOwed:0, debtorCount:0, perUser:[] };

export default function Dashboard() {
  const { employee } = useAuth() || {};
  const isAdmin = employee?.permissions?.all === true || employee?.role === "admin";
  const canSeeMoney = isAdmin || Boolean(employee?.permissions?.dashboard);

  const [month,      setMonth]      = useState(dayjs());
  const [rows,       setRows]       = useState([]);
  const [userCounts, setUserCounts] = useState({ total:0, active:0, inactive:0, suspended:0 });
  const [expiringSoon, setExpiringSoon] = useState([]);
  const [debts, setDebts] = useState(emptyDebts);

  // popup drill-down state — ONE reusable popup fed different data/mode
  const [popup, setPopup] = useState({ open:false, mode:"unpaid", title:"", subtitle:"", rows:[] });
  const closePopup = () => setPopup(p => ({ ...p, open:false }));

  const monthStr = month.format("YYYY-MM");

  // Load invoices for selected month — unchanged data source
  useEffect(() => {
    paymentsApi.list({ month: monthStr, status:"ALL", search:"" })
      .then(d => setRows(d || []));
  }, [monthStr]);

  // Load user counts — unchanged data source
  useEffect(() => {
    const load = async () => {
      try {
        const [all, active, inactive, suspended] = await Promise.all([
          usersApi.listUsers({ limit:1, offset:0 }),
          usersApi.listUsers({ limit:1, offset:0, status:"ACTIVE" }),
          usersApi.listUsers({ limit:1, offset:0, status:"INACTIVE" }),
          usersApi.listUsers({ limit:1, offset:0, status:"SUSPENDED" }),
        ]);
        const getTotal = (r) => Array.isArray(r) ? r.length : Number(r?.total || 0);
        setUserCounts({
          total:     getTotal(all),
          active:    getTotal(active),
          inactive:  getTotal(inactive),
          suspended: getTotal(suspended),
        });
      } catch(e) { console.error("Dashboard user counts:", e); }
    };
    load();
  }, []);

  // Load users expiring in next 7 days — unchanged data source, now returns
  // full rows we can also feed straight into the drill-down popup
  useEffect(() => {
    const today = dayjs().format("YYYY-MM-DD");
    const in7   = dayjs().add(7,"day").format("YYYY-MM-DD");
    usersApi.listUsers({
      expiry_after:  today,
      expiry_before: in7,
      limit: 50, offset: 0,
    }).then(d => {
      const arr = Array.isArray(d) ? d : (d?.rows || []);
      setExpiringSoon(arr);
    }).catch(() => {});
  }, []);

  // Load debts (current + aged + per-user aggregate) — new data source, Phase 1 handler
  useEffect(() => {
    invoicesApi.getDebts().then(d => setDebts(d || emptyDebts)).catch(() => setDebts(emptyDebts));
  }, [monthStr]);

  // ── Stats (unchanged math) ──────────────────────────────────────────────
  const stats = useMemo(() => {
    const paid   = rows.filter(r => r.status === "PAID");
    const unpaid = rows.filter(r => r.status !== "PAID");
    const overdue = rows.filter(r =>
      r.status !== "PAID" && r.user_expiry_date &&
      new Date(r.user_expiry_date) < new Date()
    );
    const paidAmt   = paid.reduce((a,r)  => a + Number(r.amount||0), 0);
    const unpaidAmt = unpaid.reduce((a,r) => a + Number(r.amount||0), 0);
    const total     = paidAmt + unpaidAmt;
    const rate      = total > 0 ? Math.round((paidAmt/total)*100) : 0;
    return { paid, unpaid, overdue, paidAmt, unpaidAmt, total, rate,
      paidCount:paid.length, unpaidCount:unpaid.length };
  }, [rows]);

  const pieData = [
    { name:"Paid",   value: stats.paidAmt   },
    { name:"Unpaid", value: stats.unpaidAmt  },
  ];

  const statusBarData = [
    { name:"Active",    value: userCounts.active,    fill: KPI_COLORS.success.color },
    { name:"Inactive",  value: userCounts.inactive,  fill: "#9e9e9e" },
    { name:"Suspended", value: userCounts.suspended, fill: KPI_COLORS.error.color },
  ];

  // Revenue by service (unchanged math)
  const serviceData = useMemo(() => {
    const map = {};
    rows.forEach(r => {
      const s = r.user_service || "Unknown";
      if (!map[s]) map[s] = { name:s, paid:0, unpaid:0 };
      if (r.status==="PAID") map[s].paid   += Number(r.amount||0);
      else                   map[s].unpaid += Number(r.amount||0);
    });
    return Object.values(map).sort((a,b) => (b.paid+b.unpaid)-(a.paid+a.unpaid)).slice(0,6);
  }, [rows]);

  // ── Row normalizers for the shared UserListPopup (presentation only —
  // same underlying rows already loaded from existing handlers) ───────────
  const unpaidPopupRows = useMemo(() =>
    stats.unpaid.map(r => ({
      id: r.id, name: r.user_name, service: r.user_service, mobile: r.user_mobile,
      expiry: r.user_expiry_date, amount: r.amount, status: r.user_status,
    })), [stats.unpaid]);

  const expiringPopupRows = useMemo(() =>
    expiringSoon.map(u => ({
      id: u.id, name: u.name, service: u.service_name, mobile: u.mobile,
      expiry: u.expiry_date, status: u.status,
    })), [expiringSoon]);

  const currentDebtPopupRows = useMemo(() =>
    debts.current.rows.map(r => ({
      id: r.invoice_id, name: r.name, service: r.service_name, mobile: r.mobile, amount: r.remaining,
      expiry: r.expiry, status: r.status,
    })), [debts]);

  const agedDebtPopupRows = useMemo(() =>
    debts.aged.rows.map(r => ({
      id: r.invoice_id, name: r.name, service: r.service_name, mobile: r.mobile, amount: r.remaining,
      expiry: r.expiry, status: r.status,
    })), [debts]);

  const perUserDebtPopupRows = useMemo(() =>
    debts.perUser.map(u => ({
      id: u.user_id, name: u.name, service: u.service_name, mobile: u.mobile,
      current_owed: u.current_owed, aged_owed: u.aged_owed, total_owed: u.total_owed,
    })), [debts]);

  const openUnpaid   = () => setPopup({ open:true, mode:"unpaid", title:"Unpaid This Month", subtitle:`${monthStr} · ${unpaidPopupRows.length} invoice(s)`, rows:unpaidPopupRows });
  const openExpiring = () => setPopup({ open:true, mode:"expiring", title:"Expiring Soon", subtitle:"Next 7 days", rows:expiringPopupRows });
  const openCurrentDebt = () => setPopup({ open:true, mode:"unpaid", title:"Current Debt", subtitle:`${monthStr} · ACTIVE users with unpaid invoices this month`, rows:currentDebtPopupRows });
  const openAgedDebt    = () => setPopup({ open:true, mode:"unpaid", title:"Aged Debt (carried over)", subtitle:"Unpaid invoices from before this month, any status", rows:agedDebtPopupRows });
  const openAllDebtors  = () => setPopup({ open:true, mode:"debt", title:"All Debtors", subtitle:`${debts.debtorCount} distinct user(s) — current + aged, never double-counted`, rows:perUserDebtPopupRows });

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Box sx={{ pb:4 }}>

        {/* ── Header ────────────────────────────────────────────────────── */}
        <Box sx={{ display:"flex", alignItems:"flex-end", justifyContent:"space-between", mb:2.5, flexWrap:"wrap", gap:2 }}>
          <Box>
            <Typography variant="h4" fontWeight={900} sx={{ lineHeight:1.1 }}>Dashboard</Typography>
            <Typography variant="body2" sx={{ opacity:0.55, mt:0.25 }}>
              {monthStr} · Collection rate:{" "}
              <b style={{ color: stats.rate>=80 ? KPI_COLORS.success.color : KPI_COLORS.error.color }}>{stats.rate}%</b>
            </Typography>
          </Box>
          <DatePicker label="Month" views={["year","month"]} openTo="month"
            value={month} onChange={v => v && setMonth(v)}
            slotProps={{ textField:{ size:"small", sx:{ width:170 } } }} />
        </Box>

        {/* ── Expiry alert ─────────────────────────────────────────────── */}
        {expiringSoon.length > 0 && (
          <Paper elevation={0} onClick={openExpiring} sx={{ p:1.75, mb:2, borderRadius:2,
            bgcolor:"warning.50", border:"1.5px solid", borderColor:"warning.300",
            display:"flex", alignItems:"center", gap:1.5, cursor:"pointer",
            "&:hover": { borderColor:"warning.main" } }}>
            <Typography sx={{ fontSize:20 }}>⚠️</Typography>
            <Box>
              <Typography variant="body2" fontWeight={800} color="warning.dark">
                {expiringSoon.length} subscriber{expiringSoon.length!==1?"s":""} expiring in the next 7 days
              </Typography>
              <Typography variant="caption" color="warning.dark" sx={{ opacity:0.8 }}>
                {expiringSoon.slice(0,5).map(u=>u.name).join(", ")}
                {expiringSoon.length>5 ? ` +${expiringSoon.length-5} more` : ""} — click to view
              </Typography>
            </Box>
          </Paper>
        )}

        {/* ── KPI Row ──────────────────────────────────────────────────── */}
        <Box sx={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(175px,1fr))", gap:1.5, mb:2.5 }}>
          <KpiCard label="Paid This Month"    value={`$${money(stats.paidAmt)}`}
            sub={`${stats.paidCount} invoices`}
            bg={KPI_COLORS.success.bg} border={KPI_COLORS.success.border} color={KPI_COLORS.success.color} />
          <KpiCard label="Unpaid This Month"  value={`$${money(stats.unpaidAmt)}`}
            sub={`${stats.unpaidCount} invoices · click for list`}
            bg={KPI_COLORS.error.bg} border={KPI_COLORS.error.border} color={KPI_COLORS.error.color}
            onClick={openUnpaid} />
          <KpiCard label="Total Billed"       value={`$${money(stats.total)}`}
            sub={`${rows.length} invoices`}
            bg={KPI_COLORS.primary.bg} border={KPI_COLORS.primary.border} color={KPI_COLORS.primary.color} />
          <KpiCard label="Overdue"            value={stats.overdue.length}
            sub="past expiry"
            bg={KPI_COLORS.warning.bg} border={KPI_COLORS.warning.border} color={KPI_COLORS.warning.color} />
          <KpiCard label="Active Users"       value={fmt(userCounts.active)}
            sub={`of ${fmt(userCounts.total)}`}
            bg="#f3e5f5" border="#ce93d8" color="#6a1b9a" />
          <KpiCard label="Expiring Soon"      value={expiringSoon.length}
            sub="next 7 days · click for list"
            bg="#e8f5e9" border="#a5d6a7" color="#1b5e20"
            onClick={openExpiring} />
        </Box>

        {/* ── Debts section — new: current vs aged, never double-counted ─ */}
        <Paper elevation={0} sx={{ borderRadius:3, border:"1px solid", borderColor:"grey.200", p:2.5, mb:2.5 }}>
          <Box sx={{ display:"flex", alignItems:"center", justifyContent:"space-between", mb:1.5, flexWrap:"wrap", gap:1 }}>
            <Box>
              <Typography variant="subtitle1" fontWeight={800}>Debts</Typography>
              <Typography variant="caption" sx={{ opacity:0.55 }}>
                Money owed across active subscribers and carried-over unpaid invoices
              </Typography>
            </Box>
            <Chip label={`${debts.debtorCount} distinct debtor(s)`} size="small" color="primary"
              onClick={openAllDebtors} sx={{ fontWeight:800, cursor:"pointer" }} />
          </Box>
          <Box sx={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(175px,1fr))", gap:1.5 }}>
            <KpiCard label="Total Owed"   value={`$${money(debts.totalOwed)}`}
              sub="current + aged, no double-count"
              bg={KPI_COLORS.error.bg} border={KPI_COLORS.error.border} color={KPI_COLORS.error.color}
              onClick={openAllDebtors} />
            <KpiCard label="Current Debt" value={`$${money(debts.current.total)}`}
              sub={`${debts.current.count} invoice(s) · active users, ${monthStr}`}
              bg={KPI_COLORS.warning.bg} border={KPI_COLORS.warning.border} color={KPI_COLORS.warning.color}
              onClick={openCurrentDebt} />
            <KpiCard label="Aged Debt"    value={`$${money(debts.aged.total)}`}
              sub={`${debts.aged.count} invoice(s) · carried over`}
              bg="#f3e5f5" border="#ce93d8" color="#6a1b9a"
              onClick={openAgedDebt} />
            <KpiCard label="Distinct Debtors" value={fmt(debts.debtorCount)}
              sub="click for full list"
              bg={KPI_COLORS.primary.bg} border={KPI_COLORS.primary.border} color={KPI_COLORS.primary.color}
              onClick={openAllDebtors} />
          </Box>
        </Paper>

        {/* ── Row 1: Donut + User status ───────────────────────────────── */}
        <Box sx={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:2, mb:2 }}>

          {/* Donut */}
          <Paper elevation={0} sx={{ p:2.5, borderRadius:3, border:"1px solid", borderColor:"grey.200" }}>
            <Typography variant="subtitle1" fontWeight={800}>Paid vs Unpaid</Typography>
            <Typography variant="caption" sx={{ opacity:0.55 }}>{monthStr} — amount distribution</Typography>
            <Divider sx={{ my:1.5 }} />
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name"
                  cx="50%" cy="50%" innerRadius={65} outerRadius={95}
                  paddingAngle={3}
                  label={({name,value}) => `${name}: $${money(value)}`}
                  labelLine={false}>
                  {pieData.map((_,i)=><Cell key={i} fill={[KPI_COLORS.success.color, KPI_COLORS.error.color][i]} />)}
                </Pie>
                <Tooltip formatter={v=>`$${money(v)}`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Paper>

          {/* User status */}
          <Paper elevation={0} sx={{ p:2.5, borderRadius:3, border:"1px solid", borderColor:"grey.200" }}>
            <Typography variant="subtitle1" fontWeight={800}>Subscribers</Typography>
            <Typography variant="caption" sx={{ opacity:0.55 }}>{fmt(userCounts.total)} total</Typography>
            <Divider sx={{ my:1.5 }} />
            <Box sx={{ display:"flex", gap:1.5, mb:2 }}>
              {statusBarData.map(s=>(
                <Box key={s.name} sx={{ flex:1, textAlign:"center", p:1.5, borderRadius:2,
                  bgcolor:s.fill+"15", border:`1px solid ${s.fill}40` }}>
                  <Typography fontWeight={900} sx={{ fontSize:22, color:s.fill }}>{fmt(s.value)}</Typography>
                  <Typography variant="caption" fontWeight={700} sx={{ opacity:0.7 }}>{s.name}</Typography>
                </Box>
              ))}
            </Box>
            <ResponsiveContainer width="100%" height={120}>
              <BarChart data={statusBarData} barSize={36}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize:12 }} />
                <YAxis tick={{ fontSize:11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" radius={[4,4,0,0]}>
                  {statusBarData.map((s,i)=><Cell key={i} fill={s.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Paper>
        </Box>

        {/* ── Service revenue bar ──────────────────────────────────────── */}
        {serviceData.length > 0 && (
          <Paper elevation={0} sx={{ p:2.5, borderRadius:3, border:"1px solid", borderColor:"grey.200", mb:2 }}>
            <Typography variant="subtitle1" fontWeight={800}>Revenue by Service Plan</Typography>
            <Typography variant="caption" sx={{ opacity:0.55 }}>Paid vs unpaid per plan — {monthStr}</Typography>
            <Divider sx={{ my:1.5 }} />
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={serviceData} barSize={24}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize:11 }} />
                <YAxis tick={{ fontSize:11 }} />
                <Tooltip formatter={v=>`$${money(v)}`} />
                <Legend />
                <Bar dataKey="paid"   name="Paid"   fill={KPI_COLORS.success.color} radius={[3,3,0,0]} />
                <Bar dataKey="unpaid" name="Unpaid" fill={KPI_COLORS.error.color} radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </Paper>
        )}

      </Box>

      <UserListPopup
        open={popup.open}
        onClose={closePopup}
        mode={popup.mode}
        title={popup.title}
        subtitle={popup.subtitle}
        rows={popup.rows}
      />
    </LocalizationProvider>
  );
}
