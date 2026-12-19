import { useState, useEffect } from 'react';
import { MobileHeader } from '@/components/calendar/MobileHeader';
import { useRelationships } from '@/hooks/useRelationships';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Mail, UserPlus, Trash2, Loader2, LogOut, BellRing } from 'lucide-react';
import { toast } from 'sonner';
import { createRelationship, deleteRelationship, api } from '@/lib/api';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useNavigate } from 'react-router-dom';
import { ColorPicker } from '@/components/profile/ColorPicker';
import { PendingRequestsSection } from '@/components/profile/PendingRequestsSection';
import { AdminPanel } from '@/components/profile/AdminPanel';
import { DataExport } from '@/components/profile/DataExport';
import { useValentine } from '@/contexts/ValentineContext';
import { useBirthday } from '@/contexts/BirthdayContext';
import { Heart, PartyPopper } from 'lucide-react';

function AdminValentineToggle() {
  const { devModeEnabled, toggleDevMode } = useValentine();

  return (
    <div className="bg-gradient-to-r from-pink-50 to-red-50 dark:from-pink-950/20 dark:to-red-950/20 p-4 rounded-xl border border-pink-200 dark:border-pink-800">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Heart className={`w-5 h-5 ${devModeEnabled ? 'text-red-500 fill-red-500 animate-pulse' : 'text-muted-foreground'}`} />
          <div>
            <h3 className="text-sm font-semibold text-pink-700 dark:text-pink-300">Valentine's Test Mode</h3>
            <p className="text-xs text-muted-foreground">Force enable Valentine's features globally for this session</p>
          </div>
        </div>
        <Button
          variant={devModeEnabled ? "default" : "outline"}
          size="sm"
          onClick={toggleDevMode}
          className={devModeEnabled ? "bg-red-500 hover:bg-red-600 border-0" : "border-pink-200 hover:border-pink-300"}
        >
          {devModeEnabled ? 'Deactivate' : 'Activate'}
        </Button>
      </div>
    </div>
  );
}

function AdminBirthdayToggle() {
  const { devModeEnabled, toggleDevMode } = useBirthday();

  return (
    <div className="bg-gradient-to-r from-fuchsia-50 to-purple-50 dark:from-fuchsia-950/20 dark:to-purple-950/20 p-4 rounded-xl border border-fuchsia-200 dark:border-fuchsia-800 mt-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PartyPopper className={`w-5 h-5 ${devModeEnabled ? 'text-fuchsia-500 animate-bounce' : 'text-muted-foreground'}`} />
          <div>
            <h3 className="text-sm font-semibold text-fuchsia-700 dark:text-fuchsia-300">Birthday Test Mode</h3>
            <p className="text-xs text-muted-foreground">Force enable Birthday features globally for this session</p>
          </div>
        </div>
        <Button
          variant={devModeEnabled ? "default" : "outline"}
          size="sm"
          onClick={toggleDevMode}
          className={devModeEnabled ? "bg-fuchsia-500 hover:bg-fuchsia-600 border-0 text-white" : "border-fuchsia-200 hover:border-fuchsia-300"}
        >
          {devModeEnabled ? 'Deactivate' : 'Activate'}
        </Button>
      </div>
    </div>
  );
}

