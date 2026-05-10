const express = require('express');
const router = express.Router();
const { ExpenseController, SalaryController, CurrencyBankController, GoalController, PeriodSnapshotController } = require('../controller/apiController');
const multer = require('multer');
const path = require('path');

const { put } = require('@vercel/blob');

// 1. Memory Storage (for Vercel/Production)
const memoryStorage = multer.memoryStorage();
const memoryUpload = multer({ storage: memoryStorage });

// 2. Disk Storage (for Local Development)
const diskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'public/uploads/');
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
router.post('/upload', upload.single('image'), async (req, res) => {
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
router.get('/expenses', ExpenseController.getExpenses);
router.post('/expenses', ExpenseController.addExpense);
router.put('/expenses/:id', ExpenseController.updateExpense);
router.delete('/expenses/:id', ExpenseController.deleteExpense);

//salary
router.get('/salary', SalaryController.getSalaryInfo);
router.post('/salary', SalaryController.updateSalaryInfo);

//currency bank
router.get('/bank', CurrencyBankController.getEntries);
router.post('/bank', CurrencyBankController.addEntry);
router.put('/bank/:id', CurrencyBankController.updateEntry);
router.delete('/bank/:id', CurrencyBankController.deleteEntry);

//goals
router.get('/goals', GoalController.getGoals);
router.post('/goals', GoalController.addGoal);
router.put('/goals/:id', GoalController.updateGoal);
router.delete('/goals/:id', GoalController.deleteGoal);

//reports
router.get('/report/periods', PeriodSnapshotController.getPeriods);
router.get('/report/periods/:periodKey', PeriodSnapshotController.getPeriod);
router.post('/report/rebuild', PeriodSnapshotController.rebuildPeriod);
router.get('/report/trend', PeriodSnapshotController.getTrend);

module.exports = router;
