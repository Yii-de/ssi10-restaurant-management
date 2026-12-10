import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { TablesReservationsPage } from './pages/TablesReservationsPage';
import { OrderPosPage } from './pages/OrderPosPage';
import { KitchenKdsPage } from './pages/KitchenKdsPage';
import { BillingPage } from './pages/BillingPage';
import { MenuXmlPage } from './pages/MenuXmlPage';
import { DashboardReportsPage } from './pages/DashboardReportsPage';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { ToastProvider } from './components/Toast';
import { getAllowedRoles, getDefaultRoute } from './config/routeAccess';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const RoleRoute: React.FC<{ path: string; children: React.ReactNode }> = ({ path, children }) => {
  const { hasRole } = useAuth();
  if (!hasRole(getAllowedRoles(path))) return <ForbiddenPage />;
  return <>{children}</>;
};

const DefaultRedirect: React.FC = () => {
  const { user } = useAuth();
  return <Navigate to={getDefaultRoute(user?.role)} replace />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route
                path="/tables-reservations"
                element={
                  <RoleRoute path="/tables-reservations">
                    <TablesReservationsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/pos-orders"
                element={
                  <RoleRoute path="/pos-orders">
                    <OrderPosPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/kitchen-kds"
                element={
                  <RoleRoute path="/kitchen-kds">
                    <KitchenKdsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/billing"
                element={
                  <RoleRoute path="/billing">
                    <BillingPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/menu-xml"
                element={
                  <RoleRoute path="/menu-xml">
                    <MenuXmlPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <RoleRoute path="/dashboard">
                    <DashboardReportsPage />
                  </RoleRoute>
                }
              />
              <Route path="*" element={<DefaultRedirect />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
};

export default App;
