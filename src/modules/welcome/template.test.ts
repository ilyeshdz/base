import assert from 'node:assert/strict';
import test from 'node:test';
import { renderWelcomeTemplate } from './template.ts';

const values = {
  userId: '123456789012345678',
  username: 'ilyes',
  server: 'Base Community',
  memberCount: 42,
};

test('welcome templates replace each supported variable', () => {
  assert.equal(
    renderWelcomeTemplate('Welcome {mention} ({username}) to {server} as #{member_count}.', values),
    'Welcome <@123456789012345678> (ilyes) to Base Community as #42.',
  );
});

test('goodbye templates render the member name without creating a ping', () => {
  assert.equal(
    renderWelcomeTemplate('Goodbye {mention} from {server}.', values, false),
    'Goodbye ilyes from Base Community.',
  );
});

test('member and server names cannot inject mentions or new lines', () => {
  assert.equal(
    renderWelcomeTemplate('{username} joined {server}.', { ...values, username: '@everyone\n', server: '@here\n' }),
    ' everyone  joined  here .',
  );
});
