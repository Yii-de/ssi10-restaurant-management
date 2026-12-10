import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getDefaultRoute } from '../config/routeAccess';
import type { LoginResponse, UserRole } from '../types';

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
    <div className="min-h-screen flex items-center justify-center bg-slate-900 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8">
        <h1 className="text-2xl font-bold text-slate-900">SSI-10 Staff Portal</h1>
        <p className="text-sm text-slate-500 mt-1">
          Restaurant Ordering and Service Management System
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">
              {error}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold rounded-lg transition cursor-pointer"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Quick Fill Demo Roles (Password: Demo@123)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.username}
                type="button"
                onClick={() => {
                  setUsername(acc.username);
                  setPassword('Demo@123');
                }}
                className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 hover:bg-amber-50 hover:border-amber-400 transition cursor-pointer"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
