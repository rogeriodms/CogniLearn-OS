import type {
  KnowledgePackManifest,
  ManifestValidationError,
  ManifestValidationResult,
} from '../domain/types.js';
import { MANIFEST_SCHEMA_VERSION } from '../domain/types.js';

const REQUIRED_STRING_FIELDS: Array<keyof KnowledgePackManifest> = [
  'id',
  'slug',
  'title',
  'description',
  'version',
  'language',
  'domain',
  'author',
  'license',
  'checksum',
  'createdAt',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseKnowledgePackManifest(raw: unknown): ManifestValidationResult {
  const errors: ManifestValidationError[] = [];

  if (!isRecord(raw)) {
    return { valid: false, errors: [{ field: 'root', message: 'Manifest must be a JSON object' }] };
  }

  if (raw.schemaVersion !== MANIFEST_SCHEMA_VERSION) {
    errors.push({
      field: 'schemaVersion',
      message: `Expected schemaVersion ${MANIFEST_SCHEMA_VERSION}, got ${String(raw.schemaVersion)}`,
    });
  }

  for (const field of REQUIRED_STRING_FIELDS) {
    if (typeof raw[field] !== 'string' || (raw[field] as string).trim() === '') {
      errors.push({ field, message: `${field} is required and must be a non-empty string` });
    }
  }

  if (typeof raw.conceptCount !== 'number' || raw.conceptCount < 0) {
    errors.push({ field: 'conceptCount', message: 'conceptCount must be a non-negative number' });
  }

  if (typeof raw.documentCount !== 'number' || raw.documentCount < 0) {
    errors.push({ field: 'documentCount', message: 'documentCount must be a non-negative number' });
  }

  if (raw.cefrLevel !== undefined && typeof raw.cefrLevel !== 'string') {
    errors.push({ field: 'cefrLevel', message: 'cefrLevel must be a string when provided' });
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const manifest = raw as unknown as KnowledgePackManifest;
  return { valid: true, errors: [], manifest };
}

export function validateKnowledgePackManifest(manifest: KnowledgePackManifest): ManifestValidationResult {
  return parseKnowledgePackManifest(manifest);
}
