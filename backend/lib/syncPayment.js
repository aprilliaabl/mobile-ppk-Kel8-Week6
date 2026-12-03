const { FieldValue, getDb } = require('./firebaseAdmin');
const { sendPushToUser } = require('./fcm');
const { mapMidtransStatus } = require('./midtrans');

function formatNominal(nominal) {
  return `Rp ${Math.round(Number(nominal || 0)).toLocaleString('id-ID')}`;
}

/**
 * Sinkronkan status transaksi Midtrans ke dokumen `denda` dan `riwayatPembayaran`
 * secara idempoten, tanpa mengubah status kehadiran di `presensi`.
 */
async function syncPaymentState({
  tagihanId,
  orderId,
  dendaData,
  midtransPayload,
}) {
  const db = getDb();
  const txStatus = String(midtransPayload.transaction_status || '').toLowerCase();
  const fraudStatus = String(midtransPayload.fraud_status || '').toLowerCase();
  const paymentType = midtransPayload.payment_type ? String(midtransPayload.payment_type) : undefined;
  const transactionId = midtransPayload.transaction_id ? String(midtransPayload.transaction_id) : undefined;
  const settlementTime = midtransPayload.settlement_time
    ? String(midtransPayload.settlement_time)
    : undefined;

  const mapped = mapMidtransStatus(txStatus, fraudStatus);
  const statusSebelumnya = dendaData.status;
  const nowIso = new Date().toISOString();

  // Jangan pernah menurunkan status tagihan yang sudah LUNAS atau DIBEBASKAN.
  const statusAkhir =
    statusSebelumnya === 'LUNAS' || statusSebelumnya === 'DIBEBASKAN'
      ? statusSebelumnya
      : mapped;

  const dendaPatch = {
    status: statusAkhir,
    orderIdMidtrans: orderId,
    midtransStatus: txStatus || dendaData.midtransStatus || 'pending',
    updatedAtIso: nowIso,
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (paymentType) dendaPatch.metodePembayaran = paymentType;
  if (transactionId) dendaPatch.midtransTransactionId = transactionId;
  if (statusAkhir === 'LUNAS') {
    dendaPatch.dibayarPada = dendaData.dibayarPada || settlementTime || nowIso;
  }

  const riwayatRef = db.collection('riwayatPembayaran').doc(orderId);
  const riwayatPatch = {
    id: orderId,
    orderIdMidtrans: orderId,
    tagihanId,
    praktikanId: dendaData.praktikanId,
    namaPraktikan: dendaData.namaPraktikan,
    sesiId: dendaData.sesiId,
    namaSesi: dendaData.namaSesi,
    kelas: dendaData.kelas,
    nominal: Math.round(Number(dendaData.nominal || 0)),
    tanggalTagihan: dendaData.tanggalTagihan || '',
    status: statusAkhir,
    midtransStatus: txStatus || 'pending',
    updatedAtIso: nowIso,
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (paymentType) riwayatPatch.metodePembayaran = paymentType;
  if (transactionId) riwayatPatch.midtransTransactionId = transactionId;
  if (statusAkhir === 'LUNAS') {
    riwayatPatch.dibayarPada = dendaPatch.dibayarPada;
    riwayatPatch.waktuSelesaiIso = nowIso;
  } else if (statusAkhir === 'FAILED') {
    riwayatPatch.waktuSelesaiIso = nowIso;
  }

  await Promise.all([
    db.collection('denda').doc(tagihanId).update(dendaPatch),
    riwayatRef.set(riwayatPatch, { merge: true }),
  ]);

  // Kirim push notification hanya ketika terjadi transisi status penting.
  if (statusSebelumnya !== statusAkhir) {
    if (statusAkhir === 'LUNAS') {
      await sendPushToUser(dendaData.praktikanId, {
        title: 'Pembayaran denda berhasil',
        body: `Denda ${dendaData.namaSesi} sebesar ${formatNominal(dendaData.nominal)} telah lunas.`,
        data: { tipe: 'pembayaran_lunas', tagihanId, orderId },
      });
    } else if (statusAkhir === 'FAILED') {
      await sendPushToUser(dendaData.praktikanId, {
        title: 'Pembayaran denda gagal',
        body: `Transaksi untuk ${dendaData.namaSesi} (${formatNominal(dendaData.nominal)}) gagal/kedaluwarsa. Silakan coba bayar ulang.`,
        data: { tipe: 'pembayaran_gagal', tagihanId, orderId },
      });
    }
  }

  return {
    status: statusAkhir,
    metodePembayaran: dendaPatch.metodePembayaran || dendaData.metodePembayaran,
    midtransStatus: dendaPatch.midtransStatus,
    dibayarPada: dendaPatch.dibayarPada || dendaData.dibayarPada,
  };
}

module.exports = { syncPaymentState };
