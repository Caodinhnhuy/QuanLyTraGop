import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Colors } from '../theme/colors';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  centered?: boolean;
}

const DIMENSIONS = {
  sm: { width: 126, height: 32 },
  md: { width: 150, height: 39 },
  lg: { width: 210, height: 54 },
};

export function BrandLogo({ size = 'sm', centered = false }: BrandLogoProps) {
  const dim = DIMENSIONS[size];
  return (
    <View
      style={[
        styles.badge,
        size === 'lg' && styles.badgeLg,
        centered && { alignSelf: 'center' },
      ]}
    >
      <Image
        source={require('../../assets/company_logo.png')}
        style={{ width: dim.width, height: dim.height }}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: '#141416',
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.goldAccent,
    shadowColor: '#250910',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 3,
    alignSelf: 'flex-start',
  },
  badgeLg: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1.5,
  },
});
