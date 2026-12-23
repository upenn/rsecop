/*
 * Edit this list to add, remove, or reorder event cards. Keep each id unique
 * and stable, using letters, digits, and hyphens. The id identifies the event
 * in both the page and its calendar file.
 * Use location for a venue, room, address, or meeting URL. Leave it blank
 * or omit it to hide the location on the card and in the calendar file.
 *
 * Timed events need a start and end with an explicit UTC offset.
 * Example format: start: "2027-03-10T14:00:00-05:00",
 *                 end:   "2027-03-10T15:00:00-05:00"
 * The page displays timed events in Philadelphia time. Use the offset that
 * applies on the event date (-05:00 for EST, -04:00 for EDT).
 *
 * For an all-day event, use start: "2027-03-10" and leave end blank.
 * For a multi-day event, end is the first date AFTER the event.
 * Blank or invalid dates show [Event date] and disable calendar export.
 */
const events = [
  {
    id: "event-1",
    title: "Penn RSE-CoP Kickoff",
    start: "2027-01-27T15:00:00-05:00",
    end: "2027-01-27T16:00:00-05:00",
    location: "RDDSx @ Van Pelt-Dietrich Library Center, 3420 Walnut Street, Philadelphia, PA 19104-6206",
    summary: "Our first event will include an overview of the RSE-CoP, speed networking, and more, with coffee and donuts provided.",
  },
  {
    id: "event-2",
    title: "Exploring RSE Careers",
    start: "2027-02-25T15:00:00-05:00",
    end: "2027-02-25T16:00:00-05:00",
    location: "RDDSx @ Van Pelt-Dietrich Library Center, 3420 Walnut Street, Philadelphia, PA 19104-6206",
    summary: "We will begin with a data-driven comparison between postdoc and RSE job postings, alongside similar level careers in industry, with a structured discussion session, and time for networking.",
  },
  {
    id: "event-3",
    title: "Mini-Poster Hour",
    start: "",
    end: "",
    location: "RDDSx @ Van Pelt-Dietrich Library Center, 3420 Walnut Street, Philadelphia, PA 19104-6206",
    summary: "Our third event will be a mini-poster sesssion, where we will invite attendees to present an A3 (double letter)-sized poster highlighting their RSE work.",
  },
];

// The code below renders the cards and creates the calendar downloads.
const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
const dateWithTime = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:Z|[+-]\d{2}:\d{2})$/;
const encoder = new TextEncoder();
const allDayFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});
const pennTimeFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  timeZone: "America/New_York",
  timeZoneName: "short",
});

function parseDate(value, pattern) {
  if (!pattern.test(value)) return null;

  const day = new Date(value.slice(0, 10));
  const date = new Date(value);
  if (!Number.isFinite(+day) || !Number.isFinite(+date)) return null;
  return day.toISOString().slice(0, 10) === value.slice(0, 10) ? date : null;
}

function calendarText(value) {
  return value.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/([;,])/g, "\\$1");
}

function foldCalendarLine(line) {
  let folded = "";
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > 75) {
      folded += "\r\n ";
      bytes = 1;
    }
    folded += character;
    bytes += size;
  }
  return folded;
}

function calendarDate(date, allDay = false) {
  const iso = date.toISOString();
  return allDay ? iso.slice(0, 10).replaceAll("-", "") : iso.replace(/[-:]|\.\d{3}/g, "");
}

function downloadEvent(event, start, end, allDay) {
  const dateParameter = allDay ? ";VALUE=DATE" : "";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Penn RSE-CoP//Events//EN",
    "BEGIN:VEVENT",
    `UID:${calendarText(event.id)}@rse-cop.upenn.edu`,
    `DTSTAMP:${calendarDate(new Date())}`,
    `DTSTART${dateParameter}:${calendarDate(start, allDay)}`,
    `SUMMARY:${calendarText(event.title)}`,
    `DESCRIPTION:${calendarText(event.summary)}`,
  ];
  if (event.location) lines.push(`LOCATION:${calendarText(event.location)}`);
  if (end) lines.push(`DTEND${dateParameter}:${calendarDate(end, allDay)}`);
  lines.push("END:VEVENT", "END:VCALENDAR", "");

  const file = new Blob([lines.map(foldCalendarLine).join("\r\n")], {
    type: "text/calendar;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `${event.id}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const eventList = document.querySelector("#event-list");
const eventTemplate = document.querySelector("#event-template");

for (const entry of events) {
  const event = { ...entry, location: entry.location?.trim() };
  const card = eventTemplate.content.firstElementChild.cloneNode(true);
  const title = card.querySelector("h3");
  const date = card.querySelector("time");
  const button = card.querySelector("button");

  card.id = event.id;
  title.id = `${event.id}-title`;
  title.textContent = event.title;
  card.setAttribute("aria-labelledby", title.id);
  card.querySelector(".event-summary").textContent = event.summary;
  button.setAttribute("aria-label", `${button.textContent} (${event.title})`);

  if (event.location) {
    const location = card.querySelector(".event-location");
    location.textContent = event.location;
    location.hidden = false;
  }

  const allDay = dateOnly.test(event.start);
  const pattern = allDay ? dateOnly : dateWithTime;
  const start = parseDate(event.start, pattern);
  const end = event.end ? parseDate(event.end, pattern) : null;
  const validEnd = end ? end > start : allDay && !event.end;

  if (start && validEnd) {
    const formatter = allDay ? allDayFormat : pennTimeFormat;
    const lastDay = allDay && end ? new Date(end.getTime() - 86_400_000) : end;
    date.dateTime = event.start;
    date.textContent = lastDay ? formatter.formatRange(start, lastDay) : formatter.format(start);
    button.disabled = false;
    button.classList.replace("is-disabled", "is-primary");
    button.addEventListener("click", () => downloadEvent(event, start, end, allDay));
  } else {
    // A placeholder is plain text rather than a machine-readable time.
    date.replaceWith(document.createTextNode("Date TBD"));
  }

  eventList.append(card);
}
