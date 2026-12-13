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

import DotSpinner from '@/components/site/DotSpinner';

/* Instant loading state for the public routes. Every public page is
   force-dynamic, so the first paint can wait on the API — this keeps the
   visitor on the designed surface instead of a blank screen.

   It is the site's own ink with the brand ring on it: no text to read, no
   layout to reflow when the page arrives. */
export default function Loading() {
  return (
    <div className="gxr-loader" role="status" aria-live="polite">
      <DotSpinner />
      <span className="sr-only">Loading</span>
    </div>
  );
}
