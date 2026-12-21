/**
 * /api/scheduled-publish — runs the scheduled publish and unpublish jobs
 * that are due.
 *
 * Why it exists: Pages and Posts offer "Schedule publish" in the admin
 * (versions.drafts.schedulePublish). Picking a time there only stores a job
 * in the payload-jobs table; something still has to run the jobs that have
 * come due, and nothing did. Vercel Cron now calls this address every five
 * minutes (see vercel.json).
 *
 * Why a route of its own and not Payload's /api/payload-jobs/run: that one
 * is served by the REST catch-all, behind the STOP-GAP gate
 * (src/access/stopgapGate.ts), which lets no caller without a login
 * through. Vercel Cron has no login. The gate is left exactly as it is.
 *
 * Who may call it: only a request that carries
 * "Authorization: Bearer <CRON_SECRET>". Vercel adds that header to its cron
 * calls by itself when the project has a CRON_SECRET. With no CRON_SECRET
 * set, this route answers 503 to everyone, so a missing setting can never
 * leave it open.
 *
 * The jobs run through Payload's local API inside this Next.js request, so
 * the revalidate hooks of Pages and Posts refresh the public pages the way
 * they do after a Publish click in the admin.
 *
 * The answer carries counts only, never a document.
 */
import configPromise from '@payload-config'
import { timingSafeEqual } from 'node:crypto'
import { getPayload } from 'payload'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Most jobs handled in one call. The rest wait for the next call. */
const MAX_JOBS_PER_RUN = 10

const sameText = (given: string, expected: string): boolean => {
  const a = Buffer.from(given)
  const b = Buffer.from(expected)

  return a.length === b.length && timingSafeEqual(a, b)
}

export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET

  if (!secret) {
    return Response.json({ message: 'Not set up.' }, { status: 503 })
  }

  if (!sameText(request.headers.get('authorization') ?? '', `Bearer ${secret}`)) {
    return Response.json({ message: 'Unauthorized' }, { status: 401 })
  }

  try {
    const payload = await getPayload({ config: configPromise })
    const result = await payload.jobs.run({ limit: MAX_JOBS_PER_RUN })
    const statuses = Object.values(result.jobStatus ?? {}).map(({ status }) => status)
    const failed = statuses.filter((status) => status !== 'success').length

    if (failed > 0) {
      payload.logger.error(`scheduled-publish: ${failed} of ${statuses.length} job(s) failed`)
    }

    return Response.json({
      failed,
      ok: true,
      ran: statuses.length,
      remaining: result.remainingJobsFromQueried,
    })
  } catch (error) {
    console.error('scheduled-publish: run failed', error)

    return Response.json({ ok: false }, { status: 500 })
  }
}
