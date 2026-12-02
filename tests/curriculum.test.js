import assert from 'node:assert/strict';
import test from 'node:test';
import { ACADEMY_WEEKS, LESSONS, TRACKS } from '../js/data/courses.js';

test('all catalog courses have a complete three-week 21-24 module curriculum', () => {
  assert.equal(TRACKS.length, 31);
  assert.equal(new Set(TRACKS.map((track) => track.slug)).size, TRACKS.length);
  assert.deepEqual(ACADEMY_WEEKS.map((week) => week.title), [
    'Foundations & Core Mechanics',
    'Applied Engineering & Intermediate Systems',
    'Production Architecture, Security & Capstone Project',
  ]);

  for (const track of TRACKS) {
    const lessons = LESSONS.filter((lesson) => lesson.trackSlug === track.slug);
    const modules = lessons.filter((lesson) => lesson.kind !== 'checkpoint');
    const checkpoints = lessons.filter((lesson) => lesson.kind === 'checkpoint');
    assert.ok(modules.length >= 21 && modules.length <= 24, `${track.slug} has ${modules.length} modules`);
    const totalModuleMinutes = modules.reduce((total, lesson) => total + lesson.estimatedMinutes, 0);
    assert.ok(totalModuleMinutes >= 21 * 60 && totalModuleMinutes <= 30 * 60, `${track.slug} totals ${totalModuleMinutes} module minutes`);
    assert.equal(checkpoints.length, 3, `${track.slug} should have one checkpoint per week`);
    assert.deepEqual(checkpoints.map((lesson) => lesson.week), [1, 2, 3]);
    assert.equal(checkpoints[2].module, 'Final Week 3 Capstone Checkpoint');

    for (const week of ACADEMY_WEEKS) {
      const weekModules = modules.filter((lesson) => lesson.week === week.week);
      assert.ok(weekModules.length >= 7 && weekModules.length <= 8, `${track.slug} week ${week.week} has ${weekModules.length} modules`);
    }

    for (const lesson of modules) {
      assert.ok(lesson.estimatedMinutes >= 60 && lesson.estimatedMinutes <= 90, `${lesson.slug} has an invalid estimate`);
      assert.equal(lesson.objectives.length, 4, `${lesson.slug} should have four learning objectives`);
      assert.ok(lesson.sections.length >= 4, `${lesson.slug} needs at least four lesson sections`);
      assert.ok(lesson.sections.every((section) => section.paragraphs.length >= 3), `${lesson.slug} has a shallow lesson section`);
      assert.ok(lesson.sections.some((section) => section.code), `${lesson.slug} needs a code, command, or worked-example block`);
      assert.match(lesson.labTask, /35-45 minutes/, `${lesson.slug} needs a 35-45 minute local lab`);
      assert.equal(lesson.summaryParagraphs.length, 3, `${lesson.slug} needs key takeaways`);
      assert.ok(lesson.quiz.length >= 3 && lesson.quiz.length <= 5, `${lesson.slug} needs 3-5 knowledge checks`);
      assert.ok(lesson.quiz.every((question) => question.options.length === 4), `${lesson.slug} has an incomplete question`);
      assert.ok(lesson.quiz.every((question) => /student|team|learner|teammate/i.test(question.question)), `${lesson.slug} needs scenario-based questions`);
    }
  }
});

test('lesson and checkpoint slugs are unique and refer to known courses', () => {
  assert.equal(new Set(LESSONS.map((lesson) => lesson.slug)).size, LESSONS.length);
  const trackSlugs = new Set(TRACKS.map((track) => track.slug));
  assert.ok(LESSONS.every((lesson) => trackSlugs.has(lesson.trackSlug)));
});

test('courses cover all three departments and learner levels', () => {
  assert.deepEqual(
    new Set(TRACKS.map((track) => track.department)),
    new Set(['Computer Science', 'Software Engineering', 'Cybersecurity']),
  );
  assert.deepEqual(
    new Set(TRACKS.map((track) => track.level)),
    new Set(['Beginner', 'Intermediate', 'Master']),
  );
});
