import React, { useEffect, useState } from 'react';
import { settingsApi, extractErrorMessage } from '../api/api';
import { Button } from '../components/common/Button';
import { Skeleton } from '../components/common/Skeleton';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Settings as SettingsIcon, Shield, Sun, Moon } from 'lucide-react';

export const Settings = () => {
  const { theme, setTheme } = useTheme();
  const { checkAuth, role } = useAuth();
  const toast = useToast();

  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('general');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const data = await settingsApi.getSettings();
        setSettings(data);
        if (data?.appearance?.theme) {
          setTheme(data.appearance.theme);
        }
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Failed to load settings.'));
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, [setTheme]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const updated = await settingsApi.updateSettings({
        profile: settings.profile,
        appearance: { theme },
        notifications: settings.notifications,
      });
      setSettings(updated);
      await checkAuth();
      toast.success('Preferences saved successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save preferences.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="h-full overflow-y-auto bg-app p-6">
        <div className="max-w-3xl mx-auto space-y-4">
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'general', label: 'Profile & Appearance', icon: SettingsIcon },
    { id: 'security', label: 'Security & Session', icon: Shield },
  ];

  return (
    <div className="h-full w-full overflow-y-auto bg-app p-4 sm:p-6">
      <div className="max-w-3xl mx-auto flex flex-col gap-6">
        <div className="border-b border-line pb-5">
          <h2 className="text-lg font-semibold text-ink">Settings</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Manage your profile details, theme preference, and session security.
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-6 items-start">
          <div className="w-full md:w-56 shrink-0 flex flex-col gap-1 bg-surface border border-line p-2 rounded-xl">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer ${activeTab === tab.id
                    ? 'bg-brand-soft text-brand'
                    : 'text-ink-secondary hover:text-ink hover:bg-subtle'
                  }`}
              >
                <tab.icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSave}
            className="flex-1 w-full bg-surface border border-line p-6 rounded-xl flex flex-col gap-5 shadow-xs"
          >
            {activeTab === 'general' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.profile?.name || ''}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        profile: { ...prev.profile, name: e.target.value },
                      }))
                    }
                    className="w-full px-3.5 py-2 bg-app border border-line focus:border-brand text-sm text-ink rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20"
                  />
                </div>

                {role === 'admin' && (
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                      Company Name
                    </label>
                    <input
                      type="text"
                      value={settings.profile?.company_name || ''}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          profile: { ...prev.profile, company_name: e.target.value },
                        }))
                      }
                      className="w-full px-3.5 py-2 bg-app border border-line focus:border-brand text-sm text-ink rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    disabled
                    value={settings.profile?.email || ''}
                    className="w-full px-3.5 py-2 bg-subtle border border-line text-sm text-ink-muted rounded-lg cursor-not-allowed"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-ink-secondary mb-2">
                    Interface Theme
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTheme('light')}
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${theme === 'light'
                          ? 'border-brand bg-brand-soft text-brand'
                          : 'border-line bg-app text-ink-secondary hover:text-ink'
                        }`}
                    >
                      <Sun className="h-4 w-4" />
                      Light Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('dark')}
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${theme === 'dark'
                          ? 'border-brand bg-brand-soft text-brand'
                          : 'border-line bg-app text-ink-secondary hover:text-ink'
                        }`}
                    >
                      <Moon className="h-4 w-4" />
                      Dark Mode
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'security' && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-ink">Session & Access Control</h3>
                <div className="text-xs text-ink-secondary leading-relaxed bg-app border border-line p-4 rounded-lg space-y-2">
                  <p>
                    Your session is authenticated via HTTP-only JWT cookies with automatic refresh-token rotation.
                  </p>
                  <p>
                    Role: <strong className="text-ink uppercase">{role}</strong>
                    {settings.profile?.empId ? ` • Employee ID: ${settings.profile.empId}` : ''}
                    {settings.profile?.department ? ` • Department: ${settings.profile.department}` : ''}
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'general' && (
              <div className="flex justify-end border-t border-line pt-4">
                <Button type="submit" loading={saving} size="sm">
                  Save Changes
                </Button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
