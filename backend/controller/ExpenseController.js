const Expense = require('../models/Expense');
const { rebuildSnapshot } = require('./PeriodSnapshotController');

/** Build a periodKey string from an expense document. */
function toPeriodKey(expense) {
    if (!expense.year && !expense.month) return null;
    const label = expense.periodLabel || '';
    if (label.startsWith('Period A')) return `${expense.year}-${expense.month}-A`;
    if (label.startsWith('Period B')) return `${expense.year}-${expense.month}-B`;
    return `${expense.year}-${expense.month}-monthly`;
}

exports.getExpenses = async (req, res) => {
    try {
        const expenses = await Expense.find().sort({ id: -1 });
        res.json(expenses);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.addExpense = async (req, res) => {
    try {
        const newExpense = new Expense(req.body);
        const savedExpense = await newExpense.save();
        res.status(201).json(savedExpense);

        // Async rebuild — don't block response
        const key = toPeriodKey(savedExpense);
        if (key) rebuildSnapshot(key).catch(() => {});
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
};

exports.updateExpense = async (req, res) => {
    try {
        const updatedExpense = await Expense.findOneAndUpdate({ id: req.params.id }, req.body, { returnDocument: 'after' });
        if (!updatedExpense) return res.status(404).json({ message: 'Expense not found' });
        res.json(updatedExpense);

        const key = toPeriodKey(updatedExpense);
        if (key) rebuildSnapshot(key).catch(() => {});
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
};

exports.deleteExpense = async (req, res) => {
    try {
        const deletedExpense = await Expense.findOneAndDelete({ id: req.params.id });
        if (!deletedExpense) return res.status(404).json({ message: 'Expense not found' });
        res.json({ message: 'Expense deleted' });

        const key = toPeriodKey(deletedExpense);
        if (key) rebuildSnapshot(key).catch(() => {});
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};
