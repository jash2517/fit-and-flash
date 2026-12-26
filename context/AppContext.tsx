'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { INITIAL_PRODUCTS } from '@/data/initialProducts';
import {
  Product,
  StockLock,
  Order,
  ReturnRequest,
  LiveEvent,
  UserProfile,
  UserRole,
  PaymentMethod,
  FitDimensions,
  FitCalculationResult,
} from '@/types';
import { DEMO_USERS } from '@/data/initialProducts';
import { calculateFitEstimate } from '@/lib/domain/fitCalculator';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'warn' | 'error' | 'info';
}

export interface MerchantStats {
  activeLocksCount: number;
  totalRevenue: number;
  conversionRate: number | null;
  simulatorOrdersCount?: number;
  vaultItemsCount: number;
  soldOutCount: number;
}

interface AppContextType {
  // User & Auth
  user: UserProfile;
  isAuthenticated: boolean;
  googleConfigured: boolean;
  switchUserRole: (role: UserRole) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (name: string, email: string, password: string, hub: string) => Promise<boolean>;
  logout: () => Promise<void>;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;

  // Products
  products: Product[];
  isLoadingProducts: boolean;
  refreshCatalog: () => Promise<void>;
  updateProductStock: (productId: string, newStock: number) => Promise<void>;
  resetDemoInventory: () => Promise<void>;
  triggerFlashDrop: (productId: string, minutes: number) => Promise<void>;
  addNewProduct: (product: Omit<Product, 'id'>) => Promise<void>;
  joinWaitlist: (productId: string, size?: string) => Promise<void>;

  // 10-Min Atomic Stock Locks
  activeLock: StockLock | null;
  lockStock: (product: Product, size: string) => Promise<{ success: boolean; message: string }>;
  releaseLock: (lockId: string, reason?: string) => Promise<void>;

  // Checkout & Orders
  orders: Order[];
  isCheckoutOpen: boolean;
  setIsCheckoutOpen: (open: boolean) => void;
  checkoutProduct: { product: Product; size: string } | null;
  setCheckoutProduct: (data: { product: Product; size: string } | null) => void;
  completeCheckout: (method: PaymentMethod, details: string) => Promise<Order | null>;
  deliverOrderDemo: (orderId: string) => Promise<void>;
  latestOrder: Order | null;
  setLatestOrder: (order: Order | null) => void;

  // WhatsApp Drawer
  isWhatsAppOpen: boolean;
  setIsWhatsAppOpen: (open: boolean) => void;

  // 3D Fit Studio
  isFitStudioOpen: boolean;
  setIsFitStudioOpen: (open: boolean) => void;
  selectedFitProduct: Product | null;
  openFitStudio: (product: Product) => void;
  userDimensions: FitDimensions;
  setUserDimensions: React.Dispatch<React.SetStateAction<FitDimensions>>;
  calculateFitMatch: (product: Product, size: string, dimensions: FitDimensions) => FitCalculationResult;

  // Returns & Local Vault
  returns: ReturnRequest[];
  isReturnModalOpen: boolean;
  setIsReturnModalOpen: (open: boolean) => void;
  orderToReturn: Order | null;
  openReturnModal: (order: Order) => void;
  submitReturnScan: (orderId: string, rfidTag: string) => Promise<boolean>;
  merchantApproveReturn: (returnId: string) => Promise<void>;

  // Merchant Ops & Traffic Simulator
  trafficSimulatorRunning: boolean;
  toggleTrafficSimulator: () => void;
  events: LiveEvent[];
  clearEvents: () => void;
  stats: MerchantStats;
  refreshMerchantMetrics: () => Promise<void>;

  // Toast notifications
  toasts: Toast[];
  addToast: (message: string, type?: Toast['type']) => void;
  removeToast: (id: string) => void;

  // Navigation / active tab helper
  activeSection: string;
  setActiveSection: (sec: string) => void;
}

const AppContext = createContext<AppContextType | null>(null);

const DEFAULT_DIMENSIONS: FitDimensions = {
  chest: 100,
  waist: 82,
  height: 176,
  footLength: 27.0,
  footWidth: 10.0,
  archHeight: 3.2,
};

