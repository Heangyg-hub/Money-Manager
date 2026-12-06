const SalaryInfo = require('../models/SalaryInfo');

exports.getSalaryInfo = async (req, res) => {
    try {
        const { month, year } = req.query;
        let query = { userId: req.user.id };
        if (month !== undefined && year !== undefined) {
            query.month = Number(month);
            query.year = Number(year);
        }

        let info = await SalaryInfo.findOne(query).sort({ createdAt: -1 });
        
        // Fallback: If no salary for this specific month, find the most recent one overall for this user
        if (!info && month !== undefined && year !== undefined) {
            info = await SalaryInfo.findOne({ userId: req.user.id }).sort({ createdAt: -1 });
        }

        if (!info) {
            info = { salary: 0, currency: 'USD', symbol: '$', payrollType: 'monthly', payDay1: 10, payDay2: 25, showKHR: false, customKhrRate: 0, customBuyRate: 0, customSellRate: 0, useCustomRate: false };
        }
        res.json(info);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.updateSalaryInfo = async (req, res) => {
    try {
        const { month, year } = req.body;
        if (month === undefined || year === undefined) {
            return res.status(400).json({ message: 'Month and year are required' });
        }

        let info = await SalaryInfo.findOneAndUpdate(
            { userId: req.user.id, month: Number(month), year: Number(year) },
            { ...req.body, userId: req.user.id },
            { upsert: true, returnDocument: 'after' }
        );
        res.json(info);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
};
