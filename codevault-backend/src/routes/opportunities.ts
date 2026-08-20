import { Router, Request, Response } from 'express';

const router = Router();

interface Opportunity {
  id: string;
  title: string;
  category: 'internship' | 'hackathon' | 'competition';
  organization: string;
  source: string;
  location: string;
  stipendOrPrize: string;
  deadlineOrDate: string;
  applyUrl: string;
  bannerUrl?: string;
}

// Helper to fetch Unstop opportunities
async function fetchUnstopOpportunities(type: 'internships' | 'hackathons' | 'competitions' | 'quizzes'): Promise<Opportunity[]> {
  try {
    const res = await fetch(`https://unstop.com/api/public/opportunity/search-result?opportunity=${type}&per_page=20`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return [];
    const data = await res.json() as any;
    const items: any[] = data.data?.data || [];

    return items.map((item: any, idx: number) => {
      let cat: 'internship' | 'hackathon' | 'competition' = 'competition';
      if (type === 'internships') cat = 'internship';
      else if (type === 'hackathons') cat = 'hackathon';

      const orgName = item.organisation?.name || item.organiser?.name || item.company_name || 'Verified Sponsor';
      const rawUrl = item.public_url ? (item.public_url.startsWith('http') ? item.public_url : `https://unstop.com/${item.public_url}`) : 'https://unstop.com';

      // Format deadline or start date
      let deadline = 'Registration Open';
      if (item.regnRequirements?.end_regn_dt) {
        try {
          deadline = 'Ends ' + new Date(item.regnRequirements.end_regn_dt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        } catch {
          // fallback
        }
      }

      // Format stipend or prize
      let prize = 'Certificates & Perks';
      if (item.prizes && item.prizes.length > 0 && item.prizes[0].cash) {
        prize = `₹${item.prizes[0].cash.toLocaleString()} Cash Prize`;
      } else if (item.jobDetail?.stipend) {
        prize = `Stipend: ${item.jobDetail.stipend}`;
      } else if (item.reward) {
        prize = item.reward;
      }

      return {
        id: `unstop-${type}-${item.id || idx}`,
        title: item.title || 'Tech Opportunity',
        category: cat,
        organization: orgName,
        source: 'Unstop',
        location: item.region || item.jobDetail?.locations?.[0] || 'Online / India',
        stipendOrPrize: prize,
        deadlineOrDate: deadline,
        applyUrl: rawUrl,
        bannerUrl: item.logoUrl2 || item.banner_mobile?.image_url,
      };
    });
  } catch (e) {
    console.warn(`Unstop ${type} fetch error:`, e);
    return [];
  }
}

// Helper to fetch Jobicy live engineering internships & jobs
async function fetchJobicyJobs(): Promise<Opportunity[]> {
  try {
    const res = await fetch('https://jobicy.com/api/v2/remote-jobs?count=20&industry=engineering', {
      headers: { 'User-Agent': 'CodeVault-App' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = await res.json() as any;
    const jobs: any[] = data.jobs || [];

    return jobs.map((job: any, idx: number) => ({
      id: `jobicy-${job.id || idx}`,
      title: job.jobTitle || 'Software Engineer',
      category: 'internship',
      organization: job.companyName || 'Tech Partner',
      source: 'Jobicy Tech',
      location: job.jobGeo || 'Remote / Global',
      stipendOrPrize: job.annualSalaryMin ? `$${job.annualSalaryMin.toLocaleString()} / year` : 'Paid Role',
      deadlineOrDate: job.pubDate ? 'Posted ' + new Date(job.pubDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Actively Hiring',
      applyUrl: job.url || 'https://jobicy.com',
      bannerUrl: job.companyLogo,
    }));
  } catch (e) {
    console.warn('Jobicy fetch error:', e);
    return [];
  }
}

// Helper to fetch RemoteOK live tech roles
async function fetchRemoteOKJobs(): Promise<Opportunity[]> {
  try {
    const res = await fetch('https://remoteok.com/api', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = await res.json() as any;
    if (!Array.isArray(data)) return [];

    const jobs = data.slice(1, 15);
    return jobs.map((job: any, idx: number) => ({
      id: `remoteok-${job.id || idx}`,
      title: job.position || 'Developer Role',
      category: 'internship',
      organization: job.company || 'Remote Partner',
      source: 'RemoteOK',
      location: job.location || 'Remote Worldwide',
      stipendOrPrize: job.salary_min ? `$${job.salary_min.toLocaleString()} / year` : 'Competitive Stipend',
      deadlineOrDate: 'Actively Recruiting',
      applyUrl: job.url ? (job.url.startsWith('http') ? job.url : `https://remoteok.com${job.url}`) : 'https://remoteok.com',
      bannerUrl: job.company_logo,
    }));
  } catch (e) {
    console.warn('RemoteOK fetch error:', e);
    return [];
  }
}

// GET /api/opportunities — Fetch live aggregated opportunities across Unstop, Jobicy, RemoteOK
router.get('/', async (req: Request, res: Response): Promise<void> => {
  const reqCategory = (req.query.category as string) || 'all';

  // Fetch in parallel across all official sources
  const [unstopHackathons, unstopInternships, unstopCompetitions, jobicyJobs, remoteOKJobs] = await Promise.all([
    fetchUnstopOpportunities('hackathons'),
    fetchUnstopOpportunities('internships'),
    fetchUnstopOpportunities('competitions'),
    fetchJobicyJobs(),
    fetchRemoteOKJobs(),
  ]);

  const allList: Opportunity[] = [
    ...unstopHackathons,
    ...unstopInternships,
    ...unstopCompetitions,
    ...jobicyJobs,
    ...remoteOKJobs,
  ];

  // Filter by requested category
  let filtered = allList;
  if (reqCategory === 'internships') {
    filtered = allList.filter((o) => o.category === 'internship');
  } else if (reqCategory === 'hackathons') {
    filtered = allList.filter((o) => o.category === 'hackathon');
  } else if (reqCategory === 'competitions') {
    filtered = allList.filter((o) => o.category === 'competition');
  }

  // De-duplicate by title + organization
  const seen = new Set<string>();
  const deduped = filtered.filter((o) => {
    const key = `${o.title}-${o.organization}`.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  res.json({
    opportunities: deduped,
    total: deduped.length,
    counts: {
      internships: allList.filter((o) => o.category === 'internship').length,
      hackathons: allList.filter((o) => o.category === 'hackathon').length,
      competitions: allList.filter((o) => o.category === 'competition').length,
      total: allList.length,
    },
  });
});

export default router;
