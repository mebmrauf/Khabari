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
