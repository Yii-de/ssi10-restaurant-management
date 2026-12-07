import React from 'react';

export const BillingPage: React.FC = () => {
  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-2xl font-bold text-slate-900">Billing, Discounts & Settlement</h2>
        <p className="text-sm text-slate-500">
          Module Owner: FE2 + BE2 — Generate bill, apply promo code, record payment, and enforce Manager-only Authorised Reopen on paid bills.
        </p>
      </header>
      <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm">
        <p className="text-sm text-slate-600">
          Connected Endpoints: <code>POST /api/bills/generate/:orderId</code>, <code>PUT /api/bills/:id/apply-discount</code>, <code>POST /api/bills/:id/pay</code>, <code>POST /api/bills/:id/reopen</code>.
        </p>
      </div>
    </div>
  );
};
