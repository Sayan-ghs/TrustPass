import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { RoleProvider } from './context/RoleContext';
import { AppRouter } from './router';

export default function App() {
  return (
    <AuthProvider>
      <RoleProvider>
        <AppRouter />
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
