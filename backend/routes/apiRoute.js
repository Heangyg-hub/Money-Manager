const express = require('express');
const router = express.Router();
const { ExpenseController, SalaryController, CurrencyBankController, GoalController, PeriodSnapshotController, PayrollClaimController, StorageController, ExchangeRateController } = require('../controller/apiController');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect } = require('../middleware/authMiddleware');

const { put } = require('@vercel/blob');

// 1. Memory Storage (for Vercel/Production)
const memoryStorage = multer.memoryStorage();
const memoryUpload = multer({ storage: memoryStorage });

// 2. Disk Storage (for Local Development)
const uploadDir = path.join(__dirname, '..', 'public', 'uploads');
const diskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});
const diskUpload = multer({ storage: diskStorage });

// Use local disk if no token is found (Local Dev), otherwise use Memory for Blob upload
const blobToken = process.env.QBMVCRK27_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN;
const isProd = blobToken ? true : false;
const upload = isProd ? memoryUpload : diskUpload;

// Upload route
router.post('/upload', protect, upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

  if (isProd) {
    try {
      // Upload to Vercel Blob
      const blob = await put(req.file.originalname, req.file.buffer, {
        access: 'public',
        token: blobToken
      });
      return res.json({ imageUrl: blob.url });
    } catch (err) {
      console.error('Blob upload error:', err);
      return res.status(500).json({ message: 'Upload failed' });
    }
  }

  // Local storage response
  res.json({ imageUrl: `/uploads/${req.file.filename}` });
});

//expenses
router.get('/expenses', protect, ExpenseController.getExpenses);
router.post('/expenses', protect, ExpenseController.addExpense);
router.put('/expenses/:id', protect, ExpenseController.updateExpense);
router.delete('/expenses/:id', protect, ExpenseController.deleteExpense);

//salary
router.get('/salary', protect, SalaryController.getSalaryInfo);
router.post('/salary', protect, SalaryController.updateSalaryInfo);

//payroll claim (new paycheck period)
router.get('/payroll/claim-status', protect, PayrollClaimController.getClaimStatus);
router.post('/payroll/claim', protect, PayrollClaimController.claimSalary);
router.post('/payroll/delay', protect, PayrollClaimController.markSalaryDelayed);

//currency bank
router.get('/bank', protect, CurrencyBankController.getEntries);
router.post('/bank', protect, CurrencyBankController.addEntry);
router.post('/bank/p2p-transfer', protect, CurrencyBankController.p2pTransfer);
router.get('/bank/qr-notifications', protect, CurrencyBankController.getQrNotifications);
router.post('/bank/qr-notifications/mark-seen', protect, CurrencyBankController.markQrNotificationsSeen);
router.post('/bank/qr-notifications/:id/respond', protect, CurrencyBankController.respondToQrTransfer);
router.put('/bank/:id', protect, CurrencyBankController.updateEntry);
router.delete('/bank/:id', protect, CurrencyBankController.deleteEntry);

//goals
router.get('/goals', protect, GoalController.getGoals);
router.get('/goals/:id', protect, GoalController.getGoalById);
router.post('/goals', protect, GoalController.addGoal);
router.put('/goals/:id', protect, GoalController.updateGoal);
router.patch('/goals/:id/theme', protect, GoalController.updateGoalTheme);
router.delete('/goals/:id', protect, GoalController.deleteGoal);
router.post('/goals/:id/deposits', protect, GoalController.createDeposit);
router.get('/goals/:id/deposits', protect, GoalController.getDeposits);
router.post('/goals/:id/deposits/:depositId/place', protect, GoalController.placeDeposit);

//piggy bank themes
router.get('/themes', protect, GoalController.getThemes);
router.post('/themes/:id/unlock', protect, GoalController.unlockTheme);

//reports
router.get('/report/periods', protect, PeriodSnapshotController.getPeriods);
router.get('/report/periods/:periodKey', protect, PeriodSnapshotController.getPeriod);
router.post('/report/rebuild', protect, PeriodSnapshotController.rebuildPeriod);
router.get('/report/trend', protect, PeriodSnapshotController.getTrend);

// storage usage (per user, 512 MB quota)
router.get('/storage', protect, StorageController.getStorageUsage);

// per-user exchange rate settings (each user manages their own rates & banks)
router.get('/exchange-rate', protect, ExchangeRateController.getExchangeRateSetting);
router.put('/exchange-rate', protect, ExchangeRateController.updateExchangeRateSetting);

// Free Khmer neural TTS (msedge-tts primary + Google Translate TTS fallback)
const khmerTtsCache = new Map();
router.get('/tts/khmer', protect, async (req, res) => {
  const rawText = String(req.query.text || '').trim().slice(0, 240);
  if (!rawText) {
    return res.status(400).json({ message: 'Missing text parameter' });
  }
  const voiceParam = String(req.query.voice || 'female').toLowerCase();
  const voiceName = voiceParam === 'male' ? 'km-KH-PisethNeural' : 'km-KH-SreymomNeural';
  const cacheKey = `${voiceName}:${rawText}`;

  const cached = khmerTtsCache.get(cacheKey);
  if (cached) {
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.send(cached);
  }

  const sendAudio = (buf) => {
    if (khmerTtsCache.size >= 100) {
      const oldestKey = khmerTtsCache.keys().next().value;
      khmerTtsCache.delete(oldestKey);
    }
    khmerTtsCache.set(cacheKey, buf);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.send(buf);
  };

  try {
    const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(rawText);
    const chunks = [];
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('TTS timeout')), 8000);
      audioStream.on('data', (chunk) => chunks.push(chunk));
      audioStream.on('end', () => {
        clearTimeout(timeout);
        resolve();
      });
      audioStream.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });
    const buffer = Buffer.concat(chunks);
    if (buffer.length > 0) return sendAudio(buffer);
  } catch (edgeErr) {
    console.warn('msedge-tts Khmer failed, trying Google TTS fallback:', edgeErr.message);
  }

  try {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=km&client=tw-ob&q=${encodeURIComponent(rawText)}`;
    const gtRes = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (gtRes.ok) {
      const arrBuf = await gtRes.arrayBuffer();
      const buffer = Buffer.from(arrBuf);
      if (buffer.length > 0) return sendAudio(buffer);
    }
  } catch (gtErr) {
    console.warn('Google TTS Khmer fallback failed:', gtErr.message);
  }

  return res.status(502).json({ message: 'Khmer TTS unavailable' });
});

module.exports = router;
