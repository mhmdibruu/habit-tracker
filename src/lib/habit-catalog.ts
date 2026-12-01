import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export type HabitCategory = {
  key: string;
  title: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  /** Emoji-prefixed habit names, ready to add as-is. */
  habits: string[];
};

/** Ready-made habits for the Explore screen, grouped by area of life. */
export const HABIT_CATALOG: HabitCategory[] = [
  {
    key: 'essentials',
    title: 'Essentials',
    icon: 'sunny-outline',
    habits: [
      '💧 Drink water',
      '🛏️ Make the bed',
      '😴 In bed by 11pm',
      '⏰ Wake up at 7am',
      '🪥 Floss',
      '💊 Take vitamins',
      '📵 No phone first hour',
      '🌤️ Get morning sunlight',
    ],
  },
  {
    key: 'health',
    title: 'Health',
    icon: 'heart-outline',
    habits: [
      '🥗 Eat a vegetable',
      '🍎 Eat a piece of fruit',
      '🚭 No smoking',
      '🍬 No added sugar',
      '🍷 No alcohol',
      '☕ One coffee max',
      '🍳 Cook at home',
      '🧴 Skincare routine',
    ],
  },
  {
    key: 'fitness',
    title: 'Fitness',
    icon: 'barbell-outline',
    habits: [
      '🚶 Walk 20 minutes',
      '👟 10,000 steps',
      '🏋️ Exercise',
      '🏃 Go for a run',
      '🤸 Stretch 10 minutes',
      '🧗 Take the stairs',
      '🚴 Cycle',
      '💪 20 push-ups',
    ],
  },
  {
    key: 'mind',
    title: 'Mind',
    icon: 'leaf-outline',
    habits: [
      '🧘 Meditate 5 minutes',
      '✍️ Journal',
      '🙏 Gratitude list',
      '🌬️ Breathing exercise',
      '🌳 Time outdoors',
      '📴 Screen-free evening',
      '🎨 Do something creative',
      '😊 Note one good thing',
    ],
  },
  {
    key: 'learning',
    title: 'Learning',
    icon: 'school-outline',
    habits: [
      '📖 Read 10 pages',
      '🗣️ Practice a language',
      '🎧 Listen to a podcast',
      '🎸 Practice an instrument',
      '💻 Code for 30 minutes',
      '📝 Learn one new thing',
      '♟️ Play a puzzle',
      '📚 Review flashcards',
    ],
  },
  {
    key: 'work',
    title: 'Work',
    icon: 'briefcase-outline',
    habits: [
      '🎯 Plan the day',
      '⏱️ One deep-work block',
      '📥 Inbox zero',
      '🗂️ Review tomorrow',
      '🚫 No meetings before 10',
      '🧾 Track expenses',
      '💰 Save something',
      '🧠 Weekly review',
    ],
  },
  {
    key: 'home',
    title: 'Home',
    icon: 'home-outline',
    habits: [
      '🧹 Tidy up 10 minutes',
      '🍽️ Empty the sink',
      '🌱 Water the plants',
      '🧺 Do a load of laundry',
      '🗑️ Take out the trash',
      '🛒 Plan meals',
      '🐕 Walk the dog',
      '📦 Declutter one item',
    ],
  },
  {
    key: 'people',
    title: 'Relationships',
    icon: 'people-outline',
    habits: [
      '📞 Call family',
      '💬 Message a friend',
      '❤️ Quality time together',
      '👂 Really listen',
      '🎁 Do something kind',
      '🍽️ Phone-free dinner',
      '🤝 Meet someone new',
      '💌 Say thank you',
    ],
  },
];
