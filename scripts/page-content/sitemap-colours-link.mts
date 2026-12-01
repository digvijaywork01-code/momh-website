/**
 * PRODUCTION: adds "Colour's Story" to the Site Map page (/sitemap): one link
 * to /colours-story in its About column, right after The Architecture and
 * before Press. Run by hand on a developer's machine, never on Vercel.
 *
 * WHY: the Colour's Story (feat/colours-story-page, the page moved from
 * sunitashekhawat.com) is a new page of the Museum's story, and the Site Map
 * page lists every page. The same commit adds /colours-story to sitemap.xml
 * (src/app/sitemap.ts, code); the Site Map page is content in the database, so
 * it needs this script. The owner approved both on 1 Dec 2026.
 *
 * WHAT IT CHANGES, on that one page only, in the About column of its Site Map
 * block:
 *   before  Home, Our Story, Founder's Vision, The Art & Craftsmanship,
 *           The Architecture, Press, Testimonials
 *   after   Home, Our Story, Founder's Vision, The Art & Craftsmanship,
 *           The Architecture, Colour's Story, Press, Testimonials
 * The new link has no caption. The other links (ids included), the Support and
 * Visit columns, every other block, the title, the slug, the slug lock and the
 * SEO fields stay exactly as they are.
 *
 * ORDER:
 *   1. Release the Colour's Story first, as apply-production.mts's header says
 *      (COLOUR'S STORY): the migration, the photos, the page, then the deploy.
 *      Run this only AFTER that deploy is live and
 *      https://momhindia.org/colours-story returns 200: before it, the new link
 *      would open "page not found". The script stops when no published page has
 *      the slug colours-story, or when this checkout's newest migration is not
 *      the database's newest, but it cannot see the deploy itself: check the
 *      address by hand first.
 *   2. Make sure nobody has the Sitemap page open in the admin, in any tab (an
 *      idle tab holds the old page and would take the link out again on its
 *      next keystroke). Run this script from the deployed commit: a dry run,
 *      then APPLY (below).
 *   3. Purge Vercel's Data Cache (project Settings -> Data Cache). The live
 *      server caches each page's content for up to a year and this script
 *      cannot reach that cache, so until the purge /sitemap looks as before.
 *      After the purge it updates within 10 minutes (the page's revalidate
 *      time). The purge refetches every page's content once.
 *   4. Ten minutes after the purge, open https://momhindia.org/sitemap twice
 *      (the first visit can still show the old copy and starts the update).
 *      The second time the About column reads "... The Architecture, Colour's
 *      Story, Press ...", and Colour's Story opens the page. Run the dry run
 *      once more: it must print "Already done".
 *   sitemap.json in this commit carries the same link, so after step 2
 *   apply-production.mts prints "already there and identical, skip" for
 *   sitemap. Before step 2 its dry run reports sitemap as differing from
 *   sitemap.json (first at layout[3].columns[0].links (length)); that is
 *   expected until this script has run, and is why the Colour's Story's own
 *   APPLY (step 1) uses ONLY=colours-story ALLOW_PARTIAL=1.
 *
 * WHAT IT DOES
 *   - Dry run by default: prints the About column as it is and as it would
 *     be, and writes nothing. Check that its "database:" line is production's
 *     before copying the name into CONFIRM_DB: when DATABASE_URI is not set,
 *     Payload falls back to the .env in this checkout (your local database).
 *   - Writes only with APPLY=1 and CONFIRM_DB=<the database name it prints>.
 *   - Stops before any write unless the page is exactly as found on 1 Dec
 *     2026: one published page on /sitemap, its newest version is that
 *     published one (no unpublished draft), nobody has edited it in the admin
 *     in the last 5 minutes, its Site Map block and About column are there
 *     (found by id), the About column's links are exactly BEFORE (below), and
 *     the rest of the page matches its fingerprint REST (below; checked part
 *     by part, so a stop names the part that changed). A page whose About
 *     column already reads AFTER prints "Already done" and is left alone.
 *     It also stops unless exactly one published page has the slug
 *     colours-story, and unless the newest migration in this checkout is the
 *     newest one applied to the database, so a checkout behind production
 *     cannot drop fields it does not know. (A local *_local database on this
 *     Mac that Payload's dev-mode push keeps, ledger row "dev", skips that
 *     last check: its structure comes from the checkout, not from migrations.)
 *   - Writes through Payload, as a publish in the admin would, so the page's
 *     draft and version tables stay in step: the page is published again with
 *     one new version. The slug is given with the write, so it can never move
 *     the page.
 *   - One transaction: inside it the page is read back and checked (the About
 *     column reads AFTER, the rest still matches REST, no other save came in
 *     between); anything else rolls the whole write back. After the commit the
 *     page is read once more, outside the transaction.
 *   - Never changes the database structure: Payload's dev-mode schema push is
 *     off (NODE_ENV=production) and the config's onInit table bootstrap is
 *     skipped. Refuses when PAYLOAD_DROP_DATABASE is set.
 *   - Before writing, saves the whole page as it was in a record outside the
 *     repo (RECORD_DIR, default ~/momh-page-apply-records/<time>-sitemap-
 *     colours-link/). UNDO=<that folder> puts the About column back as it was,
 *     only in the same database (name, host and port), and only if the page is
 *     still exactly as that run left it: the same version, no draft, no admin
 *     edit lock under 5 minutes old. Purge the Data Cache again after an UNDO,
 *     and take the link out of sitemap.json in a follow-up commit.
 *
 * RUN from the repo root (Node 22), with production's DATABASE_URI:
 *   pnpm payload run scripts/page-content/sitemap-colours-link.mts                                  dry run
 *   APPLY=1 CONFIRM_DB=<database> pnpm payload run scripts/page-content/sitemap-colours-link.mts    add the link
 *   UNDO=<record folder> pnpm payload run scripts/page-content/sitemap-colours-link.mts             (dry run; add APPLY=1 CONFIRM_DB=<database> to put the column back)
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const SCRIPT = 'sitemap-colours-link'
const SLUG = 'sitemap'
const TARGET_SLUG = 'colours-story' // the page the new link opens
// The Site Map block on /sitemap and its About column, by id (production, 1 Dec 2026).
const SITEMAP_BLOCK_ID = '6ad8b69d72462ddaf55b86de'
const ABOUT_COLUMN_ID = '6ad8b69d72462ddaf55b86d1'

type Link = { id?: string; label: string; url: string; caption: string | null }
// The About column's links on production, read on 1 Dec 2026, in order.
const BEFORE: Link[] = [
  { id: '6ad8b69d72462ddaf55b86ca', label: 'Home', url: '/', caption: null },
  { id: '6ad8b69d72462ddaf55b86cb', label: 'Our Story', url: '/about', caption: null },
  { id: '6ad8b69d72462ddaf55b86cc', label: "Founder's Vision", url: '/founders-vision', caption: null },
  { id: '6ad8b69d72462ddaf55b86cd', label: 'The Art & Craftsmanship', url: '/art-and-craftsmanship', caption: null },
  { id: '6ad8b69d72462ddaf55b86ce', label: 'The Architecture', url: '/architecture', caption: null },
  { id: '6ad8b69d72462ddaf55b86cf', label: 'Press', url: '/press', caption: 'The Museum in the Press' },
  { id: '6ad8b69d72462ddaf55b86d0', label: 'Testimonials', url: '/testimonials', caption: "The Museum in Visitors' Words" },
]
// The new link (Payload gives it its id when it is written), right after The Architecture.
const NEW_LINK: Link = { label: "Colour's Story", url: '/colours-story', caption: null }
const AT = BEFORE.findIndex((l) => l.url === '/architecture') + 1
const AFTER: Link[] = [...BEFORE.slice(0, AT), NEW_LINK, ...BEFORE.slice(AT)]
// Fingerprint of everything else on the page, read from a fresh copy of
// production on 1 Dec 2026: the page's own fields (title, slug, slug lock,
// SEO, hero, dates; not updatedAt, which every save changes) and each block,
// with the About column's links left out (they are BEFORE or AFTER above).
// Empty values are left out, so a field added later that nobody fills in does
// not change it.
const REST: [string, string][] = [
  ['page fields', '5ea2b66bb2b05fe7'],
  ['block 1 imageBanner 6ae33e2bedceafc27d5fff08', '5c2701d5268966b2'],
  ['block 2 sectionIntro 6ad8b69d72462ddaf55b86c9', 'f1f459d18c8dae02'],
  ['block 3 divider 6ae33e2bedceafc27d5fff09', 'b9ed3865aadc7308'],
  ['block 4 siteMap 6ad8b69d72462ddaf55b86de', 'e0f93fd6b1588230'],
  ['block 5 textSection 6ad8b69d72462ddaf55b86df', 'd03ca2c7ef1f9dae'],
  ['block 6 divider 6ad8b69d72462ddaf55b86e0', 'fe5531b34c1215a7'],
  ['block 7 textSection 6ad8b69d72462ddaf55b86e1', '5e8d53f70c2ce15c'],
]
// Query-string settings the database address may carry; anything else (a
// port, a socket, a database name) could make it connect somewhere other
// than the name and host printed and confirmed.
const ALLOWED_PARAMS = new Set(['sslmode', 'ssl', 'connect_timeout', 'application_name'])
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]'])
const LOCK_SECONDS = 300 // an admin edit lock younger than this blocks every write

const APPLY = process.env.APPLY === '1'
const UNDO = process.env.UNDO
const RECORD_ROOT = process.env.RECORD_DIR || path.join(os.homedir(), 'momh-page-apply-records')

const fail = (msg: string): never => {
  console.error(`STOPPED: ${msg}`)
  process.exit(1)
}

// ── guards, before anything is loaded or connected ─────────────────────
for (const k of ['VERCEL', 'VERCEL_ENV', 'VERCEL_URL', 'AWS_LAMBDA_FUNCTION_NAME']) {
  if (process.env[k]) fail(`${k} is set; run this on a developer's machine, not on Vercel. Nothing was written.`)
}
if (process.env.PAYLOAD_DROP_DATABASE) fail('PAYLOAD_DROP_DATABASE is set; Payload would empty the database on connect. Nothing was written.')
if (UNDO !== undefined && !UNDO.trim()) fail('UNDO is set but empty. Nothing was written.')

let dbHost = ''
let dbName = ''
let dbPort = ''
let parsed: URL | null = null
try {
  parsed = new URL(process.env.DATABASE_URI || '')
} catch {
  fail('DATABASE_URI is unset or unparseable. Nothing was written.')
}
if (parsed) {
  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    fail(`DATABASE_URI is a ${parsed.protocol} address; only postgres:// is accepted. Nothing was written.`)
  }
  dbHost = parsed.hostname
  dbPort = parsed.port || '5432'
  dbName = decodeURIComponent(parsed.pathname.replace(/^\//, ''))
  // pg takes host, port and dbname from the query string ahead of the URL's
  // own, so the name printed (and confirmed) would not be the database written.
  for (const k of parsed.searchParams.keys()) {
    if (!ALLOWED_PARAMS.has(k)) fail(`DATABASE_URI sets ${k} in its query string. Nothing was written.`)
  }
}
if (!dbHost || dbHost.startsWith('/') || dbHost.toLowerCase().startsWith('%2f')) fail('DATABASE_URI names no network host. Nothing was written.')
if (!dbName) fail('DATABASE_URI names no database. Nothing was written.')
console.log(`database: ${dbName} on ${dbHost}:${dbPort}`)
console.log(`mode: ${UNDO ? `undo ${path.resolve(UNDO)}` : `add Colour's Story to /${SLUG}`}, ${APPLY ? 'WRITING' : 'dry run, nothing is written'}`)
if (APPLY && process.env.CONFIRM_DB !== dbName) {
  fail(`APPLY=1 needs CONFIRM_DB=${dbName} (the database above). Nothing was written.`)
}

// ── load ───────────────────────────────────────────────────────────────
const repo = process.cwd()
const configPath = path.join(repo, 'src', 'payload.config.ts')
if (!fs.existsSync(configPath)) fail(`run this from the MOMH repo root (no ${configPath})`)
// Production mode: Payload's dev-mode schema push never runs, so this script
// cannot change the database structure. The dependency check is dev-only noise
// here (email-resend vs payload versions, also on main).
Object.assign(process.env, { NODE_ENV: 'production', PAYLOAD_DISABLE_DEPENDENCY_CHECKER: 'true' })
const requireFromRepo = createRequire(path.join(repo, 'package.json'))
// The database must exist and hold a pages table BEFORE Payload connects:
// Payload's adapter creates a database that does not exist, so a mistyped name
// would otherwise make a new, empty database on that server.
{
  const pgEntry = createRequire(requireFromRepo.resolve('@payloadcms/db-postgres')).resolve('pg')
  const pg = (await import(pathToFileURL(pgEntry).href)).default
  const client = new pg.Client({ connectionString: process.env.DATABASE_URI })
  let table: string | null = null
  try {
    await client.connect()
    table = (await client.query("select to_regclass('public.pages')::text as t")).rows[0]?.t ?? null
  } catch (err) {
    fail(`cannot open ${dbName}: ${(err as Error).message}. Nothing was written.`)
  } finally {
    await client.end().catch(() => {})
  }
  if (!table) fail(`${dbName} has no pages table; is it the right database? Nothing was written.`)
}
const payloadEntry = requireFromRepo.resolve('payload')
const { getPayload } = await import(pathToFileURL(payloadEntry).href)
const { default: config } = await import(pathToFileURL(configPath).href)
// disableOnInit: the config's onInit runs table DDL (the newsletter bootstrap);
// the live site already does that on every cold boot, so skip it here.
const payload = await getPayload({ config, disableOnInit: true })
const context = { disableRevalidate: true } // the live server's cache cannot be reached from here

type Doc = Record<string, unknown>
type Block = Doc & { blockType: string; id?: string }
type Req = { transactionID: number | string }

// Keys sorted at every level, so two reads of the same document compare equal.
const stable = (v: unknown): string =>
  Array.isArray(v)
    ? `[${v.map(stable).join(',')}]`
    : v && typeof v === 'object'
      ? `{${Object.keys(v)
          .sort()
          .map((k) => `${JSON.stringify(k)}:${stable((v as Doc)[k])}`)
          .join(',')}}`
      : JSON.stringify(v)

// Every value in `want` must be in `got`. Returns the path of the first
// difference, or null.
const firstDifference = (got: unknown, want: unknown, at = ''): string | null => {
  if (Array.isArray(want)) {
    if (!Array.isArray(got) || got.length !== want.length) return `${at} (length)`
    for (let i = 0; i < want.length; i++) {
      const d = firstDifference(got[i], want[i], `${at}[${i}]`)
      if (d) return d
    }
    return null
  }
  if (want && typeof want === 'object') {
    if (!got || typeof got !== 'object') return at || '(document)'
    for (const k of Object.keys(want)) {
      const d = firstDifference((got as Doc)[k], (want as Doc)[k], at ? `${at}.${k}` : k)
      if (d) return d
    }
    return null
  }
  return stable(got) === stable(want) ? null : at
}

// Empty and missing are the same here (Payload reads an empty caption as null).
const dropEmpty = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(dropEmpty)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v)
            .filter(([, x]) => x !== null && x !== undefined)
            .map(([k, x]) => [k, dropEmpty(x)]),
        )
      : v

// The About column's links compared with a list above: label, address and
// caption exactly, and the id wherever the list names one (the new link's id
// is Payload's choice).
const sameLinks = (got: Doc[], want: Link[]): boolean =>
  got.length === want.length &&
  want.every((w, i) => stable(dropEmpty(w.id ? got[i] : { ...got[i], id: undefined })) === stable(dropEmpty(w)))

const describeLinks = (links: (Doc | Link)[]): string =>
  links
    .map((l, i) => {
      const caption = l.caption ? `, caption "${String(l.caption)}"` : ''
      const id = l.id ? `id ${String(l.id)}` : 'new'
      return `    ${i + 1}. ${String(l.label)} -> ${String(l.url)}${caption} (${id})`
    })
    .join('\n')

// The Site Map block and its About column, found by id. Null when either is gone.
const aboutLinks = (page: Doc): Doc[] | null => {
  const block = ((page.layout as Block[]) || []).find((b) => b.id === SITEMAP_BLOCK_ID)
  if (!block || block.blockType !== 'siteMap') return null
  const column = ((block.columns as Doc[]) || []).find((c) => c.id === ABOUT_COLUMN_ID)
  if (!column || column.title !== 'About') return null
  return (column.links as Doc[]) || []
}
const missingAbout = `no Site Map block ${SITEMAP_BLOCK_ID} with the About column ${ABOUT_COLUMN_ID}`

// The page's layout with the About column's links replaced.
const withLinks = (layout: Block[], links: unknown[]): Block[] =>
  layout.map((b) =>
    b.id !== SITEMAP_BLOCK_ID
      ? b
      : { ...b, columns: ((b.columns as Doc[]) || []).map((c) => (c.id === ABOUT_COLUMN_ID ? { ...c, links } : c)) },
  )

// The rest of the page, part by part: its own fields, then each block (the
// Site Map block without the About column's links).
const fingerprint = (v: unknown): string => createHash('sha256').update(stable(dropEmpty(v))).digest('hex').slice(0, 16)
const restParts = (page: Doc): [string, string][] => {
  const fields: Doc = { ...page }
  delete fields.layout
  delete fields.updatedAt
  const layout = (page.layout as Block[]) || []
  return [
    ['page fields', fingerprint(fields)],
    ...layout.map((b, i): [string, string] => [
      `block ${i + 1} ${b.blockType} ${String(b.id)}`,
      fingerprint(b.id === SITEMAP_BLOCK_ID ? withLinks([b], [])[0] : b),
    ]),
  ]
}
// Null when the rest of the page matches REST, else the first part that differs.
const restDifference = (page: Doc, want: [string, string][] = REST): string | null => {
  const got = restParts(page)
  const n = Math.max(got.length, want.length)
  for (let i = 0; i < n; i++) {
    if (!got[i]) return `${want[i][0]} is missing`
    if (!want[i]) return `${got[i][0]} is new`
    if (got[i][0] !== want[i][0]) return `${want[i][0]} is now ${got[i][0]}`
    if (got[i][1] !== want[i][1]) return `${want[i][0]} has changed`
  }
  return null
}

const recentLock = async (id: number | string): Promise<boolean> => {
  const locks = await payload.find({
    collection: 'payload-locked-documents',
    where: { and: [{ 'document.relationTo': { equals: 'pages' } }, { 'document.value': { equals: id } }] },
    depth: 0,
    limit: 10,
  })
  return locks.docs.some(
    (l: { updatedAt?: string }) => Date.now() - new Date(l.updatedAt || 0).getTime() < LOCK_SECONDS * 1000,
  )
}

// The page's newest saved versions, newest first (Payload writes one on every
// save and autosave, so a newer one means someone has saved or started a draft).
const latestVersions = async (id: number | string, req?: Req, limit = 1): Promise<Doc[]> =>
  (
    await payload.findVersions({
      collection: 'pages',
      where: { parent: { equals: id } },
      sort: '-createdAt',
      limit,
      depth: 0,
      ...(req ? { req } : {}),
    })
  ).docs as Doc[]

// What to do when the page has a draft: never publish it as it stands.
const DRAFT_ADVICE =
  'Do NOT publish that draft as it stands: someone may still be editing it, and a page with the slug lock on ' +
  `would move off /${SLUG}. Ask a developer, or in the admin check the slug is ${SLUG} and nothing else changed, ` +
  'publish, then run this again (it stops if the rest of the page changed).'

// The live page, read twice: as published and as its newest draft. They must
// be the same document, or someone has unpublished changes in the admin.
// Returns the page and the id of its newest version, for the write to check.
const readPage = async (): Promise<{ page: Doc; versionId: unknown }> => {
  const live = await payload.find({ collection: 'pages', where: { slug: { equals: SLUG } }, depth: 0, limit: 5 })
  if (live.docs.length !== 1) fail(`${live.docs.length} published pages use /${SLUG}; expected 1. Nothing was written.`)
  const page = live.docs[0] as Doc
  if (page._status !== 'published') fail(`page ${String(page.id)} is not published (${String(page._status)}). Nothing was written.`)
  const newest = (await payload.findByID({ collection: 'pages', id: page.id as number, draft: true, depth: 0 })) as Doc
  if (stable(newest) !== stable(page)) {
    const moved = newest.slug !== SLUG ? ` Its newest draft has the slug "${String(newest.slug)}".` : ''
    fail(`page ${String(page.id)} has unpublished changes (a newer draft).${moved} ${DRAFT_ADVICE} Nothing was written.`)
  }
  const version = (await latestVersions(page.id as number))[0]
  const v = (version?.version ?? {}) as Doc
  if (!version || v._status !== 'published' || v.slug !== SLUG) {
    fail(`page ${String(page.id)}'s newest version is not its published one (a draft or an older version is newer). ${DRAFT_ADVICE} Nothing was written.`)
  }
  if (await recentLock(page.id as number)) {
    fail(`page ${String(page.id)} was edited in the admin in the last 5 minutes. Close it in every tab and wait 5 minutes. Nothing was written.`)
  }
  return { page, versionId: version?.id }
}

// A checkout whose fields lag the database would re-save the page's blocks
// without the fields it does not know, so the newest migration here must be
// the newest one applied there.
const checkMigrations = async (): Promise<void> => {
  const files = fs
    .readdirSync(path.join(repo, 'src', 'migrations'))
    .filter((f) => /^\d{8}_\d{6}.*\.ts$/.test(f))
    .map((f) => f.replace(/\.ts$/, ''))
    .sort()
  const ledger = (await payload.find({ collection: 'payload-migrations', depth: 0, limit: 1000, pagination: false })).docs as {
    name?: string
    batch?: number
  }[]
  // A database kept by Payload's dev-mode push holds the ledger row "dev"
  // (batch -1) and takes its structure from the checkout that pushed into it,
  // not from migration files, so its ledger says nothing about its fields.
  // Production never holds that row (Vercel never pushes): only a *_local
  // database on this Mac is let through on it.
  if (ledger.some((m) => m.name === 'dev' && m.batch === -1)) {
    if (!LOCAL_HOSTS.has(dbHost) || !dbName.endsWith('_local')) {
      fail(`${dbName} on ${dbHost} holds Payload's dev-push ledger row "dev" but is not a local *_local database. Ask a developer. Nothing was written.`)
    }
    console.log('migrations: a local database kept by dev-mode push (ledger row "dev"), so the migration check is skipped')
    return
  }
  const applied = ledger
    .map((m) => String(m.name))
    .filter((n) => /^\d{8}_\d{6}/.test(n))
    .sort()
  const newestHere = files.at(-1)
  const there = applied.at(-1)
  if (!newestHere || newestHere !== there) {
    fail(`this checkout's newest migration is ${newestHere}, the database's is ${there}. Run this from the deployed commit. Nothing was written.`)
  }
}

// The page the new link opens must be there and published, or the link would
// open "page not found".
const checkTarget = async (): Promise<void> => {
  const found = await payload.find({ collection: 'pages', where: { slug: { equals: TARGET_SLUG } }, depth: 0, limit: 5 })
  const published = (found.docs as Doc[]).filter((d) => d._status === 'published')
  if (found.docs.length !== 1 || published.length !== 1) {
    fail(
      `${published.length} published page(s) on /${TARGET_SLUG} (${found.docs.length} in all); expected exactly 1. Release the ` +
        "Colour's Story first (apply-production.mts, then its deploy): until then the new link would open \"page not found\". Nothing was written.",
    )
  }
  console.log(`/${TARGET_SLUG}: page ${String(published[0].id)}, published`)
}

// One transaction: `work` writes and checks with the request it is given; if
// it throws, the whole write is rolled back. Payload's commit does not report
// a failure, so callers read the page again afterwards, outside it.
const inOneTransaction = async (work: (req: () => Req) => Promise<void>): Promise<void> => {
  const transactionID = await payload.db.beginTransaction()
  if (!transactionID) throw new Error('the database gave no transaction')
  try {
    await work(() => ({ transactionID }))
    await payload.db.commitTransaction(transactionID)
  } catch (err) {
    await payload.db.rollbackTransaction(transactionID).catch(() => {})
    throw err
  }
}

const readBack = async (id: unknown, req?: Req): Promise<Doc> =>
  (await payload.findByID({ collection: 'pages', id: id as number, depth: 0, ...(req ? { req } : {}) })) as Doc

// ── UNDO: put the About column back as one earlier run found it ────────
if (UNDO) {
  const dir = path.resolve(UNDO)
  const recordFile = path.join(dir, 'record.json')
  if (!fs.existsSync(recordFile)) fail(`${dir} is not a record made by this script (no record.json). Nothing was written.`)
  let record: Doc = {}
  try {
    record = JSON.parse(fs.readFileSync(recordFile, 'utf8'))
  } catch (err) {
    fail(`cannot read ${recordFile}: ${(err as Error).message}. Nothing was written.`)
  }
  if (record.script !== SCRIPT) fail(`${dir} was not made by this script. Nothing was written.`)
  if (record.database !== dbName || record.host !== dbHost || record.port !== dbPort) {
    fail(`that record is of ${String(record.database)} on ${String(record.host)}:${String(record.port)}, not ${dbName} on ${dbHost}:${dbPort}. Nothing was written.`)
  }
  if (!record.after || record.afterVersionId === undefined) {
    fail('that run did not finish (no read-back in its record). Check the page in the admin. Nothing was written.')
  }
  const before = record.before as Doc
  const beforeLayout = before.layout as Block[]
  const beforeLinks = aboutLinks(before) ?? fail(`that record's page has ${missingAbout}. Nothing was written.`)
  await checkMigrations()
  const { page, versionId } = await readPage()
  if (page.id !== record.pageId) fail(`/${SLUG} is now page ${String(page.id)}, not ${String(record.pageId)}. Nothing was written.`)
  if (stable(page.layout) === stable(beforeLayout)) {
    console.log(`page ${String(page.id)}: the About column is already as it was before that run. Nothing to do.`)
    process.exit(0)
  }
  if (stable(page) !== stable(record.after)) fail(`page ${String(page.id)} has changed since that run. Nothing was written.`)
  if (versionId !== record.afterVersionId) fail(`page ${String(page.id)} has a newer version than that run's. Nothing was written.`)
  console.log(`page ${String(page.id)} unchanged since that run (${String(record.startedAt)}). About column now:`)
  console.log(describeLinks(aboutLinks(page) || []))
  console.log('would become, as before that run:')
  console.log(describeLinks(beforeLinks))
  if (!APPLY) {
    console.log(`\nDry run. To put it back: UNDO=${dir} APPLY=1 CONFIRM_DB=${dbName} (same command)`)
    process.exit(0)
  }
  const id = page.id as number
  const want = { layout: beforeLayout, slug: SLUG, slugLock: before.slugLock, title: before.title, meta: before.meta, _status: 'published' }
  try {
    await inOneTransaction(async (req) => {
      if ((await latestVersions(id, req()))[0]?.id !== versionId) throw new Error(`page ${id} changed while this ran`)
      await payload.update({
        collection: 'pages',
        id,
        data: { layout: beforeLayout, slug: SLUG, _status: 'published' },
        context,
        overrideLock: false,
        depth: 0,
        req: req(),
      })
      const back = await readBack(id, req())
      const diff = firstDifference(back, want) || restDifference(back, restParts(before))
      if (diff) throw new Error(`page ${id} would read back differently (at ${diff})`)
      const versions = await latestVersions(id, req(), 2)
      if (versions[1]?.id !== versionId) throw new Error(`another save of page ${id} came in during the write`)
    })
  } catch (err) {
    fail(`${(err as Error).message}. Rolled back: nothing was written.`)
  }
  const back = await readBack(id)
  const diff = firstDifference(back, want)
  if (diff) fail(`page ${id} reads back differently after the commit (at ${diff}). Check it in the admin.`)
  record.undoneAt = new Date().toISOString()
  record.undoneVersionId = (await latestVersions(id))[0]?.id
  fs.writeFileSync(recordFile, `${JSON.stringify(record, null, 1)}\n`)
  console.log(`page ${id}: the About column is put back as it was before ${String(record.startedAt)}, published.`)
  console.log("\nDone. Now purge Vercel's Data Cache, as after the change, and take the link out of sitemap.json in a follow-up commit.")
  process.exit(0)
}

// ── ADD: checks first, then one write ──────────────────────────────────
await checkMigrations()
await checkTarget()
const { page, versionId: seenVersionId } = await readPage()
const id = page.id as number
console.log(`page ${id} "${String(page.title)}" on /${SLUG}, published; slug lock ${String(page.slugLock)}`)
const links = aboutLinks(page) ?? fail(`/${SLUG} has ${missingAbout}; the page was edited since 1 Dec 2026. Nothing was written.`)
const rest = restDifference(page)
if (rest) {
  console.error(`the rest of the page now reads:\n${restParts(page).map(([k, f]) => `  ['${k}', '${f}'],`).join('\n')}`)
  fail(`the rest of the page is not as on 1 Dec 2026 (${rest}); it was edited since. Nothing was written.`)
}
console.log(`rest of the page: ${REST.length} parts, each as on 1 Dec 2026`)
if (sameLinks(links, AFTER)) {
  console.log(`About column:\n${describeLinks(links)}`)
  console.log("\nAlready done: Colour's Story is in the About column. Nothing to do.")
  process.exit(0)
}
if (!sameLinks(links, BEFORE)) {
  console.error(`About column now:\n${describeLinks(links)}`)
  console.error(`expected (1 Dec 2026):\n${describeLinks(BEFORE)}`)
  fail('the About column is neither as on 1 Dec 2026 nor already done; it was edited since. Nothing was written.')
}
console.log(`About column now:\n${describeLinks(links)}`)
console.log(`will become:\n${describeLinks(AFTER)}`)
console.log('Nothing else on the page changes.')
if (!APPLY) {
  console.log(`\nDry run. To add the link: APPLY=1 CONFIRM_DB=${dbName} (same command)`)
  process.exit(0)
}

// record first, so the page can always be put back
const dir = path.join(RECORD_ROOT, `${new Date().toISOString().replace(/[:.]/g, '-')}-${SCRIPT}`)
const recordFile = path.join(dir, 'record.json')
const record: Doc = {
  script: SCRIPT,
  database: dbName,
  host: dbHost,
  port: dbPort,
  startedAt: new Date().toISOString(),
  pageId: id,
  before: page,
  beforeVersionId: seenVersionId,
}
const save = () => fs.writeFileSync(recordFile, `${JSON.stringify(record, null, 1)}\n`)
try {
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(recordFile, `${JSON.stringify(record, null, 1)}\n`, { flag: 'wx' })
} catch (err) {
  fail(`cannot write the record in ${dir}: ${(err as Error).message}. Nothing was written.`)
}
console.log(`record: ${dir}`)

const newLayout = withLinks(page.layout as Block[], [...links.slice(0, AT), { label: NEW_LINK.label, url: NEW_LINK.url }, ...links.slice(AT)])
// What the page must read after the write: the new column, and everything
// else as it was.
const checkAdded = (back: Doc): string | null => {
  const now = aboutLinks(back)
  if (!now) return missingAbout
  if (!sameLinks(now, AFTER)) return 'the About column'
  return (
    restDifference(back) ||
    firstDifference(back, { slug: SLUG, slugLock: page.slugLock, title: page.title, meta: page.meta, _status: 'published' })
  )
}
try {
  await inOneTransaction(async (req) => {
    // Nothing may have been saved on the page since the checks above.
    if ((await latestVersions(id, req()))[0]?.id !== seenVersionId) throw new Error(`page ${id} changed while this ran; run it again`)
    await payload.update({
      collection: 'pages',
      id,
      // The slug is given too, so the write can never move the page.
      data: { layout: newLayout, slug: SLUG, _status: 'published' },
      context,
      overrideLock: false,
      depth: 0,
      req: req(),
    })
    const diff = checkAdded(await readBack(id, req()))
    if (diff) throw new Error(`page ${id} would read back differently (at ${diff})`)
    const versions = await latestVersions(id, req(), 2)
    if ((versions[0]?.version as Doc | undefined)?._status !== 'published' || versions[1]?.id !== seenVersionId) {
      throw new Error(`another save of page ${id} came in during the write`)
    }
  })
} catch (err) {
  // A record of a run that changed nothing must not be there for a later UNDO.
  fs.rmSync(dir, { recursive: true, force: true })
  fail(`${(err as Error).message}. Rolled back: nothing was written.`)
}

// Read again on its own, after the commit.
const back = await readBack(id)
const now = aboutLinks(back)
if (now && sameLinks(now, BEFORE) && (await latestVersions(id))[0]?.id === seenVersionId) {
  fs.rmSync(dir, { recursive: true, force: true })
  fail('the commit did not reach the database: the page reads as before. Nothing was written. Run it again.')
}
record.after = back
record.afterVersionId = (await latestVersions(id))[0]?.id
record.newLinkId = (now || []).find((l) => l.url === NEW_LINK.url)?.id
save()
const diff = checkAdded(back)
if (diff) fail(`page ${id} reads back differently after the commit (at ${diff}). Put it back with UNDO=${dir} APPLY=1 CONFIRM_DB=${dbName}`)
console.log(`page ${id}: Colour's Story added to the About column after The Architecture, published, read back:`)
console.log(describeLinks(now || []))
console.log(`\nDone. Now purge Vercel's Data Cache (step 3). To put it back: UNDO=${dir} APPLY=1 CONFIRM_DB=${dbName} (same command)`)
process.exit(0)
