import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { authApi, extractErrorMessage } from '../../api/api';
import { Shield, User, Lock, Mail, Building, ArrowLeft, Eye, EyeOff, KeyRound, Info } from 'lucide-react';
import { Button } from '../../components/common/Button';

export const Signup = () => {
  const navigate = useNavigate();
  const { signupAdmin } = useAuth();

  const [companyName, setCompanyName] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupSecret, setSetupSecret] = useState('');
  const [adminExists, setAdminExists] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});

  useEffect(() => {
    authApi
      .getSetupStatus()
      .then((res) => setAdminExists(Boolean(res?.adminExists)))
      .catch(() => {});
  }, []);

  const validateForm = () => {
    const errors = {};
    if (!name.trim()) {
      errors.name = 'Full name is required';
    } else if (name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters';
    }

    if (!email.trim()) {
      errors.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address';
    }

    if (!password) {
      errors.password = 'Password is required';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (!validateForm()) return;

    setLoading(true);
    try {
      await signupAdmin(companyName.trim(), name.trim(), email.trim(), password, setupSecret.trim());
      setSuccess(true);
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Failed to register administrator account.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-app text-ink px-4 py-12">
      <div className="w-full max-w-md mx-auto">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink mb-6"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to sign in
        </Link>

        <div className="rounded-xl border border-line bg-surface p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-lg bg-brand-soft text-brand border border-brand/20 flex items-center justify-center shrink-0">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-ink">Admin Registration</h1>
              <p className="text-xs text-ink-secondary">
                {adminExists
                  ? 'Register an additional administrator with authorization'
                  : 'Create the initial workspace administrator'}
              </p>
            </div>
          </div>

          {adminExists && (
            <div className="mb-5 rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2.5">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                An administrator already exists. Registration requires either an active administrator session or a valid workspace setup key.
              </span>
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Administrator account created successfully. Redirecting to sign in...
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <div>
              <label htmlFor="companyName" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Company Name (Optional)
              </label>
              <div className="relative">
                <Building className="h-4 w-4 text-ink-muted absolute left-3.5 top-2.5 pointer-events-none" />
                <input
                  id="companyName"
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface pl-10 pr-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  placeholder="Acme Enterprise"
                />
              </div>
            </div>

            <div>
              <label htmlFor="name" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="h-4 w-4 text-ink-muted absolute left-3.5 top-2.5 pointer-events-none" />
                <input
                  id="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`w-full rounded-lg border bg-surface pl-10 pr-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                    validationErrors.name ? 'border-red-500' : 'border-line'
                  }`}
                  placeholder="Jane Doe"
                />
              </div>
              {validationErrors.name && (
                <p className="mt-1 text-xs text-red-500">{validationErrors.name}</p>
              )}
            </div>

            <div>
              <label htmlFor="email" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Work Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-ink-muted absolute left-3.5 top-2.5 pointer-events-none" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`w-full rounded-lg border bg-surface pl-10 pr-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                    validationErrors.email ? 'border-red-500' : 'border-line'
                  }`}
                  placeholder="admin@company.com"
                />
              </div>
              {validationErrors.email && (
                <p className="mt-1 text-xs text-red-500">{validationErrors.email}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-ink-muted absolute left-3.5 top-2.5 pointer-events-none" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`w-full rounded-lg border bg-surface pl-10 pr-10 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                    validationErrors.password ? 'border-red-500' : 'border-line'
                  }`}
                  placeholder="Minimum 8 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-ink-muted hover:text-ink"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {validationErrors.password && (
                <p className="mt-1 text-xs text-red-500">{validationErrors.password}</p>
              )}
            </div>

            {adminExists && (
              <div>
                <label htmlFor="setupSecret" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Setup Authorization Key (if not signed in as Admin)
                </label>
                <div className="relative">
                  <KeyRound className="h-4 w-4 text-ink-muted absolute left-3.5 top-2.5 pointer-events-none" />
                  <input
                    id="setupSecret"
                    type="password"
                    value={setupSecret}
                    onChange={(e) => setSetupSecret(e.target.value)}
                    className="w-full rounded-lg border border-line bg-surface pl-10 pr-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    placeholder="Enter ADMIN_SIGNUP_SECRET"
                  />
                </div>
              </div>
            )}

            <Button type="submit" loading={loading} disabled={success} className="w-full py-2.5 mt-2">
              Create Administrator
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};
