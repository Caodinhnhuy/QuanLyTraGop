import React, { useEffect, useState } from 'react';
import {
  Alert,
  AlertButton,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors } from '../theme/colors';

interface AlertRequest {
  title: string;
  message?: string;
  buttons?: AlertButton[];
}

type Listener = (req: AlertRequest) => void;

let activeListener: Listener | null = null;

export function appAlert(
  title: string,
  message?: string,
  buttons?: AlertButton[]
): void {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }

  if (activeListener) {
    activeListener({ title, message, buttons });
  } else if (typeof window !== 'undefined') {
    window.alert([title, message].filter(Boolean).join('\n\n'));
  }
}

export function WebAlertHost() {
  const [queue, setQueue] = useState<AlertRequest[]>([]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const listener: Listener = (req) => {
      setQueue((prev) => [...prev, req]);
    };
    activeListener = listener;
    return () => {
      if (activeListener === listener) {
        activeListener = null;
      }
    };
  }, []);

  if (Platform.OS !== 'web' || queue.length === 0) {
    return null;
  }

  const current = queue[0];
  const buttons: AlertButton[] =
    current.buttons && current.buttons.length > 0
      ? current.buttons
      : [{ text: 'OK' }];

  const handlePress = (btn: AlertButton) => {
    setQueue((prev) => prev.slice(1));
    btn.onPress?.();
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => setQueue((prev) => prev.slice(1))}
    >
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <Text style={styles.title}>{current.title}</Text>
          {current.message ? (
            <Text style={styles.message}>{current.message}</Text>
          ) : null}

          <View
            style={[
              styles.buttonsWrap,
              buttons.length === 2 && styles.buttonsRow,
            ]}
          >
            {buttons.map((btn, idx) => {
              const isCancel = btn.style === 'cancel';
              const isDestructive = btn.style === 'destructive';
              return (
                <TouchableOpacity
                  key={`${idx}_${btn.text}`}
                  style={[
                    styles.btn,
                    buttons.length === 2 && styles.btnHalf,
                    isCancel
                      ? styles.btnCancel
                      : isDestructive
                        ? styles.btnDanger
                        : styles.btnPrimary,
                  ]}
                  onPress={() => handlePress(btn)}
                >
                  <Text
                    style={[
                      styles.btnText,
                      isCancel
                        ? { color: Colors.textPrimary }
                        : isDestructive
                          ? { color: Colors.danger }
                          : { color: '#FFFFFF' },
                    ]}
                  >
                    {btn.text || 'OK'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  buttonsWrap: {
    marginTop: 18,
    gap: 8,
  },
  buttonsRow: {
    flexDirection: 'row',
  },
  btn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnHalf: {
    flex: 1,
  },
  btnPrimary: {
    backgroundColor: Colors.primary,
  },
  btnCancel: {
    backgroundColor: Colors.neutralSoft,
  },
  btnDanger: {
    backgroundColor: Colors.dangerSoft,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
