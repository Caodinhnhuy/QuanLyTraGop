import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  centered?: boolean;
  variant?: 'light' | 'dark';
}

const DIMENSIONS = {
  sm: { width: 132, height: 34 },
  md: { width: 156, height: 40 },
  lg: { width: 210, height: 54 },
};

export function BrandLogo({
  size = 'sm',
  centered = false,
  variant = 'light',
}: BrandLogoProps) {
  const dim = DIMENSIONS[size];

  if (variant === 'light') {
    return (
      <View style={[styles.lightWrap, centered && { alignSelf: 'center' }]}>
        <Image
          source={require('../../assets/company_logo_light.png')}
          style={{ width: dim.width, height: dim.height }}
          resizeMode="contain"
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.darkBadge,
        size === 'lg' && styles.darkBadgeLg,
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
  lightWrap: {
    alignSelf: 'flex-start',
  },
  darkBadge: {
    backgroundColor: '#141416',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'flex-start',
  },
  darkBadgeLg: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1.5,
  },
});
