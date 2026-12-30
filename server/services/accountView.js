// What the app is told about the signed-in person's own account. Never the password or
// the reset fields.
const accountView = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  language: user.language,
  onboardingComplete: user.onboardingComplete,
  dailyNewPages: user.dailyNewPages,
  offDays: user.offDays,
  reviewIntensity: user.reviewIntensity,
  recentReviewCount: user.recentReviewCount,
  cycleReviewCount: user.cycleReviewCount,
  cycleReviewStartPage: user.cycleReviewStartPage,
  memorizationDirection: user.memorizationDirection,
  newMemorizationStartPage: user.newMemorizationStartPage,
  pauseNewMemorization: user.pauseNewMemorization,
  pausedFromOnboarding: user.pausedFromOnboarding,
  currentStreak: user.currentStreak,
  leaderboardOptIn: user.leaderboardOptIn,
  displayName: user.displayName,
});

module.exports = { accountView };
