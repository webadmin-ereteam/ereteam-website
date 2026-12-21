// Vercel Pro schedules at minute precision. Allow time for delivery and
// the job itself. Restore the additional hour if switching to Hobby.
export const CRON_GRACE_MS = 15 * 60_000;
