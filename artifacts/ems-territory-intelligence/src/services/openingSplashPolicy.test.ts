import test from 'node:test';
import assert from 'node:assert/strict';
import { openingSplashEligible, openingSplashVariant } from './openingSplashPolicy';

test('both device variants play once per session and honor reduced motion', () => {
  assert.equal(openingSplashEligible(false, false), true);
  assert.equal(openingSplashEligible(true, false), false);
  assert.equal(openingSplashEligible(false, true), false);
  assert.equal(openingSplashEligible(true, true), false);
});

test('phones select the mobile video in portrait and landscape', () => {
  assert.equal(openingSplashVariant(false, true, 390), 'mobile');
  assert.equal(openingSplashVariant(true, true, 440), 'mobile');
  assert.equal(openingSplashVariant(false, false, 390), 'mobile');
});

test('tablets and desktops retain the original video', () => {
  assert.equal(openingSplashVariant(true, true, 768), 'desktop');
  assert.equal(openingSplashVariant(true, false, 900), 'desktop');
});
