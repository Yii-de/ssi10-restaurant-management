import React from 'react';

export const OrderPosPage: React.FC = () => {
  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-2xl font-bold text-slate-900">Table Ordering (POS)</h2>
        <p className="text-sm text-slate-500">
          Module Owner: FE1 + BE2 — Select available dishes, enforce positive quantities, snapshot prices, and dispatch Kitchen Tickets.
        </p>
      </header>
      <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm">
        <p className="text-sm text-slate-600">
          Connected Endpoints: <code>GET /api/orders/:id</code>, <code>POST /api/orders/:id/lines</code>, <code>POST /api/orders/:id/send-to-kitchen</code>.
        </p>
      </div>
    </div>
  );
};
