import { sanitizeHtml } from '../src/lib/sanitize.js';

const cases = [
  'These are <strong>static demo reviews</strong>. <script>alert(1)</script><img src=x onerror=alert(2)> <a href="javascript:alert(3)">bad</a> <a href="https://ok.example">ok</a>',
  '5 < 6 & 7 > 2',
  'Plain copy with no markup at all.',
  '<span style="color:red" onclick="x()">styled</span>'
];

for (const value of cases) {
  console.log(JSON.stringify(value));
  console.log('  ->', JSON.stringify(sanitizeHtml(value)));
}