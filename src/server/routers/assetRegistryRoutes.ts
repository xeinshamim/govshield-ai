import { type Router, type Response } from 'express';
import {
  type AuthenticatedRequest,
  requireAnyPortalAccess,
  requireAnyRole,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import {
  ALLOWED_VERIFICATION_TRANSITIONS,
  ASSET_TYPE_LABELS,
  AUTHORIZATION_ACTIVITY_LABELS,
  BANGLADESH_ASSET_CATEGORIES,
  EVIDENCE_TYPE_LABELS,
  authorizationEvaluateRequestSchema,
  stageImportRequestSchema,
} from '../../shared/assetRegistryTaxonomy.ts';
import {
  evaluateAuthorizationGate,
  stageAssetImportBatch,
} from '../registryService.ts';
import {
  formatZodErrors,
  SOC_ANALYST_ROLES,
  SOC_APPROVER_ROLES,
} from './routerHelpers.ts';

export function registerAssetRegistryRoutes(router: Router): void {
  router.get(
    '/registry/taxonomy',
    requireVerifiedAuth,
    requireAnyPortalAccess([
      { portalId: 'executive' },
      { portalId: 'soc' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      res.status(200).json({
        provenance: 'REAL',
        phase: 'PHASE_2_REGISTRY_ACTIVE',
        correlationId: req.correlationId,
        categoryCount: BANGLADESH_ASSET_CATEGORIES.length,
        categories: BANGLADESH_ASSET_CATEGORIES,
        assetTypes: ASSET_TYPE_LABELS,
        evidenceTypes: EVIDENCE_TYPE_LABELS,
        authorizationActivities: AUTHORIZATION_ACTIVITY_LABELS,
        verificationTransitions: ALLOWED_VERIFICATION_TRANSITIONS,
      });
    },
  );

  router.post(
    '/registry/stage-import',
    requireVerifiedAuth,
    requireAnyRole(SOC_APPROVER_ROLES),
    requireAnyPortalAccess([
      { portalId: 'soc', moduleId: 'asset_registry' },
      { portalId: 'executive', moduleId: 'foundation' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = stageImportRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Staging import payload failed schema validation.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }

      const staged = stageAssetImportBatch(parsed.data);
      if (!staged.ok || !staged.result) {
        sendProblem(res, {
          status: 422,
          typeSlug: 'staging-parse-error',
          title: 'Staging Import Unprocessable',
          detail: staged.error || 'Could not parse staging import payload.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        actorUid: req.authIdentity!.uid,
        policyNotice:
          'Imported records are staged as DISCOVERED/CANDIDATE only and are never auto-verified or auto-authorized.',
        batch: staged.result,
      });
    },
  );

  router.post(
    '/authorizations/evaluate',
    requireVerifiedAuth,
    requireAnyRole(SOC_ANALYST_ROLES),
    requireAnyPortalAccess([
      { portalId: 'soc' },
      { portalId: 'executive' },
      { portalId: 'forensics' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = authorizationEvaluateRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Authorization evaluation request failed schema validation.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }

      const evaluation = evaluateAuthorizationGate(parsed.data, correlationId);
      res.status(200).json(evaluation);
    },
  );
}
