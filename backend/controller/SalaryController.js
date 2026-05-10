const SalaryInfo = require('../models/SalaryInfo');

exports.getSalaryInfo = async (req, res) => {
    try {
        const { month, year } = req.query;
        let query = {};
        if (month !== undefined && year !== undefined) {
            query = { month: Number(month), year: Number(year) };
        }

        let info = await SalaryInfo.findOne(query).sort({ createdAt: -1 });
        
        // Fallback: If no salary for this specific month, find the most recent one overall
        if (!info && query.month !== undefined) {
            info = await SalaryInfo.findOne().sort({ createdAt: -1 });
        }

        if (!info) {
            info = { salary: 0, currency: 'USD', symbol: '$', payrollType: 'monthly', showKHR: false, khrRate: 0 };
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
            { month: Number(month), year: Number(year) },
            req.body,
            { upsert: true, returnDocument: 'after' }
        );
        res.json(info);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
};
