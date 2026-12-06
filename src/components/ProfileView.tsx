import React, { useState } from 'react';
import { CheckCircle2, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react';
import { UserProfile, UserRole } from '../types/lab';
import { updateOwnProfile } from '../services/labService';
import { MagneticButton } from './MotionPrimitives';

interface ProfileViewProps {
  profile: UserProfile;
  onUpdated: (message: string) => void;
  onError: (message: string) => void;
  onLogout: () => Promise<void>;
}

const ROLE_NAMES: Record<UserRole, string> = {
  researcher: 'Researcher / Student',
  technician: 'Maintenance Technician',
  admin: 'Laboratory Administrator',
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  onUpdated,
  onError,
  onLogout,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [department, setDepartment] = useState(profile.department);
  const [requestedRole, setRequestedRole] = useState<UserRole>(profile.requestedRole);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    setDisplayName(profile.displayName);
    setDepartment(profile.department);
    setRequestedRole(profile.requestedRole);
  }, [profile.displayName, profile.department, profile.requestedRole]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (displayName.trim().length < 2) {
      onError('Display name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await updateOwnProfile(profile.uid, {
        displayName,
        department,
        requestedRole,
      });
      onUpdated('Your laboratory profile has been updated.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-mono text-[#84CC16] tracking-wide mb-1.5">
          Researcher Credentials
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F9FAFB]">
          Profile & Access Settings
        </h2>
        <p className="text-sm text-[#9CA3AF] mt-1">
          Manage your laboratory affiliation, contact identity, and role elevation requests.
        </p>
      </div>

      <div className="p-6 sm:p-8 rounded-3xl glass-surface space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/8">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#6366F1]/20 border border-[#6366F1]/40 flex items-center justify-center text-[#84CC16]">
              <UserIcon className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#F9FAFB]">
                {profile.displayName}
              </h3>
              <p className="text-xs text-[#9CA3AF]">{profile.email}</p>
              <p className="text-xs font-mono text-[#84CC16] mt-1 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Active Role: {ROLE_NAMES[profile.role]}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B101B] hover:bg-rose-950/40 border border-white/10 hover:border-rose-500/50 text-[#9CA3AF] hover:text-rose-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer self-start sm:self-center"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={100}
                className="w-full px-3.5 py-2.5 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] focus:outline-none focus:border-[#84CC16]/60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
                Department / Lab Wing
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                maxLength={120}
                className="w-full px-3.5 py-2.5 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] focus:outline-none focus:border-[#84CC16]/60"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
              Requested Role
            </label>
            <select
              value={requestedRole}
              onChange={(e) => setRequestedRole(e.target.value as UserRole)}
              className="w-full px-3.5 py-2.5 bg-[#0B101B] border border-white/10 rounded-xl text-sm text-[#F9FAFB] focus:outline-none focus:border-[#84CC16]/60"
            >
              <option value="researcher">Researcher / Student</option>
              <option value="technician">Maintenance Technician</option>
              <option value="admin">Laboratory Administrator</option>
            </select>
            {requestedRole !== profile.role && (
              <p className="mt-1.5 text-xs text-amber-400">
                Role change to {ROLE_NAMES[requestedRole]} is pending Laboratory Administrator
                approval.
              </p>
            )}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
              <ShieldCheck className="w-4 h-4 text-[#6366F1] shrink-0" />
              <span>Role privileges are enforced server-side in Firestore Security Rules.</span>
            </div>
            <MagneticButton
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#84CC16] hover:bg-[#95dc22] disabled:opacity-60 text-[#111827] text-xs font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </MagneticButton>
          </div>
        </form>
      </div>
    </div>
  );
};
