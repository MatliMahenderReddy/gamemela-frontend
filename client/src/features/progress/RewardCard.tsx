import { ACHIEVEMENTS, type Reward } from '@gamemela/shared';

/** Shown on every results screen so all games pay out the same way. */
export function RewardCard({ reward, best }: { reward: Reward; best?: number }) {
  if (reward.duplicate || (reward.coins === 0 && reward.xp === 0)) return null;
  const unlocked = ACHIEVEMENTS.filter((a) => reward.newAchievements.includes(a.id));
  return (
    <section
      aria-label="Rewards"
      className="rounded-3xl bg-white p-4 text-center shadow-sm sm:p-5"
      data-testid="reward-card"
    >
      <p className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 font-display text-xl font-bold">
        <span>🪙 +{reward.coins} coins</span>
        <span>✨ +{reward.xp} XP</span>
      </p>
      {reward.newBest && best !== undefined && (
        <p className="mt-1 font-bold text-emerald-700">New best score: {best}!</p>
      )}
      {reward.leveledUp && (
        <p className="mt-1 font-bold text-indigo-700">👑 Level up! You are level {reward.level}.</p>
      )}
      {unlocked.map((a) => (
        <p key={a.id} className="mt-1 font-bold text-indigo-800">
          {a.emoji} Achievement unlocked: {a.title}
        </p>
      ))}
    </section>
  );
}
