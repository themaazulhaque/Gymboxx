/* ============================================================================
   ATTRIBUTION
   Element:  "dot-spinner"
   Author:   abrahamcalsin (Abraham Calsin) — https://uiverse.io/abrahamcalsin
   Source:   https://uiverse.io/abrahamcalsin/serious-turkey-52
   License:  MIT License — https://opensource.org/license/mit

   MIT License

   Copyright (c) 2022 abrahamcalsin (Abraham Calsin)

   Permission is hereby granted, free of charge, to any person obtaining a copy
   of this software and associated documentation files (the "Software"), to deal
   in the Software without restriction, including without limitation the rights
   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is
   furnished to do so, subject to the following conditions:

   The above copyright notice and this permission notice shall be included in
   all copies or substantial portions of the Software.

   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   SOFTWARE.
   ========================================================================= */

/*
  The eight-dot ring, ported from the Uiverse element above.

  The markup is deliberately the same shape as the original — one container and
  eight absolutely-positioned dots — because the whole effect lives in the CSS:
  each dot is the same square rotated by 45°, and its `::before` carries the
  pulse. Nothing here is stateful, so it renders as a plain server component and
  can sit inside `app/loading.tsx` with no client bundle.

  Only the class prefix is ours (`gxr-`), so the spinner can never collide with
  the CSS of the site or the admin panel.

  Styles: /assets/css/loader.css
*/

const DOTS = [0, 1, 2, 3, 4, 5, 6, 7];

export default function DotSpinner({ className }: { className?: string }) {
  return (
    <div className={className ? `gxr-dot-spinner ${className}` : 'gxr-dot-spinner'} aria-hidden="true">
      {DOTS.map(dot => (
        <div className="gxr-dot-spinner__dot" key={dot} />
      ))}
    </div>
  );
}
