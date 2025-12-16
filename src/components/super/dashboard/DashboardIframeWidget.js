import React, { useEffect, useRef, useState } from 'react';
import style from './dashboard.module.css';

/**
 * Simple iframe widget wrapper. Use this to embed Matomo widget iframes
 * next to other cards. The iframe src is the same as the HTML you provided.
 */
const IFRAME_SRC = 'http://localhost:8080/index.php?forceView=1&viewDataTable=graphEvolution&module=Widgetize&action=iframe&disableLink=1&widget=1&moduleToWidgetize=VisitsSummary&actionToWidgetize=getEvolutionGraph&idSite=1&period=day&date=yesterday';

const DashboardIframeWidget = ({ height = 350, title = 'Embedded Widget' }) => {
  const containerRef = useRef(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [iframeVisible, setIframeVisible] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;
    if (shouldLoad) return; // already decided to load

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setShouldLoad(true);
            obs.disconnect();
          }
        });
      },
      { root: null, rootMargin: '200px', threshold: 0 }
    );

    obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, [shouldLoad]);

  return (
    <div className={style.dashboard} ref={containerRef}>
      <div className={style.content}>
        <div className={`${style.card} ${style.cardWide}`} style={{ padding: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p className={style.metricLabel} style={{ marginBottom: 8 }}>{title}</p>
            <div>
              <a
                className={style.linkAbsolute}
                href={IFRAME_SRC}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open widget
              </a>
            </div>
          </div>

          {!shouldLoad && (
            <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666' }}>
              <span>Loading widget…</span>
            </div>
          )}

          {shouldLoad && (
            <iframe
              title="matomo-widget"
              src={IFRAME_SRC}
              width="100%"
              height={height}
              frameBorder="0"
              scrolling="yes"
              style={{ borderRadius: 4 }}
              onLoad={() => setIframeVisible(true)}
            />
          )}

          <p style={{ fontSize: 12, color: '#666', marginTop: 8 }}>
            If the widget stays blank, make sure you are logged into Matomo at <code>http://localhost:8080</code> in this browser, or use the "Open widget in new tab" link.
          </p>
        </div>
      </div>
    </div>
  );
};

export default DashboardIframeWidget;
