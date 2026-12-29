// One-off cleanup for H-01: before account deletion covered every collection,
// deleted users left Bookmark and Annotation documents behind. This finds every
// document in a user-keyed collection whose userId no longer has a User, and —
// only when asked twice over — deletes them.
//
//   node scripts/cleanupOrphans.js --uri <mongodb-uri>           # dry run: counts only
//   node scripts/cleanupOrphans.js --uri <mongodb-uri> --apply   # deletes the orphans
//
// The database is never taken from .env or MONGODB_URI (see scripts/lib/target.js);
// the masked host is printed before anything connects. Take a backup first.
//
// "Orphaned" means "no User with that id in THIS database", so the wrong target
// makes everything look orphaned. --apply therefore refuses a URI that names no
// database (the driver would use "test") and a database with no users at all.

const mongoose = require('mongoose');
const { userKeyedModels } = require('../utils/userData');
const { databaseOf, runDirectly, targetCommand, withDatabase } = require('./lib/target');

// Per user-keyed collection: the userIds that have no User behind them and how
// many documents they hold. Documents with no userId at all are orphans too.
const findOrphans = async () => {
  const User = mongoose.model('User');
  const report = [];
  for (const model of userKeyedModels()) {
    const ownerIds = (await model.distinct('userId')).filter((id) => id != null);
    const existing = await User.find({ _id: { $in: ownerIds } }, { _id: 1 }).lean();
    const alive = new Set(existing.map((u) => String(u._id)));
    const orphanUserIds = ownerIds.filter((id) => !alive.has(String(id)));
    const filter = { $or: [{ userId: { $in: orphanUserIds } }, { userId: null }] };
    const count = await model.countDocuments(filter);
    const total = await model.estimatedDocumentCount();
    report.push({ model: model.modelName, orphanUserIds, count, total, filter });
  }
  return report;
};

// Deletes exactly what findOrphans reported, collection by collection.
const deleteOrphans = async (report) => {
  const deleted = {};
  for (const { model, filter, count } of report) {
    if (!count) { deleted[model] = 0; continue; }
    const res = await mongoose.model(model).deleteMany(filter);
    deleted[model] = res.deletedCount;
  }
  return deleted;
};

// The checks and the report, on a connected database. Answers the exit code.
const cleanUp = async (apply, log) => {
  const userCount = await mongoose.model('User').countDocuments();
  log(`Users: ${userCount}`);
  const report = await findOrphans();
  for (const r of report) log(`  ${r.model}: ${r.count} orphaned of ${r.total} document(s) from ${r.orphanUserIds.length} missing user(s)`);
  const total = report.reduce((n, r) => n + r.count, 0);
  log(`Total orphaned documents: ${total}`);
  if (total === 0) return 0;

  if (userCount === 0) {
    // With no users every document counts as orphaned: far likelier the wrong database than
    // a real cleanup.
    log('This database has no users, so every document above counts as orphaned. Check the database name in --uri.');
    if (apply) log('Refusing to delete with no users in the database.');
    return apply ? 1 : 0;
  }
  if (!apply) {
    log('Re-run with --apply to delete them.');
    return 0;
  }
  const deleted = await deleteOrphans(report);
  for (const [model, n] of Object.entries(deleted)) log(`  deleted ${n} from ${model}`);
  return 0;
};

const main = targetCommand({
  usage: 'Usage: node scripts/cleanupOrphans.js --uri <mongodb-uri> [--apply]',
  applies: 'orphaned documents will be deleted',
  work: async ({ uri, masked, apply }, log) => {
    if (!databaseOf(masked)) {
      log('Warning: the URI names no database, so the driver uses "test". Add /<database> to the URI.');
      if (apply) {
        log('Refusing to delete: the URI names no database.');
        return 1;
      }
    }
    return withDatabase(uri, () => cleanUp(apply, log));
  },
});

runDirectly(module, 'cleanupOrphans', main);

module.exports = { findOrphans, deleteOrphans, main };
