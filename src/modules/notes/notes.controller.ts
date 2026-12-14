import { CurrentUser } from '@nestjs/authentication';
import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import type { PaginatedResult } from '../../common/interfaces/api-response.interface.js';
import { BEARER_AUTH_NAME } from '../../common/openapi/setup-api-docs.js';
import { uuidParamSchema } from '../../common/schemas/uuid-param.schema.js';
import type { AuthUser } from '../auth/types/auth-user.type.js';
import { NotesService } from './notes.service.js';
import {
  createNoteSchema,
  listNotesQuerySchema,
  toggleNotePinSchema,
  updateNoteSchema,
  type CreateNoteInput,
  type ListNotesQuery,
  type NoteDto,
  type ToggleNotePinInput,
  type UpdateNoteInput,
} from './schemas/note.schema.js';

@ApiTags('Notes')
@ApiBearerAuth(BEARER_AUTH_NAME)
@Controller({ path: 'notes', version: '1' })
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get()
  @ResponseMessage('NOTES_FETCHED', 'Notes Fetched')
  @ApiOperation({ summary: 'List paginated notes with search, status, pin, and tag filters' })
  async list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: listNotesQuerySchema }) query: ListNotesQuery,
  ): Promise<PaginatedResult<NoteDto>> {
    return this.notesService.listByUser(user.id, query);
  }

  @Post()
  @ResponseMessage('NOTE_CREATED', 'Note Created')
  @ApiOperation({ summary: 'Create a new Markdown note (auto-creates missing tags)' })
  async create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createNoteSchema }) body: CreateNoteInput,
  ): Promise<NoteDto> {
    return this.notesService.create(user.id, body);
  }

  @Get(':id')
  @ResponseMessage('NOTE_FETCHED', 'Note Fetched')
  @ApiOperation({ summary: 'Get note detail by ID' })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ): Promise<NoteDto> {
    return this.notesService.findOne(user.id, id);
  }

  @Patch(':id')
  @ResponseMessage('NOTE_UPDATED', 'Note Updated')
  @ApiOperation({ summary: 'Update a note and optionally replace its tags' })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
    @Body({ schema: updateNoteSchema }) body: UpdateNoteInput,
  ): Promise<NoteDto> {
    return this.notesService.update(user.id, id, body);
  }

  @Patch(':id/pin')
  @ResponseMessage('NOTE_PIN_UPDATED', 'Note Pin Updated')
  @ApiOperation({ summary: 'Toggle or explicitly set pin status on a note' })
  async togglePin(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
    @Body({ schema: toggleNotePinSchema }) body: ToggleNotePinInput,
  ): Promise<NoteDto> {
    return this.notesService.togglePin(user.id, id, body);
  }

  @Delete(':id')
  @ResponseMessage('NOTE_DELETED', 'Note Deleted')
  @ApiOperation({ summary: 'Soft-delete a note' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ): Promise<void> {
    await this.notesService.remove(user.id, id);
  }
}