export function Profile() {
  const { profile, user, updateProfile, signOut, updatePassword } = useAuth();
  const { relationships, loading: relLoading, refreshRelationships } = useRelationships();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [calendarColor, setCalendarColor] = useState(profile?.calendar_color || 'hsl(217, 91%, 60%)');
  const [saving, setSaving] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [searchEmail, setSearchEmail] = useState('');
  const [searching, setSearching] = useState(false);

  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const { subscribeToPush, permission } = usePushNotifications();
  const [enablingPush, setEnablingPush] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  // Sync state when profile updates
  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name || '');
      setEmail(profile.email || '');
      setCalendarColor(profile.calendar_color || 'hsl(217, 91%, 60%)');
    }
  }, [profile]);

  // Detect iOS and standalone mode
  useEffect(() => {
    const ua = navigator.userAgent || '';
    const isIOSDevice = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIOS(isIOSDevice);
    setIsStandalone(
      ('standalone' in window.navigator && (window.navigator as Navigator & { standalone?: boolean }).standalone === true) ||
      window.matchMedia('(display-mode: standalone)').matches
    );
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      await updateProfile({
        display_name: displayName,
        email,
      });
      toast.success('Profile updated successfully');
    } catch (error) {
      console.error('Save profile error:', error);
      toast.error('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }

    setUpdatingPassword(true);
    try {
      await updatePassword(newPassword);
      setPasswordDialogOpen(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      // Error handled in AuthContext
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleColorChange = async (color: string) => {
    setCalendarColor(color);

    try {
      await updateProfile({
        calendar_color: color,
      });
    } catch (error) {
      console.error('Update color error:', error);
      toast.error('Failed to update color');
    }
  };

  const handleAddRelationship = async () => {
    if (!user || !searchEmail.trim()) return;

    setSearching(true);

    try {
      await createRelationship(user.id, searchEmail.trim());

      toast.success('Request sent!', {
        description: 'You will see their calendar once they accept your request.',
      });

      setSearchEmail('');
      setAddDialogOpen(false);
      refreshRelationships();
    } catch (err: unknown) {
      console.error('Add relationship error:', err);
      toast.error(`Error: ${err instanceof Error ? err.message : 'Unknown error'}`, {
        description: 'Copy this error and paste in chat for help',
        duration: 10000,
      });
    } finally {
      setSearching(false);
    }
  };

  const handleRemoveRelationship = async (relationshipId: string, userName: string) => {
    try {
      await deleteRelationship(relationshipId);

      toast.success('Relationship removed', {
        description: `${userName} has been removed from your relationships.`,
      });

      refreshRelationships();
    } catch (err: unknown) {
      console.error('Remove relationship error:', err);
      toast.error(`Error: ${err instanceof Error ? err.message : 'Unknown error'}`, {
        description: 'Copy this error and paste in chat for help',
        duration: 10000,
      });
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/login');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  const handleRegisterPush = async () => {
    try {
        const success = await subscribeToPush(false);
        if (success) {
            toast.success('Successfully registered device for notifications');
        } else {
            toast.error('Failed to register device. Check console for details.');
        }
    } catch (error) {
        toast.error('Error during registration');
        console.error(error);
    }
  };

  const handleTestPush = async () => {
    try {
      await api.post('/push/test', {});
      toast.success('Test notification triggered!', {
        description: 'You should receive it momentarily.'
      });
    } catch (error) {
      console.error('Failed to send test push', error);
      toast.error('Failed to send test notification. Are you subscribed?');
    }
  };

  if (relLoading || !profile) {
    return (
      <div className="flex flex-col h-screen bg-background items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground">Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-background">
      <MobileHeader
        title="Profile"
        rightAction={
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            className="flex items-center gap-1"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        }
      />

      <div className="flex-1 overflow-y-auto pb-20 px-4">
        {/* User info */}
        <div className="py-6">
          <div className="flex items-center gap-4 mb-6">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center text-3xl font-bold text-primary-foreground shadow-lg"
              style={{ backgroundColor: calendarColor }}
            >
              {profile.display_name.split(' ').map((n) => n[0]).join('')}
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-bold mb-1">{profile.display_name}</h2>
              <p className="text-sm text-muted-foreground flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" />
                {profile.email}
              </p>
            </div>
          </div>

          {/* Calendar color */}
          <div className="bg-card rounded-xl p-4 mb-4">
            <h3 className="text-sm font-semibold mb-3">Your Calendar Color</h3>
            <ColorPicker currentColor={calendarColor} onColorChange={handleColorChange} />
          </div>

          {/* Personal settings */}
          <div className="bg-card rounded-xl p-4">
            <h3 className="text-sm font-semibold mb-4">Personal Information</h3>
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="bg-background"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-background"
                  disabled
                />
                <p className="text-xs text-muted-foreground">
                  Email cannot be changed
                </p>
              </div>
              <Button type="submit" className="w-full mt-2" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save Changes'
                )}
              </Button>
            </form>

            <div className="mt-4 pt-4 border-t border-border">
              <h4 className="text-sm font-medium mb-2">Security</h4>
              <Button 
                variant="outline" 
                className="w-full"
                onClick={() => setPasswordDialogOpen(true)}
              >
                Change Password
              </Button>
            </div>

            <div className="mt-4 pt-4 border-t border-border">
              <h4 className="text-sm font-medium mb-2">Notifications</h4>
              {isIOS && !isStandalone ? (
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">📲</span>
                    <div className="flex-1">
                      <h5 className="text-sm font-semibold text-amber-800 dark:text-amber-200 mb-1">
                        Add to Home Screen
                      </h5>
                      <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed mb-2">
                        To receive push notifications on iOS, you need to install this app to your Home Screen first.
                      </p>
                      <ol className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed space-y-1 list-decimal list-inside">
                        <li>Tap the <strong>Share</strong> button <span className="inline-block">⬆️</span> in Safari</li>
                        <li>Scroll down and tap <strong>"Add to Home Screen"</strong></li>
                        <li>Open the app from your Home Screen</li>
                        <li>Come back here to enable notifications</li>
                      </ol>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {permission !== 'granted' ? (
                    <button
                      onClick={handleRegisterPush}
                      className="w-full py-2.5 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors flex items-center justify-center gap-2 font-medium"
                    >
                      <BellRing className="w-4 h-4" />
                      Enable Notifications
                    </button>
                  ) : (
                    <button
                      onClick={handleRegisterPush}
                      className="w-full py-2.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg transition-colors flex items-center justify-center gap-2 font-medium"
                    >
                      <BellRing className="w-4 h-4" />
                      Re-Register Push Token
                    </button>
                  )}
                  
                  <Button 
                    variant="secondary" 
                    className="w-full flex items-center justify-center gap-2"
                    onClick={handleTestPush}
                  >
                    <BellRing className="w-4 h-4" />
                    Test Push Notification
                  </Button>
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-2 text-center">
                {isIOS && !isStandalone
                  ? 'Install the app to your Home Screen to enable notifications.'
                  : permission === 'granted'
                    ? 'Notifications are allowed.'
                    : 'Ensure notifications are enabled on your device.'}
              </p>
            </div>
          </div>

          <DataExport />
        </div>

        {/* Relationships */}
        <div className="pb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold">Relationships</h2>
            <Button
              size="sm"
              onClick={() => setAddDialogOpen(true)}
              className="flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Add
            </Button>
          </div>

          <div className="space-y-2">
            {relationships.map((rel) => (
              <div
                key={rel.id}
                className="bg-card rounded-xl p-4 flex items-center gap-3"
              >
                <div className="flex items-center gap-3 flex-1">
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold text-white shadow-sm"
                    style={{ backgroundColor: rel.profile.calendar_color }}
                  >
                    {rel.profile.display_name.split(' ').map((n) => n[0]).join('')}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-sm">
                      {rel.profile.display_name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {rel.profile.email}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    handleRemoveRelationship(rel.id, rel.profile.display_name)
                  }
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}

            {relationships.length === 0 && (
              <button
                onClick={() => setAddDialogOpen(true)}
                className="w-full mt-3 bg-muted/50 hover:bg-muted rounded-xl p-6 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border transition-colors"
              >
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <UserPlus className="w-6 h-6 text-primary" />
                </div>
                <p className="text-sm font-medium">Add New Relationship</p>
                <p className="text-xs text-muted-foreground">
                  Connect with partners or family members
                </p>
              </button>
            )}
          </div>
        </div>

        {/* Pending Requests */}
        <PendingRequestsSection />

        {/* Admin Panel for admin users: prefer profiles.is_admin, with a documented
            fallback to the known admin email in case the flag is not yet maintained in the live DB */}
        {(profile?.is_admin === true || user?.email === 'fabiank5@hotmail.com') && (
          <div className="mb-6">
            <AdminValentineToggle />
            <AdminBirthdayToggle />
            <div className="mt-4">
              <AdminPanel />
            </div>
          </div>
        )}

        {/* About section */}
        <div className="pb-6">
          <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-xl p-4">
            <h3 className="text-sm font-semibold mb-2">📱 About Calendar App</h3>
            <p className="text-xs text-muted-foreground leading-relaxed mb-3">
              A production-ready calendar app for managing your events and coordinating
              with partners and family. Track everyone's schedule in one place.
            </p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>Version 1.0.0</span>
              <span>•</span>
              <span>Production</span>
            </div>
          </div>
        </div>
      </div>

      {/* Add Relationship Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-[90%] rounded-xl">
          <DialogHeader>
            <DialogTitle>Add Relationship</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="search-email">Enter Email Address</Label>
              <Input
                id="search-email"
                type="email"
                placeholder="partner@example.com"
                value={searchEmail}
                onChange={(e) => setSearchEmail(e.target.value)}
                className="bg-card"
              />
              <p className="text-xs text-muted-foreground">
                Search for users by their email address
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setAddDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                onClick={handleAddRelationship}
                disabled={searching || !searchEmail.trim()}
              >
                {searching ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Searching...
                  </>
                ) : (
                  'Add Connection'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog */}
      <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
        <DialogContent className="max-w-[90%] rounded-xl">
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="bg-card"
                required
                minLength={6}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm New Password</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="bg-card"
                required
                minLength={6}
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setPasswordDialogOpen(false);
                  setNewPassword('');
                  setConfirmPassword('');
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={updatingPassword || !newPassword || !confirmPassword}
              >
                {updatingPassword ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Updating...
                  </>
                ) : (
                  'Update Password'
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}