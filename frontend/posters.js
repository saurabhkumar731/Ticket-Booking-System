const themes = [
  [/spark night/i, "concert"],
  [/messi|football|soccer/i, "football"],
  [/cricket/i, "cricket"],
  [/jazz|blues/i, "jazz"],
  [/sport|marathon|running/i, "sports"],
  [/conference|workshop|seminar|tech/i, "talk"],
  [/theat|drama|comedy|play|dance/i, "theatre"],
  [/music|concert|fest/i, "music"],
];

// Once a photo is taken, give the next event its own graphic.
function artwork(id) {
  const hue = (id * 137) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600">
    <defs><linearGradient id="sky" x2="1" y2="1">
      <stop stop-color="hsl(${hue},80%,26%)"/>
      <stop offset="1" stop-color="hsl(${hue + 65},90%,58%)"/>
    </linearGradient></defs>
    <rect width="900" height="600" fill="url(#sky)"/>
    <circle cx="520" cy="260" r="170" fill="#ffdf86"/>
    <g fill="none" stroke="white" stroke-width="4" opacity=".7">
      ${Array.from({ length: 22 }, (_, i) => `<ellipse cx="450" cy="330" rx="400" ry="115" transform="rotate(${i * 3 - 45} 450 330)"/>`).join("")}
    </g></svg>`;
  return (
    "data:image/svg+xml," +
    encodeURIComponent(svg).replaceAll("(", "%28").replaceAll(")", "%29")
  );
}

export function withPosters(events) {
  const used = new Set();
  return events.map((event) => {
    const title = event.name + " " + event.category;
    const theme =
      themes.find(([pattern]) => pattern.test(title))?.[1] ?? "concert";
    const photo = "/images/" + theme + ".jpg";
    if (event.poster_url) return { ...event, backup: artwork(event.id) };
    const poster_url = used.has(photo) ? artwork(event.id) : photo;
    used.add(photo);
    return { ...event, poster_url };
  });
}
