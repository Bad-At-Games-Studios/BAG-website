function escapeHtml(value) {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
}

export function emailHtml(copy, trackingUrl) {
  const [title, ...lines] = escapeHtml(copy).split("\n");
  if (trackingUrl && /^https:\/\//i.test(trackingUrl)) {
    const url = escapeHtml(trackingUrl);
    const trackingLine = lines.indexOf("Track your parcel: " + url);
    if (trackingLine >= 0) lines[trackingLine] = `<a href="${url}">Track your parcel</a>`;
  }
  return `<div style="margin:0 auto;max-width:560px;background:#f5f2ed;color:#171717;font:16px/1.55 Arial,sans-serif">
  <div style="padding:24px;background:#131313;color:#fff;font-weight:bold;border-bottom:4px solid #b91d19">BAD AT GAMES · STUDIO MERCH</div>
  <div style="padding:24px"><h1 style="font-size:24px;line-height:1.2;margin:0 0 16px">${title}</h1>
  <div>${lines.join("<br>")}</div></div></div>`;
}
