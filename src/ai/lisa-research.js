import { Schema } from '../utils/firebase.js';
import { findRelevantKnowledge } from './lisa-knowledge.js';

/**
 * CYBERSHIELD 360 Verified Research Provider & Live Tool Declarations
 * ---------------------------------------------------------------------------
 * Zero-budget, strictly grounded source registry covering:
 * - CYBERSHIELD 360 curriculum & Scam Lab
 * - I4C (1930 & cybercrime.gov.in)
 * - DoT Sanchar Saathi (sancharsaathi.gov.in)
 * - RBI / Sachet
 * - NPCI UPI Safety
 * - CERT-In
 *
 * Google Search grounding on Gemini 3+/4 models requires Paid Tier billing in
 * the Gemini Developer API, so it is intentionally disabled under ₹0 Spark plan
 * constraints. This provider returns verified curated metadata with explicit
 * liveWebSearch: false provenance and supports future zero-cost adapters.
 */

export const VERIFIED_INDEX_REVIEWED_DATE = '2026-12-19';

export const VERIFIED_PUBLIC_SOURCES = [
  {
    id: 'i4c-portal',
    organization: 'Indian Cyber Crime Coordination Centre (I4C / MHA)',
    title: 'National Cyber Crime Reporting Portal & Helpline 1930',
    url: 'https://cybercrime.gov.in/',
    phone: '1930',
    categories: ['fraud', 'upi', 'phishing', 'impersonation', 'investment', 'ai', 'otp', 'general'],
    reviewedDate: VERIFIED_INDEX_REVIEWED_DATE,
    summary:
      'Report financial cyber fraud immediately by calling 1930 (24x7) or filing an incident report on cybercrime.gov.in to help freeze suspicious transfers early.',
  },
  {
    id: 'sanchar-saathi',
    organization: 'Department of Telecommunications (DoT)',
    title: 'Sanchar Saathi — Chakshu & Lost/Stolen Device Reporting',
    url: 'https://sancharsaathi.gov.in/',
    categories: ['telecom', 'phishing', 'care', 'impersonation', 'otp', 'general'],
    reviewedDate: VERIFIED_INDEX_REVIEWED_DATE,
    summary:
      'Verify mobile connections in your name, block lost or stolen phones via CEIR, and report suspected fraud calls, SMS, or WhatsApp messages on Chakshu.',
  },
  {
    id: 'rbi-sachet',
    organization: 'Reserve Bank of India (RBI)',
    title: 'RBI Press Releases & Sachet Unauthorised Scheme Portal',
    url: 'https://sachet.rbi.org.in/',
    secondaryUrl: 'https://www.rbi.org.in/',
    categories: ['banking', 'investment', 'upi', 'care', 'general'],
    reviewedDate: VERIFIED_INDEX_REVIEWED_DATE,
    summary:
      'Verify RBI consumer awareness alerts ("RBI Kehta Hai"), never share OTP/PIN/CVV, and verify or report unregistered investment or deposit-taking apps on Sachet.',
  },
  {
    id: 'npci-upi',
    organization: 'National Payments Corporation of India (NPCI)',
    title: 'NPCI UPI Security & Safe Digital Payments Guidelines',
    url: 'https://www.npci.org.in/',
    categories: ['banking', 'upi', 'fraud', 'general'],
    reviewedDate: VERIFIED_INDEX_REVIEWED_DATE,
    summary:
      'A UPI PIN or QR scan is ONLY used to send money out of your bank account — never to receive refunds, prizes, or cashback.',
  },
  {
    id: 'cert-in',
    organization: 'Indian Computer Emergency Response Team (CERT-In)',
    title: 'CERT-In Security Advisories & Vulnerability Alerts',
    url: 'https://www.cert-in.org.in/',
    categories: ['phishing', 'otp', 'ai', 'general'],
    reviewedDate: VERIFIED_INDEX_REVIEWED_DATE,
    summary:
      'Official Indian cybersecurity advisories on malicious APKs, phishing campaigns, browser/OS updates, and remote-access threats.',
  },
];

let externalLiveResearchAdapter = null;

export function registerLiveResearchAdapter(adapterFn) {
  externalLiveResearchAdapter = typeof adapterFn === 'function' ? adapterFn : null;
}

