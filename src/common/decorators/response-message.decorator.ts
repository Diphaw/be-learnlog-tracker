import { SetMetadata } from '@nestjs/common';

export const RESPONSE_META_KEY = 'response_meta';

export interface ResponseMetaConfig {
  code: string;
  message: string;
}

/**
 * Sets the `code` and `message` fields in the standardized API response envelope.
 */
export const ResponseMessage = (code: string, message: string) =>
  SetMetadata(RESPONSE_META_KEY, { code, message } satisfies ResponseMetaConfig);
