import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage } from '../../api/api';
import { Mail, ArrowLeft, Shield, User } from 'lucide-react';
import { Button } from '../../components/common/Button';

export const ForgotPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { forgotPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [role, setRole] = useState(location.state?.role || 'employee');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setLoading(true);
    try {
      await forgotPassword(email.trim(), role);
      setSuccess(true);
      setTimeout(() => {
        navigate('/reset-password', { state: { email: email.trim(), role } });
      }, 1400);
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Unable to send OTP. Please check your email and selected role.'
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
          <h1 className="text-lg font-semibold text-ink">Forgot Password</h1>
          <p className="mt-1 text-xs text-ink-secondary mb-6">
            Enter your registered email address to receive a 6-digit verification OTP.
          </p>

          {error && (
            <div className="mb-5 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              OTP sent to {email}. Redirecting to verification...
            </div>
          )}

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <span className="block text-xs font-medium text-ink-secondary mb-2">
                Account Role
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-subtle p-1 border border-line">
                <button
                  type="button"
                  onClick={() => setRole('employee')}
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
                  onClick={() => setRole('admin')}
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
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface pl-10 pr-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  placeholder="name@company.com"
                />
              </div>
            </div>

            <Button type="submit" loading={loading} disabled={success} className="w-full py-2.5">
              Send Verification OTP
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};
