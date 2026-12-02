// Engine tests for CPSC 100 Wrapped: derived numbers, the quiz, journeys, card hiding
// and the share-card text, with no browser. Run: npm run test:unit
'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const E = require(path.join(__dirname, '..', '..', 'docs', 'demos', 'wrapped-engine.js'));
const DATA = require(path.join(__dirname, '..', '..', 'docs', 'demos', 'wrapped-data.js'));

// A deep copy of the shipped data, so a test can change a value without touching the rest.
function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

describe('derived numbers', () => {
  test('the defaults give 1,600, 3,900, 1,040, 62,400 and 43', () => {
    const d = E.derived(DATA);
    assert.equal(d.lectureMinutes, 1600);
    assert.equal(d.teamMeetingMinutes, 3900);
    assert.equal(d.teamHours, 1040);
    assert.equal(d.teamMinutes, 62400);
    assert.equal(d.fullDays, 43);
    assert.equal(d.songs, 460);
  });

  test('the comparison line reads exactly as the handout says', () => {
    assert.equal(
      E.comparisonLine(DATA),
      'That’s more than a full day of nonstop lecture, or about 460 songs played back to back.'
    );
  });

  test('three TAs give 728 hours, 43,680 minutes and 30 days', () => {
    const data = clone(DATA);
    data.taCount = 3;
    const d = E.derived(data);
    assert.equal(d.teamHours, 728);
    assert.equal(d.teamMinutes, 43680);
    assert.equal(d.fullDays, 30);
  });

  test('numbers format with the en-CA thousands separator', () => {
    assert.equal(E.formatNumber(62400), '62,400');
    assert.equal(E.formatNumber(460), '460');
  });

  test('the lecture span scales with the minutes', () => {
    assert.equal(E.lectureSpan(1600), 'more than a full day');
    assert.equal(E.lectureSpan(3000), 'more than 2 full days');
    assert.equal(E.lectureSpan(600), '10 hours');
  });
});

describe('the quiz', () => {
  test('each skill appears exactly twice across the four questions', () => {
    const counts = {};
    let answers = 0;
    E.QUESTIONS.forEach((q) => q.answers.forEach((a) => {
      counts[a.skill] = (counts[a.skill] || 0) + 1;
      answers += 1;
    }));
    assert.equal(answers, 12);
    assert.equal(E.QUESTIONS.length, 4);
    for (const s of E.SKILLS) assert.equal(counts[s.key], 2, s.key);
    // Every answer names a real skill.
    for (const q of E.QUESTIONS) for (const a of q.answers) assert.ok(E.SKILL_BY_KEY[a.skill], a.skill);
  });

  test('the skill with the most picks wins', () => {
    assert.equal(E.scoreQuiz(['pattern', 'eval', 'eval', 'decomp']), 'eval');
  });

  test('a tie goes to the skill picked most recently', () => {
    assert.equal(E.scoreQuiz(['decomp', 'algo', 'pattern', 'model']), 'model');
    assert.equal(E.scoreQuiz(['algo', 'algo', 'eval', 'eval']), 'eval');
  });

  test('no picks gives no result', () => {
    assert.equal(E.scoreQuiz([]), null);
    assert.equal(E.scoreQuiz(null), null);
  });

  test('there are six skills, each with the copy the result card needs', () => {
    assert.equal(E.SKILLS.length, 6);
    for (const s of E.SKILLS) {
      for (const field of ['name', 'skill', 'line', 'inCourse', 'topicMost', 'next', 'color']) {
        assert.ok(s[field], s.key + ' missing ' + field);
      }
    }
  });
});

