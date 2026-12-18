import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage } from '../../api/api';
import { Eye, EyeOff, ArrowLeft, KeyRound, Lock, Mail } from 'lucide-react';
import { Button } from '../../components/common/Button';

export const ResetPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { verifyOtp, resetPassword, resetPasswordFirstLogin } = useAuth();

  const isFirstLogin = Boolean(location.state?.isFirstLogin);
  const [email, setEmail] = useState(location.state?.email || '');
  const [role] = useState(location.state?.role || 'employee');

  // Step 1 (OTP verification) -> Step 2 (Set new password with resetToken)
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [validationErrors, setValidationErrors] = useState({});

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    const errors = {};
    if (!email.trim()) errors.email = 'Email address is required';
    if (!otp.trim()) errors.otp = 'OTP code is required';
    setValidationErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    try {
      const res = await verifyOtp(email.trim(), otp.trim(), role);
      if (!res?.resetToken) {
        throw new Error('Verification did not return a reset token.');
      }
      setResetToken(res.resetToken);
      setOtpVerified(true);
      setSuccessMsg('OTP verified. Please choose a new password.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid or expired OTP code.'));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const errors = {};
    if (isFirstLogin && !currentPassword) {
      errors.currentPassword = 'Current temporary password is required';
    }
    if (!newPassword) {
      errors.newPassword = 'New password is required';
    } else if (newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters';
    }
    if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }
    setValidationErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    try {
      if (isFirstLogin) {
        await resetPasswordFirstLogin(email.trim(), currentPassword, newPassword, role);
        setSuccessMsg('Password updated successfully! Entering workspace...');
        setTimeout(() => {
          navigate(role === 'admin' ? '/admin' : '/dashboard', { replace: true });
        }, 1200);
      } else {
        await resetPassword(email.trim(), resetToken, newPassword, role);
        setSuccessMsg('Password reset successfully! Redirecting to sign in...');
        setTimeout(() => {
          navigate('/login', { replace: true });
        }, 1500);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to reset password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-app text-ink px-4 py-12">
      <div className="w-full max-w-md mx-auto">
        {!isFirstLogin && (
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink mb-6"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to sign in
          </Link>
        )}

        <div className="rounded-xl border border-line bg-surface p-6 sm:p-8 shadow-sm">
          <h1 className="text-lg font-semibold text-ink">
            {isFirstLogin
              ? 'Set Your Password'
              : otpVerified
              ? 'Create New Password'
              : 'Verify Reset OTP'}
          </h1>
          <p className="mt-1 text-xs text-ink-secondary mb-6">
            {isFirstLogin
              ? 'For security, please replace your temporary password before continuing.'
              : otpVerified
              ? `Choose a strong new password for ${email}.`
              : `Enter the 6-digit OTP code sent to ${email || 'your email'}.`}
          </p>

          {error && (
            <div className="mb-5 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mb-5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {successMsg}
            </div>
          )}

          {!isFirstLogin && !otpVerified ? (
            <form className="space-y-4" onSubmit={handleVerifyOtp} noValidate>
              {!location.state?.email && (
                <div>
                  <label htmlFor="email" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-ink-muted absolute left-3.5 top-2.5 pointer-events-none" />
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`w-full rounded-lg border bg-surface pl-10 pr-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                        validationErrors.email ? 'border-red-500' : 'border-line'
                      }`}
                      placeholder="name@company.com"
                    />
                  </div>
                  {validationErrors.email && (
                    <p className="mt-1 text-xs text-red-500">{validationErrors.email}</p>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="otp" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  6-Digit OTP Code
                </label>
                <div className="relative">
                  <KeyRound className="h-4 w-4 text-ink-muted absolute left-3.5 top-2.5 pointer-events-none" />
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className={`w-full rounded-lg border bg-surface pl-10 pr-3.5 py-2 text-sm text-ink tracking-widest placeholder:tracking-normal placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                      validationErrors.otp ? 'border-red-500' : 'border-line'
                    }`}
                    placeholder="123456"
                  />
                </div>
                {validationErrors.otp && (
                  <p className="mt-1 text-xs text-red-500">{validationErrors.otp}</p>
                )}
              </div>

              <Button type="submit" loading={loading} className="w-full py-2.5">
                Verify OTP
              </Button>
            </form>
          ) : (
            <form className="space-y-4" onSubmit={handlePasswordSubmit} noValidate>
              {isFirstLogin && (
                <div>
                  <label htmlFor="currentPassword" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Temporary Password
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-ink-muted absolute left-3.5 top-2.5 pointer-events-none" />
                    <input
                      id="currentPassword"
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className={`w-full rounded-lg border bg-surface pl-10 pr-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                        validationErrors.currentPassword ? 'border-red-500' : 'border-line'
                      }`}
                      placeholder="Enter temporary password"
                    />
                  </div>
                  {validationErrors.currentPassword && (
                    <p className="mt-1 text-xs text-red-500">{validationErrors.currentPassword}</p>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="newPassword" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-ink-muted absolute left-3.5 top-2.5 pointer-events-none" />
                  <input
                    id="newPassword"
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={`w-full rounded-lg border bg-surface pl-10 pr-10 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                      validationErrors.newPassword ? 'border-red-500' : 'border-line'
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
                {validationErrors.newPassword && (
                  <p className="mt-1 text-xs text-red-500">{validationErrors.newPassword}</p>
                )}
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-ink-muted absolute left-3.5 top-2.5 pointer-events-none" />
                  <input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={`w-full rounded-lg border bg-surface pl-10 pr-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                      validationErrors.confirmPassword ? 'border-red-500' : 'border-line'
                    }`}
                    placeholder="Re-enter new password"
                  />
                </div>
                {validationErrors.confirmPassword && (
                  <p className="mt-1 text-xs text-red-500">{validationErrors.confirmPassword}</p>
                )}
              </div>

              <Button type="submit" loading={loading} className="w-full py-2.5">
                {isFirstLogin ? 'Update & Continue' : 'Reset Password'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
