const assert = require('assert');
const {
  shouldSendEmptyReport,
  configsAllowEmptyReport,
  formatReportFrequency,
  buildConfigPayload
} = require('./FacebookAgentConfigService');

assert.equal(shouldSendEmptyReport({}, 'daily'), false);
assert.equal(shouldSendEmptyReport({ replyDailySendIfNoMessages: true }, 'daily'), true);
assert.equal(shouldSendEmptyReport({ replyDailySendIfNoMessages: true }, 'weekly'), false);
assert.equal(shouldSendEmptyReport({ replyWeeklySendIfNoMessages: true }, 'weekly'), true);
assert.equal(shouldSendEmptyReport({ replyMonthlySendIfNoMessages: true }, 'monthly'), true);
assert.equal(shouldSendEmptyReport({
  replyDailySendIfNoMessages: true,
  skipReportIfNoNewMessages: true
}, 'daily'), false);
assert.equal(shouldSendEmptyReport({ replyDailySendIfNoMessages: 'true' }, 'daily'), false);
assert.equal(shouldSendEmptyReport(null, 'daily'), false);

const saved = formatReportFrequency({
  replyDailySendIfNoMessages: false,
  replyWeeklySendIfNoMessages: true,
  skipReportIfNoNewMessages: true
});
assert.equal(saved.replyDailySendIfNoMessages, false);
assert.equal(saved.replyWeeklySendIfNoMessages, true);
assert.equal(saved.skipReportIfNoNewMessages, true);

const payload = buildConfigPayload({
  reportFrequency: {
    replyDailySendIfNoMessages: false,
    replyWeeklySendIfNoMessages: false,
    replyMonthlySendIfNoMessages: false,
    skipReportIfNoNewMessages: true
  }
});
assert.equal(shouldSendEmptyReport(payload.reportFrequency, 'daily'), false);
assert.equal(shouldSendEmptyReport(payload.reportFrequency, 'weekly'), false);
assert.equal(shouldSendEmptyReport(payload.reportFrequency, 'monthly'), false);

assert.equal(configsAllowEmptyReport(
  { replyDailySendIfNoMessages: true },
  { replyDailySendIfNoMessages: false },
  'daily'
), false);
assert.equal(configsAllowEmptyReport(
  { replyDailySendIfNoMessages: true },
  null,
  'daily'
), true);
assert.equal(configsAllowEmptyReport(
  null,
  { replyDailySendIfNoMessages: true },
  'daily'
), true);
assert.equal(configsAllowEmptyReport(
  { replyDailySendIfNoMessages: true },
  { skipReportIfNoNewMessages: true },
  'daily'
), false);

console.log('FacebookAgentConfigService.test.js: ok');
