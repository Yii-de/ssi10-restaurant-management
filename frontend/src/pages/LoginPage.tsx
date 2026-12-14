import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChefHat } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getDefaultRoute } from '../config/routeAccess';
import type { LoginResponse, UserRole } from '../types';
import { Button, CategoryChip, Eyebrow, Input, Notice, labelClass } from '../components/ui';

const DEMO_ACCOUNTS: { label: string; username: string; role: UserRole }[] = [
  { label: 'Admin', username: 'admin', role: 'Administrator' },
  { label: 'Manager', username: 'manager', role: 'RestaurantManager' },
  { label: 'Host', username: 'host', role: 'Host' },
  { label: 'Waiter', username: 'waiter', role: 'Waiter' },
  { label: 'Kitchen', username: 'kitchen', role: 'KitchenStaff' },
  { label: 'Cashier', username: 'cashier', role: 'Cashier' },
];

export const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('manager');
  const [password, setPassword] = useState('Demo@123');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { data } = await apiClient.post<LoginResponse>('/auth/login', {
        username,
        password,
      });
      login(data.token, data.user);
      navigate(getDefaultRoute(data.user.role));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Login failed. Verify backend API is running and seeded.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream p-4 min-[992px]:p-8">
      <div className="mx-auto grid min-h-[calc(100vh-2rem)] max-w-[1280px] gap-6 min-[992px]:min-h-[calc(100vh-4rem)] min-[992px]:grid-cols-[1.15fr_1fr] min-[992px]:gap-8">
        <section
          aria-label="SSI-10 Staff Portal"
          className="relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-panel p-8 text-white min-[992px]:p-12"
          style={{ backgroundImage: 'linear-gradient(110deg, var(--color-burgundy), var(--color-brand-dark), var(--color-brand))' }}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-input bg-white/15">
              <ChefHat className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-lg font-extrabold">SSI-10 Restaurant</span>
          </div>
          <div className="mt-8 min-[992px]:mt-0">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/70">Staff portal</p>
            <h1 className="mt-3 text-[28px] font-black leading-[0.98] min-[992px]:text-[52px]">
              SERVE. COOK.
              <br />
              DELIVER.
            </h1>
            <p className="mt-4 hidden max-w-md text-[15px] text-white/80 min-[992px]:block">
              One screen for every role on the floor: tables, orders, the kitchen, the till and the numbers behind them.
            </p>
          </div>
        </section>

        <section className="flex items-center justify-center">
          <div className="w-full max-w-md rounded-panel bg-card p-8 shadow-soft-md">
            <h2 className="text-2xl font-bold text-ink">Sign in</h2>
            <p className="mt-1 text-sm text-muted">Restaurant Ordering and Service Management System</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {error && <Notice tone="danger">{error}</Notice>}
              <div>
                <label htmlFor="login-username" className={`${labelClass} mb-1.5`}>
                  Username
                </label>
                <Input id="login-username" type="text" value={username} onChange={(e) => setUsername(e.target.value)} required />
              </div>
              <div>
                <label htmlFor="login-password" className={`${labelClass} mb-1.5`}>
                  Password
                </label>
                <Input id="login-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <Button type="submit" size="lg" loading={loading} className="w-full">
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <div className="mt-6 border-t border-divider pt-5">
              <Eyebrow className="mb-3">Quick Fill Demo Roles (Password: Demo@123)</Eyebrow>
              <div className="flex flex-wrap gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <CategoryChip
                    key={acc.username}
                    active={username === acc.username}
                    className="px-3.5 py-1.5 text-[13px]"
                    onClick={() => {
                      setUsername(acc.username);
                      setPassword('Demo@123');
                    }}
                  >
                    {acc.label}
                  </CategoryChip>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
