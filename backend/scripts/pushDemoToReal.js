import 'dotenv/config';
import mongoose from 'mongoose';

const SOURCE_DB = process.env.SOURCE_DB || 'khabari_demo';
const TARGET_DB = process.env.TARGET_DB || process.env.MONGODB_DB || 'e-commerce';

async function pushDemoToReal() {
    if (!process.env.MONGODB_URI) {
        throw new Error('MONGODB_URI is not set in environment.');
    }

    if (SOURCE_DB === TARGET_DB) {
        throw new Error(`Source and target databases must be different. Both are "${SOURCE_DB}".`);
    }

    console.log(`Connecting to MongoDB...`);
    console.log(`Source DB (Demo): "${SOURCE_DB}"`);
    console.log(`Target DB (Real): "${TARGET_DB}"\n`);

    const sourceConn = await mongoose.createConnection(process.env.MONGODB_URI, { dbName: SOURCE_DB }).asPromise();
    const targetConn = await mongoose.createConnection(process.env.MONGODB_URI, { dbName: TARGET_DB }).asPromise();

    const collections = await sourceConn.db.listCollections().toArray();
    const collectionNames = collections
        .map(c => c.name)
        .filter(name => !name.startsWith('system.'));

    console.log(`Found ${collectionNames.length} collections to process.\n`);

    const results = [];

    for (const colName of collectionNames) {
        const sourceCol = sourceConn.db.collection(colName);
        const targetCol = targetConn.db.collection(colName);

        const sourceCountBefore = await sourceCol.countDocuments();
        const targetCountBefore = await targetCol.countDocuments();

        // 1. Sync indexes
        try {
            const sourceIndexes = await sourceCol.indexes();
            for (const idx of sourceIndexes) {
                if (idx.name === '_id_') continue;
                const { key, name, unique, sparse, expireAfterSeconds, partialFilterExpression, background } = idx;
                const options = { name };
                if (unique) options.unique = true;
                if (sparse) options.sparse = true;
                if (expireAfterSeconds !== undefined) options.expireAfterSeconds = expireAfterSeconds;
                if (partialFilterExpression) options.partialFilterExpression = partialFilterExpression;
                if (background) options.background = true;

                try {
                    await targetCol.createIndex(key, options);
                } catch (idxErr) {
                    // Ignore if identical or already existing index with different options
                    console.log(`  [${colName}] Index note (${name}): ${idxErr.message}`);
                }
            }
        } catch (err) {
            console.warn(`  [${colName}] Error fetching indexes:`, err.message);
        }

        // 2. Transfer documents via upsert
        const docs = await sourceCol.find({}).toArray();
        let upsertedCount = 0;
        let modifiedCount = 0;

        if (docs.length > 0) {
            const batchSize = 500;
            for (let i = 0; i < docs.length; i += batchSize) {
                const batch = docs.slice(i, i + batchSize);
                const ops = batch.map(doc => ({
                    replaceOne: {
                        filter: { _id: doc._id },
                        replacement: doc,
                        upsert: true
                    }
                }));
                const res = await targetCol.bulkWrite(ops, { ordered: false });
                upsertedCount += (res.upsertedCount || 0);
                modifiedCount += (res.modifiedCount || 0);
            }
        }

        const targetCountAfter = await targetCol.countDocuments();

        results.push({
            collection: colName,
            sourceCount: sourceCountBefore,
            targetBefore: targetCountBefore,
            targetAfter: targetCountAfter,
            upserted: upsertedCount,
            updated: modifiedCount
        });
    }

    // Print summary
    console.log('='.repeat(80));
    console.log(`DATA SYNC SUMMARY: "${SOURCE_DB}" -> "${TARGET_DB}"`);
    console.log('='.repeat(80));
    console.table(results);

    // Verify critical user accounts
    console.log('\n--- User Accounts in Target DB ---');
    const targetUsers = await targetConn.db.collection('users').find({}, { projection: { name: 1, email: 1, role: 1 } }).toArray();
    console.table(targetUsers.map(u => ({ id: u._id.toString(), name: u.name, email: u.email, role: u.role })));

    await sourceConn.close();
    await targetConn.close();

    console.log(`\nSuccessfully pushed all data, users, and collections from "${SOURCE_DB}" to "${TARGET_DB}".`);
}

pushDemoToReal().catch(err => {
    console.error('Fatal migration error:', err);
    process.exit(1);
});

