/**
 * MedFind Frontend Utilities
 * XSS-safe escaping, formatting, debouncing, and notifications.
 */
(function (global) {
  'use strict';

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRelativeTime(isoString) {
    if (!isoString) return 'Never';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Unknown';
    const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
    if (diffSeconds < 45) return 'Just now';
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  }

  function getFreshnessWarning(isoString) {
    if (!isoString) return null;
    const ms = Date.parse(isoString);
    if (Number.isNaN(ms)) return null;
    const diffHours = (Date.now() - ms) / (1000 * 3600);
    if (diffHours >= 72) {
      return { severe: true, text: 'Needs pharmacy verification (>72h since last update)' };
    }
    if (diffHours >= 24) {
      return { severe: false, text: 'Possibly outdated (>24h since last update)' };
    }
    return null;
  }

  function debounce(fn, waitMs = 200) {
    let timer = null;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), waitMs);
    };
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    const cls = type === 'success' ? 'toast-success' : (type === 'error' ? 'toast-error' : (type === 'alert' ? 'toast-alert' : ''));
    toast.className = `toast ${cls}`;
    const icon = type === 'success' ? '✅' : (type === 'error' ? '⚠️' : (type === 'alert' ? '🔔' : 'ℹ️'));
    toast.textContent = `${icon} ${message}`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 4500);
  }

  function statusLabel(status) {
    if (status === 'in_stock') return 'In Stock';
    if (status === 'low_stock') return 'Low Stock';
    return 'Out of Stock';
  }

  function directionsUrl(lat, lng, address) {
    if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
      return `https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lng)}#map=16/${encodeURIComponent(lat)}/${encodeURIComponent(lng)}`;
    }
    return `https://www.openstreetmap.org/search?query=${encodeURIComponent(address || '')}`;
  }

  function formatStars(rating) {
    const r = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    return '★'.repeat(r) + '☆'.repeat(5 - r);
  }

  function formatInr(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    return `₹${n % 1 === 0 ? n.toFixed(0) : n.toFixed(2)}`;
  }

  global.MedFindUtils = {
    escapeHtml,
    formatRelativeTime,
    getFreshnessWarning,
    debounce,
    showToast,
    statusLabel,
    directionsUrl,
    formatStars,
    formatInr
  };
})(window);
