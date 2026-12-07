export interface ResearchCitation {
  id: string;
  authors: string;
  year: string;
  title: string;
  venue: string;
  effectOrFinding: string;
}

export interface MechanismPillar {
  name: string;
  summary: string;
  detail: string;
}

export interface EvidenceFinding {
  label: string;
  detail: string;
  citationIds: string[];
}

export interface DesignChange {
  title: string;
  detail: string;
}

export interface ResearchAudit {
  slug: string;
  number: number;
  title: string;
  shortTitle: string;
  dateAudited: string;
  statusLabel: string;
  summary: string;
  verdictOneLine: string;
  claim: {
    question: string;
    context: string[];
  };
  mechanism: {
    intro: string;
    pillars: MechanismPillar[];
  };
  evidence: {
    intro: string;
    findings: EvidenceFinding[];
  };
  tradeoffs: {
    pros: string[];
    consAndLimits: string[];
    competingBiases: string[];
  };
  designImpact: {
    verdict: string;
    changes: DesignChange[];
  };
  citations: ResearchCitation[];
}

export interface OpenResearchQuestion {
  id: string;
  title: string;
  claimUnderReview: string;
  whyItMatters: string;
}
