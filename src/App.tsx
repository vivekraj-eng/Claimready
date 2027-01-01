import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Layout } from '@/components/Layout';
import { ClaimProvider } from '@/context/ClaimContext';
import { AboutPage } from '@/pages/AboutPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { NewClaimPage } from '@/pages/NewClaimPage';
import { PoliciesPage } from '@/pages/PoliciesPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { ReviewPage } from '@/pages/ReviewPage';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ClaimProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route
                path="/"
                element={
                  <ErrorBoundary routeName="Dashboard">
                    <DashboardPage />
                  </ErrorBoundary>
                }
              />
              <Route
                path="/new"
                element={
                  <ErrorBoundary routeName="New Claim">
                    <NewClaimPage />
                  </ErrorBoundary>
                }
              />
              <Route
                path="/review"
                element={
                  <ErrorBoundary routeName="Review">
                    <ReviewPage />
                  </ErrorBoundary>
                }
              />
              <Route
                path="/history"
                element={
                  <ErrorBoundary routeName="Claim History">
                    <HistoryPage />
                  </ErrorBoundary>
                }
              />
              <Route
                path="/policies"
                element={
                  <ErrorBoundary routeName="Policies">
                    <PoliciesPage />
                  </ErrorBoundary>
                }
              />
              <Route
                path="/reports"
                element={
                  <ErrorBoundary routeName="Reports">
                    <ReportsPage />
                  </ErrorBoundary>
                }
              />
              <Route
                path="/about"
                element={
                  <ErrorBoundary routeName="About">
                    <AboutPage />
                  </ErrorBoundary>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </ClaimProvider>
    </MotionConfig>
  );
}

export default App;
