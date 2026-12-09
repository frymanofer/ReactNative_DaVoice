// The already-sent sentence at the front of the recognizer's next results (src/conversation/carryOver.ts). Same cases as the Flutter
// car app's test/carry_over_test.dart (test/fixtures/carry_over.json, kept identical).
import { cutCarriedOver, noteSentSpeech, withoutCarriedOver } from '../src/conversation/carryOver';
import cases from './fixtures/carry_over.json';

test.each(cases as { text: string; sent: string; expect: string | null }[])('"$text" after "$sent" -> $expect', ({ text, sent, expect: want }) => {
  expect(cutCarriedOver(text, sent)).toBe(want);
});

test('a new session clears what was sent: its later text is all new', () => {
  noteSentSpeech('Open the driver window');
  expect(withoutCarriedOver('Open the driver window')).toBe('');
  expect(withoutCarriedOver('Close the sunroof')).toBe('Close the sunroof');
  expect(withoutCarriedOver('Open the driver window')).toBe('Open the driver window');
});