export function createResearchProvider() {
  async function searchVerifiedSources(
    query = '',
    { category = 'general', audienceMode = 'student', language = 'en' } = {}
  ) {
    const normalizedQuery = String(query || '').toLowerCase();
    const knowledge = findRelevantKnowledge(query, { audienceMode, language });

    const matchedPublic = VERIFIED_PUBLIC_SOURCES.filter((entry) => {
      if (category !== 'general' && entry.categories.includes(category)) return true;
      return (
        normalizedQuery.includes(entry.id.split('-')[0]) ||
        entry.categories.some((cat) => normalizedQuery.includes(cat))
      );
    });

    const publicSources =
      matchedPublic.length > 0 ? matchedPublic.slice(0, 3) : VERIFIED_PUBLIC_SOURCES.slice(0, 3);

    // Optional future zero-cost live adapter (only marked live when an external verified adapter resolves)
    if (externalLiveResearchAdapter) {
      try {
        const liveResult = await externalLiveResearchAdapter({
          query,
          category,
          audienceMode,
          language,
        });
        if (liveResult?.ok && Array.isArray(liveResult.sources) && liveResult.sources.length > 0) {
          return {
            ok: true,
            isLiveWebSearch: true,
            sourceType: 'live-research-adapter',
            reviewedDate: liveResult.fetchedDate || VERIFIED_INDEX_REVIEWED_DATE,
            curriculumContext: knowledge.contextText,
            sources: liveResult.sources,
            note: 'Verified results retrieved from active research adapter.',
          };
        }
      } catch {
        // Fall through cleanly to local verified index
      }
    }

    return {
      ok: true,
      isLiveWebSearch: false,
      sourceType: 'verified-cybershield-and-official-index',
      reviewedDate: VERIFIED_INDEX_REVIEWED_DATE,
      curriculumContext: knowledge.contextText,
      sources: publicSources.map((s) => ({
        organization: s.organization,
        title: s.title,
        url: s.url,
        ...(s.phone ? { phone: s.phone } : {}),
        summary: s.summary,
        reviewedDate: s.reviewedDate,
      })),
      note:
        'Answered from reviewed CYBERSHIELD 360 curriculum and curated official Indian portal references (no billed Google Search grounding active on Spark plan).',
    };
  }

  return {
    searchVerifiedSources,
    getAllVerifiedSources: () => VERIFIED_PUBLIC_SOURCES.map((item) => ({ ...item })),
  };
}

export function getLisaLiveTools() {
  return [
    {
      functionDeclarations: [
        {
          name: 'lookup_cybershield_knowledge',
          description:
            'Look up reviewed CYBERSHIELD 360 chapters, Scam Lab lessons, and safe protection steps for a cyber-safety topic.',
          parameters: Schema.object({
            properties: {
              topic_query: Schema.string({
                description: 'User topic or question keywords (e.g. phishing link, UPI QR collect, AnyDesk OTP scam).',
              }),
            },
            required: ['topic_query'],
          }),
        },
        {
          name: 'get_official_reporting_channels',
          description:
            'Retrieve verified official Indian public cyber-safety portals and helplines (1930, cybercrime.gov.in, sancharsaathi.gov.in, RBI Sachet, NPCI, CERT-In) with links and review dates.',
          parameters: Schema.object({
            properties: {
              category: Schema.enumString({
                enum: ['general', 'fraud', 'upi', 'banking', 'telecom', 'phishing', 'investment', 'ai'],
                description: 'Category of official cyber-safety guidance needed.',
              }),
            },
            required: ['category'],
          }),
        },
      ],
    },
  ];
}

export async function executeLisaLiveToolCalls(
  functionCalls = [],
  { researchProvider, audienceMode = 'student', language = 'en', onSourcesResolved } = {}
) {
  const provider = researchProvider || createResearchProvider();
  const responses = [];

  for (const call of functionCalls) {
    const name = call?.name || '';
    const args = call?.args || {};

    if (name === 'lookup_cybershield_knowledge') {
      const result = await provider.searchVerifiedSources(args.topic_query || '', {
        audienceMode,
        language,
      });
      if (typeof onSourcesResolved === 'function') {
        onSourcesResolved(result);
      }
      responses.push({
        ...(call.id ? { id: call.id } : {}),
        name,
        response: {
          isLiveWebSearch: result.isLiveWebSearch,
          sourceType: result.sourceType,
          reviewedDate: result.reviewedDate,
          curriculumContext: result.curriculumContext,
          sources: result.sources,
        },
      });
      continue;
    }

    if (name === 'get_official_reporting_channels') {
      const result = await provider.searchVerifiedSources(args.category || 'general', {
        category: args.category || 'general',
        audienceMode,
        language,
      });
      if (typeof onSourcesResolved === 'function') {
        onSourcesResolved(result);
      }
      responses.push({
        ...(call.id ? { id: call.id } : {}),
        name,
        response: {
          isLiveWebSearch: result.isLiveWebSearch,
          reviewedDate: result.reviewedDate,
          officialChannels: result.sources,
          disclaimer:
            'Present only these verified public portals and numbers; clarify that LISA cannot contact authorities on behalf of the user.',
        },
      });
      continue;
    }

    responses.push({
      ...(call.id ? { id: call.id } : {}),
      name,
      response: {
        error: `Unsupported client tool: ${name}`,
      },
    });
  }

  return responses;
}
