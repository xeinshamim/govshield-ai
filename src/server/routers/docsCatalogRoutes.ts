import { type Router, type Response } from 'express';
import {
  type AuthenticatedRequest,
  requireAnyPortalAccess,
  requireAnyRole,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { type GovShieldRole } from '../identityGovernanceService.ts';
import { sendProblem } from '../problemDetails.ts';
import {
  getRestrictedRunbooksForRoles,
  listPublicMasterDocsCatalog,
  loadAllowlistedDocument,
  loadRestrictedDocument,
} from '../docsService.ts';

export function registerDocsCatalogRoutes(
  v1Router: Router,
  deps: { auditRoles: readonly GovShieldRole[] },
): void {
  const { auditRoles } = deps;

  v1Router.get('/docs/catalog', (req: AuthenticatedRequest, res: Response) => {
    res.status(200).json({
      provenance: 'REAL',
      source: 'govshield-server-docs-catalog',
      environment: process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview',
      fetchedAtIso: new Date().toISOString(),
      correlationId: req.correlationId,
      documents: listPublicMasterDocsCatalog(),
    });
  });

  v1Router.get('/docs/document', (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const docId = typeof req.query.docId === 'string' ? req.query.docId.trim() : '';
    if (!/^[a-z0-9\-]{2,64}$/.test(docId)) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'invalid-doc-id',
        title: 'Invalid Document Identifier',
        detail: 'Document identifier failed strict allowlist format validation.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const loaded = loadAllowlistedDocument(docId);
    if (!loaded) {
      sendProblem(res, {
        status: 404,
        typeSlug: 'document-not-found',
        title: 'Document Not Found',
        detail: `Document '${docId}' is not in the public master catalog.`,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    res.status(200).json({
      provenance: 'REAL',
      source: 'govshield-server-docs-reader',
      environment: process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview',
      fetchedAtIso: new Date().toISOString(),
      correlationId,
      ...loaded,
    });
  });

  v1Router.get(
    '/docs/restricted',
    requireVerifiedAuth,
    requireAnyRole(auditRoles),
    requireAnyPortalAccess([
      { portalId: 'soc' },
      { portalId: 'forensics' },
      { portalId: 'rules' },
      { portalId: 'executive' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const identity = req.authIdentity!;
      const runbooks = getRestrictedRunbooksForRoles(identity.roles);

      res.status(200).json({
        provenance: 'REAL',
        source: 'govshield-server-restricted-runbooks',
        environment: process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview',
        fetchedAtIso: new Date().toISOString(),
        correlationId: req.correlationId,
        verifiedOperator: {
          uid: identity.uid,
          email: identity.email,
          roles: identity.roles,
          isPlatformAdmin: identity.isPlatformAdmin,
          roleSource: identity.roleSource,
          mfaVerified: identity.mfaVerified,
        },
        runbooks,
      });
    },
  );

  v1Router.get(
    '/docs/restricted-document',
    requireVerifiedAuth,
    requireAnyRole(auditRoles),
    requireAnyPortalAccess([
      { portalId: 'soc' },
      { portalId: 'forensics' },
      { portalId: 'rules' },
      { portalId: 'executive' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const docId = typeof req.query.docId === 'string' ? req.query.docId.trim() : '';
      if (!/^[a-z0-9\-]{2,64}$/.test(docId)) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'invalid-doc-id',
          title: 'Invalid Document Identifier',
          detail: 'Document identifier failed strict allowlist format validation.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      const loaded = loadRestrictedDocument(docId);
      if (!loaded) {
        sendProblem(res, {
          status: 404,
          typeSlug: 'document-not-found',
          title: 'Document Not Found',
          detail: `Document '${docId}' is not in the catalog.`,
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      res.status(200).json({
        provenance: 'REAL',
        source: 'govshield-server-restricted-docs-reader',
        environment: process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview',
        fetchedAtIso: new Date().toISOString(),
        correlationId,
        ...loaded,
      });
    },
  );
}
