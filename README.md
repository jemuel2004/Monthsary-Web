# For You ♡

A little website for her. Double-click `index.html` to open it. The code is **102526**.

**What she sees:** the code lock → a glowing heart that opens into the envelope → the letter unfolds and says **Happy Monthsary** → then, as she scrolls: the "together for" clock and the countdown to your next monthsary, your story, the love letter, a 3D walk through your photos, your songs, the reasons cards, a cake to make a wish on, and a heart made of your photos with fireworks at the end. Every scroll effect also plays backwards when she scrolls up.

## Make it yours

Everything she reads is in **`js/config.js`**. Change the words inside the "quotes", save, and refresh the page.

| What | Where in `config.js` |
|---|---|
| Her name and yours (yours signs the letter) | `herName`, `yourName` |
| The code and its hint | `password`, `passwordHint` (numbers only = keypad, letters = text box) |
| The day you got together (runs the clock and the monthsary countdown) | `startDate`, as `"YEAR-MONTH-DAY"` |
| The big greeting | `hero` (`title` is "Happy Monthsary") |
| Your story, milestone by milestone | `timeline` (`date` can be any text, `"start"` or `"today"`; `photo` is optional) |
| The love letter | `letter`, one `"..."` per paragraph |
| Photos and captions | `photos` |
| Songs | `songs` |
| "Reasons I love you" cards | `reasons` |
| The cake | `wish` (`candles`: 1 to 9) |
| The ending | `finale` (`closingTitle`, `closingLine`, kiss messages) |
| Sound effects | `sounds` |
| The small texts on the lock and envelope screens | `lock`, `envelope` |

### Photos
1. Put them in the `photos` folder as `1.jpg`, `2.jpg`, `3.jpg` and so on.
2. Write a caption for each one under `photos:`. Have more? Copy a line. Fewer? Delete lines.
3. Optional: if a face gets cut off, add `position: "top"` to that photo's line.

The same photos fill the 3D walk, the photo string, the song covers and the heart at the end.

### Songs
1. Put `.mp3` files in the `songs` folder.
2. List each one under `songs:` with its title, artist, file name and a little note.
3. The **first** song starts when she taps "Yes". Move lines to change the order.
4. `cover: "photos/1.jpg"` is the photo on that song's polaroid. It also tints the music chapter.
5. `lyric` is optional: one line from the song.
6. `src: "musicbox"` is a built-in music-box tune that needs no file. Delete that line if you only want your own songs.

### Sounds and your voice
- Every little sound has a line under `sounds:`. Write `"built-in"` for the site's own soft sound, a file like `"sounds/kiss.mp3"` for yours (put it in the `sounds` folder), or `""` for silence.
- `volume` goes from `0` to `1`. There's also a sound on/off button in the top corner of the page.
- **Your voice:** record yourself, put the file in `sounds`, and set `letter.voice` (a "listen to me read it" button appears above the letter) or `finale.kissVoice` (plays when she taps "send me a kiss"). The music gets quieter while your voice plays.

See `sounds/README.txt` for an example.

## Sending it to her

Her phone needs a link, so put the folder online. Before you upload, add your photos and songs and open `index.html` on your laptop to check that everything plays.

**Cloudflare Pages** (recommended, free):
1. Make a free account at `dash.cloudflare.com`.
2. Go to **Workers & Pages**, then **Create application → Get started → Drag and drop your files**.
3. Type a project name. It becomes the link: `name.pages.dev`. If the name is taken, Cloudflare adds a few letters. Don't use her full name.
4. Drag the whole `palanggingnakin` folder (the one with `index.html` in it) onto the page and click **Deploy site**.

To change something later, open the project and click **Create a new deployment**. Choose **Production**, then drag the whole folder in again. You can do this as often as you like. Each file must be under 25 MB, and normal songs are.

**Netlify** also works: drag the folder onto `app.netlify.com/drop`. But on the free plan, every upload uses 15 of your 300 monthly credits. If they run out, the site goes offline until next month. New accounts also make sites private by default, so you'd have to switch it to public.

Don't use **GitHub Pages** for this. On a free account the files sit in a public repository, so anyone could look through your photos and the letter.

Online, capital letters in file names matter. Photos are matched automatically. For songs and sounds, the name in `js/config.js` must match the file exactly: `song1.mp3` is not `Song1.MP3`.

Open the link on your own phone first to check that the photos and songs load.

## Good to know
- The code is a sweet surprise, not a real lock. Anyone with the link who knows how to look at a page's files can see what's inside. Search engines are asked not to list it.
- Sounds start after her first tap on the page. Browsers don't allow sound before that.
- If her phone is set to reduce motion, the site uses gentle fades instead of the 3D effects.
- The fancy fonts load from the internet, so without a connection the page uses plain fonts.
- Nothing else needs installing. No build step.
