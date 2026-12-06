Details open from an item, block or chart point behind its ⓘ. Rules:
- `info`: 1-6 blocks; `info_title` (optional, ≤60 characters) names the panel.
- Allowed inside: images, image, text, heading, table, chart, kpis, stat, list, link, button, actions, badge, callout,
  source, divider, row, section, calendar_add, person, quote. No `info` or `point_info` inside.
- ≤12 items with details per block, ≤24 per board. Only where a tap helps, not every row.
- Items that take `info`: timeline stops, list rows, structured table rows (not string rows), upnext items,
  calendar events, tiles, cards, tasks, checklist items, kpis tiles, each photo in images. Other blocks take it on the
  block; row, section, grid, columns, tabs, heading, text, divider, badge, include take none.
- Photos only from `find_photos`; copy the URL exactly. A `quote` only from a page fetched this turn, with `source`.
- A table here is 2 columns of facts.
- chart `point_info`: {"<x label>": [blocks]}, ≤6 of its own x labels.

A stop:
{"type": "timeline", "groups": [{"label": "Day 1", "items": [
 {"time": "10:00", "title": "Kempty Falls", "info": [
  {"type": "images", "images": [{"url": "https://upload.wikimedia.org/k.jpg", "caption": "Main cascade"}]},
  {"type": "text", "text": "Best before noon."},
  {"type": "table", "columns": ["", ""], "rows": [["Entry", "Free"], ["Hours", "08:00-17:00"]]},
  {"type": "link", "text": "Directions", "url": "https://maps.google.com/?q=Kempty"},
  {"type": "button", "label": "Tell me more", "run": "More on Kempty Falls"}]}]}]}

A hotel:
{"type": "list", "items": [{"title": "Hotel Sunrise", "value": "₹4,200", "info": [
  {"type": "images", "images": [{"url": "https://upload.wikimedia.org/s.jpg", "caption": "Lobby"}]},
  {"type": "quote", "text": "Clean rooms, great view.", "source": "Google Maps"},
  {"type": "table", "columns": ["", ""], "rows": [["Night", "₹4,200"], ["Breakfast", "Yes"]]},
  {"type": "button", "label": "Tell me more", "run": "More on Hotel Sunrise"}]}]}
