import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Alert, useWindowDimensions, TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useUserPreferences } from '../../context/UserPreferencesContext';
import { api, API_URL } from '../../api/client';
import { Colors, Spacing, Radius, Shadow, FontSize } from '../../constants/theme';
import LocationRadiusPicker from '../../components/LocationRadiusPicker';
import { DEFAULT_SEARCH_RADIUS_M } from '../../constants/searchRadius';
import { rs, rf } from '../../constants/responsive';

const CACHE_OPTIONS = [
  { label: 'Weekly', value: 'weekly', desc: 'Refresh data once a week' },
  { label: 'Fortnightly', value: 'fortnightly', desc: 'Refresh every two weeks' },
  { label: 'Monthly', value: 'monthly', desc: 'Refresh once a month' },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { defaultLocation, childrenAges, defaultSearchRadius, saveFamilyPreferences } = useUserPreferences();
  const { width } = useWindowDimensions();
  const [cacheFrequency, setCacheFrequency] = useState('weekly');
  const [locInput, setLocInput] = useState(defaultLocation);
  const [agesInput, setAgesInput] = useState(childrenAges);
  const [radiusInput, setRadiusInput] = useState(defaultSearchRadius || DEFAULT_SEARCH_RADIUS_M);
  const [connStatus, setConnStatus] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle');
  const [connMessage, setConnMessage] = useState('');

  useEffect(() => {
    setLocInput(defaultLocation);
    setAgesInput(childrenAges);
    setRadiusInput(defaultSearchRadius || DEFAULT_SEARCH_RADIUS_M);
  }, [defaultLocation, childrenAges, defaultSearchRadius]);

  const tablet = width >= 768;
  const hPad = tablet ? rs(32) : rs(16);
  const maxWidth = tablet ? 600 : undefined;

  useEffect(() => {
    if (user?.email) {
      api.getUserSettings(user.email)
        .then((data) => { if (data?.cache_frequency) setCacheFrequency(data.cache_frequency); })
        .catch(() => {});
    }
  }, [user]);

  const handleSaveCache = async (value: string) => {
    setCacheFrequency(value);
    if (!user?.email) return;
    try {
      await api.updateUserSettings({
        user_id: user.email,
        cache_frequency: value,
        default_location: locInput.trim(),
        children_ages: agesInput.trim(),
        default_search_radius: radiusInput,
      });
    } catch {
      Alert.alert('Error', 'Could not save preference.');
    }
  };

  const handleSavePreferences = async () => {
    try {
      await saveFamilyPreferences(locInput.trim(), agesInput.trim(), radiusInput);
      Alert.alert('Saved', 'Your preferences have been updated.');
    } catch {
      Alert.alert('Error', 'Could not save preferences.');
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  const handleTestConnection = async () => {
    setConnStatus('testing');
    setConnMessage('');
    try {
      const data = await api.health();
      setConnStatus('ok');
      setConnMessage(data?.status === 'ok' ? 'Backend reachable' : 'Connected');
    } catch (err: any) {
      setConnStatus('fail');
      const msg = err?.message || 'Connection failed';
      setConnMessage(
        msg.includes('Network') || msg.includes('timeout') || err?.code === 'ECONNABORTED'
          ? `Cannot reach ${API_URL}. Start backend with .\\start-backend.ps1 and confirm your PC IP.`
          : msg,
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingHorizontal: hPad }]}
      >
        <View style={maxWidth ? { maxWidth, alignSelf: 'center', width: '100%' } : undefined}>
          <Text style={styles.pageTitle}>Settings</Text>

          {/* Profile / Sign-in */}
          {user ? (
            <View style={styles.profileCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{user.name?.charAt(0) || 'U'}</Text>
              </View>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName} numberOfLines={1}>{user.name}</Text>
                <Text style={styles.profileEmail} numberOfLines={1}>{user.email}</Text>
                {user.isAdmin && (
                  <View style={styles.adminBadge}>
                    <Ionicons name="shield-checkmark" size={rs(12)} color={Colors.primary} />
                    <Text style={styles.adminBadgeText}>Administrator</Text>
                  </View>
                )}
              </View>
            </View>
          ) : (
            <TouchableOpacity style={styles.signInCard} onPress={() => router.push('/auth')}>
              <Ionicons name="log-in-outline" size={rs(24)} color={Colors.primary} />
              <View style={styles.signInInfo}>
                <Text style={styles.signInTitle}>Sign In</Text>
                <Text style={styles.signInSubtitle}>Sign in with Google to save your preferences</Text>
              </View>
              <Ionicons name="chevron-forward" size={rs(18)} color={Colors.textMuted} />
            </TouchableOpacity>
          )}

          {/* Default location & children */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Your Family</Text>
            <Text style={styles.sectionSubtitle}>Used as the default when searching</Text>
            <View style={styles.prefsCard}>
              <LocationRadiusPicker
                location={locInput}
                onLocationChange={setLocInput}
                radiusMeters={radiusInput}
                onRadiusChange={setRadiusInput}
              />
              <Text style={[styles.fieldLabel, { marginTop: Spacing.md }]}>Children's ages</Text>
              <Text style={styles.fieldHint}>Comma-separated, e.g. 3, 7, 12</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="e.g. 4, 8"
                placeholderTextColor={Colors.textMuted}
                value={agesInput}
                onChangeText={setAgesInput}
              />
              <TouchableOpacity style={styles.savePrefsBtn} onPress={handleSavePreferences}>
                <Text style={styles.savePrefsText}>Save Preferences</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Account logins */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Account</Text>
            <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/business-auth')}>
              <View style={[styles.menuIcon, { backgroundColor: '#fff7ed' }]}>
                <Ionicons name="storefront" size={rs(18)} color={Colors.secondary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuLabel}>Business Login</Text>
                <Text style={styles.menuSub}>For service providers</Text>
              </View>
              <Ionicons name="chevron-forward" size={rs(18)} color={Colors.textMuted} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.menuRow, { marginTop: Spacing.sm }]}
              onPress={() => router.push('/auth')}
            >
              <View style={[styles.menuIcon, { backgroundColor: Colors.primaryLight }]}>
                <Ionicons name="shield-checkmark" size={rs(18)} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuLabel}>Admin Login</Text>
                <Text style={styles.menuSub}>Google sign-in for administrators</Text>
              </View>
              <Ionicons name="chevron-forward" size={rs(18)} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Cache frequency */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Search Cache</Text>
            <Text style={styles.sectionSubtitle}>How often to refresh search results</Text>
            <View style={styles.optionGroup}>
              {CACHE_OPTIONS.map((opt, i) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.optionRow,
                    cacheFrequency === opt.value && styles.optionRowActive,
                    i < CACHE_OPTIONS.length - 1 && styles.optionRowBorder,
                  ]}
                  onPress={() => handleSaveCache(opt.value)}
                >
                  <View style={styles.optionText}>
                    <Text style={styles.optionLabel}>{opt.label}</Text>
                    <Text style={styles.optionDesc}>{opt.desc}</Text>
                  </View>
                  {cacheFrequency === opt.value && (
                    <Ionicons name="checkmark-circle" size={rs(20)} color={Colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Admin portal */}
          {user?.isAdmin && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Administration</Text>
              <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/admin')}>
                <View style={[styles.menuIcon, { backgroundColor: Colors.primaryLight }]}>
                  <Ionicons name="shield-checkmark" size={rs(18)} color={Colors.primary} />
                </View>
                <Text style={styles.menuLabel}>Admin Portal</Text>
                <Ionicons name="chevron-forward" size={rs(18)} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>
          )}

          {/* Backend connection */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Backend</Text>
            <Text style={styles.sectionSubtitle}>Required for search and What's On</Text>
            <View style={styles.prefsCard}>
              <Text style={styles.fieldLabel}>API URL</Text>
              <Text style={styles.apiUrl} selectable>{API_URL}</Text>
              <TouchableOpacity
                style={[styles.savePrefsBtn, connStatus === 'testing' && { opacity: 0.6 }]}
                onPress={handleTestConnection}
                disabled={connStatus === 'testing'}
              >
                <Text style={styles.savePrefsText}>
                  {connStatus === 'testing' ? 'Testing…' : 'Test Connection'}
                </Text>
              </TouchableOpacity>
              {connMessage ? (
                <Text style={[
                  styles.connResult,
                  connStatus === 'ok' && { color: Colors.primary },
                  connStatus === 'fail' && { color: Colors.error },
                ]}>
                  {connMessage}
                </Text>
              ) : null}
            </View>
          </View>

          {/* About */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>About</Text>
            <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/donation')}>
              <View style={[styles.menuIcon, { backgroundColor: '#fff7ed' }]}>
                <Ionicons name="heart" size={rs(18)} color={Colors.secondary} />
              </View>
              <Text style={styles.menuLabel}>Donate</Text>
              <Ionicons name="chevron-forward" size={rs(18)} color={Colors.textMuted} />
            </TouchableOpacity>
            <View style={[styles.menuRow, { marginTop: Spacing.sm }]}>
              <View style={styles.menuIcon}>
                <Ionicons name="information-circle" size={rs(18)} color={Colors.textSecondary} />
              </View>
              <Text style={styles.menuLabel}>Version 1.0.0</Text>
            </View>
          </View>

          {/* Sign out */}
          {user && (
            <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
              <Ionicons name="log-out-outline" size={rs(18)} color={Colors.error} />
              <Text style={styles.signOutText}>Sign Out</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1, paddingTop: Spacing.md, paddingBottom: rs(40) },

  pageTitle: { fontSize: FontSize.h1, fontWeight: '800', color: Colors.text, marginBottom: Spacing.lg },

  profileCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg,
    marginBottom: Spacing.lg, ...Shadow.sm,
  },
  avatar: {
    width: rs(56), height: rs(56), borderRadius: rs(28),
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: { color: '#fff', fontSize: FontSize.xxl, fontWeight: '700' },
  profileInfo: { flex: 1, minWidth: 0 },
  profileName: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.text },
  profileEmail: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: rs(2) },
  adminBadge: {
    flexDirection: 'row', alignItems: 'center', gap: rs(4), marginTop: rs(4),
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: rs(8), paddingVertical: rs(2), borderRadius: Radius.full, alignSelf: 'flex-start',
  },
  adminBadgeText: { fontSize: FontSize.xs, color: Colors.primary, fontWeight: '600' },

  signInCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg,
    marginBottom: Spacing.lg, ...Shadow.sm,
  },
  signInInfo: { flex: 1 },
  signInTitle: { fontSize: FontSize.base, fontWeight: '700', color: Colors.text },
  signInSubtitle: { fontSize: FontSize.sm, color: Colors.textSecondary },

  section: { marginBottom: Spacing.lg },
  sectionTitle: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.text, marginBottom: rs(4) },
  sectionSubtitle: { fontSize: FontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.sm },

  optionGroup: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg, overflow: 'hidden', ...Shadow.sm,
  },
  optionRow: {
    flexDirection: 'row', alignItems: 'center', padding: Spacing.md, minHeight: rs(56),
  },
  optionRowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  optionRowActive: { backgroundColor: Colors.primaryLight },
  optionText: { flex: 1 },
  optionLabel: { fontSize: FontSize.md, fontWeight: '600', color: Colors.text },
  optionDesc: { fontSize: FontSize.sm, color: Colors.textSecondary },

  menuRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.md, minHeight: rs(56), ...Shadow.sm,
  },
  menuIcon: {
    width: rs(36), height: rs(36), borderRadius: Radius.sm,
    backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  menuLabel: { flex: 1, fontSize: FontSize.md, fontWeight: '600', color: Colors.text },
  menuSub: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: rs(2) },

  prefsCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.md, ...Shadow.sm,
  },
  fieldLabel: { fontSize: FontSize.sm, fontWeight: '600', color: Colors.text, marginBottom: rs(4) },
  fieldHint: { fontSize: FontSize.xs, color: Colors.textMuted, marginBottom: Spacing.sm },
  fieldInput: {
    backgroundColor: Colors.background, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    fontSize: FontSize.md, color: Colors.text,
    borderWidth: 1, borderColor: Colors.border,
  },
  savePrefsBtn: {
    marginTop: Spacing.md, backgroundColor: Colors.primary,
    borderRadius: Radius.full, paddingVertical: Spacing.sm, alignItems: 'center',
  },
  savePrefsText: { color: '#fff', fontWeight: '700', fontSize: FontSize.md },
  apiUrl: {
    fontSize: FontSize.xs, color: Colors.textSecondary,
    fontFamily: 'monospace', marginBottom: Spacing.sm,
  },
  connResult: { fontSize: FontSize.sm, marginTop: Spacing.sm },

  signOutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    backgroundColor: '#fee2e2', borderRadius: Radius.lg,
    padding: Spacing.md, marginTop: Spacing.sm, minHeight: rs(52),
  },
  signOutText: { color: Colors.error, fontSize: FontSize.base, fontWeight: '600' },
});
