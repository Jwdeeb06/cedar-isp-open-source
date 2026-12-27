const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");
dayjs.extend(utc);
dayjs.extend(timezone);

const BEIRUT = "Asia/Beirut";

// Single source of truth for user status. blocked always wins; a NULL/empty
// expiry means "no date entered yet" (fresh import, no invoice history) and
// counts as ACTIVE rather than INACTIVE. Comparison is date-only, anchored to
// Asia/Beirut regardless of the host machine's system timezone.
function computeStatus({ blocked, expiry_date }) {
  if (Number(blocked) === 1) return "SUSPENDED";
  if (!expiry_date) return "ACTIVE";

  const today = dayjs().tz(BEIRUT).format("YYYY-MM-DD");
  const exp   = String(expiry_date).slice(0, 10);

  return exp >= today ? "ACTIVE" : "INACTIVE";
}

module.exports = { computeStatus };
