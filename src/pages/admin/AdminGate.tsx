import { FormEvent, useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { apiRequest, setAdminToken } from '../../lib/api';

interface AdminGateProps {
  restaurantName: string;
  onAuthenticated: (token: string) => void;
  onBackHome: () => void;
}

export function AdminGate({ restaurantName, onAuthenticated, onBackHome }: AdminGateProps) {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest<{ needsSetup: boolean }>('/api/admin/auth/status')
      .then((res) => {
        if (!active) return;
        setNeedsSetup(res.needsSetup);
      })
      .catch((err) => {
        console.error('[AdminGate] Failed to check auth status:', err);
        if (!active) return;
        setError('Unable to reach server. Please try again.');
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!password) {
      setError('Please enter a password.');
      return;
    }
    if (needsSetup && password.length < 6) {
      setError('Please choose a password of at least 6 characters.');
      return;
    }
    if (needsSetup && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const body = needsSetup ? { password, confirmPassword } : { password };
      const res = await apiRequest<{ token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setAdminToken(res.token);
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F8F6] flex flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-md bg-white border border-[#DDE0DA] p-8 sm:p-10 space-y-6">
        <div className="space-y-2 text-center">
          <div className="w-10 h-10 mx-auto bg-[#E9EFF2] text-[#16425B] flex items-center justify-center">
            <Lock className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <h1 className="font-editorial text-3xl font-semibold text-[#181E24]">
            {restaurantName} Admin
          </h1>
          <p className="text-sm text-[#525B63]">
            {loadingStatus
              ? 'Checking access...'
              : needsSetup
                ? 'First-time setup: create your owner password to lock and access the Admin Panel.'
                : 'Enter your owner password to manage the website.'}
          </p>
        </div>

        {!loadingStatus && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-medium text-[#181E24] mb-1.5"
              >
                {needsSetup ? 'Create Owner Password' : 'Owner Password'}
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full h-11 px-3.5 bg-[#F8F8F6] border border-[#DDE0DA] text-sm text-[#181E24] focus:outline-none focus:border-[#16425B]"
              />
            </div>

            {needsSetup && (
              <div>
                <label
                  htmlFor="admin-confirm-password"
                  className="block text-sm font-medium text-[#181E24] mb-1.5"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full h-11 px-3.5 bg-[#F8F8F6] border border-[#DDE0DA] text-sm text-[#181E24] focus:outline-none focus:border-[#16425B]"
                />
              </div>
            )}

            {error && (
              <p role="alert" className="text-sm text-[#9B2C2C] bg-[#FDF2F2] border border-[#F2C6C6] px-3.5 py-2.5">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 bg-[#16425B] text-white text-sm font-semibold hover:bg-[#0F2F42] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? needsSetup
                  ? 'Saving...'
                  : 'Signing In...'
                : needsSetup
                  ? 'Set Password & Enter'
                  : 'Sign In'}
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-[#DDE0DA] text-center">
          <button
            type="button"
            onClick={onBackHome}
            className="text-xs text-[#525B63] hover:text-[#181E24] transition-colors cursor-pointer"
          >
            Return to restaurant website
          </button>
        </div>
      </div>
    </div>
  );
}
