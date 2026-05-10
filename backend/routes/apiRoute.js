const express = require('express');
const router = express.Router();
const { ExpenseController, SalaryController, CurrencyBankController, GoalController, PeriodSnapshotController } = require('../controller/apiController');
const multer = require('multer');
const path = require('path');

// Multer Config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'public/uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

// Upload route
router.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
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
