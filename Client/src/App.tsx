import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { RoleProvider } from './context/RoleContext';
import { useApiLoading } from './lib/useApiLoading';
import { AppRouter } from './router';

function ApiLoadingStatus() {
  const isLoading = useApiLoading();
  return (
    <span className="sr-only" role="status" aria-live="polite">
      {isLoading ? 'Loading data' : ''}
    </span>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <RoleProvider>
        <AppRouter />
        <ApiLoadingStatus />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3200,
            style: {
              background: '#111215',
              color: '#FFFFFF',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: '14px',
              fontSize: '13px',
            },
          }}
        />
      </RoleProvider>
    </AuthProvider>
  );
}
