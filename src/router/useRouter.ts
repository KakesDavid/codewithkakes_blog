import { useState, useEffect } from 'react';

export type AppRoute =
  | 'home'
  | 'article'
  | 'category'
  | 'search'
  | 'about'
  | 'admin-login'
  | 'admin-dashboard'
  | 'admin-articles'
  | 'admin-new'
  | 'admin-edit'
  | 'admin-categories'
  | 'admin-subscribers'
  | 'admin-settings'
  | 'admin-ads';

export interface RouteMatch {
  path: string;
  route: AppRoute;
  params: Record<string, string>;
  searchParams: URLSearchParams;
}

export function parseRoute(pathname: string, search: string): RouteMatch {
  const searchParams = new URLSearchParams(search);
  const cleanPath = pathname.replace(/\/+$/, '') || '/';

  // Public Article page: /blog/:slug
  const blogMatch = cleanPath.match(/^\/blog\/([^/]+)$/);
  if (blogMatch) {
    return {
      path: cleanPath,
      route: 'article',
      params: { slug: decodeURIComponent(blogMatch[1]) },
      searchParams,
    };
  }

  // Public Category page: /category/:slug
  const categoryMatch = cleanPath.match(/^\/category\/([^/]+)$/);
  if (categoryMatch) {
    return {
      path: cleanPath,
      route: 'category',
      params: { slug: decodeURIComponent(categoryMatch[1]) },
      searchParams,
    };
  }

  // Public Search page: /search
  if (cleanPath === '/search') {
    return {
      path: cleanPath,
      route: 'search',
      params: {},
      searchParams,
    };
  }

  // Public About / author page: /about (also /author)
  if (cleanPath === '/about' || cleanPath === '/author' || cleanPath === '/author/kakes-david') {
    return { path: '/about', route: 'about', params: {}, searchParams };
  }

  // Dedicated Admin Routes (Protected Area)
  if (cleanPath === '/admin/login') {
    return { path: cleanPath, route: 'admin-login', params: {}, searchParams };
  }
  if (cleanPath === '/admin/articles/new' || cleanPath === '/admin/new') {
    return { path: cleanPath, route: 'admin-new', params: {}, searchParams };
  }
  const adminEditMatch = cleanPath.match(/^\/admin\/(?:articles\/)?(?:edit\/|([^\/]+)\/edit$)(.*)/);
  if (adminEditMatch) {
    const id = cleanPath.split('/')[3] || cleanPath.split('/')[2];
    return {
      path: cleanPath,
      route: 'admin-edit',
      params: { id: decodeURIComponent(id) },
      searchParams,
    };
  }
  if (cleanPath === '/admin/articles') {
    return { path: cleanPath, route: 'admin-articles', params: {}, searchParams };
  }
  if (cleanPath === '/admin/categories') {
    return { path: cleanPath, route: 'admin-categories', params: {}, searchParams };
  }
  if (cleanPath === '/admin/subscribers') {
    return { path: cleanPath, route: 'admin-subscribers', params: {}, searchParams };
  }
  if (cleanPath === '/admin/settings') {
    return { path: cleanPath, route: 'admin-settings', params: {}, searchParams };
  }
  if (cleanPath === '/admin/ads') {
    return { path: cleanPath, route: 'admin-ads', params: {}, searchParams };
  }
  if (cleanPath === '/admin/dashboard' || cleanPath === '/admin') {
    return { path: cleanPath, route: 'admin-dashboard', params: {}, searchParams };
  }

  // Default: Homepage
  return {
    path: '/',
    route: 'home',
    params: {},
    searchParams,
  };
}

export function useRouter() {
  const [routeState, setRouteState] = useState<RouteMatch>(() =>
    parseRoute(
      typeof window !== 'undefined' ? window.location.pathname : '/',
      typeof window !== 'undefined' ? window.location.search : ''
    )
  );

  useEffect(() => {
    const handlePopState = () => {
      setRouteState(parseRoute(window.location.pathname, window.location.search));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (to: string) => {
    window.history.pushState({}, '', to);
    setRouteState(parseRoute(window.location.pathname, window.location.search));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return { ...routeState, navigate };
}
