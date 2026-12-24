# For You ♡

A little website for her.

**What she sees:** the code lock → a glowing heart that opens into the envelope → she says yes, a key falls to her, and she drags it to the padlock (the "No" button never stops running away) → the letter unfolds and says **Happy Monthsary**, with little photos hanging around it → then, as she scrolls: the "together for" clock and the countdown to your next monthsary, your story, the love letter, a 3D walk through your photos, your songs, the reasons cards, a cake to make a wish on, and a heart made of your photos with fireworks at the end. Every scroll effect also plays backwards when she scrolls up.

## Your admin page

Everything she sees is set on the admin page, at your link followed by `/admin` (for example `monthsary-web.your-name.workers.dev/admin`). You never have to edit the code:

- **Photos**: the little photos hanging around "Happy Monthsary", the 3D photo walk, the photo wall and the heart at the end each have their own photos, so no photo repeats from one place to another. Each moment of your story and each song can have its own photo too. In your story the whole photo shows, and a tap opens it big. Pick them from your phone or laptop: they're made smaller automatically, so they load fast on her phone. Add a caption to each one, and choose which part of the photo stays in view. Put a photo in the wrong place? Use **Move to…** under it. A place with no photos is skipped, and the heart's empty spots stay pink.
- **Songs**: upload mp3 or m4a files (25 MB at most each), and add a cover photo. Choose the songs that play when the envelope opens, in order: the 1st, the 2nd, the 3rd… Each one plays in full, then the next one starts by itself, and after the last one the 1st plays again. In "The Soundtrack of Us", a tap on a cover plays only a piece of that song, 30 seconds at most: the envelope song pauses for it, and goes on from the same second when she scrolls away. You choose which piece by sliding the pink window over the song.
- **Words**: your names and your date, the greeting, your story, the love letter (and a recording of your voice reading it), the reasons, the cake, the ending, and the small texts on the lock and the envelope.
- **Sound effects**, and your **codes**.

Press **Save** and her page has the changes the next time she opens it.

### The two codes

- **Her code** opens the website.
- **Your admin code** opens the admin page. If you type it on her lock screen, it takes you to the admin page too (when both codes have the same number of digits).

You choose both codes the first time you open `/admin`. Each code is 4 to 8 digits. They are saved on Cloudflare in scrambled form, never in these files, so they stay secret even though the files are public. Her photos, songs and words are also kept on Cloudflare, and they're only sent to someone who typed her code. After 12 wrong tries, the lock makes that device wait up to 10 minutes before it can try again.

**Forgot a code?** In Cloudflare, open **Storage & databases → Workers KV**, then the storage your Worker uses: it's the one listed next to `LOVE` under **monthsary-web → Bindings**. Find the entry named `auth` and delete it. The next time you open `/admin`, it asks you to make new codes. Her photos, songs and words stay.

## Putting it online (Cloudflare, free)

The site runs as a Cloudflare **Worker** named `monthsary-web`, connected to this GitHub repository. Each time a change is pushed to GitHub, Cloudflare builds it and puts the new version online by itself. You can follow it in **Workers & Pages → monthsary-web → Deployments**. Her photos, songs and words are not in these files, so updates never touch them.

The first upload also makes the storage for her photos, songs and words. You don't need to create it yourself.

To set it up again from the start (for example on a new Cloudflare account):

1. Make a free account at `dash.cloudflare.com`.
2. Go to **Workers & Pages → Create → Import a repository**, allow access to GitHub, and choose this repository.
3. Keep the name `monthsary-web` (it has to match the name in `wrangler.jsonc`) and the deploy command `npx wrangler deploy`. Click **Deploy**.
4. When it's done, open the link Cloudflare shows. It looks like `monthsary-web.your-name.workers.dev`.
5. Open `your-link/admin` right away, make the two codes, add your photos and songs, and press **Save**. Whoever opens `/admin` first gets to make the codes.
6. Open the link on your own phone first and try her code, to check that the photos and songs load.

## Trying it on your computer

- Double-click `index.html`. Any 6 digits open it, and it shows the sample words in `js/config.js`. The admin page doesn't work this way.
- To try the admin page on your computer too, install Node.js and run `npx wrangler dev` in this folder. Then open the address it prints, with `/admin` at the end for the admin page. What you add there stays on your computer.

## Good to know

- This repository is public. Don't put her photos, songs or voice notes in these folders: they go in through the admin page.
- Sounds start after her first tap on the page. Browsers don't allow sound before that.
- If her phone is set to reduce motion, the site uses gentle fades instead of the 3D effects.
- The fancy fonts load from the internet, so without a connection the page uses plain fonts.
- Nothing else needs installing. No build step.
