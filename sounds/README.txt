Your own sounds and voice notes go here ♡

SOUND EFFECTS
Every little sound on the site has a line in js/config.js (look for "sounds:").
  "built-in"          a soft sound the website makes by itself (the default)
  "sounds/kiss.mp3"   your own file from this folder
  ""                  no sound at that moment

Example: to use your own kiss sound, put kiss.mp3 in this folder and change
  kiss: "built-in",
to
  kiss: "sounds/kiss.mp3",

Keep effects short (under 2 seconds). .mp3 works on every phone.

YOUR VOICE
Record yourself on your phone's voice recorder, put the file here, then:
- Reading the letter to her:  letter -> voice: "sounds/letter.m4a"
  (a "listen to me read it" button appears above the letter)
- When she taps "send me a kiss":  finale -> kissVoice: "sounds/i-love-you.m4a"
The music gets quieter while your voice plays, then comes back.
.m4a (iPhone) and .mp3 both work.

Type file names exactly, capital letters included.
