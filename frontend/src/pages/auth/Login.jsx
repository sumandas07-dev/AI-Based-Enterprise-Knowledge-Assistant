import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { extractErrorMessage } from '../../api/api';
import { Eye, EyeOff, Shield, User, Lock, Mail, BookOpen, Sun, Moon } from 'lucide-react';
import { Button } from '../../components/common/Button';

export const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('employee');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [validationErrors, setValidationErrors] = useState({});

  const validateForm = () => {
    const errors = {};
    if (!email.trim()) {
      errors.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address';
    }

    if (!password) {
      errors.password = 'Password is required';
    } else if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRoleChange = (newRole) => {
    setRole(newRole);
    setError('');
    setValidationErrors({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!validateForm()) return;

    setLoading(true);
    try {
      const response = await login(email.trim(), password, role);
      if (response?.requiresPasswordReset) {
        navigate('/reset-password', {
          state: { email: email.trim(), role, isFirstLogin: true },
        });
      } else if (role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Invalid credentials. Please verify your email, password, and role.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-app text-ink px-4 py-12 relative">
      <button
        onClick={toggleTheme}
        className="absolute top-5 right-5 p-2 rounded-lg bg-surface border border-line text-ink-secondary hover:text-ink transition-colors"
        aria-label="Toggle theme"
      >
        {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-brand" />}
      </button>

      <div className="w-full max-w-md mx-auto">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="h-11 w-11 rounded-xl bg-brand text-white flex items-center justify-center shadow-sm mb-4">
            <BookOpen className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Enterprise Knowledge Assistant
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Sign in to access your workspace
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-6 sm:p-8 shadow-sm">
          {error && (
            <div className="mb-5 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <form className="space-y-5" onSubmit={handleSubmit} noValidate>
            <div>
              <span className="block text-xs font-medium text-ink-secondary mb-2">
                Workspace Role
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-subtle p-1 border border-line">
                <button
                  type="button"
                  onClick={() => handleRoleChange('employee')}
                  className={`flex items-center justify-center gap-2 rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                    role === 'employee'
                      ? 'bg-surface text-ink shadow-sm border border-line'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  Employee
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleChange('admin')}
                  className={`flex items-center justify-center gap-2 rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                    role === 'admin'
                      ? 'bg-surface text-ink shadow-sm border border-line'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" />
                  Administrator
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-ink-muted absolute left-3.5 top-2.5 pointer-events-none" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`w-full rounded-lg border bg-surface pl-10 pr-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors ${
                    validationErrors.email ? 'border-red-500' : 'border-line'
                  }`}
                  placeholder="name@company.com"
                />
              </div>
              {validationErrors.email && (
                <p className="mt-1 text-xs text-red-500">{validationErrors.email}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-xs font-medium text-ink-secondary">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  state={{ role }}
                  className="text-xs font-medium text-brand hover:text-brand-hover"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-ink-muted absolute left-3.5 top-2.5 pointer-events-none" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`w-full rounded-lg border bg-surface pl-10 pr-10 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors ${
                    validationErrors.password ? 'border-red-500' : 'border-line'
                  }`}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-ink-muted hover:text-ink"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {validationErrors.password && (
                <p className="mt-1 text-xs text-red-500">{validationErrors.password}</p>
              )}
            </div>

            <Button type="submit" loading={loading} className="w-full py-2.5">
              Sign In
            </Button>
          </form>

          {role === 'admin' && (
            <div className="mt-6 pt-5 border-t border-line text-center text-xs text-ink-secondary">
              Need to initialize or register an administrator?{' '}
              <Link to="/signup" className="font-medium text-brand hover:text-brand-hover">
                Admin registration
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
