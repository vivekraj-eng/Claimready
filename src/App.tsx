import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Layout } from '@/components/Layout';
import { ClaimProvider } from '@/context/ClaimContext';
import { AboutPage } from '@/pages/AboutPage';
import { AuditTrailPage } from '@/pages/AuditTrailPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { EvidenceSplitPage } from '@/pages/EvidenceSplitPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { NewClaimPage } from '@/pages/NewClaimPage';
import { PoliciesPage } from '@/pages/PoliciesPage';
import { QuickFixPage } from '@/pages/QuickFixPage';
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
              <Route
                path="/quick-fix"
                element={
                  <ErrorBoundary routeName="Quick Fix">
                    <QuickFixPage />
                  </ErrorBoundary>
                }
              />
              <Route
                path="/evidence-split"
                element={
                  <ErrorBoundary routeName="Evidence Split">
                    <EvidenceSplitPage />
                  </ErrorBoundary>
                }
              />
              <Route
                path="/audit-trail"
                element={
                  <ErrorBoundary routeName="Audit Trail">
                    <AuditTrailPage />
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
