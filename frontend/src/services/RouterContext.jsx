import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const RouterContext = createContext(null);

export const ROUTES = {
  OVERVIEW: '/overview',
  GALLERY: '/screenshots',
  KEYS: '/keys',
  DOCS: '/docs',
  ADMIN_USERS: '/admin/users',
  ADMIN_DEVICES: '/admin/devices',
  ADMIN_SCREENSHOTS: '/admin/screenshots',
  ADMIN_METRICS: '/admin/metrics',
  ADMIN_DOCS: '/admin/docs',
  LOGIN: '/login',
  REGISTER: '/register'
};

export const TAB_MAP = {
  toPath: (tabId) => {
    switch (tabId) {
      case 'overview': return '/overview';
      case 'gallery': return '/screenshots';
      case 'keys': return '/keys';
      case 'docs': return '/docs';
      case 'admin-users': return '/admin/users';
      case 'admin-devices': return '/admin/devices';
      case 'admin-screenshots': return '/admin/screenshots';
      case 'admin-overview': return '/admin/metrics';
      case 'admin-docs': return '/admin/docs';
      default: return '/overview';
    }
  },
  toTab: (path, isAdmin = false) => {
    const cleanPath = (path || '/').split('?')[0].replace(/\/+$/, '') || '/';
    if (isAdmin) {
      if (cleanPath === '/admin/devices') return 'admin-devices';
      if (cleanPath === '/admin/screenshots') return 'admin-screenshots';
      if (cleanPath === '/admin/metrics' || cleanPath === '/admin/overview') return 'admin-overview';
      if (cleanPath === '/admin/docs' || cleanPath === '/admin/snippets') return 'admin-docs';
      return 'admin-users'; // default tab for Super Admin
    } else {
      if (cleanPath === '/screenshots' || cleanPath === '/gallery') return 'gallery';
      if (cleanPath === '/keys' || cleanPath === '/api-keys') return 'keys';
      if (cleanPath === '/docs' || cleanPath === '/api-docs' || cleanPath === '/snippets') return 'docs';
      return 'overview'; // default tab for normal user
    }
  }
};

export function getDocumentTitle(tabId, isAdmin = false, currentPath = '') {
  if (currentPath === '/login') return 'KiddoCare - Sign In';
  if (currentPath === '/register') return 'KiddoCare - Create Account';

  if (isAdmin) {
    switch (tabId) {
      case 'admin-users': return 'KiddoCare Admin - Parents & Pairing Keys';
      case 'admin-devices': return 'KiddoCare Admin - Family Devices';
      case 'admin-screenshots': return 'KiddoCare Admin - Global Activity';
      case 'admin-overview': return 'KiddoCare Admin - Platform Metrics';
      case 'admin-docs': return 'KiddoCare Admin - API Reference & Docs';
      default: return 'KiddoCare Admin';
    }
  } else {
    switch (tabId) {
      case 'overview': return 'KiddoCare - Family Overview & Storage';
      case 'gallery': return 'KiddoCare - Child Devices & Screenshots Library';
      case 'keys': return 'KiddoCare - Device Pairing & API Key Access';
      case 'docs': return 'KiddoCare - Companion App API Docs';
      default: return 'KiddoCare - Parenting & Family Safety';
    }
  }
}

export function RouterProvider({ children }) {
  const [currentPath, setCurrentPath] = useState(
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [currentSearch, setCurrentSearch] = useState(
    typeof window !== 'undefined' ? window.location.search : ''
  );

  const navigate = useCallback((to, { replace = false } = {}) => {
    if (typeof window === 'undefined') return;

    let targetPath = to;
    let targetSearch = '';
    const qIndex = to.indexOf('?');
    if (qIndex !== -1) {
      targetPath = to.substring(0, qIndex);
      targetSearch = to.substring(qIndex);
    }

    const fullUrl = targetPath + targetSearch;
    const currentFullUrl = window.location.pathname + window.location.search;

    if (replace) {
      window.history.replaceState(null, '', fullUrl);
    } else if (currentFullUrl !== fullUrl) {
      window.history.pushState(null, '', fullUrl);
    }

    setCurrentPath(targetPath);
    setCurrentSearch(targetSearch);

    if (typeof document !== 'undefined') {
      const isAdminRoute = targetPath.startsWith('/admin');
      const tab = TAB_MAP.toTab(targetPath, isAdminRoute);
      document.title = getDocumentTitle(tab, isAdminRoute, targetPath);
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const p = window.location.pathname;
      const isAdminRoute = p.startsWith('/admin');
      const tab = TAB_MAP.toTab(p, isAdminRoute);
      document.title = getDocumentTitle(tab, isAdminRoute, p);
    }

    const handlePopState = () => {
      const p = window.location.pathname;
      setCurrentPath(p);
      setCurrentSearch(window.location.search);
      if (typeof document !== 'undefined') {
        const isAdminRoute = p.startsWith('/admin');
        const tab = TAB_MAP.toTab(p, isAdminRoute);
        document.title = getDocumentTitle(tab, isAdminRoute, p);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const searchParams = new URLSearchParams(currentSearch);

  return (
    <RouterContext.Provider value={{ currentPath, currentSearch, searchParams, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  const context = useContext(RouterContext);
  if (!context) {
    throw new Error('useRouter must be used within a RouterProvider');
  }
  return context;
}
