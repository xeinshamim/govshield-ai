import type React from 'react';
import { DEPLOYMENT_AND_INFRA_ARTICLES } from './articles/deploymentAndInfraArticles';
import { SOC_FORENSICS_OPERATIONS_ARTICLES } from './articles/socForensicsOperationsArticles';
import { GOVERNANCE_AND_PLATFORM_ARTICLES } from './articles/governanceAndPlatformArticles';

export type GuideCategory =
  | 'windows'
  | 'docker'
  | 'websites_50k'
  | 'soc_manual'
  | 'radar_sim'
  | 'approvals_cli'
  | 'soar_range'
  | 'ciso_forensics'
  | 'rbac_matrix'
  | 'pilot_iso'
  | 'nextgen_soc'
  | 'pqc_critical_infra'
  | 'platform_governance'
  | 'assurance_resilience'
  | 'system_docs';

export interface CodeSnippet {
  language: 'powershell' | 'bash' | 'python' | 'json' | 'yaml';
  title: string;
  titleEn?: string;
  code: string;
  description?: string;
  descriptionEn?: string;
}

export interface DocArticle {
  id: string;
  category: GuideCategory;
  titleBn: string;
  titleEn: string;
  summaryBn: string;
  summaryEn: string;
  readTime: string;
  badgeBn: string;
  badgeEn: string;
  relatedDocIds?: string[];
  snippets?: CodeSnippet[];
  contentBn: React.ReactNode;
  contentEn: React.ReactNode;
}

export const HELP_CENTER_ARTICLES: DocArticle[] = [
  ...DEPLOYMENT_AND_INFRA_ARTICLES,
  ...SOC_FORENSICS_OPERATIONS_ARTICLES,
  ...GOVERNANCE_AND_PLATFORM_ARTICLES,
];
