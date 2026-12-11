/** Shapes shared by the console's API routes and pages. */

export const SEVERITIES = ['critical', 'high', 'medium', 'low', 'info'] as const;
export type Severity = (typeof SEVERITIES)[number];

/** The six things the console watches for every project. */
export const PILLARS = ['observability', 'security', 'seo', 'aeo', 'accessibility', 'ai'] as const;
export type Pillar = (typeof PILLARS)[number];

export const PILLAR_LABEL: Record<Pillar, string> = {
  observability: 'Observability',
  security: 'Security',
  seo: 'SEO',
  aeo: 'AEO',
  accessibility: 'Accessibility',
  ai: 'AI usage',
};

/**
 * Where a snapshot is filed. AI usage has two independent reports (the code
 * scan and the spend logs), so it is stored as two slots and shown as one.
 */
export const SLOTS = ['security', 'seo', 'aeo', 'accessibility', 'ai-code', 'ai-usage'] as const;
export type Slot = (typeof SLOTS)[number];

export type Finding = {
  /** Stable across scans: source|rule|file|snippet. Triage is filed under it. */
  key: string;
  rule: string;
  source: string;
  category: string;
  severity: Severity;
  title: string;
  file?: string;
  line?: number;
  snippet?: string;
  message?: string;
  why?: string;
  fix?: string;
  autofix?: string;
  seen?: string;
};

export type UsageGroup = { key: string; cost: number; requests: number; input?: number; output?: number };

export type Usage = {
  records?: number;
  requests: number;
  totalCostUsd: number;
  costSource?: string;
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number;
  period?: { from: string; to: string; days: number } | null;
  projectedMonthlyUsd?: number | null;
  budgetUsd?: number | null;
  byModel: UsageGroup[];
  byUser: UsageGroup[];
  byFeature: UsageGroup[];
  byDay: { day: string; cost: number; requests: number }[];
};

export type Snapshot = {
  slot: Slot;
  tool: string;
  toolVersion?: string;
  scannedAt: string;
  receivedAt: string;
  filesScanned?: number;
  findings: Finding[];
  notes?: string[];
  usage?: Usage;
};

export type HistoryPoint = {
  at: string;
  counts: Record<Severity, number>;
  score: number;
  costUsd?: number;
};

export type Project = {
  slug: string;
  name: string;
  /** Production URL. Monitoring checks on the same host are shown for this project. */
  url?: string;
  /** owner/name on GitHub, for "Run scan". */
  repo?: string;
  /** Workflow file that runs the scan, default brico-console.yml. */
  workflow?: string;
  ref?: string;
  /** Monitoring check ids to show, on top of the ones matched by host. */
  checks?: string[];
  createdAt: string;
};

export const TRIAGE_STATES = ['acknowledged', 'accepted', 'false-positive'] as const;
export type TriageState = (typeof TRIAGE_STATES)[number];

export type Triage = { state: TriageState; note?: string; at: string };

export type ConsoleEvent = {
  at: string;
  project?: string;
  pillar?: Pillar;
  level: 'info' | 'good' | 'bad';
  text: string;
};

export type CheckStatus = 'up' | 'degraded' | 'down';

export type MonitorCheck = {
  id: string;
  name: string;
  target: string;
  status: CheckStatus;
  /** What was last announced; flips only after the failure threshold. */
  reported: CheckStatus;
  since?: string;
  latencyMs?: number;
  httpStatus?: number;
  certDaysLeft?: number;
  reason?: string;
  checkedAt: string;
};

/** One monitoring run's result for one check, kept for uptime and latency charts. */
export type MonitorPoint = { t: string; s: CheckStatus; ms?: number };

export type MonitorAlert = {
  at: string;
  kind: 'down' | 'still-down' | 'recovered' | 'degraded';
  checkId: string;
  name: string;
  target: string;
  reason?: string;
  durationMinutes?: number;
  startedAt?: string;
  runUrl?: string;
};