describe('journeys', () => {
  test('the photo has seven stops and the coffee order six', () => {
    assert.equal(DATA.photoJourney.length, 7);
    assert.equal(DATA.coffeeJourney.length, 6);
  });

  test('stepping forward visits every stop before leaving the card', () => {
    const total = DATA.photoJourney.length;
    const visited = [];
    let i = 0;
    visited.push(i);
    let next = E.journeyNext(i, total);
    while (next !== 'leave') {
      visited.push(next);
      i = next;
      next = E.journeyNext(i, total);
    }
    assert.deepEqual(visited, [0, 1, 2, 3, 4, 5, 6]);
    assert.equal(E.journeyNext(total - 1, total), 'leave');
  });

  test('going back from the first stop leaves the card', () => {
    assert.equal(E.journeyPrev(0), 'leave');
    assert.equal(E.journeyPrev(3), 2);
  });

  test('the last coffee stop carries the Tim Hortons source', () => {
    const last = DATA.coffeeJourney[DATA.coffeeJourney.length - 1];
    assert.match(last.source, /privacy commissioners/);
    assert.match(last.sourceUrl, /^https:\/\/www\.priv\.gc\.ca\//);
  });
});

describe('cards and hiding', () => {
  test('a superlative with a null value is left out', () => {
    const shown = E.visibleSuperlatives(DATA).map((s) => s.label);
    assert.ok(!shown.includes('Most popular app idea'));
    assert.ok(shown.includes('Busiest week'));
  });

  test('the superlatives card hides when every row is null', () => {
    const data = clone(DATA);
    data.superlatives = data.superlatives.map((s) => ({ label: s.label, value: null }));
    assert.equal(E.isSuperlativesShown(data), false);
    assert.ok(!E.cards(data).some((c) => c.id === 'superlatives'));
  });

  test('the Project 2 card hides when appsBuilt is null and winners is empty', () => {
    assert.equal(E.isProject2Shown(DATA), false);
    assert.ok(!E.cards(DATA).some((c) => c.id === 'project2'));
  });

  test('the Project 2 card shows once it has apps or winners', () => {
    const withApps = clone(DATA);
    withApps.project2.appsBuilt = 68;
    assert.equal(E.isProject2Shown(withApps), true);
    const withWinners = clone(DATA);
    withWinners.project2.winners = [{ lab: 'L1A', app: 'Study Buddy' }];
    assert.equal(E.isProject2Shown(withWinners), true);
  });

  test('the team card shows with the default team and hides when the list is empty', () => {
    assert.equal(E.isTeamShown(DATA), true);
    assert.ok(E.cards(DATA).some((c) => c.id === 'team'));
    const empty = clone(DATA);
    empty.team = [];
    assert.equal(E.isTeamShown(empty), false);
    assert.ok(!E.cards(empty).some((c) => c.id === 'team'));
  });

  test('the team card sits right after Behind the scenes', () => {
    const ids = E.cards(DATA).map((c) => c.id);
    assert.equal(ids[ids.indexOf('behind') + 1], 'team');
  });

  test('a survey with no link falls back to the slides-and-Canvas text', () => {
    assert.deepEqual(E.surveyInfo(null), { hasLink: false, text: E.SURVEY_FALLBACK });
    assert.match(E.SURVEY_FALLBACK, /Canvas/);
    assert.deepEqual(E.surveyInfo('https://seoi.ubc.ca/surveys'),
      { hasLink: true, url: 'https://seoi.ubc.ca/surveys' });
  });

  test('every shown card names a palette colour', () => {
    const palette = ['navy', 'decomp', 'pattern', 'abstr', 'model', 'algo', 'eval'];
    for (const c of E.cards(DATA)) assert.ok(palette.includes(c.color), c.id);
  });
});

describe('share card text', () => {
  test('without the quiz it says computational thinker and only class stats', () => {
    const s = E.shareText(DATA, null);
    assert.equal(s.status, 'Computational thinker');
    assert.equal(s.skill, null);
    assert.deepEqual(s.stats, [
      '1,600 minutes of lecture',
      '10 labs',
      '62,400 teaching-team minutes'
    ]);
  });

  test('with the quiz it carries the thinking status, nothing else about the student', () => {
    const s = E.shareText(DATA, 'eval');
    assert.equal(s.status, 'The Reviewer');
    assert.equal(s.skill, 'Evaluation');
    // The only fields are the fixed title and term, the status, class stats and the credit.
    assert.deepEqual(Object.keys(s).sort(),
      ['credit', 'skill', 'stats', 'status', 'term', 'title']);
    assert.match(s.credit, /Not affiliated with or endorsed by Spotify\.$/);
  });
});

describe('credit lines', () => {
  test('the two credit lines read exactly as required', () => {
    assert.equal(E.CREDIT_COVER,
      'Inspired by Spotify Wrapped. Developed by Parsa vibe coding with Claude.');
    assert.equal(E.CREDIT_FULL,
      'Inspired by Spotify Wrapped. Developed by Parsa vibe coding with Claude. Not affiliated with or endorsed by Spotify.');
  });
});
