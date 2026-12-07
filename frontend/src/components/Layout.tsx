import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  UtensilsCrossed,
  ChefHat,
  Receipt,
  FileCode2,
  BarChart3,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/tables-reservations',
    label: 'Tables & Reservations',
    icon: <LayoutGrid className="w-4 h-4" />,
    roles: ['Administrator', 'RestaurantManager', 'Host', 'Waiter', 'Cashier'],
  },
  {
    to: '/pos-orders',
    label: 'Table Ordering (POS)',
    icon: <UtensilsCrossed className="w-4 h-4" />,
    roles: ['Administrator', 'RestaurantManager', 'Waiter', 'Cashier'],
  },
  {
    to: '/kitchen-kds',
    label: 'Kitchen Display (KDS)',
    icon: <ChefHat className="w-4 h-4" />,
    roles: ['Administrator', 'RestaurantManager', 'KitchenStaff', 'Waiter'],
  },
  {
    to: '/billing',
    label: 'Billing & Cashier',
    icon: <Receipt className="w-4 h-4" />,
    roles: ['Administrator', 'RestaurantManager', 'Cashier', 'Waiter'],
  },
  {
    to: '/menu-xml',
    label: 'Menu & XML Exchange',
    icon: <FileCode2 className="w-4 h-4" />,
    roles: ['Administrator', 'RestaurantManager', 'KitchenStaff', 'Cashier'],
  },
  {
    to: '/dashboard',
    label: 'Dashboard & Reports',
    icon: <BarChart3 className="w-4 h-4" />,
    roles: ['Administrator', 'RestaurantManager', 'Cashier'],
  },
];

export const Layout: React.FC = () => {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col justify-between">
        <div>
          <div className="p-5 border-b border-slate-800">
            <h1 className="text-lg font-bold tracking-tight">SSI-10 Restaurant</h1>
            <p className="text-xs text-slate-400 mt-1">Ordering & Service System</p>
          </div>
          <nav className="p-3 space-y-1">
            {NAV_ITEMS.filter((item) => hasRole(item.roles)).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                    isActive
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800">
          <div className="mb-3">
            <p className="text-sm font-semibold">{user?.fullName}</p>
            <span className="inline-block mt-1 px-2 py-0.5 text-xs rounded bg-slate-800 text-amber-400">
              {user?.role}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-red-600 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
};
