import React from 'react';

export const MenuXmlPage: React.FC = () => {
  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-2xl font-bold text-slate-900">Menu Management & XML/XSD Exchange</h2>
        <p className="text-sm text-slate-500">
          Module Owner: FE2 + BE1/BE2 — Manage categories/dishes/price history and execute XSD-validated XML Bill Batch import/export.
        </p>
      </header>
      <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm">
        <p className="text-sm text-slate-600">
          Connected Endpoints: <code>GET|POST|PUT /api/menu/dishes</code>, <code>POST /api/xml/bills/import</code>, <code>GET /api/xml/bills/export</code>.
        </p>
      </div>
    </div>
  );
};
