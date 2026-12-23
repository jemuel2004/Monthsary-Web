# For You ♡

A little website for her.

**What she sees:** the code lock → a glowing heart that opens into the envelope → the letter unfolds and says **Happy Monthsary** → then, as she scrolls: the "together for" clock and the countdown to your next monthsary, your story, the love letter, a 3D walk through your photos, your songs, the reasons cards, a cake to make a wish on, and a heart made of your photos with fireworks at the end. Every scroll effect also plays backwards when she scrolls up.

## Your admin page

Everything she sees is set on the admin page, at your link followed by `/admin` (for example `your-name.pages.dev/admin`). You never have to edit the code:

- **Photos**: pick them from your phone or laptop. They are made smaller automatically, so they load fast on her phone. Add a caption to each one, and choose which part of the photo stays in view.
- **Songs**: upload mp3 or m4a files (25 MB at most each), pick a cover photo, and add a note or a lyric. The first song starts when she taps "Yes".
- **Words**: your names and your date, the greeting, your story, the love letter (and a recording of your voice reading it), the reasons, the cake, the ending, and the small texts on the lock and the envelope.
- **Sound effects**, and your **codes**.

Press **Save** and her page has the changes the next time she opens it.

### The two codes

- **Her code** opens the website.
- **Your admin code** opens the admin page. If you type it on her lock screen, it takes you to the admin page too (when both codes have the same number of digits).

You choose both codes the first time you open `/admin`. Each code is 4 to 8 digits. They are saved on Cloudflare in scrambled form, never in these files, so they stay secret even though the files are public. Her photos, songs and words are also kept on Cloudflare, and they're only sent to someone who typed her code. After 12 wrong tries, the lock makes that device wait up to 10 minutes before it can try again.

**Forgot a code?** In Cloudflare, open **Storage & databases → Workers KV → monthsary**, find the entry named `auth` and delete it. The next time you open `/admin`, it asks you to make new codes. Her photos, songs and words stay.

## Putting it online (Cloudflare Pages, free)

The admin page needs Cloudflare's small server part (the `functions` folder), so connect the site through GitHub. Don't drag and drop the folder: that way only the pages go up, not the server part.

1. Make a free account at `dash.cloudflare.com`.
2. Go to **Workers & Pages → Create → Pages → Connect to Git**, allow access to GitHub, and choose this repository.
3. Type a project name. It becomes the link: `name.pages.dev`. It has to be new on all of Cloudflare: `monthsary-web` is already taken, so add something of your own. Don't use her full name.
4. Leave **Framework preset** on *None* and the **Build command** empty. Click **Save and Deploy**.
5. Create the storage for photos and songs: go to **Storage & databases → Workers KV → Create**, and name it `monthsary`.
6. Connect it to the site: open your Pages project, then **Settings → Bindings → Add → KV namespace**. For **Variable name**, type `LOVE` in capital letters, choose `monthsary`, and save.
7. Go to **Deployments**, open the ⋯ menu of the newest one and choose **Retry deployment**.
8. Open `your-link/admin`, make the two codes, add your photos and songs, and press **Save**.
9. Open the link on your own phone first and try her code, to check that the photos and songs load.

After that, each time you push a change to GitHub, Cloudflare puts the new version online by itself. Her photos, songs and words are not in these files, so updates never touch them.

## Trying it on your computer

- Double-click `index.html`. Any 6 digits open it, and it shows the sample words in `js/config.js`. The admin page doesn't work this way.
- To try the admin page on your computer too, install Node.js and run `npx wrangler pages dev . --kv LOVE` in this folder. Then open the address it prints.

## Good to know

- This repository is public. Don't put her photos, songs or voice notes in these folders: they go in through the admin page.
- Sounds start after her first tap on the page. Browsers don't allow sound before that.
- If her phone is set to reduce motion, the site uses gentle fades instead of the 3D effects.
- The fancy fonts load from the internet, so without a connection the page uses plain fonts.
- Nothing else needs installing. No build step.
