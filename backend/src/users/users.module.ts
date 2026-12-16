import { Body, Controller, Get, Module, Param, ParseUUIDPipe, Patch, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CurrentUser, Roles } from '../common/decorators.js';
import { Role, type AuthUser } from '../common/enums.js';
import { User } from '../database/entities/index.js';
import { MAX_UPLOAD_BYTES, type UploadedImage } from '../storage/storage.module.js';
import { AdminUpdateUserDto, AdminUserQueryDto, UpdateProfileDto } from './users.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.users.getProfile(user.id);
  }

  @Patch('me')
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.users.updateProfile(user.id, dto);
  }

  @Post('me/avatar')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  avatar(@CurrentUser() user: AuthUser, @UploadedFile() file: UploadedImage) {
    return this.users.updateAvatar(user.id, file);
  }

  // ----- administrator only -----
  @Get()
  @Roles(Role.ADMIN)
  list(@Query() q: AdminUserQueryDto) {
    return this.users.list(q);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  adminUpdate(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AdminUpdateUserDto) {
    return this.users.adminUpdate(admin, id, dto);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
