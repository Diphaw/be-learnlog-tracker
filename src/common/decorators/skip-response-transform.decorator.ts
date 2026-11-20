import { SetMetadata } from '@nestjs/common';

export const SKIP_RESPONSE_TRANSFORM_KEY = 'skip_response_transform';

/**
 * Skips the global `TransformResponseInterceptor` envelope for routes that
 * must return raw payloads (e.g. file streams, webhooks, or custom formats).
 */
export const SkipResponseTransform = () => SetMetadata(SKIP_RESPONSE_TRANSFORM_KEY, true);
