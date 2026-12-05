'use client';

import React, { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { UserRole } from '@/types';
import { X, Users, Briefcase, ArrowRight, Mail, Lock, User, Sparkles } from 'lucide-react';

export default function AuthModal() {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    user,
    switchUserRole,
    loginWithEmail,
    registerWithEmail,
    googleConfigured,
    addToast,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register' | 'demo'>('login');
  const [selectedRoleType, setSelectedRoleType] = useState<'shopper' | 'merchant'>('shopper');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [hub, setHub] = useState('Bengaluru Hub - Indiranagar');
  const [submitting, setSubmitting] = useState(false);

  if (!isAuthModalOpen) return null;

  const handleSelectDemo = async (role: UserRole) => {
    setSubmitting(true);
    await switchUserRole(role);
    setSubmitting(false);
    setIsAuthModalOpen(false);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok =
      mode === 'login'
        ? await loginWithEmail(email, password)
        : await registerWithEmail(name, email, password, hub);
    setSubmitting(false);
    if (ok) {
      setIsAuthModalOpen(false);
      setPassword('');
    }
  };

  const handleGoogleLogin = () => {
    if (!googleConfigured) {
      addToast(
        'Google OAuth: add GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in .env to enable live Google Sign-In. Use Email/Password or Demo Quick-Login below.',
        'info'
      );
      return;
    }
    window.location.href = '/api/auth/google';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn overflow-y-auto"
      data-lenis-prevent
    >
      <div className="relative w-full max-w-md bg-[#121218] border border-white/15 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-black/40">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png" alt="Fit&Flash Logo" className="w-6 h-6 object-contain" />
            <div>
              <h3 className="font-heading text-lg font-semibold text-white leading-tight">
                Fit&amp;Flash Account
              </h3>
              <span className="text-[10px] font-mono text-zinc-400">
                Server-Verified Session • RBAC Protected
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(false)}
            aria-label="Close authentication modal"
            className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs font-mono">
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 bg-black/50 p-1 rounded-xl border border-white/10">
            {[
              { id: 'login', label: 'Sign In' },
              { id: 'register', label: 'Register' },
              { id: 'demo', label: 'Quick Demo' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id as typeof mode)}
                className={`py-2 px-2 rounded-lg font-semibold transition-all ${
                  mode === tab.id
                    ? 'bg-[#FF5A1F] text-white shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {mode !== 'demo' ? (
            <div className="space-y-4">
              {/* Google OAuth Button */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="w-full py-2.5 px-4 rounded-xl bg-white text-black font-sans font-semibold text-sm flex items-center justify-center gap-2.5 hover:bg-zinc-100 transition-colors"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>Continue with Google</span>
                {!googleConfigured && (
                  <span className="text-[10px] font-mono bg-zinc-200 text-zinc-700 px-1.5 py-0.5 rounded">
                    .env
                  </span>
                )}
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-white/10" />
                <span className="px-3 text-[10px] text-zinc-500 uppercase">or email</span>
                <div className="flex-grow border-t border-white/10" />
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                {mode === 'register' && (
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Full Name</label>
                    <div className="relative">
                      <User className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Aarav Sharma"
                        className="w-full bg-black/50 border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-white focus:outline-none focus:border-[#FF5A1F]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Email</label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full bg-black/50 border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-white focus:outline-none focus:border-[#FF5A1F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Password</label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full bg-black/50 border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-white focus:outline-none focus:border-[#FF5A1F]"
                    />
                  </div>
                </div>

                {mode === 'register' && (
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Preferred Local Hub</label>
                    <select
                      value={hub}
                      onChange={(e) => setHub(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-[#FF5A1F]"
                    >
                      <option value="Bengaluru Hub - Indiranagar">Bengaluru Hub - Indiranagar</option>
                      <option value="Mumbai Hub - Bandra West">Mumbai Hub - Bandra West</option>
                      <option value="Delhi NCR Hub - Hauz Khas">Delhi NCR Hub - Hauz Khas</option>
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-[#CCFF00] hover:bg-[#b8e600] text-black font-sans font-bold text-sm transition-colors disabled:opacity-50"
                >
                  {submitting
                    ? 'Authenticating...'
                    : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Role Filter Tabs */}
              <div className="grid grid-cols-2 gap-1.5 bg-black/40 p-1 rounded-xl border border-white/5">
                <button
                  type="button"
                  onClick={() => setSelectedRoleType('shopper')}
                  className={`py-1.5 px-3 rounded-lg font-semibold transition-all flex items-center justify-center gap-1.5 ${
                    selectedRoleType === 'shopper'
                      ? 'bg-[#FF5A1F] text-white shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Shoppers</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRoleType('merchant')}
                  className={`py-1.5 px-3 rounded-lg font-semibold transition-all flex items-center justify-center gap-1.5 ${
                    selectedRoleType === 'merchant'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>Merchant</span>
                </button>
              </div>

              {selectedRoleType === 'shopper' ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSelectDemo('shopper-a')}
                    className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                      user.role === 'shopper-a'
                        ? 'bg-[#FF5A1F]/15 border-[#FF5A1F] text-white'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#FF5A1F]/20 text-[#FF5A1F] flex items-center justify-center font-bold">
                        AS
                      </div>
                      <div>
                        <div className="font-semibold text-white flex items-center gap-1.5">
                          <span>Aarav Sharma</span>
                          {user.role === 'shopper-a' && (
                            <span className="text-[9px] bg-[#CCFF00] text-black px-1.5 py-0.5 rounded font-bold">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-zinc-400">Shopper • Bengaluru Hub</div>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSelectDemo('shopper-b')}
                    className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                      user.role === 'shopper-b'
                        ? 'bg-[#FF5A1F]/15 border-[#FF5A1F] text-white'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#721133]/40 text-pink-300 flex items-center justify-center font-bold">
                        RM
                      </div>
                      <div>
                        <div className="font-semibold text-white flex items-center gap-1.5">
                          <span>Rohan Mehta</span>
                          {user.role === 'shopper-b' && (
                            <span className="text-[9px] bg-[#CCFF00] text-black px-1.5 py-0.5 rounded font-bold">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-zinc-400">Shopper • Mumbai Hub</div>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSelectDemo('merchant')}
                  className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                    user.role === 'merchant'
                      ? 'bg-purple-500/20 border-purple-500 text-white'
                      : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-300 flex items-center justify-center font-bold">
                      SM
                    </div>
                    <div>
                      <div className="font-semibold text-white flex items-center gap-1.5">
                        <span>Store Manager (Ops)</span>
                        {user.role === 'merchant' && (
                          <span className="text-[9px] bg-[#CCFF00] text-black px-1.5 py-0.5 rounded font-bold">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-zinc-400">Merchant RBAC • All Hubs</div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
                </button>
              )}

              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-[10px] text-zinc-400 flex items-start gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#CCFF00] shrink-0 mt-0.5" />
                <span>
                  Demo Quick-Login issues a real signed HttpOnly cookie so you can test multi-shopper stock locks and Merchant RBAC.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