function mapServerUserToProfile(u: {
  name: string;
  email: string;
  role: string;
  demoPersona?: string | null;
  location: string;
  hub: string;
}): UserProfile {
  const mappedRole: UserRole =
    u.role === 'MERCHANT'
      ? 'merchant'
      : u.demoPersona === 'shopper-b'
      ? 'shopper-b'
      : 'shopper-a';

  return {
    role: mappedRole,
    name: u.name,
    email: u.email,
    phone: 'Session Verified',
    avatar: '',
    location: u.location,
    hub: u.hub,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile>(DEMO_USERS['shopper-a']);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [activeLock, setActiveLock] = useState<StockLock | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [stats, setStats] = useState<MerchantStats>({
    activeLocksCount: 0,
    totalRevenue: 0,
    conversionRate: null,
    simulatorOrdersCount: 0,
    vaultItemsCount: 0,
    soldOutCount: 0,
  });

  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutProduct, setCheckoutProduct] = useState<{ product: Product; size: string } | null>(null);
  const [latestOrder, setLatestOrder] = useState<Order | null>(null);
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);

  const [isFitStudioOpen, setIsFitStudioOpen] = useState(false);
  const [selectedFitProduct, setSelectedFitProduct] = useState<Product | null>(null);
  const [userDimensions, setUserDimensions] = useState<FitDimensions>(DEFAULT_DIMENSIONS);

  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [orderToReturn, setOrderToReturn] = useState<Order | null>(null);

  const [trafficSimulatorRunning, setTrafficSimulatorRunning] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [activeSection, setActiveSection] = useState<string>('storefront');

  const lockInFlightRef = useRef(false);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message: string, type: Toast['type'] = 'info') => {
      const id = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => removeToast(id), 4500);
    },
    [removeToast]
  );

  const refreshCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/products', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch {
      // Keep current list on transient network error
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  const refreshReservationAndOrders = useCallback(async () => {
    try {
      const [lockRes, ordersRes] = await Promise.all([
        fetch('/api/reservations', { cache: 'no-store' }),
        fetch('/api/orders', { cache: 'no-store' }),
      ]);

      if (lockRes.ok) {
        const lockData = await lockRes.json();
        setActiveLock(lockData.activeLock ?? null);
        if (lockData.activeLock) {
          setProducts((prev) => {
            const matched = prev.find((p) => p.id === lockData.activeLock.productId);
            if (matched) {
              setCheckoutProduct({ product: matched, size: lockData.activeLock.size });
            }
            return prev;
          });
        }
      }

      if (ordersRes.ok) {
        const ordersData = await ordersRes.json();
        if (Array.isArray(ordersData.orders)) {
          setOrders(ordersData.orders);
        }
      }
    } catch {
      // Ignore transient errors
    }
  }, []);

  const refreshMerchantMetrics = useCallback(async () => {
    try {
      const res = await fetch('/api/merchant/metrics', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.stats) setStats(data.stats);
      if (Array.isArray(data.returns)) setReturns(data.returns);
      if (Array.isArray(data.events)) setEvents(data.events);
    } catch {
      // Ignore
    }
  }, []);

  // Bootstrap session + initial catalog from server
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const sessionRes = await fetch('/api/auth/session', { cache: 'no-store' });
        const sessionData = await sessionRes.json();
        if (cancelled) return;

        setGoogleConfigured(Boolean(sessionData.googleConfigured));

        if (sessionData.user) {
          const profile = mapServerUserToProfile(sessionData.user);
          setUser(profile);
          setIsAuthenticated(true);
        } else {
          // Auto-initialize default demo shopper session cookie for frictionless first-visit UX
          const demoRes = await fetch('/api/auth/session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ demoPersona: 'shopper-a' }),
          });
          if (demoRes.ok) {
            const demoData = await demoRes.json();
            if (demoData.user && !cancelled) {
              setUser(mapServerUserToProfile(demoData.user));
              setIsAuthenticated(true);
            }
          }
        }

        await refreshCatalog();
        await refreshReservationAndOrders();
      } catch {
        setIsLoadingProducts(false);
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [refreshCatalog, refreshReservationAndOrders]);

  // Load merchant telemetry whenever user enters merchant role/section
  useEffect(() => {
    if (user.role === 'merchant') {
      refreshMerchantMetrics();
    }
  }, [user.role, activeSection, refreshMerchantMetrics]);

  // Real HTTP Traffic Simulator loop (Merchant only)
  useEffect(() => {
    if (!trafficSimulatorRunning || user.role !== 'merchant') return;

    const timer = setInterval(async () => {
      try {
        await fetch('/api/merchant/simulator', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ burstSize: 3 }),
        });
        await Promise.all([refreshCatalog(), refreshMerchantMetrics()]);
      } catch {
        // Ignore transient network errors during sim
      }
    }, 3500);

    return () => clearInterval(timer);
  }, [trafficSimulatorRunning, user.role, refreshCatalog, refreshMerchantMetrics]);

  const switchUserRole = useCallback(
    async (role: UserRole) => {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demoPersona: role }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast(data?.error?.message || 'Failed to switch account.', 'error');
        return;
      }

      const profile = mapServerUserToProfile(data.user);
      setUser(profile);
      setIsAuthenticated(true);
      setActiveLock(null);
      setCheckoutProduct(null);
      setIsCheckoutOpen(false);
      setUserDimensions(DEFAULT_DIMENSIONS);
      setActiveSection(role === 'merchant' ? 'merchant' : 'storefront');
      addToast(`Signed in as ${profile.name}`, 'info');

      await Promise.all([refreshCatalog(), refreshReservationAndOrders()]);
      if (role === 'merchant') {
        await refreshMerchantMetrics();
      }
    },
    [addToast, refreshCatalog, refreshReservationAndOrders, refreshMerchantMetrics]
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast(data?.error?.message || 'Invalid credentials.', 'error');
        return false;
      }

      const profile = mapServerUserToProfile(data.user);
      setUser(profile);
      setIsAuthenticated(true);
      setActiveLock(null);
      setCheckoutProduct(null);
      setIsCheckoutOpen(false);
      setActiveSection(profile.role === 'merchant' ? 'merchant' : 'storefront');
      addToast(`Welcome back, ${profile.name}!`, 'success');
      await Promise.all([refreshCatalog(), refreshReservationAndOrders()]);
      return true;
    },
    [addToast, refreshCatalog, refreshReservationAndOrders]
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string, hub: string): Promise<boolean> => {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, hub }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast(data?.error?.message || 'Registration failed.', 'error');
        return false;
      }

      const profile = mapServerUserToProfile(data.user);
      setUser(profile);
      setIsAuthenticated(true);
      setActiveLock(null);
      setCheckoutProduct(null);
      setIsCheckoutOpen(false);
      addToast(`Account created for ${profile.name}!`, 'success');
      await Promise.all([refreshCatalog(), refreshReservationAndOrders()]);
      return true;
    },
    [addToast, refreshCatalog, refreshReservationAndOrders]
  );

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setIsAuthenticated(false);
    setActiveLock(null);
    setOrders([]);
    setCheckoutProduct(null);
    setIsCheckoutOpen(false);
    setTrafficSimulatorRunning(false);
    addToast('Signed out.', 'info');
  }, [addToast]);

  const lockStock = useCallback(
    async (product: Product, size: string): Promise<{ success: boolean; message: string }> => {
      if (lockInFlightRef.current) {
        return { success: false, message: 'Lock request already in progress.' };
      }
      lockInFlightRef.current = true;
      try {
        const idempotencyKey =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? `lock-${crypto.randomUUID()}`
            : `lock-${Date.now()}`;

        const res = await fetch('/api/reservations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId: product.id, size, idempotencyKey }),
        });
        const data = await res.json();

        if (!res.ok) {
          const msg = data?.error?.message || 'Could not reserve stock.';
          addToast(msg, 'error');
          await refreshCatalog();
          return { success: false, message: msg };
        }

        setActiveLock(data.reservation);
        setCheckoutProduct({ product, size });
        setIsCheckoutOpen(true);
        addToast(`Locked ${product.title} (${size}) for 10 minutes!`, 'success');
        await refreshCatalog();
        return { success: true, message: 'Stock locked for 10 minutes' };
      } catch {
        addToast('Network error while locking stock.', 'error');
        return { success: false, message: 'Network error' };
      } finally {
        lockInFlightRef.current = false;
      }
    },
    [addToast, refreshCatalog]
  );

  const releaseLock = useCallback(
    async (lockId: string, reason = 'Released by shopper') => {
      try {
        const res = await fetch(`/api/reservations/${lockId}/cancel`, { method: 'POST' });
        if (res.ok) {
          setActiveLock(null);
          setCheckoutProduct(null);
          setIsCheckoutOpen(false);
          addToast(reason, 'info');
          await refreshCatalog();
        }
      } catch {
        addToast('Could not release reservation.', 'error');
      }
    },
    [addToast, refreshCatalog]
  );

  const completeCheckout = useCallback(
    async (method: PaymentMethod, details: string): Promise<Order | null> => {
      if (!activeLock) {
        addToast('A valid 10-minute stock lock is required to checkout.', 'error');
        return null;
      }

      try {
        const res = await fetch(`/api/reservations/${activeLock.id}/checkout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            method,
            paymentDetails: details,
            idempotencyKey: `chk-${activeLock.id}`,
          }),
        });
        const data = await res.json();

        if (!res.ok) {
          addToast(data?.error?.message || 'Checkout failed.', 'error');
          await Promise.all([refreshCatalog(), refreshReservationAndOrders()]);
          return null;
        }

        const order: Order = data.order;
        setActiveLock(null);
        setCheckoutProduct(null);
        setIsCheckoutOpen(false);
        setLatestOrder(order);
        setIsWhatsAppOpen(true);
        addToast(`Order confirmed! Tracking: ${order.trackingId}`, 'success');
        await Promise.all([refreshCatalog(), refreshReservationAndOrders()]);
        return order;
      } catch {
        addToast('Network error during checkout.', 'error');
        return null;
      }
    },
    [activeLock, addToast, refreshCatalog, refreshReservationAndOrders]
  );

  const deliverOrderDemo = useCallback(
    async (orderId: string) => {
      const res = await fetch(`/api/orders/${orderId}/deliver`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        addToast(data?.error?.message || 'Could not update delivery status.', 'error');
        return;
      }
      addToast('Order marked Delivered — eligible for Local Vault return!', 'success');
      await refreshReservationAndOrders();
    },
    [addToast, refreshReservationAndOrders]
  );

  const joinWaitlist = useCallback(
    async (productId: string, size?: string) => {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, size }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast(data?.error?.message || 'Could not join waitlist.', 'error');
        return;
      }
      addToast(data.message, data.alreadyOnWaitlist ? 'info' : 'success');
      await refreshCatalog();
    },
    [addToast, refreshCatalog]
  );

  const openFitStudio = useCallback((product: Product) => {
    setSelectedFitProduct(product);
    setIsFitStudioOpen(true);
  }, []);

  const calculateFitMatch = useCallback(
    (product: Product, size: string, dimensions: FitDimensions): FitCalculationResult => {
      return calculateFitEstimate(product.modelType, size, dimensions);
    },
    []
  );

  const openReturnModal = useCallback((order: Order) => {
    setOrderToReturn(order);
    setIsReturnModalOpen(true);
  }, []);

  const submitReturnScan = useCallback(
    async (orderId: string, rfidTag: string): Promise<boolean> => {
      const res = await fetch(`/api/orders/${orderId}/returns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rfidTag }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast(data?.error?.message || 'Return verification failed.', 'error');
        return false;
      }
      setIsReturnModalOpen(false);
      addToast('RFID Tag verified! Routed to Local City Hub for merchant approval.', 'success');
      await refreshReservationAndOrders();
      return true;
    },
    [addToast, refreshReservationAndOrders]
  );

  const merchantApproveReturn = useCallback(
    async (returnId: string) => {
      const res = await fetch(`/api/merchant/returns/${returnId}/approve`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        addToast(data?.error?.message || 'Could not approve return.', 'error');
        return;
      }
      addToast('Return approved and published to Local Vault (-10% off)!', 'success');
      await Promise.all([refreshCatalog(), refreshMerchantMetrics()]);
    },
    [addToast, refreshCatalog, refreshMerchantMetrics]
  );

  const updateProductStock = useCallback(
    async (productId: string, newStock: number) => {
      const res = await fetch(`/api/merchant/products/${productId}/stock`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stockCount: newStock }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast(data?.error?.message || 'Failed to update stock.', 'error');
        return;
      }
      addToast('Inventory updated in database.', 'success');
      await Promise.all([refreshCatalog(), refreshMerchantMetrics()]);
    },
    [addToast, refreshCatalog, refreshMerchantMetrics]
  );

  const triggerFlashDrop = useCallback(
    async (productId: string, minutes: number) => {
      const res = await fetch(`/api/merchant/products/${productId}/stock`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ triggerMinutes: minutes }),
      });
      if (res.ok) {
        addToast(`Flash drop timer extended by ${minutes}m!`, 'info');
        await refreshCatalog();
      }
    },
    [addToast, refreshCatalog]
  );

  const addNewProduct = useCallback(
    async (newProd: Omit<Product, 'id'>) => {
      const res = await fetch('/api/merchant/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProd),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast(data?.error?.message || 'Could not create drop.', 'error');
        return;
      }
      addToast(`Created new drop: ${data.product.title}`, 'success');
      await Promise.all([refreshCatalog(), refreshMerchantMetrics()]);
    },
    [addToast, refreshCatalog, refreshMerchantMetrics]
  );

  const resetDemoInventory = useCallback(async () => {
    const res = await fetch('/api/merchant/products/reset-demo', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      addToast(data?.error?.message || 'Could not reset demo inventory.', 'error');
      return;
    }
    addToast(
      `Demo inventory restored across ${data.productsUpdated} seeded drops!`,
      'success'
    );
    await Promise.all([refreshCatalog(), refreshMerchantMetrics()]);
  }, [addToast, refreshCatalog, refreshMerchantMetrics]);

  const toggleTrafficSimulator = useCallback(() => {
    setTrafficSimulatorRunning((prev) => {
      const next = !prev;
      addToast(
        next ? 'Live HTTP Traffic Simulator started' : 'Traffic Simulator paused',
        next ? 'info' : 'warn'
      );
      return next;
    });
  }, [addToast]);

  const clearEvents = useCallback(() => {
    setEvents([]);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        isAuthenticated,
        googleConfigured,
        switchUserRole,
        loginWithEmail,
        registerWithEmail,
        logout,
        isAuthModalOpen,
        setIsAuthModalOpen,
        products,
        isLoadingProducts,
        refreshCatalog,
        updateProductStock,
        resetDemoInventory,
        triggerFlashDrop,
        addNewProduct,
        joinWaitlist,
        activeLock,
        lockStock,
        releaseLock,
        orders,
        isCheckoutOpen,
        setIsCheckoutOpen,
        checkoutProduct,
        setCheckoutProduct,
        completeCheckout,
        deliverOrderDemo,
        latestOrder,
        setLatestOrder,
        isWhatsAppOpen,
        setIsWhatsAppOpen,
        isFitStudioOpen,
        setIsFitStudioOpen,
        selectedFitProduct,
        openFitStudio,
        userDimensions,
        setUserDimensions,
        calculateFitMatch,
        returns,
        isReturnModalOpen,
        setIsReturnModalOpen,
        orderToReturn,
        openReturnModal,
        submitReturnScan,
        merchantApproveReturn,
        trafficSimulatorRunning,
        toggleTrafficSimulator,
        events,
        clearEvents,
        stats,
        refreshMerchantMetrics,
        toasts,
        addToast,
        removeToast,
        activeSection,
        setActiveSection,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
