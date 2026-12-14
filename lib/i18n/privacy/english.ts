import { AI_POINT } from "./ai-point";
import type { PrivacyCopy } from "./hinglish";

export const english: PrivacyCopy = {
  updated: "Last updated: 14 December 2026",
  intro:
    "Rozmarra is for logging household spending. We only keep the data the app needs to work. There are no ads and no tracking, and we don't sell your data.",
  sections: [
    {
      title: "What we store",
      points: [
        "Login: your email. If you use Google login, Google also gives us your name and a link to your profile photo. We never get your Google password.",
        "Home: the home's name, your name, and who is in that home.",
        "Spending: amount, date, category, items, how you paid, notes, and who logged it.",
        "Technical details: server logs may include your IP address and phone or browser details. These are used for login and security.",
        "Reminders: if you turn on the daily reminder, your phone's notification address (push subscription) is stored. Turning the reminder off in Settings, or logging out, deletes it.",
        "Errors: if a save fails or a screen doesn't load, a short error message and your user ID are stored so the bug can be fixed. It doesn't include your expense details.",
      ],
    },
    {
      title: "Who can see it",
      points: [
        "Everyone in your home can see all of that home's spending and everyone's names, including older entries and entries deleted in the last 30 days.",
        "Anyone with the invite code can join your home, so only share it with people you trust.",
        "People in other homes can't see your data.",
        "The person who runs the app manages the database, so they can technically see the data. They only do so to fix the app or handle your request.",
      ],
    },
    {
      title: "Where it is kept",
      points: [
        "The database and login run on Supabase, and the app runs on Vercel. Google login is handled by Google. These companies process data so the app can work.",
        "The database is in Mumbai. These companies may also process some data on servers outside India.",
        AI_POINT,
      ],
    },
    {
      title: "Cookies and your phone",
      points: [
        "Cookies only remember your login, language, theme and chosen home. There are no tracking cookies.",
        "Some pages are saved on your phone so the app opens without internet, with a note of which home last added monthly bills. Logging out removes them.",
        "Entries that haven't synced yet stay on the phone after you log out, so they aren't lost. They are saved only when the person who wrote them logs in on this phone again. Clearing the browser or app data removes them too.",
      ],
    },
    {
      title: "Exporting and deleting data",
      points: [
        "You can export any month's spending as a CSV file from Settings.",
        "A deleted entry is kept for 30 days, so it can be restored from Settings → Recently deleted. After that it is removed from the database for good, automatically.",
        "To delete your account, tap “Delete account” at the bottom of Settings. Your login, email and name are deleted right away. Homes where you're the only member are deleted with all their spending.",
        "If other people are in your home, entries you logged stay in their records without your name. If you want those removed too, write to us before you delete your account.",
      ],
    },
  ],
  /** Replaces AI_POINT, for the AI company that LLM_PROVIDER names. */
  aiPoint: {
    anthropic: "Text typed into “Type it in”: the app reads it by itself first. If it can't, the text is sent to an AI company (Anthropic) only to read it. Rozmarra doesn't store that text, only a count of how many times a day the AI was used.",
    gemini: "Text you type in “Type it in” is sent to Google Gemini to read it. Google may use it to improve its products, and its reviewers may read it, so please don't type anything private there. Rozmarra doesn't store this text, only a count of how many times a day the AI was used.",
  },
  contactTitle: "Questions or requests",
  contactBefore: "To see, correct or delete your data, write to:",
  contactFallback: "To see, correct or delete your data, contact the person who gave you Rozmarra.",
  changes: "If this page changes, the date at the top will change too.",
};
