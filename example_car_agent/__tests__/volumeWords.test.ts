// Which way the driver wants the volume (src/car/volumeWords.ts). Same cases as the Flutter car app's test/volume_words_test.dart
// (test/fixtures/volume_direction.json, kept identical).
import { volumeDirection } from '../src/car/volumeWords';
import cases from './fixtures/volume_direction.json';

test.each(cases as { user: string; expect: 'up' | 'down' | null }[])('"$user" -> $expect', ({ user, expect: want }) => {
  expect(volumeDirection(user)).toBe(want);
});
