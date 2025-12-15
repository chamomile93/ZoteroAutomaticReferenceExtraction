import pkg from "../../package.json";

/**
 * Shared constants for the plugin
 */

// User-Agent for API requests
export const USER_AGENT = `ZoteroAutomaticReferenceExtraction/${pkg.version}`;

// Configuration constants for rate limiting
export const API_RATE_LIMIT_DELAY_MS = 500; // Delay between API calls to respect rate limits

// Configuration constants for PDF indexing
export const PDF_INDEXING_MAX_ATTEMPTS = 10;
export const PDF_INDEXING_POLL_DELAY_MS = 1000;

// Configuration constants for reference parsing
export const MIN_REFERENCE_LENGTH = 20; // Minimum character length to consider a text block as a reference
