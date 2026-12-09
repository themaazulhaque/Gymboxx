/* ==========================================================================
   SOCIAL CONTENT — single editable source of truth
   --------------------------------------------------------------------------
   To connect a real video later, fill in `url` (and `embed` if you know it).
   Leave `url` empty and the card stays a clearly-marked preview; clicking it
   opens an honest "link not connected" state instead of a broken embed.

   Instagram: use a Reel URL, e.g. https://www.instagram.com/reel/XXXXXXXXXXX/
   YouTube:   use any watch / youtu.be / shorts URL
   Thumbnails: each slot has its OWN cover image — never reuse one image across
   slots (4:5 or 9:16 for IG, 16:9 for YouTube).
   Previews: `preview` is the muted clip played inline on hover / tap. It is
   representative stock footage, not the real reel — replace it with a short
   silent clip from the gym's own footage when available.
   ========================================================================== */

window.GYMBOXX_SOCIAL = {
  instagram: [
    {
      id: 'ig-01',
      platform: 'instagram',
      index: '01',
      title: 'Strength session, in the room.',
      caption: 'Instagram Reel · 01',
      thumb: 'assets/img/social-ig-01.jpg',
      preview: 'assets/video/preview-vertical.mp4',
      tone: 'cobalt',
      url: '',
      embed: ''
    },
    {
      id: 'ig-02',
      platform: 'instagram',
      index: '02',
      title: 'Coaching, one rep at a time.',
      caption: 'Instagram Reel · 02',
      thumb: 'assets/img/social-ig-02.jpg',
      preview: 'assets/video/preview-vertical.mp4',
      tone: 'ink',
      url: '',
      embed: ''
    }
  ],
  youtube: [
    {
      id: 'yt-01',
      platform: 'youtube',
      index: '01',
      title: 'Inside the Reloaded room.',
      caption: 'YouTube Film · 01',
      thumb: 'assets/img/social-yt-01.jpg',
      preview: 'assets/video/preview-wide.mp4',
      tone: 'cobalt',
      url: '',
      embed: ''
    },
    {
      id: 'yt-02',
      platform: 'youtube',
      index: '02',
      title: 'Strength, without the theatre.',
      caption: 'YouTube Film · 02',
      thumb: 'assets/img/social-yt-02.jpg',
      preview: 'assets/video/preview-wide.mp4',
      tone: 'lime',
      url: '',
      embed: ''
    }
  ]
};