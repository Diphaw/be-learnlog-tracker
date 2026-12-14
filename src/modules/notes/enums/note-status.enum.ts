export const NoteStatus = {
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  ARCHIVED: 'ARCHIVED',
} as const;

export type NoteStatus = (typeof NoteStatus)[keyof typeof NoteStatus];
