import { Body, Controller, Get, HttpCode, Module, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { CurrentUser, Public, Roles } from '../common/decorators.js';
import { Role, type AuthUser } from '../common/enums.js';
import { CoursesModule } from '../courses/courses.module.js';
import { RecommendationService } from './recommendation.service.js';
import { TutorService } from './tutor.service.js';

class LimitQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit = 6;
}

class EvalQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  k = 5;
}

class AskTutorDto {
  @ApiProperty({ example: 'Why is written permission so important in ethical hacking?' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(3, 1000)
  question: string;
}

@ApiTags('AI')
@Controller('ai')
export class AiController {
  constructor(
    private readonly recommendations: RecommendationService,
    private readonly tutor: TutorService,
  ) {}

  @ApiBearerAuth()
  @Get('recommendations')
  @ApiOperation({ summary: 'Personalised, explained course recommendations for the signed-in learner' })
  recommend(@CurrentUser() user: AuthUser, @Query() q: LimitQuery) {
    return this.recommendations.forUser(user.id, q.limit);
  }

  @Public()
  @Get('similar/:courseId')
  similar(@Param('courseId', ParseUUIDPipe) courseId: string, @Query() q: LimitQuery) {
    return this.recommendations.similar(courseId, Math.min(q.limit, 8));
  }

  @ApiBearerAuth()
  @Post('tutor/:lessonId')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Ask the AI tutor a question about a lesson' })
  ask(@CurrentUser() user: AuthUser, @Param('lessonId', ParseUUIDPipe) lessonId: string, @Body() dto: AskTutorDto) {
    return this.tutor.ask(user, lessonId, dto.question);
  }

  @ApiBearerAuth()
  @Get('tutor/:lessonId/history')
  history(@CurrentUser() user: AuthUser, @Param('lessonId', ParseUUIDPipe) lessonId: string) {
    return this.tutor.history(user, lessonId);
  }

  @ApiBearerAuth()
  @Get('evaluation')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Offline evaluation of the recommender (HitRate@k, Precision@k, MRR, coverage)' })
  evaluation(@Query() q: EvalQuery) {
    return this.recommendations.evaluation(q.k);
  }
}

@Module({
  imports: [CoursesModule],
  controllers: [AiController],
  providers: [RecommendationService, TutorService],
})
export class AiModule {}
