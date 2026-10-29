import { jest } from '@jest/globals';
import { todayKey } from '../utils/dates.js';

describe('todayKey', () => {
    afterEach(() => jest.useRealTimers());

    it('uses the Dhaka date, not UTC', () => {
        jest.useFakeTimers().setSystemTime(new Date('2026-05-01T20:30:00Z')); // 2:30 am on 2 May in Dhaka
        expect(todayKey()).toBe('2026-05-02');
    });

    it('matches UTC during the Dhaka day', () => {
        jest.useFakeTimers().setSystemTime(new Date('2026-05-01T08:00:00Z'));
        expect(todayKey()).toBe('2026-05-01');
    });
});
