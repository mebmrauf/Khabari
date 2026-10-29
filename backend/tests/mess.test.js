import { splitMonth, generateInviteCode } from '../utils/mess.js';

const members = [
    { _id: 'a', name: 'Rafi', active: true },
    { _id: 'b', name: 'Tanvir', active: true },
    { _id: 'c', name: 'Sabbir', active: true },
];

describe('Mess cost split', () => {
    it('splits bazar by meals and shared costs equally', () => {
        const summary = splitMonth({
            members,
            meals: [
                { member: 'a', count: 60 },
                { member: 'b', count: 30 },
                { member: 'c', count: 10 },
            ],
            entries: [
                { kind: 'bazar', amount: 5000, paidBy: null },
                { kind: 'shared', amount: 9000, paidBy: null },
                { kind: 'deposit', amount: 6000, paidBy: 'a' },
                { kind: 'deposit', amount: 5000, paidBy: 'b' },
                { kind: 'deposit', amount: 4000, paidBy: 'c' },
            ],
        });

        expect(summary.mealRate).toBe(50);
        expect(summary.sharedEach).toBe(3000);
        const byId = Object.fromEntries(summary.members.map(m => [m.memberId, m]));
        expect(byId.a).toMatchObject({ meals: 60, mealCost: 3000, cost: 6000, paid: 6000, balance: 0 });
        expect(byId.b).toMatchObject({ mealCost: 1500, cost: 4500, balance: 500 });
        expect(byId.c).toMatchObject({ mealCost: 500, cost: 3500, balance: 500 });
        expect(summary.fundCash).toBe(1000);
    });

    it('credits a member who paid for bazar from their own pocket', () => {
        const summary = splitMonth({
            members,
            meals: [{ member: 'a', count: 10 }, { member: 'b', count: 10 }],
            entries: [{ kind: 'bazar', amount: 1000, paidBy: 'b' }],
        });
        const byId = Object.fromEntries(summary.members.map(m => [m.memberId, m]));
        expect(byId.a.balance).toBe(-500);
        expect(byId.b.balance).toBe(500);
        expect(byId.c.balance).toBe(0);
        expect(summary.fundCash).toBe(0);
    });

    it('balances always add up to the cash in the fund', () => {
        const summary = splitMonth({
            members: [...members, { _id: 'd', name: 'Left', active: false }],
            meals: [{ member: 'a', count: 7.5 }, { member: 'b', count: 13 }, { member: 'd', count: 4 }],
            entries: [
                { kind: 'bazar', amount: 2333.33, paidBy: null },
                { kind: 'bazar', amount: 410, paidBy: 'c' },
                { kind: 'shared', amount: 1000, paidBy: 'a' },
                { kind: 'deposit', amount: 3000, paidBy: 'b' },
            ],
        });
        const total = summary.members.reduce((sum, m) => sum + m.balance, 0);
        expect(total).toBeCloseTo(summary.fundCash, 1);
        // A member who left still pays for the meals they ate, but not this month's shared costs
        expect(summary.members.find(m => m.memberId === 'd').sharedCost).toBe(0);
    });

    it('does not divide by zero when no meals are counted', () => {
        const summary = splitMonth({ members, meals: [], entries: [{ kind: 'bazar', amount: 300, paidBy: null }] });
        expect(summary.mealRate).toBe(0);
        expect(summary.unsplitBazar).toBe(300);
    });

    it('creates readable six-character invite codes', () => {
        const code = generateInviteCode();
        expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    });
});

describe('shared costs by month', () => {
    // A member who left in May still shares April's rent; one who joined in June doesn't
    const rafi = { _id: 'a', name: 'Rafi', active: true, periods: [{ from: '2026-01-01T00:00:00Z' }] };
    const left = { _id: 'b', name: 'Tanvir', active: false, periods: [{ from: '2026-01-01T00:00:00Z', to: '2026-05-10T00:00:00Z' }] };
    const joinedJune = { _id: 'c', name: 'Sabbir', active: true, periods: [{ from: '2026-06-03T00:00:00Z' }] };
    const rent = [{ kind: 'shared', amount: 9000, paidBy: null }];
    const shares = (month) => splitMonth({ members: [rafi, left, joinedJune], meals: [], entries: rent, month })
        .members.map(m => m.sharedCost);

    it('splits April among the two who were there', () => expect(shares('2026-04')).toEqual([4500, 4500, 0]));
    it('still counts the leaver in the month they left', () => expect(shares('2026-05')).toEqual([4500, 4500, 0]));
    it('splits June among the two who are there', () => expect(shares('2026-06')).toEqual([4500, 0, 4500]));

    it('counts a member who left and came back only in the months they were there', () => {
        const back = { _id: 'd', name: 'Back', active: true, periods: [{ from: '2026-01-01T00:00:00Z', to: '2026-02-20T00:00:00Z' }, { from: '2026-04-02T00:00:00Z' }] };
        const months = ['2026-02', '2026-03', '2026-04'].map(month =>
            splitMonth({ members: [rafi, back], meals: [], entries: rent, month }).members[1].sharedCost);
        expect(months).toEqual([4500, 0, 4500]);
    });

    it('uses Dhaka months: leaving at 00:30 on 1 May (Dhaka) is not April', () => {
        const leftAtDhakaMidnight = { _id: 'e', name: 'E', active: false, periods: [{ from: '2026-01-01T00:00:00Z', to: '2026-04-30T18:30:00Z' }] };
        const summary = splitMonth({ members: [rafi, leftAtDhakaMidnight], meals: [], entries: rent, month: '2026-05' });
        expect(summary.members[1].sharedCost).toBe(4500);
    });
});
