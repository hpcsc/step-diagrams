module.exports = {
  id: "hello",
  title: "A web request",
  width: 760,
  height: 230,
  label: "A browser sends a request to a server, the server reads a row from the database, and the response goes back.",
  frames: [
    { x: 10, y: 10, w: 740, h: 210, label: "One request", style: "group" },
    { id: "db", x: 560, y: 60, w: 170, h: 120, label: "Database" },
  ],
  boxes: [
    { id: "browser", x: 30, y: 90, w: 160, title: "Browser", sub: "GET /users/1" },
    { id: "server", x: 290, y: 90, w: 180, title: "Server", sub: "waits for a request", subId: "server-status" },
  ],
  texts: [
    { x: 30, y: 200, value: "The dot shows where the data goes in each step." },
  ],
  lists: [
    { id: "rows", x: 576, y: 110, empty: "no query yet" },
  ],
  arrows: [
    { id: "request", path: "M190 106 H290", labels: [{ x: 240, y: 98, text: "request", anchor: "middle" }] },
    { id: "query", path: "M470 114 H560" },
    { id: "response", path: "M290 130 H190", labels: [{ x: 240, y: 150, text: "response", anchor: "middle" }] },
  ],
  steps: [
    {
      phase: "Request",
      text: "The browser sends GET /users/1 to the server.",
      active: ["request", "browser"],
      texts: { "server-status": "gets the request" },
    },
    {
      phase: "Query",
      text: "The server reads the user from the database.",
      active: ["query", "server", "db"],
      lists: { rows: ["SELECT … FROM users", "1 row"] },
    },
    {
      phase: "Response",
      text: "The server sends the page back to the browser.",
      active: ["response", "browser"],
      texts: { "server-status": "sent a 200" },
    },
    {
      phase: "A failed query",
      warning: true,
      text: "In another request, the database refuses the query, and the server answers with an error.",
      failed: ["server", "db"],
      texts: { "server-status": "sent a 500" },
      lists: { rows: [{ text: "connection refused", style: "failed" }] },
    },
  ],
};
