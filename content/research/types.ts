export interface ResearchCitation {
  id: string;
  authors: string;
  year: string;
  title: string;
  venue: string;
  url: string;
  linkLabel: string;
  finding: string;
}

export interface CoreDesignPrinciple {
  number: number;
  title: string;
  summary: string;
  conceptSlugs: readonly string[];
}

export interface ConceptFinding {
  label: string;
  detail: string;
  citationIds: readonly string[];
}

export interface ResearchConcept {
  slug: string;
  title: string;
  dateUpdated: string;
  statusNote?: string;
  conclusion: string;
  whyItMattersToQuark: string;
  principleNumbers: readonly number[];
  mechanism: string;
  keyFindings: readonly ConceptFinding[];
  caveatsAndLimits: readonly string[];
  citations: readonly ResearchCitation[];
}

export interface OpenResearchQuestion {
  id: string;
  title: string;
  question: string;
  whyItMatters: string;
}
