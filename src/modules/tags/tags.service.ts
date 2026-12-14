import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';
import {
  EntityNotFoundException,
  ResourceConflictException,
} from '../../common/exceptions/domain.exception.js';
import { User } from '../users/entities/user.entity.js';
import { DEFAULT_TAG_COLOR, Tag } from './entities/tag.entity.js';
import {
  slugifyTagName,
  toTagDto,
  type CreateTagInput,
  type ListTagsQuery,
  type TagDto,
  type UpdateTagInput,
} from './schemas/tag.schema.js';

@Injectable()
export class TagsService {
  constructor(private readonly em: EntityManager) {}

  async listByUser(userId: string, query: ListTagsQuery = {}): Promise<TagDto[]> {
    const where =
      query.search && query.search.length > 0
        ? {
            user: userId,
            $or: [
              { name: { $ilike: `%${query.search}%` } },
              { slug: { $ilike: `%${slugifyTagName(query.search)}%` } },
            ],
          }
        : { user: userId };

    const tags = await this.em.find(Tag, where, { orderBy: { name: 'asc' } });
    return tags.map(toTagDto);
  }

  async create(userId: string, input: CreateTagInput): Promise<TagDto> {
    const slug = slugifyTagName(input.name);
    const existing = await this.em.findOne(Tag, { user: userId, slug });

    if (existing) {
      throw new ResourceConflictException(`Tag "${input.name}" already exists`);
    }

    const tag = this.em.create(Tag, {
      user: this.em.getReference(User, userId),
      name: input.name.trim(),
      slug,
      color: input.color ?? DEFAULT_TAG_COLOR,
    });

    await this.em.persist(tag).flush();
    return toTagDto(tag);
  }

  async update(userId: string, tagId: string, input: UpdateTagInput): Promise<TagDto> {
    const tag = await this.findOwnedTagOrFail(userId, tagId);

    if (input.name !== undefined) {
      const nextSlug = slugifyTagName(input.name);
      if (nextSlug !== tag.slug) {
        const duplicate = await this.em.findOne(Tag, { user: userId, slug: nextSlug });
        if (duplicate) {
          throw new ResourceConflictException(`Tag "${input.name}" already exists`);
        }
      }

      tag.name = input.name.trim();
      tag.slug = nextSlug;
    }

    if (input.color !== undefined) {
      tag.color = input.color;
    }

    await this.em.flush();
    return toTagDto(tag);
  }

  async remove(userId: string, tagId: string): Promise<void> {
    const tag = await this.findOwnedTagOrFail(userId, tagId);
    await this.em.remove(tag).flush();
  }

  /**
   * Resolves a list of tag names/slugs for a user, automatically creating
   * any missing tags (FR-B2). Persists newly created tags without flushing so
   * callers (e.g. NotesService) can commit everything in a single Unit of Work.
   */
  async findOrCreateByNames(userId: string, rawNames: string[]): Promise<Tag[]> {
    const normalizedBySlug = new Map<string, string>();
    for (const rawName of rawNames) {
      const cleaned = rawName.trim();
      const slug = slugifyTagName(cleaned);
      if (slug.length > 0 && !normalizedBySlug.has(slug)) {
        normalizedBySlug.set(slug, cleaned);
      }
    }

    const slugs = [...normalizedBySlug.keys()];
    if (slugs.length === 0) {
      return [];
    }

    const existingTags = await this.em.find(Tag, {
      user: userId,
      slug: { $in: slugs },
    });

    const existingBySlug = new Map(existingTags.map((tag) => [tag.slug, tag]));
    const userRef = this.em.getReference(User, userId);
    const resolved: Tag[] = [];

    for (const [slug, name] of normalizedBySlug) {
      const found = existingBySlug.get(slug);
      if (found) {
        resolved.push(found);
        continue;
      }

      const created = this.em.create(Tag, {
        user: userRef,
        name,
        slug,
        color: DEFAULT_TAG_COLOR,
      });
      this.em.persist(created);
      resolved.push(created);
    }

    return resolved;
  }

  private async findOwnedTagOrFail(userId: string, tagId: string): Promise<Tag> {
    const tag = await this.em.findOne(Tag, { id: tagId, user: userId });
    if (!tag) {
      throw new EntityNotFoundException('Tag', tagId);
    }

    return tag;
  }
}
