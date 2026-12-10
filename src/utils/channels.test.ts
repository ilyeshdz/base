import assert from 'node:assert/strict';
import test from 'node:test';
import { parseChannelId } from './channels.ts';

test('parseChannelId accepts channel mentions, angle brackets, and bare IDs', () => {
  assert.equal(parseChannelId('<#123456789012345678>'), '123456789012345678');
  assert.equal(parseChannelId('#123456789012345678'), '123456789012345678');
  assert.equal(parseChannelId('123456789012345678'), '123456789012345678');
});

test('parseChannelId rejects non-channel input', () => {
  assert.equal(parseChannelId(undefined), undefined);
  assert.equal(parseChannelId('general'), undefined);
  assert.equal(parseChannelId('<@123456789012345678>'), undefined);
  assert.equal(parseChannelId('123 abc'), undefined);
});
