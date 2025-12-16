import React, { useEffect, useState } from 'react';
import style from './dashboard.module.css';
import DashboardIframeWidget from './DashboardIframeWidget';
import DashboardTotalVisits from './DashboardTotalVisits';
import VisitorMap from './VisitorMap';

/*
  Lightweight Matomo-powered dashboard widget.

  NOTE: You supplied a Matomo token. Placing a token_auth in client-side
  JavaScript exposes it publicly (any visitor can read it). This is insecure
  for production. Recommended alternatives:
    - Keep the token server-side and expose only a limited proxy endpoint.
    - Create a server route that signs short-lived requests.

  For quick local testing you asked to embed the token in the source. The
  token is used below to call the Matomo HTTP API directly on your local
  Matomo instance (http://localhost:8080/). Remove the token from client
  code before publishing.
*/

const MATOMO_BASE = '//localhost:8080/'; // base URL for Matomo (protocol-relative)
const MATOMO_SITE_ID = '1';
// -- Token provided by you for local testing (insecure in production) --
const MATOMO_TOKEN = '5a35e9825ff392d6929b2ce6b5cb5db5';

const DashboardTracking = () => {
  const [visitsToday, setVisitsToday] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Fetch rolling last-24-hours by requesting recent visit details
    // and counting visit timestamps within the last 24 hours.
    // WARNING: this keeps token client-side. This approach is chosen
    // because you requested not to run a proxy. For production you
    // should move this logic server-side.
    const fetchRolling24 = async () => {
      setLoading(true);
      try {
        const url = `${MATOMO_BASE}index.php`;
        const params = new URLSearchParams();
        params.append('module', 'API');
        params.append('method', 'Live.getLastVisitsDetails');
        params.append('idSite', MATOMO_SITE_ID);
        params.append('format', 'json');
        // Increase filter_limit if your site can have >1000 visits in 24h
        params.append('filter_limit', '2000');
        params.append('token_auth', MATOMO_TOKEN);

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: params.toString(),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        // data is expected to be an array of visit objects. Count those
        // whose timestamp falls within the last 24 hours. Matomo can
        // return timestamps in different fields and formats (strings like
        // "YYYY-MM-DD HH:MM:SS", epoch seconds, or milliseconds). Be
        // permissive when parsing.
        const now = Date.now();
        const cutoff = now - 24 * 60 * 60 * 1000;
        let count = 0;

        function parseTimestampMs(v) {
          if (!v) return NaN;
          // 1) numeric fields (epoch seconds or ms)
          const numericFields = ['visitLastActionTimestamp', 'lastActionTimestamp', 'server_time', 'visitLastActionTime', 'visit_last_action_time'];
          for (const f of numericFields) {
            if (v[f] !== undefined && v[f] !== null) {
              const n = Number(v[f]);
              if (!isNaN(n)) {
                // if looks like seconds (10 digits), convert to ms
                if (n < 1e11) return n * 1000;
                return n;
              }
            }
          }

          // 2) string date fields like "YYYY-MM-DD HH:MM:SS"
          const stringFields = ['visitServerDate', 'serverDate', 'server_date', 'visit_server_date', 'lastActionDate', 'visitLastActionDate'];
          for (const f of stringFields) {
            if (v[f]) {
              const s = String(v[f]).trim();
              // normalize space to 'T' so Date parser handles it
              const iso = s.replace(' ', 'T');
              const dLocal = new Date(iso);
              if (!isNaN(dLocal)) return dLocal.getTime();
              // try as UTC (append Z)
              const dUtc = new Date(iso + 'Z');
              if (!isNaN(dUtc)) return dUtc.getTime();
            }
          }

          return NaN;
        }

        if (Array.isArray(data)) {
          const parsedSamples = [];
          for (const v of data) {
            const ts = parseTimestampMs(v);
            parsedSamples.push(ts);
            if (!isNaN(ts) && ts >= cutoff) count++;
          }
          // helpful debug in console to understand why counts differ
          if (typeof console !== 'undefined' && console.debug) {
            console.debug('Matomo: fetched', data.length, 'visits, parsed sample timestamps (ms):', parsedSamples.slice(0,10));
            console.debug('Matomo: counted in last24h:', count, 'cutoff(ms):', cutoff, 'now:', now);
          }
        } else if (data && typeof data.nb_visits === 'number') {
          // Fallback: if API returned summary (unlikely), use that
          count = data.nb_visits;
        }

        setVisitsToday(count);
      } catch (err) {
        setError(err.message || String(err));
      } finally {
        setLoading(false);
      }
    };

    fetchRolling24();
  }, []);

  return (
    <div className={style.dashboard}>
      <div className={style.header}>
        <h2 className={style.title}>Traffic Dashboard</h2>
      </div>

      <div className={style.content}>
        <>
        <div className={style.widgetsRow}>
          <div className={style.card}>
            <p className={style.metricLabel}>Visits In Last 24 hours</p>

            {loading && <p className={style.loading}>Loading metrics from Matomo…</p>}

            {error && (
              <div className={style.error}>
                <p style={{ margin: 0 }}>Error loading Matomo data: {error}</p>
                <p style={{ margin: 0 }}>Verify Matomo is reachable at {MATOMO_BASE}</p>
              </div>
            )}

            {!loading && !error && (
              <div className={style.row}>
                <div>
                  <h3 className={style.metricValue}>{visitsToday !== null ? visitsToday : '—'}</h3>
                </div>
              </div>
            )}
          </div>

            <DashboardTotalVisits title="Total Visits" />

            <DashboardIframeWidget title="Visits Over Time Period" />
          </div>

          {/* Visitor map below the widgets row */}
          <VisitorMap height={420} />
        </>
        </div>
      </div>
  );
};

export default DashboardTracking;
