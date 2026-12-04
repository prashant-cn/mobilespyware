import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import './styles/components.css';
import './styles/dashboard.css';
import { AuthProvider } from './services/AuthContext';
import { DialogProvider } from './services/DialogContext';
import { RouterProvider } from './services/RouterContext';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <DialogProvider>
        <RouterProvider>
          <App />
        </RouterProvider>
      </DialogProvider>
    </AuthProvider>
  </StrictMode>,
);
