export interface ModuleSeed {
  moduleNumber: number;
  title: string;
  theme: string;
  startDay: number;
  endDay: number;
}

export const MODULE_SEEDS: ModuleSeed[] = [
  { moduleNumber: 1, title: "First Contact", theme: "Greetings and self-introduction", startDay: 1, endDay: 6 },
  { moduleNumber: 2, title: "People and Objects", theme: "Identify people, things, and ownership", startDay: 7, endDay: 10 },
  { moduleNumber: 3, title: "Places and Directions", theme: "Locate things and ask for directions", startDay: 11, endDay: 15 },
  { moduleNumber: 4, title: "Everyday Routine", theme: "Talk about time, work, meals, and drinks", startDay: 16, endDay: 20 },
  { moduleNumber: 5, title: "Shopping and Preferences", theme: "Ask prices and express wants", startDay: 21, endDay: 26 },
  { moduleNumber: 6, title: "Past and Future", theme: "Talk about yesterday and tomorrow", startDay: 27, endDay: 30 },
  { moduleNumber: 7, title: "Social Conversation", theme: "Invitations, ability, hobbies, and frequency", startDay: 31, endDay: 36 },
  { moduleNumber: 8, title: "Description", theme: "Adjectives, weather, and comparison foundations", startDay: 37, endDay: 40 },
  { moduleNumber: 9, title: "Travel", theme: "Transport, tickets, and accommodation", startDay: 41, endDay: 45 },
  { moduleNumber: 10, title: "Food and Service", theme: "Restaurant conversations and clarification", startDay: 46, endDay: 50 },
  { moduleNumber: 11, title: "Connected Speech", theme: "Reasons, sequences, comparisons, and reflection", startDay: 51, endDay: 56 },
  { moduleNumber: 12, title: "Script and Final Conversation", theme: "Hiragana, katakana, survival speech, and final assessment", startDay: 57, endDay: 60 },
];
