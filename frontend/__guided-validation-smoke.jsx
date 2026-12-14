import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from './src/lib/auth.jsx';
import GuidedStorefrontSetup from './src/pages/app/GuidedStorefrontSetup.jsx';
import './src/index.css';

window.__storefrontState = {};
window.__published = false;
window.__saveMode = 'success';
window.__publishMode = 'success';

const business = {
  _id: 'business-1',
  name: '',
  slug: 'validation-test',
  category: '',
  businessType: 'product',
  phone: '',
  address: '',
  storePublished: false,
};

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

window.fetch = async (url, options = {}) => {
  const path = String(url).replace(/^.*\/api/, '');
  const method = options.method || 'GET';

  if (path === '/auth/me') {
    return jsonResponse({
      user: { _id: 'user-1', email: 'test@example.com' },
      businesses: [{ id: 'business-1', name: 'Validation test' }],
    });
  }

  if (path === '/businesses/current' && method === 'GET') {
    return jsonResponse({
      business: { ...business, storePublished: window.__published },
      permissions: ['business.update'],
      subscription: { state: 'active', plan: { features: [] } },
    });
  }

  if (path === '/businesses/current/storefront' && method === 'GET') {
    return jsonResponse({ storefront: window.__storefrontState });
  }

  if (path === '/businesses/current/storefront' && method === 'PUT') {
    if (window.__saveMode === 'network') throw new TypeError('network');
    if (window.__saveMode === 'backend') {
      return jsonResponse({ error: { message: 'Storefront rejected by server.' } }, 422);
    }
    const body = JSON.parse(options.body);
    window.__storefrontState = body;
    return jsonResponse({ storefront: body });
  }

  if (path === '/businesses/current/publish' && method === 'POST') {
    if (window.__publishMode === 'backend') {
      return jsonResponse({ error: { message: 'Publication rejected.' } }, 403);
    }
    const { publish } = JSON.parse(options.body);
    window.__published = publish;
    return jsonResponse({
      business: { ...business, storePublished: publish },
    });
  }

  return jsonResponse({ items: [], categories: [] });
};

localStorage.setItem('zuno_token', 'test-token');
localStorage.setItem('zuno_biz', 'business-1');

createRoot(document.getElementById('root')).render(
  <MemoryRouter>
    <AuthProvider>
      <GuidedStorefrontSetup />
    </AuthProvider>
  </MemoryRouter>
);
