#!/usr/bin/env bash
# Creates labels, milestones and one issue per user story (docs/AGILE.md) in the
# current GitHub repository. Requires the GitHub CLI: gh auth login
set -euo pipefail
repo=$(gh repo view --json nameWithOwner -q .nameWithOwner)
echo "Creating backlog in $repo"

for l in "backend:1d76db" "frontend:a2eeef" "database:5319e7" "ai:fbca04" "devops:0e8a16" "docs:c5def5"; do
  gh label create "${l%%:*}" --color "${l##*:}" --force >/dev/null
done

for m in "M1 Foundations" "M2 Learning loop" "M3 Authoring and AI" "M4 Release and submission"; do
  gh api "repos/$repo/milestones" -f title="$m" >/dev/null 2>&1 || true
done

issue() { gh issue create --title "$1" --label "$2" --milestone "$3" --body "$4" >/dev/null && echo "  + $1"; }

issue "US-01 Register and sign in" backend "M1 Foundations" "As a visitor, I want to register and sign in, so that my progress is saved."
issue "US-02 Normalized schema and legacy migration" database "M1 Foundations" "As a developer, I want a normalized schema with the 60 old courses migrated."
issue "US-03 Browse and search courses" frontend "M1 Foundations" "As a user, I want to browse and search courses by track and level."
issue "US-04 Role-based access control" backend "M1 Foundations" "As an admin, I want role-based access on every endpoint."
issue "US-05 Enroll and study lessons" backend "M2 Learning loop" "As a student, I want to enroll and study lessons with progress tracking."
issue "US-06 Server-graded quizzes" backend "M2 Learning loop" "As a student, I want server-graded quizzes with explanations."
issue "US-07 Gamification" backend "M2 Learning loop" "As a student, I want XP, levels, streaks, badges and a leaderboard."
issue "US-08 Verifiable certificates" frontend "M2 Learning loop" "As a student, I want a certificate anyone can verify."
issue "US-09 Course authoring" frontend "M3 Authoring and AI" "As an instructor, I want to create courses, lessons and quizzes."
issue "US-10 Submit for review" backend "M3 Authoring and AI" "As an instructor, I want to submit a course for review and see feedback."
issue "US-11 Admin review and user management" frontend "M3 Authoring and AI" "As an admin, I want to approve or reject courses and manage users."
issue "US-12 AI course recommendations" ai "M3 Authoring and AI" "As a student, I want course recommendations with reasons."
issue "US-13 AI lesson tutor" ai "M3 Authoring and AI" "As a student, I want to ask an AI tutor about the lesson I am reading."
issue "US-14 Dashboards and analytics" frontend "M4 Release and submission" "As a user, I want dashboards and analytics for my role."
issue "US-15 Notifications" backend "M4 Release and submission" "As a user, I want in-app notifications of important events."
issue "US-16 Profile and avatar" frontend "M4 Release and submission" "As a user, I want to upload an avatar and edit my profile."
issue "US-17 Tests and CI/CD" devops "M4 Release and submission" "As the team, we want automated tests and CI/CD."
issue "US-18 Deployment and documentation" docs "M4 Release and submission" "As the team, we want the app deployed with documentation."
echo "Done."
