import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getDefaultRoute } from '../config/routeAccess';
import { Card, EmptyState } from '../components/ui';

export const ForbiddenPage: React.FC = () => {
  const { user } = useAuth();
  return (
    <Card variant="panel" className="mx-auto mt-10 max-w-md">
      <EmptyState
        icon={<ShieldAlert className="h-7 w-7" aria-hidden="true" />}
        title="403 — Access denied"
        description={`Your role (${user?.role ?? 'unknown'}) is not allowed to open this screen.`}
        action={
          <Link
            to={getDefaultRoute(user?.role)}
            className="inline-flex h-11 items-center justify-center rounded-full bg-brand px-6 text-sm font-bold text-white shadow-soft-sm transition-colors duration-200 hover:bg-brand-dark"
          >
            Go to my home screen
          </Link>
        }
      />
    </Card>
  );
};
