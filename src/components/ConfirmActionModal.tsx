import { StyleSheet, Text } from 'react-native';
import { PRAKTO } from './AuthShell';
import { Button } from './Button';
import { ConfirmModal } from './ConfirmModal';
import type { NamaIkon } from './Ikon';

export interface ConfirmActionModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'success' | 'primary';
  ikon?: NamaIkon;
  loading?: boolean;
  errorMessage?: string | null;
}

/**
 * Modal konfirmasi reusable untuk aksi berdampak besar (menutup sesi, menolak izin,
 * atau mengubah status presensi praktikan) dengan perlindungan anti-klik-ganda.
 */
export function ConfirmActionModal({
  visible,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Batal',
  tone = 'primary',
  ikon = 'peringatan',
  loading = false,
  errorMessage,
}: ConfirmActionModalProps) {
  const buttonVariant =
    tone === 'danger' ? 'danger' : tone === 'success' ? 'success' : 'primary';
  const modalTone = tone === 'primary' ? 'info' : tone;

  return (
    <ConfirmModal
      visible={visible}
      onClose={loading ? () => {} : onClose}
      ikon={ikon}
      tone={modalTone}
      title={title}
      message={message}
      theme="light"
      actions={
        <>
          {!!errorMessage && <Text style={styles.errText}>{errorMessage}</Text>}
          <Button
            label={loading ? 'Memproses...' : confirmLabel}
            variant={buttonVariant}
            onPress={onConfirm}
            disabled={loading}
          />
          <Button
            label={cancelLabel}
            variant="ghost"
            onPress={onClose}
            disabled={loading}
          />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  errText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: PRAKTO.red,
    textAlign: 'center',
    marginBottom: 4,
  },
});
