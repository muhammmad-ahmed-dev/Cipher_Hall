import { Body, Controller, Delete, Get, HttpCode, Module, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../common/decorators.js';
import { Role, type AuthUser } from '../common/enums.js';
import { CoursesModule } from '../courses/courses.module.js';
import { EnrollDto, LessonDto, SubmitAttemptDto, UpdateLessonDto, UpsertQuizDto } from './learning.dto.js';
import { LearningService } from './learning.service.js';

@ApiTags('Learning')
@ApiBearerAuth()
@Controller()
export class LearningController {
  constructor(private readonly learning: LearningService) {}

  // ----- enrollments & progress -----
  @Post('enrollments')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: 'Enroll the signed-in student in a published course' })
  enroll(@CurrentUser() user: AuthUser, @Body() dto: EnrollDto) {
    return this.learning.enroll(user, dto.courseId);
  }

  @Get('enrollments/me')
  myLearning(@CurrentUser() user: AuthUser) {
    return this.learning.myLearning(user);
  }

  // ----- student management -----
  @Get('users/:id/learning')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: "A learner's courses, progress, certificates, achievements and quiz record (admin)" })
  learnerOverview(@Param('id', ParseUUIDPipe) id: string) {
    return this.learning.learnerOverview(id);
  }

  @Get('courses/:id/students')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  @ApiOperation({ summary: 'Learners enrolled in a course with their progress (course instructor or admin)' })
  courseStudents(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.learning.courseStudents(user, id);
  }

  @Delete('courses/:id/students/:userId')
  @HttpCode(204)
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  @ApiOperation({ summary: 'Remove a learner from a course (course instructor or admin)' })
  unenroll(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('userId', ParseUUIDPipe) userId: string) {
    return this.learning.unenroll(user, id, userId);
  }

  @Get('lessons/:id')
  @ApiOperation({ summary: 'Full lesson content (enrolled students, the instructor, admins)' })
  lesson(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.learning.lesson(user, id);
  }

  @Post('lessons/:id/complete')
  @HttpCode(200)
  @Roles(Role.STUDENT)
  complete(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.learning.completeLesson(user, id);
  }

  // ----- quizzes -----
  @Get('lessons/:id/quiz')
  quiz(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.learning.quiz(user, id);
  }

  @Post('quizzes/:id/attempts')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: 'Submit answers; graded on the server' })
  attempt(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SubmitAttemptDto) {
    return this.learning.submitAttempt(user, id, dto);
  }

  // ----- authoring -----
  @Post('courses/:courseId/lessons')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  createLesson(@CurrentUser() user: AuthUser, @Param('courseId', ParseUUIDPipe) courseId: string, @Body() dto: LessonDto) {
    return this.learning.createLesson(user, courseId, dto);
  }

  @Patch('lessons/:id')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  updateLesson(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLessonDto) {
    return this.learning.updateLesson(user, id, dto);
  }

  @Delete('lessons/:id')
  @HttpCode(204)
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  deleteLesson(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.learning.deleteLesson(user, id);
  }

  @Put('lessons/:id/quiz')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  upsertQuiz(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpsertQuizDto) {
    return this.learning.upsertQuiz(user, id, dto);
  }
}

@Module({
  imports: [CoursesModule],
  controllers: [LearningController],
  providers: [LearningService],
  exports: [LearningService],
})
export class LearningModule {}
