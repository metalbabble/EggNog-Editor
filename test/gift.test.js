const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, MOD, launch, menu, stubDialogs, asked, until, sandbox } = require('./helpers');

const options = { timeout: 50_000 };

test('first launch unwraps the gift, only once', options, async (t) => {
  const box = sandbox({ gift: true });
  let { app, page, errors, snap } = await launch(t, box.data);
  await page.waitForSelector('.present-art');
  await snap('01-gift');
  await page.click('.gift-wrap');
  await page.waitForTimeout(2800);
  await snap('02-card');
  await page.click('.gift-card .big-button');
  await page.waitForTimeout(3500);
  await snap('03-welcome');
  assert.deepEqual(errors, []);
  await app.close();
  ({ app, page } = await launch(t, box.data));
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#gift[open]').count(), 0);
  await app.close();
});

