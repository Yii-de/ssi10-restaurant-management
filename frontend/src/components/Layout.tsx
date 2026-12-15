import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, BookOpen, ChefHat, Flame, LayoutGrid, LogOut, Menu, Receipt, UtensilsCrossed, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getAllowedRoles, getDefaultRoute } from '../config/routeAccess';
import { IconButton, cx } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
}

const ICON = 'h-4 w-4 shrink-0';

const NAV_ITEMS: NavItem[] = [
  { to: '/tables-reservations', label: 'Tables', icon: <LayoutGrid className={ICON} aria-hidden="true" /> },
  { to: '/pos-orders', label: 'POS', icon: <UtensilsCrossed className={ICON} aria-hidden="true" /> },
  { to: '/kitchen-kds', label: 'Kitchen', icon: <Flame className={ICON} aria-hidden="true" /> },
  { to: '/billing', label: 'Billing', icon: <Receipt className={ICON} aria-hidden="true" /> },
  { to: '/menu-xml', label: 'Menu & XML', icon: <BookOpen className={ICON} aria-hidden="true" /> },
  { to: '/dashboard', label: 'Dashboard', icon: <BarChart3 className={ICON} aria-hidden="true" /> },
];

const initialsOf = (name: string | undefined): string =>
  (name ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';

const BrandMark: React.FC = () => (
  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-input bg-brand text-white shadow-soft-sm">
    <ChefHat className="h-6 w-6" aria-hidden="true" />
  </span>
);

export const Layout: React.FC = () => {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  // Same filter as before: ROUTE_ACCESS stays the single source of truth.
  const items = NAV_ITEMS.filter((item) => hasRole(getAllowedRoles(item.to)));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Close the drawer after navigating.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Drawer: Esc closes it, Tab stays inside it, focus goes in on open and back to the button on close.
  useEffect(() => {
    if (!menuOpen) return;
    const toggle = toggleRef.current;
    const drawer = drawerRef.current;
    const focusable = () =>
      [...(drawer?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? [])];
    focusable()[0]?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        return;
      }
      if (e.key !== 'Tab') return;
      const nodes = [toggle, ...focusable()].filter((n): n is HTMLElement => !!n);
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      toggle?.focus();
    };
  }, [menuOpen]);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cx(
      'relative inline-flex items-center gap-2 py-2 text-sm font-semibold transition-colors duration-200',
      isActive ? 'text-brand' : 'text-ink-soft hover:text-ink',
    );

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="sticky top-0 z-40 border-b border-divider bg-cream">
        <div className="mx-auto flex h-[88px] max-w-[1280px] items-center justify-between gap-6 px-4 min-[768px]:px-6 min-[992px]:px-8 min-[1200px]:px-12">
          <Link to={getDefaultRoute(user?.role)} className="flex min-w-0 items-center gap-3 rounded-input">
            <BrandMark />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[17px] font-extrabold text-ink">SSI-10 Restaurant</span>
              <span className="hidden text-xs text-muted min-[480px]:block">Ordering & Service System</span>
            </span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-6 min-[992px]:flex min-[1200px]:gap-8">
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass}>
                {({ isActive }) => (
                  <>
                    {item.icon}
                    <span>{item.label}</span>
                    {isActive && <span aria-hidden="true" className="absolute -bottom-[19px] left-0 right-0 h-[3px] rounded-full bg-brand" />}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-3 min-[768px]:flex">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-sand-deep text-sm font-extrabold text-brand-dark"
              >
                {initialsOf(user?.fullName)}
              </span>
              <div className="leading-tight">
                <p className="text-sm font-bold text-ink">{user?.fullName}</p>
                <span className="mt-0.5 inline-block rounded-full bg-danger-tint px-2 py-0.5 text-[11px] font-bold text-brand-dark">
                  {user?.role}
                </span>
              </div>
            </div>
            <IconButton label="Sign Out" onClick={handleLogout} className="hidden min-[992px]:inline-flex">
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </IconButton>
            <IconButton
              ref={toggleRef}
              label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((o) => !o)}
              className="min-[992px]:hidden"
            >
              {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </IconButton>
          </div>
        </div>

        {menuOpen && (
          <div
            id="mobile-nav"
            ref={drawerRef}
            className="border-t border-divider bg-cream px-4 pb-5 pt-3 shadow-soft-md min-[768px]:px-6 min-[992px]:hidden"
          >
            <nav aria-label="Main (mobile)" className="mx-auto flex max-w-[1280px] flex-col gap-1">
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cx(
                      'flex items-center gap-3 rounded-input px-4 py-3 text-[15px] font-semibold transition-colors duration-200',
                      isActive ? 'bg-brand/8 text-brand' : 'text-ink-soft hover:bg-sand hover:text-ink',
                    )
                  }
                >
                  {item.icon}
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="mx-auto mt-3 flex max-w-[1280px] items-center justify-between gap-3 border-t border-divider pt-4">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-sand-deep text-sm font-extrabold text-brand-dark">
                  {initialsOf(user?.fullName)}
                </span>
                <div className="leading-tight">
                  <p className="text-sm font-bold text-ink">{user?.fullName}</p>
                  <span className="mt-0.5 inline-block rounded-full bg-danger-tint px-2 py-0.5 text-[11px] font-bold text-brand-dark">{user?.role}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-divider-strong bg-card px-5 text-sm font-bold text-ink hover:bg-sand cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 min-[768px]:px-6 min-[992px]:px-8 min-[1200px]:px-12 min-[1200px]:py-10">
        <Outlet />
      </main>

      <footer className="bg-footer text-cream">
        <div className="mx-auto grid max-w-[1280px] gap-8 px-4 py-10 min-[768px]:grid-cols-3 min-[768px]:px-6 min-[992px]:px-8 min-[1200px]:px-12">
          <div>
            <p className="text-lg font-extrabold">SSI-10 Restaurant</p>
            <p className="mt-2 max-w-xs text-sm text-cream/70">Restaurant Ordering and Service Management System: tables, orders, kitchen, billing, menu and reports.</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-cream/60">Screens for your role</p>
            <ul className="mt-3 space-y-2 text-sm">
              {items.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="text-cream/90 hover:text-white hover:underline">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-cream/60">Project</p>
            <p className="mt-3 text-sm text-cream/70">SSI-10 course project. Amounts are in Vietnamese dong (VND); a bill adds 5% service charge and 8% VAT.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
