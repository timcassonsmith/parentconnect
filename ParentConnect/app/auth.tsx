import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,
  Alert, useWindowDimensions, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { api, API_URL } from '../api/client';
import { Colors, Spacing, Radius, Shadow, FontSize } from '../constants/theme';
import { rs, rf } from '../constants/responsive';

WebBrowser.maybeCompleteAuthSession();

const returnUrl = Linking.createURL('auth');

export default function AuthScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const { width } = useWindowDimensions();
  const [loading, setLoading] = useState(false);

  const tablet = width >= 768;
  const maxWidth = tablet ? 480 : undefined;
  const oauthCallback = `${API_URL}/api/auth/google/callback`;

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const startUrl =
        `${API_URL}/api/auth/google/start?return_url=${encodeURIComponent(returnUrl)}`;
      const result = await WebBrowser.openAuthSessionAsync(startUrl, returnUrl);

      if (result.type !== 'success') {
        if (result.type !== 'cancel') {
          Alert.alert('Sign In Failed', 'Google sign-in was not completed.');
        }
        return;
      }

      const parsed = Linking.parse(result.url);
      const error = parsed.queryParams?.error;
      if (error) {
        const msg = Array.isArray(error) ? error[0] : error;
        Alert.alert('Sign In Failed', String(msg).replace(/_/g, ' '));
        return;
      }

      const tokenParam = parsed.queryParams?.access_token;
      const accessToken = Array.isArray(tokenParam) ? tokenParam[0] : tokenParam;
      if (!accessToken) {
        Alert.alert('Sign In Failed', 'No access token returned from Google.');
        return;
      }

      await handleAuthSuccess(accessToken);
    } catch (err: any) {
      Alert.alert('Sign In Failed', err.message || 'Could not complete sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleAuthSuccess = async (accessToken: string) => {
    setLoading(true);
    try {
      const userResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!userResp.ok) {
        throw new Error('Could not fetch Google profile.');
      }
      const userInfo = await userResp.json();
      const result = await api.googleAuth(accessToken);
      await signIn({
        email: userInfo.email,
        name: userInfo.name,
        picture: userInfo.picture,
        isAdmin: result.is_admin,
        googleAccessToken: accessToken,
      });
      router.replace('/(tabs)');
    } catch (err: any) {
      Alert.alert('Sign In Failed', err.message || 'Could not complete sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => router.back()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close" size={rs(24)} color={Colors.text} />
          </TouchableOpacity>

          <View style={[styles.inner, maxWidth ? { maxWidth, alignSelf: 'center', width: '100%' } : null]}>
            <View style={styles.logoBlock}>
              <View style={styles.logoIcon}>
                <Ionicons name="location" size={rs(40)} color={Colors.primary} />
              </View>
              <Text style={styles.logoText}>ParentConnect</Text>
              <Text style={styles.tagline}>Connecting families with local services</Text>
            </View>

            <View style={styles.benefits}>
              {BENEFITS.map((b) => (
                <View key={b.title} style={styles.benefit}>
                  <View style={styles.benefitIcon}>
                    <Ionicons name={b.icon as any} size={rs(18)} color={Colors.primary} />
                  </View>
                  <View style={styles.benefitText}>
                    <Text style={styles.benefitTitle}>{b.title}</Text>
                    <Text style={styles.benefitDesc}>{b.desc}</Text>
                  </View>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.googleBtn, loading && styles.btnDisabled]}
              onPress={handleGoogleSignIn}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={Colors.text} size="small" />
              ) : (
                <>
                  <View style={styles.gLogo}>
                    <Text style={styles.gLogoText}>G</Text>
                  </View>
                  <Text style={styles.googleBtnText}>Continue with Google</Text>
                </>
              )}
            </TouchableOpacity>

            <Text style={styles.terms}>
              By signing in, you agree to our Terms of Service and Privacy Policy.
            </Text>

            {__DEV__ && (
              <View style={styles.devBox}>
                <Text style={styles.devTitle}>Google Console setup (dev)</Text>
                <Text style={styles.devText}>
                  OAuth type: Web application{'\n'}
                  Add GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET to backend .env{'\n'}
                  Add this redirect URI in Google Cloud Console:
                </Text>
                <Text style={styles.devUri} selectable>{oauthCallback}</Text>
                <Text style={[styles.devText, { marginTop: Spacing.sm }]}>
                  App return URL: {returnUrl}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const BENEFITS = [
  { icon: 'bookmark', title: 'Save Favourites', desc: 'Keep track of services you love' },
  { icon: 'camera', title: 'Snap & Save', desc: 'Share community events from a photo' },
  { icon: 'settings', title: 'Personalise', desc: 'Set your cache and display preferences' },
];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1, padding: Spacing.xl },

  closeBtn: { alignSelf: 'flex-end', padding: rs(4), marginBottom: Spacing.md },

  inner: { gap: Spacing.xl },

  logoBlock: { alignItems: 'center', gap: Spacing.sm },
  logoIcon: {
    width: rs(80), height: rs(80), borderRadius: Radius.xl,
    backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center',
    ...Shadow.md,
  },
  logoText: { fontSize: FontSize.h1, fontWeight: '800', color: Colors.text },
  tagline: { fontSize: FontSize.md, color: Colors.textSecondary, textAlign: 'center' },

  benefits: { gap: Spacing.md },
  benefit: {
    flexDirection: 'row', gap: Spacing.md, alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: Radius.md, padding: Spacing.md,
    ...Shadow.sm,
  },
  benefitIcon: {
    width: rs(40), height: rs(40), borderRadius: Radius.sm,
    backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  benefitText: { flex: 1 },
  benefitTitle: { fontSize: FontSize.md, fontWeight: '600', color: Colors.text },
  benefitDesc: { fontSize: FontSize.sm, color: Colors.textSecondary },

  googleBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    backgroundColor: Colors.surface, borderRadius: Radius.full,
    paddingVertical: Spacing.md,
    borderWidth: 1, borderColor: Colors.border,
    minHeight: rs(52),
    ...Shadow.sm,
  },
  btnDisabled: { opacity: 0.6 },
  gLogo: {
    width: rs(26), height: rs(26), borderRadius: rs(13),
    backgroundColor: '#4285f4', alignItems: 'center', justifyContent: 'center',
  },
  gLogoText: { color: '#fff', fontSize: FontSize.md, fontWeight: '700' },
  googleBtnText: { fontSize: FontSize.lg, fontWeight: '600', color: Colors.text },

  terms: { fontSize: FontSize.xs, color: Colors.textMuted, textAlign: 'center' },

  devBox: {
    backgroundColor: '#f0f4ff', borderRadius: Radius.md, padding: Spacing.md,
    borderWidth: 1, borderColor: '#c7d2fe',
  },
  devTitle: { fontSize: FontSize.sm, fontWeight: '700', color: Colors.text, marginBottom: Spacing.xs },
  devText: { fontSize: FontSize.xs, color: Colors.textSecondary, lineHeight: rf(18) },
  devUri: {
    fontSize: FontSize.xs, color: '#4338ca', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginTop: Spacing.xs,
  },
});
