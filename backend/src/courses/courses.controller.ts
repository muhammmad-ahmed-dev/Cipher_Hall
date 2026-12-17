import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Public, Roles } from '../common/decorators.js';
import { Role, type AuthUser } from '../common/enums.js';
import { MAX_UPLOAD_BYTES, type UploadedImage } from '../storage/storage.module.js';
import { AdminCourseQueryDto, CourseQueryDto, CreateCourseDto, CreateReviewDto, ReviewDecisionDto, UpdateCourseDto } from './courses.dto.js';
import { CoursesService } from './courses.service.js';

@ApiTags('Courses')
@Controller()
export class CoursesController {
  constructor(private readonly courses: CoursesService) {}

  // ---------- public catalog ----------
  @Public()
  @Get('categories')
  categories() {
    return this.courses.categories();
  }

  @Public()
  @Get('courses')
  @ApiOperation({ summary: 'Search, filter, sort and paginate published courses' })
  catalog(@Query() q: CourseQueryDto) {
    return this.courses.catalog(q);
  }

  @Public()
  @Get('courses/:slug')
  @ApiOperation({ summary: 'Course detail by slug or id (includes viewer progress when signed in)' })
  detail(@Param('slug') slug: string, @CurrentUser() user?: AuthUser) {
    return this.courses.detail(slug, user);
  }

  @Public()
  @Get('courses/:id/reviews')
  reviews(@Param('id', ParseUUIDPipe) id: string) {
    return this.courses.reviews(id);
  }

  @ApiBearerAuth()
  @Put('courses/:id/reviews')
  @Roles(Role.STUDENT)
  review(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateReviewDto) {
    return this.courses.upsertReview(user, id, dto);
  }

  // ---------- instructor studio ----------
  @ApiBearerAuth()
  @Get('instructor/courses')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  mine(@CurrentUser() user: AuthUser) {
    return this.courses.mine(user);
  }

  @ApiBearerAuth()
  @Post('courses')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCourseDto) {
    return this.courses.create(user, dto);
  }

  @ApiBearerAuth()
  @Patch('courses/:id')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCourseDto) {
    return this.courses.update(user, id, dto);
  }

  @ApiBearerAuth()
  @Delete('courses/:id')
  @HttpCode(204)
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.courses.remove(user, id);
  }

  @ApiBearerAuth()
  @Post('courses/:id/thumbnail')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  thumbnail(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @UploadedFile() file: UploadedImage) {
    return this.courses.uploadThumbnail(user, id, file);
  }

  @ApiBearerAuth()
  @Post('courses/:id/submit')
  @HttpCode(200)
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  @ApiOperation({ summary: 'Submit a draft course for administrator review' })
  submit(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.courses.submit(user, id);
  }

  // ---------- admin moderation ----------
  @ApiBearerAuth()
  @Get('admin/courses')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Every course from every instructor, in any status (admin only)' })
  allCourses(@Query() q: AdminCourseQueryDto) {
    return this.courses.all(q);
  }

  @ApiBearerAuth()
  @Get('admin/courses/pending')
  @Roles(Role.ADMIN)
  pending() {
    return this.courses.pending();
  }

  @ApiBearerAuth()
  @Patch('courses/:id/review')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Approve (publish) or reject a pending course' })
  decide(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewDecisionDto) {
    return this.courses.review(admin, id, dto);
  }
}
