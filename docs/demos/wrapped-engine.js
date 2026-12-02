/*
 * CPSC 100 Wrapped engine: the term's numbers, the quiz, the journeys and the cards,
 * with no DOM code. The same file runs in the browser (window.WrappedEngine) and in
 * Node (module.exports), so every rule below can be unit tested without a browser.
 *
 * wrapped-data.js holds the values Parsa edits. This file turns them into the totals,
 * comparisons, visible cards and share-card text the page renders.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.WrappedEngine = api;
  }
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  // Bump this when the engine or the page changes, to clear the browser cache.
  var VERSION = 1;

  var MINUTES_PER_DAY = 1440;
  var SECONDS_PER_SONG = 3.5 * 60; // about three and a half minutes a song.

  var CREDIT_COVER = 'Inspired by Spotify Wrapped. Developed by Parsa vibe coding with Claude.';
  var CREDIT_FULL = 'Inspired by Spotify Wrapped. Developed by Parsa vibe coding with Claude. Not affiliated with or endorsed by Spotify.';
  var SURVEY_FALLBACK = 'Link on today’s slides and on Canvas.';

  // Numbers -----------------------------------------------------------------

  function formatNumber(n) {
    return Number(n).toLocaleString('en-CA');
  }

  // Minutes of lecture turned into a span the reader can feel.
  function lectureSpan(lectureMinutes) {
    var days = Math.floor(lectureMinutes / MINUTES_PER_DAY);
    if (days >= 2) return 'more than ' + formatNumber(days) + ' full days';
    if (days === 1) return 'more than a full day';
    return formatNumber(Math.round(lectureMinutes / 60)) + ' hours';
  }

  function derived(data) {
    var lectureMinutes = data.lecturesHeld * data.minutesPerLecture;
    var m = data.meetingMinutesPerWeek || { team: 0, admin: 0, other: 0 };
    var teamMeetingMinutes = (m.team + m.admin + m.other) * data.weeks;
    var teamHours = (data.taCount * data.taHoursPerWeek + data.instructorHoursPerWeek) * data.weeks;
    var teamMinutes = teamHours * 60;
    return {
      lectureMinutes: lectureMinutes,
      lectureSpan: lectureSpan(lectureMinutes),
      // Songs rounded to the nearest ten so it reads as an estimate, not a precise count.
      songs: Math.round(lectureMinutes * 60 / SECONDS_PER_SONG / 10) * 10,
      teamMeetingMinutes: teamMeetingMinutes,
      teamHours: teamHours,
      teamMinutes: teamMinutes,
      fullDays: Math.round(teamHours / 24)
    };
  }

  function comparisonLine(data) {
    var d = derived(data);
    return 'That’s ' + d.lectureSpan + ' of nonstop lecture, or about ' +
      formatNumber(d.songs) + ' songs played back to back.';
  }

  // Skills and the quiz -----------------------------------------------------

  // The six computational thinking skills, in hexagon order. `color` is the token
  // from the page's palette; each skill owns one card colour.
  var SKILLS = [
    {
      key: 'decomp', color: 'decomp', name: 'The Splitter', skill: 'Decomposition',
      line: 'You break big problems into small ones you can actually finish.',
      inCourse: 'Turning your web app into features, each with a way to tell it was done.',
      topicMost: 'Vibe coding your web app',
      next: 'Breaking a patient case, a lab report or an exam plan into parts.'
    },
    {
      key: 'pattern', color: 'pattern', name: 'The Pattern Spotter', skill: 'Pattern recognition',
      line: 'You notice what keeps repeating, even when it’s hidden.',
      inCourse: 'K-means found groups in data that looked random.',
      topicMost: 'K-means clustering',
      next: 'Spotting trends in lab results, symptoms or study data.'
    },
    {
      key: 'abstr', color: 'abstr', name: 'The Filter', skill: 'Abstraction',
      line: 'You keep what matters and let the rest go.',
      inCourse: 'A photo became pixels, and each pixel became three numbers.',
      topicMost: 'Binary and images',
      next: 'Turning a long history into the few facts that change a decision.'
    },
    {
      key: 'algo', color: 'algo', name: 'The Recipe Writer', skill: 'Algorithms',
      line: 'You write steps so clear that anyone can follow them and get the same result.',
      inCourse: 'Sorting a list by hand, one step at a time, before writing any code.',
      topicMost: 'Searching and sorting',
      next: 'Following and writing protocols, from lab procedures to checklists.'
    },
    {
      key: 'model', color: 'model', name: 'The What-If Tester', skill: 'Modelling and simulation',
      line: 'You try it out before you commit.',
      inCourse: 'Changing one variable in Python and watching how the result moved.',
      topicMost: 'Python',
      next: 'Testing a dose, a budget or a schedule before the real thing.'
    },
    {
      key: 'eval', color: 'eval', name: 'The Reviewer', skill: 'Evaluation',
      line: 'You ask whether it works, and who it fails.',
      inCourse: 'Asking who an algorithm or an AI tool leaves out.',
      topicMost: 'Algorithmic bias',
      next: 'Judging a study, a health app or an AI answer before you trust it.'
    }
  ];

  var SKILL_BY_KEY = {};
  SKILLS.forEach(function (s) { SKILL_BY_KEY[s.key] = s; });

  // Four questions. Each skill appears exactly twice across the answers (checked by a test).
  var QUESTIONS = [
    {
      text: 'A group project lands on your desk. What do you do first?',
      answers: [
        { text: 'Split it into parts and share them out', skill: 'decomp' },
        { text: 'Look for a past project that worked', skill: 'pattern' },
        { text: 'Figure out what actually counts for the grade', skill: 'abstr' }
      ]
    },
    {
      text: 'Your feed keeps showing you the same kind of video. What do you do?',
      answers: [
        { text: 'Write down the exact steps to reset it', skill: 'algo' },
        { text: 'Try a few changes and watch what happens', skill: 'model' },
        { text: 'Ask whether the recommender is any good at all', skill: 'eval' }
      ]
    },
    {
      text: 'How do you study for a final?',
      answers: [
        { text: 'Make a step-by-step study plan', skill: 'algo' },
        { text: 'Notice which question types keep coming up', skill: 'pattern' },
        { text: 'Check which study method actually raised your scores', skill: 'eval' }
      ]
    },
    {
      text: 'A friend needs directions to your place. What do you send?',
      answers: [
        { text: 'A simple map with just the key landmarks', skill: 'abstr' },
        { text: 'The trip broken into three easy legs', skill: 'decomp' },
        { text: 'A route you tested in your head first', skill: 'model' }
      ]
    }
  ];

  // picks: skill keys in the order the student answered. The skill with the most picks
  // wins; on a tie, the tied skill picked most recently wins. Returns a key, or null.
  function scoreQuiz(picks) {
    if (!picks || picks.length === 0) return null;
    var counts = {};
    picks.forEach(function (k) { counts[k] = (counts[k] || 0) + 1; });
    var max = 0;
    Object.keys(counts).forEach(function (k) { if (counts[k] > max) max = counts[k]; });
    // Walk back from the last pick: the first one that reached the max is the winner.
    for (var i = picks.length - 1; i >= 0; i--) {
      if (counts[picks[i]] === max) return picks[i];
    }
    return null;
  }

  // Journeys ----------------------------------------------------------------

  // Stepping within a journey card. A stop index plus a direction gives either the next
  // index, or 'leave' when the move should go to the next or previous card instead.
  function journeyNext(index, total) {
    return index < total - 1 ? index + 1 : 'leave';
  }

  function journeyPrev(index) {
    return index > 0 ? index - 1 : 'leave';
  }

  // Surveys -----------------------------------------------------------------

  function surveyInfo(link) {
    return link ? { hasLink: true, url: link } : { hasLink: false, text: SURVEY_FALLBACK };
  }

  // Cards and visibility ----------------------------------------------------

  function visibleSuperlatives(data) {
    return (data.superlatives || []).filter(function (s) {
      return s && s.value != null && s.value !== '';
    });
  }

  function isSuperlativesShown(data) {
    return visibleSuperlatives(data).length > 0;
  }

  function isProject2Shown(data) {
    var p = data.project2 || {};
    var hasApps = p.appsBuilt != null;
    var hasWinners = Array.isArray(p.winners) && p.winners.length > 0;
    return hasApps || hasWinners;
  }

  function isTeamShown(data) {
    return Array.isArray(data.team) && data.team.length > 0;
  }

  // The full card order. `shown` leaves out a card whose data is missing. The page builds
  // the progress bar and the "Card N of M" counter from this list, so a hidden card never
  // takes a slot.
  var CARD_ORDER = [
    { id: 'cover', color: 'navy' },
    { id: 'intro', color: 'decomp' },
    { id: 'time', color: 'pattern' },
    { id: 'behind', color: 'algo' },
    { id: 'team', color: 'model', shown: isTeamShown },
    { id: 'top3', color: 'abstr' },
    { id: 'photo', color: 'eval' },
    { id: 'coffee', color: 'algo' },
    { id: 'ideas', color: 'model' },
    { id: 'superlatives', color: 'abstr', shown: isSuperlativesShown },
    { id: 'project2', color: 'decomp', shown: isProject2Shown },
    { id: 'quiz', color: 'eval' },
    { id: 'result', color: 'navy' },        // the page recolours this to the winning skill
    { id: 'receipts', color: 'algo' },
    { id: 'thennow', color: 'navy' },
    { id: 'questions', color: 'pattern' },
    { id: 'surveys', color: 'decomp' },
    { id: 'wrap', color: 'navy' }
  ];

  function cards(data) {
    return CARD_ORDER.filter(function (c) {
      return !c.shown || c.shown(data);
    });
  }

  // Share card --------------------------------------------------------------

  // The only per-student thing on the image is the thinking status. Everything else is
  // class-wide. resultKey is the quiz winner, or null when the quiz was not done.
  function shareText(data, resultKey) {
    var d = derived(data);
    var skill = resultKey ? SKILL_BY_KEY[resultKey] : null;
    return {
      title: 'My CPSC 100 Wrapped',
      term: data.term,
      status: skill ? skill.name : 'Computational thinker',
      skill: skill ? skill.skill : null,
      stats: [
        formatNumber(d.lectureMinutes) + ' minutes of lecture',
        formatNumber(data.labs) + ' labs',
        formatNumber(d.teamMinutes) + ' teaching-team minutes'
      ],
      credit: CREDIT_FULL
    };
  }

  return {
    VERSION: VERSION,
    CREDIT_COVER: CREDIT_COVER,
    CREDIT_FULL: CREDIT_FULL,
    SURVEY_FALLBACK: SURVEY_FALLBACK,
    formatNumber: formatNumber,
    lectureSpan: lectureSpan,
    derived: derived,
    comparisonLine: comparisonLine,
    SKILLS: SKILLS,
    SKILL_BY_KEY: SKILL_BY_KEY,
    QUESTIONS: QUESTIONS,
    scoreQuiz: scoreQuiz,
    journeyNext: journeyNext,
    journeyPrev: journeyPrev,
    surveyInfo: surveyInfo,
    visibleSuperlatives: visibleSuperlatives,
    isSuperlativesShown: isSuperlativesShown,
    isProject2Shown: isProject2Shown,
    isTeamShown: isTeamShown,
    CARD_ORDER: CARD_ORDER,
    cards: cards,
    shareText: shareText
  };
});
