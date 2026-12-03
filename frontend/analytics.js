// Pilot: no audience tracking, Google tags, or behavioural events.
// Keep compatibility exports so existing UI flows do not depend on telemetry.
export const pilotMetricsEnabled = false;
export const analyticsChoice = () => false;
export const analyticsAllowed = () => false;
export function trackAnalytics() {}
function clearLegacyMeasurement() {
  try {
    for (const key of ['kamby:analytics','kamby:analytics-scope','kamby:audience-device','kamby:audience-session']) localStorage.removeItem(key);
    // Remove only the legacy measurement identifiers, not sessions or carts.
    for(let i=sessionStorage.length-1;i>=0;i--){const key=sessionStorage.key(i);if(key?.startsWith('kamby:event:'))sessionStorage.removeItem(key);}
  } catch {}
  try {
    window['ga-disable-G-XWTGWKM4XH']=true;
    for (const name of ['_ga','_ga_XWTGWKM4XH']) {
      document.cookie=name+'=; Max-Age=0; Path=/; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');
    }
  } catch {}
}
export function setAnalyticsAllowed() { clearLegacyMeasurement(); }
export function bindMeasurementChoice(banner) { if(banner) banner.hidden=true; }
export function startAnalytics() { clearLegacyMeasurement(); }
