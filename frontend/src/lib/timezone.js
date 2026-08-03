// Timezone formatting helpers.
// Users pick an IANA timezone in Settings; games get formatted accordingly.

export const TIMEZONES = [
  { id: "America/New_York",    label: "Eastern",  short: "ET" },
  { id: "America/Chicago",     label: "Central",  short: "CT" },
  { id: "America/Denver",      label: "Mountain", short: "MT" },
  { id: "America/Los_Angeles", label: "Pacific",  short: "PT" },
  { id: "local",               label: "Device",   short: "LOC" },
];

export function formatGameDate(iso, tz = "America/New_York") {
  if (!iso) return { date: "", time: "", tzShort: "" };
  const d = new Date(iso);
  const zone = tz === "local" ? undefined : tz;
  const timeStr = d.toLocaleTimeString("en-US", {
    hour: "numeric", minute: "2-digit",
    timeZone: zone, timeZoneName: "short",
  });
  // Split off the tz suffix so we can style it
  const parts = timeStr.split(" ");
  const tzShort = parts.pop();
  const time = parts.join(" ");
  const date = d.toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric",
    timeZone: zone,
  });
  return { date, time, tzShort };
}
