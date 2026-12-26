# For You ♡

A little website for her. And when a friend wants one too, you only send a link: they get a website of their own, and yours stays exactly as it is.

**What she sees:** the code lock → a glowing heart that opens into the envelope → she says yes, a key falls to her, and she drags it to the padlock (the "No" button never stops running away) → the letter unfolds and says **Happy Monthsary**, with little photos hanging around it → then, as she scrolls: the "together for" clock and the countdown to your next monthsary, your story, the love letter, a 3D walk through your photos, your songs, the reasons cards, a cake to make a wish on, and a heart made of your photos with fireworks at the end. Every scroll effect also plays backwards when she scrolls up.

## Your admin page

Everything she sees is set on the admin page, at your link followed by `/admin` (for example `monthsary-web.your-name.workers.dev/admin`). You never have to edit the code.

The parts are in the same order as on the website, so you can go from top to bottom:

| | Part | What you set there |
|---|---|---|
| | Names | your names |
| 1 | The lock screen | its words and the hint |
| 2 | The envelope | the songs that play when it opens, and its words |
| 3 | The greeting | "Happy Monthsary" and the photos hanging around it |
| 4 | Together for… | the day your story began |
| 5 | Our story | the moments, each with its own photo |
| 6 | The love letter | the letter, and a recording of your voice reading it |
| 7 | The 3D photo walk | its photos |
| 8 | The photo wall | its photos |
| 9 | Our songs | all your songs, their covers, and which piece of each one plays |
| 10 | Reasons I love you | one card for each reason |
| 11 | Make a wish | the cake |
| 12 | The ending | the photos of the big heart, and the last words |
| | Sound effects, Codes | for the whole website |

The small line under each title says what is inside, and what is still missing. A few things to know:

- **Photos**: the little photos hanging around "Happy Monthsary", the 3D photo walk, the photo wall and the heart at the end each have their own photos, so no photo repeats from one place to another. Each moment of your story and each song can have its own photo too. In your story the whole photo shows, and a tap opens it big. Pick them from your phone or laptop: they're made smaller automatically, so they load fast on her phone. Add a caption to each one, and choose which part of the photo stays in view. Put a photo in the wrong place? Use **Move to…** under it. A place with no photos is skipped, and the heart's empty spots stay pink.
- **Songs**: upload mp3 or m4a files (25 MB at most each), and add a cover photo. Choose the songs that play when the envelope opens, in order: the 1st, the 2nd, the 3rd… Each one plays in full, then the next one starts by itself, and after the last one the 1st plays again. In "The Soundtrack of Us", a tap on a cover plays only a piece of that song, 30 seconds at most: the envelope song pauses for it, and goes on from the same second when she scrolls away. You choose which piece by sliding the pink window over the song.
- **Words**: every text can be changed. Each part starts with words that are ready to use.

Press **Save** and her page has the changes the next time she opens it.

### The two codes

- **The website code** opens the website. This is the one you give to her.
- **Your admin code** opens the admin page. If you type it on the lock screen, it takes you to the admin page too (when both codes have the same number of digits).

You choose both codes the first time you open `/admin`. Each code is 4 to 8 digits. They are saved on Cloudflare in scrambled form, never in these files, so they stay secret even though the files are public. Her photos, songs and words are also kept on Cloudflare, and they're only sent to someone who typed her code. After 12 wrong tries, the lock makes that device wait up to 10 minutes before it can try again.

**Forgot a code?** In Cloudflare, open **Storage & databases → Workers KV**, then the storage your Worker uses: it's the one listed next to `LOVE` under **monthsary-web → Bindings**. Find the entry named exactly `auth` (without a friend's website name in front of it) and delete it. The next time you open `/admin`, it asks you to make new codes. Her photos, songs and words stay.

## The main admin

The main admin page is at your link followed by `/main-admin`. You log in there with a **username and a password**, not with a code. It's only for the accounts of the other admins, the friends who have a website of their own. Photos, songs and words are not there: each website has its own admin page for those.

