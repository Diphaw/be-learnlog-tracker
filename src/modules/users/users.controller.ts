import { CurrentUser } from '@nestjs/authentication';
import { Body, Controller, Delete, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import { BEARER_AUTH_NAME } from '../../common/openapi/setup-api-docs.js';
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type UpdateProfileInput,
  type UserProfile,
} from './schemas/user.schema.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@ApiBearerAuth(BEARER_AUTH_NAME)
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ResponseMessage('USER_PROFILE_FETCHED', 'User Profile Fetched')
  @ApiOperation({ summary: 'Get current user profile' })
  async getMe(@CurrentUser() currentUser: UserProfile): Promise<UserProfile> {
    return this.usersService.getProfile(currentUser.id);
  }

  @Patch('me')
  @ResponseMessage('USER_PROFILE_UPDATED', 'Profile Updated')
  @ApiOperation({ summary: 'Update current user profile' })
  async updateMe(
    @CurrentUser() currentUser: UserProfile,
    @Body({ schema: updateProfileSchema }) body: UpdateProfileInput,
  ): Promise<UserProfile> {
    return this.usersService.updateProfile(currentUser.id, body);
  }

  @Patch('me/password')
  @ResponseMessage('USER_PASSWORD_UPDATED', 'Password Updated')
  @ApiOperation({ summary: 'Change current user password' })
  async changePassword(
    @CurrentUser() currentUser: UserProfile,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordInput,
  ): Promise<void> {
    await this.usersService.changePassword(currentUser.id, body);
  }

  @Delete('me')
  @ResponseMessage('USER_ACCOUNT_DELETED', 'Account Deleted')
  @ApiOperation({ summary: 'Soft-delete current user account' })
  async deleteMe(@CurrentUser() currentUser: UserProfile): Promise<void> {
    await this.usersService.deleteAccount(currentUser.id);
  }
}
