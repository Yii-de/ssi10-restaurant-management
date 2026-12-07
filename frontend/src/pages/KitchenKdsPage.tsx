import React from 'react';

export const KitchenKdsPage: React.FC = () => {
  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-2xl font-bold text-slate-900">Kitchen Display System (KDS)</h2>
        <p className="text-sm text-slate-500">
          Module Owner: FE1 + BE2 — Auto-poll tickets every 8s and enforce Queued → Preparing → Ready → Served transitions.
        </p>
      </header>
      <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm">
        <p className="text-sm text-slate-600">
          Connected Endpoints: <code>GET /api/kitchen-tickets</code>, <code>PATCH /api/kitchen-tickets/:id/status</code>.
        </p>
      </div>
    </div>
  );
};
