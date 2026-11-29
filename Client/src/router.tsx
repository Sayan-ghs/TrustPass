import React, { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import type { UserRole } from './types';
import { Landing } from './pages/Landing';
import { SignIn } from './pages/SignIn';
import { Register } from './pages/Register';
import { StudentSignIn } from './pages/StudentSignIn';
import { StudentRegister } from './pages/StudentRegister';
import { OrganizerSignIn } from './pages/OrganizerSignIn';
import { OrganizerRegister } from './pages/OrganizerRegister';
import { DigilockerMockConsent } from './pages/DigilockerMockConsent';
import { NotFound } from './pages/NotFound';

const StudentApp = React.lazy(() =>
  import('./student/StudentApp').then((m) => ({ default: m.StudentApp }))
);
const OrganizerApp = React.lazy(() =>
  import('./organizer/OrganizerApp').then((m) => ({ default: m.OrganizerApp }))
);
const VaultPage = React.lazy(() =>
  import('./pages/VaultPage').then((m) => ({ default: m.VaultPage }))
);

function RouteFallback() {
  return (
    <div className="min-h-screen bg-ink text-white flex items-center justify-center font-mono text-xs uppercase tracking-widest text-mute">
      Loading TrustPass workspace…
    </div>
  );
}

function ProtectedRoute({
  allowedRoles,
  signInPath,
  children,
}: {
  allowedRoles: UserRole[];
  signInPath: string;
  children: React.ReactNode;
}) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to={signInPath} replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    const fallback = user.role === 'candidate' ? '/student' : '/organizer';
    return <Navigate to={fallback} replace />;
  }
  return <>{children}</>;
}

/**
 * Application router covering Landing (/), Auth (/signin, /register, role-specific routes),
 * Protected Student App (/student), Protected Organizer Console (/organizer), and 404 (*).
 */
export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/register" element={<Register />} />
          <Route path="/student/signin" element={<StudentSignIn />} />
          <Route path="/student/register" element={<StudentRegister />} />
          <Route path="/organizer/signin" element={<OrganizerSignIn />} />
          <Route path="/organizer/register" element={<OrganizerRegister />} />
          <Route path="/digilocker/mock-consent" element={<DigilockerMockConsent />} />
          <Route
            path="/student"
            element={
              <ProtectedRoute allowedRoles={['candidate']} signInPath="/student/signin">
                <StudentApp />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vault"
            element={
              <ProtectedRoute allowedRoles={['candidate']} signInPath="/student/signin">
                <VaultPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/organizer"
            element={
              <ProtectedRoute allowedRoles={['verifier', 'admin']} signInPath="/organizer/signin">
                <OrganizerApp />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};
