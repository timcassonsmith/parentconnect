import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, ActivityIndicator, Platform,
} from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api/client';
import {
  MIN_SEARCH_RADIUS_M, MAX_SEARCH_RADIUS_M, DEFAULT_SEARCH_RADIUS_M,
  radiusToKm, kmToRadius, clampRadius, regionForRadius,
} from '../constants/searchRadius';
import { Colors, Spacing, Radius, FontSize } from '../constants/theme';
import { rs } from '../constants/responsive';

interface Props {
  location: string;
  onLocationChange?: (value: string) => void;
  radiusMeters: number;
  onRadiusChange: (meters: number) => void;
  locationPlaceholder?: string;
}

export default function LocationRadiusPicker({
  location,
  onLocationChange,
  radiusMeters,
  onRadiusChange,
  locationPlaceholder = 'e.g. Edge Hill, Cairns',
}: Props) {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [kmInput, setKmInput] = useState(String(radiusToKm(radiusMeters)));
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const km = radiusToKm(radiusMeters);

  useEffect(() => {
    setKmInput(String(km));
  }, [km]);

  useEffect(() => {
    const trimmed = location.trim();
    if (!trimmed) {
      setCoords(null);
      setGeoError('');
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setGeoLoading(true);
      setGeoError('');
      try {
        const result = await api.geocode(trimmed);
        setCoords({ lat: result.lat, lng: result.lng });
      } catch {
        setCoords(null);
        setGeoError('Could not find that location on the map.');
      } finally {
        setGeoLoading(false);
      }
    }, 700);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [location]);

  const applyKm = (raw: string) => {
    setKmInput(raw);
    const parsed = parseInt(raw, 10);
    if (!Number.isNaN(parsed) && parsed >= radiusToKm(MIN_SEARCH_RADIUS_M) && parsed <= radiusToKm(MAX_SEARCH_RADIUS_M)) {
      onRadiusChange(clampRadius(kmToRadius(parsed)));
    }
  };

  const handleKmBlur = () => {
    let parsed = parseInt(kmInput, 10);
    if (Number.isNaN(parsed)) parsed = radiusToKm(DEFAULT_SEARCH_RADIUS_M);
    parsed = Math.min(radiusToKm(MAX_SEARCH_RADIUS_M), Math.max(radiusToKm(MIN_SEARCH_RADIUS_M), parsed));
    onRadiusChange(kmToRadius(parsed));
    setKmInput(String(parsed));
  };

  return (
    <View style={styles.wrap}>
      {onLocationChange ? (
        <>
          <Text style={styles.label}>Default location</Text>
          <View style={styles.locRow}>
            <Ionicons name="location-outline" size={rs(18)} color={Colors.textSecondary} />
            <TextInput
              style={styles.locInput}
              placeholder={locationPlaceholder}
              placeholderTextColor={Colors.textMuted}
              value={location}
              onChangeText={onLocationChange}
            />
          </View>
        </>
      ) : null}

      <Text style={[styles.label, onLocationChange && { marginTop: Spacing.md }]}>
        Search radius
      </Text>

      <View style={styles.kmRow}>
        <Slider
          style={styles.slider}
          minimumValue={radiusToKm(MIN_SEARCH_RADIUS_M)}
          maximumValue={radiusToKm(MAX_SEARCH_RADIUS_M)}
          step={1}
          value={km}
          onValueChange={(v) => onRadiusChange(kmToRadius(Math.round(v)))}
          minimumTrackTintColor={Colors.primary}
          maximumTrackTintColor={Colors.border}
          thumbTintColor={Colors.primary}
        />
        <View style={styles.kmBox}>
          <TextInput
            style={styles.kmInput}
            value={kmInput}
            onChangeText={applyKm}
            onBlur={handleKmBlur}
            keyboardType="number-pad"
            maxLength={2}
          />
          <Text style={styles.kmUnit}>km</Text>
        </View>
      </View>

      <View style={styles.mapWrap}>
        {geoLoading ? (
          <View style={styles.mapPlaceholder}>
            <ActivityIndicator color={Colors.primary} />
            <Text style={styles.mapHint}>Loading map…</Text>
          </View>
        ) : coords ? (
          <MapView
            style={styles.map}
            region={regionForRadius(coords.lat, coords.lng, radiusMeters)}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
          >
            <Marker coordinate={{ latitude: coords.lat, longitude: coords.lng }} pinColor={Colors.primary} />
            <Circle
              center={{ latitude: coords.lat, longitude: coords.lng }}
              radius={radiusMeters}
              strokeColor={Colors.primary}
              fillColor="rgba(16, 185, 129, 0.15)"
              strokeWidth={2}
            />
          </MapView>
        ) : (
          <View style={styles.mapPlaceholder}>
            <Ionicons name="map-outline" size={rs(32)} color={Colors.textMuted} />
            <Text style={styles.mapHint}>
              {location.trim()
                ? geoError || 'Enter a suburb or city to preview your search area.'
                : 'Enter a location to see your search area on the map.'}
            </Text>
          </View>
        )}
        {coords ? (
          <View style={styles.mapBadge}>
            <Text style={styles.mapBadgeText}>{km} km radius</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.xs },
  label: { fontSize: FontSize.sm, fontWeight: '600', color: Colors.text },
  locRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.background, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    borderWidth: 1, borderColor: Colors.border,
  },
  locInput: { flex: 1, fontSize: FontSize.md, color: Colors.text, paddingVertical: Platform.OS === 'ios' ? rs(4) : 0 },
  kmRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  slider: { flex: 1, height: rs(40) },
  kmBox: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.background, borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: Spacing.sm, minWidth: rs(72),
  },
  kmInput: {
    fontSize: FontSize.lg, fontWeight: '700', color: Colors.text,
    minWidth: rs(28), textAlign: 'center', paddingVertical: rs(6),
  },
  kmUnit: { fontSize: FontSize.sm, color: Colors.textSecondary, marginLeft: rs(2) },
  mapWrap: {
    height: rs(200), borderRadius: Radius.lg, overflow: 'hidden',
    borderWidth: 1, borderColor: Colors.border, marginTop: Spacing.sm,
  },
  map: { flex: 1 },
  mapPlaceholder: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.background, padding: Spacing.md, gap: Spacing.sm,
  },
  mapHint: { fontSize: FontSize.sm, color: Colors.textSecondary, textAlign: 'center' },
  mapBadge: {
    position: 'absolute', bottom: Spacing.sm, alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: Radius.full,
    paddingHorizontal: Spacing.md, paddingVertical: rs(4),
  },
  mapBadgeText: { fontSize: FontSize.xs, fontWeight: '600', color: Colors.primary },
});
