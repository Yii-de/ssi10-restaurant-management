import React from 'react';

export const DashboardReportsPage: React.FC = () => {
  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-2xl font-bold text-slate-900">Aggregated Dashboard & Drill-down Reports</h2>
        <p className="text-sm text-slate-500">
          Module Owner: FE2 + BE2 — 5 KPIs, Peak Hours Bar Chart, Category Revenue Donut Chart, Grouped Summary Table with Drill-down & CSV/XML/JSON Export.
        </p>
      </header>
      <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm">
        <p className="text-sm text-slate-600">
          Connected Endpoints: <code>GET /api/reports/dashboard</code>, <code>GET /api/reports/drilldown</code>.
        </p>
      </div>
    </div>
  );
};
