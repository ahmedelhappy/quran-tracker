const User = require('../models/User');
const UserProgress = require('../models/UserProgress');
const { runDirectly, targetCommand, withDatabase } = require('../scripts/lib/target');
const { addDays, startOfDay } = require('../utils/dates');

const DEMO_EMAIL = 'demo@qurantracker.com';
const DEMO_PASSWORD = 'demo123456';
const PLAN_DAYS = 90;
const DEMO_PAGES = 180;
const DEMO_STREAK = 14;
const FRIDAY = 5;
const MISSED_DAYS = new Set([6, 13, 21, 28, 35, 48, 55, 69, 76, 83]); // days of the plan with nothing done, as people have

const at = (date, hour) => {
  const d = startOfDay(date);
  d.setUTCHours(hour);
  return d;
};

const demoAccount = (now) => ({
  name: 'Abdullah (Demo)',
  password: DEMO_PASSWORD,
  dailyNewPages: 2,
  reviewIntensity: 'standard',
  offDays: [FRIDAY],
  onboardingComplete: true,
  planStartDate: startOfDay(addDays(now, -PLAN_DAYS)),
  currentStreak: DEMO_STREAK,
  lastActiveDate: at(addDays(now, -1), 20),
});

// Pages 1 to 180 over the 90 days: two a day, now and then one, none on Fridays or on the
// missed days. The last reviews are spread over the past two weeks.
const demoProgress = (userId, planStart, now) => {
  const rows = [];
  for (let day = 0; day < PLAN_DAYS; day++) {
    const date = at(addDays(planStart, day), 10);
    if (date.getUTCDay() === FRIDAY || MISSED_DAYS.has(day)) continue;

    const pagesThatDay = day % 11 === 0 ? 1 : 2;
    for (let i = 0; i < pagesThatDay && rows.length < DEMO_PAGES; i++) {
      const pageNumber = rows.length + 1;
      const lastReviewedDate = at(addDays(now, -1 - ((pageNumber * 7) % 14)), 10);
      rows.push({
        userId,
        pageNumber,
        status: 'memorized',
        memorizedDate: date,
        lastReviewedDate,
        reviewCount: 2 + (pageNumber % 4),
        createdAt: date,
        updatedAt: lastReviewedDate,
      });
    }
  }
  return rows;
};

// Resets the demo account (password, plan, streak) and replaces its progress. The target must
// be named on the command line (see scripts/lib/target.js): it used to take MONGODB_URI from
// .env, which locally is production (L-13).
//
//   node seed/demoData.js --uri <mongodb-uri>      (npm run seed:demo -- --uri <mongodb-uri>)
const seedDemo = (uri, log = console.log) => withDatabase(uri, async () => {
  log('Connected to MongoDB');
  const now = new Date();

  const existing = await User.findOne({ email: DEMO_EMAIL }).select('+password');
  const user = existing ?? new User({ email: DEMO_EMAIL });
  user.set(demoAccount(now));
  await user.save();
  log(`${existing ? 'Updated' : 'Created'} demo user:`, DEMO_EMAIL);

  // The raw collection, so createdAt can be a date in the past.
  const rows = demoProgress(user._id, user.planStartDate, now);
  await UserProgress.collection.deleteMany({ userId: user._id });
  await UserProgress.collection.insertMany(rows);

  log(`Seeded ${rows.length} memorized pages (pages 1–${rows.length})`);
  log('Demo account ready:');
  log(`  Email:    ${DEMO_EMAIL}`);
  log(`  Password: ${DEMO_PASSWORD}`);
  log(`  Streak:   ${DEMO_STREAK} days`);
  log('  Off days: Friday');
});

const main = targetCommand({
  usage: 'Usage: node seed/demoData.js --uri <mongodb-uri>',
  work: ({ uri }, log) => seedDemo(uri, log),
});

runDirectly(module, 'Seeding the demo account', main);

module.exports = { seedDemo, main };
