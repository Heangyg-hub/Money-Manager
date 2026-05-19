const mongoose = require('mongoose');
const User = require('../models/User');
const Expense = require('../models/Expense');
const CurrencyBank = require('../models/CurrencyBank');
const Goal = require('../models/Goal');
const PeriodSnapshot = require('../models/PeriodSnapshot');
const SalaryInfo = require('../models/SalaryInfo');

const migrateLegacyData = async () => {
    try {
        // Find the first admin or first user
        let defaultUser = await User.findOne({ role: 'admin' }).sort({ createdAt: 1 });
        if (!defaultUser) {
            defaultUser = await User.findOne().sort({ createdAt: 1 });
        }
        
        if (!defaultUser) {
            console.log('[Migration] No user exists yet to associate legacy data with. Skipping migration.');
            return;
        }

        const userId = defaultUser._id;
        console.log(`[Migration] Migrating legacy data to user: ${defaultUser.username} (${userId})`);

        // Drop the old unique index on periodKey if it exists
        try {
            await mongoose.connection.db.collection('periodsnapshots').dropIndex('periodKey_1');
            console.log('[Migration] Successfully dropped old unique index periodKey_1');
        } catch (e) {
            // Index might not exist or already dropped, ignore
        }

        const models = [
            { name: 'Expense', model: Expense },
            { name: 'CurrencyBank', model: CurrencyBank },
            { name: 'Goal', model: Goal },
            { name: 'PeriodSnapshot', model: PeriodSnapshot },
            { name: 'SalaryInfo', model: SalaryInfo }
        ];

        for (const item of models) {
            const result = await item.model.updateMany(
                { userId: { $exists: false } },
                { $set: { userId } }
            );
            if (result.modifiedCount > 0) {
                console.log(`[Migration] Updated ${result.modifiedCount} documents in ${item.name}`);
            }
        }
        console.log('[Migration] Legacy data migration check complete.');
    } catch (err) {
        console.error('[Migration] Error migrating legacy data:', err.message);
    }
};

module.exports = migrateLegacyData;
