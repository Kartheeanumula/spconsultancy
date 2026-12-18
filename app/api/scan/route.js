import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import Parser from 'rss-parser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_ITEMS_PER_FEED = 25;
const MAX_FEEDS_PER_SCAN = 8;
const MAX_FEED_BYTES = 2_000_000;

function json(body, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function getAllowedHosts() {
  return (process.env.RSS_ALLOWED_HOSTS || 'news.google.com,himalayas.app')
    .split(',').map((host) => host.trim().toLowerCase()).filter(Boolean);
}

function hostIsAllowed(hostname) {
  const host = hostname.toLowerCase();
  return getAllowedHosts().some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

function validateFeedUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:') throw new Error('Only HTTPS RSS feed URLs are allowed.');
  if (url.username || url.password) throw new Error('RSS feed URLs must not contain embedded credentials.');
  if (!hostIsAllowed(url.hostname)) throw new Error(`Feed host ${url.hostname} is not in RSS_ALLOWED_HOSTS.`);
  return url;
}

async function fetchFeedText(value) {
  let current = validateFeedUrl(value);
  for (let redirects = 0; redirects <= 3; redirects += 1) {
    const response = await fetch(current, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(6000),
      headers: { 'User-Agent': 'SPConsultancyFeedReader/1.0 (+public RSS feed reader)', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location || redirects === 3) throw new Error('Feed redirect limit exceeded.');
      current = validateFeedUrl(new URL(location, current).toString());
      continue;
    }
    if (!response.ok) throw new Error(`Feed returned HTTP ${response.status}.`);
    const declaredLength = Number(response.headers.get('content-length') || 0);
    if (declaredLength > MAX_FEED_BYTES) throw new Error('Feed is larger than the 2 MB limit.');
    const body = await response.text();
    if (body.length > MAX_FEED_BYTES) throw new Error('Feed is larger than the 2 MB limit.');
    return body;
  }
  throw new Error('Unable to follow feed redirect.');
}

function stripMarkup(value = '') {
  return String(value).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim().slice(0, 900);
}

const KEYWORDS = {
  insurance_career: ['insurance advisor', 'insurance agent', 'insurance jobs', 'insurance career', 'insurance recruitment', 'insurance hiring', 'insurance company jobs', 'agency manager', 'bancassurance', 'health insurance jobs'],
  remote_work: ['work from home', 'remote job', 'remote jobs', 'work-from-home', 'part time job', 'part-time job', 'freelance opportunity', 'remote hiring'],
  health_insurance: ['health insurance', 'medical insurance', 'mediclaim', 'health cover', 'health policy', 'insurance premium', 'insurance claim'],
  insurance_comparison: ['compare health insurance', 'insurance comparison', 'best health insurance', 'health insurance plans', 'policy comparison', 'insurance quote'],
};

function classify(text, preferred) {
  const value = text.toLowerCase();
  const order = [preferred, 'insurance_career', 'remote_work', 'health_insurance', 'insurance_comparison'].filter((x, i, a) => x && a.indexOf(x) === i);
  for (const category of order) {
    const words = KEYWORDS[category] || [];
    if (words.some((word) => value.includes(word))) return category;
  }
  return null;
}

function createAdminClient() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function authorize(request) {
  const header = request.headers.get('authorization') || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token) return false;
  if (process.env.SCAN_SECRET && token === process.env.SCAN_SECRET) return true;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return false;
  const authClient = createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await authClient.auth.getUser(token);
  return Boolean(data?.user && !error);
}

async function scan(request) {
  if (!await authorize(request)) return json({ error: 'Unauthorized. Provide a valid team session or scheduler secret.' }, 401);
  let supabase;
  try { supabase = createAdminClient(); } catch (error) { return json({ error: error.message }, 500); }

  const { data: sources, error: sourceError } = await supabase
    .from('monitor_sources')
    .select('id,name,platform,feed_url,is_active,category')
    .eq('is_active', true)
    .limit(MAX_FEEDS_PER_SCAN);
  if (sourceError) return json({ error: sourceError.message }, 500);

  const outcomes = await Promise.all((sources || []).map(async (source) => {
    let itemsRead = 0;
    let added = 0;
    let errorText = null;
    try {
      const xml = await fetchFeedText(source.feed_url);
      const feedParser = new Parser({ timeout: 6000, maxRedirects: 0 });
      const feed = await feedParser.parseString(xml);
      const rows = [];
      for (const item of (feed.items || []).slice(0, MAX_ITEMS_PER_FEED)) {
        itemsRead += 1;
        const headline = stripMarkup(item.title || '');
        const excerpt = stripMarkup(item.contentSnippet || item.summary || item.content || '');
        if (!headline) continue;
        const category = classify(`${headline} ${excerpt}`, source.category);
        if (!category) continue;
        const link = String(item.link || item.guid || '').trim();
        if (!/^https:\/\//i.test(link)) continue;
        const publishedValue = item.isoDate || item.pubDate || null;
        const publishedDate = publishedValue && !Number.isNaN(new Date(publishedValue).getTime()) ? new Date(publishedValue).toISOString() : null;
        rows.push({
          display_name: source.name || 'Public opportunity',
          headline,
          organization: null,
          category,
          platform: source.platform || 'RSS',
          source_url: link,
          excerpt,
          location: 'India — verify location and eligibility',
          status: 'new',
          relevance_score: 50,
          is_saved: false,
          is_watched: false,
          contact_permission: false,
          source_published_at: publishedDate,
        });
      }
      if (rows.length) {
        const uniqueRows = [...new Map(rows.map((row) => [row.source_url, row])).values()];
        const { data, error } = await supabase.from('lead_profiles').upsert(uniqueRows, { onConflict: 'source_url', ignoreDuplicates: true }).select('id');
        if (error) throw new Error(error.message);
        added = data?.length || 0;
      }
    } catch (error) {
      errorText = String(error.message || error).slice(0, 500);
    }
    const scannedAt = new Date().toISOString();
    const { error: updateError } = await supabase.from('monitor_sources').update({ last_scanned_at: scannedAt, last_error: errorText }).eq('id', source.id);
    if (updateError && !errorText) errorText = updateError.message;
    return { itemsRead, added, error: errorText, source: source.name };
  }));
  const scanned = outcomes.length;
  const itemsRead = outcomes.reduce((total, item) => total + item.itemsRead, 0);
  const added = outcomes.reduce((total, item) => total + item.added, 0);
  const errors = outcomes.filter((item) => item.error).map((item) => ({ source: item.source, error: item.error }));
  return json({ ok: true, scanned, itemsRead, added, errors, completedAt: new Date().toISOString() });
}

export async function POST(request) { return scan(request); }
export async function GET(request) { return scan(request); }
