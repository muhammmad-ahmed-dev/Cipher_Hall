/*
 * Role-based homes. Learning (enrolling, progress, quizzes, XP, certificates) is for learner
 * accounts; instructors and administrators open lessons in preview and work from their own pages.
 * The API enforces the same split with its roles guard.
 */
export const isLearner = (user) => user?.role === 'STUDENT'

/** Each role's home page: learners their dashboard, instructors the studio, admins the console. */
export const homeOf = (user) => (user?.role === 'ADMIN' ? '/admin' : user?.role === 'INSTRUCTOR' ? '/studio' : '/dashboard')
