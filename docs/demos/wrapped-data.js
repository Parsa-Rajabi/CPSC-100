/*
 * CPSC 100 Wrapped: every number, name and link on the page lives here.
 *
 * This is the only file you need to edit to fill in the term's data. The page reads
 * these values, and wrapped-engine.js turns them into the totals, comparisons and cards.
 *
 * Safe to ship with blanks. Any card whose required data is null or empty is skipped,
 * so a value you have not filled in never shows as a gap on the page.
 *
 * Writing the strings: use curly apostrophes and quotes (’ “ ”), not straight ones.
 * Never put a student’s name or number anywhere in this file.
 */
(function (root) {
  'use strict';

  var WRAPPED_DATA = {
    term: 'Fall 2026',

    // Students’ side (from the course schedule, up to today).
    lecturesHeld: 32,           // Lecture slots to Dec 2, minus the Nov 23 project day.
    minutesPerLecture: 50,
    labs: 10,                   // 10 labs this term.
    projectGroups: 24,
    waysToProgram: 3,           // Blocks (Snap), Python, vibe coding.

    // Teaching team (weekly averages).
    weeks: 13,                  // Sep 7 to Dec 4.
    taCount: 5,                 // 5 TA columns in the TA Hub; the handbook funds three.
    taHoursPerWeek: 12,         // Average per TA.
    instructorHoursPerWeek: 20,
    meetingMinutesPerWeek: {    // All inside the hours above, not added on top.
      team: 60,
      admin: 120,
      other: 120
    },

    // The teaching team, shown with their photos (the “Meet the team” card). The photos
    // are the same files as the Teaching Team page, in docs/assets/teaching-team/, so to
    // add or change one, drop the file there and name it here. Empty the list to hide the
    // card. These are staff whose photos are already public on the site: never add a student.
    team: [
      { name: 'Parsa Rajabi', role: 'Instructor', photo: 'parsa-rajabi.jpg' },
      { name: 'Parsa Seyfourian', role: 'TA', photo: 'parsa-seyfourian.jpg' },
      { name: 'Kate Manskaia', role: 'TA', photo: 'kate-manskaia.jpg' },
      { name: 'Tarvin Arora', role: 'TA', photo: 'tarvin-arora.jpg' },
      { name: 'Sally Han', role: 'TA', photo: 'sally-han.jpg' },
      { name: 'Jessica He', role: 'TA', photo: 'jessica-he.jpg' }
    ],

    // Class superlatives. A row with a null value is hidden. If every row is null,
    // the whole card is skipped.
    superlatives: [
      { label: 'Busiest week', value: 'The week of November 30: Project 2C, the viva voce, and the retrospective with iPeer 2' },
      { label: 'Longest unit', value: 'AI, with five lectures' },
      { label: 'Quietest week', value: 'Midterm break, with one lecture and no lab or quiz' },
      { label: 'Biggest glow-up', value: 'From Snap blocks to Python to a web app you vibe coded' },
      { label: 'Most popular app idea', value: null }            // FILL IN, for example “Study planners”.
    ],

    // Project 2 showcase. The card is hidden when appsBuilt is null and winners is empty.
    project2: {
      appsBuilt: null,          // FILL IN, for example 68.
      appIdeas: [],             // FILL IN: short category names, for example ['Study planners', 'Budget trackers'].
      winners: []               // FILL IN: [{ lab: 'L1A', app: 'App name' }]. App names only, never student names.
    },

    // Surveys. A survey with no link shows “Link on today’s slides and on Canvas.”
    surveys: {
      evaluation: 'https://seoi.ubc.ca/surveys',
      reflection: null,         // FILL IN.
      group: null               // FILL IN.
    },

    finalExam: 'Saturday, December 19, 8:30 am, in PHRM 1101',

    // The two journeys (cards 6 and 7). Fixed narrative: you normally will not change these.
    // Each stop names the part it belongs to, the one line it shows, and the course topic.
    photoJourney: [
      { part: 'Digital Birth', stop: 'Capture', line: 'One pixel on an orange balloon is #FF8C00, which is three numbers: 255, 140 and 0.', topic: 'Binary and images' },
      { part: 'Digital Birth', stop: 'Caption', line: 'The letters in “best night ever 🎉” fit in ASCII. The emoji needs Unicode.', topic: 'Binary and images' },
      { part: 'Digital Birth', stop: 'Save', line: 'The file backs up to a data centre you’ll never see.', topic: 'Data storage' },
      { part: 'Digital Birth', stop: 'Hidden layer', line: 'Metadata records when, and maybe where, you took it. You never typed any of it.', topic: 'Privacy and cookies' },
      { part: 'Digital Birth', stop: 'Post', line: 'An if/else decides whether your location gets attached.', topic: 'Snap programs' },
      { part: 'Digital Adolescence', stop: 'Feed', line: 'A recommender decides which friends see it first.', topic: 'Recommenders' },
      { part: 'Digital Adulthood', stop: 'Years later', line: 'It can be scraped to train an AI, and it’s hard to ever fully delete.', topic: 'How AI learns, and consent and digital traces' }
    ],
    photoIntro: 'Friday night. You snap your friends around a birthday cake and post it.',
    photoEnd: 'One photo, the whole course.',

    coffeeJourney: [
      { part: 'Digital Birth', stop: 'Tap', line: 'Your order becomes one more row in a database of every order you’ve placed.', topic: 'Data storage' },
      { part: 'Digital Birth', stop: 'Permission', line: 'The app asks for your location: only while you’re using it, or always?', topic: 'Privacy and cookies' },
      { part: 'Digital Adolescence', stop: 'Price', line: 'Rewards and offers can change from one customer to the next.', topic: 'Pricing and decision rules' },
      { part: 'Digital Adolescence', stop: 'Your usual', line: 'Next morning, it suggests your usual. It spotted the pattern.', topic: 'Recommenders' },
      { part: 'Digital Adulthood', stop: 'Nudge', line: 'A pop-up makes Accept all big and bright, and Manage settings small and grey.', topic: 'Consent and digital traces' },
      { part: 'Digital Adulthood', stop: 'Trace', line: 'This really happened. Canada’s privacy commissioners found the Tim Hortons app tracked users every few minutes, even when it was closed.', topic: 'Consent and digital traces', source: 'Joint investigation by the federal, BC, Alberta and Quebec privacy commissioners, June 2022.', sourceUrl: 'https://www.priv.gc.ca/en/opc-news/news-and-announcements/2022/nr-c_220601/' }
    ],
    coffeeIntro: '8:52 am. You order a latte on a coffee app on your way to class.',
    coffeeEnd: 'One latte, the whole course.'
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = WRAPPED_DATA;
  }
  if (root) {
    root.WRAPPED_DATA = WRAPPED_DATA;
  }
})(typeof window !== 'undefined' ? window : null);
