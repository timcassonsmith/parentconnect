import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, TextInput,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Radius, Shadow, FontSize } from '../constants/theme';
import { rs } from '../constants/responsive';

export default function BusinessAuthScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing details', 'Please enter your business email and password.');
      return;
    }
    setLoading(true);
    // Business accounts will be wired to backend auth in a future release.
    setTimeout(() => {
      setLoading(false);
      Alert.alert(
        'Coming soon',
        'Business login will let you manage your listing, hours, and contact details. Contact admin to register your business in the meantime.',
      );
    }, 600);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()}>
            <Ionicons name="close" size={rs(24)} color={Colors.text} />
          </TouchableOpacity>

          <View style={styles.iconWrap}>
            <Ionicons name="storefront" size={rs(40)} color={Colors.secondary} />
          </View>
          <Text style={styles.title}>Business Login</Text>
          <Text style={styles.subtitle}>
            For service providers to manage their ParentConnect listing
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Business email"
            placeholderTextColor={Colors.textMuted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor={Colors.textMuted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <TouchableOpacity
            style={[styles.loginBtn, loading && { opacity: 0.6 }]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.loginBtnText}>Sign In</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.xl, gap: Spacing.md },
  closeBtn: { alignSelf: 'flex-end' },
  iconWrap: {
    width: rs(80), height: rs(80), borderRadius: Radius.xl,
    backgroundColor: '#fff7ed', alignSelf: 'center',
    alignItems: 'center', justifyContent: 'center', ...Shadow.md,
  },
  title: { fontSize: FontSize.h1, fontWeight: '800', color: Colors.text, textAlign: 'center' },
  subtitle: { fontSize: FontSize.md, color: Colors.textSecondary, textAlign: 'center', marginBottom: Spacing.md },
  input: {
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.md,
    fontSize: FontSize.md, color: Colors.text,
    borderWidth: 1, borderColor: Colors.border,
  },
  loginBtn: {
    backgroundColor: Colors.secondary, borderRadius: Radius.full,
    paddingVertical: Spacing.md, alignItems: 'center', marginTop: Spacing.sm,
    minHeight: rs(52),
  },
  loginBtnText: { color: '#fff', fontSize: FontSize.lg, fontWeight: '700' },
});
