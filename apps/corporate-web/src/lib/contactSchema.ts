import { z } from 'zod';

export const ENGAGEMENT_TRACKS = [
  'general',
  'b2g_license',
  'b2b_subscription',
  'managed_soc',
  'pilot_poc',
  'security_disclosure',
] as const;

export type EngagementTrack = (typeof ENGAGEMENT_TRACKS)[number];

const noLineBreaks = (val: string) => !/[\r\n\0]/.test(val);
const noNullBytes = (val: string) => !val.includes('\0');

export const contactSubmissionSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name must be under 120 characters.')
    .refine(noLineBreaks, 'Full name contains invalid control characters.'),
  organization: z
    .string()
    .trim()
    .min(2, 'Organization name must be at least 2 characters.')
    .max(160, 'Organization name must be under 160 characters.')
    .refine(noLineBreaks, 'Organization name contains invalid control characters.'),
  email: z
    .string()
    .trim()
    .email('Please provide a valid corporate email address.')
    .max(180, 'Email must be under 180 characters.')
    .refine(noLineBreaks, 'Email contains invalid control characters.'),
  subject: z
    .string()
    .trim()
    .min(3, 'Subject must be at least 3 characters.')
    .max(180, 'Subject must be under 180 characters.')
    .refine(noLineBreaks, 'Subject contains invalid control characters.'),
  message: z
    .string()
    .trim()
    .min(15, 'Message must be at least 15 characters.')
    .max(3000, 'Message must be under 3000 characters.')
    .refine(noNullBytes, 'Message contains invalid null bytes.'),
  engagementTrack: z.enum(ENGAGEMENT_TRACKS).optional().default('general'),
  locale: z.enum(['bn', 'en']).optional().default('bn'),
  // Hidden honeypot field — legitimate users leave this empty
  companyWebsite: z.string().max(200).optional().default(''),
});

export type ContactSubmissionInput = z.infer<typeof contactSubmissionSchema>;
