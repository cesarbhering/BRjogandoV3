// Asks the app's page on the virtual phone (app-smoke.sh): evaluates an expression through the WebView's debugging
// port (only the debug build has one; adb forwards it to 9222) and prints the value. Needs Node 22's WebSocket.
const expression = process.argv[2];
const targets = await (await fetch("http://127.0.0.1:9222/json")).json();
const page = targets.find((target) => target.type === "page" && target.url.startsWith("https://localhost"));
if (!page) {
  console.error("The app's page isn't there");
  process.exit(1);
}
const socket = new WebSocket(page.webSocketDebuggerUrl);
const timer = setTimeout(() => {
  console.error("The app's page doesn't answer: frozen?");
  process.exit(1);
}, 15_000);
socket.onopen = () => socket.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } }));
socket.onmessage = ({ data }) => {
  const answer = JSON.parse(data);
  if (answer.id !== 1) return;
  clearTimeout(timer);
  socket.close();
  const { result, exceptionDetails } = answer.result || {};
  if (!result || exceptionDetails) {
    console.error(exceptionDetails?.exception?.description || "No answer");
    process.exitCode = 1;
  } else console.log(result.value ?? "");
};
