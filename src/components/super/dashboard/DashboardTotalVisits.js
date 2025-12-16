import React, { useEffect, useState } from 'react';
import style from './dashboard.module.css';

// Local testing constants (remove token for production)
const MATOMO_BASE = '//localhost:8080/';
const MATOMO_SITE_ID = '1';
const MATOMO_TOKEN = '5a35e9825ff392d6929b2ce6b5cb5db5';

const DashboardTotalVisits = ({ title = 'Total Visits' }) => {
  const [total, setTotal] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchTotal = async () => {
      setLoading(true);
      setError(null);
      try {
        const url = `${MATOMO_BASE}index.php`;

        // First, try to get the site's creation date so we can request an exact range.
        // SitesManager.getSiteFromId returns site info including ts_created (e.g. "2025-01-02 15:00:00").
        const siteParams = new URLSearchParams({
          module: 'API',
          method: 'SitesManager.getSiteFromId',
          idSite: MATOMO_SITE_ID,
          format: 'json',
          token_auth: MATOMO_TOKEN,
        });
        const siteRes = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: siteParams.toString(),
        });
        if (!siteRes.ok) throw new Error(`HTTP ${siteRes.status} when fetching site info`);
        const siteInfo = await siteRes.json();
        if (typeof console !== 'undefined' && console.debug) console.debug('Matomo siteInfo:', siteInfo);

        // Determine start date (YYYY-MM-DD). Fall back to 2000-01-01 if not available.
        let startDate = '2000-01-01';
        if (siteInfo && typeof siteInfo === 'object') {
          // siteInfo could be an array or object depending on Matomo version
          const maybe = Array.isArray(siteInfo) ? siteInfo[0] : siteInfo;
          if (maybe && maybe.ts_created) {
            startDate = String(maybe.ts_created).split(' ')[0];
          } else if (maybe && maybe.creation_date) {
            startDate = String(maybe.creation_date).split(' ')[0];
          }
        }

        const today = new Date().toISOString().slice(0, 10);

        // Now request VisitsSummary.get for the explicit date range startDate,today
        const params = new URLSearchParams();
        params.append('module', 'API');
        params.append('method', 'VisitsSummary.get');
        params.append('idSite', MATOMO_SITE_ID);
        params.append('period', 'range');
        params.append('date', `${startDate},${today}`);
        params.append('format', 'json');
        params.append('token_auth', MATOMO_TOKEN);

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: params.toString(),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status} when fetching visits summary`);
        const data = await res.json();
        if (typeof console !== 'undefined' && console.debug) console.debug('Matomo VisitsSummary.get response for', startDate, '->', today, data);

        // Extract total visits from response (handle different shapes)
        function extractTotalVisits(resp) {
          if (resp === null || resp === undefined) return null;
          if (typeof resp === 'number') return resp;
          if (typeof resp === 'string' && /^\d+$/.test(resp)) return Number(resp);
          if (Array.isArray(resp)) return resp.reduce((acc, cur) => acc + (Number(cur && cur.nb_visits) || 0), 0);
          if (typeof resp === 'object') {
            if (typeof resp.nb_visits === 'number') return resp.nb_visits;
            // sum object values
            let sum = 0;
            let found = false;
            for (const k of Object.keys(resp)) {
              const v = resp[k];
              if (v && typeof v.nb_visits === 'number') { sum += v.nb_visits; found = true; }
              else if (typeof v === 'number') { sum += v; found = true; }
              else if (typeof v === 'string' && /^\d+$/.test(v)) { sum += Number(v); found = true; }
            }
            if (found) return sum;
          }
          return null;
        }

        const totalParsed = extractTotalVisits(data);
        if (typeof console !== 'undefined' && console.debug) console.debug('Matomo total-visits parsed:', totalParsed);
        setTotal(totalParsed !== null ? totalParsed : 0);
      } catch (err) {
        setError(err.message || String(err));
      } finally {
        setLoading(false);
      }
    };

    fetchTotal();
  }, []);

  return (
    <div className={style.card}>
      <p className={style.metricLabel}>{title}</p>

      {loading && <p className={style.loading}>Loading total visits…</p>}

      {error && (
        <div className={style.error}>
          <p style={{ margin: 0 }}>Error loading Matomo data: {error}</p>
        </div>
      )}

      {!loading && !error && (
        <div className={style.row}>
          <div>
            <h3 className={style.metricValue}>{total !== null ? total : '—'}</h3>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardTotalVisits;
