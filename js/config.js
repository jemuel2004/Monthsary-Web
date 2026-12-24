/* ==========================================================================
   💌  THE STARTING WORDS  💌
   --------------------------------------------------------------------------
   The easy way: open your site and add /admin to the link
   (for example  https://your-site.pages.dev/admin ). Everything below,
   plus your photos, songs and voice notes, can be changed there,
   and what you save there wins over this file.

   This file holds the starting words, which anyone can read, so don't put
   anything private here. Your codes live on your admin page, not here.
   ========================================================================== */

window.LOVE_CONFIG = {

  /* 🔒 Her code and your admin code are set on your admin page.
        previewCode is only for opening index.html straight from your computer
        to preview it. Leave it "" and any 6 numbers open the preview. */
  previewCode: "",
  passwordHint: "our special date ♡",

  /* 💕 Names */
  herName: "My Love",      // her name or your sweet nickname for her
  yourName: "Your Love",   // your name — this signs the letter

  /* 📅 The day your story began. It runs the "Together for" clock
        and the countdown to your next monthsary.
        Format: "YEAR-MONTH-DAY". (You can set it on your admin page too.) */
  startDate: "2026-10-25",

  /* 🎉 The big greeting she sees after the letter unfolds */
  hero: {
    eyebrow: "to the love of my life",
    title: "Happy Monthsary",      // the first word is written in script, the rest in big letters
    line: "Every love story is beautiful, but ours is my favorite.",
    scrollHint: "scroll slowly, my love"
  },
  /* 🎀 Little photos hanging on strings around that greeting (up to 8, a phone shows about 5).
        They only show there. Empty = nothing hangs there. The easy way is your admin page. */
  heroPhotos: [],

  together: { title: "Together for" },

  /* 📖 Your story, one milestone at a time.
        date can be any text, "start" (uses startDate) or "today".
        photo is optional, e.g. photo: "photos/1.jpg"
        Add or remove as many as you like. */
  story: {
    title: "Our Story",
    subtitle: "the little moments that became us"
  },
  timeline: [
    { date: "", title: "The first hello", text: "I didn't know it yet, but my whole life was about to change.", photo: "photos/1.jpg" },
    { date: "", title: "Our first date", text: "I was so nervous. You were so beautiful. I still remember every second of it." },
    { date: "start", title: "The day you said yes", text: "The best yes I have ever heard. The day it all became us.", photo: "photos/2.jpg" },
    { date: "today", title: "Happy Monthsary", text: "And this is only the beginning, my love." }
  ],

  /* 💌 Your love letter. Each "..." is one paragraph — add or remove as many as you want. */
  letter: {
    date: "",   // leave empty to show the day she opens it, or write your own like "October 25, 2026"
    greeting: "My dearest love,",
    paragraphs: [
      "I don't really know where to begin, so let me start with the simplest truth: you are the best thing that has ever happened to me. Somewhere between our first conversation and today, you quietly became my favorite person, my safe place, and the first thing I think about every morning.",
      "Thank you for loving me the way only you can. For your patience on my bad days, for your laugh that fixes everything, and for turning the most ordinary moments into memories I want to keep forever.",
      "I made this little corner of the internet just for you, because some feelings are too big for a text message. Every photo here is a moment I hold close, every song is one that makes me think of you, and every word is something my heart has been trying to say.",
      "I can't promise that every day will be perfect, but I promise to choose you — on the easy days and on the hard ones, again and again. I want to keep learning you, keep laughing with you, and keep building a life that is full of us.",
      "So whenever you forget how loved you are, come back here and read this again. Somewhere, someone is thinking of you and smiling like a fool. That someone is me. Always."
    ],
    closing: "Mahal na mahal kita. Forever yours,",
    ps: "P.S. Keep scrolling, slowly — I hid a few more surprises for you. ♡",

    /* 🎙️ Optional: record yourself reading the letter (on your phone's voice recorder),
          put the file in the "sounds" folder and write its name here, e.g. "sounds/letter.m4a".
          Leave it "" and the button won't show. */
    voice: "",
    voiceLabel: "listen to me read it"
  },

  /* 📸 Your photos. Each place on the site has its OWN photos, so no photo repeats:
        heroPhotos   = the little ones hanging around "Happy Monthsary" (see above)
        photos       = the 3D photo walk ("Our Little Moments")
        wallPhotos   = the photo wall on fairy lights ("All of Us")
        heartPhotos  = the heart made of photos at the end (46 spots, each photo used once)
        A place with no photos is skipped (the heart stays pink).
        The easy way is your admin page: each place has its own box there.
        By hand: put pictures in the "photos" folder and write their names below,
        with a little caption for each one. If a face gets cut off, add  position: "top" */
  photos: [
    { src: "photos/1.jpg", caption: "the day it all started" },
    { src: "photos/2.jpg", caption: "my favorite smile" },
    { src: "photos/3.jpg", caption: "us, being us" },
    { src: "photos/4.jpg", caption: "my safe place" },
    { src: "photos/5.jpg", caption: "little adventures with you" },
    { src: "photos/6.jpg", caption: "the way you look at me" },
    { src: "photos/7.jpg", caption: "best day ever" },
    { src: "photos/8.jpg", caption: "forever starts here" }
  ],
  wallPhotos: [],
  heartPhotos: [],
  gallery: {
    title: "Our Little Moments",
    subtitle: "every photo of us is my favorite place to be",
    wallTitle: "All of Us"
  },

  /* 🎶 Your songs — YOU choose what plays!
        1. Put your .mp3 files inside the "songs" folder.
        2. Write each song below: title, artist, file name, a photo of you two for its
           cover, and a little note for her.
        • Songs for the envelope: write  opening: 1  in the song that plays first when she
          opens it,  opening: 2  in the one that comes next, then 3, and so on. Each one plays
          from the beginning to the end, and after the last one the first plays again.
          (Without any, the first song that has a file plays.)
        • In "The Soundtrack of Us" each song plays only a piece, 30 seconds at most:
          clipStart = where the piece starts, in seconds (0 = the beginning)
          clipLen   = how long it is, in seconds (30 or less)
          On your admin page you can listen and choose the piece there.
        • To change the order, just move the lines up or down.
        • "musicbox" is a tiny built-in music-box lullaby (no file needed).
          Delete that line if you only want your own songs.
        • lyric is optional: a line from the song that reminds you of her. */
  songs: [
    { title: "Our Song",           artist: "Artist Name", src: "songs/song1.mp3", cover: "photos/1.jpg", note: "the song that always reminds me of you", lyric: "" },
    { title: "Your Favorite Song", artist: "Artist Name", src: "songs/song2.mp3", cover: "photos/2.jpg", note: "you sang this once and I never forgot", lyric: "" },
    { title: "A Little Lullaby",   artist: "music box ♡", src: "musicbox",        cover: "photos/3.jpg", note: "a tiny melody, just for you", lyric: "" }
  ],
  music: { subtitle: "songs that sound like you" },

  /* 💗 Reasons why you love her (one per card) */
  reasons: [
    "The way your eyes light up when you talk about the things you love.",
    "Your laugh. It is my favorite sound in the whole world.",
    "You make ordinary days feel like little adventures.",
    "You care so deeply about people, even when no one is watching.",
    "The way you hold my hand like it was made for yours.",
    "You are my peace on loud days and my sunshine on gray ones.",
    "You believe in me, even when I forget to believe in myself.",
    "Every random conversation with you becomes my favorite one.",
    "You are beautiful, inside and out, in every single way.",
    "You make me want to be a better person every day.",
    "The way you say my name.",
    "Because you are you, and that will always be more than enough."
  ],
  reasonsEnding: "…and a million more reasons that I'll spend my whole life telling you. ♡",

  /* 🎂 The little cake. She makes a wish and blows out the candles. */
  wish: {
    title: "Make a Wish",
    subtitle: "close your eyes, make a wish, then blow out the candles",
    candles: 3,                     // how many candles (1 to 9)
    button: "blow the candles",
    granted: "Wish granted ♡",
    grantedLine: "I hope it was about us."
  },

  /* ✨ The ending */
  finale: {
    title: "I love you",
    line: "today, tomorrow, and every single day after that.",
    kissMessages: [
      "Kiss received! Sending one back 😘",
      "Another one? I'm blushing 🙈",
      "Okay, now I'm smiling like an idiot 🥰",
      "I'm saving every single one of these 💌",
      "You're too sweet. I love you more 💗",
      "Infinite kisses for you 😚"
    ],
    kissVoice: "",                  // optional: your voice for the kiss button, e.g. "sounds/i-love-you.m4a"
    closingTitle: "Happy Monthsary",
    closingLine: "here's to every month after this one ♡"
  },

  /* 🔑 Little texts on the lock screen */
  lock: {
    eyebrow: "for your eyes only",
    title: "Hello, my love",
    subtitle: "This little world is locked, and only you have the key.",
    successMessage: "Welcome home, my love ♡",
    wrongMessages: [
      "Hmm, that's not it, love 🥺",
      "Nope! Think about us 💭",
      "So close… maybe 🙈",
      "Try again, baby ♡"
    ]
  },

  /* ✉️ Little texts on the envelope screen */
  envelope: {
    eyebrow: "special delivery for",
    question: "Do you want to open it?",
    locked: "It's locked 🔒 Say yes and I'll give you the key",     // when she taps the padlock first
    keyTitle: "This key is yours, my love",                       // after she says yes
    keyHint: "hold it and drag it to the padlock ♡",
    // "No" keeps moving forever and never becomes a yes: it says these one after another
    noTexts: [
      "No 🙈",
      "Are you sure? 🥺",
      "Really sure?? 😳",
      "Think again! 💭",
      "Pretty please? 🥹",
      "You're breaking my heart 💔",
      "I'm gonna cry… 😭"
    ],
    teases: [
      "Hmm? I think your finger slipped 😳",
      "The 'No' button is shy today 🙈",
      "Wrong button, my love 💕",
      "It's getting harder to say no, isn't it? 😏",
      "Just press yes, baby 🥺",
      "I'll wait here forever, you know ♡",
      "Last chance to be cute and press yes 💖"
    ]
  },

  /* 🔊 Sound effects — set up the sounds YOU want.
        "built-in"          = a soft sound made by the website itself
        "sounds/kiss.mp3"   = your own sound file (put it in the "sounds" folder)
        ""                  = no sound for that moment
        There's also a sound on/off button in the top corner of the page. */
  sounds: {
    enabled: true,          // false = start with sound effects off
    volume: 0.7,            // 0 (silent) to 1 (loud)
    tap: "built-in",        // keypad buttons
    wrong: "built-in",      // wrong code
    unlock: "built-in",     // right code
    heartbeat: "built-in",  // the glowing heart beating
    boing: "built-in",      // the "No" button running away
    key: "built-in",        // the key falling to her
    padlock: "built-in",    // the padlock opening
    envelope: "built-in",   // the envelope opening
    unfold: "built-in",     // the letter unfolding
    sparkle: "built-in",    // "Happy Monthsary" appearing
    whoosh: "built-in",     // moving to a new chapter
    photo: "built-in",      // opening a photo
    flip: "built-in",       // reason cards turning over
    kiss: "built-in",       // the kiss button
    blow: "built-in",       // blowing out the candles
    wish: "built-in",       // wish granted
    fireworks: "built-in"   // fireworks
  },

  smoothScroll: true        // smooth, gliding scroll on computers (phones always use normal scrolling)
};
