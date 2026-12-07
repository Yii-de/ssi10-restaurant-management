import React from 'react';

export const TablesReservationsPage: React.FC = () => {
  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-2xl font-bold text-slate-900">Floor Plan & Reservations</h2>
        <p className="text-sm text-slate-500">
          Module Owner: FE1 + BE1 — Manage dining areas, table states, 120-min conflict-free reservations, and 90-min walk-in guard.
        </p>
      </header>
      <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm">
        <p className="text-sm text-slate-600">
          Connected Endpoints: <code>GET /api/areas</code>, <code>GET /api/tables</code>, <code>GET|POST /api/reservations</code>, <code>POST /api/orders/open-table</code>.
        </p>
      </div>
    </div>
  );
};
