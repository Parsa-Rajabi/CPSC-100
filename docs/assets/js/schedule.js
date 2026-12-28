// The Schedule page (docs/schedule.md). The page itself is a plain list of weeks. This script
// reads those weeks and offers five views of them: a Monday to Friday calendar, the weeks, every
// deadline by type or date, how busy each week is, and the days with no class. Nothing is written twice, and without the script the weeks still work.
//
// #/schedule?view=weeks (or calendar, deadlines, busy, no-class) opens one view, for links from Canvas, and
// #/schedule?view=deadlines&sort=date opens the deadlines by date instead of by type.
// #/schedule?today=2027-01-20 shows the page as it will look on that day.
(function () {
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  // The groups in the By type list. Colours stay broad so the calendar has few of them, and this
  // list is finer: an assignment and a group contract are both brown project work. A retrospective
  // and the peer evaluation after it are one round, so this list pairs them. Nothing else does.
  var TYPES = [
    ['Quizzes', /^Quiz \d+ closes/], ['Quiz viewings', /viewing/], ['Pre-labs', /^Pre-lab/], ['Lab reflections', /^Lab \d+ reflection$/], ['Assignments', /assignment$/], ['Stand-ups', /^Stand-up/],
    ['Retrospectives and peer evaluations', /^(Retrospective|Peer evaluation)/], ['Project', /^(?!(Add|Drop) deadline|Exam period)/],
    ['UBC registration', /^(Add|Drop) deadline/], ['Final exam', /^Exam period/]
  ];
  // For the Busy weeks view. Big things count three times as much as quick ones, such as a
  // stand-up or a pre-lab. A late deadline is not more work, so it counts for nothing. A week is busy
  // from 7 and medium from 4.
  var BIG = /^Quiz|assignment$|report$|video$|application$|^Viva voce/;
  function effort(entry) { return / late deadline$/.test(entry.text) ? 0 : BIG.test(entry.text) ? 3 : 1; }
  function busyness(load) { return load >= 7 ? 'Busy' : load >= 4 ? 'Medium' : load ? 'Light' : 'None due'; }

  var KINDS = { quiz: 'Quizzes', viewing: 'Quiz viewings', lab: 'Labs', project: 'Project', standup: 'Stand-ups',
    retrospective: 'Retrospectives', peer: 'Peer evaluations', exam: 'Final exam',
    registration: 'Add/drop', hours: 'Drop-in hours' };
  // Where each kind is handed in, or taken. Change a place here and every view follows.
  var PLACES = { quiz: 'ORCA', viewing: 'ORCA', lab: 'PrairieLearn', project: 'Canvas', retrospective: 'Canvas',
    standup: 'PrairieLearn', peer: 'iPeer', registration: 'Workday' };
  var HINT = 'Point at a pre-lab or a quiz viewing to see the days it is open.';
  var VIEW_KEY = 'cpsc100.schedule-view';
  var SORT_KEY = 'cpsc100.schedule-sort';

  function element(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  function isoDate(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  // Today's date in Vancouver, whatever time zone the student's device is set to.
  function todayInVancouver() {
    var parts = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Vancouver', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date()).forEach(function (part) { parts[part.type] = part.value; });
    return parts.year + '-' + parts.month + '-' + parts.day;
  }

  function fromIso(iso) {
    var parts = iso.split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function addDays(iso, days) {
    var date = fromIso(iso);
    date.setDate(date.getDate() + days);
    return isoDate(date);
  }

  // 0 for Monday to 6 for Sunday.
  function weekday(iso) { return (fromIso(iso).getDay() + 6) % 7; }

  function mondayOf(iso) { return addDays(iso, -weekday(iso)); }

  function dayName(iso) {
    var date = fromIso(iso);
    return DAYS[weekday(iso)] + ' ' + MONTHS[date.getMonth()].slice(0, 3) + ' ' + date.getDate();
  }

  function whenIs(date, today) {
    var days = Math.round((fromIso(date) - fromIso(today)) / 86400000);
    return days === 0 ? 'today' : days === 1 ? 'tomorrow' : '';
  }

  function dueKind(text) {
    return /^Quiz/.test(text) ? 'quiz' : /^Pre-lab|^Lab \d+ reflection$/.test(text) ? 'lab' : /^Stand-up/.test(text) ? 'standup'
      : /^Retrospective/.test(text) ? 'retrospective' : /^Peer evaluation/.test(text) ? 'peer' : /^(Add|Drop) deadline/.test(text) ? 'registration' : 'project';
  }

  // Turn each line of each week into an entry on one day, { date, kind, text, due }, and mark the
  // line with its kind. Quizzes and the exam period also become spans, { start, end, kind, text },
  // which the calendar draws as bars: any day in the window counts. Their entries are marked
  // inSpan, so the calendar does not show them twice. Everything else shows once, on the day it
  // is due, and keeps its opening day in opens. Bars for those too made the page hard to read.
  var DAY_NAMES = /\b(Mon|Tue|Wed|Thu|Fri)\b/g;
  // "4-5pm on Zoom" in "Mon and Wed 4-5pm on Zoom".
  function placeOf(line) { return line.replace(DAY_NAMES, '').replace(/^[\s,]*(and\s+)?/, '').trim(); }

  function readEntries(weeks) {
    var entries = [];
    var spans = [];
    var quizzes = {};
    var hours = {}; // How many weeks have each drop-in hours line.
    weeks.forEach(function (week) {
      var name = week.querySelector('summary b').textContent; // "Week 3"
      var monday = mondayOf(week.dataset.start);
      function parseDay(text) {
        var match = text.match(/(Mon|Tue|Wed|Thu|Fri) [A-Z][a-z]{2} \d+/);
        return match && addDays(monday, DAYS.indexOf(match[1]));
      }
      week.querySelectorAll('li').forEach(function (li) {
        var label = li.querySelector('strong').textContent.trim();
        var text = li.textContent.trim().slice(label.length).trim();
        function add(date, kind, shown, due, code, inSpan) {
          var entry = { date: date, kind: kind, text: shown, due: Boolean(due), code: code, week: name, inSpan: Boolean(inSpan) };
          if (due) entry.submit = PLACES[kind];
          entries.push(entry);
          return entry;
        }
        // "Jan 15" in the year of this week.
        function dateOf(monthAndDay) { return isoDate(new Date(monthAndDay + ', ' + week.dataset.start.slice(0, 4))); }
        var kind = '';
        if (/^Due /.test(label)) {
          kind = dueKind(text);
          var item = text.split(', opens ');
          var closing = kind === 'quiz' && quizzes[item[0].replace(' closes', '')];
          if (closing) {
            closing.end = parseDay(label);
            spans.push(closing);
          }
          var due = add(parseDay(label), kind, item[0].replace(/ \(.*\)$/, ''), true, '', closing);
          due.detail = item[0];
          if (item[1]) due.opens = dateOf(item[1].slice(4));
          li.appendChild(placeTag(kind));
        } else if (label === 'Quiz') {
          kind = 'quiz';
          var quiz = text.match(/^Quiz \d+/)[0];
          quizzes[quiz] = { start: parseDay(text), kind: kind, text: quiz };
          add(parseDay(text), kind, quiz + ' opens', false, '', true);
        } else if (label === 'Viewing') {
          // "Quiz 0, Wed Jan 20 to Tue Jan 26", or "All quizzes, from Wed Apr 7" with no last day yet.
          kind = 'viewing';
          var open = text.match(/[A-Z][a-z]{2} \d+/g);
          var viewing = add(parseDay(text), kind, text.split(',')[0].replace('quizzes', 'quiz') + ' viewing');
          if (/ to /.test(text)) viewing.until = dateOf(open[1]);
        } else if (label === 'Exam') {
          // "Final exam period, Fri Apr 16 to Tue Apr 27"
          kind = 'exam';
          var days = text.match(/[A-Z][a-z]{2} \d+/g);
          spans.push({ start: dateOf(days[0]), end: dateOf(days[1]), kind: kind, text: text.split(',')[0] });
        } else if (label === 'Lab') {
          kind = 'lab';
          var lab = add(addDays(monday, 2), kind, text); // Every lab section meets on Wednesday.
          lab.none = lab.changed = /^No lab/.test(text); // An outline, and no lab mark on a phone.
        } else if (label === 'Drop-in hours') {
          // "Mon and Wed 4-5pm in EOS 135", "Mon 4-5pm on Zoom" or "None on Mon and Wed".
          kind = 'hours';
          var none = /^None/.test(text);
          var on = text.match(DAY_NAMES);
          var place = none ? '' : placeOf(text);
          if (!none) hours[text] = (hours[text] || 0) + 1;
          on.forEach(function (day) {
            var hour = add(addDays(monday, DAYS.indexOf(day)), kind, none ? 'No drop-in hours' : 'Drop-in hours ' + place);
            hour.day = day;
            hour.place = place;
          });
        } else {
          var range = label.split('-').map(function (day) { return DAYS.indexOf(day); });
          // "Snap 3 (Booleans and loops)", "No class, Family Day" or
          // "Flex day: no class, take-home lecture. Snap 2 (if/else)".
          var flex = /^Flex day/.test(text);
          var off = flex || /^No class/.test(text);
          var takeHome = /take-home lecture/.test(text);
          var topic = text.replace(/^(No class, |Flex day: [^.]*\. )/, '');
          // Lecture codes, as on the Quizzes page: W3A is Week 3 Monday, B Wednesday, C Friday.
          var letter = { Mon: 'A', Wed: 'B', Fri: 'C' }[label];
          var code = (!off || takeHome) && letter ? 'W' + name.replace(/\D/g, '') + letter : '';
          if (/viva voce/i.test(text)) kind = 'project';
          for (var day = range[0]; day <= range[range.length - 1]; day++) {
            var lecture = add(addDays(monday, day), off ? 'off' : kind || 'lecture', topic.replace(/ \(.*\)$/, ''), false, code);
            lecture.inClass = true;
            lecture.status = flex ? text.split('. ')[0] : off ? 'No class' : '';
            lecture.detail = topic;
          }
          if (code) li.querySelector('strong').insertAdjacentElement('afterend', element('span', 'lecture-code', code));
        }
        if (kind) li.classList.add('kind', 'kind-' + kind);
        else if (!/^(No class|Flex day)/.test(text)) li.classList.add('kind-lecture');
      });
    });
    // The usual drop-in hours are the lines most weeks have, one for each day, so Friday can be on
    // Zoom while Monday is in a room. Any day that differs is marked changed.
    var usual = {};
    var usualLines = Object.keys(hours).filter(function (line) { return hours[line] > 2; })
      .sort(function (a, b) { return hours[b] - hours[a]; }).filter(function (line) {
        var on = line.match(DAY_NAMES);
        if (on.some(function (day) { return usual[day]; })) return false;
        on.forEach(function (day) { usual[day] = placeOf(line); });
        return true;
      }).sort(function (a, b) { return DAYS.indexOf(a.slice(0, 3)) - DAYS.indexOf(b.slice(0, 3)); });
    entries.forEach(function (entry) {
      if (entry.kind === 'hours') entry.changed = usual[entry.day] !== entry.place;
    });
    return { entries: entries, spans: spans, dropInHours: usualLines.join(', ') };
  }

  // The place where something is handed in, as a small label after its name.
  // Nothing is handed in for the exam period, so it has none.
  function placeTag(kind) {
    if (!PLACES[kind]) return '';
    return element('span', 'place', PLACES[kind]); }

  function deadlineItem(entry) {
    var item = element('span', 'deadline-item kind kind-' + entry.kind, entry.text);
    item.append(' ', placeTag(entry.kind)); // The space keeps them apart, and goes away when the place wraps.
    return item;
  }

  // "Drop-in 4-5pm at EOS 135". A day in the calendar fits only one short line, so there it is
  // "Drop-in 4-5pm", or "Drop-in on Zoom" at the usual time. The usual time and room are above
  // the calendar, and pointing at the note shows all of it.
  function dropIn(entry) {
    return entry.place ? 'Drop-in ' + entry.place.replace(' in ', ' at ') : 'No drop-in';
  }

  function calendarText(entry) {
    if (!entry.due || /(closes|deadline)$/.test(entry.text)) return entry.text;
    // "Stand-up 1 at 5pm" reads "Stand-up 1 due 5pm".
    return / at [\d:]+[ap]m$/.test(entry.text) ? entry.text.replace(/ at (?=[\d:]+[ap]m$)/, ' due ') : entry.text + ' due';
  }

  function lastWord(span) {
    return span.kind === 'quiz' ? 'closes' : span.kind === 'exam' ? 'ends' : 'due';
  }

  // What a span means on one of its days, in words.
  function spanText(span, date) {
    if (date === span.end) return span.text + ' ' + lastWord(span);
    if (date === span.start) return span.text + (span.kind === 'exam' ? ' starts' : ' opens');
    return span.text + ', ' + lastWord(span) + ' ' + dayName(span.end);
  }

  // The bars that cross one week, each on its own line so they never overlap.
  function weekBars(spans, monday) {
    var friday = addDays(monday, 4);
    var lines = [];
    spans.filter(function (span) { return span.start <= friday && span.end >= monday; })
      .sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; })
      .forEach(function (span) {
        var free = lines.find(function (line) { return line[line.length - 1].end < span.start; });
        if (free) free.push(span);
        else lines.push([span]);
      });
    return lines;
  }

  // One day's piece of every bar. The name is on the first day of each week and "due" or
  // "closes" on the last day, so a bar can be read from either end.
  function dayBars(lines, date, today) {
    var bars = element('div', 'calendar-bars');
    var depth = 0;
    lines.forEach(function (line, index) {
      var span = line.find(function (one) { return one.start <= date && one.end >= date; });
      var piece = element('div', 'bar');
      if (span) {
        depth = index + 1;
        var first = date === span.start || weekday(date) === 0;
        var last = date === span.end;
        piece.className = 'bar kind kind-' + span.kind +
          (date === span.start ? ' bar-start' : first ? ' bar-continued' : '') +
          (last ? ' bar-end' : weekday(date) === 4 ? ' bar-continues' : '') +
          (span.end < today ? ' bar-past' : '');
        var opens = date === span.start && span.text.length < 16 ? ' opens' : '';
        piece.title = spanText(span, date);
        var label = first && last ? span.text + ' ' + lastWord(span)
          : first ? span.text + (span.kind === 'exam' ? '' : opens) : last ? lastWord(span) : '';
        piece.appendChild(element('span', 'bar-label' + (first ? ' kind kind-' + span.kind : ''), label));
      }
      bars.appendChild(piece);
    });
    while (bars.children.length > depth) bars.lastChild.remove();
    return bars;
  }

  // The top of every day: the lecture, or why there is no class. It has the same place and
  // height on every day of a week, so nothing due that day can push it down.
  function classLine(entry) {
    var line = element('div', 'class-line');
    if (!entry) return line;
    if (KINDS[entry.kind]) line.classList.add('kind-' + entry.kind);
    var name = element('span', 'class-name' + (KINDS[entry.kind] ? ' kind kind-' + entry.kind : ''), entry.text);
    name.title = entry.detail;
    if (entry.code) name.prepend(element('span', 'lecture-code', entry.code), ' ');
    line.appendChild(name);
    if (entry.status) line.appendChild(element('span', 'class-status', entry.status));
    return line;
  }

  function entryList(entries, className) {
    var list = element('ul', className);
    entries.forEach(function (entry) {
      var li = element('li', 'kind-' + entry.kind + (KINDS[entry.kind] ? ' kind' : '') + (entry.changed ? ' changed' : ''), calendarText(entry));
      if (entry.code) li.prepend(element('span', 'lecture-code', entry.code), ' ');
      // A day in the calendar has no room for the place, so it is in the legend and on hover.
      if (entry.submit && className) li.title = entry.text + ': ' + entry.submit;
      else if (entry.submit) li.appendChild(placeTag(entry.kind));
      if (entry.kind === 'hours' && className) {
        li.title = entry.text;
        li.textContent = entry.text.replace(/ at .*/, entry.changed ? '$&' : '').replace(/^Drop-in 4-5pm on Zoom$/, 'Drop-in on Zoom');
      }
      list.appendChild(li);
    });
    return list;
  }

  // The filter sits behind a button, so it takes no room until it is wanted. Each kind has a
  // checkbox, and unticking it hides that kind in every view. What is hidden is never remembered,
  // so nobody misses a deadline because of a box they unticked weeks ago.
  function filterPanel(hidden, changed) {
    var key = element('div', 'filter-panel');
    key.id = 'schedule-filter';
    key.hidden = true;
    var button = element('button', 'filter-button', 'Filter');
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', key.id);
    button.addEventListener('click', function () {
      key.hidden = !key.hidden;
      button.setAttribute('aria-expanded', String(!key.hidden));
    });
    key.setAttribute('role', 'group');
    key.setAttribute('aria-label', 'Show on the schedule');
    key.appendChild(element('b', 'filter-title', 'Show'));
    var boxes = [];
    // One button for both. It is always in the box and keeps its width, so using the filter never
    // moves the calendar.
    var all = element('button', 'filter-all', 'Hide all');

    function allShown() { return boxes.every(function (box) { return box.checked; }); }

    function update() {
      boxes.forEach(function (box) { hidden[box.value] = !box.checked; });
      all.textContent = allShown() ? 'Hide all' : 'Show all';
      changed();
    }

    [['lecture', 'Lectures']].concat(Object.keys(KINDS).map(function (kind) { return [kind, KINDS[kind]]; })).forEach(function (row) {
      var label = element('label', 'filter filter-' + row[0]);
      var box = element('input', 'kind-' + row[0]);
      box.type = 'checkbox';
      box.checked = true;
      box.value = row[0];
      box.addEventListener('change', update);
      boxes.push(box);
      label.append(box, element('span', KINDS[row[0]] ? 'kind kind-' + row[0] : '', row[1]));
      key.appendChild(label);
    });

    all.type = 'button';
    all.addEventListener('click', function () {
      var show = !allShown();
      boxes.forEach(function (box) { box.checked = show; });
      update();
    });
    key.appendChild(all);

    return { button: button, panel: key };
  }

  // The legend, under the calendar and the weeks: what the icons, the codes and the grey days mean.
  // The filter has the same icons, but it starts closed, so the calendar always shows them here
  // too. The legend leaves out anything the filter has hidden.
  function keyHelp(hidden) {
    var help = element('div', 'key-help');
    help.appendChild(element('b', 'key-title', 'Legend'));
    Object.keys(KINDS).forEach(function (kind) {
      help.appendChild(element('span', 'key-mark kind kind-' + kind, KINDS[kind]));
    });
    help.redraw = function () {
      help.querySelectorAll('.key-mark').forEach(function (mark, index) { mark.hidden = Boolean(hidden[Object.keys(KINDS)[index]]); });
    };
    var code = element('span', '', ' Week 3, Mon (B: Wed, C: Fri)');
    code.prepend(element('span', 'lecture-code', 'W3A'));
    help.append(code, element('span', 'key-off', 'No class. Most flex days have a take-home lecture'));
    var where = element('div', 'key-places');
    where.appendChild(element('b', '', 'Where to submit'));
    var names = {};
    Object.keys(PLACES).forEach(function (kind) {
      (names[PLACES[kind]] = names[PLACES[kind]] || []).push(kind === 'lab' ? 'pre-labs, lab reflections' : KINDS[kind].toLowerCase());
    });
    Object.keys(names).forEach(function (name) {
      var place = element('span');
      place.append(element('span', 'place', name), ' ' + names[name].join(', '));
      where.appendChild(place);
    });
    help.appendChild(where);
    return help;
  }

  function calendarView(entries, spans, today, hidden) {
    var view = element('div', 'calendar');
    var dates = entries.map(function (entry) { return entry.date; })
      .concat(spans.map(function (span) { return span.start; }), spans.map(function (span) { return span.end; })).sort();
    var first = dates[0].slice(0, 7);
    var last = dates[dates.length - 1].slice(0, 7);
    var month = today.slice(0, 7) < first ? first : today.slice(0, 7) > last ? last : today.slice(0, 7);

    var header = element('div', 'calendar-header');
    var title = element('p', 'calendar-title');
    var steps = element('div', 'calendar-steps');
    var previous = element('button', '', '‹ Previous');
    var now = element('button', '', 'Today');
    var next = element('button', '', 'Next ›');
    previous.type = now.type = next.type = 'button';
    previous.setAttribute('aria-label', 'Previous month');
    next.setAttribute('aria-label', 'Next month');
    title.setAttribute('aria-live', 'polite');
    steps.append(previous, now, next);
    header.append(title, steps);

    var table = element('table', 'calendar-grid');
    var detail = element('div', 'calendar-detail');
    detail.setAttribute('aria-live', 'polite');
    var hint = element('p', 'calendar-hint', HINT);
    hint.setAttribute('aria-live', 'polite');
    view.append(header, table, hint, detail);

    // Light up the days an item is open, only while the student points at it or tabs to it.
    function trace(entry) {
      table.querySelectorAll('td').forEach(function (cell) {
        var open = entry && cell.dataset.day >= (entry.opens || entry.date) && cell.dataset.day <= (entry.until || entry.date);
        cell.classList.toggle('traced', Boolean(open));
        cell.classList.remove('kind-lab', 'kind-project', 'kind-viewing');
        if (open) cell.classList.add('kind-' + entry.kind);
      });
      hint.textContent = entry ? entry.text + ' is open ' + dayName(entry.opens || entry.date) + ' to ' + dayName(entry.until || entry.date) + '.' : HINT;
    }

    // Items with an opening day become buttons, so this works from the keyboard too.
    function traceable(list, items) {
      items.forEach(function (entry, index) {
        if (!entry.opens && !entry.until) return;
        var li = list.children[index];
        var button = element('button', 'trace', li.textContent);
        button.type = 'button';
        ['mouseenter', 'focus', 'click'].forEach(function (name) {
          button.addEventListener(name, function () { trace(entry); });
        });
        ['mouseleave', 'blur'].forEach(function (name) {
          button.addEventListener(name, function () { trace(null); });
        });
        li.replaceChildren(button);
      });
      return list;
    }

    function shownSpans() {
      return spans.filter(function (span) { return !hidden[span.kind]; });
    }

    // Everything on one day: class first, then what is open, then the rest.
    function on(date) {
      var single = entries.filter(function (entry) {
        return entry.date === date && !entry.inSpan && !hidden[entry.kind];
      }).map(function (entry) {
        if (entry.kind === 'hours') return Object.assign({}, entry, { text: dropIn(entry) });
        // A flex day still says there is no class when lectures are hidden.
        return hidden.lecture && entry.status && entry.code ? Object.assign({}, entry, { text: '', code: '', detail: '' }) : entry;
      });
      var inClass = single.filter(function (entry) { return entry.inClass; });
      var open = shownSpans().filter(function (span) { return span.start <= date && span.end >= date; });
      // Viewings and drop-in hours go last, so they never sit between two things that are due.
      function last(entry) { return ['viewing', 'hours'].indexOf(entry.kind); }
      single.sort(function (a, b) { return last(a) - last(b); });
      return {
        single: single,
        all: inClass.concat(open.map(function (span) {
          return { kind: span.kind, text: spanText(span, date) };
        }), single.filter(function (entry) { return !entry.inClass; }))
      };
    }

    var selected = '';
    function select(date) {
      selected = date;
      table.querySelectorAll('.calendar-pick').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.dataset.date === date));
      });
      var items = on(date).all;
      items = items.map(function (entry) {
        if (entry.inClass) return Object.assign({}, entry, { text: [entry.detail, entry.status].filter(Boolean).join('. ') });
        if (entry.until) return Object.assign({}, entry, { text: entry.text + ', until ' + dayName(entry.until) });
        if (!entry.opens) return entry;
        return Object.assign({}, entry, { due: false, text: calendarText(entry) + ' (open from ' + dayName(entry.opens) + ')' });
      });
      var when = whenIs(date, today);
      detail.replaceChildren(element('p', 'calendar-detail-day', dayName(date) + (when ? ', ' + when : '')),
        items.length ? entryList(items) : element('p', '', 'Nothing scheduled.'));
    }

    function dayCell(date, lines) {
      var day = on(date);
      var items = day.single;
      var cell = element('td', date.slice(0, 7) === month ? '' : 'other-month');
      cell.dataset.day = date;
      if (items.some(function (entry) { return entry.kind === 'off'; })) cell.classList.add('no-class');
      if (date === today) cell.classList.add('today');
      if (date < today) cell.classList.add('past');

      var head = element('div', 'calendar-head');
      head.appendChild(element('span', 'calendar-number', String(fromIso(date).getDate())));
      if (weekday(date) === 0) {
        var inWeek = entries.find(function (entry) { return mondayOf(entry.date) === date; });
        if (inWeek) head.appendChild(element('span', 'calendar-week', inWeek.week));
      }

      // On a narrow screen a button covers the day, and its items show under the calendar.
      var pick = element('button', 'calendar-pick');
      pick.type = 'button';
      pick.dataset.date = date;
      pick.setAttribute('aria-label', dayName(date) + ', ' + (day.all.length === 1 ? '1 item' : day.all.length + ' items'));
      pick.addEventListener('click', function () { select(date); });
      var marks = element('div', 'calendar-marks');
      items.forEach(function (entry) {
        if (KINDS[entry.kind] && !entry.none) marks.appendChild(element('span', 'kind kind-' + entry.kind));
      });

      var lecture = items.find(function (entry) { return entry.inClass; });
      var rest = items.filter(function (entry) { return !entry.inClass; });
      cell.append(head, classLine(lecture), dayBars(lines, date, today), marks);
      if (lecture && /^Flex/.test(lecture.status)) {
        cell.appendChild(element('span', 'calendar-flex', /take-home/.test(lecture.status) ? 'Take-home' : 'Flex'));
      }
      cell.append(traceable(entryList(rest, 'calendar-items'), rest), pick);
      return cell;
    }

    function draw() {
      var parts = month.split('-').map(Number);
      title.textContent = MONTHS[parts[1] - 1] + ' ' + parts[0];
      previous.disabled = month === first;
      next.disabled = month === last;

      var head = element('thead');
      var headRow = element('tr');
      DAYS.forEach(function (day) {
        var th = element('th', '', day);
        th.scope = 'col';
        headRow.appendChild(th);
      });
      head.appendChild(headRow);

      var body = element('tbody');
      var end = isoDate(new Date(parts[0], parts[1], 0));
      for (var monday = mondayOf(month + '-01'); monday <= end; monday = addDays(monday, 7)) {
        // Skip a first row that is all last month, and rows before or after the term.
        var friday = addDays(monday, 4);
        if (friday < month + '-01' || friday < dates[0] || monday > dates[dates.length - 1]) continue;
        var row = element('tr');
        var lines = weekBars(shownSpans(), monday);
        for (var i = 0; i < 5; i++) row.appendChild(dayCell(addDays(monday, i), lines));
        if (row.querySelector('.class-status')) row.className = 'has-status';
        if (/take-home/.test(row.textContent)) row.className += ' has-take-home';
        body.appendChild(row);
      }
      table.replaceChildren(head, body);

      var inMonth = dates.filter(function (date) { return date.slice(0, 7) === month; });
      var keep = selected && table.querySelector('.calendar-pick[data-date="' + selected + '"]');
      // On a weekend, the next day with something on it.
      var coming = weekday(today) < 5 ? today : inMonth.find(function (date) { return date > today; });
      select(keep ? selected : today.slice(0, 7) === month && coming ? coming : inMonth[0]);
    }

    function step(by) {
      var parts = month.split('-').map(Number);
      month = isoDate(new Date(parts[0], parts[1] - 1 + by, 1)).slice(0, 7);
      draw();
    }
    previous.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });
    now.disabled = today < dates[0] || today > dates[dates.length - 1];
    now.addEventListener('click', function () {
      month = today.slice(0, 7);
      selected = '';
      draw();
    });
    draw();
    view.redraw = draw;
    return view;
  }

  function deadlineView(entries, spans, today, hidden, start) {
    var exam = [];
    spans.filter(function (span) { return span.kind === 'exam'; }).forEach(function (span) {
      exam.push({ date: span.start, kind: 'exam', text: 'Exam period starts', due: true }, { date: span.end, kind: 'exam', text: 'Exam period ends', due: true });
    });
    var view = element('div', 'deadlines');
    var body = element('div');
    var sort = start === 'date' ? 'date' : 'type';

    // A viewing is over after its last day, not its first.
    function isOver(entry) { return entry.kind === 'viewing' ? Boolean(entry.until) && entry.until < today : entry.date < today; }

    // One row for each day. Rows for days that are over are grey.
    function list(items) {
      var ul = element('ul');
      items.forEach(function (entry, index) {
        var li = ul.lastChild;
        if (!index || items[index - 1].date !== entry.date) {
          li = element('li', isOver(entry) ? 'past' : '');
          li.appendChild(element('strong', '', dayName(entry.date)));
          ul.appendChild(li);
        }
        li.appendChild(sort === 'date' ? deadlineItem(entry) : element('span', 'deadline-item kind kind-' + entry.kind,
          entry.kind === 'viewing' ? entry.text.replace(' viewing', '').replace('All quiz', 'All quizzes') + (entry.until ? ', until ' + dayName(entry.until) : ', end date to be announced') : entry.detail || entry.text));
      });
      return ul;
    }

    function byDate(due) {
      var past = due.filter(function (entry) { return entry.date < today; });
      var next = due.filter(function (entry) { return entry.date >= today; });
      if (past.length) {
        var earlier = element('details', 'week');
        earlier.append(element('summary', '', 'Past deadlines'), list(past));
        body.appendChild(earlier);
      }
      body.appendChild(next.length ? list(next) : element('p', '', 'Nothing left to hand in.'));
    }

    // Each round of a retrospective and its peer evaluation, side by side.
    function rounds(items) {
      var table = element('table', 'rounds');
      var names = ['Retrospective', 'Peer evaluation'].filter(function (name) {
        return items.some(function (entry) { return entry.text.indexOf(name) === 0; });
      });
      var head = element('tr');
      ['Round'].concat(names).forEach(function (name) {
        var th = element('th');
        th.scope = 'col';
        th.appendChild(element('span', name === 'Round' ? '' : 'kind kind-' + dueKind(name), name));
        if (name !== 'Round') th.appendChild(placeTag(dueKind(name)));
        head.appendChild(th);
      });
      table.appendChild(element('thead')).appendChild(head);
      var body = table.appendChild(element('tbody'));
      var numbers = items.map(function (entry) { return entry.text.match(/\d+$/)[0]; });
      numbers.filter(function (number, index) { return numbers.indexOf(number) === index; }).forEach(function (number) {
        var row = element('tr');
        var th = element('th', '', number);
        th.scope = 'row';
        row.appendChild(th);
        names.forEach(function (name) {
          var entry = items.find(function (one) { return one.text === name + ' ' + number; });
          row.appendChild(element('td', entry && entry.date < today ? 'past' : '', entry ? dayName(entry.date) : ''));
        });
        body.appendChild(row);
      });
      return table;
    }

    // Every type is open, side by side where there is room, so nothing has to be clicked.
    function byType(due) {
      var groups = element('div', 'type-groups');
      TYPES.forEach(function (type, index) {
        var items = due.filter(function (entry) {
          return TYPES.findIndex(function (other) { return other[1].test(entry.text); }) === index;
        });
        if (!items.length) return;
        var group = element('section', 'type-group');
        var title = element('h3', 'type-title');
        title.id = 'deadline-type-' + index;
        group.setAttribute('aria-labelledby', title.id);
        var paired = /^Retrospectives and/.test(type[0]);
        title.appendChild(element('span', 'kind kind-' + items[0].kind, type[0]));
        if (!paired) title.append(placeTag(items[0].kind)); // The pair has two places, one on each column.
        group.append(title, paired ? rounds(items) : list(items));
        if (items[0].kind === 'exam') group.appendChild(element('p', 'type-note', 'UBC sets the exam date, and it can be on a weekend.'));
        groups.appendChild(group);
      });
      body.appendChild(groups);
    }

    function draw() {
      // Viewings are not due, so they are only in the list by type.
      var due = entries.concat(exam).filter(function (entry) {
        return (entry.due || sort === 'type' && entry.kind === 'viewing') && !hidden[entry.kind];
      }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      body.replaceChildren();
      if (!due.length) body.appendChild(element('p', '', 'Everything is hidden. Tick a box above to show it.'));
      else (sort === 'type' ? byType : byDate)(due);
    }

    var picker = choices('Sort deadlines', { type: 'By type', date: 'By date' }, sort, function (name) {
      sort = name;
      draw();
    }, SORT_KEY);
    picker.classList.add('sort-picker');
    view.append(picker, body);
    draw();
    view.redraw = draw;
    return view;
  }

  function takeHome(entry) { return /take-home/.test(entry.status); }

  // The days with no class. Flex days are apart from holidays, because most still have a lecture to
  // do at home, and each day lists what is still due on it.
  function noClassView(entries, today) {
    var view = element('div', 'no-class-days');
    var off = entries.filter(function (entry) { return entry.kind === 'off'; });
    [['Holidays and breaks', '', false], ['Flex days', 'We do not meet, but most have a take-home lecture.', true]].forEach(function (group) {
      view.appendChild(element('h3', '', group[0]));
      if (group[1]) view.appendChild(element('p', 'no-class-note', group[1]));
      var list = element('ul');
      var runs = [];
      off.filter(function (entry) { return /^Flex/.test(entry.status) === group[2]; }).forEach(function (entry) {
        // Days in a row with the same name, as in Reading Break, are one line.
        var last = runs[runs.length - 1];
        if (last && last.entry.text === entry.text && addDays(last.end, 1) === entry.date) last.end = entry.date;
        else runs.push({ entry: entry, start: entry.date, end: entry.date });
      });
      runs.forEach(function (run) {
        var li = element('li', run.end < today ? 'past' : '');
        li.appendChild(element('strong', '', dayName(run.start) + (run.end > run.start ? ' to ' + dayName(run.end) : '')));
        var what = element('span', 'no-class-what', run.entry.text);
        if (run.entry.code) what.prepend(element('span', 'lecture-code', run.entry.code), ' ');
        if (takeHome(run.entry)) what.append(', take-home lecture');
        li.appendChild(what);
        var due = entries.filter(function (entry) { return entry.due && entry.date >= run.start && entry.date <= run.end; });
        if (due.length) {
          li.appendChild(element('span', 'no-class-due', 'Still due: ' + due.map(function (entry) { return entry.text; }).join(', ')));
        }
        list.appendChild(li);
      });
      view.appendChild(list);
    });

    var changes = entries.filter(function (entry) { return entry.kind === 'hours' && entry.changed; });
    if (changes.length) {
      var hours = element('ul');
      changes.forEach(function (entry) {
        var li = element('li', entry.date < today ? 'past' : '');
        li.append(element('strong', '', dayName(entry.date)), element('span', 'no-class-what', entry.text));
        hours.appendChild(li);
      });
      view.append(element('h3', '', 'Drop-in hours changes'), hours);
    }
    return view;
  }

  // One line for each week: a square for each day with what is due in it, then how busy the whole
  // week is. Days and weeks share three colours, each with its own shape (one, two or three bars) and word.
  // Phones have no room for names, so a square has the number due. Striped days have no class. A line opens to the full list.
  function busyView(entries, weeks, today, hidden) {
    var view = element('div', 'busy');

    function total(items) {
      return items.reduce(function (sum, entry) { return sum + effort(entry); }, 0);
    }

    // One big thing makes a medium day. Anything on top of that makes it busy.
    function shade(load) { return 'heat' + (load > 3 ? ' level-b' : load > 2 ? ' level-m' : load ? ' level-l' : ''); }

    function draw() {
      var rows = [];
      weeks.forEach(function (week) {
        var name = week.querySelector('summary b').textContent;
        if (!/^Week/.test(name)) return;
        var monday = mondayOf(week.dataset.start);
        // Registration is not course work, so it does not make a week busier.
        var inWeek = entries.filter(function (entry) { return entry.week === name && entry.kind !== 'registration' && !hidden[entry.kind]; });
        var due = inWeek.filter(function (entry) { return entry.due; })
          .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
        // Each student has one viva voce session, on one of the days, so it counts once.
        var viva = inWeek.filter(function (entry) { return entry.text === 'Viva voce'; }).slice(0, 1);
        var load = total(due.concat(viva));
        var level = busyness(load);
        var off = inWeek.filter(function (entry) { return entry.kind === 'off'; });

        var row = element('details', 'week busy-week' + (addDays(monday, 4) < today ? ' past' : ''));
        var summary = element('summary');
        var title = element('span', 'busy-name');
        title.append(element('b', '', name), element('span', 'week-dates', dayName(week.dataset.start).slice(4)));
        summary.appendChild(title);
        DAYS.forEach(function (day, index) {
          var items = inWeek.filter(function (entry) {
            return (entry.due || entry.text === 'Viva voce') && entry.date === addDays(monday, index);
          });
          var noClass = off.find(function (entry) { return entry.date === addDays(monday, index); });
          var square = element('span', shade(total(items)) + (noClass ? ' no-class' : ''));
          if (noClass) square.appendChild(element('span', 'heat-item heat-off', takeHome(noClass) ? 'No class, take-home lecture' : 'No class'));
          if (items.length) square.appendChild(element('span', 'heat-count', items.length));
          items.forEach(function (entry) {
            square.appendChild(element('span', 'heat-item' + (effort(entry) > 1 ? ' big' : ''), entry.text));
          });
          square.setAttribute('aria-hidden', 'true');
          summary.appendChild(square);
        });
        var isBreak = /Reading Break/.test(week.textContent);
        summary.appendChild(element('span', 'busy-level level-' + level[0].toLowerCase(), !load && isBreak ? 'Break' : level));

        var list = element('ul');
        function line(when, item) {
          var li = element('li');
          li.append(element('strong', '', when), item);
          list.appendChild(li);
        }
        off.concat(due).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).forEach(function (entry) {
          line(dayName(entry.date), entry.due ? deadlineItem(entry)
            : element('span', 'deadline-item', 'No class, ' + (takeHome(entry) ? 'take-home lecture: ' : '') + entry.text));
        });
        viva.forEach(function (entry) {
          line(name, element('span', 'deadline-item kind kind-' + entry.kind, entry.text + ', one session'));
        });
        row.appendChild(summary);
        if (!load) row.appendChild(element('p', '', 'Nothing is due this week.'));
        if (list.children.length) row.appendChild(list);
        rows.push(row);
      });

      var head = element('div', 'busy-head');
      head.setAttribute('aria-hidden', 'true');
      [''].concat(DAYS, '').forEach(function (day) {
        // Phones show only the first letter, so each one sits above its squares.
        var label = element('span', '', day.slice(0, 1));
        label.appendChild(element('span', 'day-rest', day.slice(1)));
        head.appendChild(label);
      });
      var key = element('p', 'busy-key');
      key.append(element('span', 'key-end', 'Less due'), element('span', 'busy-level level-l', 'Light'), element('span', 'busy-level level-m', 'Medium'),
        element('span', 'busy-level level-b', 'Busy'), element('span', 'key-end', 'More due'),
        element('span', 'busy-level heat no-class', 'No class'));
      var note = element('p', 'busy-note', 'Bigger work, such as a quiz or an assignment, counts for more.');
      note.appendChild(element('span', 'heat-count', ' The number is how many things are due that day. Tap a week to see them.'));
      view.replaceChildren.apply(view, [key, note, head].concat(rows));
    }

    draw();
    view.redraw = draw;
    return view;
  }

  function addLabels(week) {
    var labels = element('span', 'week-labels');
    [['quiz', /Quiz \d+ opens/], ['lab', /Lab \d+/], ['off', /Reading Break/]].forEach(function (rule) {
      var match = week.querySelector('ul').textContent.match(rule[1]);
      if (match) labels.appendChild(element('span', 'week-label kind-' + rule[0], match[0].replace(' opens', '')));
    });
    var due = Array.from(week.querySelectorAll('li')).find(function (li) { return /^Due /.test(li.textContent.trim()); });
    if (due) due.classList.add('first-due');
    week.querySelector('summary').appendChild(labels);
  }

  // Remember the last choice on this device. Storage can be blocked, in a private window or the
  // Canvas iframe, and the page works the same without it.
  function saved(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function save(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* not saved */ }
  }

  // A row of buttons where one is chosen, such as Calendar, Weeks and Deadlines.
  function choices(label, names, start, chosen, key) {
    var picker = element('div', 'view-picker');
    picker.setAttribute('role', 'group');
    picker.setAttribute('aria-label', label);
    Object.keys(names).forEach(function (name) {
      var button = element('button', '', names[name]);
      button.type = 'button';
      button.dataset.view = name;
      button.setAttribute('aria-pressed', String(name === start));
      button.addEventListener('click', function () {
        picker.querySelectorAll('button').forEach(function (other) {
          other.setAttribute('aria-pressed', String(other === button));
        });
        chosen(name);
        save(key, name);
      });
      picker.appendChild(button);
    });
    return picker;
  }

  window.$docsify.plugins.push(function (hook, vm) {
    var original = '';
    var shownDate = '';

    function currentDate() { return vm.route.query.today || todayInVancouver(); }

    // view is the tab to open. Without one, it is the tab in the link or the last one used.
    function build(schedule, view) {
      var weeks = Array.from(schedule.querySelectorAll('.week'));
      var today = currentDate();
      var read = readEntries(weeks);
      var entries = read.entries;

      // The week that has started most recently, or none before the term and after the exams.
      var started = weeks.filter(function (week, index) {
        return (index ? week.dataset.start : mondayOf(week.dataset.start)) <= today;
      });
      var end = read.spans.map(function (span) { return span.end; }).sort().pop();
      var current = today > end ? null : started[started.length - 1];
      (current || weeks[0]).open = true;
      if (current) current.querySelector('.week-dates').insertAdjacentElement('afterend', element('span', 'week-now', 'This week'));
      weeks.forEach(addLabels);

      var weekView = element('div', 'weeks');
      weekView.append.apply(weekView, weeks);
      var hidden = {};
      var views = {
        calendar: calendarView(entries, read.spans, today, hidden),
        weeks: weekView,
        deadlines: deadlineView(entries, read.spans, today, hidden, vm.route.query.sort || saved(SORT_KEY)),
        busy: busyView(entries, weeks, today, hidden),
        'no-class': noClassView(entries, today)
      };
      function show(name) {
        Object.keys(views).forEach(function (key) { views[key].hidden = key !== name; });
        schedule.dataset.view = name;
      }
      var start = view || vm.route.query.view || saved(VIEW_KEY);
      if (!Object.prototype.hasOwnProperty.call(views, start)) start = 'calendar';
      show(start);

      var legend = keyHelp(hidden);
      var filter = filterPanel(hidden, function () {
        views.calendar.redraw();
        views.deadlines.redraw();
        views.busy.redraw();
        legend.redraw();
        weekView.querySelectorAll('li, .week-label').forEach(function (item) {
          var kind = item.className.match(/kind-(\w+)/);
          item.hidden = Boolean(kind && hidden[kind[1]]);
        });
      });
      var toolbar = element('div', 'toolbar');
      toolbar.append(choices('Schedule view', { calendar: 'Calendar', weeks: 'Weeks', deadlines: 'Deadlines', busy: 'Busy weeks', 'no-class': 'No class' }, start, show, VIEW_KEY), filter.button);
      var hours = element('p', 'drop-in-hours');
      if (read.dropInHours) {
        hours.append(element('b', '', 'Drop-in hours: '), read.dropInHours + '. Days that are different have an outline in the calendar.');
      }
      schedule.replaceChildren(hours, toolbar, filter.panel,
        views.calendar, views.weeks, views.deadlines, views.busy, views['no-class'], legend);
      shownDate = today;
    }

    hook.doneEach(function () {
      var schedule = document.querySelector('.markdown-section .schedule');
      if (!schedule || schedule.querySelector('.view-picker')) return;
      original = schedule.innerHTML;
      build(schedule);
    });

    // A page left open overnight, or a laptop opened in the morning, moves on to the new day.
    function refresh() {
      var schedule = document.querySelector('.markdown-section .schedule[data-view]');
      if (!schedule || document.hidden || currentDate() === shownDate) return;
      var view = schedule.dataset.view;
      schedule.innerHTML = original;
      build(schedule, view);
    }
    setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
  });
})();
