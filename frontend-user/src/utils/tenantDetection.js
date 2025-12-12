/**
 * Tenant Detection Utility
 * Detects tenant from URL (subdomain or custom domain)
 */

import { API_URL } from '../config/api';


/**
 * Extract subdomain from current hostname
 */
export const getSubdomain = () => {
  const hostname = window.location.hostname;
  
  // Handle localhost with subdomain (e.g., tenant.localhost:3001)
  if (hostname.includes('localhost')) {
    const parts = hostname.split('.');
    if (parts.length > 1 && parts[0] !== 'localhost') {
      return parts[0];
    }
    return null;
  }
  
  // Handle production domains (e.g., tenant.yoursaas.com)
  const parts = hostname.split('.');
  if (parts.length > 2) {
    // Return first part as subdomain
    return parts[0];
  }
  
  return null;
};

/**
 * Extract tenant identifier from URL path
 * Supports URLs like /shilpani/workshops -> returns 'shilpani'
 */
export const getTenantFromPath = () => {
  const pathname = window.location.pathname;
  const pathParts = pathname.split('/').filter(Boolean);
  
  // Check if first path segment could be a tenant identifier
  // Exclude common routes that shouldn't be mistaken for tenant names
  const excludedPaths = ['products', 'category', 'blog', 'workshops', 'about', 'contact', 'checkout', 'login', 'profile', 'orders'];
  
  if (pathParts.length > 0 && !excludedPaths.includes(pathParts[0])) {
    return pathParts[0];
  }
  
  return null;
};

/**
 * Get the base path for routing (includes tenant path if present)
 */
export const getBasePath = () => {
  const tenantPath = getTenantFromPath();
  return tenantPath ? `/${tenantPath}` : '';
};

/**
 * Get current hostname
 */
export const getHostname = () => {
  return window.location.hostname;
};

/**
 * Fetch tenant info from backend
 */
export const fetchTenantInfo = async () => {
  try {
    // Try to get tenant identifier from path first, then subdomain
    const tenantIdentifier = getTenantFromPath() || getSubdomain();
    
    // Use axios if available, otherwise use fetch
    const useAxios = typeof window !== 'undefined' && window.axios;
    
    if (useAxios) {
      const axios = window.axios;
      try {
        const response = await axios.get(`${API_URL}/api/public/tenant`, {
          headers: {
            'Host': window.location.hostname,
            ...(tenantIdentifier && { 'X-Tenant-Identifier': tenantIdentifier })
          }
        });
        return response.data.tenant;
      } catch (error) {
        if (error.response?.status === 404) {
          return null;
        }
        throw error;
      }
    } else {
      const response = await fetch(`${API_URL}/api/public/tenant`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Host': window.location.hostname,
          ...(tenantIdentifier && { 'X-Tenant-Identifier': tenantIdentifier })
        }
      });
      
      if (!response.ok) {
        if (response.status === 404) {
          // No tenant found - this is OK for default/fallback behavior
          return null;
        }
        throw new Error('Failed to fetch tenant info');
      }
      
      const data = await response.json();
      return data.tenant;
    }
  } catch (error) {
    console.error('Error fetching tenant info:', error);
    return null;
  }
};

/**
 * Initialize tenant context
 * This should be called when the app loads
 */
export const initializeTenant = async () => {
  const tenant = await fetchTenantInfo();
  
  if (tenant) {
    // Store tenant info in localStorage for quick access
    localStorage.setItem('tenant', JSON.stringify({
      id: tenant.id,
      name: tenant.name,
      subdomain: tenant.subdomain,
      customDomain: tenant.customDomain,
      frontendUrl: tenant.frontendUrl,
      status: tenant.status,
      plan: tenant.plan
    }));
    
    // Set tenant ID in axios default headers if using axios
    if (window.axios) {
      window.axios.defaults.headers.common['X-Tenant-Id'] = tenant.id;
    }
    
    return tenant;
  }
  
  // Clear tenant from localStorage if not found
  localStorage.removeItem('tenant');
  return null;
};

/**
 * Get tenant from localStorage (synchronous)
 */
export const getTenant = () => {
  try {
    const tenantStr = localStorage.getItem('tenant');
    if (tenantStr) {
      return JSON.parse(tenantStr);
    }
  } catch (error) {
    console.error('Error reading tenant from localStorage:', error);
  }
  return null;
};

/**
 * Check if current URL matches tenant's frontend URL
 */
export const isTenantUrl = (tenant) => {
  if (!tenant || !tenant.frontendUrl) {
    return false;
  }
  
  const currentUrl = window.location.origin;
  const tenantUrl = new URL(tenant.frontendUrl).origin;
  
  return currentUrl === tenantUrl;
};

