import { broadcast } from '../../shared/community-daily';

// Unregistered staging adapter. The caller supplies a local sink, never the live notification cron.
export async function stageStudyPost(
  db: D1Database,
  now: number,
  deliver: (post: ReturnType<typeof broadcast>) => Promise<boolean>,
) {
  if (new Date(now).getUTCHours() !== 16) return 'outside-window';
  const post = broadcast(now);
  const claim = await db
    .prepare("INSERT OR IGNORE INTO community_daily_posts(id,state) VALUES(?,'claimed')")
    .bind(post.id)
    .run();
  if (!claim.meta.changes) return 'already-claimed';
  let state = 'review';
  try {
    if (await deliver(post)) state = 'confirmed';
  } catch {
    /* ambiguous result: don't resend automatically */
  }
  await db.prepare('UPDATE community_daily_posts SET state=? WHERE id=?').bind(state, post.id).run();
  return state;
}
