import { CurrentUser } from '@nestjs/authentication';
import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import { BEARER_AUTH_NAME } from '../../common/openapi/setup-api-docs.js';
import { uuidParamSchema } from '../../common/schemas/uuid-param.schema.js';
import type { AuthUser } from '../auth/types/auth-user.type.js';
import {
  createTagSchema,
  listTagsQuerySchema,
  updateTagSchema,
  type CreateTagInput,
  type ListTagsQuery,
  type TagDto,
  type UpdateTagInput,
} from './schemas/tag.schema.js';
import { TagsService } from './tags.service.js';

@ApiTags('Tags')
@ApiBearerAuth(BEARER_AUTH_NAME)
@Controller({ path: 'tags', version: '1' })
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  @Get()
  @ResponseMessage('TAGS_FETCHED', 'Tags Fetched')
  @ApiOperation({ summary: 'List all tags owned by the current user' })
  async list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: listTagsQuerySchema }) query: ListTagsQuery,
  ): Promise<TagDto[]> {
    return this.tagsService.listByUser(user.id, query);
  }

  @Post()
  @ResponseMessage('TAG_CREATED', 'Tag Created')
  @ApiOperation({ summary: 'Create a new tag' })
  async create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createTagSchema }) body: CreateTagInput,
  ): Promise<TagDto> {
    return this.tagsService.create(user.id, body);
  }

  @Patch(':id')
  @ResponseMessage('TAG_UPDATED', 'Tag Updated')
  @ApiOperation({ summary: 'Update an existing tag' })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
    @Body({ schema: updateTagSchema }) body: UpdateTagInput,
  ): Promise<TagDto> {
    return this.tagsService.update(user.id, id, body);
  }

  @Delete(':id')
  @ResponseMessage('TAG_DELETED', 'Tag Deleted')
  @ApiOperation({ summary: 'Delete a tag' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ): Promise<void> {
    await this.tagsService.remove(user.id, id);
  }
}
