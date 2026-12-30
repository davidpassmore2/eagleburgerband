import { z } from "zod";
import { 
  CloudinaryConfigSchema, 
  SystemIntegrationsConfigSchema,
  DEFAULT_CLOUDINARY_CONFIG,
  DEFAULT_MIGRATION_CHECKLIST,
  type CloudinaryConfig,
  type SystemIntegrationsConfig,
} from "./integrationConfig";
import {
  AuthProvidersConfigSchema,
  DEFAULT_AUTH_PROVIDERS_CONFIG,
  type AuthProvidersConfig,
} from "./authProvidersConfig";
import {
  CatalogSettingsSchema,
  type CatalogSettings,
} from "./tune";
import {
  SetlistSettingsSchema,
  type SetlistSettings,
} from "./setlist";
import {
  TaxonomySettingsSchema,
  type TaxonomySettings,
} from "./taxonomy";

export { 
  CloudinaryConfigSchema, 
  SystemIntegrationsConfigSchema,
  AuthProvidersConfigSchema,
  CatalogSettingsSchema,
  SetlistSettingsSchema,
  TaxonomySettingsSchema,
  DEFAULT_CLOUDINARY_CONFIG,
  DEFAULT_MIGRATION_CHECKLIST,
  DEFAULT_AUTH_PROVIDERS_CONFIG,
  type CloudinaryConfig,
  type SystemIntegrationsConfig,
  type AuthProvidersConfig,
  type CatalogSettings,
  type SetlistSettings,
  type TaxonomySettings,
};

/**
 * Zod Schema for the `system_config` collection root docs in Cloud Firestore.
 * Supports:
 * - doc(db, "system_config", "cloudinary") -> CloudinaryConfigSchema
 * - doc(db, "system_config", "integrations") -> SystemIntegrationsConfigSchema
 * - doc(db, "system_config", "auth_providers") -> AuthProvidersConfigSchema
 * - doc(db, "system_config", "catalog_settings") -> CatalogSettingsSchema
 * - doc(db, "system_config", "setlist_settings") -> SetlistSettingsSchema
 * - doc(db, "system_config", "taxonomy_settings") -> TaxonomySettingsSchema
 */
export const SystemConfigDocumentSchema = z.union([
  CloudinaryConfigSchema,
  SystemIntegrationsConfigSchema,
  AuthProvidersConfigSchema,
  CatalogSettingsSchema,
  SetlistSettingsSchema,
  TaxonomySettingsSchema,
]);

export type SystemConfigDocument = z.infer<typeof SystemConfigDocumentSchema>;

