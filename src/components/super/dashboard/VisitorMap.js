import React, { useEffect, useRef, useState } from 'react';
import style from './dashboard.module.css';

// Local testing constants (remove token for production)
const MATOMO_BASE = '//localhost:8080/';
const MATOMO_SITE_ID = '1';
const MATOMO_TOKEN = '5a35e9825ff392d6929b2ce6b5cb5db5';

function loadLeaflet() {
  return new Promise((resolve, reject) => {
    if (typeof window.L !== 'undefined') return resolve(window.L);

    // load CSS
    const cssHref = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    const jsSrc = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = cssHref;
    document.head.appendChild(link);

    const script = document.createElement('script');
    script.src = jsSrc;
    script.async = true;
    script.onload = () => {
      if (typeof window.L !== 'undefined') resolve(window.L);
      else reject(new Error('Leaflet failed to load'));
    };
    script.onerror = () => reject(new Error('Leaflet script load error'));
    document.body.appendChild(script);
  });
}

const VisitorMap = ({ height = 400 }) => {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('Loading visitor map…');

  useEffect(() => {
    let mounted = true;

    async function init() {
      try {
        const L = await loadLeaflet();

        // initialize map container
        if (!mapRef.current) return;
        mapInstance.current = L.map(mapRef.current, { zoomControl: true }).setView([20, 0], 2);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(mapInstance.current);

        // fetch recent visits
        const url = `${MATOMO_BASE}index.php`;
        const params = new URLSearchParams();
        params.append('module', 'API');
        params.append('method', 'Live.getLastVisitsDetails');
        params.append('idSite', MATOMO_SITE_ID);
        params.append('format', 'json');
        params.append('filter_limit', '2000');
        params.append('token_auth', MATOMO_TOKEN);

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: params.toString()
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        if (!Array.isArray(data) || data.length === 0) {
          setMessage('No recent visit details found in Matomo.');
          setLoading(false);
          return;
        }

        // try to locate lat/lng fields in objects
        const latFieldCandidates = ['location_lat', 'location_latitude', 'lat', 'latitude'];
        const lngFieldCandidates = ['location_lng', 'location_long', 'lng', 'longitude'];

        const markers = [];
        for (const v of data) {
          let lat = null;
          let lng = null;
          for (const f of latFieldCandidates) {
            if (v[f] !== undefined && v[f] !== null) { lat = Number(v[f]); break; }
          }
          for (const f of lngFieldCandidates) {
            if (v[f] !== undefined && v[f] !== null) { lng = Number(v[f]); break; }
          }

          if (!isNaN(lat) && !isNaN(lng)) {
            markers.push({ lat, lng, title: v.location_country || v.country || v.country_code || '' });
          }
        }

        if (markers.length > 0) {
          const group = L.featureGroup();
          markers.forEach(m => {
            const mk = L.marker([m.lat, m.lng]);
            if (m.title) mk.bindPopup(String(m.title));
            mk.addTo(group);
          });
          group.addTo(mapInstance.current);
          mapInstance.current.fitBounds(group.getBounds(), { padding: [40, 40] });
          setLoading(false);
          setMessage('');
          return;
        }

        // no lat/lng found — fall back to country aggregation
        // call UserCountry.getCountry to get country counts
        const cp = new URLSearchParams({
          module: 'API', method: 'UserCountry.getCountry', idSite: MATOMO_SITE_ID, period: 'day', date: 'today', format: 'json', token_auth: MATOMO_TOKEN
        });
        const cres = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: cp.toString() });
        if (!cres.ok) throw new Error(`HTTP ${cres.status}`);
        const countryData = await cres.json();

        if (!countryData || (Array.isArray(countryData) && countryData.length === 0)) {
          setMessage('No geolocation data available. Enable GeoIP in Matomo or ensure IPs are not anonymized.');
          setLoading(false);
          return;
        }

        // show a simple list of countries and counts as fallback
        const countryList = Object.keys(countryData).length ? countryData : (Array.isArray(countryData) ? countryData : []);
        const control = L.control({ position: 'topright' });
        control.onAdd = function () {
          const div = L.DomUtil.create('div', 'visitor-map-legend');
          div.style.background = 'rgba(255,255,255,0.9)';
          div.style.padding = '8px';
          div.style.maxHeight = '220px';
          div.style.overflow = 'auto';
          const title = document.createElement('div');
          title.style.fontWeight = '600';
          title.style.marginBottom = '6px';
          title.innerText = 'Country counts';
          div.appendChild(title);
          // if array, render items
          if (Array.isArray(countryList)) {
            countryList.slice(0, 25).forEach(it => {
              const row = document.createElement('div');
              row.innerText = `${it.label || it.country || it[0] || ''}: ${it.nb_visits || it.nb_hits || it[1] || 0}`;
              div.appendChild(row);
            });
          } else if (typeof countryList === 'object') {
            Object.keys(countryList).slice(0, 25).forEach(k => {
              const row = document.createElement('div');
              row.innerText = `${k}: ${countryList[k]}`;
              div.appendChild(row);
            });
          }
          return div;
        };
        control.addTo(mapInstance.current);

        setMessage('No lat/lng in visit details — showing country counts as fallback.');
        setLoading(false);
      } catch (err) {
        console.error('VisitorMap error', err);
        if (mounted) {
          setMessage('Error loading visitor map: ' + (err && err.message ? err.message : String(err)));
          setLoading(false);
        }
      }
    }

    init();

    return () => { mounted = false; if (mapInstance.current) mapInstance.current.remove(); };
  }, []);

  return (
    <div className={style.dashboard} style={{ marginTop: 12 }}>
      <div className={style.content}>
        <div className={`${style.card} ${style.cardWide}`} style={{ padding: 8 }}>
          <p className={style.metricLabel}>Visitor Map</p>
          <div style={{ height, width: '100%', marginTop: 8 }} ref={mapRef} />
          {loading && <p className={style.loading}>{message}</p>}
          {!loading && message && <p className={style.note}>{message}</p>}
        </div>
      </div>
    </div>
  );
};

export default VisitorMap;
