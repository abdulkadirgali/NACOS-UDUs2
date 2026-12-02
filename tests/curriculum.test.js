import assert from 'node:assert/strict';
import test from 'node:test';
import { LESSONS, TRACKS } from '../js/data/courses.js';

test('all catalog courses have a complete 20-module curriculum', () => {
  assert.equal(TRACKS.length, 31);
  assert.equal(new Set(TRACKS.map((track) => track.slug)).size, TRACKS.length);

  for (const track of TRACKS) {
    const lessons = LESSONS.filter((lesson) => lesson.trackSlug === track.slug);
    const modules = lessons.filter((lesson) => lesson.kind !== 'checkpoint');
    const checkpoints = lessons.filter((lesson) => lesson.kind === 'checkpoint');
    assert.ok(modules.length >= 20, `${track.slug} has only ${modules.length} modules`);
    assert.ok(checkpoints.length >= 1, `${track.slug} has no unit checkpoint`);
    assert.ok(modules.every((lesson) => lesson.quiz.length >= 2), `${track.slug} has a module without practice questions`);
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