| Page | Who opens it | With | What for |
|---|---|---|---|
| `your-link/` | the one you love | your website code | your website |
| `your-link/admin` | you | your admin code | your photos, songs and words |
| `your-link/main-admin` | you | username and password | the accounts, and the link of every website |
| `your-link/juan-and-maria/` | the one your friend loves | their website code | their website |
| `your-link/juan-and-maria/admin` | your friend | their admin code | their photos, songs and words |

What you can do on it:

- **Create an account** for someone who wants a website too. You get a link to send them.
- **See the links** of every website and of its admin page, yours too, and copy them.
- **They forgot their code**: let them make new ones. Send them the same link once more. Their photos, songs and words stay.
- **Delete an account**, together with the website and everything in it. This can't be undone, so it asks you for the name of the website first. Your own website can't be deleted there.

**Change the first password.** The page works right away with a first username and password. That password isn't written here, because everyone can read this file. It's easy to guess, so choose a new one under **Your login** the first time you log in: whoever knows it can delete the websites of your friends. The page scrambles your password before it's sent, and only a scrambled form is saved on Cloudflare. After 8 wrong tries, that device has to wait 10 minutes.

**Forgot your username or password?** In the same Cloudflare storage as above, find the entry named exactly `main` and delete it. A minute later, the first username and password work again. All websites and accounts stay.

## Making another website

For a friend, or one more for yourself. Yours isn't touched: every website has its own link, its own codes, and its own photos, songs and words.

1. On the main admin page, write who it's for, press **Create account**, and send them the link you get.
2. They open it and choose a name for their website, an admin code and a website code. The name becomes the link: "Juan & Maria" gets `your-link/juan-and-maria/`.
3. They get an admin page like yours (`your-link/juan-and-maria/admin`), with words in every part already. They add their photos and songs, change the words they like, and press **Save**.

One account makes one website, so create a new one for each friend.

Good to know before you send a link:

- Their photos, songs and words are kept in your Cloudflare storage. The main admin page only shows you the name, the size and the links of their website, but the storage is yours, so tell your friend.
- All websites share the free storage: 1 GB in total, and about 1,000 changes a day (a photo counts as 2, a song as 1, and a Save as 2). The website of an account can hold up to 150 MB. The admin page says so when something is full.

## Putting it online (Cloudflare, free)

The site runs as a Cloudflare **Worker** named `monthsary-web`, connected to this GitHub repository. Each time a change is pushed to GitHub, Cloudflare builds it and puts the new version online by itself. You can follow it in **Workers & Pages → monthsary-web → Deployments**. Her photos, songs and words are not in these files, so updates never touch them.

The first upload also makes the storage for her photos, songs and words. You don't need to create it yourself.

To set it up again from the start (for example on a new Cloudflare account):

1. Make a free account at `dash.cloudflare.com`.
2. Go to **Workers & Pages → Create → Import a repository**, allow access to GitHub, and choose this repository.
3. Keep the name `monthsary-web` (it has to match the name in `wrangler.jsonc`) and the deploy command `npx wrangler deploy`. Click **Deploy**.
4. When it's done, open the link Cloudflare shows. It looks like `monthsary-web.your-name.workers.dev`.
5. Open `your-link/admin` right away, make the two codes, add your photos and songs, and press **Save**. Whoever opens `/admin` first gets to make the codes.
6. Open `your-link/main-admin`, log in, and choose a new password there, too.
7. Open the link on your own phone first and try her code, to check that the photos and songs load.

## Trying it on your computer

- Double-click `index.html`. Any 6 digits open it, and it shows the sample words in `js/config.js`. The admin page doesn't work this way.
- To try the admin page on your computer too, install Node.js and run `npx wrangler dev` in this folder. Then open the address it prints, with `/admin` at the end for the admin page. What you add there stays on your computer.

## Good to know

- This repository is public. Don't put her photos, songs or voice notes in these folders: they go in through the admin page.
- Sounds start after her first tap on the page. Browsers don't allow sound before that.
- If her phone is set to reduce motion, the site uses gentle fades instead of the 3D effects.
- The fancy fonts load from the internet, so without a connection the page uses plain fonts.
- If you ever add a folder to this project, don't give it the name of a friend's website. That link would open the folder.
- Nothing else needs installing. No build step.
