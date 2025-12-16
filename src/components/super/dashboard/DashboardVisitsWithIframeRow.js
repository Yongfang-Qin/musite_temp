import React from 'react';
import style from './dashboard.module.css';
import DashboardTracking from './DashboardTracking';
import DashboardIframeWidget from './DashboardIframeWidget';

/**
 * Render the Visits-in-last-24h widget next to the provided iframe widget.
 * Use this component where you want those two side-by-side.
 */
const DashboardVisitsWithIframeRow = () => {
  return (
    <div className={style.widgetsRow}>
      <DashboardTracking />
      <DashboardIframeWidget title="Visits evolution (yesterday)" />
    </div>
  );
};

export default DashboardVisitsWithIframeRow;
