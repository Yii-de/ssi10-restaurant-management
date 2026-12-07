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

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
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
            <Route path="/tables-reservations" element={<TablesReservationsPage />} />
            <Route path="/pos-orders" element={<OrderPosPage />} />
            <Route path="/kitchen-kds" element={<KitchenKdsPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="/menu-xml" element={<MenuXmlPage />} />
            <Route path="/dashboard" element={<DashboardReportsPage />} />
            <Route path="*" element={<Navigate to="/tables-reservations" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
