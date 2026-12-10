import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getDefaultRoute } from '../config/routeAccess';

export const ForbiddenPage: React.FC = () => {
  const { user } = useAuth();
  return (
    <div className="max-w-md mx-auto mt-16 p-8 bg-white rounded-xl border border-slate-200 shadow-sm text-center">
      <ShieldAlert className="w-10 h-10 mx-auto text-amber-500" aria-hidden="true" />
      <h2 className="mt-4 text-2xl font-bold text-slate-900">403 — Access denied</h2>
      <p className="mt-2 text-sm text-slate-500">
        Your role ({user?.role ?? 'unknown'}) is not allowed to open this screen.
      </p>
      <Link
        to={getDefaultRoute(user?.role)}
        className="inline-block mt-6 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
      >
        Go to my home screen
      </Link>
    </div>
  );
};
