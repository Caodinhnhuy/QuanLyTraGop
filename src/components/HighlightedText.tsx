import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import { normalizeSearchText } from '../utils/formatters';

interface HighlightedTextProps {
  text: string;
  query?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}

/**
 * Highlights query tokens inside Vietnamese text regardless of diacritics.
 */
export function HighlightedText({
  text,
  query,
  style,
  numberOfLines,
}: HighlightedTextProps) {
  const normQuery = normalizeSearchText(query ?? '');
  if (!normQuery || !text) {
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {text}
      </Text>
    );
  }

  const tokens = Array.from(
    new Set(normQuery.split(/\s+/).filter((t) => t.length > 0))
  );

  // Map each original character index to its normalized equivalent range
  const charNorms: string[] = [];
  let normStr = '';
  const normToOrigIdx: number[] = [];

  for (let i = 0; i < text.length; i++) {
    const n = text[i]
      .toLowerCase()
      .replace(/đ/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    charNorms.push(n);
    for (let k = 0; k < n.length; k++) {
      normStr += n[k];
      normToOrigIdx.push(i);
    }
  }

  const highlightFlags = new Array<boolean>(text.length).fill(false);

  for (const tok of tokens) {
    let startAt = 0;
    while (startAt < normStr.length) {
      const found = normStr.indexOf(tok, startAt);
      if (found === -1) break;
      const endNorm = found + tok.length - 1;
      const origStart = normToOrigIdx[found];
      const origEnd = normToOrigIdx[endNorm];
      for (let idx = origStart; idx <= origEnd; idx++) {
        highlightFlags[idx] = true;
      }
      startAt = found + tok.length;
    }
  }

  // Group contiguous runs
  const segments: { text: string; highlighted: boolean }[] = [];
  let runStart = 0;
  let runFlag = highlightFlags[0] ?? false;

  for (let i = 1; i < text.length; i++) {
    if (highlightFlags[i] !== runFlag) {
      segments.push({ text: text.slice(runStart, i), highlighted: runFlag });
      runStart = i;
      runFlag = highlightFlags[i];
    }
  }
  if (text.length > 0) {
    segments.push({ text: text.slice(runStart), highlighted: runFlag });
  }

  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {segments.map((seg, idx) =>
        seg.highlighted ? (
          <Text key={idx} style={styles.highlight}>
            {seg.text}
          </Text>
        ) : (
          <React.Fragment key={idx}>{seg.text}</React.Fragment>
        )
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  highlight: {
    backgroundColor: '#FEF08A',
    color: '#111D35',
    borderRadius: 3,
  },
});
